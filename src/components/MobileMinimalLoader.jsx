import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, ArrowRight, Music } from 'lucide-react';

const ACTS = [
  {
    index: '01',
    tag: 'QUIET',
    title: 'Musicly',
    subtitle: 'A quieter way to listen.',
    isBrand: true,
    scrim: 'linear-gradient(180deg, rgba(16, 18, 24, 0.86) 0%, rgba(20, 22, 30, 0.82) 55%, rgba(12, 14, 18, 0.94) 100%)',
  },
  {
    index: '02',
    tag: 'DRIFT',
    title: 'Leave the noise\nbehind.',
    subtitle: 'Let every note breathe at its own pace.',
    scrim: 'linear-gradient(180deg, rgba(24, 28, 38, 0.62) 0%, rgba(26, 28, 34, 0.52) 55%, rgba(18, 18, 20, 0.78) 100%)',
  },
  {
    index: '03',
    tag: 'HORIZON',
    title: 'Find your\nown rhythm.',
    subtitle: 'Curated soundscapes for calm minds.',
    scrim: 'linear-gradient(180deg, rgba(44, 38, 42, 0.34) 0%, rgba(42, 36, 36, 0.24) 55%, rgba(24, 22, 20, 0.58) 100%)',
  },
  {
    index: '04',
    tag: 'ARRIVAL',
    title: 'Welcome to\nMusicly.',
    subtitle: 'Your space is ready.',
    isArrival: true,
    scrim: 'linear-gradient(180deg, rgba(40, 42, 48, 0.14) 0%, rgba(36, 34, 32, 0.12) 55%, rgba(24, 22, 20, 0.48) 100%)',
  },
];

function getActOpacity(idx, p) {
  // Smooth overlapping cross-fades across 0..1
  if (idx === 0) {
    if (p <= 0.18) return 1;
    if (p >= 0.32) return 0;
    return 1 - (p - 0.18) / 0.14;
  }
  if (idx === 1) {
    if (p < 0.20) return 0;
    if (p <= 0.32) return (p - 0.20) / 0.12;
    if (p <= 0.50) return 1;
    if (p >= 0.64) return 0;
    return 1 - (p - 0.50) / 0.14;
  }
  if (idx === 2) {
    if (p < 0.50) return 0;
    if (p <= 0.62) return (p - 0.50) / 0.12;
    if (p <= 0.78) return 1;
    if (p >= 0.90) return 0;
    return 1 - (p - 0.78) / 0.12;
  }
  // idx === 3 (Arrival)
  if (p < 0.78) return 0;
  if (p <= 0.90) return (p - 0.78) / 0.12;
  return 1;
}

