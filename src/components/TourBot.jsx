import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, ChevronLeft, X } from 'lucide-react';

export function TourRobotIcon({ width = 18, height = 16 }) {
  return (
    <svg width={width} height={height} viewBox="0 0 64 60" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
      <ellipse cx="23" cy="46" rx="4" ry="3" transform="rotate(-20 23 46)" fill="#565e64" />
      <ellipse cx="42" cy="46" rx="3.5" ry="2.8" transform="rotate(15 42 46)" fill="#495056" />
      <path d="M25 38 C25 38 40 38 40 48 C40 53 37 56 34.5 56 C33 56 32.5 54 32 54 C31.5 54 31 56 29.5 56 C27 56 25 53 25 48 Z" fill="#5d666d" />
      <rect x="11" y="5" width="44" height="35" rx="14" fill="#778189" />
      <rect x="7.5" y="16" width="6.5" height="12" rx="3.2" fill="#525a60" stroke="#3b4146" strokeWidth="1" />
      <rect x="21" y="12" width="32" height="24" rx="10" fill="#23282d" stroke="#859098" strokeWidth="1" />
      <rect x="29.5" y="22.5" width="6.5" height="7.5" rx="2" fill="#ffffff" />
      <rect x="38.2" y="22.5" width="6.5" height="7.5" rx="2" fill="#ffffff" />
    </svg>
  );
}

let robotAudioCtx = null;

function playRobotChirp() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!robotAudioCtx) {
      robotAudioCtx = new AudioCtx();
    }
    if (robotAudioCtx.state === 'suspended') {
      robotAudioCtx.resume().catch(() => {});
    }
    const now = robotAudioCtx.currentTime;

    // 3 cute robotic chirp patterns
    const patterns = [
      [
        { freq: 680, endFreq: 1120, start: 0, dur: 0.075, type: 'sine' },
        { freq: 940, endFreq: 1480, start: 0.085, dur: 0.09, type: 'triangle' },
      ],
      [
        { freq: 520, endFreq: 780, start: 0, dur: 0.06, type: 'square', gain: 0.045 },
        { freq: 880, endFreq: 1320, start: 0.07, dur: 0.065, type: 'sine' },
        { freq: 1180, endFreq: 1620, start: 0.145, dur: 0.085, type: 'sine' },
      ],
      [
        { freq: 1050, endFreq: 720, start: 0, dur: 0.065, type: 'triangle' },
        { freq: 820, endFreq: 1380, start: 0.075, dur: 0.1, type: 'sine' },
      ],
    ];
    const seq = patterns[Math.floor(Math.random() * patterns.length)];

    seq.forEach((n) => {
      const osc = robotAudioCtx.createOscillator();
      const gain = robotAudioCtx.createGain();
      osc.type = n.type || 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      osc.frequency.exponentialRampToValueAtTime(n.endFreq, now + n.start + n.dur);

      const peak = n.gain || 0.08;
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(peak, now + n.start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(robotAudioCtx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.01);
    });
  } catch {
    // Ignore audio errors
  }
}

const TOUR_STORAGE_PREFIX = 'musicly_tour_v3_completed';

