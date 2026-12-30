import React, { useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  User,
  Sparkles,
  Headphones,
  Heart,
  Star,
  AudioLines,
  Music,
  Shuffle,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Repeat,
  Repeat1,
  MoreHorizontal,
  Home,
  Library,
  ListMusic,
  Image as ImageIcon,
  CloudRain,
  Upload,
  Coffee,
  MessageSquare,
} from 'lucide-react';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import '../styles/mobileMinimal.css';

const MOOD_PILLS = [
  { id: 'All', label: 'All', Icon: Sparkles, activeColor: '#d99b26' },
  { id: 'Chill', label: 'Chill', Icon: Headphones },
  { id: 'Mood', label: 'Mood', Icon: Heart },
  { id: 'Focus', label: 'Focus', Icon: Star },
  { id: 'Party', label: 'Party', Icon: AudioLines },
];

function formatTime(sec) {
  if (!sec || isNaN(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function MobileMinimalUI({
  currentTrack,
  isPlaying,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  isShuffle,
  onToggleShuffle,
  repeatMode,
  onToggleRepeat,
  isFavorite,
  onToggleFavorite,
  currentTime,
  duration,
  onSeek,
  selectedGenre,
  onSelectGenre,
  user,
  isDrawerOpen,
  onOpenHome,
  onOpenSearch,
  onOpenLibrary,
  onOpenAudioSettings,
  onOpenSceneModal,
  onOpenAmbient,
  onOpenAuthModal,
  onOpenUploadModal,
  onOpenCoffeeModal,
  onOpenFeedbackModal,
}) {
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const safeDuration = duration && !isNaN(duration) && duration > 0 ? duration : 0;
  const safeCurrent = currentTime && !isNaN(currentTime) && currentTime > 0
    ? Math.min(safeDuration || currentTime, currentTime)
    : 0;
  const pct = safeDuration > 0 ? Math.min(100, (safeCurrent / safeDuration) * 100) : 0;

  const title = currentTrack?.title || 'Select a song';
  const artist = currentTrack?.artist || 'Musicly';
  const coverUrl = getSafeTrackCover(currentTrack?.cover || currentTrack?.coverUrl);

  const activeGenre = selectedGenre || 'All';

  const handleMoreAction = (fn) => {
    setIsMoreOpen(false);
    fn?.();
  };

  return (
    <div className="mobile-minimal-root">
      {/* Top Bar + Mood Pills */}
      <div className="mm-top-group">
        <div className="mm-header-row">
          <button
            type="button"
            className="mm-brand-pill"
            onClick={onOpenSceneModal}
            aria-label="Musicly scenes"
          >
            <span>Musicly</span>
            <Music size={17} strokeWidth={2.2} />
          </button>

          <div className="mm-header-actions">
            <button
              type="button"
              className="mm-icon-circle"
              onClick={onOpenSearch}
              aria-label="Search songs"
            >
              <Search size={19} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className="mm-icon-circle"
              onClick={onOpenAudioSettings}
              aria-label="Audio settings"
            >
              <SlidersHorizontal size={19} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className="mm-icon-circle"
              onClick={onOpenAuthModal}
              aria-label="Profile"
            >
              {user?.photoURL ? (
                <img src={user.photoURL} alt="" className="mm-avatar-img" />
              ) : (
                <User size={19} strokeWidth={2.1} />
              )}
            </button>
          </div>
        </div>

        <div className="mm-mood-row" role="tablist" aria-label="Mood filters">
          {MOOD_PILLS.map(({ id, label, Icon, activeColor }) => {
            const isActive = activeGenre.toLowerCase() === id.toLowerCase();
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`mm-mood-pill ${isActive ? 'active' : ''}`}
                onClick={() => onSelectGenre?.(id)}
              >
                <Icon
                  size={14}
                  strokeWidth={2.2}
                  color={isActive && activeColor ? activeColor : undefined}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Floating Player Card + Nav Pill */}
      <div className="mm-bottom-group">
        <div className="mm-player-card">
          <div className="mm-track-row">
            <div className="mm-cover-wrap" onClick={onOpenLibrary}>
              <img
                key={currentTrack?.id || currentTrack?.cover || 'mm-default-cover'}
                src={coverUrl}
                alt={title}
                className="mm-cover-img"
                onLoad={handleTrackCoverLoad}
                onError={handleTrackCoverError}
              />
            </div>

            <div className="mm-track-meta">
              <div className="mm-track-title">{title}</div>
              <div className="mm-track-artist">{artist}</div>
            </div>

            <div className="mm-track-actions">
              <button
                type="button"
                className={`mm-mini-btn ${isFavorite ? 'liked' : ''}`}
                onClick={onToggleFavorite}
                aria-label={isFavorite ? 'Unlike' : 'Like'}
              >
                <Heart
                  size={20}
                  strokeWidth={2}
                  fill={isFavorite ? 'currentColor' : 'none'}
                />
              </button>
              <button
                type="button"
                className="mm-mini-btn more"
                onClick={() => setIsMoreOpen(true)}
                aria-label="More options"
              >
                <MoreHorizontal size={18} strokeWidth={2.2} />
              </button>
            </div>
          </div>

          <div className="mm-progress-wrap">
            <input
              type="range"
              className="mm-seek-input"
              min={0}
              max={safeDuration || 100}
              step={0.1}
              value={safeCurrent}
              onChange={(e) => onSeek?.(parseFloat(e.target.value))}
              aria-label="Seek progress"
              style={{
                background: `linear-gradient(to right, #ffffff ${pct}%, rgba(255,255,255,0.28) ${pct}%)`,
              }}
            />
            <div className="mm-time-row">
              <span>{formatTime(safeCurrent)}</span>
              <span>{formatTime(safeDuration)}</span>
            </div>
          </div>

          <div className="mm-controls-row">
            <button
              type="button"
              className={`mm-ctrl-btn ${isShuffle ? 'active' : 'dim'}`}
              onClick={onToggleShuffle}
              aria-label="Shuffle"
            >
              <Shuffle size={19} strokeWidth={2} />
            </button>

            <button
              type="button"
              className="mm-ctrl-btn"
              onClick={onPrevTrack}
              aria-label="Previous track"
            >
              <SkipBack size={22} strokeWidth={2} fill="currentColor" />
            </button>

            <button
              type="button"
              className="mm-play-btn"
              onClick={() => onTogglePlay?.()}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={26} strokeWidth={2.2} fill="currentColor" />
              ) : (
                <Play size={26} strokeWidth={2.2} fill="currentColor" style={{ marginLeft: 3 }} />
              )}
            </button>

            <button
              type="button"
              className="mm-ctrl-btn"
              onClick={onNextTrack}
              aria-label="Next track"
            >
              <SkipForward size={22} strokeWidth={2} fill="currentColor" />
            </button>

            <button
              type="button"
              className={`mm-ctrl-btn ${repeatMode && repeatMode !== 'off' ? 'active' : 'dim'}`}
              onClick={onToggleRepeat}
              aria-label="Repeat"
            >
              {repeatMode === 'one' ? (
                <Repeat1 size={19} strokeWidth={2} />
              ) : (
                <Repeat size={19} strokeWidth={2} />
              )}
            </button>
          </div>
        </div>

        <nav className="mm-nav-pill" aria-label="Primary navigation">
          <button
            type="button"
            className={`mm-nav-item ${!isDrawerOpen && !isMoreOpen ? 'active' : ''}`}
            onClick={() => {
              setIsMoreOpen(false);
              onOpenHome?.();
            }}
          >
            <Home size={20} strokeWidth={2} fill={!isDrawerOpen && !isMoreOpen ? 'currentColor' : 'none'} />
            <span>Home</span>
          </button>

          <button
            type="button"
            className={`mm-nav-item ${isDrawerOpen ? 'active' : ''}`}
            onClick={() => {
              setIsMoreOpen(false);
              onOpenLibrary?.();
            }}
          >
            <Library size={20} strokeWidth={2} />
            <span>Library</span>
          </button>

          <button
            type="button"
            className="mm-nav-item"
            onClick={() => {
              setIsMoreOpen(false);
              onOpenLibrary?.();
            }}
          >
            <ListMusic size={20} strokeWidth={2} />
            <span>Playlists</span>
          </button>

          <button
            type="button"
            className={`mm-nav-item ${isMoreOpen ? 'active' : ''}`}
            onClick={() => setIsMoreOpen((v) => !v)}
          >
            <MoreHorizontal size={20} strokeWidth={2.2} />
            <span>More</span>
          </button>
        </nav>
      </div>

      {/* More Action Sheet */}
      {isMoreOpen && (
        <div className="mm-sheet-backdrop" onClick={() => setIsMoreOpen(false)}>
          <div className="mm-sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="mm-sheet-title">More</div>
            <div className="mm-sheet-grid">
              <button type="button" className="mm-sheet-item" onClick={() => handleMoreAction(onOpenSceneModal)}>
                <ImageIcon size={18} />
                <span>Scenes</span>
              </button>
              <button type="button" className="mm-sheet-item" onClick={() => handleMoreAction(onOpenAmbient)}>
                <CloudRain size={18} />
                <span>Ambient</span>
              </button>
              <button type="button" className="mm-sheet-item" onClick={() => handleMoreAction(onOpenAudioSettings)}>
                <SlidersHorizontal size={18} />
                <span>Audio & EQ</span>
              </button>
              <button type="button" className="mm-sheet-item" onClick={() => handleMoreAction(onOpenUploadModal)}>
                <Upload size={18} />
                <span>Add Music</span>
              </button>
              <button type="button" className="mm-sheet-item" onClick={() => handleMoreAction(onOpenCoffeeModal)}>
                <Coffee size={18} />
                <span>Support</span>
              </button>
              <button type="button" className="mm-sheet-item" onClick={() => handleMoreAction(onOpenFeedbackModal)}>
                <MessageSquare size={18} />
                <span>Feedback</span>
              </button>
            </div>
            <button type="button" className="mm-sheet-close" onClick={() => setIsMoreOpen(false)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