export default function MobileMinimalLoader({ onDone }) {
  const [progress, setProgress] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isGone, setIsGone] = useState(false);

  const rootRef = useRef(null);
  const targetRef = useRef(0);
  const currentRef = useRef(0);
  const touchStartYRef = useRef(null);
  const leavingRef = useRef(false);

  const enterApp = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setIsLeaving(true);
    setTimeout(() => {
      setIsGone(true);
      onDone?.();
    }, 680);
  };

  // Inertial RAF damping loop — slow, weighty, silky smooth
  useEffect(() => {
    let rafId;
    const loop = () => {
      const diff = targetRef.current - currentRef.current;
      if (Math.abs(diff) > 0.0004) {
        currentRef.current += diff * 0.085;
        setProgress(currentRef.current);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Non-passive touch swipe & wheel scroll across the whole screen
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const clamp = (v) => Math.max(0, Math.min(1, v));

    const onTouchStart = (e) => {
      const y = e.touches?.[0]?.clientY;
      if (typeof y === 'number') touchStartYRef.current = y;
    };

    const onTouchMove = (e) => {
      if (touchStartYRef.current === null || leavingRef.current) return;
      const y = e.touches?.[0]?.clientY;
      if (typeof y !== 'number') return;
      if (e.cancelable) e.preventDefault();
      const delta = touchStartYRef.current - y;
      touchStartYRef.current = y;
      // Gentle cinematic pace (~1200px total swipe for full 4-act journey)
      targetRef.current = clamp(targetRef.current + delta / 1150);
    };

    const onTouchEnd = () => {
      touchStartYRef.current = null;
    };

    const onWheel = (e) => {
      if (leavingRef.current) return;
      e.preventDefault();
      targetRef.current = clamp(targetRef.current + e.deltaY / 1400);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, []);

  if (isGone) return null;

  const activeIdx = progress < 0.28 ? 0 : progress < 0.58 ? 1 : progress < 0.85 ? 2 : 3;
  const bgScale = 1 + progress * 0.085;
  const bgShiftY = -progress * 16;

  return (
    <div
      ref={rootRef}
      className={`mml-story-root ${isLeaving ? 'is-leaving' : ''}`}
      role="presentation"
    >
      {/* Slowly breathing & zooming alpine sunset canvas */}
      <div
        className="mml-story-bg"
        style={{
          transform: `translate3d(0, ${bgShiftY}px, 0) scale(${bgScale})`,
        }}
      />

      {/* Smooth atmospheric scrim layers tied to each act */}
      {ACTS.map((act, idx) => (
        <div
          key={`scrim-${act.index}`}
          className="mml-story-scrim"
          style={{
            background: act.scrim,
            opacity: getActOpacity(idx, progress),
          }}
        />
      ))}

      {/* Minimal top chrome: Act counter + Skip */}
      <div className="mml-story-top">
        <span className="mml-story-counter">
          {ACTS[activeIdx].index} <em>/ 04</em>
        </span>
        <button type="button" className="mml-story-skip" onClick={enterApp}>
          Skip
        </button>
      </div>

      {/* Whisper-thin vertical progress line on the right edge */}
      <div className="mml-story-rail" aria-hidden="true">
        <div
          className="mml-story-rail-fill"
          style={{ transform: `scaleY(${Math.max(0.06, progress)})` }}
        />
      </div>

      {/* 4 Editorial Story Acts with smooth parallax cross-fade */}
      <div className="mml-story-stage">
        {ACTS.map((act, idx) => {
          const opacity = getActOpacity(idx, progress);
          const centerOffset = idx === 0 ? 0.08 : idx === 1 ? 0.41 : idx === 2 ? 0.70 : 0.94;
          const yOffset = (centerOffset - progress) * 42;

          return (
            <div
              key={act.index}
              className="mml-story-act"
              style={{
                opacity,
                transform: `translate3d(0, ${yOffset}px, 0)`,
                pointerEvents: act.isArrival && opacity > 0.55 ? 'auto' : 'none',
              }}
            >
              <span className="mml-story-tag">{act.tag}</span>

              {act.isBrand ? (
                <div className="mml-story-brand-row">
                  <h1 className="mml-story-brand">Musicly</h1>
                  <Music size={24} strokeWidth={2} className="mml-story-note" />
                </div>
              ) : (
                <h2 className="mml-story-headline">
                  {act.title.split('\n').map((line, i) => (
                    <span key={i} className="mml-story-line">{line}</span>
                  ))}
                </h2>
              )}

              <p className="mml-story-sub">{act.subtitle}</p>

              {act.isArrival && (
                <button type="button" className="mml-story-enter" onClick={enterApp}>
                  <span>Enter Musicly</span>
                  <ArrowRight size={17} strokeWidth={2.2} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Gentle bottom scroll cue (fades out once at Arrival) */}
      <div
        className="mml-story-cue"
        style={{ opacity: Math.max(0, 1 - progress * 1.35) }}
        aria-hidden="true"
      >
        <span>Scroll to begin</span>
        <ChevronDown size={16} strokeWidth={2} className="mml-story-cue-icon" />
      </div>
    </div>
  );
}
