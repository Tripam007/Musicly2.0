/**
 * Intelligent Lyrics Service for Musicly
 * Fetches time-synced LRC & plain lyrics from LRCLIB with candidate scoring,
 * duration proximity matching, and offset calibration.
 */

export function parseLRC(lrcString) {
  if (!lrcString) return [];
  const rawLines = lrcString.split('\n');
  const result = [];
  const timeRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  let offsetMs = 0;

  // Detect [offset:+/-ms] tag
  for (const line of rawLines) {
    const trimmed = line.trim();
    const offsetMatch = trimmed.match(/^\[offset:\s*([+-]?\d+)\s*\]/i);
    if (offsetMatch) {
      offsetMs = parseInt(offsetMatch[1], 10) || 0;
      break;
    }
  }
  const offsetSec = offsetMs / 1000;

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^\[(ti|ar|al|by|offset|length|re|ve):/i.test(trimmed)) continue;

    const matches = [...trimmed.matchAll(timeRegex)];
    if (matches.length === 0) continue;

    const text = trimmed.replace(timeRegex, '').trim();

    for (const match of matches) {
      const min = parseInt(match[1], 10);
      const sec = parseInt(match[2], 10);
      const fraction = match[3] ? parseFloat(`0.${match[3]}`) : 0;
      const rawTime = min * 60 + sec + fraction;
      // Apply offset calibration
      const time = Math.max(0, rawTime + offsetSec);
      result.push({ time, text: text || '♪' });
    }
  }

  result.sort((a, b) => a.time - b.time);
  return result;
}

function scoreCandidate(candidate, cleanTitle, cleanArtist, targetDuration, rawTitle = '') {
  let score = 0;
  const candTitle = (candidate.trackName || candidate.name || '').toLowerCase();
  const candArtist = (candidate.artistName || '').toLowerCase();
  const tTitle = cleanTitle.toLowerCase();
  const tArtist = cleanArtist.toLowerCase();
  const rawLower = (rawTitle || cleanTitle).toLowerCase();

  // Synced lyrics prioritized
  if (candidate.syncedLyrics) score += 60;
  else if (candidate.plainLyrics) score += 10;

  // Title match
  if (candTitle === tTitle) score += 40;
  else if (candTitle.includes(tTitle) || tTitle.includes(candTitle)) score += 25;

  // Artist match
  if (candArtist === tArtist) score += 35;
  else if (candArtist.includes(tArtist) || tArtist.includes(candArtist)) score += 18;

  // Penalize version mismatches (live, acoustic, remix, slowed, sped up, karaoke) when track isn't that version
  const variantTags = ['live', 'acoustic', 'remix', 'slowed', 'reverb', 'sped up', 'karaoke', 'instrumental', 'cover'];
  for (const tag of variantTags) {
    const candHas = candTitle.includes(tag);
    const trackHas = rawLower.includes(tag);
    if (candHas && !trackHas) score -= 45;
  }

  // Duration proximity matching to select exact audio master version
  if (targetDuration > 0 && candidate.duration > 0) {
    const diff = Math.abs(candidate.duration - targetDuration);
    if (diff <= 1.5) score += 65;
    else if (diff <= 3) score += 48;
    else if (diff <= 6) score += 25;
    else if (diff <= 12) score += 8;
    else if (diff > 25) score -= 50; // Penalize wrong radio edit or extended cut
  }

  return score;
}

const LYRIC_OFFSET_KEY = 'musicly_lyric_offsets_v1';