const TOUR_STEPS_BY_SCENE = {
  default: [
    {
      id: 'genres',
      selector: '.topbar-nav-flip-container',
      title: 'Genres & Languages',
      description: 'Top center bar — hover or tap to switch vibes (Retro, Lo-Fi, Indie, Peace) or scroll to flip between Languages and Genres.'
    },
    {
      id: 'scenes',
      selector: '#btn-scene-selector',
      title: 'Scenes & Wallpapers',
      description: 'Top right — pick immersive rooms like Minimal Studio, Vinyl, Afterglow, or Velocity, and customize backgrounds.'
    },
    {
      id: 'ambient',
      selector: '#btn-ambient-mixer',
      title: 'Ambient Sound Mixer',
      description: 'Top right — layer rain, campfire, vinyl crackle, or night crickets behind any track.'
    },
    {
      id: 'upload',
      selector: '#btn-custom-upload',
      title: 'Add Your Music',
      description: 'Top right — upload local audio files or paste YouTube links to build your personal library.'
    },
    {
      id: 'ai-controls',
      selector: '.side-quick-controls',
      title: 'Air & Voice Control',
      description: 'Top left — use webcam hand gestures or say "Hey" / "Hello" to control playback hands-free.'
    },
    {
      id: 'player',
      selector: '.player-glass-card',
      title: 'Music Player',
      description: 'Bottom bar — play, pause, scrub the timeline, shuffle, repeat, heart tracks, or adjust volume.'
    },
    {
      id: 'playlist',
      selector: '#btn-playlist-toggle',
      title: 'Library & Playlists',
      description: 'Bottom right of the player — browse all tracks, search songs, and manage custom playlists.'
    },
    {
      id: 'coffee',
      selector: '#btn-realistic-coffee-corner',
      title: 'Coffee & About Us',
      description: 'Bottom right corner — click the steaming coffee cup to support Musicly, share feedback, or explore About Us.'
    }
  ],
  minimal_studio: [
    {
      id: 'studio-dock',
      selector: '.ref-sidebar-dock',
      title: 'Studio Dock',
      description: 'Left/top dock — switch rooms, open playlists, customize theme colors, toggle Voice/Air controls, or tap/long-press your avatar.'
    },
    {
      id: 'studio-canvas',
      selector: '.ref-main-photo-frame',
      title: 'Vibe Canvas',
      description: 'Center stage — displays live or song-matched wallpapers, floating lyrics, and quick Previous / Next track pills.'
    },
    {
      id: 'studio-panel',
      selector: '.ref-right-column',
      title: 'Now Playing & Controls',
      description: 'Right/bottom panel — view track info, play/pause, scrub the timeline, favorite songs, and adjust sound.'
    },
    {
      id: 'studio-refresh',
      selector: '.ref-refresh-circle-btn',
      title: 'Cycle Wallpaper',
      description: 'Bottom right — click to refresh or cycle through studio wallpapers anytime.'
    }
  ],
  vinyl: [
    {
      id: 'vinyl-header',
      selector: '.vinyl-top-header',
      title: 'Vinyl Studio Header',
      description: 'Top bar — switch genres or languages, use Voice/Air controls, or return to the main room.'
    },
    {
      id: 'vinyl-rail',
      selector: '.vinyl-nav-rail',
      title: 'Quick Navigation Rail',
      description: 'Left rail — jump straight to Liked Songs, your full Library, Room Scenes, or Sound & EQ Settings.'
    },
    {
      id: 'vinyl-library',
      selector: '#vinyl-rail-library',
      title: 'Library & Vinyl Playlists',
      description: 'Rail library button — browse all tracks, search songs, or spin custom playlists on the turntable.'
    },
    {
      id: 'vinyl-scenes',
      selector: '#vinyl-rail-scenes',
      title: 'Switch Scenes',
      description: 'Rail scenes button — switch anytime between Vinyl, Minimal Studio, Afterglow, and Velocity.'
    }
  ],
  vibe_carousel: [
    {
      id: 'vibe-dock',
      selector: '.vibe-glass-control-dock',
      title: 'Vibe Control Dock',
      description: 'Top right dock — return Home, mix Ambient Sounds, switch Scenes, or open your Profile.'
    },
    {
      id: 'vibe-cards',
      selector: '.vibe-card-slot.is-active-card',
      title: 'Interactive Vibe Cards',
      description: 'Center carousel — swipe, scroll, or click a card to jump directly into that mood or playlist.'
    }
  ],
  mosswood: [
    {
      id: 'mosswood-frog',
      selector: '[data-tour="mosswood-frog"]',
      title: 'Interactive Canopy Frog',
      description: 'Click anywhere to shoot its tapered tongue to your cursor, double-click the frog to hide or show it, right-click its eyes for natural blinking, or double right-click to keep them still.'
    },
    {
      id: 'mosswood-player',
      selector: '[data-tour="mosswood-player"]',
      title: 'Draggable Music Player',
      description: 'Drag anywhere with live X/Y symmetry guides, click or drag the progress bar to seek, and enjoy equalizer bars that auto-hide when paused.'
    },
    {
      id: 'mosswood-clock',
      selector: '[data-tour="mosswood-clock"]',
      title: 'Customizable Clock',
      description: 'Click to toggle 12h/24h, drag anywhere to place symmetrically, or right-click to adjust transparency, size, rotation & color (double-click any slider to reset it).'
    },
    {
      id: 'mosswood-tickets',
      selector: '[data-tour="mosswood-tickets"]',
      title: 'Weather, Calc & Notes',
      description: 'All three perforated glass cards are draggable and remembered. Choose Live GPS or Nearby Auto weather, and type 0–9 keys straight into the Calculator.'
    },
    {
      id: 'mosswood-menu',
      selector: '[data-tour="mosswood-menu"]',
      title: 'Hidden Edge Menu & Settings',
      description: 'Hover the edge to slide in the menu button — drag vertically or across to dock left/right. Click to open Scene, Library, Settings & Exit.'
    }
  ]
};

