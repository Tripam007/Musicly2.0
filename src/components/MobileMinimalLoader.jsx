import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, Music } from 'lucide-react';

const ACTS = [
  {
    index: '01',
    tag: 'QUIET',
    isBrand: true,
    subtitle: 'A calmer way to feel every note.',
    scrim: 'linear-gradient(180deg, rgba(13, 15, 22, 0.88) 0%, rgba(16, 18, 26, 0.80) 52%, rgba(10, 12, 17, 0.95) 100%)',
  },
  {
    index: '02',
    tag: 'DRIFT',
    lines: [
      { before: 'Leave the ', em: 'noise' },
      { before: 'behind.' },
    ],
    subtitle: 'Just you, the sky, and the sound.',
    scrim: 'linear-gradient(180deg, rgba(20, 24, 34, 0.66) 0%, rgba(22, 24, 30, 0.48) 52%, rgba(14, 15, 18, 0.80) 100%)',
  },
  {
    index: '03',
    tag: 'HORIZON',
    lines: [
      { before: 'Find your own' },
      { em: 'quiet rhythm.' },
    ],
    subtitle: 'Curated atmospheres for unhurried moments.',
    scrim: 'linear-gradient(180deg, rgba(38, 34, 40, 0.36) 0%, rgba(36, 32, 34, 0.22) 52%, rgba(20, 18, 17, 0.60) 100%)',
  },
  {
    index: '04',
    tag: 'ARRIVAL',
    lines: [
      { before: 'Welcome to' },
      { em: 'Musicly.' },
    ],
    subtitle: 'Your sanctuary is ready.',
    isArrival: true,
    scrim: 'linear-gradient(180deg, rgba(30, 32, 38, 0.16) 0%, rgba(28, 26, 26, 0.10) 52%, rgba(18, 16, 15, 0.50) 100%)',
  },
];

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getActOpacity(idx, p) {
  if (idx === 0) return 1 - smoothstep(0.16, 0.30, p);
  if (idx === 1) return smoothstep(0.20, 0.34, p) * (1 - smoothstep(0.48, 0.62, p));
  if (idx === 2) return smoothstep(0.48, 0.62, p) * (1 - smoothstep(0.76, 0.89, p));
  return smoothstep(0.76, 0.90, p);
}

