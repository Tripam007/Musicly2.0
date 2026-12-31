import React, { useState, useEffect, useRef } from 'react';
import { ChevronUp, Music } from 'lucide-react';

export default function MobileMinimalLoader({ onDone }) {
  const [progress, setProgress] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isGone, setIsGone] = useState(false);
  const rootRef = useRef(null);
  const startYRef = useRef(null);
  const dismissedRef = useRef(false);

  const dismiss = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    setDragOffset(0);
    setIsLeaving(true);
    setTimeout(() => {
      setIsGone(true);
      onDone?.();
    }, 520);
  };

  // Smooth progress ramp + gentle auto-enter once ready
  useEffect(() => {
    const start = performance.now();
    const duration = 1150;
    let rafId;

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // Ease out cubic for silky finish
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(eased);
      if (t < 1 && !dismissedRef.current) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    // Auto-slide smoothly into app shortly after bar fills
    const autoTimer = setTimeout(() => {
      dismiss();
    }, 1550);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(autoTimer);
    };
  }, []);

  // Interactive non-passive swipe/scroll up to enter immediately
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const onTouchStart = (e) => {
      const y = e.touches?.[0]?.clientY;
      if (typeof y === 'number') startYRef.current = y;
    };

    const onTouchMove = (e) => {
      if (startYRef.current === null || dismissedRef.current) return;
      const y = e.touches?.[0]?.clientY;
      if (typeof y !== 'number') return;
      const delta = y - startYRef.current;
      if (delta < 0) {
        if (e.cancelable) e.preventDefault();
        setDragOffset(delta);
        if (delta < -65) {
          dismiss();
        }
      }
    };

    const onTouchEnd = () => {
      if (!dismissedRef.current) setDragOffset(0);
      startYRef.current = null;
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) > 10) {
        e.preventDefault();
        dismiss();
      }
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

  const transformStyle = isLeaving
    ? 'translate3d(0, -100%, 0)'
    : dragOffset < 0
      ? `translate3d(0, ${dragOffset}px, 0)`
      : 'translate3d(0, 0, 0)';

  return (
    <div
      ref={rootRef}
      className={`mml-overlay ${isLeaving ? 'is-leaving' : ''}`}
      style={{
        transform: transformStyle,
        transition: dragOffset < 0 && !isLeaving
          ? 'none'
          : 'transform 0.52s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease',
      }}
      onClick={dismiss}
      role="presentation"
    >
      <div className="mml-scrim" />

      <div className="mml-center">
        <div className="mml-logo-row">
          <span className="mml-brand">Musicly</span>
          <Music size={22} strokeWidth={2.2} className="mml-note" />
        </div>

        <div className="mml-bars" aria-hidden="true">
          <span className="mml-bar b1" />
          <span className="mml-bar b2" />
          <span className="mml-bar b3" />
          <span className="mml-bar b4" />
          <span className="mml-bar b5" />
        </div>

        <div className="mml-progress-track">
          <div
            className="mml-progress-fill"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      </div>

      <div className="mml-hint">
        <ChevronUp size={18} strokeWidth={2.2} className="mml-hint-icon" />
        <span>Swipe up to enter</span>
      </div>
    </div>
  );
}
