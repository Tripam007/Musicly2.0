import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { LANGUAGES } from '../data/tracks';
import { filterAndRankItems } from '../utils/fuzzySearch';
import { searchPlaylistsForQuery } from '../utils/mobileSearchPlaylists';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import '../styles/mobileAfterHours.css';

const MAX_CRATE_ITEMS = 18;
const LANG_OPTIONS = ['All', ...LANGUAGES];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Deterministic rich album spine palette when a sleeve doesn't have precomputed dominant color
const SPINE_PALETTES = [
  { bg: '#e8e6e2', fg: '#111113', sub: 'rgba(17,17,19,0.62)' },
  { bg: '#d9481e', fg: '#ffffff', sub: 'rgba(255,255,255,0.78)' },
  { bg: '#1e429f', fg: '#f4f6fb', sub: 'rgba(244,246,251,0.74)' },
  { bg: '#1f2023', fg: '#f5f5f7', sub: 'rgba(245,245,247,0.62)' },
  { bg: '#84b816', fg: '#111608', sub: 'rgba(17,22,8,0.66)' },
  { bg: '#8ea3b8', fg: '#10161d', sub: 'rgba(16,22,29,0.64)' },
  { bg: '#b8253a', fg: '#ffffff', sub: 'rgba(255,255,255,0.78)' },
  { bg: '#2c2c30', fg: '#f4f4f6', sub: 'rgba(244,244,246,0.62)' },
];

function getSpineColors(track, idx) {
  const seed = (track?.title || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), idx);
  return SPINE_PALETTES[Math.abs(seed) % SPINE_PALETTES.length];
}

