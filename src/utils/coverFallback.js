export const DEFAULT_TRACK_COVER = '/assets/images/default_track_cover.jpg';

export function getSafeTrackCover(cover) {
  if (typeof cover === 'string' && cover.trim().length > 0) {
    return cover;
  }
  return DEFAULT_TRACK_COVER;
}

export function handleTrackCoverError(e) {
  const img = e?.currentTarget;
  if (!img || img.dataset.fallbackCoverApplied === '1') return;
  img.dataset.fallbackCoverApplied = '1';
  img.src = DEFAULT_TRACK_COVER;
}

export function handleTrackCoverLoad(e) {
  const img = e?.currentTarget;
  if (!img || img.dataset.fallbackCoverApplied === '1') return;
  const src = img.currentSrc || img.src || '';
  // YouTube returns a 120x90 gray "[ ... ]" placeholder image when a thumbnail is unavailable
  if ((src.includes('img.youtube.com') || src.includes('i.ytimg.com')) && img.naturalWidth === 120 && img.naturalHeight === 90) {
    img.dataset.fallbackCoverApplied = '1';
    img.src = DEFAULT_TRACK_COVER;
  }
}
