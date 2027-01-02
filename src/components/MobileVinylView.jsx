import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ChevronDown,
  MoreHorizontal,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  X,
  Search,
  Coffee,
  Sliders,
  CloudRain,
  Upload,
  MessageSquare,
  User,
  Sparkles,
} from 'lucide-react';
import { filterAndRankItems } from '../utils/fuzzySearch';
import { searchPlaylistsForQuery } from '../utils/mobileSearchPlaylists';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import '../styles/mobileVinyl.css';

const lyricsCache = new Map();

function formatTime(sec) {
  if (!sec || isNaN(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

function parseLrc(lrc) {
  if (!lrc || typeof lrc !== 'string') return [];
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;
  for (const raw of lrc.split('\n')) {
    const match = raw.match(regex);
    if (!match) continue;
    const mins = parseInt(match[1], 10);
    const secs = parseInt(match[2], 10);
    const msStr = match[3] || '0';
    const ms = parseInt(msStr.padEnd(3, '0').slice(0, 3), 10);
    const text = (match[4] || '').trim();
    if (text) {
      lines.push({ time: mins * 60 + secs + ms / 1000, text });
    }
  }
  return lines.sort((a, b) => a.time - b.time);
}

function cleanTrackQuery(str) {
  if (!str) return '';
  return String(str)
    .replace(/\s*\([^)]*(?:from|official|lyric|video|audio|remaster|feat|ft\.)[^)]*\)/gi, '')
    .replace(/\s*\[[^\]]*\]/g, '')
    .trim();
}

async function fetchLyricsForTrack(track) {
  if (!track?.title) return { synced: [], plain: [] };
  const key = track.id || `${track.title}|${track.artist}`;
  if (lyricsCache.has(key)) return lyricsCache.get(key);

  const cleanTitle = cleanTrackQuery(track.title);
  const cleanArtist = cleanTrackQuery((track.artist || '').split(',')[0].split('&')[0]);

  const extractResult = (item) => {
    if (!item) return null;
    const synced = parseLrc(item.syncedLyrics);
    const plain = item.plainLyrics
      ? item.plainLyrics.split('\n').map((l) => l.trim()).filter(Boolean)
      : [];
    if (synced.length > 0 || plain.length > 0) {
      return { synced, plain };
    }
    return null;
  };

  try {
    const q = new URLSearchParams({
      track_name: cleanTitle,
      artist_name: cleanArtist,
    });
    const res = await fetch(`https://lrclib.net/api/get?${q.toString()}`);
    if (res.ok) {
      const data = await res.json();
      const parsed = extractResult(data);
      if (parsed) {
        lyricsCache.set(key, parsed);
        return parsed;
      }
    }
  } catch {}

  try {
    const sq = new URLSearchParams({ q: `${cleanTitle} ${cleanArtist}`.trim() });
    const res = await fetch(`https://lrclib.net/api/search?${sq.toString()}`);
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list)) {
        const best = list.find((i) => i.syncedLyrics) || list.find((i) => i.plainLyrics);
        const parsed = extractResult(best);
        if (parsed) {
          lyricsCache.set(key, parsed);
          return parsed;
        }
      }
    }
  } catch {}

  const empty = { synced: [], plain: [] };
  lyricsCache.set(key, empty);
  return empty;
}

