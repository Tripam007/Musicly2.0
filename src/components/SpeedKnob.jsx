import React, { useRef, useState, useCallback } from 'react';

const MIN_SPEED = 0.5;
const MAX_SPEED = 2.0;
const MIN_ANGLE = -135;
const MAX_ANGLE = 135;

function clampSpeed(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1.0;
  return Math.round(Math.min(MAX_SPEED, Math.max(MIN_SPEED, num)) * 100) / 100;
}

function speedToAngle(speed) {
  const ratio = (clampSpeed(speed) - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
  return MIN_ANGLE + ratio * (MAX_ANGLE - MIN_ANGLE);
}

/**
 * Tactile brushed-metal rotary speed changer wheel for the currently playing song.
 * - Drag up/down (or left/right) to change playback speed (0.50x – 2.00x)
 * - Scroll mouse wheel to nudge in 0.05x steps
 * - Double-click to reset to 1.00x
 */
export default function SpeedKnob({ value = 1.0, onChange, size = 34 }) {
  const speed = clampSpeed(value);
  const angle = speedToAngle(speed);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef(null);

  const handlePointerDown = useCallback((e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startX: e.clientX,
      startSpeed: speed,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  }, [speed]);

  const handlePointerMove = useCallback((e) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    // Vertical drag feels natural for rotary knobs (up = faster, down = slower)
    const delta = (st.startY - e.clientY) + (e.clientX - st.startX) * 0.45;
    const next = clampSpeed(st.startSpeed + (delta / 140) * (MAX_SPEED - MIN_SPEED));
    onChange?.(next);
  }, [onChange]);

  const handlePointerUp = useCallback((e) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragRef.current = null;
    setIsDragging(false);
  }, []);

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const step = e.deltaY < 0 ? 0.05 : -0.05;
    onChange?.(clampSpeed(speed + step));
  }, [speed, onChange]);

  const handleDoubleClick = useCallback((e) => {
    e.stopPropagation();
    onChange?.(1.0);
  }, [onChange]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      onChange?.(clampSpeed(speed + 0.05));
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange?.(clampSpeed(speed - 0.05));
    } else if (e.key === 'Home' || e.key === '0') {
      e.preventDefault();
      onChange?.(1.0);
    }
  }, [speed, onChange]);

  const isModified = Math.abs(speed - 1.0) > 0.005;

  return (
    <div
      className="speed-knob-wrapper"
      title={`Playback Speed: ${speed.toFixed(2)}× (Drag or scroll • Double-click to reset)`}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        flexShrink: 0,
        userSelect: 'none',
        touchAction: 'none',
      }}
    >
      <div
        role="slider"
        tabIndex={0}
        aria-label="Playback speed"
        aria-valuemin={MIN_SPEED}
        aria-valuemax={MAX_SPEED}
        aria-valuenow={speed}
        aria-valuetext={`${speed.toFixed(2)}x`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
        style={{
          position: 'relative',
          width: size,
          height: size,
          borderRadius: '50%',
          cursor: isDragging ? 'grabbing' : 'ns-resize',
          background:
            'conic-gradient(from 135deg, #f4f6f8 0deg, #9aa0a6 55deg, #2d3238 115deg, #687078 165deg, #eef1f4 215deg, #9299a0 275deg, #3c4248 320deg, #f4f6f8 360deg)',
          boxShadow: isModified
            ? '0 4px 10px rgba(0, 0, 0, 0.55), 0 0 10px rgba(255, 183, 3, 0.42), inset 0 1px 1px rgba(255, 255, 255, 0.85), inset 0 -2px 3px rgba(0, 0, 0, 0.45)'
            : '0 4px 10px rgba(0, 0, 0, 0.52), inset 0 1px 1px rgba(255, 255, 255, 0.82), inset 0 -2px 3px rgba(0, 0, 0, 0.42)',
          border: '1px solid rgba(255, 255, 255, 0.35)',
          transform: `rotate(${angle}deg)`,
          transition: isDragging ? 'none' : 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          outline: 'none',
          willChange: 'transform',
        }}
      >
        {/* Crisp radial indicator notch matching the brushed-metal dial */}
        <span
          aria-hidden="true"
          style={{
            marginTop: 3,
            width: 2.2,
            height: Math.round(size * 0.28),
            borderRadius: 999,
            background: '#111418',
            boxShadow: '0 0 1px rgba(255, 255, 255, 0.65)',
          }}
        />
      </div>

      {/* Clean monospace speed readout underneath the dial */}
      <span
        style={{
          fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
          fontSize: 9.5,
          fontWeight: 600,
          lineHeight: 1,
          letterSpacing: '0.02em',
          color: isModified ? '#ffb703' : 'rgba(226, 232, 240, 0.85)',
          fontVariantNumeric: 'tabular-nums',
          cursor: 'pointer',
        }}
        onClick={handleDoubleClick}
      >
        {speed.toFixed(2)}×
      </span>
    </div>
  );
}