export function getLyricOffset(trackId) {
  if (!trackId) return 0;
  try {
    const map = JSON.parse(localStorage.getItem(LYRIC_OFFSET_KEY) || '{}');
    const val = parseFloat(map[trackId]);
    return Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

export function setLyricOffset(trackId, offsetSec) {
  if (!trackId) return 0;
  const rounded = Math.round(Math.max(-30, Math.min(30, offsetSec)) * 100) / 100;
  try {
    const map = JSON.parse(localStorage.getItem(LYRIC_OFFSET_KEY) || '{}');
    if (rounded === 0) {
      delete map[trackId];
    } else {
      map[trackId] = rounded;
    }
    localStorage.setItem(LYRIC_OFFSET_KEY, JSON.stringify(map));
  } catch {}
  return rounded;
}

const memoryCache = new Map();

export async function fetchLyrics(track, targetDuration = 0) {
  if (!track || !track.title) return null;

  const cleanTitle = (track.title || '')
    .replace(/\s*[\(\[]\s*(official\s*)?(audio|music\s*video|video\s*song|video|lyrical|lyrics?|full\s*song|full\s*video|hd|hq|4k|remaster(ed)?|visualizer|album\s*version|radio\s*edit|live|raw|acoustic|unplugged|remix)\s*[\)\]]/gi, '')
    .replace(/\s*[\(\[]\s*(from\s+["']?[^)\]]+["']?|raw|acoustic|unplugged|extended|slowed\s*\+?\s*reverb|slowed|reverb)\s*[\)\]]/gi, '')
    .replace(/\s*[\(\[]\s*(feat|ft)\.?[^\)\]]*[\)\]]/gi, '')
    .replace(/\s*-\s*(official\s*)?(audio|music\s*video|video\s*song|lyrical|lyrics?\s*video|full\s*song).*$/gi, '')
    .replace(/\|.*$/g, '')
    .trim();

  const cleanArtist = (track.artist || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s*VEVO$/i, '')
    .replace(/\s*(feat\.?|ft\.?).*$/i, '')
    .trim();

  const primaryArtist = cleanArtist.split(/\s*(?:,|&|\bx\b|\/)\s*/i)[0].trim();

  const effectiveDuration = (targetDuration && targetDuration > 0) 
    ? targetDuration 
    : (track.duration && track.duration > 0 ? track.duration : 0);

  const cacheKey = `${track.id || cleanTitle}__${cleanArtist}__${Math.round(effectiveDuration)}`;
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  let data = null;

  // 1. Try exact match via api/get
  try {
    const params = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist
    });
    if (effectiveDuration > 0) {
      params.append('duration', Math.round(effectiveDuration));
    }
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
    if (res.ok) {
      const json = await res.json();
      if (json && (json.syncedLyrics || json.plainLyrics)) {
        data = json;
      }
    }
  } catch (err) {
    console.warn('[Lyrics] Direct fetch error:', err.message);
  }

  // 1b. Try api/get without duration parameter if duration-restricted call had no result
  if (!data) {
    try {
      const params = new URLSearchParams({
        track_name: cleanTitle,
        artist_name: cleanArtist
      });
      const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json && (json.syncedLyrics || json.plainLyrics)) {
          data = json;
        }
      }
    } catch {}
  }

  // 2. Fallback to ranked search queries with scoring whenever no synced lyrics or duration differs by > 3s
  const hasDurationMismatch = Boolean(
    data && effectiveDuration > 0 && data.duration > 0 && Math.abs(data.duration - effectiveDuration) > 3
  );
  if (!data || !data.syncedLyrics || hasDurationMismatch) {
    try {
      const queries = Array.from(new Set([
        `${cleanArtist} ${cleanTitle}`.trim(),
        primaryArtist && primaryArtist !== cleanArtist ? `${primaryArtist} ${cleanTitle}`.trim() : '',
        cleanTitle
      ].filter(Boolean)));

      const artistForScore = primaryArtist || cleanArtist;
      let bestCandidate = data;
      let bestScore = data ? scoreCandidate(data, cleanTitle, artistForScore, effectiveDuration, track.title) : -Infinity;

      for (const q of queries) {
        if (!q) continue;
        const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const list = await res.json();
          if (Array.isArray(list) && list.length > 0) {
            // Rank candidates by score
            const scored = list
              .map(c => ({ item: c, score: scoreCandidate(c, cleanTitle, artistForScore, effectiveDuration, track.title) }))
              .sort((a, b) => b.score - a.score);

            if (scored[0] && scored[0].score > 30 && scored[0].score > bestScore) {
              bestCandidate = scored[0].item;
              bestScore = scored[0].score;
              const bestDiff = (effectiveDuration > 0 && bestCandidate.duration > 0)
                ? Math.abs(bestCandidate.duration - effectiveDuration)
                : 0;
              if (bestCandidate.syncedLyrics && bestDiff <= 2) break; // exact duration synced match
            }
          }
        }
      }
      if (bestCandidate) data = bestCandidate;
    } catch (err) {
      console.warn('[Lyrics] Search fallback error:', err.message);
    }
  }

  let result = null;
  if (data && (data.syncedLyrics || data.plainLyrics || data.instrumental)) {
    const hasSynced = !!data.syncedLyrics;
    const parsedLines = hasSynced ? parseLRC(data.syncedLyrics) : [];
    const plainLines = data.plainLyrics
      ? data.plainLyrics.split('\n').map(l => ({ text: l.trim() })).filter(l => l.text.length > 0)
      : [];

    result = {
      isSynced: hasSynced && parsedLines.length > 0,
      lines: hasSynced && parsedLines.length > 0 ? parsedLines : plainLines,
      instrumental: !!data.instrumental,
      lrcDuration: data.duration || 0,
      title: data.trackName || track.title,
      artist: data.artistName || track.artist
    };
  } else {
    result = {
      notFound: true,
      title: track.title,
      artist: track.artist
    };
  }

  memoryCache.set(cacheKey, result);
  return result;
}
