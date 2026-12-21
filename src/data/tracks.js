export const GENRES = ['All', 'Retro', 'Indie', 'Lo-Fi', 'Synthwave', 'Peace', 'Chill/Sleep'];

// Format genre pill: when there are many genres, keep it short and add the initials only
export const formatGenrePill = (genreInput) => {
  if (!genreInput) return 'CLASSIC';

  let genres = [];
  if (Array.isArray(genreInput)) {
    genres = genreInput.filter(g => g && typeof g === 'string' && g.toLowerCase() !== 'custom');
  } else if (typeof genreInput === 'string') {
    genres = genreInput.split(',').map(g => g.trim()).filter(g => g && g.toLowerCase() !== 'custom');
  }

  if (genres.length === 0) return 'CLASSIC';
  if (genres.length === 1) return genres[0].toUpperCase();

  const totalLength = genres.reduce((acc, g) => acc + g.length, 0);
  if (genres.length === 2 && totalLength <= 16) {
    return `${genres[0].toUpperCase()}, ${genres[1].toUpperCase()}`;
  }

  // When there are many of them: make it short and add the initials only
  const primary = genres[0].toUpperCase();
  const initials = genres.slice(1).map(g => {
    const parts = g.split(/[\s/-]+/).filter(Boolean);
    if (parts.length > 1) {
      return parts.map(p => p[0].toUpperCase()).join('');
    }
    return g[0].toUpperCase();
  });

  return `${primary}, ${initials.join(', ')}`;
};

export const isGhazalLanguage = (lang) => {
  if (!lang) return false;
  if (Array.isArray(lang)) {
    if (lang.length === 0) return false;
    return lang.some(l => {
      const s = String(l).trim().toLowerCase();
      return s === 'hindi' || s === 'hin';
    });
  }
  const l = String(lang).trim().toLowerCase();
  return l === 'hindi' || l === 'hin';
};

export const isCountryLanguage = (lang) => {
  if (!lang) return false;
  if (Array.isArray(lang)) {
    if (lang.length === 0) return false;
    return lang.some(l => {
      const s = String(l).trim().toLowerCase();
      return s === 'english' || s === 'eng';
    });
  }
  const l = String(lang).trim().toLowerCase();
  return l === 'english' || l === 'eng';
};

export const isRabindraSangeetLanguage = (lang) => {
  if (!lang) return false;
  if (Array.isArray(lang)) {
    if (lang.length === 0) return false;
    return lang.some(l => {
      const s = String(l).trim().toLowerCase();
      return s === 'bengali' || s === 'beng' || s === 'bangla';
    });
  }
  const l = String(lang).trim().toLowerCase();
  return l === 'bengali' || l === 'beng' || l === 'bangla';
};

export const getAvailableGenres = () => {
  return ['All', 'Retro', 'Indie', 'Lo-Fi', 'Synthwave', 'Peace', 'Chill/Sleep'];
};

export const getAvailableSections = (lang) => {
  const baseSections = ['Retro', 'Indie', 'Lo-Fi', 'Synthwave', 'Peace', 'Chill/Sleep'];
  const sections = [...baseSections];

  if (isCountryLanguage(lang)) {
    sections.splice(2, 0, 'Country');
  }

  if (isGhazalLanguage(lang)) {
    sections.splice(3, 0, 'Ghazal');
  }

  if (isRabindraSangeetLanguage(lang)) {
    sections.splice(4, 0, 'Rabindra Sangeet');
  }

  return sections;
};

export const GENRE_BACKDROPS = {
  'All': '/assets/images/cozy_bedroom.jpg',
  'Retro': '/assets/images/retro_scene.jpg',
  'Country': '/assets/images/country_scene.jpg',
  'Indie': 'https://images.unsplash.com/photo-1510784722466-f2aa9c52fff6?w=1920&auto=format&fit=crop&q=85',
  'Lo-Fi': '/assets/images/lofi_scene.jpg',
  'Ghazal': '/assets/images/ghazals_bg.png',
  'Rabindra Sangeet': 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1920&auto=format&fit=crop&q=85',
  'Synthwave': 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1920&auto=format&fit=crop&q=85',
  'Peace': '/assets/images/peace_scene.jpg',
  'Chill/Sleep': '/assets/images/chill_sleep_scene.jpg'
};

/**
 * Resolves the matching immersive background backdrop for any playing playlist.
 * Handles official playlists, custom admin playlists, keyword matches (Ghazals, Country, Rabindra Sangeet, etc.),
 * and track genres.
 */
