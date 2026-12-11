/**
 * Semantic Song-Vibe -> Studio Wallpaper Matcher
 * Matches the real emotional mood, genre, language, and lyrical cues of the
 * playing track to the most fitting studio background, while strictly reserving
 * Country-only wallpapers (e.g. Route 66) for Country songs.
 */

const COUNTRY_ARTIST_REGEX = /johnny cash|john denver|willie nelson|dolly parton|zach bryan|chris stapleton|luke combs|morgan wallen|hank williams|waylon|george strait|alan jackson|tim mcgraw|kenny chesney|garth brooks/i;

export function isCountryTrack(track) {
  if (!track) return false;
  const genreTokens = [
    track.genre,
    ...(Array.isArray(track.genres) ? track.genres : []),
    track.section,
    ...(Array.isArray(track.sections) ? track.sections : []),
    track.playlistId
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());

  if (genreTokens.some((t) => t.includes('country'))) return true;
  if (COUNTRY_ARTIST_REGEX.test(String(track.artist || ''))) return true;
  return false;
}

export function isCountryOnlyWallpaper(item) {
  const text = (
    typeof item === 'string'
      ? item
      : `${item?.id || ''} ${item?.title || ''} ${item?.url || ''} ${item?.category || ''}`
  ).toLowerCase();
  return (
    text.includes('route-66') ||
    text.includes('route_66') ||
    text.includes('route66') ||
    text.includes('route 66') ||
    text.includes('country')
  );
}

