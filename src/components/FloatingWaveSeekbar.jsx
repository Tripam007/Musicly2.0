import React, { useMemo } from 'react';

const GENRE_PALETTES = {
  retro: ['#f59e0b', '#fb7185', '#fde68a'],
  indie: ['#7dd3fc', '#c4b5fd', '#f3efe9'],
  'lo-fi': ['#f9a8d4', '#a5b4fc', '#fde68a'],
  synthwave: ['#c084fc', '#38bdf8', '#f472b6'],
  peace: ['#5eead4', '#a7f3d0', '#f0f9ff'],
  'chill/sleep': ['#818cf8', '#93c5fd', '#e0e7ff'],
};

const FALLBACK_PALETTES = [
  ['#93c5fd', '#e2e8f0', '#fbbf24'],
  ['#6ee7b7', '#bae6fd', '#fef3c7'],
  ['#fca5a5', '#fcd34d', '#f5f5f4'],
  ['#d8b4fe', '#7dd3fc', '#f8fafc'],
  ['#fdba74', '#f9a8d4', '#fef9c3'],
  ['#5eead4', '#c4b5fd', '#f1f5f9'],
];

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getSongWavePalette(track) {
  const key = (track?.genre || '').toLowerCase().trim();
  const seed = hashString(`${track?.id || ''}|${track?.title || ''}|${track?.artist || ''}`);
  const base = Object.entries(GENRE_PALETTES).find(([k]) => key.includes(k))?.[1]
    || FALLBACK_PALETTES[seed % FALLBACK_PALETTES.length];
  // Rotate palette slightly per song so adjacent songs feel distinct
  const shift = seed % 3;
  return [base[shift], base[(shift + 1) % 3], base[(shift + 2) % 3]];
}

export default function FloatingWaveSeekbar({
  track,
  currentTime = 0,
  duration = 0,
  isPlaying = false,
  onSeek,
}) {
  const safeDuration = duration && !isNaN(duration) && duration > 0 ? duration : 0;
  const safeCurrent = currentTime && !isNaN(currentTime) && currentTime > 0
    ? Math.min(safeDuration || currentTime, currentTime)
    : 0;
  const pct = safeDuration > 0 ? Math.max(0, Math.min(100, (safeCurrent / safeDuration) * 100)) : 0;

  const [c1, c2, c3] = useMemo(() => getSongWavePalette(track), [track?.id, track?.title, track?.artist, track?.genre]);

  const handleChange = (e) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) onSeek?.(val);
  };

  return (
    <div
      className={`fws-wrap ${isPlaying ? 'playing' : 'paused'}`}
      style={{
        '--fws-pct': `${pct}%`,
        '--fws-c1': c1,
        '--fws-c2': c2,
        '--fws-c3': c3,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Floating multi-layered vibe waves rising above the played track */}
      <div className="fws-wave-clip" aria-hidden="true">
        <svg className="fws-wave-svg fws-wave-1" viewBox="0 0 240 16" preserveAspectRatio="none">
          <path d="M0,16 L0,10 Q20,2 40,10 T80,10 T120,10 T160,10 T200,10 T240,10 L240,16 Z" fill={c1} />
        </svg>
        <svg className="fws-wave-svg fws-wave-2" viewBox="0 0 240 16" preserveAspectRatio="none">
          <path d="M0,16 L0,11 Q30,3 60,11 T120,11 T180,11 T240,11 L240,16 Z" fill={c2} />
        </svg>
        <svg className="fws-wave-svg fws-wave-3" viewBox="0 0 240 16" preserveAspectRatio="none">
          <path d="M0,16 L0,12 Q15,6 30,12 T60,12 T90,12 T120,12 T150,12 T180,12 T210,12 T240,12 L240,16 Z" fill={c3} />
        </svg>
      </div>

      {/* Unplayed track */}
      <div className="fws-track-bg" aria-hidden="true" />
      {/* Played track fill */}
      <div className="fws-track-fill" aria-hidden="true" />
      {/* Glowing hollow ring thumb */}
      <div className="fws-thumb" aria-hidden="true" />

      {/* Interactive native range overlay */}
      <input
        type="range"
        className="fws-input"
        min={0}
        max={safeDuration || 100}
        step={0.1}
        value={safeCurrent}
        onChange={handleChange}
        aria-label="Seek song progress"
      />
    </div>
  );
}