export function getPlaylistBackdrop(playlist, track = null) {
  if (!playlist && !track) return null;

  const id = String(playlist?.id || '').toLowerCase();
  const title = String(playlist?.title || playlist?.name || '').toLowerCase();

  // 1. Direct ID matches for known official playlists
  if (id === 'timeless_ghazals') return GENRE_BACKDROPS['Ghazal'];
  if (id === 'country_roots') return GENRE_BACKDROPS['Country'];
  if (id === 'bengali_classics') return GENRE_BACKDROPS['Rabindra Sangeet'];
  if (id === 'vintage_retro') return GENRE_BACKDROPS['Retro'];
  if (id === 'latenight_lofi') return GENRE_BACKDROPS['Lo-Fi'];
  if (id === 'indie_warmth') return GENRE_BACKDROPS['Indie'];
  if (id === 'peace_playlist') return GENRE_BACKDROPS['Peace'];

  // 2. Keyword matching on playlist title or ID
  if (title.includes('ghazal') || title.includes('mehfil') || id.includes('ghazal')) {
    return GENRE_BACKDROPS['Ghazal'];
  }
  if (title.includes('country') || id.includes('country')) {
    return GENRE_BACKDROPS['Country'];
  }
  if (title.includes('rabindra') || title.includes('tagore') || id.includes('rabindra') || id.includes('tagore')) {
    return GENRE_BACKDROPS['Rabindra Sangeet'];
  }
  if (title.includes('retro') || title.includes('vintage') || title.includes('80s') || id.includes('retro')) {
    return GENRE_BACKDROPS['Retro'];
  }
  if (title.includes('lo-fi') || title.includes('lofi') || id.includes('lofi')) {
    return GENRE_BACKDROPS['Lo-Fi'];
  }
  if (title.includes('indie') || id.includes('indie')) {
    return GENRE_BACKDROPS['Indie'];
  }
  if (title.includes('synthwave') || id.includes('synthwave') || id.includes('synth')) {
    return GENRE_BACKDROPS['Synthwave'];
  }
  if (title.includes('peace') || title.includes('meditation') || title.includes('zen') || id.includes('peace')) {
    return GENRE_BACKDROPS['Peace'];
  }
  if (title.includes('chill') || title.includes('sleep') || id.includes('sleep')) {
    return GENRE_BACKDROPS['Chill/Sleep'];
  }

  // 3. Explicit playlist.genre property
  if (playlist?.genre && GENRE_BACKDROPS[playlist.genre]) {
    return GENRE_BACKDROPS[playlist.genre];
  }

  // 4. Inspection of tracks inside the playlist
  const plTracks = Array.isArray(playlist?.tracks) ? playlist.tracks : [];
  if (plTracks.length > 0) {
    for (const t of plTracks) {
      const g = (t?.genre || '').toLowerCase();
      if (g.includes('ghazal')) return GENRE_BACKDROPS['Ghazal'];
      if (g.includes('country')) return GENRE_BACKDROPS['Country'];
      if (g.includes('rabindra')) return GENRE_BACKDROPS['Rabindra Sangeet'];
    }
    const genreCounts = {};
    for (const t of plTracks) {
      const g = t?.genre || '';
      if (g) genreCounts[g] = (genreCounts[g] || 0) + 1;
    }
    let topGenre = null;
    let topCount = 0;
    for (const [g, count] of Object.entries(genreCounts)) {
      if (count > topCount) {
        topCount = count;
        topGenre = g;
      }
    }
    if (topGenre && GENRE_BACKDROPS[topGenre]) {
      return GENRE_BACKDROPS[topGenre];
    }
  }

  // 5. Currently playing track inspection
  if (track) {
    const tg = track.genre;
    if (tg && GENRE_BACKDROPS[tg]) return GENRE_BACKDROPS[tg];
    const tgLow = (tg || '').toLowerCase();
    if (tgLow.includes('ghazal')) return GENRE_BACKDROPS['Ghazal'];
    if (tgLow.includes('country')) return GENRE_BACKDROPS['Country'];
    if (tgLow.includes('rabindra')) return GENRE_BACKDROPS['Rabindra Sangeet'];
  }

  // 6. Custom playlist backdrop if specified
  if (playlist?.backdrop) return playlist.backdrop;

  return null;
}

export const LANGUAGES = ['English', 'Hindi', 'Bengali', 'Other'];

export const LANGUAGE_LABELS = {
  English: 'English',
  Hindi: 'हिन्दी',
  Bengali: 'বাংলা',
  Other: 'Other'
};

export const isTrackInLanguages = (trackLang, selectedLangs) => {
  if (!selectedLangs || selectedLangs.length === 0) return true;
  const tLang = (trackLang || 'English').toLowerCase();
  const lowerSelected = Array.isArray(selectedLangs)
    ? selectedLangs.map(l => String(l).toLowerCase())
    : [String(selectedLangs).toLowerCase()];

  if (lowerSelected.length === 0 || lowerSelected.includes('all')) return true;

  // If all 3 regional languages (English, Hindi, Bengali) are selected, or >= 3 languages are active,
  // treat as full canonical catalog (all 129 songs including universal 'Other' classics)
  const primaryLangs = ['english', 'hindi', 'bengali'];
  const hasAllPrimary = primaryLangs.every(pl => lowerSelected.includes(pl));
  if (hasAllPrimary || lowerSelected.length >= 3) {
    return true;
  }

  return lowerSelected.some(sel => {
    if (sel === 'other') {
      return tLang === 'other' || !primaryLangs.includes(tLang);
    }
    return sel === tLang;
  });
};

export const isTrackGymOnly = (track) => {
  if (!track) return false;
  const checkGym1 = (v) => String(v || '').toLowerCase().includes('gym1');
  if (checkGym1(track.id) || checkGym1(track.genre) || checkGym1(track.section) || checkGym1(track.playlistId)) {
    return true;
  }
  if (Array.isArray(track.genres) && track.genres.some(checkGym1)) return true;
  if (Array.isArray(track.sections) && track.sections.some(checkGym1)) return true;
  return false;
};

export const isTrackChillSleep = (track) => {
  if (!track) return false;
  const checkChillSleep = (v) => {
    const s = String(v || '').toLowerCase();
    return s.includes('chill/sleep') || s === 'chill' || s === 'sleep';
  };
  if (checkChillSleep(track.genre) || checkChillSleep(track.section) || checkChillSleep(track.playlistId)) {
    return true;
  }
  if (Array.isArray(track.genres) && track.genres.some(checkChillSleep)) return true;
  if (Array.isArray(track.sections) && track.sections.some(checkChillSleep)) return true;
  return false;
};

