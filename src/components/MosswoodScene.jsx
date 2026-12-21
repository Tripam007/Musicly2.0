import React, { useState, useEffect } from 'react';
import { Play, Pause, SkipBack, SkipForward, Music, Image as ImageIcon, X, Heart } from 'lucide-react';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';

const BARS = 22;

export default function MosswoodScene({
  currentScene,
  currentTrack,
  isPlaying,
  currentTime = 0,
  duration = 0,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  onOpenPlaylistDrawer,
  onOpenSceneModal,
  onClose,
  isFavorite = false,
  onToggleFavorite,
}) {
  const [now, setNow] = useState(() => new Date());
  const [is24Hour, setIs24Hour] = useState(true);
  const [barHeights, setBarHeights] = useState(() =>
    Array.from({ length: BARS }, (_, i) => 22 + Math.abs(Math.sin(i * 0.7)) * 45)
  );

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const id = setInterval(() => {
      setBarHeights((prev) =>
        prev.map((_, i) => {
          const wave = Math.sin(Date.now() * 0.005 + i * 0.55) * 28 + 38;
          const jitter = Math.random() * 26;
          return Math.max(12, Math.min(96, wave + jitter));
        })
      );
    }, 180);
    return () => clearInterval(id);
  }, [isPlaying]);

  const hours = now.getHours();
  const displayHour = is24Hour
    ? String(hours).padStart(2, '0')
    : String(hours % 12 || 12).padStart(2, '0');
  const displayMin = String(now.getMinutes()).padStart(2, '0');
  const dayLabel = now.toLocaleDateString('en-US', { weekday: 'short' });
  const dateLabel = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const pct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const bgImage = currentScene?.image || '/assets/images/mosswood_scene.webp?v=3';

  return (
    <div
      className="mosswood-scene-root"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        backgroundColor: '#05130a',
        backgroundImage: `url(${bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      {/* Subtle deep-canopy edge vignette */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 55%, transparent 45%, rgba(2, 12, 6, 0.55) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Top-Right Scene Actions */}
      <div
        style={{
          position: 'absolute',
          top: 22,
          right: 24,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          zIndex: 10,
        }}
      >
        <button
          type="button"
          onClick={onOpenSceneModal}
          style={pillBtnStyle}
          title="Switch Scene"
        >
          <ImageIcon size={14} />
          <span>Scene</span>
        </button>
        <button
          type="button"
          onClick={onOpenPlaylistDrawer}
          style={pillBtnStyle}
          title="Open Library"
        >
          <Music size={14} />
          <span>Library</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          style={{ ...pillBtnStyle, padding: '8px 10px' }}
          title="Return to Studio"
          aria-label="Exit Mosswood Scene"
        >
          <X size={15} />
        </button>
      </div>

      {/* Top-Left Visualizer + Now Playing Green Glass Widget */}
      <div
        style={{
          position: 'absolute',
          top: 24,
          left: 26,
          width: 'min(278px, 76vw)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: 10,
        }}
      >
        {/* Dancing Moss-Green Bars */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 3,
            height: 44,
            padding: '0 6px',
          }}
          aria-hidden="true"
        >
          {barHeights.map((h, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                height: `${isPlaying ? h : 16}%`,
                borderRadius: 999,
                background:
                  'linear-gradient(180deg, #bef264 0%, #4ade80 65%, #166534 100%)',
                boxShadow: isPlaying ? '0 0 8px rgba(134, 239, 172, 0.35)' : 'none',
                transition: 'height 0.18s ease',
              }}
            />
          ))}
        </div>

        {/* Translucent Forest Player Card */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 12px',
            borderRadius: 16,
            background: 'rgba(8, 28, 14, 0.72)',
            backdropFilter: 'blur(18px) saturate(140%)',
            WebkitBackdropFilter: 'blur(18px) saturate(140%)',
            border: '1px solid rgba(134, 239, 172, 0.24)',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.45)',
          }}
        >
          <img
            src={getSafeTrackCover(currentTrack?.cover)}
            alt={currentTrack?.title || 'Now Playing'}
            onLoad={handleTrackCoverLoad}
            onError={handleTrackCoverError}
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              objectFit: 'cover',
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: '#ecfdf5',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {currentTrack?.title || 'Mosswood'}
            </div>
            <div
              style={{
                fontSize: 11,
                color: 'rgba(187, 247, 208, 0.78)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {currentTrack?.artist || 'Select a track'}
            </div>
            <div
              style={{
                marginTop: 5,
                height: 3,
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.14)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${pct}%`,
                  borderRadius: 999,
                  background: '#86efac',
                  transition: 'width 0.25s linear',
                }}
              />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button type="button" onClick={onPrevTrack} style={iconBtnStyle} aria-label="Previous">
              <SkipBack size={13} />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              style={{
                ...iconBtnStyle,
                width: 28,
                height: 28,
                background: '#a3e635',
                color: '#052e16',
              }}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
            </button>
            <button type="button" onClick={onNextTrack} style={iconBtnStyle} aria-label="Next">
              <SkipForward size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Playful Bold White Clock (matching the Mosswood canopy aesthetic) */}
      <button
        type="button"
        onClick={() => setIs24Hour((v) => !v)}
        title="Click to toggle 12h/24h format"
        style={{
          position: 'absolute',
          top: '20%',
          right: '17%',
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          fontFamily: "'Fredoka', 'Outfit', sans-serif",
          fontSize: 'clamp(3.6rem, 8.6vw, 6.8rem)',
          fontWeight: 700,
          letterSpacing: '0.03em',
          color: '#ffffff',
          fontVariantNumeric: 'tabular-nums',
          textShadow: '0 8px 26px rgba(2, 20, 8, 0.72), 0 3px 0 rgba(20, 83, 45, 0.65)',
          lineHeight: 1,
          zIndex: 8,
        }}
      >
        {displayHour}:{displayMin}
      </button>

      {/* Bottom-Left Supporter Badge */}
      <div
        style={{
          position: 'absolute',
          bottom: 24,
          left: 26,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 14px',
          borderRadius: 999,
          background: 'rgba(8, 28, 14, 0.72)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid rgba(134, 239, 172, 0.24)',
          color: '#bbf7d0',
          fontSize: 12,
          fontWeight: 600,
          zIndex: 10,
        }}
      >
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: '#4ade80',
            boxShadow: '0 0 10px #4ade80',
          }}
        />
        <span>Mosswood</span>
        {onToggleFavorite && currentTrack && (
          <button
            type="button"
            onClick={() => onToggleFavorite(currentTrack.id)}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '0 0 0 4px',
              color: isFavorite ? '#4ade80' : 'rgba(187, 247, 208, 0.7)',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
            }}
            aria-label="Toggle favorite"
          >
            <Heart size={13} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      {/* Bottom-Right Compact Date Pill */}
      <div
        style={{
          position: 'absolute',
          bottom: 24,
          right: 24,
          padding: '9px 14px',
          borderRadius: 14,
          background: 'rgba(8, 28, 14, 0.72)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid rgba(134, 239, 172, 0.22)',
          color: '#dcfce7',
          fontSize: 12,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          zIndex: 10,
        }}
      >
        <span style={{ color: '#a3e635', fontWeight: 700 }}>{dayLabel}</span>
        <span style={{ opacity: 0.45 }}>•</span>
        <span>{dateLabel}</span>
      </div>
    </div>
  );
}

const pillBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '8px 13px',
  borderRadius: 999,
  background: 'rgba(8, 28, 14, 0.72)',
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
  border: '1px solid rgba(134, 239, 172, 0.25)',
  color: '#dcfce7',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
};

const iconBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 24,
  height: 24,
  borderRadius: '50%',
  background: 'rgba(255, 255, 255, 0.08)',
  border: 'none',
  color: '#ecfdf5',
  cursor: 'pointer',
  padding: 0,
};
