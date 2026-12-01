import React, { useState, useEffect, useRef, useCallback } from 'react';
import '../styles/cinematicOpening.css';

// 5 Curated Journey Chapters
const CHAPTERS = [
  {
    id: 'meadow',
    index: 1,
    name: 'The Beginning',
    landscape: '/assets/images/train_meadow.jpg',
    range: [0.0, 0.22],
    ambientClass: 'day',
    outdoorHaze: 'rgba(255, 248, 235, 0.06)',
    interiorTint: 'rgba(0, 0, 0, 0)',
    isHero: true,
    title: 'MUSICLY',
    subtitle: 'A DIFFERENT WAY TO FEEL MUSIC.',
    desc: 'Every song takes you somewhere.'
  },
  {
    id: 'city',
    index: 2,
    name: 'The City',
    landscape: '/assets/images/train_city.jpg',
    range: [0.22, 0.44],
    ambientClass: 'golden',
    outdoorHaze: 'rgba(251, 191, 36, 0.12)',
    interiorTint: 'rgba(20, 15, 5, 0.08)',
    chapterTag: 'CHAPTER 02 — THE CITY',
    quote: 'Somewhere between the noise and the silence.'
  },
  {
    id: 'mountains',
    index: 3,
    name: 'The Mountains',
    landscape: '/assets/images/train_mountains.jpg',
    range: [0.44, 0.68],
    ambientClass: 'alpine',
    outdoorHaze: 'rgba(186, 230, 253, 0.08)',
    interiorTint: 'rgba(10, 15, 25, 0.12)',
    chapterTag: 'CHAPTER 03 — THE MOUNTAINS',
    quote: 'Find your own rhythm.'
  },
  {
    id: 'night',
    index: 4,
    name: 'The Night Journey',
    landscape: '/assets/images/train_night.jpg',
    range: [0.68, 0.88],
    ambientClass: 'night',
    outdoorHaze: 'rgba(15, 23, 42, 0.55)',
    interiorTint: 'rgba(10, 15, 30, 0.42)',
    chapterTag: 'CHAPTER 04 — THE NIGHT JOURNEY',
    quote: 'Let the music take you further.'
  },
  {
    id: 'arrival',
    index: 5,
    name: 'Arrival',
    landscape: '/assets/images/train_arrival.jpg',
    range: [0.88, 1.0],
    ambientClass: 'arrival',
    outdoorHaze: 'rgba(249, 115, 22, 0.22)',
    interiorTint: 'rgba(25, 12, 5, 0.12)',
    chapterTag: 'CHAPTER 05 — ARRIVAL',
    quote: 'Arriving at Musicly.'
  }
];

function getChapterOpacity(index, p) {
  if (index === 1) {
    if (p <= 0.18) return 1;
    if (p >= 0.28) return 0;
    return 1 - (p - 0.18) / 0.10;
  }
  if (index === 2) {
    if (p < 0.18) return 0;
    if (p <= 0.26) return (p - 0.18) / 0.08;
    if (p <= 0.40) return 1;
    if (p <= 0.48) return 1 - (p - 0.40) / 0.08;
    return 0;
  }
  if (index === 3) {
    if (p < 0.40) return 0;
    if (p <= 0.48) return (p - 0.40) / 0.08;
    if (p <= 0.64) return 1;
    if (p <= 0.72) return 1 - (p - 0.64) / 0.08;
    return 0;
  }
  if (index === 4) {
    if (p < 0.64) return 0;
    if (p <= 0.72) return (p - 0.64) / 0.08;
    if (p <= 0.84) return 1;
    if (p <= 0.90) return 1 - (p - 0.84) / 0.06;
    return 0;
  }
  if (index === 5) {
    if (p < 0.84) return 0;
    if (p <= 0.90) return (p - 0.84) / 0.06;
    return 1;
  }
  return 0;
}

