import React, { useState, useRef, useEffect, useMemo } from 'react';
import { SkipBack, SkipForward, ChevronDown } from 'lucide-react';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import '../styles/mobileAfterHours.css';

const MAX_CRATE_ITEMS = 22;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export default function MobileAfterHoursView({
  tracks = [],
  currentTrack,
  isPlaying,
  onSelectTrack,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  onOpenSceneModal,
}) {
  // 'crate' = 3D record stack selector | 'turntable' = glossy platter + interactive tonearm
  const [stage, setStage] = useState('crate');
  const [tonearmEngaged, setTonearmEngaged] = useState(Boolean(isPlaying));

  const crateTracks = useMemo(() => {
    if (!tracks || tracks.length === 0) return [];
    const list = [];
    if (currentTrack) list.push(currentTrack);
    for (let i = 0; i < tracks.length && list.length < MAX_CRATE_ITEMS; i += 1) {
      const t = tracks[i];
      if (!t || t.id === currentTrack?.id) continue;
      list.push(t);
    }
    return list;
  }, [tracks, currentTrack?.id]);

  // Keep tonearm synchronized with external play/pause state
  useEffect(() => {
    setTonearmEngaged(Boolean(isPlaying));
  }, [isPlaying]);

  // ── ZERO-RERENDER 60/120fps 3D Vinyl Crate Engine ──
  const crateStageRef = useRef(null);
  const cardRefs = useRef([]);
  const scrollTargetRef = useRef(2);
  const scrollCurrentRef = useRef(2);
  const velocityRef = useRef(0);
  const touchYRef = useRef(null);
  const touchTimeRef = useRef(0);
  const movedDistRef = useRef(0);
  const isDraggingRef = useRef(false);
  const activeIdxRef = useRef(2);

  useEffect(() => {
    if (stage !== 'crate' || crateTracks.length === 0) return;

    const initialIdx = Math.min(2, Math.max(0, crateTracks.length - 1));
    scrollTargetRef.current = initialIdx;
    scrollCurrentRef.current = initialIdx;

    let rafId;
    const maxIdx = Math.max(0, crateTracks.length - 1);

    const paint = (pos) => {
      const count = crateTracks.length;
      for (let i = 0; i < count; i += 1) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const delta = i - pos; // 0 = centered, negative = above, positive = below
        const abs = Math.abs(delta);

        if (abs > 4.6) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        // Exact MD Vinyl vertical perspective fan
        const y = delta * 54 + Math.sign(delta) * Math.pow(abs, 1.32) * 14;
        const z = -abs * 52;
        const rotateX = clamp(-delta * 26, -72, 72);
        const scale = clamp(1 - abs * 0.042, 0.72, 1.0);
        const opacity = abs <= 3.1 ? 1 : Math.max(0, 1 - (abs - 3.1) / 1.4);

        el.style.transform = `translate3d(-50%, calc(-50% + ${y.toFixed(1)}px), ${z.toFixed(1)}px) rotateX(${rotateX.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(Math.round(100 - abs * 10));
        el.style.pointerEvents = abs < 3.6 ? 'auto' : 'none';
      }
      activeIdxRef.current = clamp(Math.round(pos), 0, maxIdx);
    };

    paint(scrollCurrentRef.current);

    const tick = () => {
      if (!isDraggingRef.current) {
        if (Math.abs(velocityRef.current) > 0.0008) {
          scrollTargetRef.current = clamp(scrollTargetRef.current + velocityRef.current, -0.35, maxIdx + 0.35);
          velocityRef.current *= 0.91;
        } else {
          // Gentle magnetic snap to closest sleeve
          const snapped = clamp(Math.round(scrollTargetRef.current), 0, maxIdx);
          scrollTargetRef.current += (snapped - scrollTargetRef.current) * 0.14;
        }
      }

      const diff = scrollTargetRef.current - scrollCurrentRef.current;
      if (Math.abs(diff) > 0.0005) {
        scrollCurrentRef.current += diff * 0.16;
        paint(scrollCurrentRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, crateTracks]);

  // Touch & wheel input for 3D crate
  useEffect(() => {
    if (stage !== 'crate') return;
    const el = crateStageRef.current;
    if (!el) return;
    const maxIdx = Math.max(0, crateTracks.length - 1);

    const onTouchStart = (e) => {
      const y = e.touches?.[0]?.clientY;
      if (typeof y !== 'number') return;
      isDraggingRef.current = true;
      velocityRef.current = 0;
      touchYRef.current = y;
      touchTimeRef.current = performance.now();
      movedDistRef.current = 0;
    };

    const onTouchMove = (e) => {
      if (!isDraggingRef.current || touchYRef.current === null) return;
      const y = e.touches?.[0]?.clientY;
      if (typeof y !== 'number') return;
      if (e.cancelable) e.preventDefault();
      const dy = touchYRef.current - y;
      const now = performance.now();
      const dt = Math.max(8, now - touchTimeRef.current);
      touchYRef.current = y;
      touchTimeRef.current = now;
      movedDistRef.current += Math.abs(dy);

      const deltaIdx = dy / 76;
      scrollTargetRef.current = clamp(scrollTargetRef.current + deltaIdx, -0.45, maxIdx + 0.45);
      velocityRef.current = clamp((deltaIdx / dt) * 16, -0.42, 0.42);
    };

    const onTouchEnd = () => {
      isDraggingRef.current = false;
      touchYRef.current = null;
    };

    const onWheel = (e) => {
      e.preventDefault();
      velocityRef.current = 0;
      scrollTargetRef.current = clamp(scrollTargetRef.current + e.deltaY / 150, 0, maxIdx);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [stage, crateTracks.length]);

  const handleRecordPick = (track, idx) => {
    if (movedDistRef.current > 10) return;
    if (Math.abs(idx - scrollCurrentRef.current) > 0.65) {
      // Smoothly bring clicked record to center first
      velocityRef.current = 0;
      scrollTargetRef.current = idx;
      return;
    }
    if (track?.id !== currentTrack?.id) {
      onSelectTrack?.(track, false);
    }
    setStage('turntable');
  };

  // ── Interactive Tonearm Drag/Tap (GPU rotate, 60fps) ──
  const tonearmRef = useRef(null);
  const armDragStartXRef = useRef(null);
  const armAngleRef = useRef(tonearmEngaged ? 26 : 0);

  useEffect(() => {
    const nextAngle = tonearmEngaged ? 26 : 0;
    armAngleRef.current = nextAngle;
    if (tonearmRef.current) {
      tonearmRef.current.style.transition = 'transform 0.58s cubic-bezier(0.22, 1, 0.36, 1)';
      tonearmRef.current.style.transform = `rotate(${nextAngle}deg)`;
    }
  }, [tonearmEngaged]);

  const handleArmPointerDown = (e) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    armDragStartXRef.current = e.clientX;
    if (tonearmRef.current) {
      tonearmRef.current.style.transition = 'none';
    }
  };

  const handleArmPointerMove = (e) => {
    if (armDragStartXRef.current === null || !tonearmRef.current) return;
    const dx = armDragStartXRef.current - e.clientX; // dragging left swings arm onto vinyl
    const base = tonearmEngaged ? 26 : 0;
    const next = clamp(base + dx * 0.28, 0, 32);
    armAngleRef.current = next;
    tonearmRef.current.style.transform = `rotate(${next.toFixed(1)}deg)`;
  };

  const handleArmPointerUp = (e) => {
    if (armDragStartXRef.current === null) return;
    const moved = Math.abs(armDragStartXRef.current - e.clientX);
    armDragStartXRef.current = null;

    const shouldEngage = moved < 8 ? !tonearmEngaged : armAngleRef.current >= 13;
    setTonearmEngaged(shouldEngage);

    if (tonearmRef.current) {
      tonearmRef.current.style.transition = 'transform 0.58s cubic-bezier(0.22, 1, 0.36, 1)';
      tonearmRef.current.style.transform = `rotate(${shouldEngage ? 26 : 0}deg)`;
    }

    if (shouldEngage !== Boolean(isPlaying)) {
      if (shouldEngage && currentTrack && !isPlaying) {
        onTogglePlay?.();
      } else if (!shouldEngage && isPlaying) {
        onTogglePlay?.();
      }
    }
  };

  const title = currentTrack?.title || 'Select a record';
  const artist = currentTrack?.artist || 'Musicly';
  const cover = getSafeTrackCover(currentTrack?.cover || currentTrack?.coverUrl);

  return (
    <div className="mah-root">
      {/* Minimal top chrome */}
      <div className="mah-topbar">
        <button
          type="button"
          className="mah-top-btn"
          onClick={onOpenSceneModal}
          aria-label="Switch scene"
        >
          <ChevronDown size={22} strokeWidth={2} />
        </button>

        <button
          type="button"
          className="mah-skip-btn"
          onClick={() => (stage === 'crate' ? setStage('turntable') : setStage('crate'))}
        >
          {stage === 'crate' ? 'Player' : 'Records'}
        </button>
      </div>

      {stage === 'crate' ? (
        /* ── STAGE 1: 3D Perspective Vinyl Record Crate ── */
        <div className="mah-crate-view">
          <div ref={crateStageRef} className="mah-crate-stage">
            {/* Subtle radial focus reticle ticks */}
            <div className="mah-focus-reticle" aria-hidden="true">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} style={{ transform: `rotate(${i * 45}deg) translateY(-34px)` }} />
              ))}
            </div>

            <div className="mah-crate-perspective">
              {crateTracks.map((track, idx) => (
                <div
                  key={track.id || idx}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  className="mah-sleeve"
                  onClick={() => handleRecordPick(track, idx)}
                >
                  <div className="mah-sleeve-face">
                    <img
                      src={getSafeTrackCover(track.cover || track.coverUrl)}
                      alt={track.title}
                      loading="lazy"
                      decoding="async"
                      onLoad={handleTrackCoverLoad}
                      onError={handleTrackCoverError}
                    />
                  </div>
                  <div className="mah-sleeve-spine">
                    <span className="mah-spine-title">{track.title}</span>
                    <span className="mah-spine-artist">{track.artist}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mah-crate-footer">
            <p className="mah-hero-copy">
              Your music, reimagined as records. Pick an album to start.
            </p>
          </div>
        </div>
      ) : (
        /* ── STAGE 2: Glossy Vinyl Turntable & Interactive Tonearm ── */
        <div className="mah-turntable-view">
          <div className="mah-deck-stage">
            {/* Giant offset glossy vinyl disc */}
            <div
              className={`mah-platter ${isPlaying ? 'is-spinning' : ''}`}
              onClick={() => onTogglePlay?.()}
              aria-label={isPlaying ? 'Pause record' : 'Play record'}
            >
              <div className="mah-platter-sheen" aria-hidden="true" />
              <div className="mah-platter-label">
                <img
                  src={cover}
                  alt={title}
                  onLoad={handleTrackCoverLoad}
                  onError={handleTrackCoverError}
                />
                <span className="mah-spindle" aria-hidden="true" />
              </div>
            </div>

            {/* Machined brushed-aluminum tonearm with interactive stylus ring */}
            <div className="mah-arm-mount">
              <div className="mah-arm-base" aria-hidden="true" />
              <div
                ref={tonearmRef}
                className="mah-arm-assembly"
                style={{ transform: `rotate(${tonearmEngaged ? 26 : 0}deg)` }}
                onPointerDown={handleArmPointerDown}
                onPointerMove={handleArmPointerMove}
                onPointerUp={handleArmPointerUp}
                onPointerCancel={handleArmPointerUp}
                role="button"
                aria-label={tonearmEngaged ? 'Lift stylus to pause' : 'Place stylus on vinyl to play'}
              >
                <div className="mah-arm-pivot" />
                <div className="mah-arm-rod" />
                <div className="mah-arm-headshell">
                  <span className={`mah-stylus-ring ${!tonearmEngaged ? 'is-pulse' : ''}`} />
                </div>
              </div>
            </div>
          </div>

          <div className="mah-turntable-footer">
            {!tonearmEngaged ? (
              <p className="mah-hero-copy">
                Gently place the stylus on the vinyl to start the music.
              </p>
            ) : (
              <>
                <div className="mah-now-meta">
                  <span className="mah-now-title">{title}</span>
                  <span className="mah-now-artist">{artist}</span>
                </div>
                <p className="mah-hero-copy is-playing-copy">
                  A fresh way to browse, play, and enjoy your music — all in After Hours.
                </p>
              </>
            )}

            <div className="mah-action-row">
              <button
                type="button"
                className="mah-mini-skip"
                onClick={onPrevTrack}
                aria-label="Previous record"
              >
                <SkipBack size={18} fill="currentColor" />
              </button>
              <button
                type="button"
                className="mah-continue-btn"
                onClick={() => setStage('crate')}
              >
                Continue
              </button>
              <button
                type="button"
                className="mah-mini-skip"
                onClick={onNextTrack}
                aria-label="Next record"
              >
                <SkipForward size={18} fill="currentColor" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