/**
 * Exclude "Other" language songs, "gym1" songs, and "Chill/Sleep" songs from automatic playback
 * unless the user explicitly selected them or is playing a playlist containing them.
 */
export const isAutoPlayEligible = (
  track,
  { selectedLanguages = [], selectedGenre = 'All', isPlaylistActive = false } = {}
) => {
  if (!track) return false;
  if (isPlaylistActive) return true;

  const lowerLangs = Array.isArray(selectedLanguages)
    ? selectedLanguages.map(l => String(l).toLowerCase())
    : [];
  const explicitlyOther = lowerLangs.includes('other');
  const lowerGenre = String(selectedGenre || '').toLowerCase();
  const explicitlyGym = lowerGenre.includes('gym');
  const explicitlyChillSleep = lowerGenre.includes('chill') || lowerGenre.includes('sleep');

  const tLang = String(track.language || 'English').trim().toLowerCase();
  const isOtherLang = tLang === 'other' || (!['english', 'hindi', 'bengali'].includes(tLang) && tLang !== '');
  if (isOtherLang && !explicitlyOther) {
    return false;
  }

  if (isTrackGymOnly(track) && !explicitlyGym) {
    return false;
  }

  if (isTrackChillSleep(track) && !explicitlyChillSleep) {
    return false;
  }

  return true;
};

