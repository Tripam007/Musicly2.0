import React, { useEffect, useRef } from 'react';

/**
 * SynthwaveFogOverlay
 * GPU-composited drifting mist banks + soft canvas smoke wisps
 * tailored for the Synthwave castle/gate backdrop.
 * Runs consistently across all devices without reduced-motion suppression.
 */
export default function SynthwaveFogOverlay() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const puffCount = width < 768 ? 14 : 22;
    const puffs = Array.from({ length: puffCount }, (_, i) => {
      const isGroundMist = i % 2 === 0;
      return {
        x: Math.random() * width,
        y: isGroundMist
          ? height * (0.62 + Math.random() * 0.36)
          : height * (0.25 + Math.random() * 0.55),
        radius: isGroundMist
          ? 140 + Math.random() * 190
          : 110 + Math.random() * 150,
        vx: (0.18 + Math.random() * 0.32) * (i % 3 === 0 ? -1 : 1),
        vy: -(0.06 + Math.random() * 0.14),
        alpha: isGroundMist
          ? 0.08 + Math.random() * 0.09
          : 0.05 + Math.random() * 0.07,
        phase: Math.random() * Math.PI * 2,
        warm: i % 4 === 0
      };
    });

    let lastTime = 0;
    const tick = (now) => {
      const dt = lastTime ? Math.min((now - lastTime) / 16.67, 3) : 1;
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (const p of puffs) {
        p.phase += 0.008 * dt;
        p.x += (p.vx + Math.sin(p.phase) * 0.12) * dt;
        p.y += p.vy * dt;

        if (p.x - p.radius > width) p.x = -p.radius;
        if (p.x + p.radius < 0) p.x = width + p.radius;
        if (p.y + p.radius < 0) {
          p.y = height + p.radius * 0.6;
          p.x = Math.random() * width;
        }

        const grad = ctx.createRadialGradient(p.x, p.y, p.radius * 0.08, p.x, p.y, p.radius);
        const rgb = p.warm ? '235, 212, 192' : '212, 222, 232';
        grad.addColorStop(0, `rgba(${rgb}, ${p.alpha})`);
        grad.addColorStop(0.5, `rgba(${rgb}, ${p.alpha * 0.45})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="synthwave-fog-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 6,
        pointerEvents: 'none',
        overflow: 'hidden'
      }}
    >
      <div className="synthwave-fog-bank synthwave-fog-bank-1" />
      <div className="synthwave-fog-bank synthwave-fog-bank-2" />
      <div className="synthwave-fog-bank synthwave-fog-bank-3" />
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none'
        }}
      />
    </div>
  );
}