// Curated vibe profiles for built-in studio wallpapers
const WALLPAPER_VIBE_PROFILES = [
  {
    match: ['wallpaper-route-66', 'route_66'],
    vibes: ['country'],
    keywords: ['country', 'road', 'sunset', 'highway', 'western'],
    countryOnly: true
  },
  {
    match: ['wallpaper-your-name', 'your_name'],
    vibes: ['romantic', 'peace', 'chill', 'sleep', 'indie', 'lo-fi', 'lofi', 'dreamy', 'hindi', 'bengali'],
    keywords: ['twilight', 'sky', 'dream', 'love', 'guzarish', 'tum', 'dil', 'ishq', 'rabindra', 'yellow', 'star', 'moon', 'horizon']
  },
  {
    match: ['wallpaper-hands-touch', 'uu56xcuu56xcuu56'],
    vibes: ['romantic', 'peace', 'chill', 'sleep', 'acoustic', 'ghazal', 'hindi', 'bengali'],
    keywords: ['light', 'touch', 'love', 'soul', 'peace', 'heart', 'dil', 'pyaar', 'ishq', 'guzarish', 'fix you', 'heaven']
  },
  {
    match: ['wallpaper-statue-butterflies', 'oxyls5oxyls5oxyl'],
    vibes: ['ghazal', 'peace', 'melancholic', 'romantic', 'classic', 'indie', 'hindi', 'bengali'],
    keywords: ['ghazal', 'sad', 'soul', 'poetry', 'crimson', 'jagjit', 'mehdi', 'pankaj', 'rafi', 'faasle', 'pain', 'memory']
  },
  {
    match: ['wallpaper-studio-room', 'ht28anht28anht28'],
    vibes: ['indie', 'acoustic', 'lo-fi', 'lofi', 'peace', 'retro', 'chill'],
    keywords: ['acoustic', 'guitar', 'piano', 'unplugged', 'studio', 'warm', 'room', 'folk', 'singer']
  },
  {
    match: ['wallpaper-black-cat', 'black_cat_vinyl'],
    vibes: ['lo-fi', 'lofi', 'retro', 'chill', 'sleep', 'jazz', 'classic'],
    keywords: ['vinyl', 'lofi', 'lo-fi', 'late night', 'midnight', 'coffee', 'study', 'chill', 'cat', 'jazz', 'classic']
  },
  {
    match: ['wallpaper-classroom', 'carpe_diem'],
    vibes: ['classic', 'retro', 'indie', 'peace', 'acoustic', 'study'],
    keywords: ['poet', 'classic', 'nostalgia', 'vintage', 'sunlit', 'piano', 'dylan', 'beatles', '1970', '1980', '90s']
  },
  {
    match: ['wallpaper-batman', 'yrjbfyrjbfyrjbfy'],
    vibes: ['dark', 'moody', 'rain', 'lo-fi', 'lofi', 'intense', 'chill'],
    keywords: ['rain', 'night', 'dark', 'shadow', 'alone', 'storm', 'noir', 'city']
  },
  {
    match: ['wallpaper-shelby', 'lr2rtolr2rtolr2r'],
    vibes: ['retro', 'swagger', 'rock', 'indie', 'night', 'classic'],
    keywords: ['smoke', 'rider', 'cool', 'gangster', 'retro', 'vintage', 'blues', 'rock']
  },
  {
    match: ['wallpaper-astronaut', 'astronaut_neon'],
    vibes: ['synthwave', 'electronic', 'space', 'cosmic', 'chill', 'upbeat'],
    keywords: ['synth', 'space', 'neon', 'star', 'galaxy', 'cosmic', 'cyber', 'weeknd', 'daft', 'midnight', 'blinding']
  },
  {
    match: ['wallpaper-gojo', 'i7rauzi7rauzi7ra'],
    vibes: ['synthwave', 'energetic', 'upbeat', 'anime', 'intense'],
    keywords: ['void', 'limitless', 'power', 'neon', 'anime', 'fast', 'hype', 'party', 'sooraj']
  },
  {
    match: ['wallpaper-zenitsu', 'zenitsu'],
    vibes: ['energetic', 'synthwave', 'intense', 'anime', 'gym'],
    keywords: ['thunder', 'lightning', 'fast', 'energy', 'gym', 'workout', 'hype', 'pump']
  },
  {
    match: ['wallpaper-luffy', 'luffy_anime'],
    vibes: ['upbeat', 'happy', 'energetic', 'adventure', 'anime', 'pop'],
    keywords: ['happy', 'joy', 'sun', 'adventure', 'sooraj', 'dooba', 'party', 'bright', 'summer', 'smile']
  },
  {
    match: ['wallpaper-dark-angel', 'x17vxax17vxax17v'],
    vibes: ['dark', 'epic', 'intense', 'rock', 'gym', 'storm'],
    keywords: ['storm', 'dark', 'angel', 'epic', 'metal', 'rock', 'gym', 'heavy']
  },
  {
    match: ['wallpaper-lone-knight', 'lone_knight'],
    vibes: ['epic', 'dark', 'dramatic', 'intense', 'cinematic'],
    keywords: ['knight', 'storm', 'battle', 'cinematic', 'dramatic', 'epic', 'solo']
  },
  {
    match: ['wallpaper-red-eclipse', 'red_eclipse'],
    vibes: ['dark', 'synthwave', 'intense', 'gym', 'electronic'],
    keywords: ['eclipse', 'red', 'dark', 'intense', 'night', 'trap', 'bass']
  },
  {
    match: ['wallpaper-gold-crown', 'gold_crown'],
    vibes: ['dark', 'hip-hop', 'swagger', 'intense', 'retro'],
    keywords: ['king', 'crown', 'gold', 'royal', 'boss', 'hip', 'rap']
  },
  {
    match: ['wallpaper-brad-pitt', 'brad_pitt'],
    vibes: ['retro', 'cool', 'classic', 'indie', 'upbeat'],
    keywords: ['retro', 'california', 'hollywood', 'summer', 'sun', 'cruising', 'rock']
  }
];

