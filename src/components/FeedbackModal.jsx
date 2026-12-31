import React, { useState, useEffect, useRef } from 'react';
import { X, Info, ArrowRight } from 'lucide-react';
import { submitFeedback } from '../utils/feedbackDB';
import '../styles/feedbackMinimal.css';

const MOODS = [
  {
    idx: 0,
    rating: 1,
    shortLabel: 'Bad',
    word: 'BAD',
    bg: '#fde4e2',
    ink: '#c92a2a',
    softBg: 'rgba(201, 42, 42, 0.1)',
    softBorder: 'rgba(201, 42, 42, 0.22)',
  },
  {
    idx: 1,
    rating: 3,
    shortLabel: 'Not bad',
    word: 'NOT BAD',
    bg: '#f9edd8',
    ink: '#b4690e',
    softBg: 'rgba(180, 105, 14, 0.11)',
    softBorder: 'rgba(180, 105, 14, 0.24)',
  },
  {
    idx: 2,
    rating: 5,
    shortLabel: 'Good',
    word: 'GOOD',
    bg: '#dff2e6',
    ink: '#1e6f4c',
    softBg: 'rgba(30, 111, 76, 0.1)',
    softBorder: 'rgba(30, 111, 76, 0.22)',
  },
];

function triggerHaptic(pattern = 12) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {}
}

function playMoodChime(moodIdx) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!window._starAudioCtx) window._starAudioCtx = new AudioContext();
    const ctx = window._starAudioCtx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const freqs = [261.63, 392.0, 523.25];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqs[moodIdx] || 392, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  } catch {}
}

