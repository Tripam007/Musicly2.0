import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, ChevronRight, ChevronLeft, X } from 'lucide-react';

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
          <div className="tourbot-badge">
            <Sparkles size={13} />
            <span>TourBot</span>
          </div>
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
