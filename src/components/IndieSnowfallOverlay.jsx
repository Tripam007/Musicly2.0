import React, { useEffect, useRef, useState } from 'react';

const INDIE_SUNSET_TOKEN = 'photo-1510784722466-f2aa9c52fff6';

export function isIndieSunsetBackdrop(backdropUrl) {
  if (!backdropUrl || typeof backdropUrl !== 'string') return false;
  return backdropUrl.includes(INDIE_SUNSET_TOKEN);
}

const INTERACTIVE_SELECTOR = [
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'label',
  '[role="button"]',
  '[role="dialog"]',
  '.topbar-container',
  '.player-bar-container',
  '.player-glass-card',
  '.modal-overlay',
  '.playlist-drawer-backdrop',
  '.tour-bot-container',
  '.ambient-mixer',
  '.scene-selector-modal',
  '.command-palette',
].join(', ');

function createFlake(w, h, spawnAtTop = false) {
  const depth = Math.random(); // 0 = far, 1 = close
  return {
    x: Math.random() * w,
    y: spawnAtTop ? -10 - Math.random() * 40 : Math.random() * h,
    r: 1.0 + depth * 2.8,
    speedY: 0.45 + depth * 1.25,
    drift: (Math.random() - 0.5) * 0.45,
    phase: Math.random() * Math.PI * 2,
    swaySpeed: 0.008 + Math.random() * 0.014,
    swayAmp: 0.35 + depth * 0.75,
    alpha: 0.28 + depth * 0.58,
  };
}

export default function IndieSnowfallOverlay({
  activeBackdrop,
  isAnyModalOpen = false,
  isDrawerOpen = false,
  isActive = true,
}) {
  const isTargetBg = isActive && isIndieSunsetBackdrop(activeBackdrop);
  const [isSnowing, setIsSnowing] = useState(false);
  const isSnowingRef = useRef(false);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const flakesRef = useRef([]);
  const globalAlphaRef = useRef(0);

  useEffect(() => {
    isSnowingRef.current = isSnowing;
  }, [isSnowing]);

  // Reset snowfall whenever the user leaves this specific Indie sunset background
  useEffect(() => {
    if (!isTargetBg) {
      setIsSnowing(false);
      globalAlphaRef.current = 0;
      flakesRef.current = [];
    }
  }, [isTargetBg]);

  // Toggle snowfall only when user clicks on the background screen (not UI controls)
  useEffect(() => {
    if (!isTargetBg) return;

    const handleWindowClick = (e) => {
      if (isAnyModalOpen || isDrawerOpen) return;
      const target = e.target;
      if (target && typeof target.closest === 'function' && target.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      setIsSnowing((prev) => {
        const next = !prev;
        if (next && canvasRef.current) {
          // Gentle snow flurry burst near the click point when turning on
          const w = window.innerWidth;
          const h = window.innerHeight;
          const count = Math.min(95, Math.max(52, Math.floor((w * h) / 18000)));
          if (flakesRef.current.length === 0) {
            flakesRef.current = Array.from({ length: count }, () => createFlake(w, h, true));
          }
          const cx = e.clientX || w / 2;
          const cy = e.clientY || h / 3;
          for (let i = 0; i < 14; i++) {
            const angle = Math.random() * Math.PI * 2;
            const spread = Math.random() * 90;
            const f = createFlake(w, h, false);
            f.x = cx + Math.cos(angle) * spread;
            f.y = cy + Math.sin(angle) * (spread * 0.6);
            flakesRef.current.push(f);
          }
          if (flakesRef.current.length > count + 24) {
            flakesRef.current.length = count + 24;
          }
        }
        return next;
      });
    };

    window.addEventListener('click', handleWindowClick);
    return () => window.removeEventListener('click', handleWindowClick);
  }, [isTargetBg, isAnyModalOpen, isDrawerOpen]);

  // Smooth canvas animation loop
  useEffect(() => {
    if (!isTargetBg) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const render = () => {
      const targetAlpha = isSnowingRef.current ? 1 : 0;
      globalAlphaRef.current += (targetAlpha - globalAlphaRef.current) * 0.05;

      ctx.clearRect(0, 0, width, height);

      if (globalAlphaRef.current > 0.008 && flakesRef.current.length > 0) {
        const gAlpha = globalAlphaRef.current;
        const flakes = flakesRef.current;
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.phase += f.swaySpeed;
          f.x += Math.sin(f.phase) * f.swayAmp + f.drift;
          f.y += f.speedY;

          if (f.y > height + 12) {
            if (isSnowingRef.current) {
              const reset = createFlake(width, height, true);
              flakes[i] = reset;
            }
          }
          if (f.x < -12) f.x = width + 12;
          if (f.x > width + 12) f.x = -12;

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 250, 244, ${(f.alpha * gAlpha).toFixed(3)})`;
          ctx.fill();
        }
      } else if (!isSnowingRef.current && globalAlphaRef.current <= 0.008) {
        flakesRef.current = [];
      }

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ctx.clearRect(0, 0, width, height);
    };
  }, [isTargetBg]);

  if (!isTargetBg) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: 4,
      }}
    />
  );
}