function getTourKeyForScene(sceneId) {
  if (
    sceneId === 'minimal_studio' ||
    sceneId === 'vinyl' ||
    sceneId === 'vibe_carousel' ||
    sceneId === 'mosswood'
  ) {
    return sceneId;
  }
  return 'default';
}

export function TourBot({ isReady = false, sceneId = 'default', forceOpen = false, onCloseForce }) {
  const tourKey = getTourKeyForScene(sceneId);
  const rawSteps = TOUR_STEPS_BY_SCENE[tourKey] || TOUR_STEPS_BY_SCENE.default;
  const [activeSteps, setActiveSteps] = useState(rawSteps);
  const steps = activeSteps.length > 0 ? activeSteps : rawSteps;
  const [isOpen, setIsOpen] = useState(false);
  const [showFarewell, setShowFarewell] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const farewellTimerRef = useRef(null);
  const [targetRect, setTargetRect] = useState(null);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [isHopping, setIsHopping] = useState(false);
  const robotBtnRef = useRef(null);
  const cardRef = useRef(null);
  const [measuredCardH, setMeasuredCardH] = useState(210);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1200,
    h: typeof window !== 'undefined' ? window.innerHeight : 800
  }));

  // Expose active step id on <html> so hidden/on-hover Mosswood widgets reveal while spotlighted
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isOpen && steps[stepIndex]?.id) {
      document.documentElement.dataset.mwTourStep = steps[stepIndex].id;
    } else {
      delete document.documentElement.dataset.mwTourStep;
    }
    return () => {
      delete document.documentElement.dataset.mwTourStep;
    };
  }, [isOpen, stepIndex, steps]);

  // Filter steps to elements that currently exist & are visible in the active scene
  const resolveAvailableSteps = useCallback(() => {
    if (typeof document === 'undefined') return rawSteps;
    const visible = rawSteps.filter((s) => {
      const el = document.querySelector(s.selector);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    return visible.length > 0 ? visible : rawSteps;
  }, [rawSteps]);

  // Expose manual relaunch helper globally
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.startMusiclyTour = () => {
      setActiveSteps(resolveAvailableSteps());
      setStepIndex(0);
      setIsOpen(true);
    };
    return () => {
      try { delete window.startMusiclyTour; } catch {}
    };
  }, [resolveAvailableSteps]);

  // Auto-launch once per scene for first-time visitors after intro finishes
  useEffect(() => {
    if (!isReady) return;
    setIsOpen(false);
    try {
      const sceneDone = localStorage.getItem(`${TOUR_STORAGE_PREFIX}_${tourKey}`) === 'true';
      if (!sceneDone) {
        const timer = setTimeout(() => {
          setActiveSteps(resolveAvailableSteps());
          setStepIndex(0);
          setIsOpen(true);
        }, 750);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, [isReady, tourKey, resolveAvailableSteps]);

  // Support manual relaunch
  useEffect(() => {
    if (forceOpen) {
      setActiveSteps(resolveAvailableSteps());
      setStepIndex(0);
      setIsOpen(true);
    }
  }, [forceOpen, resolveAvailableSteps]);

  const finishTour = useCallback((withFarewell = false) => {
    setIsOpen(false);
    try {
      localStorage.setItem(`${TOUR_STORAGE_PREFIX}_${tourKey}`, 'true');
    } catch {}
    if (withFarewell) {
      setShowFarewell(true);
      if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current);
      farewellTimerRef.current = setTimeout(() => {
        setShowFarewell(false);
      }, 2800);
    }
    if (onCloseForce) onCloseForce();
  }, [onCloseForce, tourKey]);

  useEffect(() => {
    return () => {
      if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current);
    };
  }, []);

  const measureCurrentTarget = useCallback(() => {
    if (!isOpen || typeof window === 'undefined') return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const step = steps[stepIndex];
    if (!step) return;
    const el = document.querySelector(step.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      return;
    }
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
      bottom: r.bottom,
      right: r.right
    });
  }, [isOpen, stepIndex, steps]);

  useEffect(() => {
    if (!isOpen) return;
    measureCurrentTarget();
    const t = setTimeout(measureCurrentTarget, 80);
    window.addEventListener('resize', measureCurrentTarget);
    window.addEventListener('scroll', measureCurrentTarget, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', measureCurrentTarget);
      window.removeEventListener('scroll', measureCurrentTarget, true);
    };
  }, [isOpen, stepIndex, measureCurrentTarget]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') finishTour();
      else if (e.key === 'ArrowRight') {
        if (stepIndex < steps.length - 1) setStepIndex((i) => i + 1);
        else finishTour();
      } else if (e.key === 'ArrowLeft') {
        if (stepIndex > 0) setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, stepIndex, steps.length, finishTour]);

  // Track cursor relative to the robot's position for very noticeable eye tracking
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerMove = (e) => {
      const btn = robotBtnRef.current;
      if (btn) {
        const rect = btn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const maxRadius = 180;
        const strength = Math.min(1, dist / maxRadius);
        const nx = (dx / dist) * 5.2 * strength;
        const ny = (dy / dist) * 4.0 * strength;
        setEyeOffset({ x: nx, y: ny });
      } else {
        const nx = ((e.clientX / Math.max(1, window.innerWidth)) - 0.5) * 8;
        const ny = ((e.clientY / Math.max(1, window.innerHeight)) - 0.5) * 6;
        setEyeOffset({ x: nx, y: ny });
      }
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    const blinkInterval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 150);
    }, 3600);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      clearInterval(blinkInterval);
    };
  }, [isOpen]);

  // Brief happy blink when switching steps
  useEffect(() => {
    if (!isOpen) return;
    setIsBlinking(true);
    const t = setTimeout(() => setIsBlinking(false), 160);
    return () => clearTimeout(t);
  }, [isOpen, stepIndex]);

  // Measure real TourBot card height whenever open/step/viewport changes to prevent overlap
  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      const h = cardRef.current?.offsetHeight;
      if (h && h > 0) {
        setMeasuredCardH((prev) => (Math.abs(prev - h) > 1 ? h : prev));
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, stepIndex, viewport.w, viewport.h]);

  if (!isReady || typeof document === 'undefined') return null;

  if (showFarewell && !isOpen) {
    return createPortal(
      <div
        className="tourbot-farewell-overlay"
        onClick={() => {
          if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current);
          setShowFarewell(false);
        }}
        role="status"
        aria-live="polite"
      >
        <p className="tourbot-farewell-text">
          Feel free to interact and find out the rest on your own. ♡
        </p>
      </div>,
      document.body
    );
  }

  if (!isOpen) return null;

  const step = steps[stepIndex] || steps[0];
  const isLast = stepIndex >= steps.length - 1;

  // Compute clean non-overlapping card coordinates using real measured height + 4-side fallback
  const cardWidth = Math.min(310, viewport.w - 24);
  const cardHeight = measuredCardH;
  let cardLeft = Math.round((viewport.w - cardWidth) / 2);
  let cardTop = Math.round((viewport.h - cardHeight) / 2);

  if (targetRect) {
    const pad = 12;
    const gap = 18;
    const spotTop = Math.max(4, targetRect.top - 5);
    const spotLeft = Math.max(4, targetRect.left - 5);
    const spotRight = spotLeft + targetRect.width + 10;
    const spotBottom = spotTop + targetRect.height + 10;
    const centerX = targetRect.left + targetRect.width / 2;
    const centerY = targetRect.top + targetRect.height / 2;

    const spaceBelow = viewport.h - spotBottom - pad;
    const spaceAbove = spotTop - pad;
    const spaceRight = viewport.w - spotRight - pad;
    const spaceLeft = spotLeft - pad;

    const clampX = (x) => Math.max(pad, Math.min(x, viewport.w - cardWidth - pad));
    const clampY = (y) => Math.max(pad, Math.min(y, viewport.h - cardHeight - pad));

    if (spaceBelow >= cardHeight + gap) {
      cardLeft = clampX(centerX - cardWidth / 2);
      cardTop = spotBottom + gap;
    } else if (spaceAbove >= cardHeight + gap) {
      cardLeft = clampX(centerX - cardWidth / 2);
      cardTop = spotTop - cardHeight - gap;
    } else if (spaceRight >= cardWidth + gap) {
      cardLeft = spotRight + gap;
      cardTop = clampY(centerY - cardHeight / 2);
    } else if (spaceLeft >= cardWidth + gap) {
      cardLeft = spotLeft - cardWidth - gap;
      cardTop = clampY(centerY - cardHeight / 2);
    } else if (spaceAbove >= spaceBelow) {
      cardLeft = clampX(centerX - cardWidth / 2);
      cardTop = Math.max(pad, spotTop - cardHeight - gap);
    } else {
      cardLeft = clampX(centerX - cardWidth / 2);
      cardTop = Math.min(viewport.h - cardHeight - pad, spotBottom + gap);
    }
  }

  return createPortal(
    <div className="tourbot-overlay" role="dialog" aria-modal="true" aria-label="Musicly Quick Tour">
      {/* Subtle spotlight ring around the active feature */}
      {targetRect && (
        <div
          className="tourbot-spotlight"
          style={{
            top: `${Math.max(4, targetRect.top - 5)}px`,
            left: `${Math.max(4, targetRect.left - 5)}px`,
            width: `${targetRect.width + 10}px`,
            height: `${targetRect.height + 10}px`,
          }}
        />
      )}

      {/* Minimal TourBot Card */}
      <div
        ref={cardRef}
        className="tourbot-card"
        style={{
          width: `${cardWidth}px`,
          left: `${cardLeft}px`,
          top: `${cardTop}px`,
        }}
      >
        <div className="tourbot-header">
          <button
            ref={robotBtnRef}
            type="button"
            className={`tourbot-robot-btn ${isHopping ? 'is-hopping' : ''}`}
            onClick={() => {
              playRobotChirp();
              setIsHopping(true);
              setIsBlinking(true);
              setTimeout(() => setIsBlinking(false), 180);
              setTimeout(() => setIsHopping(false), 450);
            }}
            title="Hi! Click me"
            aria-label="Interactive Musicly Guide Robot"
          >
            <svg width="42" height="38" viewBox="0 0 64 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="tourbot-robot-svg">
              <defs>
                <linearGradient id="tbHeadGrad" x1="12" y1="4" x2="54" y2="44" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#859098" />
                  <stop offset="55%" stopColor="#5d666d" />
                  <stop offset="100%" stopColor="#434a50" />
                </linearGradient>
                <linearGradient id="tbVisorGrad" x1="20" y1="14" x2="54" y2="38" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#353b40" />
                  <stop offset="100%" stopColor="#1e2226" />
                </linearGradient>
                <linearGradient id="tbBodyGrad" x1="24" y1="38" x2="40" y2="56" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#656e75" />
                  <stop offset="100%" stopColor="#3e4449" />
                </linearGradient>
              </defs>
              {/* Tiny stubby arms & body */}
              <ellipse cx="23" cy="46" rx="4" ry="3" transform="rotate(-20 23 46)" fill="#565e64" />
              <ellipse cx="42" cy="46" rx="3.5" ry="2.8" transform="rotate(15 42 46)" fill="#495056" />
              <path d="M25 38 C25 38 40 38 40 48 C40 53 37 56 34.5 56 C33 56 32.5 54 32 54 C31.5 54 31 56 29.5 56 C27 56 25 53 25 48 Z" fill="url(#tbBodyGrad)" />
              {/* Rounded TV-bot head */}
              <rect x="11" y="5" width="44" height="35" rx="14" fill="url(#tbHeadGrad)" />
              {/* Side ear pad */}
              <rect x="7.5" y="16" width="6.5" height="12" rx="3.2" fill="#525a60" stroke="#3b4146" strokeWidth="1" />
              {/* Glossy dark visor */}
              <rect x="21" y="12" width="32" height="24" rx="10" fill="url(#tbVisorGrad)" stroke="#7b858c" strokeWidth="0.9" />
              {/* Specular visor highlight */}
              <path d="M25 16 C28 13.5 34 13.5 38 14" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
              {/* Interactive tracking white rounded-square eyes */}
              <g
                style={{
                  transform: `translate(${eyeOffset.x.toFixed(2)}px, ${eyeOffset.y.toFixed(2)}px)`,
                  transition: 'transform 0.08s ease-out'
                }}
              >
                <rect
                  x="29.5"
                  y={isBlinking ? 26.5 : 22.5}
                  width="6.5"
                  height={isBlinking ? 1.8 : 7.5}
                  rx={isBlinking ? 0.9 : 2}
                  fill="#ffffff"
                  style={{ transition: 'all 0.1s ease' }}
                />
                <rect
                  x="38.2"
                  y={isBlinking ? 26.5 : 22.5}
                  width="6.5"
                  height={isBlinking ? 1.8 : 7.5}
                  rx={isBlinking ? 0.9 : 2}
                  fill="#ffffff"
                  style={{ transition: 'all 0.1s ease' }}
                />
              </g>
            </svg>
          </button>
          <div className="tourbot-header-right">
            <span className="tourbot-step-count">
              {stepIndex + 1} / {steps.length}
            </span>
            <button
              type="button"
              className="tourbot-close-btn"
              onClick={finishTour}
              aria-label="Close tour"
              title="Skip tour"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <h4 className="tourbot-title">{step.title}</h4>
        <p className="tourbot-desc">{step.description}</p>

        <div className="tourbot-footer">
          <button type="button" className="tourbot-skip-btn" onClick={finishTour}>
            Skip
          </button>

          <div className="tourbot-nav-btns">
            {stepIndex > 0 && (
              <button
                type="button"
                className="tourbot-prev-btn"
                onClick={() => setStepIndex((i) => i - 1)}
              >
                <ChevronLeft size={14} />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              className="tourbot-next-btn"
              onClick={() => {
                if (isLast) finishTour(true);
                else setStepIndex((i) => i + 1);
              }}
            >
              <span>{isLast ? 'Done' : 'Next'}</span>
              {!isLast && <ChevronRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default TourBot;
