import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, ChevronLeft, X } from 'lucide-react';

const TOUR_STORAGE_KEY = 'musicly_tour_completed';

const TOUR_STEPS = [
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
  }
];

export function TourBot({ isReady = false, forceOpen = false, onCloseForce }) {
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [isHopping, setIsHopping] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1200,
    h: typeof window !== 'undefined' ? window.innerHeight : 800
  }));

  // Auto-launch once for first-time visitors after intro finishes
  useEffect(() => {
    if (!isReady) return;
    try {
      const done = localStorage.getItem(TOUR_STORAGE_KEY) === 'true';
      if (!done) {
        const timer = setTimeout(() => {
          setStepIndex(0);
          setIsOpen(true);
        }, 700);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, [isReady]);

  // Support manual relaunch
  useEffect(() => {
    if (forceOpen) {
      setStepIndex(0);
      setIsOpen(true);
    }
  }, [forceOpen]);

  const finishTour = useCallback(() => {
    setIsOpen(false);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, 'true');
    } catch {}
    if (onCloseForce) onCloseForce();
  }, [onCloseForce]);

  const measureCurrentTarget = useCallback(() => {
    if (!isOpen || typeof window === 'undefined') return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const step = TOUR_STEPS[stepIndex];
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
  }, [isOpen, stepIndex]);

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
        if (stepIndex < TOUR_STEPS.length - 1) setStepIndex((i) => i + 1);
        else finishTour();
      } else if (e.key === 'ArrowLeft') {
        if (stepIndex > 0) setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, stepIndex, finishTour]);

  // Track cursor for interactive robot eyes + periodic natural blink
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerMove = (e) => {
      const nx = ((e.clientX / Math.max(1, window.innerWidth)) - 0.5) * 4.5;
      const ny = ((e.clientY / Math.max(1, window.innerHeight)) - 0.5) * 3.2;
      setEyeOffset({ x: nx, y: ny });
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

  if (!isOpen || typeof document === 'undefined') return null;

  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Compute clean non-clipping card coordinates
  const cardWidth = Math.min(310, viewport.w - 24);
  const estimatedCardHeight = 165;
  let cardLeft = Math.round((viewport.w - cardWidth) / 2);
  let cardTop = Math.round((viewport.h - estimatedCardHeight) / 2);

  if (targetRect) {
    const centerX = targetRect.left + targetRect.width / 2;
    cardLeft = Math.max(12, Math.min(centerX - cardWidth / 2, viewport.w - cardWidth - 12));

    const spaceBelow = viewport.h - targetRect.bottom;
    const spaceAbove = targetRect.top;

    if (spaceBelow >= estimatedCardHeight + 18) {
      cardTop = targetRect.bottom + 14;
    } else if (spaceAbove >= estimatedCardHeight + 18) {
      cardTop = targetRect.top - estimatedCardHeight - 14;
    } else {
      cardTop = Math.max(12, Math.min(viewport.h - estimatedCardHeight - 12, targetRect.top + 12));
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
        className="tourbot-card"
        style={{
          width: `${cardWidth}px`,
          left: `${cardLeft}px`,
          top: `${cardTop}px`,
        }}
      >
        <div className="tourbot-header">
          <button
            type="button"
            className={`tourbot-robot-btn ${isHopping ? 'is-hopping' : ''}`}
            onClick={() => {
              setIsHopping(true);
              setIsBlinking(true);
              setTimeout(() => setIsBlinking(false), 180);
              setTimeout(() => setIsHopping(false), 450);
            }}
            title="Hi! I'm your Musicly guide"
            aria-label="Interactive Musicly Guide Robot"
          >
            <svg width="36" height="34" viewBox="0 0 64 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="tourbot-robot-svg">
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
              {stepIndex + 1} / {TOUR_STEPS.length}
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
                if (isLast) finishTour();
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
