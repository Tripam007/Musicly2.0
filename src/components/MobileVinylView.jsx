import React, { useState, useRef } from 'react';
import {
  ChevronDown,
  MoreHorizontal,
  SkipBack,
  SkipForward,
  Play,
  Pause,
} from 'lucide-react';
import { audioEqualizer } from '../utils/audioEqualizer';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import '../styles/mobileVinyl.css';

function formatTime(sec) {
  if (!sec || isNaN(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

function RotaryKnob({ value, min, max, label, valueText, onChange }) {
  const startYRef = useRef(null);
  const startValRef = useRef(value);

  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -45 + ratio * 270;

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    startYRef.current = e.clientY;
    startValRef.current = value;
  };

  const onPointerMove = (e) => {
    if (startYRef.current === null) return;
    const deltaY = startYRef.current - e.clientY;
    const next = Math.max(min, Math.min(max, startValRef.current + (deltaY / 130) * (max - min)));
    onChange?.(next);
  };

  const onPointerUp = () => {
    startYRef.current = null;
  };

  return (
    <div className="mv-knob-card">
      <div
        className="mv-knob"
        style={{ transform: `rotate(${angle}deg)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Number(value.toFixed(2))}
      >
        <span className="mv-knob-dot" />
      </div>
      <span className="mv-knob-label">{valueText || label}</span>
    </div>
  );
}

export default function MobileVinylView({
  currentTrack,
  upcomingNextTrack,
  isPlaying,
  currentTime = 0,
  duration = 0,
  volume = 0.8,
  onVolumeChange,
  onSeek,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  repeatMode,
  onToggleRepeat,
  playbackRate = 1,
  onChangePlaybackRate,
  isFavorite,
  onToggleFavorite,
  onOpenSceneModal,
}) {
  const [showControls, setShowControls] = useState(false);
  const [vocalOnly, setVocalOnly] = useState(() => {
    try {
      return Boolean(audioEqualizer.state?.vocalIsolate);
    } catch {
      return false;
    }
  });

  const safeDuration = duration && !isNaN(duration) && duration > 0 ? duration : 0;
  const safeCurrent = currentTime && !isNaN(currentTime) && currentTime > 0
    ? Math.min(safeDuration || currentTime, currentTime)
    : 0;
  const pct = safeDuration > 0 ? Math.max(0, Math.min(100, (safeCurrent / safeDuration) * 100)) : 0;

  const title = currentTrack?.title || 'Select a song';
  const artist = currentTrack?.artist || 'Musicly';
  const genre = currentTrack?.genre || 'Lo-Fi';
  const cover = getSafeTrackCover(currentTrack?.cover || currentTrack?.coverUrl);
  const nextCover = getSafeTrackCover(upcomingNextTrack?.cover || upcomingNextTrack?.coverUrl || cover);

  const toggleVocals = () => {
    const next = !vocalOnly;
    setVocalOnly(next);
    try {
      audioEqualizer.setVocalIsolate(next);
    } catch {}
  };

  return (
    <div className="mv-root">
      {!showControls ? (
        /* ── SCREEN 1: Minimal Matte Vinyl Player ── */
        <div className="mv-player-screen">
          <div>
            <div className="mv-topbar">
              <button
                type="button"
                className="mv-icon-btn"
                onClick={onOpenSceneModal}
                aria-label="Switch scene"
              >
                <ChevronDown size={24} strokeWidth={2.2} />
              </button>
              <button
                type="button"
                className="mv-icon-btn"
                onClick={() => setShowControls(true)}
                aria-label="Open vinyl controls"
              >
                <MoreHorizontal size={24} strokeWidth={2.2} />
              </button>
            </div>

            <div className="mv-title-block">
              <h1 className="mv-track-title">{title}</h1>
              <div className="mv-track-genre">{genre}</div>
            </div>
          </div>

          <div className="mv-disc-stage">
            <div
              className={`mv-disc ${isPlaying ? 'is-playing' : ''}`}
              onClick={() => onTogglePlay?.()}
              aria-label={isPlaying ? 'Pause vinyl' : 'Play vinyl'}
            >
              <div className="mv-disc-cover">
                <img
                  src={cover}
                  alt={title}
                  onLoad={handleTrackCoverLoad}
                  onError={handleTrackCoverError}
                />
              </div>
              <span className="mv-disc-dot" aria-hidden="true" />
            </div>
          </div>

          <div>
            <div className="mv-artist-row">
              <div className="mv-artist-left">
                <div className="mv-artist-avatar">
                  <img
                    src={cover}
                    alt=""
                    onLoad={handleTrackCoverLoad}
                    onError={handleTrackCoverError}
                  />
                </div>
                <span className="mv-artist-name">{artist}</span>
              </div>

              <button
                type="button"
                className={`mv-action-pill ${isFavorite ? 'is-liked' : ''}`}
                onClick={onToggleFavorite}
              >
                {isFavorite ? 'Saved' : 'Save'}
              </button>
            </div>

            {/* Precision Analog Ruler Seekbar */}
            <div className="mv-ruler-wrap">
              <div className="mv-ruler-ticks" aria-hidden="true" />
              <div className="mv-ruler-ticks-bottom" aria-hidden="true" />
              <div className="mv-ruler-needle" style={{ left: `${pct}%` }} aria-hidden="true" />
              <input
                type="range"
                className="mv-ruler-input"
                min={0}
                max={safeDuration || 100}
                step={0.1}
                value={safeCurrent}
                onChange={(e) => onSeek?.(parseFloat(e.target.value))}
                aria-label="Seek vinyl track"
              />
            </div>

            <div className="mv-time-row">
              <span>{formatTime(safeCurrent)}</span>
              <span>{formatTime(safeDuration)}</span>
            </div>

            {/* 3 Tactile Square-Rounded Transport Keys */}
            <div className="mv-transport-row">
              <button
                type="button"
                className="mv-transport-key"
                onClick={onPrevTrack}
                aria-label="Previous"
              >
                <SkipBack size={24} fill="currentColor" strokeWidth={2} />
              </button>
              <button
                type="button"
                className="mv-transport-key"
                onClick={() => onTogglePlay?.()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause size={26} fill="currentColor" strokeWidth={2.2} />
                ) : (
                  <Play size={26} fill="currentColor" strokeWidth={2.2} style={{ marginLeft: 3 }} />
                )}
              </button>
              <button
                type="button"
                className="mv-transport-key"
                onClick={onNextTrack}
                aria-label="Next"
              >
                <SkipForward size={24} fill="currentColor" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ── SCREEN 2: Bone-Cream Hardware Vinyl Controls ── */
        <div className="mv-controls-screen">
          <div className="mv-ctrl-topbar">
            <button
              type="button"
              className="mv-icon-btn"
              onClick={() => setShowControls(false)}
              aria-label="Back to vinyl player"
            >
              <ChevronDown size={24} strokeWidth={2.2} />
            </button>
            <h2 className="mv-ctrl-heading">vinyl controls</h2>
            <span />
          </div>

          <div className="mv-pod-stage">
            <div className="mv-dual-pod">
              <span className="mv-pod-label">Session 1</span>
              <div className={`mv-mini-disc ${isPlaying ? 'is-playing' : ''}`}>
                <img src={cover} alt="" onLoad={handleTrackCoverLoad} onError={handleTrackCoverError} />
                <span className="mv-mini-dot" />
              </div>
              <div className={`mv-mini-disc secondary ${isPlaying ? 'is-playing' : ''}`}>
                <img src={nextCover} alt="" onLoad={handleTrackCoverLoad} onError={handleTrackCoverError} />
                <span className="mv-mini-dot" />
              </div>
            </div>
          </div>

          <div className="mv-hw-tray">
            <div className="mv-hw-row-top">
              <div className="mv-hw-card">
                <button
                  type="button"
                  className={`mv-hw-switch ${vocalOnly ? 'is-on' : ''}`}
                  onClick={toggleVocals}
                >
                  <span>{vocalOnly ? 'On' : 'Off vocal'}</span>
                </button>
                <span className="mv-hw-caption">Vocal</span>
              </div>

              <div className="mv-hw-card wide">
                <div className="mv-hw-text-block">
                  <span className="mv-hw-muted">Deck mode</span>
                  <span className="mv-hw-prompt">
                    Drag knobs up or down to tune speed & volume
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button
                    type="button"
                    className={`mv-hw-switch ${repeatMode === 'one' ? 'is-on' : ''}`}
                    onClick={onToggleRepeat}
                  >
                    <span>{repeatMode === 'one' ? 'Loop' : 'Auto'}</span>
                  </button>
                  <span className="mv-hw-caption">Playback</span>
                </div>
              </div>
            </div>

            <div className="mv-hw-row-bottom">
              <RotaryKnob
                value={playbackRate}
                min={0.5}
                max={2.0}
                label="Speed"
                valueText={`${playbackRate.toFixed(2)}×`}
                onChange={(v) => onChangePlaybackRate?.(Number(v.toFixed(2)))}
              />
              <RotaryKnob
                value={volume}
                min={0}
                max={1}
                label="Volume"
                valueText={`${Math.round(volume * 100)}%`}
                onChange={(v) => onVolumeChange?.(v)}
              />
              <button
                type="button"
                className="mv-ok-btn"
                onClick={() => setShowControls(false)}
              >
                Ok
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
