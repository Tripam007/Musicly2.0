import React from 'react';
import '../styles/dayNightToggle.css';

export function getInitialMobileTheme() {
  if (typeof window === 'undefined') return 'dark';
  try {
    return localStorage.getItem('musicly_mobile_theme') === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyMobileTheme(theme) {
  if (typeof document === 'undefined') return;
  const isLight = theme === 'light';
  document.documentElement.setAttribute('data-mobile-theme', isLight ? 'light' : 'dark');
  document.body.classList.toggle('mobile-light-mode', isLight);
  try {
    localStorage.setItem('musicly_mobile_theme', isLight ? 'light' : 'dark');
  } catch {}
}

export default function DayNightToggle({ theme = 'dark', onToggle }) {
  const isDark = theme !== 'light';

  return (
    <button
      type="button"
      className={`dnt-switch ${isDark ? 'is-night' : 'is-day'}`}
      onClick={(e) => {
        e.stopPropagation();
        try {
          navigator.vibrate?.(12);
        } catch {}
        onToggle?.();
      }}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {/* Sky backdrop + concentric radial halo rings */}
      <span className="dnt-sky-layer" aria-hidden="true">
        <span className="dnt-ring dnt-ring-1" />
        <span className="dnt-ring dnt-ring-2" />
        <span className="dnt-ring dnt-ring-3" />
      </span>

      {/* Fluffy layered day clouds */}
      <span className="dnt-clouds" aria-hidden="true">
        <span className="dnt-cloud-back" />
        <span className="dnt-cloud-front" />
      </span>

      {/* Twinkling night stars */}
      <span className="dnt-stars" aria-hidden="true">
        <i className="dnt-star dnt-s1" />
        <i className="dnt-star dnt-s2" />
        <i className="dnt-star dnt-s3" />
        <i className="dnt-dot dnt-d1" />
        <i className="dnt-dot dnt-d2" />
      </span>

      {/* Sliding Sun <-> Cratered Moon orb */}
      <span className="dnt-orb" aria-hidden="true">
        <span className="dnt-moon-face">
          <i className="dnt-crater dnt-c1" />
          <i className="dnt-crater dnt-c2" />
          <i className="dnt-crater dnt-c3" />
        </span>
      </span>
    </button>
  );
}
