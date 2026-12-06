import { firestore } from '../firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';

export const ANON_AVATAR_STORAGE_KEY = 'musicly_anon_avatar_id';
const CUSTOM_AVATARS_LOCAL_KEY = 'musicly_custom_anon_avatars';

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

export function getLocalCustomAnonAvatars() {
  try {
    const raw = localStorage.getItem(CUSTOM_AVATARS_LOCAL_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(a => a && a.id && a.src) : [];
  } catch {
    return [];
  }
}

export async function saveCustomAnonAvatars(customList) {
  const clean = (Array.isArray(customList) ? customList : []).filter(a => a && a.id && a.src);
  try {
    localStorage.setItem(CUSTOM_AVATARS_LOCAL_KEY, JSON.stringify(clean));
  } catch {}
  if (firestore) {
    try {
      await setDoc(doc(firestore, 'public_settings', 'anon_avatars'), {
        avatars: clean,
        updatedAt: Date.now()
      }, { merge: true });
    } catch (err) {
      console.warn('Firestore anon_avatars save notice:', err);
    }
  }
  return clean;
}

export function subscribeCustomAnonAvatars(onUpdate) {
  if (!firestore) return () => {};
  try {
    const ref = doc(firestore, 'public_settings', 'anon_avatars');
    getDoc(ref).then((snap) => {
      if (snap.exists() && Array.isArray(snap.data()?.avatars)) {
        const clean = snap.data().avatars.filter(a => a && a.id && a.src);
        try { localStorage.setItem(CUSTOM_AVATARS_LOCAL_KEY, JSON.stringify(clean)); } catch {}
        onUpdate(clean);
      }
    }).catch(() => {});

    return onSnapshot(ref, (snap) => {
      if (snap.exists() && Array.isArray(snap.data()?.avatars)) {
        const clean = snap.data().avatars.filter(a => a && a.id && a.src);
        try { localStorage.setItem(CUSTOM_AVATARS_LOCAL_KEY, JSON.stringify(clean)); } catch {}
        onUpdate(clean);
      }
    }, () => {});
  } catch {
    return () => {};
  }
}

/**
 * Compress an uploaded image file to a 256x256 square-ish JPEG data URL for fast avatar storage.
 */
export function compressAvatarImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Pick a random anonymous avatar matching the current song's genre / vibe.
 * Avoids repeating the previous avatar when multiple matches exist.
 */
export function getVibeMatchedAnonymousAvatar(track, previousAvatarId = null, availableAvatars = ANONYMOUS_AVATARS) {
  const pool = Array.isArray(availableAvatars) && availableAvatars.length > 0
    ? availableAvatars
    : ANONYMOUS_AVATARS;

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

  let candidates = pool.filter((avatar) =>
    Array.isArray(avatar.vibes) &&
    genreTokens.some((token) =>
      avatar.vibes.some((v) => token.includes(v) || v.includes(token))
    )
  );

  if (candidates.length === 0) {
    candidates = pool;
  }

  if (candidates.length > 1 && previousAvatarId) {
    const filtered = candidates.filter((a) => a.id !== previousAvatarId);
    if (filtered.length > 0) {
      candidates = filtered;
    }
  }

  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index] || pool[0];
}
