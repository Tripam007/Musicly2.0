import React, { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';

const HOLD_DURATION_MS = 1100;

export default function HoldToSignOutButton({ onConfirm, className = '' }) {
  const [progress, setProgress] = useState(0); // 0..1
  const [isHolding, setIsHolding] = useState(false);
  const rafRef = useRef(null);
  const startTsRef = useRef(null);
  const progressRef = useRef(0);
  const confirmedRef = useRef(false);

  const stopRaf = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopRaf();
  }, []);

  const animateDrain = () => {
    stopRaf();
    const startVal = progressRef.current;
    if (startVal <= 0) return;
    const drainDuration = Math.max(180, startVal * 320);
    const startTime = performance.now();

    const step = (now) => {
      const t = Math.min(1, (now - startTime) / drainDuration);
      const next = startVal * (1 - t * t);
      progressRef.current = next;
      setProgress(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        progressRef.current = 0;
        setProgress(0);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const beginHold = (e) => {
    if (confirmedRef.current) return;
    if (e && e.button !== undefined && e.button !== 0) return;
    stopRaf();
    setIsHolding(true);
    const already = progressRef.current;
    startTsRef.current = performance.now() - already * HOLD_DURATION_MS;

    const step = (now) => {
      const elapsed = now - startTsRef.current;
      const next = Math.min(1, Math.max(0, elapsed / HOLD_DURATION_MS));
      progressRef.current = next;
      setProgress(next);

      if (next >= 1) {
        confirmedRef.current = true;
        setIsHolding(false);
        stopRaf();
        setTimeout(() => {
          onConfirm?.();
        }, 90);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const cancelHold = () => {
    if (confirmedRef.current) return;
    setIsHolding(false);
    animateDrain();
  };

  const pct = progress * 100;
  const labelIsFilled = pct > 42;

  return (
    <button
      type="button"
      className={`hold-signout-btn ${isHolding ? 'is-holding' : ''} ${className}`}
      onPointerDown={beginHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          beginHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          cancelHold();
        }
      }}
      onClick={(e) => e.preventDefault()}
      title="Hold to confirm Sign Out"
      aria-label="Hold to sign out"
    >
      {/* Rising Red Liquid Illusion Fill (completely hidden until holding) */}
      {progress > 0 && (
        <span
          className="hold-signout-liquid"
          style={{
            height: `${Math.min(115, pct * 1.15)}%`,
            opacity: Math.min(1, progress * 6),
          }}
          aria-hidden="true"
        >
          <span className="hold-signout-wave hold-signout-wave-back" />
          <span className="hold-signout-wave hold-signout-wave-front" />
        </span>
      )}

      {/* Foreground Label */}
      <span
        className="hold-signout-content"
        style={{ color: labelIsFilled ? '#ffffff' : undefined }}
      >
        <LogOut size={15} />
        <span>{isHolding ? 'Hold to Sign Out…' : 'Sign Out'}</span>
      </span>
    </button>
  );
}
