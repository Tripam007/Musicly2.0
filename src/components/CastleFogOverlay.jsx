import React, { useEffect, useRef } from 'react';

export function isCastleFogBackdrop(backdropUrl) {
  if (!backdropUrl || typeof backdropUrl !== 'string') return false;
  return (
    backdropUrl.includes('1518709268805') ||
    backdropUrl.toLowerCase().includes('synthwave') ||
    backdropUrl.toLowerCase().includes('castle')
  );
}

const EXCLUDED_SELECTOR = [
  '.heavens-door-hotspot',
  '.heavens-door-sign-wrap',
  '.rusty-reveal-sign-plate',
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

const MAX_PUFFS = 75;

function createFogPuff(x, y, w, h, boost = 0) {
  const now = performance.now();
  const radius = (90 + Math.random() * 140) * (1 + boost * 0.12);
  const life = 4800 + Math.random() * 3400 + boost * 450;
  // Slightly warm misty gray-cream tint matching the castle sunset haze
  const tone = Math.random();
  const color = tone > 0.55 ? [214, 196, 182] : [188, 190, 196];
  return {
    x: x + (Math.random() - 0.5) * Math.min(200, w * 0.18),
    y: y + (Math.random() - 0.5) * Math.min(120, h * 0.16),
    r: radius * 0.65,
    maxR: radius * 1.45,
    vx: (Math.random() - 0.35) * 0.38,
    vy: -0.08 - Math.random() * 0.18,
    bornAt: now,
    life,
    peakAlpha: Math.min(0.32, 0.13 + Math.random() * 0.1 + boost * 0.025),
    color,
    wobblePhase: Math.random() * Math.PI * 2,
    wobbleSpeed: 0.004 + Math.random() * 0.006,
  };
}

export default function CastleFogOverlay({
  activeBackdrop,
  isAnyModalOpen = false,
  isDrawerOpen = false,
  isActive = true,
}) {
  const isTargetBg = isActive && isCastleFogBackdrop(activeBackdrop);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const puffsRef = useRef([]);
  const tapIntensityRef = useRef(0);
  const lastTapRef = useRef(0);
  const spriteCacheRef = useRef(new Map());

  // Pre-render soft radial mist sprites once for silky 60fps compositing
  const getFogSprite = (colorKey, rgb) => {
    const cache = spriteCacheRef.current;
    if (cache.has(colorKey)) return cache.get(colorKey);
    const size = 256;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d');
    const g = octx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size / 2);
    g.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 1)`);
    g.addColorStop(0.38, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.55)`);
    g.addColorStop(0.72, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.16)`);
    g.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
    octx.fillStyle = g;
    octx.fillRect(0, 0, size, size);
    cache.set(colorKey, off);
    return off;
  };

  // Clear puffs when leaving the castle scene
  useEffect(() => {
    if (!isTargetBg) {
      puffsRef.current = [];
      tapIntensityRef.current = 0;
    }
  }, [isTargetBg]);

  // Spawn temporary smoky fog on taps anywhere except the door and UI controls
  useEffect(() => {
    if (!isTargetBg) return;

    const handleWindowClick = (e) => {
      if (isAnyModalOpen || isDrawerOpen) return;
      const target = e.target;
      if (target && typeof target.closest === 'function' && target.closest(EXCLUDED_SELECTOR)) {
        return;
      }

      const now = performance.now();
      const sinceLast = now - lastTapRef.current;
      lastTapRef.current = now;

      // Rapid/multiple clicks build thicker smoky fog intensity
      if (sinceLast < 2600) {
        tapIntensityRef.current = Math.min(6, tapIntensityRef.current + 1);
      } else {
        tapIntensityRef.current = Math.max(0.5, tapIntensityRef.current * 0.45);
      }

      const boost = tapIntensityRef.current;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const cx = typeof e.clientX === 'number' ? e.clientX : w / 2;
      const cy = typeof e.clientY === 'number' ? e.clientY : h / 2;

      // Base burst right around the click + extra drifting wisps when clicked multiple times
      const count = Math.min(12, 5 + Math.round(boost * 1.4));
      for (let i = 0; i < count; i++) {
        puffsRef.current.push(createFogPuff(cx, cy, w, h, boost));
      }

      // On repeated clicks, also drift a couple of wide ambient fog banks across the lower castle scene
      if (boost >= 1.5) {
        const extraBanks = Math.min(4, Math.floor(boost));
        for (let j = 0; j < extraBanks; j++) {
          const rx = Math.random() * w;
          const ry = h * (0.45 + Math.random() * 0.42);
          puffsRef.current.push(createFogPuff(rx, ry, w, h, boost * 0.8));
        }
      }

      if (puffsRef.current.length > MAX_PUFFS) {
        puffsRef.current.splice(0, puffsRef.current.length - MAX_PUFFS);
      }
    };

    window.addEventListener('click', handleWindowClick);
    return () => window.removeEventListener('click', handleWindowClick);
  }, [isTargetBg, isAnyModalOpen, isDrawerOpen]);

  // Render loop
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
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const render = (now) => {
      ctx.clearRect(0, 0, width, height);

      const puffs = puffsRef.current;
      if (puffs.length > 0) {
        for (let i = puffs.length - 1; i >= 0; i--) {
          const p = puffs[i];
          const age = now - p.bornAt;
          if (age >= p.life) {
            puffs.splice(i, 1);
            continue;
          }

          const t = age / p.life;
          // Smooth fade-in (first 16%), linger, then gentle long dissipation
          let env;
          if (t < 0.16) {
            env = Math.sin((t / 0.16) * (Math.PI / 2));
          } else {
            const fadeT = (t - 0.16) / 0.84;
            env = Math.pow(1 - fadeT, 1.45);
          }

          p.wobblePhase += p.wobbleSpeed;
          p.x += p.vx + Math.sin(p.wobblePhase) * 0.18;
          p.y += p.vy;
          p.r += (p.maxR - p.r) * 0.012;

          const alpha = p.peakAlpha * env;
          if (alpha <= 0.004) continue;

          const key = p.color.join(',');
          const sprite = getFogSprite(key, p.color);
          ctx.globalAlpha = alpha;
          ctx.drawImage(sprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        }
        ctx.globalAlpha = 1;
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