export default function CinematicOpeningScreen({
  activeBackdrop = '/assets/images/cozy_bedroom.jpg',
  onEnterApp,
  _currentTrack = null
}) {
  const [currentChapterIndex, setCurrentChapterIndex] = useState(1);
  const [isArrival, setIsArrival] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);

  const targetProgressRef = useRef(0);
  const currentProgressRef = useRef(0);
  const mousePosRef = useRef({ x: 0, y: 0 });
  const lastChapterRef = useRef(1);
  const isArrivalRef = useRef(false);
  const animFrameRef = useRef(null);
  const touchStartYRef = useRef(null);

  // Continuous landscape offset refs for frame-rate-independent panning
  const landscapeOffsetRef = useRef(0);
  const polesOffsetRef = useRef(0);

  // Direct DOM refs so 60/120fps rAF never triggers React re-renders
  const layerRefs = useRef([]);
  const trackRefs = useRef([]);
  const polesTrackRef = useRef(null);
  const interiorStageRef = useRef(null);
  const glassSheenRef = useRef(null);
  const heroRef = useRef(null);
  const chRefs = useRef([]);

  // Complete opening sequence and transition into main app
  const triggerEnter = useCallback(() => {
    if (hasEntered || isExiting) return;
    setIsExiting(true);
    setHasEntered(true);

    try {
      sessionStorage.removeItem('musicly_cinematic_opening_dismissed');
      localStorage.removeItem('musicly_train_intro_seen');
    } catch {}

    setTimeout(() => {
      if (onEnterApp) {
        onEnterApp();
      }
    }, 700);
  }, [hasEntered, isExiting, onEnterApp]);

  // Wheel / Scroll / Touch / Keyboard listeners
  useEffect(() => {
    if (isExiting) return;

    const handleWheel = (e) => {
      const delta = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY) * 0.0015, 0.09);
      targetProgressRef.current = Math.max(0, Math.min(1, targetProgressRef.current + delta));

      if (targetProgressRef.current >= 0.96 && !isExiting) {
        triggerEnter();
      }
    };

    const handleTouchStart = (e) => {
      touchStartYRef.current = e.touches[0]?.clientY || 0;
    };

    const handleTouchMove = (e) => {
      if (touchStartYRef.current === null) return;
      const currentY = e.touches[0]?.clientY || 0;
      const diff = touchStartYRef.current - currentY;
      touchStartYRef.current = currentY;

      const delta = (diff / window.innerHeight) * 0.9;
      targetProgressRef.current = Math.max(0, Math.min(1, targetProgressRef.current + delta));

      if (targetProgressRef.current >= 0.95 && !isExiting) {
        triggerEnter();
      }
    };

    const handleTouchEnd = () => {
      touchStartYRef.current = null;
    };

    const handleKeyDown = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        triggerEnter();
      } else if (e.code === 'ArrowDown' || e.code === 'PageDown') {
        e.preventDefault();
        targetProgressRef.current = Math.min(1, targetProgressRef.current + 0.25);
        if (targetProgressRef.current >= 0.95) triggerEnter();
      } else if (e.code === 'ArrowUp' || e.code === 'PageUp') {
        e.preventDefault();
        targetProgressRef.current = Math.max(0, targetProgressRef.current - 0.25);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExiting, triggerEnter]);

  // Normalized mouse coordinates written to ref (zero React re-renders)
  const handleMouseMove = useCallback((e) => {
    mousePosRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
    mousePosRef.current.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, []);

  // Zero-re-render 60/120 FPS Animation Loop
  useEffect(() => {
    let isRunning = true;
    const startTime = performance.now();
    let lastTime = startTime;

    const animate = (now) => {
      if (!isRunning) return;

      const elapsed = (now - startTime) / 1000;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const frameScale = dt * 60;

      // Natural automatic forward scrolling
      if (!isExiting) {
        targetProgressRef.current = Math.min(1, targetProgressRef.current + 0.075 * dt);
      }

      // Frame-rate-independent exponential smoothing
      const lerpAlpha = 1 - Math.pow(0.9, frameScale);
      const nextProgress = currentProgressRef.current + (targetProgressRef.current - currentProgressRef.current) * lerpAlpha;
      currentProgressRef.current = nextProgress;

      if (nextProgress >= 0.97 && !isExiting) {
        triggerEnter();
      }

      // Update chapter index only when it crosses a boundary (max 5 state updates total)
      const nextChapter =
        nextProgress < 0.22 ? 1 :
        nextProgress < 0.44 ? 2 :
        nextProgress < 0.68 ? 3 :
        nextProgress < 0.88 ? 4 : 5;
      if (nextChapter !== lastChapterRef.current) {
        lastChapterRef.current = nextChapter;
        setCurrentChapterIndex(nextChapter);
      }
      if (nextProgress >= 0.88 && !isArrivalRef.current) {
        isArrivalRef.current = true;
        setIsArrival(true);
      }

      // Update scenery layer opacities & continuous landscape drift directly in DOM
      const baseSpeed = 0.024 * frameScale;
      const speedBoost = nextProgress * 0.028 * frameScale;
      landscapeOffsetRef.current = (landscapeOffsetRef.current + baseSpeed + speedBoost) % 66.666667;
      polesOffsetRef.current = (polesOffsetRef.current + (baseSpeed * 2.8 + speedBoost * 3.8)) % 50;

      for (let i = 0; i < CHAPTERS.length; i++) {
        const layerEl = layerRefs.current[i];
        const op = getChapterOpacity(CHAPTERS[i].index, nextProgress);
        if (layerEl) {
          layerEl.style.opacity = op.toFixed(3);
          layerEl.style.visibility = op > 0.01 ? 'visible' : 'hidden';
        }
        const trackEl = trackRefs.current[i];
        if (trackEl && op > 0.01) {
          trackEl.style.transform = `translate3d(-${landscapeOffsetRef.current}%, 0, 0)`;
        }
      }

      if (polesTrackRef.current) {
        polesTrackRef.current.style.transform = `translate3d(-${polesOffsetRef.current}%, 0, 0)`;
      }

      // Update editorial text opacities directly in DOM
      const heroOp = Math.max(0, 1 - nextProgress * 5.0);
      if (heroRef.current) {
        heroRef.current.style.opacity = heroOp.toFixed(3);
        heroRef.current.style.visibility = heroOp > 0.01 ? 'visible' : 'hidden';
        heroRef.current.style.transform = `translate3d(0, ${-nextProgress * 40}px, 0)`;
      }

      const chOps = [
        nextProgress >= 0.22 && nextProgress <= 0.42 ? Math.sin(((nextProgress - 0.22) / 0.20) * Math.PI) : 0,
        nextProgress >= 0.44 && nextProgress <= 0.66 ? Math.sin(((nextProgress - 0.44) / 0.22) * Math.PI) : 0,
        nextProgress >= 0.68 && nextProgress <= 0.86 ? Math.sin(((nextProgress - 0.68) / 0.18) * Math.PI) : 0,
        nextProgress >= 0.88 ? Math.min(1, (nextProgress - 0.88) * 10) : 0
      ];
      for (let i = 0; i < 4; i++) {
        const el = chRefs.current[i];
        if (el) {
          const op = chOps[i];
          el.style.opacity = op.toFixed(3);
          el.style.visibility = op > 0.01 ? 'visible' : 'hidden';
          el.style.transform = `translate3d(0, ${(1 - op) * 20}px, 0)`;
        }
      }

      // Subtle physical train motion
      const swayX = Math.sin(elapsed * 1.8) * 0.7;
      const swayY = Math.cos(elapsed * 2.4) * 0.5 + Math.sin(elapsed * 5.6) * 0.15;
      const cameraZoom = 1.0 + nextProgress * 0.15;

      if (interiorStageRef.current) {
        interiorStageRef.current.style.transform = `scale(${cameraZoom}) translate3d(${swayX}px, ${swayY}px, 0)`;
      }

      // Subtle specular sheen movement on glass
      if (glassSheenRef.current) {
        const sheenX = mousePosRef.current.x * 16 + Math.sin(elapsed * 0.8) * 6;
        const sheenY = mousePosRef.current.y * 12 + Math.cos(elapsed * 0.6) * 4;
        glassSheenRef.current.style.transform = `translate3d(${sheenX}px, ${sheenY}px, 0)`;
      }

      animFrameRef.current = requestAnimationFrame(animate);
    };

    animFrameRef.current = requestAnimationFrame(animate);

    return () => {
      isRunning = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isExiting, triggerEnter]);

  const isNightChapter = currentChapterIndex === 4;

  return (
    <div
      className={`cinematic-train-container ${isExiting ? 'is-exiting' : ''} ${isArrival ? 'is-arrival' : ''}`}
      onMouseMove={handleMouseMove}
      role="dialog"
      aria-label="Welcome to Musicly — Train Journey Intro"
    >
      {/* 1. Underlying Real App Backdrop (Dissolves in as user enters at destination) */}
      <div
        className="cinematic-underlying-app-preview"
        style={{
          backgroundImage: `url(${activeBackdrop})`
        }}
        aria-hidden="true"
      />

      {/* 2. Panoramic Scenery Viewport (Outside the Window) */}
      <div className="train-scenery-viewport">
        {CHAPTERS.map((ch, idx) => {
          // Stagger mounting/decoding so only active + next chapter decode initially (prevents 5-image spike)
          if (idx > currentChapterIndex) return null;
          return (
            <div
              key={ch.id}
              ref={(el) => (layerRefs.current[idx] = el)}
              className="train-scenery-layer"
              style={{
                opacity: idx === 0 ? 1 : 0,
                visibility: idx === 0 ? 'visible' : 'hidden'
              }}
              aria-hidden="true"
            >
              <div
                ref={(el) => (trackRefs.current[idx] = el)}
                className="train-panorama-track"
              >
                <div
                  className="train-panorama-tile"
                  style={{ backgroundImage: `url(${ch.landscape})` }}
                />
                <div
                  className="train-panorama-tile is-mirrored"
                  style={{ backgroundImage: `url(${ch.landscape})` }}
                />
                <div
                  className="train-panorama-tile"
                  style={{ backgroundImage: `url(${ch.landscape})` }}
                />
              </div>

              <div
                className="train-outdoor-atmosphere"
                style={{ backgroundColor: ch.outdoorHaze }}
              />
            </div>
          );
        })}

        {/* Passing Foreground Speed Silhouettes (fences / poles / grass) */}
        <div
          ref={polesTrackRef}
          className="train-speed-poles-track"
          aria-hidden="true"
        />

        {/* Soft atmospheric depth gradient */}
        <div className="train-scenery-haze" aria-hidden="true" />
      </div>

      {/* 3. Window Glass Effects & Specular Sunlight */}
      <div className="train-window-glass-effects" aria-hidden="true">
        <div
          ref={glassSheenRef}
          className="train-glass-sheen"
          style={{
            opacity: isNightChapter ? 0.35 : 0.85
          }}
        />
        <div className="train-glass-vignette" />
      </div>

      {/* 4. Photorealistic Train Interior Frame (With transparent window cutouts) */}
      <div ref={interiorStageRef} className="train-interior-stage">
        <img
          src="/assets/images/train_window_frame.png"
          alt="Train Carriage Window"
          className="train-interior-image"
          decoding="async"
          aria-hidden="true"
        />

        <div
          className="train-interior-ambient-tint"
          style={{
            backgroundColor: CHAPTERS[currentChapterIndex - 1]?.interiorTint || 'transparent'
          }}
          aria-hidden="true"
        />

        <div
          className={`train-interior-night-lamp ${isNightChapter ? 'is-active' : ''}`}
          aria-hidden="true"
        />

        <div className="train-cabin-shadows" aria-hidden="true" />
      </div>

      {/* 6. Centered Window Editorial Content Stage */}
      <main className="train-center-editorial-stage">
        <div
          ref={heroRef}
          className="train-hero-content"
          style={{ opacity: 1 }}
        >
          <h1 className="train-hero-title">MUSICLY</h1>
          <h2 className="train-hero-subtitle">A DIFFERENT WAY TO FEEL MUSIC.</h2>
          <p className="train-hero-desc">Every song takes you somewhere.</p>
        </div>

        <div
          ref={(el) => (chRefs.current[0] = el)}
          className="train-chapter-editorial"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <p className="train-chapter-quote">Somewhere between the noise and the silence.</p>
        </div>

        <div
          ref={(el) => (chRefs.current[1] = el)}
          className="train-chapter-editorial"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <p className="train-chapter-quote">Find your own rhythm.</p>
        </div>

        <div
          ref={(el) => (chRefs.current[2] = el)}
          className="train-chapter-editorial"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <p className="train-chapter-quote">Let the music take you further.</p>
        </div>

        <div
          ref={(el) => (chRefs.current[3] = el)}
          className="train-chapter-editorial"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <p className="train-chapter-quote">Arriving at Musicly.</p>
        </div>
      </main>
    </div>
  );
}
