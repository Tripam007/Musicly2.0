import { lazy } from 'react';

const RELOAD_KEY = 'musicly_chunk_reload_at';

export function isChunkLoadError(err) {
  const msg = String(err?.message || err || '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('Loading chunk') ||
    msg.includes('Unable to preload CSS') ||
    msg.includes('Expected a JavaScript') ||
    msg.includes('MIME type') ||
    err?.name === 'ChunkLoadError'
  );
}

export function triggerSafeChunkReload() {
  if (typeof window === 'undefined') return false;
  try {
    const last = parseInt(sessionStorage.getItem(RELOAD_KEY) || '0', 10);
    if (Date.now() - last > 15000) {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      window.location.reload();
      return true;
    }
  } catch {}
  return false;
}

/**
 * React.lazy wrapper that automatically recovers from stale chunk hashes
 * after a new Vercel deployment by performing a one-time safe page reload.
 * Never hangs Suspense indefinitely if the browser delays or blocks the reload.
 */
export function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (err) {
      if (isChunkLoadError(err) && triggerSafeChunkReload()) {
        // Wait briefly for the page reload to take effect; if it doesn't, surface the error
        // to ErrorBoundary (which shows a Reload button) instead of staying stuck on the skeleton.
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      throw err;
    }
  });
}
