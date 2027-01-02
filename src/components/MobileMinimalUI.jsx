import React, { useState, useRef, useEffect } from 'react';
import DayNightToggle, { getInitialMobileTheme, applyMobileTheme } from './DayNightToggle';
import {
  Search,
  SlidersHorizontal,
  User,
  Sparkles,
  Disc3,
  Guitar,
  Headphones,
  AudioLines,
  Leaf,
  Moon,
  Globe,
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
import { GENRES, LANGUAGES } from '../data/tracks';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import '../styles/mobileMinimal.css';

const GENRE_ICON_MAP = {
  All: { Icon: Sparkles, activeColor: '#d99b26' },
  Retro: { Icon: Disc3 },
  Indie: { Icon: Guitar },
  'Lo-Fi': { Icon: Headphones },
  Synthwave: { Icon: AudioLines },
  Peace: { Icon: Leaf },
  'Chill/Sleep': { Icon: Moon },
};

const LANG_OPTIONS = ['All', ...LANGUAGES];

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
  selectedLanguage,
  selectedLanguages = [],
  onSelectLanguage,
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
  const [mobileTheme, setMobileTheme] = useState(getInitialMobileTheme);

  useEffect(() => {
    applyMobileTheme(mobileTheme);
  }, [mobileTheme]);

  const toggleMobileTheme = () => {
    setMobileTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };
  const [pillMode, setPillMode] = useState('genre'); // 'genre' | 'language'
  const [swipeAnim, setSwipeAnim] = useState('');
  const rootRef = useRef(null);
  const dragStartYRef = useRef(null);
  const dragSwitchedRef = useRef(false);
  const wheelLockRef = useRef(0);
  const blockedRef = useRef(false);

  blockedRef.current = Boolean(isDrawerOpen || isMoreOpen);

  const safeDuration = duration && !isNaN(duration) && duration > 0 ? duration : 0;
  const safeCurrent = currentTime && !isNaN(currentTime) && currentTime > 0
    ? Math.min(safeDuration || currentTime, currentTime)
    : 0;
  const pct = safeDuration > 0 ? Math.min(100, (safeCurrent / safeDuration) * 100) : 0;

  const title = currentTrack?.title || 'Select a song';
  const artist = currentTrack?.artist || 'Musicly';
  const coverUrl = getSafeTrackCover(currentTrack?.cover || currentTrack?.coverUrl);

  const activeGenre = selectedGenre || 'All';

  const isLangActive = (lang) => {
    if (lang === 'All') {
      return !selectedLanguage || selectedLanguage === 'All' || (Array.isArray(selectedLanguages) && selectedLanguages.length === 0);
    }
    if (Array.isArray(selectedLanguages) && selectedLanguages.length > 0) {
      return selectedLanguages.includes(lang);
    }
    return selectedLanguage === lang;
  };

  const togglePillMode = (dir = 'up') => {
    setSwipeAnim(dir === 'up' ? 'mm-flip-up' : 'mm-flip-down');
    setPillMode((prev) => (prev === 'genre' ? 'language' : 'genre'));
  };

  const handlePillClick = (fn) => {
    if (dragSwitchedRef.current) {
      dragSwitchedRef.current = false;
      return;
    }
    fn?.();
  };

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const shouldIgnore = (target) => {
      if (blockedRef.current) return true;
      if (!target || typeof target.closest !== 'function') return false;
      return Boolean(target.closest('.mm-player-card, .mm-nav-pill, .mm-sheet-backdrop, .mm-sheet-panel, input'));
    };

    const onTouchStart = (e) => {
      if (shouldIgnore(e.target)) return;
      const y = e.touches?.[0]?.clientY;
      if (typeof y === 'number') {
        dragStartYRef.current = y;
        dragSwitchedRef.current = false;
      }
    };

    const onTouchMove = (e) => {
      if (dragStartYRef.current === null || dragSwitchedRef.current) return;
      if (shouldIgnore(e.target)) return;
      const y = e.touches?.[0]?.clientY;
      if (typeof y !== 'number') return;
      const deltaY = y - dragStartYRef.current;
      if (Math.abs(deltaY) >= 16) {
        if (e.cancelable) e.preventDefault();
        dragSwitchedRef.current = true;
        togglePillMode(deltaY < 0 ? 'up' : 'down');
      }
    };

    const onTouchEnd = () => {
      dragStartYRef.current = null;
    };

    const onWheel = (e) => {
      if (shouldIgnore(e.target)) return;
      if (Math.abs(e.deltaY) < 6) return;
      e.preventDefault();
      const now = Date.now();
      if (now - wheelLockRef.current < 240) return;
      wheelLockRef.current = now;
      togglePillMode(e.deltaY > 0 ? 'up' : 'down');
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
  }, []);

  const handlePointerDown = (e) => {
    if (e.pointerType === 'touch' || blockedRef.current) return;
    if (e.target?.closest?.('.mm-player-card, .mm-nav-pill, .mm-sheet-backdrop, .mm-sheet-panel, input')) return;
    dragStartYRef.current = e.clientY;
    dragSwitchedRef.current = false;
  };

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch' || dragStartYRef.current === null || dragSwitchedRef.current) return;
    const deltaY = e.clientY - dragStartYRef.current;
    if (Math.abs(deltaY) >= 18) {
      dragSwitchedRef.current = true;
      togglePillMode(deltaY < 0 ? 'up' : 'down');
    }
  };

  const handlePointerUp = () => {
    dragStartYRef.current = null;
  };

  const handleMoreAction = (fn) => {
    setIsMoreOpen(false);
    fn?.();
  };

  return (
    <div
      ref={rootRef}
      className={`mobile-minimal-root ${isMoreOpen ? 'is-sheet-open' : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Dedicated bg layer so opening More blurs the wallpaper itself reliably on all devices */}
      <div className="mm-bg-layer" aria-hidden="true" />

      {/* Top Bar + Swipeable Genre/Language Pills */}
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

        <div className="mm-pill-switcher">
          <div
            key={pillMode}
            className={`mm-mood-row ${swipeAnim}`}
            role="tablist"
            aria-label={pillMode === 'genre' ? 'Genre filters' : 'Language filters'}
          >
            {pillMode === 'genre'
              ? GENRES.map((genre) => {
                  const meta = GENRE_ICON_MAP[genre] || { Icon: Sparkles };
                  const Icon = meta.Icon;
                  const isActive = activeGenre.toLowerCase() === genre.toLowerCase();
                  return (
                    <button
                      key={genre}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`mm-mood-pill ${isActive ? 'active' : ''}`}
                      onClick={() => handlePillClick(() => onSelectGenre?.(genre))}
                    >
                      <Icon
                        size={12}
                        strokeWidth={2.2}
                        color={isActive && meta.activeColor ? meta.activeColor : undefined}
                      />
                      <span>{genre}</span>
                    </button>
                  );
                })
              : LANG_OPTIONS.map((lang) => {
                  const isActive = isLangActive(lang);
                  const Icon = lang === 'All' ? Sparkles : Globe;
                  return (
                    <button
                      key={lang}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`mm-mood-pill ${isActive ? 'active' : ''}`}
                      onClick={() => handlePillClick(() => onSelectLanguage?.(lang))}
                    >
                      <Icon
                        size={12}
                        strokeWidth={2.2}
                        color={isActive && lang === 'All' ? '#d99b26' : undefined}
                      />
                      <span>{lang}</span>
                    </button>
                  );
                })}
          </div>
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
                <HeartIcon isFavorite={isFavorite} />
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
            <div className="mm-sheet-header-row">
              <div className="mm-sheet-title">More</div>
              <DayNightToggle theme={mobileTheme} onToggle={toggleMobileTheme} />
            </div>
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

function HeartIcon({ isFavorite }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill={isFavorite ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}