function extractTrackVibeSignals(track) {
  const genres = [
    track?.genre,
    ...(Array.isArray(track?.genres) ? track.genres : [])
  ]
    .filter(Boolean)
    .map((g) => String(g).toLowerCase());

  const title = String(track?.title || '').toLowerCase();
  const artist = String(track?.artist || '').toLowerCase();
  const language = String(track?.language || '').toLowerCase();
  const text = `${genres.join(' ')} ${title} ${artist} ${language}`;

  const signals = new Set(genres);

  if (/hindi|bengali/.test(language)) {
    signals.add(language);
  }
  if (/ghazal/.test(text)) {
    signals.add('ghazal');
    signals.add('melancholic');
    signals.add('romantic');
  }
  if (/peace|chill|sleep|ambient/.test(text)) {
    signals.add('peace');
    signals.add('chill');
    signals.add('sleep');
    signals.add('dreamy');
  }
  if (/lo-fi|lofi/.test(text)) {
    signals.add('lo-fi');
    signals.add('lofi');
    signals.add('chill');
  }
  if (/indie|acoustic/.test(text)) {
    signals.add('indie');
    signals.add('acoustic');
    signals.add('romantic');
  }
  if (/retro|classic|90s|80s|70s/.test(text)) {
    signals.add('retro');
    signals.add('classic');
  }
  if (/synthwave|synth|electronic|cyber|blinding|starboy|midnight/.test(text)) {
    signals.add('synthwave');
    signals.add('electronic');
    signals.add('space');
  }
  if (/guzarish|tum|dil|ishq|pyaar|love|kesariya|mohabbat|zaalima|raabta|channa|humsafar|agar tum|perfect|yellow|photograph/.test(text)) {
    signals.add('romantic');
    signals.add('peace');
  }
  if (/sooraj|dooba|happy|sun|summer|party|dance|celebrate/.test(text)) {
    signals.add('upbeat');
    signals.add('happy');
    signals.add('energetic');
  }
  if (/gym|workout|thunder|power|storm|dark|numb|faint/.test(text)) {
    signals.add('intense');
    signals.add('energetic');
    signals.add('dark');
  }

  return { signals, text };
}

function scoreWallpaperForTrack(item, track, signals, text, trackIsCountry) {
  const id = String(item?.id || '').toLowerCase();
  const url = String(typeof item === 'string' ? item : item?.url || '').toLowerCase();
  const title = String(item?.title || '').toLowerCase();
  const combined = `${id} ${url} ${title}`;

  if (isCountryOnlyWallpaper(item)) {
    return trackIsCountry ? 120 : -999;
  }

  let score = 0;
  const profile = WALLPAPER_VIBE_PROFILES.find((p) =>
    p.match.some((m) => combined.includes(m))
  );

  if (profile) {
    profile.vibes.forEach((v) => {
      if (signals.has(v)) score += 12;
    });
    profile.keywords.forEach((kw) => {
      if (text.includes(kw)) score += 8;
    });
  }

  // Also score custom admin-uploaded wallpapers by title/vibe/genre keywords
  const customMeta = `${item?.title || ''} ${item?.vibe || ''} ${item?.genre || ''}`.toLowerCase();
  signals.forEach((sig) => {
    if (sig.length > 2 && customMeta.includes(sig)) score += 10;
  });

  return score;
}

export function pickVibeMatchedStudioBackground(track, backgroundsList, currentUrl = '') {
  if (!Array.isArray(backgroundsList) || backgroundsList.length === 0) return null;

  const trackIsCountry = isCountryTrack(track);
  const { signals, text } = extractTrackVibeSignals(track);

  const scored = backgroundsList
    .map((item, idx) => {
      const url = typeof item === 'string' ? item : (item?.url || '');
      const score = scoreWallpaperForTrack(item, track, signals, text, trackIsCountry);
      return { item, idx, url, score };
    })
    .filter((entry) => entry.url && entry.score > -500);

  if (scored.length === 0) return null;

  // Prefer non-current wallpapers when alternatives exist
  const withoutCurrent = scored.filter((s) => s.url !== currentUrl);
  const pool = withoutCurrent.length > 0 ? withoutCurrent : scored;

  pool.sort((a, b) => b.score - a.score);
  const bestScore = pool[0].score;

  // Only pick among wallpapers that match the top vibe tier (within 4 points of bestScore)
  const topMatches = pool.filter((s) => s.score >= bestScore - 4);

  // Deterministic selection per track ID so each song gets a consistent, vibe-accurate backdrop
  const idStr = String(track?.id || track?.title || '');
  let hash = 0;
  for (let i = 0; i < idStr.length; i++) {
    hash = (hash * 31 + idStr.charCodeAt(i)) >>> 0;
  }
  return topMatches[hash % topMatches.length] || pool[0];
}
