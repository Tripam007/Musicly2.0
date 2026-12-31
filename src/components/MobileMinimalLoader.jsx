import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, Music } from 'lucide-react';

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
  const isUserInteractingRef = useRef(false);
  const resumeTimerRef = useRef(null);
  const leavingRef = useRef(false);
  const lastTimeRef = useRef(null);

  const enterApp = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setIsLeaving(true);
    setTimeout(() => {
      setIsGone(true);
      onDone?.();
    }, 680);
  };

  // Immediate smooth auto-scroll + inertial manual scroll damping
  useEffect(() => {
    let rafId;
    const AUTO_SPEED = 1 / 8800; // smooth full 4-act glide over ~8.8s with zero initial delay

    const loop = (now) => {
      if (lastTimeRef.current === null) lastTimeRef.current = now;
      const dt = Math.min(64, now - lastTimeRef.current);
      lastTimeRef.current = now;

      if (!isUserInteractingRef.current && !leavingRef.current) {
        targetRef.current = Math.min(1, targetRef.current + dt * AUTO_SPEED);
      }

      const diff = targetRef.current - currentRef.current;
      if (Math.abs(diff) > 0.00025) {
        currentRef.current += diff * 0.1;
        setProgress(currentRef.current);
      }

      if (currentRef.current >= 0.992 && !leavingRef.current) {
        enterApp();
        return;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, []);

  // Manual swipe / wheel scroll works at any moment
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const clamp = (v) => Math.max(0, Math.min(1, v));

    const pauseAutoBriefly = (ms = 900) => {
      isUserInteractingRef.current = true;
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = setTimeout(() => {
        isUserInteractingRef.current = false;
      }, ms);
    };

    const onTouchStart = (e) => {
      const y = e.touches?.[0]?.clientY;
      if (typeof y === 'number') {
        touchStartYRef.current = y;
        pauseAutoBriefly(1200);
      }
    };

    const onTouchMove = (e) => {
      if (touchStartYRef.current === null || leavingRef.current) return;
      const y = e.touches?.[0]?.clientY;
      if (typeof y !== 'number') return;
      if (e.cancelable) e.preventDefault();
      const delta = touchStartYRef.current - y;
      touchStartYRef.current = y;
      pauseAutoBriefly(1000);
      targetRef.current = clamp(targetRef.current + delta / 950);
    };

    const onTouchEnd = () => {
      touchStartYRef.current = null;
      pauseAutoBriefly(700);
    };

    const onWheel = (e) => {
      if (leavingRef.current) return;
      e.preventDefault();
      pauseAutoBriefly(900);
      targetRef.current = clamp(targetRef.current + e.deltaY / 1200);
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
    </div>
  );
}
