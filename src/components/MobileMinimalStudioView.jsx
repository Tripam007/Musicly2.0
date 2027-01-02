import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  ChevronLeft,
  Menu,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  X,
  Search,
  Sparkles,
  Sliders,
  CloudRain,
  Upload,
  MessageSquare,
  User,
} from 'lucide-react';
import { filterAndRankItems } from '../utils/fuzzySearch';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import '../styles/mobileMinimalStudio.css';

function formatTime(sec) {
  if (!sec || isNaN(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Arc geometry matching the exact Swiss blueprint semicircle in the reference
const SVG_SIZE = 320;
const CX = 140;
const CY = 160;
const ARC_R = 118;
const ARC_START_DEG = -80; // Top (+) -> volume 1.0
const ARC_END_DEG = 80;    // Bottom (-) -> volume 0.0

function polarToXY(cx, cy, r, deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startDeg, endDeg) {
  const start = polarToXY(cx, cy, r, startDeg);
  const end = polarToXY(cx, cy, r, endDeg);
  const large = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export default function MobileMinimalStudioView({
  tracks = [],
  currentTrack,
  isPlaying,
  currentTime = 0,
  duration = 0,
  volume = 0.8,
  onVolumeChange,
  onSeek,
  onSelectTrack,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  onOpenSceneModal,
  onOpenAudioSettings,
  onOpenAmbient,
  onOpenUploadModal,
  onOpenFeedbackModal,
  onOpenAuthModal,
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef(null);
  const svgRef = useRef(null);
  const draggingArcRef = useRef(false);

  useEffect(() => {
    if (isSearchOpen) {
      const t = setTimeout(() => searchInputRef.current?.focus(), 260);
      return () => clearTimeout(t);
    }
  }, [isSearchOpen]);

  const safeVolume = clamp(typeof volume === 'number' && !isNaN(volume) ? volume : 0.8, 0, 1);
  const safeDuration = duration && !isNaN(duration) && duration > 0 ? duration : 0;
  const safeCurrent = currentTime && !isNaN(currentTime) && currentTime > 0
    ? Math.min(safeDuration || currentTime, currentTime)
    : 0;
  const progressPct = safeDuration > 0 ? clamp((safeCurrent / safeDuration) * 100, 0, 100) : 0;

  // Map volume 1 -> top (-80deg), volume 0 -> bottom (+80deg)
  const knobDeg = ARC_END_DEG - safeVolume * (ARC_END_DEG - ARC_START_DEG);
  const knobPt = polarToXY(CX, CY, ARC_R, knobDeg);
  const outerArcPath = describeArc(CX, CY, ARC_R + 2.2, ARC_START_DEG, ARC_END_DEG);
  const innerArcPath = describeArc(CX, CY, ARC_R - 2.2, ARC_START_DEG, ARC_END_DEG);

  const updateVolumeFromPointer = (clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * SVG_SIZE;
    const y = ((clientY - rect.top) / rect.height) * SVG_SIZE;
    const deg = (Math.atan2(y - CY, x - CX) * 180) / Math.PI;
    const clampedDeg = clamp(deg, ARC_START_DEG, ARC_END_DEG);
    const nextVol = (ARC_END_DEG - clampedDeg) / (ARC_END_DEG - ARC_START_DEG);
    onVolumeChange?.(Number(clamp(nextVol, 0, 1).toFixed(3)));
  };

  const handleArcPointerDown = (e) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * SVG_SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * SVG_SIZE;
    const dist = Math.hypot(x - CX, y - CY);
    // Only capture pointer if near the semicircular arc track on the right
    if (x > CX - 8 && dist >= ARC_R - 28 && dist <= ARC_R + 30) {
      draggingArcRef.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      updateVolumeFromPointer(e.clientX, e.clientY);
    }
  };

  const handleArcPointerMove = (e) => {
    if (!draggingArcRef.current) return;
    updateVolumeFromPointer(e.clientX, e.clientY);
  };

  const handleArcPointerUp = () => {
    draggingArcRef.current = false;
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (!tracks || tracks.length === 0) return [];
    if (!q) return tracks.slice(0, 6);
    return filterAndRankItems(tracks, q, (t) => [
      { value: t.title, weight: 3.0 },
      { value: t.artist, weight: 2.2 },
      { value: t.genre, weight: 1.4 },
      { value: t.language, weight: 1.0 },
    ]).slice(0, 8);
  }, [tracks, searchQuery]);

  const title = currentTrack?.title || 'Select a song';
  const artist = currentTrack?.artist || 'Musicly';
  const cover = getSafeTrackCover(currentTrack?.cover || currentTrack?.coverUrl);

  const runMenuAction = (fn) => {
    setIsMenuOpen(false);
    fn?.();
  };

  return (
    <div className={`mms-root ${isSearchOpen ? 'is-search-open' : ''}`}>
      {/* Matte top bar */}
      <div className="mms-topbar">
        <button
          type="button"
          className={`mms-back-btn ${isSearchOpen ? 'is-hidden' : ''}`}
          onClick={onOpenSceneModal}
          aria-label="Back to scenes"
        >
          <ChevronLeft size={24} strokeWidth={2.4} />
          <span>Back</span>
        </button>

        <div className={`mms-top-right ${isSearchOpen ? 'is-hidden' : ''}`}>
          <span className="mms-search-slot-spacer" aria-hidden="true" />
          <button
            type="button"
            className="mms-menu-btn"
            onClick={() => setIsMenuOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={24} strokeWidth={2.5} />
          </button>
        </div>

        {/* True Icon-to-Search-Bar Morph anchored beside hamburger */}
        <div
          className={`mms-search-expand ${isSearchOpen ? 'is-open' : ''}`}
          onClick={() => {
            if (!isSearchOpen) setIsSearchOpen(true);
          }}
          role={!isSearchOpen ? 'button' : undefined}
          tabIndex={!isSearchOpen ? 0 : undefined}
          aria-label={!isSearchOpen ? 'Search songs' : undefined}
          onKeyDown={(e) => {
            if (!isSearchOpen && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              setIsSearchOpen(true);
            }
          }}
        >
          <span className="mms-search-lead-btn" aria-hidden="true">
            <Search size={19} strokeWidth={2.3} className="mms-search-lead-icon" />
          </span>
          <input
            ref={searchInputRef}
            type="text"
            className="mms-search-expand-input"
            placeholder="Search songs, artists…"
            value={searchQuery}
            tabIndex={isSearchOpen ? 0 : -1}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsSearchOpen(false);
                setSearchQuery('');
              } else if (e.key === 'Enter' && searchResults[0]) {
                onSelectTrack?.(searchResults[0], true);
                setIsSearchOpen(false);
                setSearchQuery('');
              }
            }}
          />
          <button
            type="button"
            className="mms-search-close-btn"
            tabIndex={isSearchOpen ? 0 : -1}
            onClick={(e) => {
              e.stopPropagation();
              if (searchQuery) {
                setSearchQuery('');
                searchInputRef.current?.focus();
              } else {
                setIsSearchOpen(false);
              }
            }}
            aria-label={searchQuery ? 'Clear search' : 'Close search'}
          >
            <X size={14} strokeWidth={2.5} />
          </button>
        </div>

        <div className={`mms-search-dropdown ${isSearchOpen ? 'is-open' : ''}`} aria-hidden={!isSearchOpen}>
          {searchResults.length === 0 ? (
            <div className="mms-search-empty">No matching songs</div>
          ) : (
            searchResults.map((track) => (
              <button
                key={track.id}
                type="button"
                className={`mms-search-row ${track.id === currentTrack?.id ? 'is-active' : ''}`}
                tabIndex={isSearchOpen ? 0 : -1}
                onClick={() => {
                  onSelectTrack?.(track, true);
                  setIsSearchOpen(false);
                  setSearchQuery('');
                }}
              >
                <img
                  src={getSafeTrackCover(track.cover || track.coverUrl)}
                  alt=""
                  onLoad={handleTrackCoverLoad}
                  onError={handleTrackCoverError}
                />
                <span className="mms-search-meta">
                  <span className="mms-search-t">{track.title}</span>
                  <span className="mms-search-a">{track.artist}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Swiss editorial header */}
      <div className="mms-header">
        <div className="mms-artist">{artist}</div>
        <h1 className="mms-title">{title}</h1>
      </div>

      {/* Hero concentric dial + interactive volume arc */}
      <div className="mms-dial-stage">
        <div className="mms-dial-wrap">
          <svg
            ref={svgRef}
            className="mms-dial-svg"
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            onPointerDown={handleArcPointerDown}
            onPointerMove={handleArcPointerMove}
            onPointerUp={handleArcPointerUp}
            onPointerCancel={handleArcPointerUp}
            aria-label="Volume arc control"
          >
            <defs>
              <filter id="mmsKnobShadow" x="-60%" y="-60%" width="240%" height="240%">
                <feDropShadow dx="4" dy="7" stdDeviation="4.5" floodColor="#000000" floodOpacity="0.32" />
              </filter>
              <filter id="mmsDiscShadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000000" floodOpacity="0.18" />
              </filter>
            </defs>

            {/* + and - labels aligned to arc ends */}
            <text x={CX + 5} y={CY - ARC_R + 4} className="mms-arc-sign">+</text>
            <text x={CX + 6} y={CY + ARC_R + 6} className="mms-arc-sign">−</text>

            {/* Double-hairline semicircular volume arc */}
            <path d={outerArcPath} className="mms-arc-line" />
            <path d={innerArcPath} className="mms-arc-line" />
            <line
              x1={polarToXY(CX, CY, ARC_R - 2.2, ARC_START_DEG).x}
              y1={polarToXY(CX, CY, ARC_R - 2.2, ARC_START_DEG).y}
              x2={polarToXY(CX, CY, ARC_R + 2.2, ARC_START_DEG).x}
              y2={polarToXY(CX, CY, ARC_R + 2.2, ARC_START_DEG).y}
              className="mms-arc-line"
            />
            <line
              x1={polarToXY(CX, CY, ARC_R - 2.2, ARC_END_DEG).x}
              y1={polarToXY(CX, CY, ARC_R - 2.2, ARC_END_DEG).y}
              x2={polarToXY(CX, CY, ARC_R + 2.2, ARC_END_DEG).x}
              y2={polarToXY(CX, CY, ARC_R + 2.2, ARC_END_DEG).y}
              className="mms-arc-line"
            />

            {/* Outer hairline circle framing the flat gray disc */}
            <circle cx={CX} cy={CY} r={93} className="mms-outer-ring" />
            {/* Flat cool-gray matte circle */}
            <circle cx={CX} cy={CY} r={86} fill="#b7b8bb" filter="url(#mmsDiscShadow)" />

            {/* Tactile matte-black circular volume knob */}
            <circle
              cx={knobPt.x}
              cy={knobPt.y}
              r={9.5}
              fill="#232325"
              filter="url(#mmsKnobShadow)"
              className="mms-arc-knob"
            />
          </svg>

          {/* Centered spinning glossy black label disc with square cover */}
          <button
            type="button"
            className={`mms-inner-disc ${isPlaying ? 'is-spinning' : ''}`}
            style={{
              left: `${(CX / SVG_SIZE) * 100}%`,
              top: `${(CY / SVG_SIZE) * 100}%`,
            }}
            onClick={() => onTogglePlay?.()}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            <img
              src={cover}
              alt={title}
              className="mms-inner-cover"
              onLoad={handleTrackCoverLoad}
              onError={handleTrackCoverError}
            />
          </button>
        </div>
      </div>

      {/* Bottom double-hairline seekbar & transport */}
      <div className="mms-bottom">
        <div className="mms-time-row">
          <span>{formatTime(safeCurrent)}</span>
          <span>{formatTime(safeDuration)}</span>
        </div>

        <div className="mms-seek-wrap">
          <div className="mms-seek-track" aria-hidden="true" />
          <div
            className="mms-seek-knob"
            style={{ left: `${progressPct}%` }}
            aria-hidden="true"
          />
          <input
            type="range"
            className="mms-seek-input"
            min={0}
            max={safeDuration || 100}
            step={0.1}
            value={safeCurrent}
            onChange={(e) => onSeek?.(parseFloat(e.target.value))}
            aria-label="Seek track"
          />
        </div>

        <div className="mms-transport">
          <button
            type="button"
            className="mms-ctrl-outline"
            onClick={onPrevTrack}
            aria-label="Previous"
          >
            <SkipBack size={20} fill="currentColor" strokeWidth={2} />
          </button>

          <button
            type="button"
            className="mms-ctrl-solid"
            onClick={() => onTogglePlay?.()}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause size={24} fill="currentColor" strokeWidth={2} />
            ) : (
              <Play size={24} fill="currentColor" strokeWidth={2} style={{ marginLeft: 3 }} />
            )}
          </button>

          <button
            type="button"
            className="mms-ctrl-outline"
            onClick={onNextTrack}
            aria-label="Next"
          >
            <SkipForward size={20} fill="currentColor" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Minimal matte scrim + slide-in menu */}
      <div
        className={`mms-backdrop ${isMenuOpen || isSearchOpen ? 'is-open' : ''}`}
        onClick={() => {
          setIsMenuOpen(false);
          setIsSearchOpen(false);
          setSearchQuery('');
        }}
        aria-hidden="true"
      />

      <div className={`mms-menu-sheet ${isMenuOpen ? 'is-open' : ''}`} aria-hidden={!isMenuOpen}>
        <div className="mms-sheet-head">
          <span className="mms-sheet-title">Menu</span>
          <button
            type="button"
            className="mms-sheet-close"
            onClick={() => setIsMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={16} strokeWidth={2.4} />
          </button>
        </div>

        <div className="mms-menu-grid">
          <button type="button" className="mms-menu-tile" onClick={() => runMenuAction(onOpenSceneModal)}>
            <Sparkles size={18} strokeWidth={2.1} />
            <span>Scenes</span>
          </button>
          <button type="button" className="mms-menu-tile" onClick={() => runMenuAction(onOpenAudioSettings)}>
            <Sliders size={18} strokeWidth={2.1} />
            <span>Sound &amp; EQ</span>
          </button>
          <button type="button" className="mms-menu-tile" onClick={() => runMenuAction(onOpenAmbient)}>
            <CloudRain size={18} strokeWidth={2.1} />
            <span>Ambient</span>
          </button>
          <button type="button" className="mms-menu-tile" onClick={() => runMenuAction(onOpenUploadModal)}>
            <Upload size={18} strokeWidth={2.1} />
            <span>Add Music</span>
          </button>
          <button type="button" className="mms-menu-tile" onClick={() => runMenuAction(onOpenFeedbackModal)}>
            <MessageSquare size={18} strokeWidth={2.1} />
            <span>Feedback</span>
          </button>
          <button type="button" className="mms-menu-tile" onClick={() => runMenuAction(onOpenAuthModal)}>
            <User size={18} strokeWidth={2.1} />
            <span>Account</span>
          </button>
        </div>
      </div>
    </div>
  );
}
