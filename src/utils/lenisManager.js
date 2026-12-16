import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

const nestedInstances = new WeakMap();

export function getLenisInstance(el) {
  if (!el) return null;
  return nestedInstances.get(el) || null;
}

function isScrollableY(el) {
  if (!el || el === document.documentElement || el === document.body) return false;
  if (el.hasAttribute('data-lenis-native')) return false;
  if (el.scrollHeight <= el.clientHeight + 2) return false;
  const style = window.getComputedStyle(el);
  const overflowY = style.overflowY;
  return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
}

function findScrollableAncestor(target) {
  let node = target instanceof Element ? target : target?.parentElement;
  while (node && node !== document.documentElement && node !== document.body) {
    if (isScrollableY(node)) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * Initializes global Lenis smooth scrolling on the root window AND
 * automatically attaches smooth Lenis instances to nested scrollable
 * containers (modals, drawers, playlists, Admin Dashboard, About Us, etc.).
 */
export function initMusiclyLenis() {
  if (typeof window === 'undefined') return () => {};

  const activeNestedContainers = new Set();

  const cleanupDisconnected = () => {
    for (const el of activeNestedContainers) {
      if (!el.isConnected) {
        const instance = nestedInstances.get(el);
        if (instance) {
          try {
            instance.destroy();
          } catch {}
          nestedInstances.delete(el);
        }
        activeNestedContainers.delete(el);
      }
    }
  };

  const rootLenis = new Lenis({
    autoRaf: true,
    lerp: 0.11,
    smoothWheel: true,
    wheelMultiplier: 1.0,
    touchMultiplier: 1.0,
    syncTouch: false,
    prevent: (node) => {
      if (!node || typeof node.closest !== 'function') return false;
      if (node.closest('[data-lenis-prevent], [data-lenis-native], .cinematic-opening-screen')) return true;
      return Boolean(findScrollableAncestor(node));
    }
  });

  const handleCaptureWheel = (e) => {
    if (!e || e.ctrlKey) return;
    const target = e.target;
    if (target instanceof Element && target.closest('[data-lenis-prevent], [data-lenis-native], .cinematic-opening-screen')) {
      return;
    }

    const scrollContainer = findScrollableAncestor(target);
    if (!scrollContainer) return;

    if (!nestedInstances.has(scrollContainer)) {
      cleanupDisconnected();
      // Ensure CSS scroll-behavior: smooth (inline or stylesheet) doesn't fight Lenis RAF interpolation
      const computedBehavior = window.getComputedStyle(scrollContainer).scrollBehavior;
      if (scrollContainer.style.scrollBehavior === 'smooth' || computedBehavior === 'smooth') {
        scrollContainer.style.scrollBehavior = 'auto';
      }
      const nestedLenis = new Lenis({
        wrapper: scrollContainer,
        content: scrollContainer,
        eventsTarget: scrollContainer,
        autoRaf: true,
        lerp: 0.18,
        smoothWheel: true,
        wheelMultiplier: 1.0,
        touchMultiplier: 1.0,
        syncTouch: false,
        overscroll: false
      });
      nestedLenis.__lastScrollHeight = scrollContainer.scrollHeight;
      nestedLenis.__lastClientHeight = scrollContainer.clientHeight;
      nestedInstances.set(scrollContainer, nestedLenis);
      activeNestedContainers.add(scrollContainer);
    } else {
      const existingLenis = nestedInstances.get(scrollContainer);
      if (
        existingLenis &&
        (existingLenis.__lastScrollHeight !== scrollContainer.scrollHeight ||
          existingLenis.__lastClientHeight !== scrollContainer.clientHeight)
      ) {
        existingLenis.__lastScrollHeight = scrollContainer.scrollHeight;
        existingLenis.__lastClientHeight = scrollContainer.clientHeight;
        try {
          existingLenis.resize();
        } catch {}
      }
    }
  };

  window.addEventListener('wheel', handleCaptureWheel, { capture: true, passive: true });
  const cleanupInterval = window.setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return;
    cleanupDisconnected();
  }, 15000);

  return () => {
    window.removeEventListener('wheel', handleCaptureWheel, { capture: true });
    window.clearInterval(cleanupInterval);
    try {
      rootLenis.destroy();
    } catch {}
    for (const el of activeNestedContainers) {
      const instance = nestedInstances.get(el);
      if (instance) {
        try {
          instance.destroy();
        } catch {}
      }
    }
    activeNestedContainers.clear();
  };
}
