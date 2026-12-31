import React, { useState, useRef, useEffect } from 'react';
import { LogOut } from 'lucide-react';

function triggerHaptic(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {}
}

/**
 * Press-and-hold button that smoothly fills with crimson-red liquid to confirm sign-out.
 * Keeps the label steady ("Sign Out" / "Log Out") with progressive haptic pulses.
 */
export default function HoldToSignOutButton({
  id,
  label = 'Sign Out',
  className = '',
  holdDurationMs = 1150,
  onConfirm,
  title = 'Press and hold to sign out',
  compact = false,
}) {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const rafRef = useRef(null);
  const startTimeRef = useRef(null);
  const activeRef = useRef(false);
  const confirmedRef = useRef(false);
  const hapticStageRef = useRef(0);

  const cancelHold = () => {
    activeRef.current = false;
    setIsHolding(false);
    hapticStageRef.current = 0;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!confirmedRef.current) {
      setProgress(0);
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const beginHold = (e) => {
    if (confirmedRef.current) return;
    if (e.cancelable && e.type === 'touchstart') e.preventDefault();
    activeRef.current = true;
    setIsHolding(true);
    hapticStageRef.current = 0;
    startTimeRef.current = performance.now();

    // Immediate light tactile tick on press
    triggerHaptic(12);

    const tick = (now) => {
      if (!activeRef.current || confirmedRef.current) return;
      const elapsed = now - startTimeRef.current;
      const p = Math.min(1, elapsed / holdDurationMs);
      setProgress(p);

      // Rising progressive haptic pulses as the liquid fills
      if (p >= 0.33 && hapticStageRef.current < 1) {
        hapticStageRef.current = 1;
        triggerHaptic(16);
      } else if (p >= 0.66 && hapticStageRef.current < 2) {
        hapticStageRef.current = 2;
        triggerHaptic(24);
      }

      if (p >= 1) {
        confirmedRef.current = true;
        activeRef.current = false;
        setIsHolding(false);
        setIsDone(true);
        // Satisfying confirmation double-pulse
        triggerHaptic([45, 35, 65]);
        setTimeout(() => {
          onConfirm?.();
        }, 140);
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  // Hide wave crest completely at rest (-118%) so zero red sliver peeks on the left
  const translateX = progress <= 0.001 ? -118 : (progress - 1) * 100;

  return (
    <button
      id={id}
      type="button"
      className={`htso-btn ${isHolding ? 'is-holding' : ''} ${isDone ? 'is-done' : ''} ${compact ? 'is-compact' : ''} ${className}`}
      onMouseDown={beginHold}
      onMouseUp={cancelHold}
      onMouseLeave={cancelHold}
      onTouchStart={beginHold}
      onTouchEnd={cancelHold}
      onTouchCancel={cancelHold}
      onContextMenu={(e) => e.preventDefault()}
      title={title}
      aria-label={`${label}. Press and hold to confirm.`}
    >
      <span
        className="htso-liquid-fill"
        style={{
          transform: `translate3d(${translateX}%, 0, 0)`,
          transition: isHolding ? 'none' : 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        aria-hidden="true"
      >
        <svg className="htso-liquid-wave" viewBox="0 0 24 64" preserveAspectRatio="none">
          <path d="M0,0 Q14,16 0,32 T0,64 L0,0 Z" fill="currentColor" />
        </svg>
      </span>

      <span className="htso-content">
        <LogOut size={compact ? 13 : 14} strokeWidth={2.2} />
        <span>{label}</span>
      </span>
    </button>
  );
}
