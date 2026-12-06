export const ANON_AVATAR_STORAGE_KEY = 'musicly_anon_avatar_id';

export const ANONYMOUS_AVATARS = [
  {
    id: 'study-skeleton',
    label: 'Study Till Death',
    src: '/assets/images/avatars/study_skeleton.jpg',
    vibes: ['lo-fi', 'lofi', 'chill/sleep', 'chill', 'sleep', 'indie', 'study']
  },
  {
    id: 'starry-night',
    label: 'Starry Night',
    src: '/assets/images/avatars/starry_night.jpg',
    vibes: ['peace', 'retro', 'classic', 'ghazal', 'instrumental', 'acoustic']
  },
  {
    id: 'crimson-sky',
    label: 'Crimson Arch',
    src: '/assets/images/avatars/crimson_sky.jpg',
    vibes: ['synthwave', 'indie', 'country', 'retro', 'pop']
  },
  {
    id: 'noir-coffee',
    label: 'Noir Coffee',
    src: '/assets/images/avatars/noir_coffee.jpg',
    vibes: ['lo-fi', 'lofi', 'ghazal', 'retro', 'peace', 'chill/sleep', 'jazz', 'after hours']
  }
];

/**
 * Pick a random anonymous avatar matching the current song's genre / vibe.
 * Avoids repeating the previous avatar when multiple matches exist.
 */
export function getVibeMatchedAnonymousAvatar(track, previousAvatarId = null) {
  const genreTokens = [];
  if (track?.genre) {
    String(track.genre)
      .split(',')
      .forEach((g) => {
        const trimmed = g.trim().toLowerCase();
        if (trimmed) genreTokens.push(trimmed);
      });
  }
  if (Array.isArray(track?.genres)) {
    track.genres.forEach((g) => {
      const trimmed = String(g || '').trim().toLowerCase();
      if (trimmed) genreTokens.push(trimmed);
    });
  }

  let candidates = ANONYMOUS_AVATARS.filter((avatar) =>
    genreTokens.some((token) =>
      avatar.vibes.some((v) => token.includes(v) || v.includes(token))
    )
  );

  if (candidates.length === 0) {
    candidates = ANONYMOUS_AVATARS;
  }

  if (candidates.length > 1 && previousAvatarId) {
    const filtered = candidates.filter((a) => a.id !== previousAvatarId);
    if (filtered.length > 0) {
      candidates = filtered;
    }
  }

  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index] || ANONYMOUS_AVATARS[0];
}