function RotaryKnob({ value, min, max, label, valueText, defaultValue, onChange }) {
  const startYRef = useRef(null);
  const startValRef = useRef(value);
  const movedRef = useRef(false);
  const lastTapRef = useRef(0);

  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -45 + ratio * 270;

  const resetToDefault = () => {
    if (typeof defaultValue !== 'number') return;
    try {
      navigator.vibrate?.(12);
    } catch {}
    onChange?.(defaultValue);
  };

  const onPointerDown = (e) => {
    const now = Date.now();
    if (typeof defaultValue === 'number' && now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      startYRef.current = null;
      resetToDefault();
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    startYRef.current = e.clientY;
    startValRef.current = value;
    movedRef.current = false;
  };

  const onPointerMove = (e) => {
    if (startYRef.current === null) return;
    const deltaY = startYRef.current - e.clientY;
    if (Math.abs(deltaY) > 4) movedRef.current = true;
    const next = Math.max(min, Math.min(max, startValRef.current + (deltaY / 130) * (max - min)));
    onChange?.(next);
  };

  const onPointerUp = () => {
    if (startYRef.current !== null && !movedRef.current) {
      lastTapRef.current = Date.now();
    }
    startYRef.current = null;
    movedRef.current = false;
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
        onDoubleClick={resetToDefault}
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

function InlineLyricsStrip({ lyricsState, currentTime, isLight = false }) {
  const { loading, synced, plain } = lyricsState;

  const activeIdx = useMemo(() => {
    if (!synced || synced.length === 0) return -1;
    let idx = 0;
    for (let i = 0; i < synced.length; i += 1) {
      if (synced[i].time <= currentTime + 0.25) idx = i;
      else break;
    }
    return idx;
  }, [synced, currentTime]);

  if (loading) {
    return (
      <div className={`mv-lyrics-box ${isLight ? 'is-light' : ''}`}>
        <span className="mv-lyric-muted">Loading lyrics…</span>
      </div>
    );
  }

  if (synced && synced.length > 0) {
    const prevLine = activeIdx > 0 ? synced[activeIdx - 1].text : '';
    const currLine = synced[activeIdx]?.text || '';
    const nextLine = activeIdx < synced.length - 1 ? synced[activeIdx + 1].text : '';
    return (
      <div className={`mv-lyrics-box ${isLight ? 'is-light' : ''}`}>
        {prevLine && <span className="mv-lyric-side">{prevLine}</span>}
        <span key={`${activeIdx}-${currLine}`} className="mv-lyric-active">{currLine}</span>
        {nextLine && <span className="mv-lyric-side">{nextLine}</span>}
      </div>
    );
  }

  if (plain && plain.length > 0) {
    return (
      <div className={`mv-lyrics-box is-scrollable ${isLight ? 'is-light' : ''}`}>
        {plain.slice(0, 14).map((line, i) => (
          <span key={i} className={i === 0 ? 'mv-lyric-active' : 'mv-lyric-side'}>
            {line}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className={`mv-lyrics-box ${isLight ? 'is-light' : ''}`}>
      <span className="mv-lyric-muted">No lyrics found for this song</span>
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
  onOpenCoffeeModal,
  onOpenAudioSettings,
  onOpenAmbient,
  onOpenUploadModal,
  onOpenFeedbackModal,
  onOpenAuthModal,
  tracks = [],
  publicPlaylists = [],
  user = null,
  onSelectTrack,
}) {
  const [showControls, setShowControls] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [lyricsState, setLyricsState] = useState({ loading: false, synced: [], plain: [] });
  const [isDeckHidden, setIsDeckHidden] = useState(false);
  const [showRestoreBtn, setShowRestoreBtn] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [isPlayerFocus, setIsPlayerFocus] = useState(false);
  const restoreTimerRef = useRef(null);
  const searchInputRef = useRef(null);
  const discTapTimerRef = useRef(null);
  const lastDiscTapRef = useRef(0);
  const discSwipeWrapRef = useRef(null);
  const discDragStartXRef = useRef(null);
  const discDragXRef = useRef(0);
  const discSwipedRef = useRef(false);

  useEffect(() => () => {
    if (discTapTimerRef.current) clearTimeout(discTapTimerRef.current);
  }, []);

  const handleDiscPointerDown = (e) => {
    discDragStartXRef.current = e.clientX;
    discDragXRef.current = 0;
    discSwipedRef.current = false;
    if (discSwipeWrapRef.current) {
      discSwipeWrapRef.current.style.transition = 'none';
    }
  };

  const handleDiscPointerMove = (e) => {
    if (discDragStartXRef.current === null || !discSwipeWrapRef.current) return;
    const dx = e.clientX - discDragStartXRef.current;
    discDragXRef.current = dx;
    if (Math.abs(dx) > 10) {
      discSwipedRef.current = true;
      const eased = dx * 0.48;
      discSwipeWrapRef.current.style.transform = `translate3d(${eased.toFixed(1)}px, 0, 0)`;
      discSwipeWrapRef.current.style.opacity = String(Math.max(0.55, 1 - Math.abs(dx) / 260));
    }
  };

  const handleDiscPointerUp = () => {
    if (discDragStartXRef.current === null) return;
    const dx = discDragXRef.current;
    discDragStartXRef.current = null;
    discDragXRef.current = 0;

    const wrap = discSwipeWrapRef.current;
    if (!wrap) return;

    if (Math.abs(dx) >= 56) {
      const goNext = dx < 0;
      try {
        navigator.vibrate?.(14);
      } catch {}
      wrap.style.transition = 'transform 0.2s ease, opacity 0.2s ease';
      wrap.style.transform = `translate3d(${goNext ? -84 : 84}px, 0, 0)`;
      wrap.style.opacity = '0';

      setTimeout(() => {
        if (goNext) onNextTrack?.();
        else onPrevTrack?.();
        if (discSwipeWrapRef.current) {
          discSwipeWrapRef.current.style.transition = 'none';
          discSwipeWrapRef.current.style.transform = `translate3d(${goNext ? 48 : -48}px, 0, 0)`;
          requestAnimationFrame(() => {
            if (!discSwipeWrapRef.current) return;
            discSwipeWrapRef.current.style.transition = 'transform 0.38s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.32s ease';
            discSwipeWrapRef.current.style.transform = 'translate3d(0, 0, 0)';
            discSwipeWrapRef.current.style.opacity = '1';
          });
        }
      }, 170);
      return;
    }

    wrap.style.transition = 'transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease';
    wrap.style.transform = 'translate3d(0, 0, 0)';
    wrap.style.opacity = '1';
  };

  const handleDiscClick = () => {
    if (discSwipedRef.current) {
      discSwipedRef.current = false;
      return;
    }
    const now = Date.now();
    const diff = now - lastDiscTapRef.current;
    lastDiscTapRef.current = now;

    if (diff < 280) {
      // Double tap / click: toggle minimal focus view cleanly without pausing playback
      if (discTapTimerRef.current) {
        clearTimeout(discTapTimerRef.current);
        discTapTimerRef.current = null;
      }
      setIsPlayerFocus((v) => !v);
      return;
    }

    discTapTimerRef.current = setTimeout(() => {
      onTogglePlay?.();
      discTapTimerRef.current = null;
    }, 240);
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

  const matchedPlaylists = useMemo(
    () => searchPlaylistsForQuery(tracks, publicPlaylists, user, searchQuery, 4),
    [tracks, publicPlaylists, user, searchQuery]
  );

  useEffect(() => {
    if (isSearchOpen) {
      const t = setTimeout(() => searchInputRef.current?.focus(), 260);
      return () => clearTimeout(t);
    }
  }, [isSearchOpen]);

  const clearRestoreTimer = () => {
    if (restoreTimerRef.current) {
      clearTimeout(restoreTimerRef.current);
      restoreTimerRef.current = null;
    }
  };

  useEffect(() => () => clearRestoreTimer(), []);

  const handleHideDeck = (e) => {
    e.stopPropagation();
    clearRestoreTimer();
    setShowRestoreBtn(false);
    setIsSearchOpen(false);
    setIsMoreOpen(false);
    setSearchQuery('');
    setIsDeckHidden(true);
  };

  const handleControlsOpenSpaceTap = () => {
    if (isMoreOpen) {
      setIsMoreOpen(false);
      return;
    }
    if (isSearchOpen) {
      setIsSearchOpen(false);
      setSearchQuery('');
      return;
    }
    if (!isDeckHidden) return;
    setShowRestoreBtn(true);
    clearRestoreTimer();
    restoreTimerRef.current = setTimeout(() => {
      setShowRestoreBtn(false);
      restoreTimerRef.current = null;
    }, 1000);
  };

  const handleRestoreDeck = (e) => {
    e.stopPropagation();
    clearRestoreTimer();
    setShowRestoreBtn(false);
    setIsDeckHidden(false);
  };

  const handleCloseControls = () => {
    clearRestoreTimer();
    setShowRestoreBtn(false);
    setIsSearchOpen(false);
    setIsMoreOpen(false);
    setSearchQuery('');
    setIsDeckHidden(false);
    setShowControls(false);
  };

  const openMoreAction = (fn) => {
    setIsMoreOpen(false);
    fn?.();
  };

  const handlePickSearchTrack = (track) => {
    onSelectTrack?.(track);
    setIsSearchOpen(false);
    setSearchQuery('');
  };

  useEffect(() => {
    if (!showLyrics || !currentTrack?.title) return;
    let cancelled = false;
    setLyricsState({ loading: true, synced: [], plain: [] });
    fetchLyricsForTrack(currentTrack).then((res) => {
      if (!cancelled) {
        setLyricsState({ loading: false, synced: res.synced || [], plain: res.plain || [] });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [showLyrics, currentTrack?.id, currentTrack?.title, currentTrack?.artist]);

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

  return (
    <div className="mv-root">
      {!showControls ? (
        /* ── SCREEN 1: Minimal Matte Vinyl Player ── */
        <div className={`mv-player-screen ${isPlayerFocus ? 'is-focus-minimal' : ''}`}>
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

          <div className={`mv-disc-stage ${showLyrics ? 'with-lyrics' : ''}`}>
            <div
              ref={discSwipeWrapRef}
              className="mv-disc-swipe-wrap"
              onPointerDown={handleDiscPointerDown}
              onPointerMove={handleDiscPointerMove}
              onPointerUp={handleDiscPointerUp}
              onPointerCancel={handleDiscPointerUp}
            >
              <div
                className={`mv-disc ${isPlaying ? 'is-playing' : ''}`}
                onClick={handleDiscClick}
                aria-label={isPlaying ? 'Pause vinyl (double-tap for minimal view, swipe for next/previous)' : 'Play vinyl (double-tap for minimal view, swipe for next/previous)'}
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

            {showLyrics && (
              <InlineLyricsStrip lyricsState={lyricsState} currentTime={safeCurrent} />
            )}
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
            </div>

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
        <div
          className={`mv-controls-screen ${isDeckHidden ? 'is-deck-hidden' : ''} ${isSearchOpen || isMoreOpen ? 'is-search-open' : ''}`}
          onClick={handleControlsOpenSpaceTap}
        >
          <div
            className={`mv-search-backdrop ${isSearchOpen || isMoreOpen ? 'is-open' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setIsSearchOpen(false);
              setIsMoreOpen(false);
              setSearchQuery('');
            }}
            aria-hidden="true"
          />

          <button
            type="button"
            className={`mv-restore-cross-btn ${isDeckHidden && showRestoreBtn ? 'is-visible' : ''}`}
            onClick={handleRestoreDeck}
            aria-label="Show vinyl controls"
          >
            <X size={20} strokeWidth={2.3} />
          </button>

          <div className="mv-ctrl-topbar" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="mv-icon-btn"
              onClick={handleCloseControls}
              aria-label="Back to vinyl player"
            >
              <ChevronDown size={24} strokeWidth={2.2} />
            </button>

            <h2 className={`mv-ctrl-heading ${isSearchOpen ? 'is-dimmed' : ''}`}>vinyl controls</h2>

            <span className="mv-search-slot-spacer" aria-hidden="true" />

            <div
              className={`mv-search-expand ${isSearchOpen ? 'is-open' : ''}`}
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
              <span className="mv-search-lead-btn" aria-hidden="true">
                <Search size={19} strokeWidth={2.2} className="mv-search-lead-icon" />
              </span>
              <input
                ref={searchInputRef}
                type="text"
                className="mv-search-input"
                placeholder="Search songs, artists, playlists…"
                value={searchQuery}
                tabIndex={isSearchOpen ? 0 : -1}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsSearchOpen(false);
                    setSearchQuery('');
                  } else if (e.key === 'Enter' && searchResults[0]) {
                    handlePickSearchTrack(searchResults[0]);
                  }
                }}
              />
              <button
                type="button"
                className="mv-search-close-btn"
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
                <X size={15} strokeWidth={2.4} />
              </button>
            </div>

            <div className={`mv-search-dropdown ${isSearchOpen ? 'is-open' : ''}`} aria-hidden={!isSearchOpen}>
              {matchedPlaylists.map((pl) => (
                <button
                  key={`pl-${pl.id}`}
                  type="button"
                  className="mv-search-item"
                  onClick={() => {
                    if (pl.firstTrack) handlePickSearchTrack(pl.firstTrack);
                  }}
                  tabIndex={isSearchOpen ? 0 : -1}
                >
                  <img
                    src={getSafeTrackCover(pl.cover)}
                    alt=""
                    className="mv-search-thumb"
                    onLoad={handleTrackCoverLoad}
                    onError={handleTrackCoverError}
                  />
                  <span className="mv-search-meta">
                    <span className="mv-search-title">{pl.name}</span>
                    <span className="mv-search-artist">Playlist • {pl.count} songs</span>
                  </span>
                </button>
              ))}
              {searchResults.length === 0 && matchedPlaylists.length === 0 ? (
                <div className="mv-search-empty">No matching songs or playlists</div>
              ) : (
                searchResults.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    className={`mv-search-item ${track.id === currentTrack?.id ? 'is-current' : ''}`}
                    onClick={() => handlePickSearchTrack(track)}
                    tabIndex={isSearchOpen ? 0 : -1}
                  >
                    <img
                      src={getSafeTrackCover(track.cover || track.coverUrl)}
                      alt=""
                      className="mv-search-thumb"
                      onLoad={handleTrackCoverLoad}
                      onError={handleTrackCoverError}
                    />
                    <span className="mv-search-meta">
                      <span className="mv-search-title">{track.title}</span>
                      <span className="mv-search-artist">{track.artist}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className={`mv-pod-stage ${showLyrics ? 'with-lyrics' : ''}`}>
            <div className="mv-dual-pod">
              <span className="mv-pod-label">Session 1</span>
              <button
                type="button"
                className={`mv-mini-disc ${isPlaying ? 'is-playing' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePlay?.();
                }}
                aria-label={isPlaying ? 'Pause current song' : 'Play current song'}
              >
                <img src={cover} alt="" onLoad={handleTrackCoverLoad} onError={handleTrackCoverError} />
                <span className="mv-mini-dot" />
              </button>
              <button
                type="button"
                className={`mv-mini-disc secondary ${isPlaying ? 'is-playing' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onNextTrack) onNextTrack();
                  else onTogglePlay?.();
                }}
                aria-label="Play next song"
              >
                <img src={nextCover} alt="" onLoad={handleTrackCoverLoad} onError={handleTrackCoverError} />
                <span className="mv-mini-dot" />
              </button>
            </div>

            {showLyrics && (
              <InlineLyricsStrip lyricsState={lyricsState} currentTime={safeCurrent} isLight />
            )}
          </div>

          <div className="mv-hw-tray-group" onClick={(e) => e.stopPropagation()}>
            <div className="mv-more-bar">
              <button
                type="button"
                className="mv-more-hw-btn"
                onClick={() => setIsMoreOpen(true)}
                aria-label="More options"
              >
                <MoreHorizontal size={18} strokeWidth={2.3} />
                <span>More</span>
              </button>
            </div>

            <div className="mv-hw-tray">
              <div className="mv-hw-row-top">
                <div className="mv-hw-card">
                  <button
                    type="button"
                    className={`mv-hw-switch ${showLyrics ? 'is-on' : ''}`}
                    onClick={() => setShowLyrics((v) => !v)}
                  >
                    <span>{showLyrics ? 'On' : 'Lyrics'}</span>
                  </button>
                  <span className="mv-hw-caption">Lyrics</span>
                </div>

                <div className="mv-hw-card wide">
                  <div className="mv-hw-switch-col">
                    <button
                      type="button"
                      className="mv-hw-switch"
                      onClick={handleHideDeck}
                      aria-label="Hide deck controls"
                    >
                      <span>Hide</span>
                    </button>
                    <span className="mv-hw-caption">Deck</span>
                  </div>
                  <div className="mv-hw-switch-col">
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
                  defaultValue={1}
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
                  className="mv-ok-btn mv-coffee-btn"
                  onClick={() => onOpenCoffeeModal?.()}
                  aria-label="Buy me a coffee"
                >
                  <Coffee size={28} strokeWidth={2.25} />
                </button>
              </div>
            </div>
          </div>

          <div
            className={`mv-more-sheet ${isMoreOpen ? 'is-open' : ''}`}
            onClick={(e) => e.stopPropagation()}
            aria-hidden={!isMoreOpen}
          >
            <div className="mv-more-sheet-head">
              <span className="mv-more-sheet-title">More</span>
              <button
                type="button"
                className="mv-search-close-btn"
                onClick={() => setIsMoreOpen(false)}
                aria-label="Close more menu"
              >
                <X size={16} strokeWidth={2.4} />
              </button>
            </div>
            <div className="mv-more-grid">
              <button type="button" className="mv-more-tile" onClick={() => openMoreAction(onOpenSceneModal)}>
                <Sparkles size={19} strokeWidth={2} />
                <span>Scenes</span>
              </button>
              <button type="button" className="mv-more-tile" onClick={() => openMoreAction(onOpenAudioSettings)}>
                <Sliders size={19} strokeWidth={2} />
                <span>Sound &amp; EQ</span>
              </button>
              <button type="button" className="mv-more-tile" onClick={() => openMoreAction(onOpenAmbient)}>
                <CloudRain size={19} strokeWidth={2} />
                <span>Ambient</span>
              </button>
              <button type="button" className="mv-more-tile" onClick={() => openMoreAction(onOpenUploadModal)}>
                <Upload size={19} strokeWidth={2} />
                <span>Add Music</span>
              </button>
              <button type="button" className="mv-more-tile" onClick={() => openMoreAction(onOpenFeedbackModal)}>
                <MessageSquare size={19} strokeWidth={2} />
                <span>Feedback</span>
              </button>
              <button type="button" className="mv-more-tile" onClick={() => openMoreAction(onOpenAuthModal)}>
                <User size={19} strokeWidth={2} />
                <span>Account</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