export default function FeedbackModal({
  isOpen,
  onClose,
  user = null,
  guestName = '',
  guestEmail = '',
}) {
  const [mounted, setMounted] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  const [moodIdx, setMoodIdx] = useState(2); // Default joyful "GOOD"
  const [dragPct, setDragPct] = useState(null); // 0..100 while dragging
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [comments, setComments] = useState('');
  const [showInfo, setShowInfo] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const trackRef = useRef(null);
  const noteInputRef = useRef(null);
  const lastMoodRef = useRef(2);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      setIsClosing(false);
      setIsSuccess(false);
      setIsNoteOpen(false);
      setShowInfo(false);
      setComments('');
      setMoodIdx(2);
      setDragPct(null);
      lastMoodRef.current = 2;
    } else if (mounted) {
      setIsClosing(true);
      const timer = setTimeout(() => {
        setMounted(false);
        setIsClosing(false);
      }, 240);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isNoteOpen) {
      const t = setTimeout(() => noteInputRef.current?.focus(), 140);
      return () => clearTimeout(t);
    }
  }, [isNoteOpen]);

  const handleClose = (submitted = false) => {
    if (isClosing) return;
    setIsClosing(true);
    setTimeout(() => {
      onClose?.({ submitted });
      setMounted(false);
      setIsClosing(false);
    }, 240);
  };

  useEffect(() => {
    if (!isOpen || isClosing) return;
    const onKey = (e) => {
      if (e.key === 'Escape') handleClose(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isClosing]);

  const selectMood = (idx, withFeedback = true) => {
    setMoodIdx(idx);
    if (withFeedback && lastMoodRef.current !== idx) {
      lastMoodRef.current = idx;
      triggerHaptic(14);
      playMoodChime(idx);
    }
  };

  const updateFromClientX = (clientX) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setDragPct(pct);
    const nearest = pct < 33 ? 0 : pct < 67 ? 1 : 2;
    if (nearest !== moodIdx) selectMood(nearest, true);
  };

  const handlePointerDown = (e) => {
    if (isSuccess) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e) => {
    if (dragPct === null || isSuccess) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    setDragPct(null);
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (isSuccess) return;
    const mood = MOODS[moodIdx];
    triggerHaptic([28, 30, 48]);
    setIsSuccess(true);
    setIsNoteOpen(false);
    setShowInfo(false);

    try {
      const raw = localStorage.getItem('musicly_feedback_tracker_v1');
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        'musicly_feedback_tracker_v1',
        JSON.stringify({ ...prev, submitted: true, songsCount: 0, timeMs: 0 })
      );
    } catch {}

    try {
      submitFeedback({
        rating: mood.rating,
        comments: comments.trim(),
        user,
        guestName,
        guestEmail,
      }).catch((err) => console.warn('Feedback submission error:', err));
    } catch {}

    setTimeout(() => {
      handleClose(true);
    }, 1500);
  };

  if (!mounted && !isOpen) return null;

  const activeMood = MOODS[moodIdx];
  const knobPct = dragPct !== null ? dragPct : moodIdx * 50;

  // Expressive geometric mouth curve matching Bad / Not bad / Good
  const mouthPath =
    moodIdx === 0
      ? 'M 72 132 Q 115 96 158 132' // sad frown
      : moodIdx === 1
        ? 'M 86 126 Q 115 110 144 126' // slight meh frown
        : 'M 76 112 Q 115 152 154 112'; // big joyful smile

  const miniMouthPath =
    moodIdx === 0
      ? 'M 7 15 Q 12 10 17 15'
      : moodIdx === 1
        ? 'M 7 14 Q 12 11 17 14'
        : 'M 7 11 Q 12 16 17 11';

  return (
    <div
      className={`fm-backdrop ${isClosing ? 'is-closing' : ''}`}
      onClick={() => handleClose(isSuccess)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fm-title"
    >
      <div
        className={`fm-card ${isNoteOpen ? 'is-note-open' : ''}`}
        style={{
          '--fm-bg': activeMood.bg,
          '--fm-ink': activeMood.ink,
          '--fm-soft-bg': activeMood.softBg,
          '--fm-soft-border': activeMood.softBorder,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="fm-top-bar">
          <button
            type="button"
            className="fm-circle-btn"
            onClick={() => handleClose(isSuccess)}
            aria-label="Close feedback"
          >
            <X size={19} strokeWidth={2.3} />
          </button>

          <button
            type="button"
            className="fm-circle-btn"
            onClick={() => setShowInfo((v) => !v)}
            aria-label="About feedback"
          >
            <Info size={18} strokeWidth={2.2} />
          </button>

          {showInfo && (
            <div className="fm-info-toast">
              Your quick feedback helps us make Musicly smoother, calmer, and better for every listener.
            </div>
          )}
        </div>

        {/* Heading */}
        <h2 id="fm-title" className="fm-heading">
          {isSuccess ? (
            <>Thank you for<br />sharing!</>
          ) : (
            <>How was your<br />Musicly experience?</>
          )}
        </h2>

        {/* Expressive Giant Morphing Face + Bold Mood Word */}
        <div className={`fm-face-stage ${isNoteOpen ? 'note-open' : ''}`}>
          <svg
            className={`fm-face-svg ${isSuccess ? 'is-success' : ''}`}
            viewBox="0 0 230 158"
            aria-hidden="true"
          >
            {/* Left Eye */}
            <rect
              className="fm-eye-shape"
              x={moodIdx === 0 ? 52 : moodIdx === 1 ? 26 : 16}
              y={moodIdx === 0 ? 28 : moodIdx === 1 ? 58 : 4}
              width={moodIdx === 0 ? 44 : moodIdx === 1 ? 82 : 96}
              height={moodIdx === 0 ? 44 : moodIdx === 1 ? 24 : 96}
              rx={moodIdx === 1 ? 12 : 48}
            />
            {/* Right Eye */}
            <rect
              className="fm-eye-shape"
              x={moodIdx === 0 ? 134 : moodIdx === 1 ? 122 : 118}
              y={moodIdx === 0 ? 28 : moodIdx === 1 ? 58 : 4}
              width={moodIdx === 0 ? 44 : moodIdx === 1 ? 82 : 96}
              height={moodIdx === 0 ? 44 : moodIdx === 1 ? 24 : 96}
              rx={moodIdx === 1 ? 12 : 48}
            />
            {/* Morphing Mouth */}
            <path className="fm-mouth-path" d={mouthPath} />
          </svg>

          {isSuccess ? (
            <p className="fm-success-text">We really appreciate your thoughts.</p>
          ) : (
            <div className="fm-word-viewport">
              <span key={activeMood.word} className="fm-word">
                {activeMood.word}
              </span>
            </div>
          )}
        </div>

        {/* 3-Stop Interactive Slider + Bottom Actions */}
        {!isSuccess && (
          <div>
            {!isNoteOpen && (
              <div className="fm-slider-section">
                <div
                  ref={trackRef}
                  className={`fm-slider-track-wrap ${dragPct !== null ? 'is-dragging' : ''}`}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                >
                  <div className="fm-slider-line">
                    <span className="fm-slider-stop-dot" style={{ left: '0%' }} />
                    <span className="fm-slider-stop-dot" style={{ left: '50%' }} />
                    <span className="fm-slider-stop-dot" style={{ left: '100%' }} />
                  </div>

                  <div
                    className="fm-slider-knob"
                    style={{
                      left: `${knobPct}%`,
                      transform: `translate(-50%, -50%) rotate(${(knobPct / 100) * 360}deg)${dragPct !== null ? ' scale(1.08)' : ''}`,
                    }}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d={miniMouthPath}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>

                <div className="fm-slider-labels">
                  {MOODS.map((m, i) => (
                    <button
                      key={m.shortLabel}
                      type="button"
                      className={`fm-stop-label ${i === 0 ? 'left' : i === 1 ? 'center' : 'right'} ${moodIdx === i ? 'active' : ''}`}
                      onClick={() => selectMood(i, true)}
                    >
                      {m.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isNoteOpen ? (
              <form className="fm-note-card" onSubmit={handleSubmit}>
                <textarea
                  ref={noteInputRef}
                  className="fm-note-textarea"
                  placeholder="Add note..."
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  rows={3}
                />
                <div className="fm-note-card-footer">
                  <button
                    type="button"
                    className="fm-note-cancel"
                    onClick={() => setIsNoteOpen(false)}
                  >
                    Back
                  </button>
                  <button type="submit" className="fm-note-submit">
                    <span>Submit</span>
                    <ArrowRight size={16} strokeWidth={2.4} />
                  </button>
                </div>
              </form>
            ) : (
              <div className="fm-bottom-actions">
                <button
                  type="button"
                  className="fm-note-btn"
                  onClick={() => {
                    triggerHaptic(10);
                    setIsNoteOpen(true);
                  }}
                >
                  Add note
                </button>
                <button
                  type="button"
                  className="fm-submit-btn"
                  onClick={handleSubmit}
                >
                  <span>Submit</span>
                  <ArrowRight size={17} strokeWidth={2.4} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
