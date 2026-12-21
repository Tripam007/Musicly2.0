import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipBack, SkipForward, Music, Image as ImageIcon, X, Heart } from 'lucide-react';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';

const BARS = 22;
const BAR_CONFIG = Array.from({ length: BARS }, (_, i) => ({
  base: 0.28 + Math.abs(Math.sin(i * 0.65)) * 0.52,
  dur: (0.65 + (i % 5) * 0.14).toFixed(2),
  delay: (-(i * 0.13) % 1.2).toFixed(2),
}));
const WIDGET_POS_KEY = 'musicly_mosswood_widget_pos_v1';

function loadSavedWidgetPositions() {
  try {
    const raw = localStorage.getItem(WIDGET_POS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveWidgetPositions(next) {
  try {
    localStorage.setItem(WIDGET_POS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

/**
 * Computes a smooth tapered ribbon SVG path along a quadratic Bezier curve
 * from (x1, y1) (wide mouth base) to a tip at progress `t` in [0..1] (narrow end).
 */
function buildTaperedTonguePath(x1, y1, cx, cy, x2, y2, progress = 1, baseHalfW = 14, tipHalfW = 3.2) {
  const steps = 18;
  const leftPts = [];
  const rightPts = [];
  const maxT = Math.max(0.02, Math.min(1, progress));

  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * maxT;
    const oneMinusU = 1 - u;
    const px = oneMinusU * oneMinusU * x1 + 2 * oneMinusU * u * cx + u * u * x2;
    const py = oneMinusU * oneMinusU * y1 + 2 * oneMinusU * u * cy + u * u * y2;

    // Tangent vector
    const tx = 2 * oneMinusU * (cx - x1) + 2 * u * (x2 - cx);
    const ty = 2 * oneMinusU * (cy - y1) + 2 * u * (y2 - cy);
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    // Smoothly taper from wide base inside mouth to narrow end near the sticky tip
    const frac = i / steps;
    const eased = Math.pow(frac, 0.72);
    const hw = baseHalfW * (1 - eased) + tipHalfW * eased;

    leftPts.push(`${(px + nx * hw).toFixed(1)} ${(py + ny * hw).toFixed(1)}`);
    rightPts.push(`${(px - nx * hw).toFixed(1)} ${(py - ny * hw).toFixed(1)}`);
  }

  // Tip center point
  const m = 1 - maxT;
  const ex = m * m * x1 + 2 * m * maxT * cx + maxT * maxT * x2;
  const ey = m * m * y1 + 2 * m * maxT * cy + maxT * maxT * y2;

  return {
    d: `M ${leftPts.join(' L ')} L ${rightPts.reverse().join(' L ')} Z`,
    tipX: ex,
    tipY: ey,
  };
}

export default function MosswoodScene({
  currentScene,
  currentTrack,
  isPlaying,
  currentTime = 0,
  duration = 0,
  onSeek,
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
  const [scrubPct, setScrubPct] = useState(null);
  const seekBarRef = useRef(null);
  const isSeekingRef = useRef(false);
  // Draggable positions (persisted in localStorage) for player + clock
  const [widgetPos, setWidgetPos] = useState(() => loadSavedWidgetPositions());
  const [draggingKey, setDraggingKey] = useState(null);
  const dragStateRef = useRef(null);
  const clockDidDragRef = useRef(false);

  const startDrag = useCallback((key, e, skipButtons = false) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (skipButtons && e.target.closest('button, a, input')) return;

    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();
    dragStateRef.current = {
      key,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    if (key === 'clock') clockDidDragRef.current = false;
    setDraggingKey(key);
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  }, []);

  const moveDrag = useCallback((e) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > 5) {
      st.moved = true;
      if (st.key === 'clock') clockDidDragRef.current = true;
    }
    if (!st.moved) return;

    const pad = 8;
    const maxLeft = Math.max(pad, window.innerWidth - st.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - st.height - pad);
    const left = Math.min(maxLeft, Math.max(pad, st.originLeft + dx));
    const top = Math.min(maxTop, Math.max(pad, st.originTop + dy));

    setWidgetPos((prev) => ({
      ...prev,
      [st.key]: { left, top },
    }));
  }, []);

  const endDrag = useCallback((e) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setDraggingKey(null);
    if (st.moved) {
      setWidgetPos((prev) => {
        saveWidgetPositions(prev);
        return prev;
      });
    }
  }, []);

  // Interactive frog + tongue state
  const [frogVisible, setFrogVisible] = useState(false);
  const [frogPinned, setFrogPinned] = useState(false);
  const [tongue, setTongue] = useState(null); // { id, x1, y1, x2, y2, cx, cy, progress, phase: 'out' | 'in' }
  const mouthRef = useRef(null);
  const retractTimerRef = useRef(null);
  const hideTimerRef = useRef(null);
  const rafRef = useRef(null);
  const lastFrogTapRef = useRef(0);
  const shotIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (retractTimerRef.current) clearTimeout(retractTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const toggleFrogPinned = useCallback(() => {
    if (retractTimerRef.current) clearTimeout(retractTimerRef.current);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setTongue(null);
    setFrogVisible(false);
    setFrogPinned((prev) => !prev);
  }, []);

  const handleFrogZoneClick = useCallback((e) => {
    // Support mobile/touch double-tap (desktop uses onDoubleClick)
    if (e.pointerType === 'touch' || e.type === 'touchend') {
      const nowMs = Date.now();
      if (nowMs - lastFrogTapRef.current < 340) {
        e.stopPropagation();
        lastFrogTapRef.current = 0;
        toggleFrogPinned();
        return;
      }
      lastFrogTapRef.current = nowMs;
    }
  }, [toggleFrogPinned]);

  const handleFrogZoneDoubleClick = useCallback((e) => {
    e.stopPropagation();
    toggleFrogPinned();
  }, [toggleFrogPinned]);

  const handleSceneClick = useCallback((e) => {
    // Ignore clicks on interactive UI controls (buttons, inputs, links)
    if (e.target.closest('button, a, input, [data-mosswood-ui="true"]')) return;

    const mouthEl = mouthRef.current;
    if (!mouthEl) return;

    const rect = mouthEl.getBoundingClientRect();
    const x1 = rect.left + rect.width / 2;
    const y1 = rect.top + rect.height / 2;
    const x2 = e.clientX;
    const y2 = e.clientY;

    // Gentle playful curve perpendicular to the shot vector
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const curveOffset = Math.min(46, dist * 0.14) * (dx >= 0 ? -1 : 1);
    const nx = -dy / dist;
    const ny = dx / dist;
    const cx = (x1 + x2) / 2 + nx * curveOffset;
    const cy = (y1 + y2) / 2 + ny * curveOffset;

    if (retractTimerRef.current) clearTimeout(retractTimerRef.current);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    shotIdRef.current += 1;
    const id = shotIdRef.current;

    if (!frogPinned) setFrogVisible(true);

    // Animate smooth 60fps shoot-out (120ms)
    const shootStart = performance.now();
    const shootDur = 120;
    const tickShoot = (nowMs) => {
      if (shotIdRef.current !== id) return;
      const t = Math.min(1, (nowMs - shootStart) / shootDur);
      const eased = 1 - Math.pow(1 - t, 3);
      setTongue({ id, x1, y1, x2, y2, cx, cy, progress: eased, phase: 'out' });
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tickShoot);
      }
    };
    setTongue({ id, x1, y1, x2, y2, cx, cy, progress: 0.06, phase: 'out' });
    rafRef.current = requestAnimationFrame(tickShoot);

    // Hold extended, then animate smooth retract (160ms)
    retractTimerRef.current = setTimeout(() => {
      if (shotIdRef.current !== id) return;
      const retStart = performance.now();
      const retDur = 160;
      const tickRetract = (nowMs) => {
        if (shotIdRef.current !== id) return;
        const t = Math.min(1, (nowMs - retStart) / retDur);
        const eased = 1 - t * t;
        setTongue({ id, x1, y1, x2, y2, cx, cy, progress: eased, phase: 'in' });
        if (t < 1) {
          rafRef.current = requestAnimationFrame(tickRetract);
        } else {
          setTongue((prev) => (prev && prev.id === id ? null : prev));
        }
      };
      rafRef.current = requestAnimationFrame(tickRetract);
    }, 680);

    // Tuck frog gently back behind the leaves after tongue retracts (unless pinned permanently!)
    if (!frogPinned) {
      hideTimerRef.current = setTimeout(() => {
        setFrogVisible(false);
      }, 1250);
    }
  }, [frogPinned]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const hours = now.getHours();
  const displayHour = is24Hour
    ? String(hours).padStart(2, '0')
    : String(hours % 12 || 12).padStart(2, '0');
  const displayMin = String(now.getMinutes()).padStart(2, '0');
  const dayLabel = now.toLocaleDateString('en-US', { weekday: 'short' });
  const dateLabel = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const effectiveDuration = (duration && duration > 0) ? duration : (currentTrack?.duration || 180);
  const livePct = effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0;
  const pct = scrubPct !== null ? scrubPct : livePct;

  const getSeekRatio = useCallback((clientX) => {
    const el = seekBarRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / (rect.width || 1)));
  }, []);

  const handleSeekPointerDown = useCallback((e) => {
    e.stopPropagation();
    if (!onSeek) return;
    isSeekingRef.current = true;
    const ratio = getSeekRatio(e.clientX);
    setScrubPct(ratio * 100);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  }, [onSeek, getSeekRatio]);

  const handleSeekPointerMove = useCallback((e) => {
    if (!isSeekingRef.current) return;
    e.stopPropagation();
    const ratio = getSeekRatio(e.clientX);
    setScrubPct(ratio * 100);
  }, [getSeekRatio]);

  const handleSeekPointerUp = useCallback((e) => {
    if (!isSeekingRef.current) return;
    e.stopPropagation();
    isSeekingRef.current = false;
    const ratio = getSeekRatio(e.clientX);
    setScrubPct(null);
    onSeek?.(ratio * effectiveDuration);
  }, [getSeekRatio, onSeek, effectiveDuration]);

  return (
    <div
      className="mosswood-scene-root"
      onClick={handleSceneClick}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        backgroundColor: '#05130a',
        overflow: 'hidden',
        userSelect: 'none',
        cursor: 'pointer',
      }}
    >
      {/* Inline keyframes for snappy frog pop + tongue shoot/retract + click boop */}
      <style>{`
        @keyframes mwTongueShoot {
          0% { stroke-dashoffset: 1; opacity: 0.9; }
          100% { stroke-dashoffset: 0; opacity: 1; }
        }
        @keyframes mwTongueRetract {
          0% { stroke-dashoffset: 0; opacity: 1; }
          100% { stroke-dashoffset: 1; opacity: 0; }
        }
        @keyframes mwTipPop {
          0% { transform: scale(0.1); opacity: 0; }
          65% { transform: scale(1.25); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes mwRipple {
          0% { transform: scale(0.35); opacity: 0.75; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        @keyframes mwEqBounce {
          0%, 100% { transform: scaleY(0.24); }
          50% { transform: scaleY(1); }
        }
      `}</style>

      {/* Locked 16:9 cover stage so frog, leaves, background & mouth stay pixel-aligned at every viewport */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 'max(100vw, 177.7778vh)',
          height: 'max(100vh, 56.25vw)',
          transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
        }}
      >
        {/* Layer 1: Clean Mosswood canopy WITHOUT the frog */}
        <img
          src="/assets/images/mosswood_scene_nofrog.webp?v=2"
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'fill',
            display: 'block',
          }}
        />

        {/* Layer 1b: Exact original full-frog Mosswood backdrop (with both hands & toes) when pinned via double-tap */}
        <img
          src="/assets/images/mosswood_scene.webp?v=4"
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'fill',
            display: 'block',
            opacity: frogPinned ? 1 : 0,
            transition: frogPinned
              ? 'opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
              : 'opacity 0.32s ease-in',
            pointerEvents: 'none',
          }}
        />

        {/* Layer 2: Animated Frog hiding behind the foreground leaves & popping up on single click */}
        <img
          src="/assets/images/mosswood_frog.png?v=1"
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            left: '36%',
            top: '46.222%',
            width: '22.5%',
            height: '32%',
            transform: frogVisible && !frogPinned
              ? 'translateY(0%) scale(1)'
              : 'translateY(58%) scale(0.92)',
            opacity: frogVisible && !frogPinned ? 1 : 0,
            transformOrigin: '52% 85%',
            transition: frogVisible && !frogPinned
              ? 'transform 0.34s cubic-bezier(0.22, 1.4, 0.36, 1), opacity 0.16s ease-out'
              : 'transform 0.42s cubic-bezier(0.55, 0, 0.85, 0.35), opacity 0.28s ease-in',
            filter: frogVisible && !frogPinned ? 'drop-shadow(0 8px 18px rgba(0, 0, 0, 0.42))' : 'none',
            willChange: 'transform, opacity',
          }}
        />

        {/* Layer 3: Foreground monstera leaves sitting IN FRONT of the frog for authentic depth */}
        <img
          src="/assets/images/mosswood_fg_leaves.png?v=2"
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            left: '36%',
            top: '46.222%',
            width: '22.5%',
            height: '32%',
            opacity: frogPinned ? 0 : 1,
            transition: 'opacity 0.22s ease',
            pointerEvents: 'none',
          }}
        />

        {/* Invisible double-tap / double-click hitbox right over the frog's hiding spot */}
        <div
          onDoubleClick={handleFrogZoneDoubleClick}
          onTouchEnd={handleFrogZoneClick}
          style={{
            position: 'absolute',
            left: '36%',
            top: '46.222%',
            width: '22.5%',
            height: '32%',
            pointerEvents: 'auto',
            cursor: 'pointer',
            zIndex: 5,
          }}
        />

        {/* Exact mouth anchor + animated open mouth while tongue shoots out */}
        <span
          ref={mouthRef}
          style={{
            position: 'absolute',
            left: '48.25%',
            top: '59.111%',
            width: 4,
            height: 4,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
          }}
        />
        {(frogVisible || frogPinned) && (
          <svg
            aria-hidden="true"
            viewBox="0 0 120 56"
            style={{
              position: 'absolute',
              left: '48.45%',
              top: '60.15%',
              width: '10.6%',
              height: '5.4%',
              transform: tongue
                ? 'translate(-50%, -32%) scaleY(1) scaleX(1)'
                : 'translate(-50%, -32%) scaleY(0.05) scaleX(0.95)',
              opacity: tongue ? 1 : 0,
              transformOrigin: '50% 24%',
              transition: tongue
                ? 'transform 0.11s cubic-bezier(0.22, 1.35, 0.36, 1), opacity 0.08s ease-out'
                : 'transform 0.16s ease-in, opacity 0.12s ease-in',
              pointerEvents: 'none',
              zIndex: 6,
            }}
          >
            {/* Dark maroon open mouth cavity spanning full corner-to-corner smile */}
            <path
              d="M 2 22 Q 60 2 118 22 Q 110 52 60 54 Q 10 52 2 22 Z"
              fill="#3d0b1a"
              stroke="#2a4c11"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Inner soft pink throat depth */}
            <ellipse cx="60" cy="36" rx="40" ry="12" fill="#6d1430" opacity="0.76" />
            {/* Tiny pale rim highlight on lower lip */}
            <path
              d="M 10 24 Q 60 50 110 24"
              fill="none"
              stroke="rgba(255, 244, 214, 0.38)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>

      {/* Full-viewport tapered SVG Frog Tongue (wider at mouth -> narrow at tip) */}
      {tongue && (() => {
        const { d, tipX, tipY } = buildTaperedTonguePath(
          tongue.x1,
          tongue.y1,
          tongue.cx,
          tongue.cy,
          tongue.x2,
          tongue.y2,
          tongue.progress,
          13.5,
          3.4
        );
        const { d: hlD } = buildTaperedTonguePath(
          tongue.x1,
          tongue.y1,
          tongue.cx,
          tongue.cy,
          tongue.x2,
          tongue.y2,
          tongue.progress,
          5.2,
          1.2
        );
        return (
          <svg
            key={tongue.id}
            aria-hidden="true"
            style={{
              position: 'fixed',
              inset: 0,
              width: '100vw',
              height: '100vh',
              pointerEvents: 'none',
              zIndex: 9,
              overflow: 'visible',
            }}
          >
            <defs>
              <linearGradient
                id={`mwTongueGrad-${tongue.id}`}
                gradientUnits="userSpaceOnUse"
                x1={tongue.x1}
                y1={tongue.y1}
                x2={tongue.x2}
                y2={tongue.y2}
              >
                <stop offset="0%" stopColor="#be123c" />
                <stop offset="35%" stopColor="#f43f5e" />
                <stop offset="80%" stopColor="#fb7185" />
                <stop offset="100%" stopColor="#fda4af" />
              </linearGradient>
            </defs>

            {/* Tapered tongue body (wide inside mouth, smoothly narrowing to the tip) */}
            <path
              d={d}
              fill={`url(#mwTongueGrad-${tongue.id})`}
              stroke="#881337"
              strokeWidth={2.2}
              strokeLinejoin="round"
            />
            {/* Soft glossy highlight tapering with the tongue */}
            <path
              d={hlD}
              fill="rgba(255, 255, 255, 0.3)"
            />

            {/* Sticky rounded tip right at the end of the tapered tongue */}
            <circle
              cx={tipX}
              cy={tipY}
              r={5.5}
              fill="#fb7185"
              stroke="#881337"
              strokeWidth={2}
            />
            <circle
              cx={tipX - 1.5}
              cy={tipY - 1.5}
              r={1.8}
              fill="rgba(255,255,255,0.72)"
            />

            {/* Click boop ripple right where user clicked */}
            {tongue.phase === 'out' && tongue.progress > 0.82 && (
              <circle
                cx={tongue.x2}
                cy={tongue.y2}
                r={12}
                fill="none"
                stroke="#bef264"
                strokeWidth={2}
                style={{
                  transformOrigin: `${tongue.x2}px ${tongue.y2}px`,
                  animation: 'mwRipple 0.42s ease-out forwards',
                }}
              />
            )}
          </svg>
        );
      })()}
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

      {/* Draggable Visualizer + Now Playing Green Glass Widget */}
      <div
        data-mosswood-ui="true"
        onPointerDown={(e) => startDrag('player', e, true)}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{
          position: 'fixed',
          ...(widgetPos.player
            ? { left: widgetPos.player.left, top: widgetPos.player.top }
            : { top: 24, left: 26 }),
          width: 'min(278px, 76vw)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: draggingKey === 'player' ? 20 : 10,
          cursor: draggingKey === 'player' ? 'grabbing' : 'default',
          touchAction: 'none',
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
          {BAR_CONFIG.map((b, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                height: `${Math.round(b.base * 100)}%`,
                borderRadius: 999,
                transformOrigin: '50% 100%',
                transform: isPlaying ? undefined : 'scaleY(0.22)',
                animation: isPlaying
                  ? `mwEqBounce ${b.dur}s ease-in-out ${b.delay}s infinite`
                  : 'none',
                background:
                  'linear-gradient(180deg, #bef264 0%, #4ade80 65%, #166534 100%)',
                boxShadow: isPlaying ? '0 0 8px rgba(134, 239, 172, 0.35)' : 'none',
                willChange: 'transform',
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
              ref={seekBarRef}
              role="slider"
              aria-label="Seek track"
              aria-valuemin={0}
              aria-valuemax={Math.round(effectiveDuration)}
              aria-valuenow={Math.round((pct / 100) * effectiveDuration)}
              tabIndex={0}
              onPointerDown={handleSeekPointerDown}
              onPointerMove={handleSeekPointerMove}
              onPointerUp={handleSeekPointerUp}
              onPointerCancel={handleSeekPointerUp}
              onClick={(e) => e.stopPropagation()}
              style={{
                marginTop: 2,
                padding: '6px 0',
                cursor: onSeek ? 'pointer' : 'default',
                touchAction: 'none',
              }}
            >
              <div
                style={{
                  position: 'relative',
                  height: 5,
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.18)',
                  overflow: 'visible',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${pct}%`,
                    borderRadius: 999,
                    background: '#86efac',
                    transition: scrubPct !== null ? 'none' : 'width 0.18s linear',
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: `${pct}%`,
                    width: scrubPct !== null ? 11 : 0,
                    height: scrubPct !== null ? 11 : 0,
                    borderRadius: '50%',
                    background: '#d9f99d',
                    boxShadow: '0 0 8px rgba(163, 230, 53, 0.8)',
                    transform: 'translate(-50%, -50%)',
                    transition: 'width 0.12s ease, height 0.12s ease',
                    pointerEvents: 'none',
                  }}
                />
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onPrevTrack?.(); }}
              style={iconBtnStyle}
              aria-label="Previous"
            >
              <SkipBack size={13} />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onTogglePlay?.(); }}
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
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onNextTrack?.(); }}
              style={iconBtnStyle}
              aria-label="Next"
            >
              <SkipForward size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* Draggable Playful Bold White Clock (matching the Mosswood canopy aesthetic) */}
      <button
        type="button"
        data-mosswood-ui="true"
        onPointerDown={(e) => startDrag('clock', e, false)}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={() => {
          if (clockDidDragRef.current) {
            clockDidDragRef.current = false;
            return;
          }
          setIs24Hour((v) => !v);
        }}
        title="Drag to move • Click to toggle 12h/24h format"
        style={{
          position: 'fixed',
          ...(widgetPos.clock
            ? { left: widgetPos.clock.left, top: widgetPos.clock.top }
            : { top: '20%', right: '17%' }),
          background: 'transparent',
          border: 'none',
          padding: 0,
          cursor: draggingKey === 'clock' ? 'grabbing' : 'default',
          touchAction: 'none',
          fontFamily: "'Fredoka', 'Outfit', sans-serif",
          fontSize: 'clamp(3.6rem, 8.6vw, 6.8rem)',
          fontWeight: 700,
          letterSpacing: '0.03em',
          color: '#ffffff',
          fontVariantNumeric: 'tabular-nums',
          textShadow: '0 8px 26px rgba(2, 20, 8, 0.72), 0 3px 0 rgba(20, 83, 45, 0.65)',
          lineHeight: 1,
          zIndex: draggingKey === 'clock' ? 20 : 10,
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
