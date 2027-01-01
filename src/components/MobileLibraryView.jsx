import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  Search,
  Sparkles,
  Music2,
  User,
  Heart,
  MoreVertical,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Home,
  Library,
  ListMusic,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { LANGUAGES } from '../data/tracks';
import { filterAndRankItems } from '../utils/fuzzySearch';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import FloatingWaveSeekbar from './FloatingWaveSeekbar';

const LANG_OPTIONS = ['All', ...LANGUAGES];

function formatDuration(dur) {
  if (!dur) return '';
  if (typeof dur === 'string') return dur;
  if (isNaN(dur) || dur < 0) return '';
  const m = Math.floor(dur / 60);
  const s = Math.floor(dur % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

const MobileTrackRow = React.memo(function MobileTrackRow({
  track,
  liked,
  isCurrent,
  onSelectTrack,
  onToggleFavorite,
}) {
  return (
    <div
      className={`mlv-row ${isCurrent ? 'current' : ''}`}
      onClick={() => onSelectTrack?.(track, true, false, null)}
    >
      <div className="mlv-row-cover-wrap">
        <img
          src={getSafeTrackCover(track.cover || track.coverUrl)}
          alt={track.title}
          className="mlv-row-cover"
          loading="lazy"
          decoding="async"
          width="50"
          height="50"
          onLoad={handleTrackCoverLoad}
          onError={handleTrackCoverError}
        />
      </div>

      <div className="mlv-row-meta">
        <div className="mlv-row-title">{track.title}</div>
        <div className="mlv-row-artist">{track.artist}</div>
      </div>

      <div className="mlv-row-right">
        <span className="mlv-row-dur">{formatDuration(track.duration)}</span>
        <button
          type="button"
          className={`mlv-row-icon-btn ${liked ? 'liked' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite?.(track.id);
          }}
          aria-label={liked ? 'Unlike' : 'Like'}
        >
          <Heart size={18} strokeWidth={2} fill={liked ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className="mlv-row-icon-btn"
          onClick={(e) => {
            e.stopPropagation();
            onSelectTrack?.(track, true, false, null);
          }}
          aria-label="Play song"
        >
          <MoreVertical size={17} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
});

export default function MobileLibraryView({
  isOpen,
  onClose,
  tracks = [],
  user,
  selectedLanguage,
  selectedLanguages = [],
  onSelectLanguage,
  currentTrack,
  isPlaying,
  currentTime = 0,
  duration = 0,
  onSeek,
  onSelectTrack,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  favorites = [],
  onToggleFavorite,
  onOpenSongRequest,
  onOpenAuthModal,
  onOpenPlaylists,
  autoFocusSearch = false,
}) {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('songs'); // 'songs' | 'playlists'
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Silky 60fps iOS rubber-band overscroll past top/bottom edges
  useEffect(() => {
    const el = listRef.current;
    if (!isOpen || !el) return;
    let startY = null;
    let pulling = false;
    let pullOffset = 0;
    const maxPull = 76;

    const damp = (d) => {
      const sign = Math.sign(d);
      const abs = Math.abs(d);
      return sign * (1 - 1 / ((abs * 0.52) / maxPull + 1)) * maxPull;
    };

    const onStart = (e) => {
      startY = e.touches?.[0]?.clientY ?? null;
      pulling = false;
      pullOffset = 0;
      el.style.transition = 'none';
    };

    const onMove = (e) => {
      if (startY === null) return;
      const y = e.touches?.[0]?.clientY;
      if (typeof y !== 'number') return;
      const dy = y - startY;
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

      if ((atTop && dy > 0) || (atBottom && dy < 0)) {
        pulling = true;
        pullOffset = damp(dy);
        el.style.transform = `translate3d(0, ${pullOffset.toFixed(1)}px, 0)`;
      } else if (pulling) {
        pulling = false;
        pullOffset = 0;
        el.style.transform = 'translate3d(0, 0, 0)';
      }
    };

    const onEnd = () => {
      startY = null;
      if (pulling || pullOffset !== 0) {
        el.style.transition = 'transform 0.52s cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'translate3d(0, 0, 0)';
        pulling = false;
        pullOffset = 0;
      }
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && autoFocusSearch) {
      const t = setTimeout(() => inputRef.current?.focus(), 120);
      return () => clearTimeout(t);
    }
  }, [isOpen, autoFocusSearch]);

  const isLangActive = (lang) => {
    if (lang === 'All') {
      return !selectedLanguage || selectedLanguage === 'All' || (Array.isArray(selectedLanguages) && selectedLanguages.length === 0);
    }
    if (Array.isArray(selectedLanguages) && selectedLanguages.length > 0) {
      return selectedLanguages.includes(lang);
    }
    return selectedLanguage === lang;
  };

  const filteredTracks = useMemo(() => {
    let base = tracks || [];

    // Filter by active language(s)
    const activeLangs = Array.isArray(selectedLanguages) && selectedLanguages.length > 0
      ? selectedLanguages
      : (selectedLanguage && selectedLanguage !== 'All' ? [selectedLanguage] : []);

    if (activeLangs.length > 0) {
      base = base.filter((t) => activeLangs.includes(t.language || 'English'));
    }

    // Filter by elastic/fuzzy search query
    const q = query.trim();
    if (q) {
      return filterAndRankItems(base, q, (t) => [
        { value: t.title, weight: 3.0 },
        { value: t.artist, weight: 2.2 },
        { value: t.genre, weight: 1.4 },
        { value: t.language, weight: 1.0 },
        { value: t.album, weight: 1.0 },
      ]);
    }

    return base;
  }, [tracks, selectedLanguage, selectedLanguages, query]);

  if (!isOpen) return null;

  const miniTitle = currentTrack?.title || 'Select a song';
  const miniArtist = currentTrack?.artist || 'Musicly';
  const miniCover = getSafeTrackCover(currentTrack?.cover || currentTrack?.coverUrl);

  return (
    <div className="mlv-root" role="dialog" aria-label="Music Library">
      {/* Subtle scrim for crisp readability over alpine sunset */}
      <div className="mlv-scrim" />

      <div className="mlv-shell">
        {/* Header */}
        <div className="mlv-header">
          <button
            type="button"
            className="mlv-back-btn"
            onClick={onClose}
            aria-label="Back"
          >
            <ChevronLeft size={24} strokeWidth={2.2} />
          </button>
          <h2 className="mlv-title">Music Library</h2>
          <button
            type="button"
            className="mlv-avatar-btn"
            onClick={() => {
              onClose?.();
              onOpenAuthModal?.();
            }}
            aria-label="Profile"
          >
            {user?.photoURL ? (
              <img src={user.photoURL} alt="" className="mlv-avatar-img" />
            ) : (
              <User size={18} strokeWidth={2.1} />
            )}
          </button>
        </div>

        {/* Solid Warm Cream Search Pill */}
        <div className="mlv-search-wrap">
          <Search size={19} strokeWidth={2.2} className="mlv-search-icon" />
          <input
            ref={inputRef}
            type="text"
            className="mlv-search-input"
            placeholder="Search songs, artists, genres..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="mlv-search-clear"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={16} strokeWidth={2.2} />
            </button>
          )}
        </div>

        {/* Count + Request Row */}
        <div className="mlv-meta-row">
          <div className="mlv-count">
            <Sparkles size={16} strokeWidth={2.2} className="mlv-count-icon" />
            <span className="mlv-count-brand">Musicly</span>
            <span className="mlv-count-num">({filteredTracks.length})</span>
          </div>
          <button
            type="button"
            className="mlv-request-btn"
            onClick={onOpenSongRequest}
          >
            <Music2 size={15} strokeWidth={2.2} />
            <span>Request</span>
          </button>
        </div>

        {/* Language Pills */}
        <div className="mlv-lang-row" role="tablist" aria-label="Filter by language">
          {LANG_OPTIONS.map((lang) => {
            const active = isLangActive(lang);
            return (
              <button
                key={lang}
                type="button"
                role="tab"
                aria-selected={active}
                className={`mlv-lang-pill ${active ? 'active' : ''}`}
                onClick={() => onSelectLanguage?.(lang)}
              >
                {lang}
              </button>
            );
          })}
        </div>

        {/* Clean Frameless Song List (memoized + content-visibility for buttery 60/120fps scroll) */}
        <div ref={listRef} className="mlv-list">
          {filteredTracks.length === 0 ? (
            <div className="mlv-empty">No songs found</div>
          ) : (
            filteredTracks.map((track) => (
              <MobileTrackRow
                key={track.id}
                track={track}
                liked={favorites.includes(track.id)}
                isCurrent={currentTrack?.id === track.id}
                onSelectTrack={onSelectTrack}
                onToggleFavorite={onToggleFavorite}
              />
            ))
          )}
        </div>

        {/* Floating Mini Player */}
        <div className="mlv-mini-player">
          <div className="mlv-mini-top">
            <div className="mlv-mini-cover-wrap" onClick={onClose}>
              <img
                src={miniCover}
                alt={miniTitle}
                className="mlv-mini-cover"
                onLoad={handleTrackCoverLoad}
                onError={handleTrackCoverError}
              />
            </div>
            <div className="mlv-mini-meta" onClick={onClose}>
              <div className="mlv-mini-title">{miniTitle}</div>
              <div className="mlv-mini-artist">{miniArtist}</div>
            </div>
            <div className="mlv-mini-controls">
              <button type="button" className="mlv-mini-ctrl" onClick={onPrevTrack} aria-label="Previous">
                <SkipBack size={22} fill="currentColor" strokeWidth={2} />
              </button>
              <button
                type="button"
                className="mlv-mini-ctrl play"
                onClick={() => onTogglePlay?.()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause size={24} fill="currentColor" strokeWidth={2.2} />
                ) : (
                  <Play size={24} fill="currentColor" strokeWidth={2.2} style={{ marginLeft: 2 }} />
                )}
              </button>
              <button type="button" className="mlv-mini-ctrl" onClick={onNextTrack} aria-label="Next">
                <SkipForward size={22} fill="currentColor" strokeWidth={2} />
              </button>
            </div>
          </div>

          <div className="mlv-mini-edge-wave">
            <FloatingWaveSeekbar
              track={currentTrack}
              currentTime={currentTime}
              duration={duration}
              isPlaying={isPlaying}
              onSeek={onSeek}
            />
          </div>
        </div>

        {/* Bottom Navigation Bar */}
        <nav className="mlv-nav-bar" aria-label="Primary navigation">
          <button type="button" className="mlv-nav-item" onClick={onClose}>
            <Home size={20} strokeWidth={2} fill="currentColor" />
            <span>Home</span>
          </button>
          <button
            type="button"
            className={`mlv-nav-item ${activeTab === 'songs' ? 'active' : ''}`}
            onClick={() => setActiveTab('songs')}
          >
            <Library size={20} strokeWidth={2} />
            <span>Library</span>
          </button>
          <button
            type="button"
            className="mlv-nav-item"
            onClick={() => {
              onOpenPlaylists?.();
            }}
          >
            <ListMusic size={20} strokeWidth={2} />
            <span>Playlists</span>
          </button>
          <button type="button" className="mlv-nav-item" onClick={onClose}>
            <MoreHorizontal size={20} strokeWidth={2.2} />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