export const TRACKS = [
  // Iconic Master Classics
  {
    id: 'heavens-door-bob-dylan',
    title: "Knockin' On Heaven's Door",
    artist: 'Bob Dylan',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 150,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/7e/06/12/7e06123a-c3af-75cf-c611-94334cb0bf20/886444247238.jpg/600x600bb.jpg',
    audioUrl: '/assets/audio/sample.mp3',
    youtubeId: 'rm9coqlk8fY',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'lofi-vienna',
    title: 'Vienna',
    artist: 'Billy Joel',
    genre: 'Retro',
    genres: ['Retro', 'Lo-Fi'],
    language: 'English',
    duration: 214,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/37/68/4c/37684c52-dbdf-9bfe-0d87-07492f43dc4c/dj.gmcbwich.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=3jL4S4X97sQ',
    youtubeId: '3jL4S4X97sQ',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'iris-goo-goo-dolls',
    title: 'Iris',
    artist: 'The Goo Goo Dolls',
    genre: 'Indie',
    genres: ['Indie', 'Retro'],
    language: 'English',
    duration: 216,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/2c/13/18/2c131801-00af-58b1-3cc2-13abf4ad5416/093624919162.jpg/600x600bb.jpg',
    audioUrl: '/assets/audio/iris.m4a',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'until-i-found-you-stephen-sanchez',
    title: 'Until I Found You',
    artist: 'Stephen Sanchez',
    genre: 'Retro',
    genres: ['Retro', 'Indie', 'Lo-Fi'],
    language: 'English',
    duration: 175,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/64/d2/c5/64d2c511-67f4-ae09-5153-d39c3da413a3/21UMGIM75467.rgb.jpg/600x600bb.jpg',
    audioUrl: '/assets/audio/until_i_found_you.m4a',
    youtubeId: 'GhQxrCrVSyw',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'agar-tu-hota-ankit-tiwari',
    title: 'Agar Tu Hota',
    artist: 'Ankit Tiwari',
    genre: 'Lo-Fi',
    genres: ['Lo-Fi', 'Peace', 'Chill/Sleep'],
    language: 'Hindi',
    duration: 329,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music112/v4/a4/6c/48/a46c48cb-fba0-dcc8-ab9c-7b5ccef9c25a/8902894357944_cover.jpg/600x600bb.jpg',
    audioUrl: '/assets/audio/agar_tu_hota.m4a',
    youtubeId: '2nVNoKpXl9M',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'indie-faasle-kaavish',
    title: 'Faasle',
    artist: 'Kaavish',
    genre: 'Indie',
    genres: ['Indie', 'Lo-Fi', 'Peace'],
    language: 'Hindi',
    duration: 312,
    cover: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=600&auto=format&fit=crop&q=80',
    youtubeId: '63-a3chbuH8',
    isYouTube: true,
    isOriginalAudio: false
  },

  // Synthwave & Outrun Hits
  {
    id: 'synth-nightcall',
    title: 'Nightcall',
    artist: 'Kavinsky',
    genre: 'Synthwave',
    genres: ['Synthwave', 'Retro'],
    language: 'English',
    duration: 258,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/c1/2d/fe/c12dfe8f-cdf6-e179-d69a-8ec35f760266/00602537248681.rgb.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=MV_3Dpw-BRY',
    youtubeId: 'MV_3Dpw-BRY',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'synth-midnight-city',
    title: 'Midnight City',
    artist: 'M83',
    genre: 'Synthwave',
    genres: ['Synthwave', 'Indie'],
    language: 'English',
    duration: 241,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/cb/7b/a9/cb7ba903-b5f1-cc21-90db-7a81b7aa0997/724596951057.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=dX3k_QDnzHE',
    youtubeId: 'dX3k_QDnzHE',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'synth-blinding-lights',
    title: 'Blinding Lights (Remix)',
    artist: 'The Weeknd & ROSALÍA',
    genre: 'Synthwave',
    genres: ['Synthwave', 'Retro'],
    language: 'English',
    duration: 216,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/61/e7/3f/61e73f94-018d-5f50-50ec-8521952bc72e/20UM1IM11629.rgb.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=4NRXx6U8ABQ',
    youtubeId: '4NRXx6U8ABQ',
    isYouTube: true,
    isOriginalAudio: false
  },

  // Retro 80s Classics
  {
    id: 'retro-tears-for-fears',
    title: 'Everybody Wants to Rule the World',
    artist: 'Tears for Fears',
    genre: 'Retro',
    genres: ['Retro', 'Synthwave'],
    language: 'English',
    duration: 251,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/74/41/43/744143ae-afad-8380-106e-1c1bc48922e4/14UMGIM34762.rgb.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=aGCdLKXNF3w',
    youtubeId: 'aGCdLKXNF3w',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'retro-take-on-me',
    title: 'Take On Me',
    artist: 'a-ha',
    genre: 'Retro',
    genres: ['Retro', 'Synthwave'],
    language: 'English',
    duration: 229,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music/c6/e1/c8/mzi.ixgzfcmc.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=djV11Xbc914',
    youtubeId: 'djV11Xbc914',
    isYouTube: true,
    isOriginalAudio: false
  },

  // Indie Soul
  {
    id: 'indie-the-night-we-met',
    title: 'The Night We Met',
    artist: 'Lord Huron',
    genre: 'Indie',
    genres: ['Indie', 'Lo-Fi'],
    language: 'English',
    duration: 208,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/55/41/4a/55414a18-861a-79d1-e575-5bf8cf205dbe/886445056839_Cover.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=KtlgYxa6BMU',
    youtubeId: 'KtlgYxa6BMU',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'indie-riptide',
    title: 'Riptide',
    artist: 'Vance Joy',
    genre: 'Indie',
    genres: ['Indie', 'Lo-Fi'],
    language: 'English',
    duration: 202,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/7a/1c/65/7a1c6571-34e9-bb77-32be-90c72ba003c0/075679920355.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=uJ_1HMAGb4k',
    youtubeId: 'uJ_1HMAGb4k',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'indie-let-her-go',
    title: 'Let Her Go',
    artist: 'Passenger',
    genre: 'Indie',
    genres: ['Indie', 'Peace'],
    language: 'English',
    duration: 253,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/9b/7e/28/9b7e2896-e049-1663-6791-e0111690ffc1/067003051361.png/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=RBumgq5yVrA',
    youtubeId: 'RBumgq5yVrA',
    isYouTube: true,
    isOriginalAudio: false
  },

  // Lo-Fi Vibes
  {
    id: 'lofi-ocean-eyes',
    title: 'ocean eyes',
    artist: 'Billie Eilish',
    genre: 'Lo-Fi',
    genres: ['Lo-Fi', 'Peace', 'Chill/Sleep'],
    language: 'English',
    duration: 200,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/02/1d/30/021d3036-5503-3ed3-df00-882f2833a6ae/17UM1IM17026.rgb.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=viimfQi_pUw',
    youtubeId: 'viimfQi_pUw',
    isYouTube: true,
    isOriginalAudio: false
  },

  // Peace & Ambient
  {
    id: 'peace-weightless',
    title: 'Weightless',
    artist: 'Marconi Union',
    genre: 'Peace',
    genres: ['Peace', 'Chill/Sleep'],
    language: 'English',
    duration: 480,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/c3/3a/d6/c33ad6a3-ec91-62e4-0912-d4a873d4fed0/cover.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=UfcAVejslrU',
    youtubeId: 'UfcAVejslrU',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'peace-clair-de-lune',
    title: 'Clair de Lune',
    artist: 'Claude Debussy',
    genre: 'Peace',
    genres: ['Peace', 'Chill/Sleep'],
    language: 'English',
    duration: 218,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music/5f/f2/dc/mzi.cjpwuohz.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=WNcsUNKlAKw',
    youtubeId: 'WNcsUNKlAKw',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'peace-river-flows',
    title: 'River Flows In You',
    artist: 'Yiruma',
    genre: 'Peace',
    genres: ['Peace', 'Chill/Sleep'],
    language: 'English',
    duration: 189,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/5f/f4/9b/5ff49b8c-d0bb-3748-14f4-131edfb332ce/first_love_3000.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=7maJOI3QMu0',
    youtubeId: '7maJOI3QMu0',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'chill-gymnopedie',
    title: 'Gymnopedie No.1',
    artist: 'Erik Satie',
    genre: 'Chill/Sleep',
    genres: ['Chill/Sleep', 'Peace'],
    language: 'English',
    duration: 191,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/fd/fe/23/fdfe23c0-ed10-4485-a8e1-702a99a8336c/859712317261_cover.tif/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=AGkWz-2L3KY',
    youtubeId: 'AGkWz-2L3KY',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'chill-blizzard',
    title: 'Blizzard (Pon I)',
    artist: 'Kai Engel',
    genre: 'Chill/Sleep',
    genres: ['Chill/Sleep', 'Peace'],
    language: 'English',
    duration: 182,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/9c/d7/1b/9cd71b1a-5ccf-bad3-9e18-e0df0f1d48d6/5054316171102.png/600x600bb.jpg',
    audioUrl: '/assets/audio/sample.mp3',
    isYouTube: false,
    isOriginalAudio: true
  },

  // Hindi Hits
  {
    id: 'hindi-kesariya',
    title: 'Kesariya (From "Brahmastra")',
    artist: 'Pritam, Arijit Singh & Amitabh Bhattacharya',
    genre: 'Lo-Fi',
    genres: ['Lo-Fi', 'Indie'],
    language: 'Hindi',
    duration: 268,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music112/v4/9f/13/ca/9f13ca3b-e533-03e0-f19a-f0aaa774581d/196589311191.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=BddP6PYo2gs',
    youtubeId: 'BddP6PYo2gs',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'hindi-heeriye',
    title: 'Heeriye',
    artist: 'Jasleen Royal & Arijit Singh',
    genre: 'Indie',
    genres: ['Indie', 'Lo-Fi'],
    language: 'Hindi',
    duration: 195,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/f0/8c/2a/f08c2aeb-3903-8738-d0a5-8c2e4547eed7/5054197711039.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=RLzC55ai0eo',
    youtubeId: 'RLzC55ai0eo',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'hindi-pehli-dafa',
    title: 'Pehli Dafa',
    artist: 'Atif Aslam & Shiraz Uppal',
    genre: 'Lo-Fi',
    genres: ['Lo-Fi', 'Retro'],
    language: 'Hindi',
    duration: 299,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/7e/06/f5/7e06f500-2d05-879b-18a1-e901d1a43d65/8903431633866_cover.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=LcCWFm8hBSA',
    youtubeId: 'LcCWFm8hBSA',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'hindi-tum-se-hi',
    title: 'Tum Se Hi',
    artist: 'Pritam & Mohit Chauhan',
    genre: 'Indie',
    genres: ['Indie', 'Peace'],
    language: 'Hindi',
    duration: 321,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music124/v4/3d/c7/43/3dc74387-e7f4-2342-397c-4cf2037c69a5/8902894623223_cover.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=mt9xg0mmt28',
    youtubeId: 'mt9xg0mmt28',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'hindi-tum-mile',
    title: 'Tum Mile',
    artist: 'Neeraj Shridhar & Pritam',
    genre: 'Retro',
    genres: ['Retro', 'Synthwave'],
    language: 'Hindi',
    duration: 344,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/a7/b4/e3/a7b4e3c0-5407-bb18-09fa-f43e6367ddf5/884977348316.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=1s6Sci8UrxU',
    youtubeId: '1s6Sci8UrxU',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'hindi-apna-bana-le',
    title: 'Apna Bana Le (From "Bhediya")',
    artist: 'Arijit Singh, Sachin-Jigar & Amitabh Bhattacharya',
    genre: 'Peace',
    genres: ['Peace', 'Lo-Fi'],
    language: 'Hindi',
    duration: 262,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/2e/0b/c0/2e0bc070-112f-a827-6ad8-6bc64f7caaff/840214460180.png/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=ElZfdU54Cp8',
    youtubeId: 'ElZfdU54Cp8',
    isYouTube: true,
    isOriginalAudio: false
  },

  // Prateek Kuhad Tracks
  {
    id: 'prateek-kasoor',
    title: 'Kasoor',
    artist: 'Prateek Kuhad',
    genre: 'Indie',
    genres: ['Indie', 'Lo-Fi'],
    language: 'Hindi',
    duration: 198,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/60/d3/e9/60d3e9b3-4991-16bd-1468-ce522245c9e2/cover.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=BmUe3-sfr7E',
    youtubeId: 'BmUe3-sfr7E',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'prateek-cold-mess',
    title: 'cold/mess',
    artist: 'Prateek Kuhad',
    genre: 'Lo-Fi',
    genres: ['Lo-Fi', 'Indie'],
    language: 'English',
    duration: 281,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music114/v4/59/4f/41/594f4117-78b6-0699-340f-84bda46cbe6b/075679801531.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=avHThTm8fug',
    youtubeId: 'avHThTm8fug',
    isYouTube: true,
    isOriginalAudio: false
  },

  // Bengali Tracks
  {
    id: 'bengali-tomake-chai',
    title: 'Tomake Chai',
    artist: 'Arijit Singh',
    genre: 'Lo-Fi',
    genres: ['Lo-Fi', 'Indie'],
    language: 'Bengali',
    duration: 254,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/89/8e/f0/898ef084-7fb7-647f-5789-af30c5277f06/840123900494.png/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=Hk3MaWhFg4A',
    youtubeId: 'Hk3MaWhFg4A',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'bengali-amake-amar-moto',
    title: 'Amake Amar Moto Thakte Dao - Lofi',
    artist: 'Anupam Roy',
    genre: 'Indie',
    genres: ['Indie', 'Lo-Fi'],
    language: 'Bengali',
    duration: 141,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/a7/81/cb/a781cb19-1bf6-f76b-1ca9-3d80c424b458/840123914354.png/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=76OI2ktgIbU',
    youtubeId: '76OI2ktgIbU',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'bengali-mon-majhi-re',
    title: 'Mon Majhi Re',
    artist: 'Arijit Singh',
    genre: 'Peace',
    genres: ['Peace', 'Lo-Fi'],
    language: 'Bengali',
    duration: 308,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music111/v4/48/59/c2/4859c2e5-da42-32cb-0bb0-b169cb769d06/8902894353977_cover.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=V4EVWIgu0y8',
    youtubeId: 'V4EVWIgu0y8',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'bengali-majhe-majhe-tobo',
    title: 'Majhe Majhe Tobo (Original)',
    artist: 'Arindom',
    genre: 'Lo-Fi',
    genres: ['Lo-Fi', 'Indie', 'Peace'],
    language: 'Bengali',
    duration: 262,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/80/d6/d8/80d6d8ef-03fd-991a-4f6c-e2e979355bb7/840123905307.png/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=YsCYLBcDLwg',
    youtubeId: 'YsCYLBcDLwg',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'ghazal-woh-kagaz-ki-kashti',
    title: 'Woh Kagaz Ki Kashti',
    artist: 'Jagjit Singh',
    genre: 'Ghazal',
    genres: ['Ghazal', 'Retro', 'Peace'],
    language: 'Hindi',
    duration: 242,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/a4/09/a3/a409a341-3b7c-0cfa-628d-17e923e42c26/886445587784.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=xEdAiJiwkDE',
    youtubeId: 'xEdAiJiwkDE',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'ghazal-hothon-se-chhoo-lo',
    title: 'Hothon Se Chhoo Lo Tum',
    artist: 'Jagjit Singh',
    genre: 'Ghazal',
    genres: ['Ghazal', 'Retro', 'Chill/Sleep'],
    language: 'Hindi',
    duration: 298,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/b9/8a/be/b98abee7-d5d1-93c6-946a-73b3e8c9735d/886443491403.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=uW6BXxnG5U4',
    youtubeId: 'uW6BXxnG5U4',
    isYouTube: true,
  },
  {
    id: 'country-take-me-home',
    title: 'Take Me Home, Country Roads',
    artist: 'John Denver',
    genre: 'Country',
    genres: ['Country', 'Retro', 'Peace'],
    language: 'English',
    duration: 198,
    cover: 'https://img.youtube.com/vi/1vrEljMfXYo/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=1vrEljMfXYo',
    youtubeId: '1vrEljMfXYo',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'country-tennessee-whiskey',
    title: 'Tennessee Whiskey',
    artist: 'Chris Stapleton',
    genre: 'Country',
    genres: ['Country', 'Indie', 'Chill/Sleep'],
    language: 'English',
    duration: 293,
    cover: 'https://img.youtube.com/vi/4zAThXFOy2c/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=4zAThXFOy2c',
    youtubeId: '4zAThXFOy2c',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'country-ring-of-fire',
    title: 'Ring of Fire',
    artist: 'Johnny Cash',
    genre: 'Country',
    genres: ['Country', 'Retro'],
    language: 'English',
    duration: 157,
    cover: 'https://img.youtube.com/vi/5WyLhwYFgmk/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=5WyLhwYFgmk',
    youtubeId: '5WyLhwYFgmk',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'country-fast-car',
    title: 'Fast Car',
    artist: 'Luke Combs',
    genre: 'Country',
    genres: ['Country', 'Indie'],
    language: 'English',
    duration: 265,
    cover: 'https://img.youtube.com/vi/UR5dciiZvUg/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=UR5dciiZvUg',
    youtubeId: 'UR5dciiZvUg',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'ghazal-chitthi-aayi-hai',
    title: 'Chitthi Aayi Hai',
    artist: 'Pankaj Udhas',
    genre: 'Ghazal',
    genres: ['Ghazal', 'Retro', 'Peace'],
    language: 'Hindi',
    duration: 432,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/5a/8a/85/5a8a8553-90d5-0373-b6d4-20c24296dfa5/8902894358897_cover.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=NzXPEgJIYlU',
    youtubeId: 'NzXPEgJIYlU',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'ghazal-hazaaron-khwaishein',
    title: 'Hazaaron Khwaishein Aisi',
    artist: 'Jagjit Singh',
    genre: 'Ghazal',
    genres: ['Ghazal', 'Retro', 'Chill/Sleep'],
    language: 'Hindi',
    duration: 320,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/a9/39/e4/a939e443-41bb-2dc5-bfeb-2a3b0a233632/886444747517.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=ttkVLGmAiM8',
    youtubeId: 'ttkVLGmAiM8',
    isYouTube: true,
    isOriginalAudio: false
  },
  // --- Master Rock, Indie & Room Poster Classics ---
  {
    id: 'coldplay-the-scientist',
    title: 'The Scientist',
    artist: 'Coldplay',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 310,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/b9/b4/2a/b9b42ad1-1e25-5096-da43-497a247e69a3/190295978051.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=RB-RcX5DS5A',
    youtubeId: 'RB-RcX5DS5A',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'coldplay-clocks',
    title: 'Clocks',
    artist: 'Coldplay',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 308,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/b9/b4/2a/b9b42ad1-1e25-5096-da43-497a247e69a3/190295978051.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=d020hcWA_Wg',
    youtubeId: 'd020hcWA_Wg',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'coldplay-in-my-place',
    title: 'In My Place',
    artist: 'Coldplay',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 228,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/b9/b4/2a/b9b42ad1-1e25-5096-da43-497a247e69a3/190295978051.jpg/600x600bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/7e/4a/64/7e4a6499-cc19-c959-52f4-85d8b112dea2/mzaf_83693645677956157.plus.aac.p.m4a',
    youtubeId: 'gnIZ7RMuLpU',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'coldplay-yellow',
    title: 'Yellow',
    artist: 'Coldplay',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 269,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/03/49/a7/0349a7ce-bc52-25ec-1c64-4e78a6352936/0724352778351.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=yKNxeF4KMsY',
    youtubeId: 'yKNxeF4KMsY',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'radiohead-paranoid-android',
    title: 'Paranoid Android',
    artist: 'Radiohead',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 387,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/ba/65/52/ba6552a4-7901-7290-7608-ca3495fce2a3/634904078121.png/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=fHiGbolFFGw',
    youtubeId: 'fHiGbolFFGw',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'radiohead-karma-police',
    title: 'Karma Police',
    artist: 'Radiohead',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 261,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/ba/65/52/ba6552a4-7901-7290-7608-ca3495fce2a3/634904078121.png/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=1uYWYWPc9HU',
    youtubeId: '1uYWYWPc9HU',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'radiohead-no-surprises',
    title: 'No Surprises',
    artist: 'Radiohead',
    genre: 'Retro',
    genres: ['Retro', 'Lo-Fi', 'Indie'],
    language: 'English',
    duration: 228,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/ba/65/52/ba6552a4-7901-7290-7608-ca3495fce2a3/634904078121.png/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=u5CVsCnxyXg',
    youtubeId: 'u5CVsCnxyXg',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'radiohead-creep',
    title: 'Creep',
    artist: 'Radiohead',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 238,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/4a/c0/8d/4ac08d27-6f89-8d19-bb17-bdf242cf1a63/634904078121.png/600x600bb.jpg',
    audioUrl: '/assets/audio/creep.m4a',
    youtubeId: 'XFkzRNyygfk',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'oasis-live-forever',
    title: 'Live Forever',
    artist: 'Oasis',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 276,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/9f/e7/ea/9fe7eac2-87dc-c1df-3333-dc30b82bdd74/5051961006100.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=i_2mWhfOhGU',
    youtubeId: 'i_2mWhfOhGU',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'oasis-supersonic',
    title: 'Supersonic',
    artist: 'Oasis',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 284,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/9f/e7/ea/9fe7eac2-87dc-c1df-3333-dc30b82bdd74/5051961006100.jpg/600x600bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/02/ab/ec/02abec76-a378-d36e-a6dd-82e58f43ad2b/mzaf_11427168020249085072.plus.aac.p.m4a',
    youtubeId: 'OjyBRNHkLnI',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'oasis-rock-n-roll-star',
    title: "Rock 'n' Roll Star",
    artist: 'Oasis',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 323,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/9f/e7/ea/9fe7eac2-87dc-c1df-3333-dc30b82bdd74/5051961006100.jpg/600x600bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/c5/ba/1c/c5ba1c69-10f8-a48c-f680-5370f2cc535e/mzaf_11095103929295699420.plus.aac.p.m4a',
    youtubeId: 'sar5cRfzfzw',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'oasis-slide-away',
    title: 'Slide Away',
    artist: 'Oasis',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 393,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/9f/e7/ea/9fe7eac2-87dc-c1df-3333-dc30b82bdd74/5051961006100.jpg/600x600bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/db/5e/e8/db5ee8c8-5018-6245-5476-665fdb3fbeac/mzaf_12235809280652988610.plus.aac.p.m4a',
    youtubeId: 'nkCTgnv9XW8',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'oasis-wonderwall',
    title: 'Wonderwall',
    artist: 'Oasis',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 258,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/9f/e7/ea/9fe7eac2-87dc-c1df-3333-dc30b82bdd74/5051961006100.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=6hzrDeceEKc',
    youtubeId: '6hzrDeceEKc',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'oasis-dont-look-back-in-anger',
    title: "Don't Look Back in Anger",
    artist: 'Oasis',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 288,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/9f/e7/ea/9fe7eac2-87dc-c1df-3333-dc30b82bdd74/5051961006100.jpg/600x600bb.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=cmpRLQZkTb8',
    youtubeId: 'cmpRLQZkTb8',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'billy-joel-piano-man',
    title: 'Piano Man',
    artist: 'Billy Joel',
    genre: 'Retro',
    genres: ['Retro', 'Lo-Fi'],
    language: 'English',
    duration: 340,
    cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
    audioUrl: 'https://www.youtube.com/watch?v=gxEPV4kolz0',
    youtubeId: 'gxEPV4kolz0',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'suzonn-tu-jo-paas',
    title: 'Tu Jo Paas',
    artist: 'Suzonn',
    genre: 'Indie',
    genres: ['Indie', 'Peace'],
    language: 'Hindi',
    duration: 213,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/fb/2c/7b/fb2c7b7f-e892-da5a-7cf9-5816e6d89257/cover.jpg/600x600bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview126/v4/28/67/b5/2867b506-d94b-77b0-9d17-f3cf85bbd69e/mzaf_4533470422951403675.plus.aac.p.m4a',
    youtubeId: 'r2tGKy2LE84',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'hindi-kho-gaye-hum-kahaan',
    title: 'Kho Gaye Hum Kahaan',
    artist: 'Jasleen Royal & Prateek Kuhad',
    genre: 'Indie',
    genres: ['Indie', 'Lo-Fi', 'Peace'],
    language: 'Hindi',
    duration: 213,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/14/b8/58/14b85883-40a4-0a2e-de65-130f55726ee6/840780180390.png/600x600bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/f9/e2/fe/f9e2fe6c-8d1b-df0b-7725-e5c5c43f81f0/mzaf_8867008531454071213.plus.aac.p.m4a',
    youtubeId: 'VA0V8rQpqwQ',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'hindi-mera-mann-kehne-laga',
    title: 'Mera Mann Kehne Laga',
    artist: 'Falak Shabir',
    genre: 'Indie',
    genres: ['Indie', 'Lo-Fi'],
    language: 'Hindi',
    duration: 227,
    cover: 'https://is1-ssl.mzstatic.com/image/thumb/Music128/v4/f1/00/35/f10035fd-334b-4f92-a84b-3da5d806fa55/8903431652522_cover.jpg/600x600bb.jpg',
    audioUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/8a/d3/2e/8ad32e15-237e-7b9e-723c-48d9e542c437/mzaf_14961273062013826700.plus.aac.p.m4a',
    youtubeId: '8kxufj_snhI',
    isYouTube: false,
    isOriginalAudio: true
  },
  {
    id: 'hindi-arz-kiya-hai',
    title: 'Arz Kiya Hai',
    artist: 'Anuv Jain',
    genre: 'Indie',
    genres: ['Indie', 'Peace'],
    language: 'Hindi',
    duration: 210,
    cover: 'https://img.youtube.com/vi/-BJt4fCAtZE/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=-BJt4fCAtZE',
    youtubeId: '-BJt4fCAtZE',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'hindi-tere-pyaar-mein',
    title: 'Tere Pyaar Mein',
    artist: 'Kaavish',
    genre: 'Peace',
    genres: ['Peace', 'Indie', 'Lo-Fi'],
    language: 'Hindi',
    duration: 320,
    cover: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=600&auto=format&fit=crop&q=80',
    audioUrl: 'https://www.youtube.com/watch?v=kfKP4o-bXzM',
    youtubeId: 'kfKP4o-bXzM',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'bengali-majhey-tobo',
    title: 'Majhey Majhey Tobo',
    artist: 'Taposh feat. Mahtim Shakib',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'Bengali',
    duration: 310,
    cover: 'https://img.youtube.com/vi/QZYDmwpVDGs/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=QZYDmwpVDGs',
    youtubeId: 'QZYDmwpVDGs',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'synth-free-bird',
    title: 'Free Bird',
    artist: 'Lynyrd Skynyrd',
    genre: 'Retro',
    genres: ['Retro', 'Synthwave'],
    language: 'English',
    duration: 548,
    cover: 'https://img.youtube.com/vi/MQNRKX8GwPo/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=MQNRKX8GwPo',
    youtubeId: 'MQNRKX8GwPo',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'retro-american-pie',
    title: 'American Pie',
    artist: 'Don McLean',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 512,
    cover: 'https://img.youtube.com/vi/3xyEjNg4TcQ/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=3xyEjNg4TcQ',
    youtubeId: '3xyEjNg4TcQ',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'retro-have-you-ever-seen-the-rain',
    title: 'Have You Ever Seen The Rain',
    artist: 'Creedence Clearwater Revival',
    genre: 'Retro',
    genres: ['Retro', 'Indie'],
    language: 'English',
    duration: 160,
    cover: 'https://img.youtube.com/vi/JKES3yfnD9U/hqdefault.jpg',
    audioUrl: 'https://www.youtube.com/watch?v=JKES3yfnD9U',
    youtubeId: 'JKES3yfnD9U',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'stay-with-me-miki-matsubara',
    title: 'Stay With Me',
    artist: 'Miki Matsubara',
    genre: 'Retro',
    genres: ['Retro', 'Lo-Fi', 'Synthwave'],
    language: 'Other',
    duration: 298,
    cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
    audioUrl: 'https://www.youtube.com/watch?v=DhATYhwoFVk',
    youtubeId: 'DhATYhwoFVk',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'besame-mucho-consuelo-velazquez',
    title: 'Bésame Mucho',
    artist: 'Consuelo Velázquez',
    genre: 'Retro',
    genres: ['Retro', 'Peace', 'Indie'],
    language: 'Other',
    duration: 240,
    cover: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=600&auto=format&fit=crop&q=80',
    audioUrl: 'https://www.youtube.com/watch?v=ZIlejZpCZg0',
    youtubeId: 'ZIlejZpCZg0',
    isYouTube: true,
    isOriginalAudio: false
  },
  {
    id: 'la-vie-en-rose-edith-piaf',
    title: 'La Vie En Rose',
    artist: 'Édith Piaf',
    genre: 'Retro',
    genres: ['Retro', 'Peace'],
    language: 'Other',
    duration: 185,
    cover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&auto=format&fit=crop&q=80',
    audioUrl: 'https://www.youtube.com/watch?v=-0KvBnIvTFs',
    youtubeId: '-0KvBnIvTFs',
    isYouTube: true,
    isOriginalAudio: false
  }
].map(track => ({
  ...track,
  isPublic: true,
  isOfficial: true,
  publishedBy: 'Musicly'
}));

