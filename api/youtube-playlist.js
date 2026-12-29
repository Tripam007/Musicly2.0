// Vercel Serverless Function: /api/youtube-playlist
// Extracts playlist title & songs from any public/unlisted YouTube playlist URL (no API key required)

function extractPlaylistId(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return null;
  const clean = rawInput.trim();
  // Direct playlist ID (e.g. PL..., OLAK5uy_..., UU..., RD...)
  if (/^(PL|OLAK5uy_|UU|FL|RD)[A-Za-z0-9_-]{8,}$/.test(clean)) {
    return clean;
  }
  const match = clean.match(/[?&]list=([A-Za-z0-9_-]+)/i);
  return match ? match[1] : null;
}

function parseDurationText(text) {
  if (!text || typeof text !== 'string') return 180;
  const parts = text.trim().split(':').map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 180;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 180;
}

function extractText(node) {
  if (!node) return '';
  if (typeof node.simpleText === 'string') return node.simpleText;
  if (Array.isArray(node.runs)) return node.runs.map((r) => r.text || '').join('');
  return '';
}

function cleanArtistName(rawChannel) {
  if (!rawChannel) return 'YouTube Artist';
  return rawChannel.replace(/\s*-\s*Topic$/i, '').trim() || 'YouTube Artist';
}

function collectPlaylistVideos(obj, out, seen) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    for (const item of obj) collectPlaylistVideos(item, out, seen);
    return;
  }
  if (obj.playlistVideoRenderer) {
    const v = obj.playlistVideoRenderer;
    const videoId = v.videoId;
    if (videoId && !seen.has(videoId)) {
      const title = extractText(v.title);
      // Skip deleted / private placeholders
      if (title && !/^\[?(deleted|private) video\]?$/i.test(title.trim())) {
        seen.add(videoId);
        const rawChannel = extractText(v.shortBylineText) || extractText(v.longBylineText);
        const durationText = extractText(v.lengthText);
        const seconds = Number(v.lengthSeconds) || parseDurationText(durationText);
        out.push({
          youtubeId: videoId,
          title: title.trim(),
          artist: cleanArtistName(rawChannel),
          duration: seconds > 0 ? seconds : 180,
          cover: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          audioUrl: `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
    }
    return;
  }
  for (const key of Object.keys(obj)) {
    collectPlaylistVideos(obj[key], out, seen);
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const rawUrl = (req.query.url || req.query.list || '').trim();
  const playlistId = extractPlaylistId(rawUrl);

  if (!playlistId) {
    res.status(400).json({
      error: 'Please paste a valid YouTube playlist URL (containing ?list=...)',
      tracks: [],
    });
    return;
  }

  try {
    const ytUrl = `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}`;
    const response = await fetch(ytUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (!response.ok) {
      res.status(502).json({
        error: 'Could not reach YouTube playlist. Make sure it is public or unlisted.',
        tracks: [],
      });
      return;
    }

    const html = await response.text();
    const dataMatch =
      html.match(/var\s+ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s) ||
      html.match(/window\["ytInitialData"\]\s*=\s*(\{.+?\});/s);

    if (!dataMatch) {
      res.status(404).json({
        error: 'Unable to read playlist data. Ensure the playlist is public or unlisted.',
        tracks: [],
      });
      return;
    }

    const data = JSON.parse(dataMatch[1]);
    const rawTitle =
      extractText(data?.metadata?.playlistMetadataRenderer?.title) ||
      data?.metadata?.playlistMetadataRenderer?.title ||
      extractText(data?.header?.playlistHeaderRenderer?.title) ||
      'YouTube Playlist';

    const tracks = [];
    const seen = new Set();
    collectPlaylistVideos(data, tracks, seen);

    if (tracks.length === 0) {
      res.status(404).json({
        error: 'No playable songs found in this playlist. Check that it is public or unlisted.',
        tracks: [],
      });
      return;
    }

    res.status(200).json({
      playlistId,
      title: String(rawTitle).trim() || 'YouTube Playlist',
      tracks: tracks.slice(0, 100),
    });
  } catch (err) {
    res.status(500).json({
      error: err?.message || 'Failed to import YouTube playlist.',
      tracks: [],
    });
  }
}
