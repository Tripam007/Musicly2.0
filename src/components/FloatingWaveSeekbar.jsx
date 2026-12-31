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
  const shift = seed % 3;
  return [base[shift], base[(shift + 1) % 3], base[(shift + 2) % 3]];
}

// Each wave repeats its exact pattern twice across viewBox width 480 (0..240 == 240..480)
// so translate3d(-50%, 0, 0) loops with ZERO seam jump and 100% GPU compositing.
const WAVE_1_PATH =
  'M0,16 L0,10 C20,3 40,3 60,10 C80,15 100,15 120,10 C140,3 160,3 180,10 C200,15 220,15 240,10 ' +
  'C260,3 280,3 300,10 C320,15 340,15 360,10 C380,3 400,3 420,10 C440,15 460,15 480,10 L480,16 Z';

const WAVE_2_PATH =
  'M0,16 L0,11 C30,4 50,4 80,11 C110,15 130,15 160,11 C190,4 210,4 240,11 ' +
  'C270,4 290,4 320,11 C350,15 370,15 400,11 C430,4 450,4 480,11 L480,16 Z';

const WAVE_3_PATH =
  'M0,16 L0,12 C15,7 25,7 40,12 C55,15 65,15 80,12 C95,7 105,7 120,12 C135,15 145,15 160,12 C175,7 185,7 200,12 C215,15 225,15 240,12 ' +
  'C255,7 265,7 280,12 C295,15 305,15 320,12 C335,7 345,7 360,12 C375,15 385,15 400,12 C415,7 425,7 440,12 C455,15 465,15 480,12 L480,16 Z';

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

  const [c1, c2, c3] = useMemo(
    () => getSongWavePalette(track),
    [track?.id, track?.title, track?.artist, track?.genre]
  );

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
      <div className="fws-wave-clip" aria-hidden="true">
        <div className="fws-wave-track fws-wave-1">
          <svg viewBox="0 0 480 16" preserveAspectRatio="none">
            <path d={WAVE_1_PATH} fill={c1} />
          </svg>
        </div>
        <div className="fws-wave-track fws-wave-2">
          <svg viewBox="0 0 480 16" preserveAspectRatio="none">
            <path d={WAVE_2_PATH} fill={c2} />
          </svg>
        </div>
        <div className="fws-wave-track fws-wave-3">
          <svg viewBox="0 0 480 16" preserveAspectRatio="none">
            <path d={WAVE_3_PATH} fill={c3} />
          </svg>
        </div>
      </div>

      <div className="fws-track-bg" aria-hidden="true" />
      <div className="fws-track-fill" aria-hidden="true" />
      <div className="fws-thumb" aria-hidden="true" />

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