export default function MobileAfterHoursView({
  tracks = [],
  publicPlaylists = [],
  user = null,
  currentTrack,
  isPlaying,
  onSelectTrack,
  onTogglePlay,
  onOpenSceneModal,
}) {
  // 'crate' -> 'isolating' -> 'turntable'
  const [stage, setStage] = useState('crate');
  const [pickedIdx, setPickedIdx] = useState(-1);
  const [tapRing, setTapRing] = useState(null);
  const [tonearmEngaged, setTonearmEngaged] = useState(Boolean(isPlaying));
  const [showStylusHint, setShowStylusHint] = useState(() => {
    try {
      return localStorage.getItem('musicly_mah_stylus_hint_seen') !== '1';
    } catch {
      return false;
    }
  });
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const dismissStylusHint = () => {
    if (!showStylusHint) return;
    setShowStylusHint(false);
    try {
      localStorage.setItem('musicly_mah_stylus_hint_seen', '1');
    } catch {}
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [isLangOpen, setIsLangOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState(null); // null = none highlighted white yet
  const [pulsingLang, setPulsingLang] = useState(null);
  const [priorityTrack, setPriorityTrack] = useState(null);
  const searchInputRef = useRef(null);
  const langCloseTimerRef = useRef(null);

  useEffect(() => () => {
    if (langCloseTimerRef.current) clearTimeout(langCloseTimerRef.current);
  }, []);

  const handleSelectLanguageOption = (lang) => {
    if (langCloseTimerRef.current) clearTimeout(langCloseTimerRef.current);
    setPriorityTrack(null);
    setSelectedLang(lang);
    setPulsingLang(lang);
    try {
      navigator.vibrate?.(16);
    } catch {}
    if (stage !== 'crate') setStage('crate');
    // Immediately close cleanly right after the crisp white confirmation flash
    langCloseTimerRef.current = setTimeout(() => {
      setIsLangOpen(false);
      setPulsingLang(null);
      langCloseTimerRef.current = null;
    }, 180);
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

  const handlePickSearchTrack = (track) => {
    setPriorityTrack(track);
    setIsSearchOpen(false);
    setSearchQuery('');
    scrollTargetRef.current = 0;
    scrollCurrentRef.current = 0;
    setStage('crate');
  };

  const crateTracks = useMemo(() => {
    if (!tracks || tracks.length === 0) return [];
    const pool = !selectedLang || selectedLang === 'All'
      ? tracks
      : tracks.filter((t) => (t.language || 'English') === selectedLang);
    const source = pool.length > 0 ? pool : tracks;

    const sorted = [...source].sort((a, b) => {
      if (priorityTrack) {
        if (a.id === priorityTrack.id) return -1;
        if (b.id === priorityTrack.id) return 1;
        const pLang = priorityTrack.language || 'English';
        const pGenre = priorityTrack.genre || '';
        const aLangScore = (a.language || 'English') === pLang ? 1 : 0;
        const bLangScore = (b.language || 'English') === pLang ? 1 : 0;
        if (aLangScore !== bLangScore) return bLangScore - aLangScore;
        const aGenreScore = a.genre === pGenre ? 1 : 0;
        const bGenreScore = b.genre === pGenre ? 1 : 0;
        if (aGenreScore !== bGenreScore) return bGenreScore - aGenreScore;
      }
      return 0;
    });

    const list = [];
    if (priorityTrack && !sorted.some((t) => t?.id === priorityTrack.id)) {
      list.push(priorityTrack);
    }
    for (let i = 0; i < sorted.length && list.length < MAX_CRATE_ITEMS; i += 1) {
      if (sorted[i]) list.push(sorted[i]);
    }
    return list;
  }, [tracks, selectedLang, priorityTrack]);

  useEffect(() => {
    setTonearmEngaged(Boolean(isPlaying));
  }, [isPlaying]);

  // ── 60/120fps Zero-Rerender 3D Vinyl Crate Engine ──
  const crateStageRef = useRef(null);
  const ambientBgRef = useRef(null);
  const cardRefs = useRef([]);
  const faceRefs = useRef([]);
  const scrollTargetRef = useRef(0);
  const scrollCurrentRef = useRef(0);
  const lastAmbientIdxRef = useRef(-1);
  const ambientTimerRef = useRef(null);
  const velocityRef = useRef(0);
  const touchYRef = useRef(null);
  const touchTimeRef = useRef(0);
  const movedDistRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isolateTimerRef = useRef(null);

  useEffect(() => () => {
    if (isolateTimerRef.current) clearTimeout(isolateTimerRef.current);
    if (ambientTimerRef.current) clearTimeout(ambientTimerRef.current);
  }, []);

  useEffect(() => {
    if (stage !== 'crate' || crateTracks.length === 0) return;

    const initialIdx = 0;
    scrollTargetRef.current = initialIdx;
    scrollCurrentRef.current = initialIdx;
    velocityRef.current = 0;
    isDraggingRef.current = false;
    lastAmbientIdxRef.current = -1;

    let rafId;
    let lastFrameTime = performance.now();
    const maxIdx = Math.max(0, crateTracks.length - 1);

    const scheduleAmbientSwap = (idx) => {
      if (idx === lastAmbientIdxRef.current) return;
      lastAmbientIdxRef.current = idx;
      if (ambientTimerRef.current) clearTimeout(ambientTimerRef.current);
      ambientTimerRef.current = setTimeout(() => {
        if (!ambientBgRef.current) return;
        const activeCover = getSafeTrackCover(
          crateTracks[idx]?.cover || crateTracks[idx]?.coverUrl
        );
        ambientBgRef.current.style.backgroundImage = `url("${activeCover}")`;
      }, 280);
    };

    const paint = (pos) => {
      const count = crateTracks.length;
      const activeIdx = clamp(Math.round(pos), 0, maxIdx);
      scheduleAmbientSwap(activeIdx);

      for (let i = 0; i < count; i += 1) {
        const el = cardRefs.current[i];
        const face = faceRefs.current[i];
        if (!el) continue;

        const delta = i - pos;
        const abs = Math.abs(delta);

        if (abs > 6.4) {
          if (el.dataset.vis !== '0') {
            el.dataset.vis = '0';
            el.style.visibility = 'hidden';
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          }
          continue;
        }

        if (el.dataset.vis !== '1') {
          el.dataset.vis = '1';
          el.style.visibility = 'visible';
        }

        // Pure GPU numeric transform (no calc() or layout thrashing)
        const y = delta * 76 + Math.sign(delta) * Math.pow(abs, 1.12) * 8 - 11;
        const scale = clamp(1 - abs * 0.012, 0.88, 1.0);
        const opacity = abs <= 5.0 ? 1 : Math.max(0, 1 - (abs - 5.0) / 1.4);

        el.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(2);
        el.style.zIndex = String(Math.round(100 - abs * 10));
        el.style.pointerEvents = abs < 5.4 ? 'auto' : 'none';

        if (face) {
          // Only mutate top/bottom/transformOrigin when crossing center (prevents 60fps layout thrash!)
          if (abs < 0.08) {
            if (face.dataset.side !== 'c') {
              face.dataset.side = 'c';
              face.style.opacity = '0';
              face.style.transform = 'perspective(540px) rotateX(90deg)';
            }
          } else if (delta < 0) {
            if (face.dataset.side !== 't') {
              face.dataset.side = 't';
              face.style.transformOrigin = 'center top';
              face.style.top = '100%';
              face.style.bottom = 'auto';
            }
            const angle = clamp(-82 + abs * 14, -80, -34);
            face.style.transform = `perspective(540px) rotateX(${angle.toFixed(1)}deg)`;
            face.style.opacity = clamp((abs - 0.06) * 1.65, 0, 1).toFixed(2);
          } else {
            if (face.dataset.side !== 'b') {
              face.dataset.side = 'b';
              face.style.transformOrigin = 'center bottom';
              face.style.bottom = '100%';
              face.style.top = 'auto';
            }
            const angle = clamp(82 - abs * 14, 34, 80);
            face.style.transform = `perspective(540px) rotateX(${angle.toFixed(1)}deg)`;
            face.style.opacity = clamp((abs - 0.06) * 1.65, 0, 1).toFixed(2);
          }
        }
      }
    };

    paint(scrollCurrentRef.current);

    const tick = (now) => {
      const dt = clamp((now - lastFrameTime) / 16.6667, 0.25, 2.5);
      lastFrameTime = now;

      if (!isDraggingRef.current) {
        const nextRaw = scrollTargetRef.current + velocityRef.current * dt;
        if (Math.abs(velocityRef.current) > 0.0012) {
          scrollTargetRef.current = nextRaw;
          // Extra edge friction when momentum pushes past top/bottom boundary
          if (scrollTargetRef.current < 0 || scrollTargetRef.current > maxIdx) {
            velocityRef.current *= Math.pow(0.58, dt);
            const bound = scrollTargetRef.current < 0 ? 0 : maxIdx;
            scrollTargetRef.current += (bound - scrollTargetRef.current) * (1 - Math.pow(1 - 0.18, dt));
          } else {
            velocityRef.current *= Math.pow(0.91, dt);
          }
        } else {
          velocityRef.current = 0;
          // Smooth spring snap back from rubber-band edge or between sleeves
          const snapped = clamp(Math.round(scrollTargetRef.current), 0, maxIdx);
          const outOfBounds = scrollTargetRef.current < 0 || scrollTargetRef.current > maxIdx;
          const baseStiff = outOfBounds ? 0.2 : 0.15;
          const k = 1 - Math.pow(1 - baseStiff, dt);
          scrollTargetRef.current += (snapped - scrollTargetRef.current) * k;
          if (Math.abs(snapped - scrollTargetRef.current) < 0.001) {
            scrollTargetRef.current = snapped;
          }
        }
      }

      // Asymptotic iOS-style rubber-band resistance past 0 or maxIdx
      let visualTarget = scrollTargetRef.current;
      if (visualTarget < 0) {
        const abs = Math.abs(visualTarget);
        visualTarget = -(1 - 1 / (abs * 0.55 / 1.25 + 1)) * 1.25;
      } else if (visualTarget > maxIdx) {
        const abs = visualTarget - maxIdx;
        visualTarget = maxIdx + (1 - 1 / (abs * 0.55 / 1.25 + 1)) * 1.25;
      }

      const diff = visualTarget - scrollCurrentRef.current;
      if (Math.abs(diff) > 0.0005) {
        const lerpK = 1 - Math.pow(1 - 0.24, dt);
        scrollCurrentRef.current += diff * lerpK;
        paint(scrollCurrentRef.current);
      } else if (scrollCurrentRef.current !== visualTarget) {
        scrollCurrentRef.current = visualTarget;
        paint(scrollCurrentRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [stage, crateTracks]);

  // Native smooth touch & wheel scrolling for 3D crate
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
      // Start drag cleanly from current visual position so out-of-bounds never jumps
      scrollTargetRef.current = clamp(scrollCurrentRef.current, -1.25, maxIdx + 1.25);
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

      const deltaIdx = dy / 68;
      scrollTargetRef.current = clamp(scrollTargetRef.current + deltaIdx, -3.5, maxIdx + 3.5);
      const instVel = clamp((deltaIdx / dt) * 16.67, -0.58, 0.58);
      velocityRef.current = velocityRef.current * 0.35 + instVel * 0.65;
    };

    const onTouchEnd = () => {
      isDraggingRef.current = false;
      // Zero momentum if finger paused before lifting so it doesn't randomly shoot
      if (performance.now() - touchTimeRef.current > 80) {
        velocityRef.current = 0;
      }
      touchYRef.current = null;
    };

    const onWheel = (e) => {
      e.preventDefault();
      const step = e.deltaY / 130;
      velocityRef.current = clamp(step * 0.24, -0.28, 0.28);
      scrollTargetRef.current = clamp(scrollTargetRef.current + step * 0.72, -2.2, maxIdx + 2.2);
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

  const handleRecordPick = (track, idx, e) => {
    if (movedDistRef.current > 14 || stage !== 'crate') return;

    // Brief tactile tap ripple like video
    const rect = crateStageRef.current?.getBoundingClientRect();
    if (rect && e) {
      setTapRing({ x: e.clientX - rect.left, y: e.clientY - rect.top, id: Date.now() });
    }

    try {
      navigator.vibrate?.(12);
    } catch {}

    // Play immediately when tapped at ANY position in the rack
    velocityRef.current = 0;
    setPickedIdx(idx);
    setStage('isolating');
    onSelectTrack?.(track, true);
    setTonearmEngaged(true);

    if (isolateTimerRef.current) clearTimeout(isolateTimerRef.current);
    isolateTimerRef.current = setTimeout(() => {
      setStage('turntable');
      setPickedIdx(-1);
    }, 480);
  };

  // ── Interactive Tonearm Drag/Tap ──
  const tonearmRef = useRef(null);
  const armDragStartXRef = useRef(null);
  const armAngleRef = useRef(tonearmEngaged ? 26 : 0);

  useEffect(() => {
    const nextAngle = tonearmEngaged ? 26 : 0;
    armAngleRef.current = nextAngle;
    if (tonearmRef.current) {
      tonearmRef.current.style.transition = 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)';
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
    const dx = armDragStartXRef.current - e.clientX;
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
    dismissStylusHint();

    if (tonearmRef.current) {
      tonearmRef.current.style.transition = 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)';
      tonearmRef.current.style.transform = `rotate(${shouldEngage ? 26 : 0}deg)`;
    }

    if (shouldEngage !== Boolean(isPlaying)) {
      onTogglePlay?.();
    }
  };

  const title = currentTrack?.title || 'Select a record';
  const cover = getSafeTrackCover(currentTrack?.cover || currentTrack?.coverUrl);

  return (
    <div className={`mah-root ${isSearchOpen || isLangOpen ? 'is-search-open' : ''}`}>
      {/* Atmospheric blurry vision background synced to active record cover */}
      <div
        ref={ambientBgRef}
        className="mah-ambient-blur-bg"
        style={{ backgroundImage: `url("${cover}")` }}
        aria-hidden="true"
      />
      <div className="mah-ambient-vignette" aria-hidden="true" />

      {/* Focus blur backdrop when search or language menu is open */}
      <div
        className={`mah-search-backdrop ${isSearchOpen || isLangOpen ? 'is-open' : ''}`}
        onClick={() => {
          setIsSearchOpen(false);
          setIsLangOpen(false);
          setSearchQuery('');
        }}
        aria-hidden="true"
      />

      {/* Minimal top chrome floating over full-screen rack */}
      <div className="mah-topbar">
        <button
          type="button"
          className={`mah-top-btn ${isSearchOpen ? 'is-hidden' : ''}`}
          onClick={() => {
            setIsLangOpen(false);
            onOpenSceneModal?.();
          }}
          aria-label="Switch scene"
        >
          <ChevronDown size={22} strokeWidth={2} />
        </button>

        {/* Center Language trigger + 60fps staggered pill menu */}
        <div className={`mah-lang-wrap ${isSearchOpen ? 'is-hidden' : ''}`}>
          <button
            type="button"
            className={`mah-lang-trigger ${isLangOpen ? 'is-open' : ''}`}
            onClick={() => setIsLangOpen((v) => !v)}
            aria-expanded={isLangOpen}
            aria-label="Filter by language"
          >
            <span>{!selectedLang || selectedLang === 'All' ? 'Language' : selectedLang}</span>
          </button>

          <div className={`mah-lang-menu ${isLangOpen ? 'is-open' : ''}`} aria-hidden={!isLangOpen}>
            {LANG_OPTIONS.map((lang, i) => {
              const isActive = selectedLang === lang;
              const isPulsing = pulsingLang === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  className={`mah-lang-option ${isActive ? 'is-active' : ''} ${isPulsing ? 'is-pulsing' : ''}`}
                  style={{
                    transitionDelay: isPulsing
                      ? '0ms'
                      : isLangOpen
                        ? `${i * 42}ms`
                        : `${(LANG_OPTIONS.length - 1 - i) * 24}ms`,
                  }}
                  tabIndex={isLangOpen ? 0 : -1}
                  onClick={() => handleSelectLanguageOption(lang)}
                >
                  <span className="mah-lang-option-label">{lang}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`mah-search-expand ${isSearchOpen ? 'is-open' : ''}`}
          onClick={() => {
            if (!isSearchOpen) {
              setIsLangOpen(false);
              setIsSearchOpen(true);
            }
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
          <span className="mah-search-lead-btn" aria-hidden="true">
            <Search size={19} strokeWidth={2.2} className="mah-search-lead-icon" />
          </span>
          <input
            ref={searchInputRef}
            type="text"
            className="mah-search-input"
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
            className="mah-search-close-btn"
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

        <div
          className={`mah-search-dropdown ${isSearchOpen ? 'is-open' : ''}`}
          aria-hidden={!isSearchOpen}
        >
          {matchedPlaylists.map((pl) => (
            <button
              key={`pl-${pl.id}`}
              type="button"
              className="mah-search-item"
              onClick={() => {
                if (pl.firstTrack) handlePickSearchTrack(pl.firstTrack);
              }}
              tabIndex={isSearchOpen ? 0 : -1}
            >
              <img
                src={getSafeTrackCover(pl.cover)}
                alt=""
                className="mah-search-thumb"
                onLoad={handleTrackCoverLoad}
                onError={handleTrackCoverError}
              />
              <span className="mah-search-meta">
                <span className="mah-search-title">{pl.name}</span>
                <span className="mah-search-artist">Playlist • {pl.count} songs</span>
              </span>
            </button>
          ))}
          {searchResults.length === 0 && matchedPlaylists.length === 0 ? (
            <div className="mah-search-empty">No matching songs or playlists</div>
          ) : (
            searchResults.map((track) => (
              <button
                key={track.id}
                type="button"
                className={`mah-search-item ${track.id === currentTrack?.id ? 'is-current' : ''}`}
                onClick={() => handlePickSearchTrack(track)}
                tabIndex={isSearchOpen ? 0 : -1}
              >
                <img
                  src={getSafeTrackCover(track.cover || track.coverUrl)}
                  alt=""
                  className="mah-search-thumb"
                  onLoad={handleTrackCoverLoad}
                  onError={handleTrackCoverError}
                />
                <span className="mah-search-meta">
                  <span className="mah-search-title">{track.title}</span>
                  <span className="mah-search-artist">{track.artist}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>

      {stage !== 'turntable' ? (
        /* ── STAGE 1: Exact 3D Perspective Vinyl Record Crate ── */
        <div className={`mah-crate-view ${stage === 'isolating' ? 'is-isolating' : ''}`}>
          <div ref={crateStageRef} className="mah-crate-stage">
            {tapRing && (
              <span
                key={tapRing.id}
                className="mah-tap-ripple"
                style={{ left: tapRing.x, top: tapRing.y }}
                aria-hidden="true"
              />
            )}

            <div className="mah-crate-perspective">
              {crateTracks.map((track, idx) => {
                const spine = getSpineColors(track, idx);
                const isPicked = stage === 'isolating' && idx === pickedIdx;
                return (
                  <div
                    key={track.id || idx}
                    ref={(el) => {
                      cardRefs.current[idx] = el;
                    }}
                    className={`mah-sleeve ${isPicked ? 'is-picked' : ''} ${stage === 'isolating' && !isPicked ? 'is-fade-away' : ''}`}
                    onClick={(e) => handleRecordPick(track, idx, e)}
                  >
                    {/* Color-matched horizontal spine edge */}
                    <div
                      className="mah-sleeve-spine"
                      style={{ backgroundColor: spine.bg, color: spine.fg }}
                    >
                      <span className="mah-spine-title">{track.title}</span>
                      <span className="mah-spine-artist" style={{ color: spine.sub }}>
                        {track.artist}
                      </span>
                    </div>

                    {/* True 3D perspective album cover face projecting from the spine */}
                    <div
                      ref={(el) => {
                        faceRefs.current[idx] = el;
                      }}
                      className="mah-sleeve-face"
                      style={{ backgroundColor: spine.bg }}
                    >
                      <img
                        src={getSafeTrackCover(track.cover || track.coverUrl)}
                        alt={track.title}
                        loading="lazy"
                        decoding="async"
                        onLoad={handleTrackCoverLoad}
                        onError={handleTrackCoverError}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mah-crate-footer">
            <p className="mah-hero-copy">
              Your music, reimagined as records. Pick an album to start.
            </p>
          </div>
        </div>
      ) : (
        /* ── STAGE 2: Exact Glossy Vinyl Turntable & Interactive Tonearm ── */
        <div className="mah-turntable-view">
          <div className="mah-deck-stage">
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
                  {!tonearmEngaged && showStylusHint && <span className="mah-stylus-ring" />}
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
                <p className="mah-hero-copy">
                  A fresh way to browse, play, and enjoy your music — all in After Hours.
                </p>
                <button
                  type="button"
                  className="mah-continue-btn"
                  onClick={() => setStage('crate')}
                >
                  Continue
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