export default function MobileMinimalLoader({ onDone }) {
  const [isLeaving, setIsLeaving] = useState(false);
  const [isGone, setIsGone] = useState(false);

  const rootRef = useRef(null);
  const bgRef = useRef(null);
  const glowRef = useRef(null);
  const scrimRefs = useRef([]);
  const actRefs = useRef([]);
  const ruleRefs = useRef([]);
  const edgeFillRef = useRef(null);
  const targetRef = useRef(0);
  const currentRef = useRef(0);
  const touchStartYRef = useRef(null);
  const isUserInteractingRef = useRef(false);
  const resumeTimerRef = useRef(null);
  const leavingRef = useRef(false);
  const lastTimeRef = useRef(null);

  const applyFrameToDom = (p) => {
    const easedBg = smoothstep(0, 1, p);
    const bgScale = 1.02 + easedBg * 0.09;
    const bgShiftY = -easedBg * 22;
    const glowOpacity = smoothstep(0.28, 0.88, p) * 0.55;

    if (bgRef.current) {
      bgRef.current.style.transform = `translate3d(0, ${bgShiftY.toFixed(2)}px, 0) scale(${bgScale.toFixed(4)})`;
    }
    if (glowRef.current) {
      glowRef.current.style.opacity = glowOpacity.toFixed(3);
      glowRef.current.style.transform = `translate3d(0, ${((1 - easedBg) * 28).toFixed(2)}px, 0)`;
    }
    if (edgeFillRef.current) {
      edgeFillRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
    }

    for (let idx = 0; idx < ACTS.length; idx += 1) {
      const opacity = getActOpacity(idx, p);
      const scrimEl = scrimRefs.current[idx];
      if (scrimEl) {
        scrimEl.style.opacity = opacity.toFixed(3);
      }

      const actEl = actRefs.current[idx];
      if (actEl) {
        const center = idx === 0 ? 0.08 : idx === 1 ? 0.41 : idx === 2 ? 0.69 : 0.94;
        const rel = center - p;
        const yOffset = rel * 62;
        const scale = 0.97 + opacity * 0.03;
        actEl.style.opacity = opacity.toFixed(3);
        actEl.style.transform = `translate3d(0, ${yOffset.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        if (ACTS[idx].isArrival) {
          actEl.style.pointerEvents = opacity > 0.55 ? 'auto' : 'none';
        }
      }

      const ruleEl = ruleRefs.current[idx];
      if (ruleEl) {
        ruleEl.style.transform = `scaleX(${Math.max(0.2, opacity).toFixed(3)})`;
      }
    }
  };

  const enterApp = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setIsLeaving(true);
    setTimeout(() => {
      setIsGone(true);
      onDone?.();
    }, 640);
  };

  // Instant, zero-React-rerender 60/120fps auto-scroll with weighted inertial damping
  useEffect(() => {
    applyFrameToDom(0);
    let rafId;
    const AUTO_SPEED = 1 / 8600;

    const loop = (now) => {
      if (lastTimeRef.current === null) lastTimeRef.current = now;
      const dt = Math.min(50, now - lastTimeRef.current);
      lastTimeRef.current = now;

      if (!isUserInteractingRef.current && !leavingRef.current) {
        targetRef.current = Math.min(1, targetRef.current + dt * AUTO_SPEED);
      }

      const diff = targetRef.current - currentRef.current;
      if (Math.abs(diff) > 0.0002) {
        currentRef.current += diff * 0.095;
        applyFrameToDom(currentRef.current);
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

  // Manual swipe / wheel scroll overrides smoothly at any time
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
      targetRef.current = clamp(targetRef.current + delta / 920);
    };

    const onTouchEnd = () => {
      touchStartYRef.current = null;
      pauseAutoBriefly(700);
    };

    const onWheel = (e) => {
      if (leavingRef.current) return;
      e.preventDefault();
      pauseAutoBriefly(900);
      targetRef.current = clamp(targetRef.current + e.deltaY / 1150);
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

  return (
    <div
      ref={rootRef}
      className={`mml-story-root ${isLeaving ? 'is-leaving' : ''}`}
      role="presentation"
    >
      {/* Slowly gliding alpine dusk canvas */}
      <div
        ref={bgRef}
        className="mml-story-bg"
        style={{
          transform: 'translate3d(0, 0, 0) scale(1.02)',
          willChange: 'transform',
        }}
      />

      {/* Warm rising horizon glow for cinematic depth */}
      <div
        ref={glowRef}
        className="mml-story-glow"
        style={{
          opacity: 0,
          transform: 'translate3d(0, 28px, 0)',
          willChange: 'transform, opacity',
        }}
      />

      {/* Seamless cross-faded atmospheric scrims */}
      {ACTS.map((act, idx) => (
        <div
          key={`scrim-${act.index}`}
          ref={(el) => {
            scrimRefs.current[idx] = el;
          }}
          className="mml-story-scrim"
          style={{
            background: act.scrim,
            opacity: idx === 0 ? 1 : 0,
            willChange: 'opacity',
          }}
        />
      ))}

      {/* Subtle cinema frame vignette */}
      <div className="mml-story-vignette" aria-hidden="true" />

      {/* 4 Editorial Story Acts */}
      <div className="mml-story-stage">
        {ACTS.map((act, idx) => (
          <div
            key={act.index}
            ref={(el) => {
              actRefs.current[idx] = el;
            }}
            className="mml-story-act"
            style={{
              opacity: idx === 0 ? 1 : 0,
              transform: 'translate3d(0, 0, 0) scale(1)',
              pointerEvents: 'none',
              willChange: 'transform, opacity',
            }}
          >
            <span className="mml-story-tag">{act.tag}</span>
            <span
              ref={(el) => {
                ruleRefs.current[idx] = el;
              }}
              className="mml-story-rule"
              style={{ transform: `scaleX(${idx === 0 ? 1 : 0.2})`, willChange: 'transform' }}
              aria-hidden="true"
            />

            {act.isBrand ? (
              <div className="mml-story-brand-row">
                <h1 className="mml-story-brand">Musicly</h1>
                <Music size={24} strokeWidth={1.9} className="mml-story-note" />
              </div>
            ) : (
              <h2 className="mml-story-headline">
                {act.lines.map((part, i) => (
                  <span key={i} className="mml-story-line">
                    {part.before || ''}
                    {part.em ? <em className="mml-story-em">{part.em}</em> : null}
                  </span>
                ))}
              </h2>
            )}

            <p className="mml-story-sub">{act.subtitle}</p>

            {act.isArrival && (
              <button type="button" className="mml-story-enter" onClick={enterApp}>
                <span>Enter Musicly</span>
                <ArrowRight size={16} strokeWidth={2.1} />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Whisper-thin seamless horizon progress line flush on bottom edge */}
      <div className="mml-story-edge-track" aria-hidden="true">
        <div
          ref={edgeFillRef}
          className="mml-story-edge-fill"
          style={{ transform: 'scaleX(0)', willChange: 'transform' }}
        />
      </div>
    </div>
  );
}