export const SCENES = [
  {
    id: 'cozy_bedroom',
    name: 'Cozy Bedroom Studio',
    image: '/assets/images/cozy_bedroom.jpg',
    desc: 'Warm glow, neon sign, guitar, candle & coding monitors'
  },
  {
    id: 'vinyl',
    name: 'VINYL',
    image: '/assets/images/vinyl_scene_preview.jpg',
    desc: 'Where the old records meet a new rhythm.',
    isInteractive: true,
    isTheme: true,
    isPremium: true,
    primaryColor: '#121214',
    secondaryColor: '#2b2b2f',
    glowColor: 'rgba(20, 20, 20, 0.35)'
  },
  {
    id: 'vibe_carousel',
    name: 'After Hours',
    image: '/assets/images/after_hours_scene.jpg',
    desc: '3D cylindrical glass card gallery with reflections, vibe exploration & instant play',
    isInteractive: true,
    isTheme: true,
    isPremium: true,
    primaryColor: '#f59e0b',
    secondaryColor: '#d97706',
    glowColor: 'rgba(245, 158, 11, 0.35)'
  },
  {
    id: 'minimal_studio',
    name: 'Minimal',
    image: '/assets/images/zenitsu_clean_wallpaper.jpg',
    desc: 'Calm, architectural, editorial music workstation with tactile asymmetric composition',
    isInteractive: true,
    isTheme: true,
    isPremium: true,
    primaryColor: '#f59e0b',
    secondaryColor: '#e0a96d',
    glowColor: 'rgba(245, 158, 11, 0.25)'
  },
  {
    id: 'mosswood',
    name: 'Mosswood',
    image: '/assets/images/mosswood_scene.webp?v=4',
    desc: 'Lush monstera canopy with a curious tree frog — supporter exclusive.',
    isInteractive: true,
    isTheme: true,
    isPremium: true,
    requiresCoffeeDonation: true,
    primaryColor: '#4ade80',
    secondaryColor: '#166534',
    glowColor: 'rgba(74, 222, 128, 0.35)'
  }
];
