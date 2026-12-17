import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { LyricsSkeleton } from './LoadingSkeletons';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import {
  Home,
  Star,
  Camera,
  Briefcase,
  BarChart2,
  Grid,
  SlidersHorizontal,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Heart,
  Bell,
  Bookmark,
  Sparkles,
  Clock,
  RotateCw,
  Globe,
  Info,
  Hand,
  Volume2,
  Volume1,
  VolumeX,
  ThumbsUp,
  Speaker,
  Headphones,
  Mic2,
  Music,
  Check,
  X,
  Quote,
  Search,
  Plus
} from 'lucide-react';
import { getRandomDeadPoetsQuote } from '../data/deadPoetsQuotes';
import { VoiceControlUI } from '../voice/VoiceControlUI';
import { subscribeRealtimeListeners, updateRealtimePresencePlaying } from '../utils/realtimeListeners';
import { subscribeRealtimeTrackLikes, toggleRealtimeTrackLike } from '../utils/realtimeTrackLikes';
import AdminBackgroundGalleryModal from './AdminBackgroundGalleryModal';
import StudioThemePaletteModal from './StudioThemePaletteModal';
import StudioNotificationsDropdown from './StudioNotificationsDropdown';
import { STUDIO_THEMES, getSavedStudioTheme, saveStudioTheme, getIsAutoThemeEnabled, setIsAutoThemeEnabled } from '../data/studioThemes';
import { LANGUAGES, isGhazalLanguage, isCountryLanguage, isRabindraSangeetLanguage, isTrackInLanguages } from '../data/tracks';
import { extractThemeFromImage, generateThemeFromHex } from '../utils/themeExtractor';
import { pickVibeMatchedStudioBackground } from '../utils/vibeWallpaperMatcher';
import {
  ANONYMOUS_AVATARS,
  ANON_AVATAR_STORAGE_KEY,
  getLocalCustomAnonAvatars,
  saveCustomAnonAvatars,
  subscribeCustomAnonAvatars,
  compressAvatarImageFile,
  getVibeMatchedAnonymousAvatar
} from '../utils/anonymousAvatars';
import { FallingLeaves } from 'falling-leaves/react';
import { fetchLyrics, getLyricOffset } from '../utils/lyricsService';
import { ytEngine } from '../utils/youtubePlayer';
import { playClickSound, playPeacefulLikeSound } from '../utils/audioSynth';
import {
  getStudioBackgrounds,
  saveStudioBackgrounds,
  resetStudioBackgroundsToDefaults,
  DEFAULT_STUDIO_PHOTOS,
  subscribeStudioBackgrounds,
  setActiveStudioBackgroundIndex,
  saveActiveStudioVisual,
  getActiveStudioVisual,
  deduplicateBackgrounds,
  getVisualCanonicalKey,
  removeStudioBackground,
  markStudioVisualDeleted,
  getStudioWallpaperThumbUrl,
  getStudioWallpaperOptimizedUrl,
  resolveCloudVisualUrl
} from '../utils/studioBackgroundsDB';
import { isLiveVisual } from '../utils/publicScenesDB';
import { getUnreadStudioNotificationCount, addStudioNotification } from '../utils/studioNotificationsDB';
import { checkIsAdmin } from '../utils/userModel';
import audioEngine from '../utils/audioEngine';
import {
  getLocalUserPlaylists,
  loadUserPlaylists,
  getLocalUserPersonalSongIds,
  loadUserPersonalSongIds
} from '../utils/userPlaylistsDB';
import { getUnifiedMusiclyPlaylists } from '../utils/publicPlaylistsDB';

const STUDIO_GENRES = [
  {
    name: 'Lo-Fi',
    image: '/assets/images/lofi_scene.jpg',
    accent: '#f4a000',
    subtitle: 'Chill Beats'
  },
  {
    name: 'Indie',
    image: 'https://images.unsplash.com/photo-1510784722466-f2aa9c52fff6?w=1200&auto=format&fit=crop&q=85',
    accent: '#38ef7d',
    subtitle: 'Acoustic & Warm'
  },
  {
    name: 'Retro',
    image: '/assets/images/retro_scene.jpg',
    accent: '#ff7675',
    subtitle: 'Golden Classics'
  },
  {
    name: 'Synthwave',
    image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=1200&auto=format&fit=crop&q=85',
    accent: '#e056fd',
    subtitle: 'Neon Night'
  },
  {
    name: 'Ghazal',
    image: '/assets/images/ghazals_bg.png',
    accent: '#f39c12',
    subtitle: 'Poetic Soul'
  },
  {
    name: 'Country',
    image: '/assets/images/country_scene.jpg',
    accent: '#e67e22',
    subtitle: 'Acoustic Americana'
  },
  {
    name: 'Rabindra Sangeet',
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=85',
    accent: '#1abc9c',
    subtitle: 'Tagore Melodies'
  },
  {
    name: 'Peace',
    image: '/assets/images/peace_scene.jpg',
    accent: '#1dd1a1',
    subtitle: 'Calm Sanctuary'
  },
  {
    name: 'Chill/Sleep',
    image: '/assets/images/chill_sleep_scene.jpg',
    accent: '#54a0ff',
    subtitle: 'Deep Slumber'
  }
];

// 🔊 Edge Vertical Volume Slider Component ("from below")
function EdgeVolumeSlider({ volume = 0.85, onVolumeChange, accentColor = '#f4a000' }) {
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const trackRef = useRef(null);
  const [prevNonZeroVolume, setPrevNonZeroVolume] = useState(0.8);

  const safeVolume = typeof volume === 'number' && !isNaN(volume) ? Math.max(0, Math.min(1, volume)) : 0.85;

  const updateVolumeFromPointer = useCallback((clientY) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const fromBottom = rect.bottom - clientY;
    const fraction = fromBottom / rect.height;
    const clamped = Math.max(0, Math.min(1, fraction));
    const rounded = Math.round(clamped * 100) / 100;
    if (onVolumeChange) {
      onVolumeChange(rounded);
    }
  }, [onVolumeChange]);

  const handlePointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    updateVolumeFromPointer(e.clientY);
  };

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e) => {
      e.preventDefault();
      updateVolumeFromPointer(e.clientY);
    };

    const handlePointerUp = (e) => {
      e.preventDefault();
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging, updateVolumeFromPointer]);

  const handleWheel = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 0.05 : -0.05;
    const next = Math.max(0, Math.min(1, Math.round((safeVolume + delta) * 100) / 100));
    if (onVolumeChange) onVolumeChange(next);
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    if (!onVolumeChange) return;
    if (safeVolume > 0) {
      setPrevNonZeroVolume(safeVolume);
      onVolumeChange(0);
    } else {
      onVolumeChange(prevNonZeroVolume || 0.8);
    }
  };

  const volumePercent = Math.round(safeVolume * 100);
  // Track height is 130px, thumb height is 30px => available travel range is 100px.
  // bottom offset is safeVolume * 100px:
  const thumbBottomPx = Math.round(safeVolume * 100);

  return (
    <div
      className={`ref-edge-volume-slider ${isHovered || isDragging ? 'is-active' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onWheel={handleWheel}
      aria-label="Volume Slider"
      role="slider"
      aria-valuenow={volumePercent}
      aria-valuemin="0"
      aria-valuemax="100"
    >
      <div
        ref={trackRef}
        className="ref-edge-volume-track"
        onPointerDown={handlePointerDown}
      >
        <div className="ref-edge-volume-groove">
          <div
            className="ref-edge-volume-fill"
            style={{
              height: `${volumePercent}%`,
              background: `linear-gradient(to top, ${accentColor}, #ffffff)`
            }}
          />
        </div>

        {/* Small Box Notch Handle */}
        <div
          className="ref-edge-volume-thumb"
          style={{
            bottom: `${thumbBottomPx}px`,
            background: accentColor,
            boxShadow: `0 0 12px ${accentColor}, 0 0 3px #ffffff`
          }}
        >
          <div className="ref-edge-volume-thumb-dot" />
        </div>
      </div>
    </div>
  );
}

export default function MinimalStudioScene({
  currentScene,
  allTracks = [],
  activePlaylist = [],
  upcomingNextTrack = null,
  upcomingPrevTrack = null,
  currentTrack,
  isPlaying,
  currentTime = 0,
  duration = 180,
  volume = 0.85,
  onVolumeChange,
  onSeek,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  onSelectTrack,
  selectedGenre,
  onSelectGenre,
  selectedLanguage,
  selectedLanguages = [],
  onSelectLanguage,
  onOpenSceneModal,
  onOpenPlaylistDrawer,
  onOpenSearch,
  onOpenAmbient,
  onOpenAudioSettings,
  activeAmbientCount = 0,
  onOpenAuthModal,
  user,
  isAdmin = false,
  isAirControlsActive = false,
  onOpenAirControls,
  voiceManager,
  favorites = [],
  onToggleFavorite,
  onClose,
  onOpenAboutUs,
  audioElement,
  audioOutputMode = 'speaker',
  onToggleAudioOutputMode,
  customQueue = [],
  onSetCustomQueue,
  publicPlaylists = [],
  backdropImage = null,
  activePlayingPlaylistId = null,
  onSetActivePlayingPlaylistId = null
}) {
  const isUserAdmin = Boolean(
    isAdmin ||
    checkIsAdmin(user) ||
    (user?.email && user.email.toLowerCase() === 'tripambiswas007@gmail.com') ||
    (typeof window !== 'undefined' && (
      localStorage.getItem('musicly_user_role') === 'admin' ||
      localStorage.getItem('musicly_admin_mode') === 'true'
    ))
  );

  // Active Atmosphere Color Theme (defaults to auto background-adaptive or saved preference)
  const [currentTheme, setCurrentTheme] = useState(() => getSavedStudioTheme());
  const [isAutoTheme, setIsAutoTheme] = useState(() => getIsAutoThemeEnabled());
  const [autoTheme, setAutoTheme] = useState(null);
  const [autoThemeUrl, setAutoThemeUrl] = useState('');
  const [isForestVisualMatched, setIsForestVisualMatched] = useState(false);
  const bgVisualRef = useRef(null);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(() => getUnreadStudioNotificationCount());

  // Live Studio Clock & Calendar Year
  const [studioTime, setStudioTime] = useState(() => new Date());
  const [is24Hour, setIs24Hour] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setStudioTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleNotifSync = () => {
      setUnreadNotifCount(getUnreadStudioNotificationCount());
    };
    window.addEventListener('musicly:studio-notification-change', handleNotifSync);
    return () => window.removeEventListener('musicly:studio-notification-change', handleNotifSync);
  }, []);

  // Background gallery state initialized from localStorage/defaults
  const [studioBackgrounds, setStudioBackgrounds] = useState(() => {
    try {
      const local = localStorage.getItem('musicly_studio_bg_gallery');
      if (local) {
        const parsed = JSON.parse(local);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = deduplicateBackgrounds(parsed).filter((item) => {
            const u = typeof item === 'string' ? item : (item?.url || '');
            return u && !u.startsWith('data_ref:');
          });
          if (valid.length > 0) return valid;
        }
      }
    } catch (e) { }
    return DEFAULT_STUDIO_PHOTOS;
  });
  const studioBackgroundsRef = useRef(studioBackgrounds);
  studioBackgroundsRef.current = studioBackgrounds;

  // Dedicated permanent active visual URL state (persists directly across reloads, cloud sync, and tracks)
  // Never store a `data_ref:` placeholder as an active visual URL; resolve the real data URL from IndexedDB instead.
  const [activeVisualUrl, setActiveVisualUrl] = useState(() => {
    try {
      const saved = localStorage.getItem('musicly_active_studio_bg_url');
      if (saved && !saved.startsWith('data_ref:')) return saved;
    } catch { }
    return null;
  });

  // Ensure active visual is also loaded from IndexedDB on startup (handles large data/video URLs)
  useEffect(() => {
    getActiveStudioVisual().then((savedUrl) => {
      if (savedUrl && !savedUrl.startsWith('data_ref:')) {
        setActiveVisualUrl((prev) => (!prev || prev.startsWith('data_ref:')) ? savedUrl : prev);
      }
    }).catch(() => { });
  }, []);

  const [mediaPhotoIndex, setMediaPhotoIndex] = useState(() => {
    try {
      const activeUrl = localStorage.getItem('musicly_active_studio_bg_url');
      const saved = localStorage.getItem('musicly_studio_bg_index');
      if (saved !== null) return parseInt(saved, 10) || 0;
    } catch (e) { }
    return 0;
  });

  const updateMediaPhotoIndex = useCallback((updater, activeUrlOverride = null) => {
    setMediaPhotoIndex((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      let urlToSave = activeUrlOverride;
      if (!urlToSave && Array.isArray(studioBackgrounds) && studioBackgrounds[next]) {
        const item = studioBackgrounds[next];
        urlToSave = typeof item === 'string' ? item : (item?.url || '');
      }
      try {
        localStorage.setItem('musicly_studio_bg_index', String(next));
        if (urlToSave) {
          if (!urlToSave.startsWith('data:') || urlToSave.length < 50000) {
            localStorage.setItem('musicly_active_studio_bg_url', urlToSave);
          } else {
            localStorage.setItem('musicly_active_studio_bg_url', `data_ref:${next}`);
          }
          localStorage.setItem('musicly_studio_bg_updated_at', String(Date.now()));
        }
      } catch (e) { }

      if (urlToSave) {
        setActiveVisualUrl(urlToSave);
        saveActiveStudioVisual(urlToSave);
      }
      try {
        setActiveStudioBackgroundIndex(next, urlToSave);
      } catch { }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('musicly_studio_bg_updated', {
          detail: { activeIndex: next, activeUrl: urlToSave }
        }));
      }

      return next;
    });
  }, [studioBackgrounds]);

  // Load persisted background visuals from IndexedDB and sync with cloud and local events in real time
  useEffect(() => {
    let isMounted = true;
    const reload = () => {
      getStudioBackgrounds().then((bgs) => {
        if (isMounted && Array.isArray(bgs) && bgs.length > 0) {
          const prevCustom = (studioBackgroundsRef.current || []).filter((item) => {
            if (!item) return false;
            const u = typeof item === 'string' ? item : (item?.url || '');
            if (!u || u.startsWith('data_ref:')) return false;
            const id = typeof item === 'string' ? '' : (item?.id || '');
            return item.isCustom === true || id.startsWith('bg-') || id.startsWith('custom-') || u.startsWith('data:') || item.type === 'video' || isLiveVisual(u);
          });
          const deduped = deduplicateBackgrounds([...prevCustom, ...bgs]);
          setStudioBackgrounds(deduped);
          try {
            const activeUrl = localStorage.getItem('musicly_active_studio_bg_url');
            if (activeUrl && !activeUrl.startsWith('data_ref:')) {
              setActiveVisualUrl((prev) => (!prev || prev.startsWith('data_ref:')) ? activeUrl : prev);
              const foundIdx = deduped.findIndex(item => {
                const u = typeof item === 'string' ? item : (item?.url || '');
                return u === activeUrl;
              });
              if (foundIdx >= 0) {
                setMediaPhotoIndex(foundIdx);
                return;
              }
            }
            const savedIdx = localStorage.getItem('musicly_studio_bg_index');
            const parsedIdx = activeUrl?.startsWith('data_ref:')
              ? (parseInt(activeUrl.split(':')[1], 10) || 0)
              : (savedIdx !== null ? (parseInt(savedIdx, 10) || 0) : 0);
            if (isMounted) {
              setMediaPhotoIndex(parsedIdx);
              if (activeUrl?.startsWith('data_ref:') && deduped[parsedIdx]) {
                const resolvedItem = deduped[parsedIdx];
                const resolvedUrl = typeof resolvedItem === 'string' ? resolvedItem : (resolvedItem?.url || '');
                if (resolvedUrl && !resolvedUrl.startsWith('data_ref:')) {
                  setActiveVisualUrl((prev) => (!prev || prev.startsWith('data_ref:')) ? resolvedUrl : prev);
                }
              }
            }
          } catch (e) { }
        }
      }).catch(() => { });
    };

    reload();
    window.addEventListener('musicly_studio_bg_updated', reload);

    // Cross-device cloud sync: listen in real time for any background or active visual changes
    const unsubCloud = subscribeStudioBackgrounds(({ backgrounds, activeIndex, activeUrl }) => {
      if (!isMounted) return;
      if (Array.isArray(backgrounds) && backgrounds.length > 0) {
        setStudioBackgrounds((prev) => {
          const prevCustom = (prev || []).filter((item) => {
            if (!item) return false;
            const u = typeof item === 'string' ? item : (item?.url || '');
            if (!u || u.startsWith('data_ref:')) return false;
            const id = typeof item === 'string' ? '' : (item?.id || '');
            return item.isCustom === true || id.startsWith('bg-') || id.startsWith('custom-') || u.startsWith('data:') || item.type === 'video' || isLiveVisual(u);
          });
          const merged = deduplicateBackgrounds([...prevCustom, ...backgrounds]);
          if (activeUrl && !activeUrl.startsWith('data_ref:')) {
            setActiveVisualUrl(activeUrl);
            const foundIdx = merged.findIndex(b => {
              const u = typeof b === 'string' ? b : (b?.url || '');
              return u === activeUrl;
            });
            if (foundIdx >= 0) {
              setMediaPhotoIndex(foundIdx);
            }
          }
          return merged;
        });
        if (activeUrl && !activeUrl.startsWith('data_ref:')) return;
      }
      if (activeUrl && !activeUrl.startsWith('data_ref:')) {
        setActiveVisualUrl(activeUrl);
        setStudioBackgrounds((prev) => {
          const foundIdx = prev.findIndex(b => {
            const u = typeof b === 'string' ? b : (b?.url || '');
            return u === activeUrl;
          });
          if (foundIdx >= 0) {
            setMediaPhotoIndex(foundIdx);
          }
          return prev;
        });
      }
      if (typeof activeIndex === 'number') {
        setMediaPhotoIndex(activeIndex);
      }
    });

    return () => {
      isMounted = false;
      window.removeEventListener('musicly_studio_bg_updated', reload);
      if (unsubCloud) unsubCloud();
    };
  }, []);

  const currentStudioBgUrl = useMemo(() => {
    // 1. If an active studio visual URL is chosen (and not a data_ref placeholder), use it
    if (activeVisualUrl && !activeVisualUrl.startsWith('data_ref:')) {
      return activeVisualUrl;
    }

    try {
      const activeSavedUrl = localStorage.getItem('musicly_active_studio_bg_url');
      if (activeSavedUrl && !activeSavedUrl.startsWith('data_ref:')) return activeSavedUrl;
    } catch { }

    // 2. Otherwise use the safe index in studioBackgrounds
    if (Array.isArray(studioBackgrounds) && studioBackgrounds.length > 0) {
      const safeIdx = mediaPhotoIndex % studioBackgrounds.length;
      const item = studioBackgrounds[safeIdx];
      return typeof item === 'string' ? item : (item?.url || '/assets/images/zenitsu_clean_wallpaper.jpg');
    }

    return '/assets/images/zenitsu_clean_wallpaper.jpg';
  }, [activeVisualUrl, studioBackgrounds, mediaPhotoIndex]);

  // Detect ONLY the misty sunlit autumn forest wallpaper (live video or image) by clean filename/title or strict HSL green-forest signature
  const evaluateForestVisual = useCallback((mediaEl) => {
    if (!currentStudioBgUrl) {
      setIsForestVisualMatched(false);
      return;
    }
    const activeItem = Array.isArray(studioBackgroundsRef.current)
      ? studioBackgroundsRef.current.find((b) => (typeof b === 'string' ? b : b?.url) === currentStudioBgUrl)
      : null;
    const urlPathOnly = currentStudioBgUrl.startsWith('data:')
      ? ''
      : currentStudioBgUrl.split('?')[0].split('/').pop() || '';
    const labelText = `${activeItem?.id || ''} ${activeItem?.title || ''} ${decodeURIComponent(urlPathOnly)}`;

    if (/statue|gojo|luffy|batman|shelby|zenitsu|knight|cat|classroom|route|astronaut|crown|black[\s_-]*hole|interstellar|galaxy|nebula|cosmos|space|eclipse|void/i.test(labelText)) {
      setIsForestVisualMatched(false);
      return;
    }
    if (/forest|mist|autumn|leaves|pine|woods|foliage|canopy|glade/i.test(labelText)) {
      setIsForestVisualMatched(true);
      return;
    }
    if (!mediaEl) {
      setIsForestVisualMatched(false);
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(mediaEl, 0, 0, 16, 16);
      const { data } = ctx.getImageData(0, 0, 16, 16);
      let forestPixels = 0;
      const total = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] / 255;
        const g = data[i + 1] / 255;
        const b = data[i + 2] / 255;
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const d = max - min;
        if (max < 0.08 || d < 0.04) continue;
        const sat = d / max;
        if (sat < 0.15) continue;

        let hue = 0;
        if (max === g) {
          hue = ((b - r) / d + 2) * 60;
        } else if (max === r) {
          hue = (((g - b) / d) % 6) * 60;
        } else {
          hue = ((r - g) / d + 4) * 60;
        }
        if (hue < 0) hue += 360;

        // Strictly coniferous/forest green hue range (75°–155°), excludes cyan/blue (>=165°) and brown/orange (<=55°)
        if (hue >= 75 && hue <= 155) {
          forestPixels++;
        }
      }
      setIsForestVisualMatched(forestPixels / total >= 0.25);
    } catch {
      setIsForestVisualMatched(false);
    }
  }, [currentStudioBgUrl]);

  useEffect(() => {
    setIsForestVisualMatched(false);
    const activeItem = Array.isArray(studioBackgroundsRef.current)
      ? studioBackgroundsRef.current.find((b) => (typeof b === 'string' ? b : b?.url) === currentStudioBgUrl)
      : null;
    const urlPathOnly = !currentStudioBgUrl || currentStudioBgUrl.startsWith('data:')
      ? ''
      : currentStudioBgUrl.split('?')[0].split('/').pop() || '';
    const labelText = `${activeItem?.id || ''} ${activeItem?.title || ''} ${decodeURIComponent(urlPathOnly)}`;
    if (
      /forest|mist|autumn|leaves|pine|woods|foliage|canopy|glade/i.test(labelText) &&
      !/black[\s_-]*hole|interstellar|galaxy|nebula|cosmos|space/i.test(labelText)
    ) {
      setIsForestVisualMatched(true);
      return;
    }
    const el = bgVisualRef.current;
    if (el && ((el.tagName === 'IMG' && el.complete && el.naturalWidth > 0) || (el.tagName === 'VIDEO' && el.readyState >= 2))) {
      evaluateForestVisual(el);
    }
  }, [currentStudioBgUrl, evaluateForestVisual]);

  const showFallingLeaves = isForestVisualMatched;

  // Automatically apply the Nordic Pine theme in Auto mode whenever this misty forest wallpaper is active
  useEffect(() => {
    if (!isForestVisualMatched) return;
    const nordicPine = STUDIO_THEMES.find((t) => t.id === 'nordic_pine');
    if (!nordicPine) return;
    const autoNordic = {
      ...nordicPine,
      id: 'auto_from_bg',
      name: 'Nordic Pine (Auto)',
      isAuto: true,
      curatedId: 'nordic_pine'
    };
    setAutoTheme(autoNordic);
    setAutoThemeUrl(currentStudioBgUrl);
    setCurrentTheme(autoNordic);
    setIsAutoTheme(true);
    setIsAutoThemeEnabled(true);
    saveStudioTheme(autoNordic);
  }, [isForestVisualMatched, currentStudioBgUrl]);

  // Ensure any active custom/live wallpaper is permanently persisted in studioBackgrounds so switching away never loses it
  useEffect(() => {
    if (!currentStudioBgUrl || currentStudioBgUrl.startsWith('data_ref:')) return;
    const list = studioBackgroundsRef.current || [];
    const exists = list.some((item) => {
      const u = typeof item === 'string' ? item : (item?.url || '');
      return u === currentStudioBgUrl;
    });
    if (!exists) {
      const isVid = isLiveVisual(currentStudioBgUrl);
      const newEntry = {
        id: `custom-${Date.now()}`,
        url: currentStudioBgUrl,
        title: isVid ? 'Live Studio Wallpaper' : 'Custom Studio Visual',
        type: isVid ? 'video' : 'image',
        isCustom: true,
        is4K: true,
      };
      const next = deduplicateBackgrounds([newEntry, ...list]);
      studioBackgroundsRef.current = next;
      setStudioBackgrounds(next);
      saveStudioBackgrounds(next);
    }
  }, [currentStudioBgUrl]);

  // When the user plays something else (outside the country playlist), automatically clear country playlist state
  useEffect(() => {
    if (!activePlayingPlaylistId || !currentTrack) return;
    const isCountryPl = activePlayingPlaylistId === 'country_roots' || String(activePlayingPlaylistId).toLowerCase().includes('country');
    if (isCountryPl) {
      const isCountry = Boolean(
        (typeof currentTrack.genre === 'string' && currentTrack.genre.toLowerCase().includes('country')) ||
        (Array.isArray(currentTrack.genres) && currentTrack.genres.some(g => (g || '').toLowerCase().includes('country'))) ||
        (Array.isArray(currentTrack.sections) && currentTrack.sections.some(s => (s || '').toLowerCase().includes('country')))
      );
      if (!isCountry) {
        onSetActivePlayingPlaylistId?.(null);
        try {
          localStorage.removeItem('musicly_active_playlist_id');
        } catch { }
      }
    }
  }, [currentTrack, activePlayingPlaylistId, onSetActivePlayingPlaylistId]);

  // When user explicitly selects any curated or custom theme, manual selection is active
  const handleSelectTheme = useCallback((theme) => {
    setCurrentTheme(theme);
    setIsAutoTheme(false);
    setIsAutoThemeEnabled(false);
    saveStudioTheme(theme);
    setToastMsg(`Atmosphere: ${theme.name}`);
    setTimeout(() => setToastMsg(null), 2500);
    try {
      addStudioNotification({
        type: 'theme',
        title: 'New Color Atmosphere Applied',
        message: `"${theme.name}" 6-color merging blend palette is active in your studio.`,
        meta: { themeId: theme.id, themeName: theme.name, swatches: theme.swatches }
      });
    } catch (e) { }
  }, []);

  // Toggle dynamic background color auto-sync
  const handleToggleAutoTheme = useCallback((enabled) => {
    setIsAutoTheme(enabled);
    setIsAutoThemeEnabled(enabled);
    if (enabled) {
      if (autoTheme) {
        setCurrentTheme(autoTheme);
        saveStudioTheme(autoTheme);
      } else if (currentStudioBgUrl) {
        extractThemeFromImage(currentStudioBgUrl).then((extracted) => {
          if (extracted) {
            setAutoTheme(extracted);
            setCurrentTheme(extracted);
            saveStudioTheme(extracted);
          }
        });
      }
      setToastMsg('Atmosphere: Synced with Background');
    } else {
      setToastMsg('Auto-Sync Paused (Manual Theme Active)');
    }
    setTimeout(() => setToastMsg(null), 2500);
  }, [autoTheme, currentStudioBgUrl]);

  // Generate & apply custom theme from any color picker hex
  const handleSelectCustomHex = useCallback((hex) => {
    const customTheme = generateThemeFromHex(hex);
    setCurrentTheme(customTheme);
    setIsAutoTheme(false);
    setIsAutoThemeEnabled(false);
    saveStudioTheme(customTheme);
    setToastMsg(`Custom Atmosphere: ${hex.toUpperCase()}`);
    setTimeout(() => setToastMsg(null), 2500);
  }, []);

  // Theme CSS custom properties injected into the stage container
  const themeStyles = useMemo(() => {
    const s = currentTheme?.swatches || ['#09090B', '#18181B', '#27272A', '#3F3F46', '#A1A1AA', '#F4F4F5'];
    const accent = currentTheme?.accent || '#E4E4E7';
    const accentLight = currentTheme?.accentLight || '#FFFFFF';
    const accentDark = currentTheme?.accentDark || '#3F3F46';
    const accentRgb = currentTheme?.accentRgb || '228, 228, 231';
    const dockGrad = currentTheme?.dockGradient || 'linear-gradient(180deg, rgba(39, 39, 42, 0.90) 0%, rgba(24, 24, 27, 0.94) 50%, rgba(9, 9, 11, 0.98) 100%)';
    const dockBorder = currentTheme?.dockBorder || 'rgba(228, 228, 231, 0.32)';
    const dockShadow = currentTheme?.dockShadow || 'rgba(0, 0, 0, 0.60)';
    const pillBg = currentTheme?.pillBg || 'linear-gradient(180deg, rgba(39, 39, 42, 0.92) 0%, rgba(24, 24, 27, 0.96) 100%)';
    const pillBorder = currentTheme?.pillBorder || 'rgba(228, 228, 231, 0.30)';

    return {
      '--ref-s0': s[0],
      '--ref-s1': s[1],
      '--ref-s2': s[2],
      '--ref-s3': s[3],
      '--ref-s4': s[4],
      '--ref-s5': s[5],
      '--ref-accent': accent,
      '--ref-accent-light': accentLight,
      '--ref-accent-dark': accentDark,
      '--ref-accent-rgb': accentRgb,
      '--ref-accent-glow': `rgba(${accentRgb}, 0.7)`,
      '--ref-dock-grad': dockGrad,
      '--ref-dock-border': dockBorder,
      '--ref-dock-shadow': dockShadow,
      '--ref-pill-bg': pillBg,
      '--ref-pill-border': pillBorder,
      '--ref-blend-gadget-screen': `linear-gradient(135deg, ${s[5]} 0%, ${s[4]} 32%, ${s[3]} 68%, ${s[2]} 100%)`,
      '--ref-blend-gadget-bezel': `linear-gradient(165deg, ${s[2]} 0%, ${s[1]} 55%, ${s[0]} 100%)`,
      '--ref-blend-gadget-text': s[0],
      '--ref-blend-active-pill': `linear-gradient(135deg, ${s[5]} 0%, ${s[4]} 48%, ${s[3]} 100%)`,
      '--ref-blend-btn': `linear-gradient(135deg, ${s[5]} 0%, ${s[4]} 45%, ${s[3]} 85%, ${s[2]} 100%)`,
      '--ref-btn-shadow': `0 8px 24px -2px ${s[3]}b3, 0 4px 12px ${s[4]}80`,
      '--ref-blend-gauge': `conic-gradient(from 200deg at 50% 50%, ${s[1]} 0deg, ${s[2]} 60deg, ${s[3]} 135deg, ${s[4]} 215deg, ${s[5]} 285deg, ${s[4]} 330deg, ${s[2]} 360deg)`,
      '--ref-blend-ambient': `radial-gradient(ellipse 70% 60% at 85% 15%, ${s[4]}38 0%, transparent 65%), radial-gradient(ellipse 75% 65% at 15% 85%, ${s[3]}30 0%, transparent 60%), radial-gradient(circle at 50% 50%, ${s[1]}70 0%, ${s[0]} 100%)`,
      '--ref-ambient-glow-1': currentTheme?.ambientGlow1 || 'rgba(161, 161, 170, 0.35)',
      '--ref-ambient-glow-2': currentTheme?.ambientGlow2 || 'rgba(24, 24, 27, 0.70)'
    };
  }, [currentTheme]);

  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [activeSidebarTab, setActiveSidebarTab] = useState('home');
  const [isSaved, setIsSaved] = useState(false);
  const [isRated, setIsRated] = useState(false);
  const [isThumbsUp, setIsThumbsUp] = useState(false);
  const [isBellRinging, setIsBellRinging] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);

  // Adaptive Neomorphic Search Bar (Right Column)
  const [studioSearchQuery, setStudioSearchQuery] = useState('');
  const [isStudioSearchFocused, setIsStudioSearchFocused] = useState(false);
  const studioSearchRef = useRef(null);

  const studioSearchResults = useMemo(() => {
    const q = studioSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return (allTracks || [])
      .filter((t) => {
        const title = (t.title || t.name || '').toLowerCase();
        const artist = (t.artist || '').toLowerCase();
        const genre = (t.genre || '').toLowerCase();
        const lang = (t.language || '').toLowerCase();
        return title.includes(q) || artist.includes(q) || genre.includes(q) || lang.includes(q);
      })
      .slice(0, 8);
  }, [allTracks, studioSearchQuery]);

  useEffect(() => {
    if (!isStudioSearchFocused) return;
    const handleClickOutside = (e) => {
      if (studioSearchRef.current && !studioSearchRef.current.contains(e.target)) {
        setIsStudioSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isStudioSearchFocused]);

  const handleSelectStudioSearchTrack = useCallback((track) => {
    if (!track) return;
    if (onSelectTrack) {
      onSelectTrack(track, true, true);
    }
    setStudioSearchQuery('');
    setIsStudioSearchFocused(false);
  }, [onSelectTrack]);
  const [dpsQuote, setDpsQuote] = useState(() => ({
    quote: "O Captain! My Captain!",
    author: "Dead Poets Society"
  }));

  const [isCanopyOpen, setIsCanopyOpen] = useState(false);
  const canopyTimerRef = useRef(null);

  const handleCanopyMouseEnter = useCallback(() => {
    if (canopyTimerRef.current) clearTimeout(canopyTimerRef.current);
    setIsCanopyOpen(true);
  }, []);

  const handleCanopyMouseLeave = useCallback(() => {
    if (canopyTimerRef.current) clearTimeout(canopyTimerRef.current);
    canopyTimerRef.current = setTimeout(() => {
      setIsCanopyOpen(false);
    }, 1000); // Keep open for 1 second after cursor leaves
  }, []);

  const [listeners, setListeners] = useState(isPlaying ? 1 : 0);

  // Real-time listener count tracking
  useEffect(() => {
    const tracker = subscribeRealtimeListeners(isPlaying, (count) => {
      setListeners(count);
    });
    return () => {
      tracker.cleanup();
    };
  }, [isPlaying]);

  useEffect(() => {
    updateRealtimePresencePlaying(isPlaying);
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      if (canopyTimerRef.current) clearTimeout(canopyTimerRef.current);
    };
  }, []);

  const handleNextDpsQuote = useCallback(() => {
    setDpsQuote(getRandomDeadPoetsQuote());
  }, []);
  const [isAdminGalleryOpen, setIsAdminGalleryOpen] = useState(false);
  const [isQuickBgPickerOpen, setIsQuickBgPickerOpen] = useState(false);
  const quickBgPickerRef = useRef(null);
  const cameraClickTimerRef = useRef(null);

  useEffect(() => {
    if (!isQuickBgPickerOpen) return;
    const handleOutsideClick = (e) => {
      if (quickBgPickerRef.current && !quickBgPickerRef.current.contains(e.target)) {
        setIsQuickBgPickerOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutsideClick);
    return () => window.removeEventListener('pointerdown', handleOutsideClick);
  }, [isQuickBgPickerOpen]);

  const handleCameraClick = (e) => {
    e.stopPropagation();
    if (isUserAdmin) {
      setIsAdminGalleryOpen((prev) => !prev);
      setIsQuickBgPickerOpen(false);
    } else {
      setIsQuickBgPickerOpen((prev) => !prev);
    }
  };

  const waveformRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((current) => current === msg ? null : current);
    }, 2200);
  }, []);

  // Live dynamic background theme extraction
  useEffect(() => {
    let isMounted = true;
    if (!currentStudioBgUrl) return;

    extractThemeFromImage(currentStudioBgUrl).then((extracted) => {
      if (!isMounted || !extracted) return;
      setAutoTheme(extracted);
      setAutoThemeUrl(currentStudioBgUrl);

      // If user has Auto-theme enabled or an auto-theme is active, apply the accurate extracted theme!
      if (getIsAutoThemeEnabled() || isAutoTheme || currentTheme?.isAuto || currentTheme?.id === 'auto_from_bg') {
        setCurrentTheme(extracted);
        setIsAutoTheme(true);
        saveStudioTheme(extracted);
      }
    }).catch((err) => {
      console.warn('Auto theme extraction notice:', err);
    });

    return () => { isMounted = false; };
  }, [currentStudioBgUrl]);

  const handleAddStudioBg = useCallback((newBg) => {
    const bgUrl = typeof newBg === 'string' ? newBg : (newBg?.url || '');
    const next = deduplicateBackgrounds([newBg, ...(studioBackgroundsRef.current || [])]);
    studioBackgroundsRef.current = next;
    setStudioBackgrounds(next);
    saveStudioBackgrounds(next);
    if (bgUrl) {
      setActiveVisualUrl(bgUrl);
      saveActiveStudioVisual(bgUrl);
    }
    updateMediaPhotoIndex(0, bgUrl);
    try {
      const bgTitle = typeof newBg === 'string' ? 'Custom Studio Visual' : (newBg.title || 'Studio Background Visual');
      addStudioNotification({
        type: 'background',
        title: 'New Background Visual Added',
        message: `"${bgTitle}" (4K UHD) is ready in your studio gallery.`,
        meta: { imageUrl: typeof newBg === 'string' ? newBg : newBg.url, title: bgTitle }
      });
    } catch (e) { }
  }, [updateMediaPhotoIndex]);

  const handleRemoveStudioBg = useCallback((indexToRemove, bgToRemove = null) => {
    const itemToRemove = bgToRemove || (studioBackgrounds && studioBackgrounds[indexToRemove]);
    if (!itemToRemove) return;

    markStudioVisualDeleted(itemToRemove);

    setStudioBackgrounds((prev) => {
      if (prev.length <= 1) return prev;
      const removeKey = getVisualCanonicalKey(itemToRemove);
      const removeUrl = typeof itemToRemove === 'string' ? itemToRemove : (itemToRemove?.url || '');
      const removeId = typeof itemToRemove === 'string' ? '' : (itemToRemove?.id || '');

      const next = prev.filter(b => {
        const u = typeof b === 'string' ? b : (b?.url || '');
        const id = typeof b === 'string' ? '' : (b?.id || '');
        if (removeId && id === removeId) return false;
        if (removeUrl && u === removeUrl) return false;
        if (removeKey && getVisualCanonicalKey(b) === removeKey) return false;
        return true;
      });

      const activeUrl = localStorage.getItem('musicly_active_studio_bg_url');
      if (activeUrl === removeUrl || (removeKey && activeUrl && getVisualCanonicalKey({ url: activeUrl }) === removeKey)) {
        const fallback = next[0];
        const fallbackUrl = typeof fallback === 'string' ? fallback : (fallback?.url || '');
        setActiveVisualUrl(fallbackUrl);
        if (fallbackUrl) saveActiveStudioVisual(fallbackUrl);
      }

      removeStudioBackground(indexToRemove, itemToRemove).catch(() => { });
      return next;
    });

    updateMediaPhotoIndex((prev) => {
      if (prev >= indexToRemove && prev > 0) return prev - 1;
      return 0;
    });
  }, [studioBackgrounds, updateMediaPhotoIndex]);

  const handleSelectStudioBg = useCallback(async (index, bg) => {
    let bgUrl = typeof bg === 'string' ? bg : (bg?.url || '');
    if (!bgUrl && Array.isArray(studioBackgrounds) && studioBackgrounds[index]) {
      const item = studioBackgrounds[index];
      bgUrl = typeof item === 'string' ? item : (item?.url || '');
    }
    if (bgUrl && bgUrl.startsWith('firestore_chunk://')) {
      bgUrl = await resolveCloudVisualUrl(bgUrl);
    }
    if (bgUrl && !bgUrl.startsWith('firestore_chunk://')) {
      setActiveVisualUrl(bgUrl);
      saveActiveStudioVisual(bgUrl);
    }
    const realIdx = Array.isArray(studioBackgrounds) ? studioBackgrounds.findIndex(b => {
      const u = typeof b === 'string' ? b : (b?.url || '');
      const id = typeof b === 'string' ? '' : (b?.id || '');
      return (bgUrl && u === bgUrl) || (bg?.id && id === bg.id);
    }) : -1;
    updateMediaPhotoIndex(realIdx >= 0 ? realIdx : index, bgUrl);
  }, [studioBackgrounds, updateMediaPhotoIndex]);

  const handleResetStudioBgDefaults = useCallback(() => {
    resetStudioBackgroundsToDefaults().then((defaults) => {
      setStudioBackgrounds(defaults);
      const firstBg = defaults[0];
      const firstUrl = typeof firstBg === 'string' ? firstBg : (firstBg?.url || '');
      if (firstUrl) {
        setActiveVisualUrl(firstUrl);
        saveActiveStudioVisual(firstUrl);
      }
      updateMediaPhotoIndex(0, firstUrl);
      showToast("Restored clean studio visuals (cleared duplicate overlays)");
    });
  }, [updateMediaPhotoIndex, showToast]);

  // Auto-Change Minimal Scene Background with Song Vibe
  const [isAutoCycleBg, setIsAutoCycleBg] = useState(() => {
    try {
      return localStorage.getItem('musicly_auto_cycle_bg') === 'true';
    } catch (e) {
      return false;
    }
  });

  const handleToggleAutoCycleBg = useCallback((enabled) => {
    setIsAutoCycleBg(enabled);
    try {
      localStorage.setItem('musicly_auto_cycle_bg', String(enabled));
    } catch (e) { }
    showToast(enabled ? "Auto Vibe Wallpaper: Enabled" : "Auto Vibe Wallpaper: Off");
  }, [showToast]);

  // Quick Randomize / Shuffle Studio Visual
  const handleShuffleBackground = useCallback(() => {
    if (!studioBackgrounds || studioBackgrounds.length <= 1) return;
    const currentIdx = mediaPhotoIndex % studioBackgrounds.length;
    let nextIdx = Math.floor(Math.random() * studioBackgrounds.length);
    if (nextIdx === currentIdx) {
      nextIdx = (nextIdx + 1) % studioBackgrounds.length;
    }
    const item = studioBackgrounds[nextIdx];
    const itemUrl = typeof item === 'string' ? item : (item?.url || '');
    if (itemUrl) {
      setActiveVisualUrl(itemUrl);
      saveActiveStudioVisual(itemUrl);
    }
    updateMediaPhotoIndex(nextIdx, itemUrl);
    const title = typeof item === 'string' ? `Visual ${nextIdx + 1}` : (item?.title || `Visual ${nextIdx + 1}`);
    showToast(`Shuffled to: ${title}`);
  }, [studioBackgrounds, mediaPhotoIndex, updateMediaPhotoIndex, showToast]);

  // Active track resolution
  const activeTrack = useMemo(() => {
    return currentTrack || allTracks[0] || {
      id: 'default-track',
      title: 'The Night We Met',
      artist: 'Lord Huron',
      genre: 'Indie',
      duration: 208,
      image: '/assets/images/vibe_card_01.jpg'
    };
  }, [currentTrack, allTracks]);

  // Auto-switch Minimal Studio background wallpaper to match current song's real vibe when enabled
  const lastVibeBgTrackIdRef = useRef(null);
  useEffect(() => {
    if (!isAutoCycleBg || !activeTrack?.id) return;
    const list = studioBackgroundsRef.current || [];
    if (list.length <= 1) return;
    if (lastVibeBgTrackIdRef.current === activeTrack.id) return;
    lastVibeBgTrackIdRef.current = activeTrack.id;

    const picked = pickVibeMatchedStudioBackground(activeTrack, list, activeVisualUrl);
    if (!picked?.url) return;
    setActiveVisualUrl(picked.url);
    updateMediaPhotoIndex(picked.idx, picked.url);
  }, [isAutoCycleBg, activeTrack?.id, activeTrack?.genre, activeVisualUrl, updateMediaPhotoIndex]);

  // Anonymous user profile avatar (manual right-click pick OR auto-matched randomly to current song's genre/vibe)
  const isAnonymousUser = !user || Boolean(user.isAnonymous);
  const [customAnonAvatars, setCustomAnonAvatars] = useState(() => getLocalCustomAnonAvatars());
  const allAnonAvatars = useMemo(
    () => [...ANONYMOUS_AVATARS, ...customAnonAvatars],
    [customAnonAvatars]
  );

  useEffect(() => {
    const unsub = subscribeCustomAnonAvatars((cloudList) => {
      setCustomAnonAvatars(cloudList);
    });
    return () => unsub?.();
  }, []);

  const [manualAnonAvatarId, setManualAnonAvatarId] = useState(() => {
    try {
      const saved = localStorage.getItem(ANON_AVATAR_STORAGE_KEY);
      return saved || null;
    } catch {
      return null;
    }
  });
  const [autoAnonAvatar, setAutoAnonAvatar] = useState(() => getVibeMatchedAnonymousAvatar(activeTrack, null, allAnonAvatars));
  const [anonAvatarPickerPos, setAnonAvatarPickerPos] = useState(null);
  const anonAvatarPickerRef = useRef(null);
  const avatarBtnRef = useRef(null);
  const anonAvatarFileInputRef = useRef(null);
  const avatarLongPressTimerRef = useRef(null);
  const avatarLongPressTriggeredRef = useRef(false);

  useEffect(() => {
    if (!isAnonymousUser || manualAnonAvatarId) return;
    setAutoAnonAvatar(prev => getVibeMatchedAnonymousAvatar(activeTrack, prev?.id, allAnonAvatars));
  }, [isAnonymousUser, manualAnonAvatarId, activeTrack?.id, activeTrack?.genre, allAnonAvatars]);

  useEffect(() => {
    if (!anonAvatarPickerPos) return;
    const handlePointerDown = (e) => {
      if (
        anonAvatarPickerRef.current &&
        !anonAvatarPickerRef.current.contains(e.target) &&
        avatarBtnRef.current &&
        !avatarBtnRef.current.contains(e.target)
      ) {
        setAnonAvatarPickerPos(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setAnonAvatarPickerPos(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [anonAvatarPickerPos]);

  const activeAnonAvatar = useMemo(() => {
    if (manualAnonAvatarId) {
      const found = allAnonAvatars.find(a => a.id === manualAnonAvatarId);
      if (found) return found;
    }
    return autoAnonAvatar || allAnonAvatars[0] || ANONYMOUS_AVATARS[0];
  }, [manualAnonAvatarId, autoAnonAvatar, allAnonAvatars]);

  const displayedAvatarSrc = (!isAnonymousUser && user?.photoURL)
    ? user.photoURL
    : activeAnonAvatar.src;

  const handleSelectAnonAvatar = useCallback((avatarId) => {
    const nextId = manualAnonAvatarId === avatarId ? null : avatarId;
    try {
      if (nextId) {
        localStorage.setItem(ANON_AVATAR_STORAGE_KEY, nextId);
      } else {
        localStorage.removeItem(ANON_AVATAR_STORAGE_KEY);
      }
    } catch {}
    setManualAnonAvatarId(nextId || null);
    if (!nextId) {
      setAutoAnonAvatar(prev => getVibeMatchedAnonymousAvatar(activeTrack, prev?.id, allAnonAvatars));
      showToast('Avatar synced to song vibe');
    } else {
      const chosen = allAnonAvatars.find(a => a.id === nextId);
      showToast(`Avatar changed to ${chosen?.label || 'Selected'}`);
    }
    setAnonAvatarPickerPos(null);
  }, [manualAnonAvatarId, activeTrack, allAnonAvatars, showToast]);

  const handleAdminAddAnonAvatar = useCallback(async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isUserAdmin) return;
    try {
      const dataUrl = await compressAvatarImageFile(file);
      const newAvatar = {
        id: `custom-${Date.now()}`,
        label: file.name.replace(/\.[^.]+$/, '') || 'Custom Avatar',
        src: dataUrl,
        vibes: ['all', 'lo-fi', 'indie', 'retro', 'peace', 'chill/sleep', 'synthwave'],
        isCustom: true
      };
      const updated = [...customAnonAvatars, newAvatar];
      setCustomAnonAvatars(updated);
      await saveCustomAnonAvatars(updated);
      showToast('Added new avatar');
    } catch (err) {
      showToast('Failed to add avatar image');
    }
  }, [isUserAdmin, customAnonAvatars, showToast]);

  const handleAdminRemoveAnonAvatar = useCallback(async (avatarId, e) => {
    e.stopPropagation();
    if (!isUserAdmin) return;
    const updated = customAnonAvatars.filter(a => a.id !== avatarId);
    setCustomAnonAvatars(updated);
    if (manualAnonAvatarId === avatarId) {
      setManualAnonAvatarId(null);
      try { localStorage.removeItem(ANON_AVATAR_STORAGE_KEY); } catch {}
    }
    await saveCustomAnonAvatars(updated);
    showToast('Removed custom avatar');
  }, [isUserAdmin, customAnonAvatars, manualAnonAvatarId, showToast]);

  // 🎵 Playback Source State: 'musicly' catalog vs 'own' Mine Playlist (private mixes & personal songs)
  const [playSource, setPlaySource] = useState('musicly');

  // User's private playlists and personal songs state (synced with userPlaylistsDB)
  const [userPlaylists, setUserPlaylists] = useState(() => getLocalUserPlaylists(user));
  const [userPersonalSongIds, setUserPersonalSongIds] = useState(() => getLocalUserPersonalSongIds(user));

  useEffect(() => {
    setUserPlaylists(getLocalUserPlaylists(user));
    setUserPersonalSongIds(getLocalUserPersonalSongIds(user));
    loadUserPlaylists(user).then(loaded => {
      if (Array.isArray(loaded)) setUserPlaylists(loaded);
    });
    loadUserPersonalSongIds(user).then(loadedIds => {
      if (Array.isArray(loadedIds)) setUserPersonalSongIds(loadedIds);
    });
  }, [user]);

  // User's private "Mine Playlist" tracks ONLY (private mixes, personal songs, and unlisted uploads)
  const mineTracks = useMemo(() => {
    const personalIdSet = new Set(userPersonalSongIds || []);
    (userPlaylists || []).forEach(pl => {
      if (Array.isArray(pl.trackIds)) {
        pl.trackIds.forEach(id => personalIdSet.add(id));
      }
    });

    return (allTracks || []).filter(track => {
      if (!track) return false;
      // 1. Explicitly part of Mine Playlist (Single Songs or custom user playlist)
      if (personalIdSet.has(track.id)) return true;
      // 2. Private custom upload by the user (never seen publicly)
      if (track.isCustom && !track.isPublic) return true;
      // 3. User's own custom track
      if (track.isCustom && (track.userId === user?.uid || !track.userId)) return true;
      return false;
    });
  }, [allTracks, userPersonalSongIds, userPlaylists, user?.uid]);

  // Backward compatibility alias for any existing references
  const ownTracks = mineTracks;

  // Resolve active playing playlist name (for official curated playlists, custom playlists, or 'Mine Playlist')
  const activePlayingPlaylistName = useMemo(() => {
    if (playSource === 'own') {
      return 'Mine Playlist';
    }

    if (!activePlayingPlaylistId || !currentTrack) return null;

    if (activePlayingPlaylistId === 'liked_songs') {
      const isLiked = favorites && (favorites.includes(currentTrack.id) || favorites.some(f => (f?.id || f) === currentTrack.id));
      return isLiked ? 'Liked Songs' : null;
    }

    let pl = null;
    try {
      const unified = getUnifiedMusiclyPlaylists(allTracks, publicPlaylists);
      pl = unified.find(p => p.id === activePlayingPlaylistId);
    } catch (e) { }

    if (!pl) {
      try {
        const foundUserPl = (userPlaylists || []).find(p => p.id === activePlayingPlaylistId);
        if (foundUserPl) {
          const plTracks = (foundUserPl.trackIds || []).map(tId => (allTracks || []).find(t => t.id === tId)).filter(Boolean);
          pl = { ...foundUserPl, tracks: plTracks };
        }
      } catch (e) { }
    }

    if (!pl || !Array.isArray(pl.tracks) || pl.tracks.length === 0) return null;

    const belongs = pl.tracks.some(t =>
      t && currentTrack && (
        t.id === currentTrack.id ||
        (t.title && currentTrack.title && t.title.toLowerCase().trim() === currentTrack.title.toLowerCase().trim())
      )
    );

    if (!belongs) return null;

    const BUILTIN_NAMES = {
      'country_roots': 'Country Roads & Roots',
      'timeless_ghazals': 'Timeless Ghazals & Mehfil',
      'vintage_retro': 'Vintage Retro Classics',
      'latenight_lofi': 'Late Night Lo-Fi',
      'indie_warmth': 'Indie Acoustic Sessions',
      'bengali_classics': 'Rabindra Sangeet & Folk',
      'peace_playlist': 'Peace',
      'global_other_melodies': 'Global & Other Melodies'
    };

    return BUILTIN_NAMES[activePlayingPlaylistId] || pl.title || pl.name || (
      typeof activePlayingPlaylistId === 'string' && activePlayingPlaylistId.trim()
        ? activePlayingPlaylistId.replace(/[_-]+/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
        : null
    );
  }, [playSource, activePlayingPlaylistId, allTracks, publicPlaylists, userPlaylists, currentTrack, favorites]);

  // Dedicated next/prev song handlers that strictly isolate 'own' (Mine Playlist only) vs 'musicly'
  const handleNextSong = useCallback(() => {
    if (playSource === 'own') {
      if (mineTracks.length > 0) {
        const curIdx = mineTracks.findIndex(t => t.id === activeTrack?.id);
        const nextIdx = (curIdx + 1) % mineTracks.length;
        const nextSong = mineTracks[nextIdx];
        if (nextSong && onSelectTrack) {
          const nextQueue = [];
          for (let i = 1; i < mineTracks.length; i++) {
            nextQueue.push(mineTracks[(nextIdx + i) % mineTracks.length]);
          }
          if (onSetCustomQueue) {
            onSetCustomQueue(nextQueue);
          }
          onSelectTrack(nextSong, true, true);
          showToast(`Mine Playlist: ${nextSong.title}`);
        }
        return;
      } else {
        showToast("Mine Playlist is empty! Open library to add songs.");
        if (onOpenPlaylistDrawer) onOpenPlaylistDrawer();
        return;
      }
    }
    if (onNextTrack) onNextTrack();
  }, [playSource, mineTracks, activeTrack?.id, onSelectTrack, onSetCustomQueue, onNextTrack, showToast, onOpenPlaylistDrawer]);

  const handlePrevSong = useCallback(() => {
    if (playSource === 'own') {
      if (mineTracks.length > 0) {
        const curIdx = mineTracks.findIndex(t => t.id === activeTrack?.id);
        const prevIdx = (curIdx - 1 + mineTracks.length) % mineTracks.length;
        const prevSong = mineTracks[prevIdx];
        if (prevSong && onSelectTrack) {
          const nextQueue = [];
          for (let i = 1; i < mineTracks.length; i++) {
            nextQueue.push(mineTracks[(prevIdx + i) % mineTracks.length]);
          }
          if (onSetCustomQueue) {
            onSetCustomQueue(nextQueue);
          }
          onSelectTrack(prevSong, true, true);
          showToast(`Mine Playlist: ${prevSong.title}`);
        }
        return;
      } else {
        showToast("Mine Playlist is empty! Open library to add songs.");
        if (onOpenPlaylistDrawer) onOpenPlaylistDrawer();
        return;
      }
    }
    if (onPrevTrack) onPrevTrack();
  }, [playSource, mineTracks, activeTrack?.id, onSelectTrack, onSetCustomQueue, onPrevTrack, showToast, onOpenPlaylistDrawer]);

  // Handle switching between public Musicly catalog and user's private Mine Playlist
  const handleSourceChange = useCallback((source) => {
    setPlaySource(source);
    if (source === 'own') {
      if (mineTracks.length > 0) {
        const curIdx = mineTracks.findIndex(t => t.id === activeTrack?.id);
        const startSong = curIdx >= 0 ? mineTracks[curIdx] : mineTracks[0];
        const startIndex = curIdx >= 0 ? curIdx : 0;
        const nextQueue = [];
        for (let i = 1; i < mineTracks.length; i++) {
          nextQueue.push(mineTracks[(startIndex + i) % mineTracks.length]);
        }
        if (onSetCustomQueue) {
          onSetCustomQueue(nextQueue);
        }
        if (onSelectTrack && startSong.id !== activeTrack?.id) {
          onSelectTrack(startSong, true, true);
        }
        showToast(`Playing Mine Playlist: ${startSong.title}`);
      } else {
        showToast("Mine Playlist is empty! Open library to add songs.");
        if (onOpenPlaylistDrawer) onOpenPlaylistDrawer();
      }
    } else {
      if (onSetCustomQueue) {
        onSetCustomQueue([]);
      }
      const musiclyCatalog = (allTracks || []).filter(t => !t?.isCustom || !!t?.isPublic);
      const chosen = musiclyCatalog[0] || allTracks[0];
      if (chosen && onSelectTrack) {
        onSelectTrack(chosen, true);
        showToast(`Playing Musicly Catalog: ${chosen.title}`);
      }
    }
  }, [mineTracks, activeTrack?.id, allTracks, onSelectTrack, onSetCustomQueue, showToast, onOpenPlaylistDrawer]);

  // Auto-advance strictly within Mine Playlist when track ends and 'own' is selected
  useEffect(() => {
    const unsub = audioEngine.subscribe((event) => {
      if (event.type === 'ENDED' && playSource === 'own' && mineTracks.length > 0) {
        const curIdx = mineTracks.findIndex(t => t.id === activeTrack?.id);
        const nextIdx = (curIdx + 1) % mineTracks.length;
        const nextSong = mineTracks[nextIdx];
        if (nextSong && onSelectTrack) {
          onSelectTrack(nextSong, true, true);
        }
      }
    });
    return () => unsub();
  }, [playSource, mineTracks, activeTrack?.id, onSelectTrack]);

  // Active languages array: supports multi-selection, single-selection, or empty (all)
  const activeLangs = useMemo(() => {
    let raw = [];
    if (Array.isArray(selectedLanguages) && selectedLanguages.length > 0) {
      raw = selectedLanguages.filter(l => l && l !== 'Hinglish');
    } else if (selectedLanguage && selectedLanguage !== 'All' && selectedLanguage !== 'Hinglish') {
      raw = [selectedLanguage];
    }
    if (raw.length >= 3 || (raw.includes('English') && raw.includes('Hindi') && raw.includes('Bengali'))) {
      return [];
    }
    return raw;
  }, [selectedLanguages, selectedLanguage]);

  // Check if track matches a language filter (null/empty plays all languages)
  const isTrackMatchingLang = useCallback((track, filterLangs) => {
    if (!track) return false;
    return isTrackInLanguages(track.language, filterLangs);
  }, []);

  // Song language selection handler (toggles language in/out of selection)
  const handleLanguageClick = useCallback((lang) => {
    if (onSelectLanguage) {
      onSelectLanguage(lang);
    }
  }, [onSelectLanguage]);

  // 🎙️ Zero-Lag High-Performance Lyrics State
  const [lyricsData, setLyricsData] = useState(null);
  const [isLyricsLoading, setIsLyricsLoading] = useState(false);
  const [isLyricsOpen, setIsLyricsOpen] = useState(false);
  const [livePlayTime, setLivePlayTime] = useState(currentTime || 0);
  const activeLineRef = useRef(null);
  const lyricsContainerRef = useRef(null);
  const isUserScrollingRef = useRef(false);
  const userScrollTimeoutRef = useRef(null);
  const lastTimeRef = useRef(currentTime || 0);

  // Sync initial live play time with currentTime prop and detect user seeks
  useEffect(() => {
    const cur = currentTime || 0;
    const diff = Math.abs(cur - lastTimeRef.current);
    if (diff > 0.8) {
      // User scrubbed or seeked: clear scroll-lock immediately so auto-scroll resumes
      isUserScrollingRef.current = false;
      if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
    }
    lastTimeRef.current = cur;
    setLivePlayTime(cur);
  }, [currentTime]);

  // Subscribe directly to audioEngine for real-time engine-level TIME_UPDATE events
  useEffect(() => {
    const unsub = audioEngine.subscribe((event) => {
      if (event.type === 'TIME_UPDATE' && typeof event.currentTime === 'number') {
        const diff = Math.abs(event.currentTime - lastTimeRef.current);
        if (diff > 0.8) {
          isUserScrollingRef.current = false;
          if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
        }
        lastTimeRef.current = event.currentTime;
        setLivePlayTime(event.currentTime);
      }
    });
    return () => unsub();
  }, []);

  // Frame-accurate micro-interpolation for synchronized lyrics (Native & YouTube) with seek immunity
  useEffect(() => {
    if (!isPlaying) {
      setLivePlayTime(currentTime || 0);
      return;
    }

    let animId;
    let lastPoll = 0;
    const pollLiveTime = (now) => {
      if (now - lastPoll >= 75) {
        lastPoll = now;
        let t = currentTime || 0;
        if (audioEngine.isSeeking) {
          t = audioEngine.currentTime !== undefined ? audioEngine.currentTime : (currentTime || 0);
        } else if (audioEngine.playbackMode === 'native' && audioEngine.audio && !isNaN(audioEngine.audio.currentTime)) {
          t = audioEngine.audio.currentTime;
        } else if (
          audioEngine.playbackMode === 'youtube' &&
          ytEngine?.player &&
          typeof ytEngine.player.getCurrentTime === 'function'
        ) {
          try {
            const ytT = ytEngine.player.getCurrentTime();
            if (typeof ytT === 'number' && !isNaN(ytT)) t = ytT;
          } catch { }
        } else if (audioEngine.currentTime !== undefined && !isNaN(audioEngine.currentTime) && audioEngine.currentTime > 0) {
          t = audioEngine.currentTime;
        } else if (audioElement && !isNaN(audioElement.currentTime)) {
          t = audioElement.currentTime;
        }
        setLivePlayTime(t);
      }
      animId = requestAnimationFrame(pollLiveTime);
    };

    animId = requestAnimationFrame(pollLiveTime);
    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [isPlaying, audioElement]);

  // Clear stale lyrics immediately when switching tracks
  useEffect(() => {
    setLyricsData(null);
  }, [activeTrack?.id]);

  // Pre-load lyrics immediately whenever activeTrack changes (ensures ZERO lag/delay on click!)
  const roundedDuration = Math.round(duration || 0);
  useEffect(() => {
    if (!activeTrack?.title) {
      setLyricsData(null);
      return;
    }
    let isMounted = true;
    setIsLyricsLoading(true);
    isUserScrollingRef.current = false;
    if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);

    let ytDur = 0;
    if (audioEngine.playbackMode === 'youtube' && ytEngine?.player && typeof ytEngine.player.getDuration === 'function') {
      try {
        const d = ytEngine.player.getDuration();
        if (typeof d === 'number' && !isNaN(d) && d > 0) ytDur = d;
      } catch { }
    }
    const targetDur = (duration && duration > 0) ? duration : (ytDur > 0 ? ytDur : (activeTrack.duration || 0));

    fetchLyrics(activeTrack, targetDur)
      .then((data) => {
        if (isMounted) {
          setLyricsData(data);
          setIsLyricsLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setLyricsData({ notFound: true });
          setIsLyricsLoading(false);
        }
      });
    return () => { isMounted = false; };
  }, [activeTrack?.id, activeTrack?.title, activeTrack?.artist, roundedDuration]);

  // Track active line index in synced & plain lyrics with calibrated vocal onset anticipation
  const activeLineIndex = useMemo(() => {
    if (!lyricsData?.lines || lyricsData.lines.length === 0) return -1;

    const rawTime = (livePlayTime !== null && livePlayTime !== undefined && !isNaN(livePlayTime))
      ? livePlayTime
      : (currentTime || 0);
    // 80ms vocal anticipation + per-track user sync offset
    const playbackTime = rawTime + 0.08 + getLyricOffset(activeTrack?.id);

    // 1. Synced LRC lyrics with explicit millisecond timestamps
    if (lyricsData.isSynced) {
      let idx = -1;
      for (let i = 0; i < lyricsData.lines.length; i++) {
        const lineTime = lyricsData.lines[i].time;
        if (lineTime !== undefined && lineTime <= playbackTime) {
          idx = i;
        } else if (lineTime !== undefined && lineTime > playbackTime) {
          break;
        }
      }
      return idx;
    }

    // 2. Unsynced Plain Lyrics: fallback smoothly to duration-based progress estimation
    const effectiveDur = (duration && duration > 0) ? duration : (activeTrack?.duration || 180);
    if (effectiveDur > 0 && rawTime > 0) {
      const progress = Math.min(1, Math.max(0, rawTime / effectiveDur));
      const lineIdx = Math.min(lyricsData.lines.length - 1, Math.floor(progress * lyricsData.lines.length));
      return lineIdx;
    }

    return 0;
  }, [lyricsData, livePlayTime, currentTime, duration, activeTrack?.duration]);

  // Dedicated internal scroll function for lyrics: ALWAYS centers the active line vertically in the middle
  const scrollToActiveLyricLine = useCallback((behavior = 'smooth') => {
    const container = lyricsContainerRef.current;
    const activeEl = activeLineRef.current;
    if (!container || !activeEl) return;

    // Calculate position strictly relative to the container without bubbling to parent DOM
    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const currentScrollTop = container.scrollTop;

    // Calculate vertical center alignment
    const activeCenter = activeRect.top + (activeRect.height / 2);
    const containerCenter = containerRect.top + (containerRect.height / 2);
    const delta = activeCenter - containerCenter;

    if (Math.abs(delta) > 1) {
      container.scrollTo({
        top: Math.max(0, currentScrollTop + delta),
        behavior
      });
    }

    // Zero out any unintentional scroll displacement on ancestors
    const photoFrame = container.closest('.ref-main-photo-frame');
    if (photoFrame && photoFrame.scrollTop !== 0) {
      photoFrame.scrollTop = 0;
    }
    const centerStage = container.closest('.ref-center-stage');
    if (centerStage && centerStage.scrollTop !== 0) {
      centerStage.scrollTop = 0;
    }
  }, []);

  // Handle user manual scroll with auto-scroll resume timer that automatically re-centers
  const handleLyricsManualScroll = useCallback(() => {
    isUserScrollingRef.current = true;
    if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
    userScrollTimeoutRef.current = setTimeout(() => {
      isUserScrollingRef.current = false;
      scrollToActiveLyricLine('smooth');
    }, 1800);
  }, [scrollToActiveLyricLine]);

  // Smooth auto-scroll following the active synced line (strictly constrained to lyricsContainer)
  useEffect(() => {
    if (isLyricsOpen && activeLineRef.current && !isUserScrollingRef.current) {
      scrollToActiveLyricLine('smooth');
    }
  }, [activeLineIndex, isLyricsOpen, scrollToActiveLyricLine]);

  // When lyrics are opened, automatically scroll to the currently active lyric line centered in the middle
  useEffect(() => {
    if (isLyricsOpen) {
      const timer1 = setTimeout(() => {
        scrollToActiveLyricLine('auto');
      }, 50);
      const timer2 = setTimeout(() => {
        scrollToActiveLyricLine('smooth');
      }, 250);
      return () => {
        clearTimeout(timer1);
        clearTimeout(timer2);
      };
    }
  }, [isLyricsOpen, scrollToActiveLyricLine]);

  // Filter available studio genres based on language (Ghazal for Hindi, Country for English, Rabindra Sangeet for Bengali)
  const availableStudioGenres = useMemo(() => {
    return STUDIO_GENRES.filter(g => {
      const gName = g.name.toLowerCase();
      if (gName === 'ghazal') {
        return isGhazalLanguage(activeLangs);
      }
      if (gName === 'country') {
        return isCountryLanguage(activeLangs);
      }
      if (gName === 'rabindra sangeet') {
        return isRabindraSangeetLanguage(activeLangs);
      }
      return true;
    });
  }, [activeLangs]);

  // Resolve track genre to index in availableStudioGenres with strict priority matching
  const getGenreIndexForTrack = useCallback((track) => {
    if (!track) return 0;
    const tGenre = (track.genre || '').trim().toLowerCase();

    // 1. Direct exact match on track.genre first!
    if (tGenre) {
      const directIdx = availableStudioGenres.findIndex(g => g.name.toLowerCase() === tGenre);
      if (directIdx >= 0) return directIdx;

      // Check comma-separated primary genres in the track's order (e.g., "Synthwave, Retro")
      const splitGenres = tGenre.split(',').map(s => s.trim().toLowerCase());
      for (const sg of splitGenres) {
        const sIdx = availableStudioGenres.findIndex(g => g.name.toLowerCase() === sg);
        if (sIdx >= 0) return sIdx;
      }
    }

    // 2. Check track.genres array in the TRACK'S OWN ORDER (do not loop through availableStudioGenres)
    if (Array.isArray(track.genres)) {
      for (const gItem of track.genres) {
        const gLower = (gItem || '').trim().toLowerCase();
        const foundIdx = availableStudioGenres.findIndex(g => g.name.toLowerCase() === gLower);
        if (foundIdx >= 0) return foundIdx;
      }
    }

    return 0;
  }, [availableStudioGenres]);

  const [currentGenreIndex, setCurrentGenreIndex] = useState(() => {
    if (selectedGenre && selectedGenre !== 'All') {
      const foundIdx = availableStudioGenres.findIndex(g => g.name.toLowerCase() === selectedGenre.toLowerCase());
      if (foundIdx >= 0) return foundIdx;
    }
    return getGenreIndexForTrack(activeTrack);
  });

  // Clamp genre index if availableStudioGenres changes
  useEffect(() => {
    if (currentGenreIndex >= availableStudioGenres.length) {
      setCurrentGenreIndex(0);
    }
  }, [availableStudioGenres.length, currentGenreIndex]);

  const isUserNavigatingGenreRef = useRef(false);

  // Keep genre aligned when activeTrack changes externally (e.g. Next/Prev button)
  useEffect(() => {
    if (isUserNavigatingGenreRef.current) {
      isUserNavigatingGenreRef.current = false;
      return;
    }
    if (activeTrack) {
      const idx = getGenreIndexForTrack(activeTrack);
      setCurrentGenreIndex(idx);
    }
  }, [activeTrack?.id, getGenreIndexForTrack]);

  const lastWheelTimeRef = useRef(0);
  const genreBoxRef = useRef(null);

  const changeGenre = useCallback((direction) => {
    isUserNavigatingGenreRef.current = true;
    setCurrentGenreIndex((prev) => {
      const listLen = availableStudioGenres.length;
      if (listLen === 0) return 0;
      const nextIdx = (prev + direction + listLen) % listLen;
      const targetGenreObj = availableStudioGenres[nextIdx];
      const target = targetGenreObj.name.toLowerCase();

      const sourcePool = playSource === 'own'
        ? mineTracks
        : (allTracks || []).filter(t => !t?.isCustom || !!t?.isPublic);

      // Find all tracks matching this target genre AND selected language
      const matchingTracks = sourcePool.filter(track => {
        if (!track) return false;
        if (!isTrackMatchingLang(track, selectedLanguage)) return false;
        const g = (track.genre || '').toLowerCase();
        const gs = Array.isArray(track.genres) ? track.genres.map(x => (x || '').toLowerCase()) : [];
        const split = typeof track.genre === 'string' ? track.genre.split(',').map(s => s.trim().toLowerCase()) : [];
        return g === target || gs.includes(target) || split.includes(target);
      });

      const finalTracks = matchingTracks.length > 0 ? matchingTracks : sourcePool.filter(track => {
        if (!track) return false;
        const g = (track.genre || '').toLowerCase();
        const gs = Array.isArray(track.genres) ? track.genres.map(x => (x || '').toLowerCase()) : [];
        const split = typeof track.genre === 'string' ? track.genre.split(',').map(s => s.trim().toLowerCase()) : [];
        return g === target || gs.includes(target) || split.includes(target);
      });

      if (finalTracks.length > 0) {
        // If current track is already in the matching tracks list, take the next one; otherwise take the first
        const curIdx = finalTracks.findIndex(t => t.id === activeTrack?.id);
        const chosenTrack = curIdx >= 0
          ? finalTracks[(curIdx + 1) % finalTracks.length]
          : finalTracks[0];

        if (onSelectTrack && chosenTrack) {
          onSelectTrack(chosenTrack, true);
        }
        showToast(`Genre: ${targetGenreObj.name} • ${chosenTrack.title}`);
      } else {
        showToast(`Genre: ${targetGenreObj.name}`);
      }

      if (onSelectGenre) {
        onSelectGenre(targetGenreObj.name);
      }

      return nextIdx;
    });
  }, [allTracks, ownTracks, playSource, activeTrack?.id, selectedLanguage, isTrackMatchingLang, onSelectTrack, onSelectGenre, showToast, availableStudioGenres]);

  // Non-passive wheel event listener on the genre box container
  useEffect(() => {
    const boxEl = genreBoxRef.current;
    if (!boxEl) return;

    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const now = Date.now();
      if (now - lastWheelTimeRef.current < 280) return;
      lastWheelTimeRef.current = now;

      if (e.deltaY > 0 || e.deltaX > 0) {
        changeGenre(1);
      } else if (e.deltaY < 0 || e.deltaX < 0) {
        changeGenre(-1);
      }
    };

    boxEl.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      boxEl.removeEventListener('wheel', handleWheel);
    };
  }, [changeGenre]);

  const currentGenreObj = availableStudioGenres[currentGenreIndex] || availableStudioGenres[0];

  const trackKey = useMemo(() => {
    if (!activeTrack) return 'current';
    return String(activeTrack.id || activeTrack.youtubeId || activeTrack.title || 'current').toLowerCase().trim();
  }, [activeTrack]);

  // Persistent track-level liked map + instant local track liked override
  const [localLikedMap, setLocalLikedMap] = useState({});
  const [isLikedOverride, setIsLikedOverride] = useState(null);
  const [likeDelta, setLikeDelta] = useState(0);
  const [justLiked, setJustLiked] = useState(false);
  const likeTimeoutRef = useRef(null);

  // Cleanly reset track-specific overrides when switching to a different song
  useEffect(() => {
    setIsLikedOverride(null);
    setLikeDelta(0);
  }, [trackKey]);

  useEffect(() => {
    return () => {
      if (likeTimeoutRef.current) clearTimeout(likeTimeoutRef.current);
    };
  }, []);

  const isCurrentFav = useMemo(() => {
    if (isLikedOverride !== null) {
      return Boolean(isLikedOverride);
    }
    if (trackKey in localLikedMap) {
      return Boolean(localLikedMap[trackKey]);
    }
    if (!activeTrack || !favorites || !Array.isArray(favorites)) return false;
    const tId = activeTrack.id ? String(activeTrack.id).toLowerCase() : '';
    const tTitle = (activeTrack.title || activeTrack.name || '').trim().toLowerCase();
    const tYt = activeTrack.youtubeId ? String(activeTrack.youtubeId).toLowerCase() : '';

    return favorites.some(item => {
      if (!item) return false;
      const favId = typeof item === 'object' && item !== null ? String(item.id || item.trackId || '') : String(item);
      const favTitle = typeof item === 'object' && item !== null ? String(item.title || item.name || '').trim().toLowerCase() : '';

      if (tId && favId && tId === favId.toLowerCase()) return true;
      if (tYt && favId && (tYt === favId.toLowerCase() || favId.toLowerCase().includes(tYt))) return true;
      if (tTitle && favTitle && tTitle === favTitle) return true;

      if (tTitle && favId && allTracks && allTracks.length > 0) {
        const match = allTracks.find(t => String(t.id).toLowerCase() === favId.toLowerCase());
        if (match && (match.title || '').trim().toLowerCase() === tTitle) return true;
      }
      return false;
    });
  }, [trackKey, isLikedOverride, localLikedMap, activeTrack, favorites, allTracks]);

  // Real-time track likes subscription
  const [realtimeLikes, setRealtimeLikes] = useState(14);
  useEffect(() => {
    if (!activeTrack) return;
    const tracker = subscribeRealtimeTrackLikes(activeTrack, (count) => {
      setRealtimeLikes(count);
    });
    return () => tracker.cleanup();
  }, [activeTrack?.id, activeTrack?.title]);

  const handleLikeClick = useCallback((e) => {
    if (e && e.stopPropagation) {
      e.stopPropagation();
    }
    const willBeFav = !isCurrentFav;

    // 1. Instantly update local state override & cache for this track
    setIsLikedOverride(willBeFav);
    setLocalLikedMap(prev => ({ ...prev, [trackKey]: willBeFav }));

    // 2. Optimistically update live likes count delta
    const deltaChange = willBeFav ? 1 : -1;
    setLikeDelta(prev => prev + deltaChange);

    // 3. Play Zen ripple / pulse animation and sound
    if (willBeFav) {
      try { playPeacefulLikeSound(); } catch (err) { }
      setJustLiked(true);
      if (likeTimeoutRef.current) clearTimeout(likeTimeoutRef.current);
      likeTimeoutRef.current = setTimeout(() => {
        setJustLiked(false);
      }, 950);
      showToast(`Hearted! (${Math.max(0, realtimeLikes + likeDelta + deltaChange)})`);
    } else {
      try { playClickSound('light'); } catch (err) { }
      setJustLiked(false);
      showToast(`Heart removed (${Math.max(0, realtimeLikes + likeDelta + deltaChange)})`);
    }

    // 4. Persist to Cloud Firestore real-time likes
    toggleRealtimeTrackLike(activeTrack, willBeFav, user);

    // 5. Persist to parent safely without ever blocking the UI
    try {
      if (onToggleFavorite) {
        onToggleFavorite(activeTrack);
      }
    } catch (err) {
      console.warn("Favorite persistence error:", err);
    }
  }, [isCurrentFav, trackKey, activeTrack, user, realtimeLikes, likeDelta, onToggleFavorite, showToast]);

  const isHeartActive = Boolean(isCurrentFav);
  const favCount = useMemo(() => 9977 + (isCurrentFav ? 1 : 0), [isCurrentFav]);
  const starCount = useMemo(() => 7523 + (isRated ? 1 : 0), [isRated]);
  const saveCount = useMemo(() => 4644 + (isSaved ? 1 : 0), [isSaved]);
  const likeCount = Math.max(0, realtimeLikes + likeDelta);
  const thumbsCount = useMemo(() => 80 + (isThumbsUp ? 1 : 0), [isThumbsUp]);

  // Active track pool for Minimal Studio navigation (Mine Playlist, Active Curated Playlist, or Public Catalog)
  const activeSongPool = useMemo(() => {
    if (playSource === 'own') {
      return mineTracks;
    }
    if (activePlayingPlaylistId) {
      if (activePlayingPlaylistId === 'liked_songs') {
        const likedIds = new Set((favorites || []).map(f => (typeof f === 'string' ? f : f?.id)));
        const likedList = (allTracks || []).filter(t => likedIds.has(t.id));
        if (likedList.length > 0) return likedList;
      }
      try {
        const unified = getUnifiedMusiclyPlaylists(allTracks, publicPlaylists);
        const pl = unified.find(p => p.id === activePlayingPlaylistId);
        if (pl && Array.isArray(pl.tracks) && pl.tracks.length > 0) {
          return pl.tracks;
        }
      } catch (e) { }
      try {
        const foundUserPl = (userPlaylists || []).find(p => p.id === activePlayingPlaylistId);
        if (foundUserPl && Array.isArray(foundUserPl.trackIds)) {
          const plTracks = foundUserPl.trackIds.map(tId => (allTracks || []).find(t => t.id === tId)).filter(Boolean);
          if (plTracks.length > 0) return plTracks;
        }
      } catch (e) { }
    }
    if (activePlaylist && activePlaylist.length > 0) {
      return activePlaylist;
    }
    return (allTracks || []).filter(t => !t?.isCustom || !!t?.isPublic);
  }, [playSource, mineTracks, activePlayingPlaylistId, favorites, allTracks, activePlaylist, publicPlaylists, userPlaylists]);

  // Next track preview matching actual upcoming playback (App.jsx shuffle/queue or Mine Playlist)
  const nextTrack = useMemo(() => {
    if (playSource !== 'own' && upcomingNextTrack) {
      return upcomingNextTrack;
    }
    if (playSource !== 'own' && Array.isArray(customQueue) && customQueue.length > 0) {
      let filteredQueue = customQueue;
      if (!activePlayingPlaylistId && selectedLanguages && selectedLanguages.length > 0) {
        filteredQueue = filteredQueue.filter(t => isTrackInLanguages(t.language, selectedLanguages));
      }
      if (filteredQueue.length > 0) {
        return filteredQueue[0];
      }
    }
    if (!activeSongPool || activeSongPool.length <= 1) return null;
    const currentIndex = activeSongPool.findIndex(t => t.id === activeTrack?.id);
    if (currentIndex === -1) return activeSongPool[0];
    const nextIdx = (currentIndex + 1) % activeSongPool.length;
    return activeSongPool[nextIdx];
  }, [playSource, upcomingNextTrack, customQueue, selectedLanguages, activeSongPool, activeTrack?.id]);

  // Previous track preview matching actual previous playback (App.jsx shuffle history or Mine Playlist)
  const prevTrack = useMemo(() => {
    if (playSource !== 'own' && upcomingPrevTrack) {
      return upcomingPrevTrack;
    }
    if (!activeSongPool || activeSongPool.length <= 1) return null;
    const currentIndex = activeSongPool.findIndex(t => t.id === activeTrack?.id);
    if (currentIndex === -1) return activeSongPool[activeSongPool.length - 1];
    const prevIdx = (currentIndex - 1 + activeSongPool.length) % activeSongPool.length;
    return activeSongPool[prevIdx];
  }, [playSource, upcomingPrevTrack, activeSongPool, activeTrack?.id]);

  // Media gallery photos (greesel_clean_portrait.jpg is the crystal-clear focused central visual)
  const mediaPhotos = useMemo(() => {
    return [
      '/assets/images/greesel_clean_portrait.jpg',
      activeTrack.image || '/assets/images/vibe_card_01.jpg',
      '/assets/images/vibe_card_02.jpg',
      '/assets/images/vibe_card_03.jpg',
      '/assets/images/vibe_card_05.jpg'
    ];
  }, [activeTrack]);

  // Format seconds to mm:ss
  const formatTime = (seconds) => {
    if (isNaN(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Waveform interactive seek handler
  const handleWaveformClick = useCallback((e) => {
    if (!waveformRef.current || !duration) return;
    const rect = waveformRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    const targetTime = pct * duration;
    isUserScrollingRef.current = false;
    if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
    lastTimeRef.current = targetTime;
    setLivePlayTime(targetTime);
    if (onSeek) onSeek(targetTime);
  }, [duration, onSeek]);

  const progressPercent = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div className={`ref-studio-stage ${(isThemeModalOpen || isAdminGalleryOpen) ? 'modal-active' : ''}`} style={themeStyles}>
      {/* Outer blurred warm atmospheric background */}
      <div className="ref-ambient-bg" />

      {/* Floating Top Labels */}
      <div className="ref-outer-topbar">
        <span className="ref-outer-num">02</span>
        <button
          className="ref-outer-badge"
          onClick={onOpenSceneModal}
          title="Change scene theme"
        >
          © musicly studio
        </button>
      </div>

      {/* =====================================================================
          MAIN CHASSIS CONTAINER (Exact match to reference photo)
         ===================================================================== */}
      <div className="ref-chassis-card">
        {/* -------------------------------------------------------------------
            COLUMN 1: LEFT VERTICAL SIDEBAR DOCK
           ------------------------------------------------------------------- */}
        <aside className="ref-sidebar-dock">
          {/* Top Logo Button - Opens About Musicly Experience */}
          <button
            className="ref-logo-btn"
            onClick={() => {
              playClickSound('light');
              if (onOpenAboutUs) {
                onOpenAboutUs();
              } else if (typeof window !== 'undefined') {
                window.history.pushState(null, '', '/about-us');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
            }}
            title="About Musicly"
            aria-label="About Musicly"
          >
            <svg viewBox="0 0 32 32" className="ref-logo-svg" fill="none">
              <path
                d="M6 10 H26 C26 10 26 16 18 16 H6 M6 16 H26 C26 16 26 22 18 22 H6"
                stroke={currentTheme.accentLight || "#ffffff"}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Navigation Icons Group */}
          <div className="ref-sidebar-icons">
            <button
              className="ref-side-btn"
              onClick={() => {
                if (onClose) onClose();
                showToast("Returning to Cozy Bedroom");
              }}
              title="Home (Cozy Bedroom Studio)"
            >
              <Home size={16} />
            </button>

            <button
              className="ref-side-btn"
              onClick={handleLikeClick}
              title={isCurrentFav ? "Remove Favorite" : "Add Favorite"}
            >
              <Star size={16} fill={isCurrentFav ? "#f4a000" : "none"} color={isCurrentFav ? "#f4a000" : "currentColor"} />
            </button>

            <div className="ref-camera-btn-wrapper" ref={quickBgPickerRef}>
              <button
                className={`ref-side-btn ${(isUserAdmin ? isAdminGalleryOpen : isQuickBgPickerOpen) ? 'active' : ''}`}
                onClick={handleCameraClick}
                title={isUserAdmin ? "Studio Visuals Manager (Admin)" : "Choose background visual"}
                aria-label={isUserAdmin ? "Studio Visuals Manager (Admin)" : "Choose background visual"}
              >
                <Camera size={16} />
              </button>

              {!isUserAdmin && isQuickBgPickerOpen && (
                <div className="ref-glass-bg-picker-flyout">
                  <div className="ref-glass-bg-picker-grid">
                    {studioBackgrounds.map((bg, idx) => {
                      const bgUrl = typeof bg === 'string' ? bg : bg.url;
                      if (!bgUrl || bgUrl.startsWith('data_ref:')) return null;
                      const isChunked = bgUrl.startsWith('firestore_chunk://');
                      const isSelected = activeVisualUrl ? (bgUrl === activeVisualUrl) : ((mediaPhotoIndex % (studioBackgrounds.length || 1)) === idx);
                      const isVideo = (typeof bg === 'object' && bg.type === 'video') || isLiveVisual(bgUrl);
                      const thumbUrl = (typeof bg === 'object' && bg?.thumbUrl) ? bg.thumbUrl : getStudioWallpaperThumbUrl(bgUrl);

                      return (
                        <button
                          key={`${bg.id || 'quick-bg'}-${idx}-${bgUrl.slice(-24)}`}
                          type="button"
                          className={`ref-glass-bg-thumb-btn ${isSelected ? 'selected' : ''}`}
                          onMouseEnter={() => {
                            if (isChunked) {
                              resolveCloudVisualUrl(bgUrl).catch(() => {});
                            } else if (!isVideo && bgUrl && !bgUrl.startsWith('data:')) {
                              const pre = new Image();
                              pre.src = getStudioWallpaperOptimizedUrl(bgUrl);
                            }
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectStudioBg(idx, bg);
                            showToast("Studio visual updated");
                          }}
                          title={bg?.title || `Select visual ${idx + 1}`}
                        >
                          {isChunked ? (
                            <>
                              <div className="ref-glass-bg-thumb-media" style={{ background: 'rgba(255,255,255,0.04)' }} />
                              {isVideo && (
                                <span
                                  style={{
                                    position: 'absolute',
                                    left: 5,
                                    bottom: 5,
                                    padding: '1px 5px',
                                    borderRadius: 999,
                                    fontSize: 8,
                                    fontWeight: 700,
                                    letterSpacing: '0.06em',
                                    background: 'rgba(0, 0, 0, 0.65)',
                                    color: '#ffb703',
                                    border: '1px solid rgba(255, 183, 3, 0.35)',
                                    pointerEvents: 'none',
                                  }}
                                >
                                  LIVE
                                </span>
                              )}
                            </>
                          ) : isVideo ? (
                            <>
                              <video
                                key={`vid-${bg.id || idx}-${bgUrl}`}
                                src={bgUrl}
                                autoPlay
                                loop
                                muted
                                playsInline
                                preload="auto"
                                className="ref-glass-bg-thumb-media"
                              />
                              <span
                                style={{
                                  position: 'absolute',
                                  left: 5,
                                  bottom: 5,
                                  padding: '1px 5px',
                                  borderRadius: 999,
                                  fontSize: 8,
                                  fontWeight: 700,
                                  letterSpacing: '0.06em',
                                  background: 'rgba(0, 0, 0, 0.65)',
                                  color: '#ffb703',
                                  border: '1px solid rgba(255, 183, 3, 0.35)',
                                  pointerEvents: 'none',
                                }}
                              >
                                LIVE
                              </span>
                            </>
                          ) : (
                            <img
                              key={`img-${bg.id || idx}-${thumbUrl}`}
                              src={thumbUrl}
                              alt=""
                              className="ref-glass-bg-thumb-media"
                              loading="eager"
                              decoding="async"
                              onError={(e) => {
                                if (e.currentTarget.dataset.fallbackTried !== '1' && bgUrl && thumbUrl !== bgUrl) {
                                  e.currentTarget.dataset.fallbackTried = '1';
                                  e.currentTarget.src = bgUrl;
                                }
                              }}
                            />
                          )}
                          {isSelected && (
                            <div className="ref-glass-bg-thumb-check">
                              <Check size={10} strokeWidth={3} />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              className="ref-side-btn"
              onClick={() => {
                if (onOpenPlaylistDrawer) onOpenPlaylistDrawer();
                showToast("Opening Music Library & Queue");
              }}
              title="Music Library & Queue"
            >
              <Briefcase size={16} />
            </button>

            {onToggleAudioOutputMode && (
              <button
                className={`ref-side-btn ${audioOutputMode === 'speaker' ? 'speaker-active-side-btn' : ''}`}
                onClick={() => {
                  onToggleAudioOutputMode();
                  showToast(audioOutputMode === 'speaker' ? "Switched to Headphone Mode" : "Switched to Speaker Mode (Room Audio Boost active)");
                }}
                title={audioOutputMode === 'speaker' ? "Speaker Mode Active (Click for Headphones)" : "Headphone Mode Active (Click for Speaker Mode)"}
              >
                {audioOutputMode === 'speaker' ? <Speaker size={16} /> : <Headphones size={16} />}
              </button>
            )}
          </div>

          {/* User Profile Avatar with Gold Rim (Right-click for anonymous avatar picker) */}
          <button
            ref={avatarBtnRef}
            className="ref-avatar-btn"
            onClick={() => {
              if (avatarLongPressTriggeredRef.current) {
                avatarLongPressTriggeredRef.current = false;
                return;
              }
              if (onOpenAuthModal) onOpenAuthModal();
              showToast(!isAnonymousUser ? `Profile: ${user.displayName || 'User'}` : "Opening Sign In / Profile");
            }}
            onTouchStart={(e) => {
              if (!isAnonymousUser && !isUserAdmin) return;
              avatarLongPressTriggeredRef.current = false;
              const targetEl = e.currentTarget;
              if (avatarLongPressTimerRef.current) clearTimeout(avatarLongPressTimerRef.current);
              avatarLongPressTimerRef.current = setTimeout(() => {
                avatarLongPressTriggeredRef.current = true;
                const rect = targetEl.getBoundingClientRect();
                const top = Math.max(12, Math.min(rect.top - 16, window.innerHeight - 180));
                const left = Math.max(12, Math.min(rect.right + 12, window.innerWidth - 260));
                setAnonAvatarPickerPos({ left, top });
              }, 420);
            }}
            onTouchEnd={() => {
              if (avatarLongPressTimerRef.current) {
                clearTimeout(avatarLongPressTimerRef.current);
                avatarLongPressTimerRef.current = null;
              }
            }}
            onTouchMove={() => {
              if (avatarLongPressTimerRef.current) {
                clearTimeout(avatarLongPressTimerRef.current);
                avatarLongPressTimerRef.current = null;
              }
            }}
            onContextMenu={(e) => {
              if (!isAnonymousUser && !isUserAdmin) return;
              e.preventDefault();
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const top = Math.max(12, Math.min(rect.top - 16, window.innerHeight - 160));
              const left = Math.min(rect.right + 52, window.innerWidth - 260);
              setAnonAvatarPickerPos(prev => prev ? null : { left, top });
            }}
            title={!isAnonymousUser ? (isUserAdmin ? `${user.displayName || 'Admin'} (Right-click to manage avatars)` : (user.displayName || 'Profile')) : 'Log In / Profile (Right-click to choose avatar)'}
          >
            <img
              src={displayedAvatarSrc}
              alt="User profile avatar"
              className="ref-avatar-img"
            />
          </button>

          {/* Audio & Equalizer Settings Icon */}
          <button
            className="ref-side-btn"
            onClick={() => {
              if (onOpenAudioSettings) onOpenAudioSettings();
              showToast("Opening Audio & Equalizer Settings");
            }}
            title="Audio & Equalizer Settings"
          >
            <BarChart2 size={16} />
          </button>

          {/* 3x3 Grid Apps / Scenes Icon */}
          <button
            className="ref-side-btn"
            onClick={() => {
              if (onOpenSceneModal) onOpenSceneModal();
              showToast("Opening Room Themes & Scenes");
            }}
            title="Open Scenes Menu"
          >
            <Grid size={16} />
          </button>

          {/* Bottom Dual Pill Container */}
          <div className="ref-dual-pill-container">
            <button
              className={`ref-dual-pill-btn ${activeAmbientCount > 0 ? 'ambient-active' : ''}`}
              onClick={() => {
                if (onOpenAmbient) onOpenAmbient();
                showToast("Opening Ambience Mixer");
              }}
              title="Ambience Soundscapes Mixer"
            >
              <SlidersHorizontal size={14} />
            </button>
            <button
              className={`ref-dual-pill-btn ${isThemeModalOpen ? 'theme-btn-active' : ''} ${isAutoTheme ? 'theme-auto-synced' : ''}`}
              onClick={() => {
                setIsThemeModalOpen(prev => !prev);
              }}
              title={isAutoTheme ? "Studio Atmosphere: Auto-matched with Background (Click to customize)" : "Studio Atmosphere Color Themes (Palettes)"}
            >
              <span className="ref-dual-pill-subdot" />
            </button>
          </div>
        </aside>

        {/* -------------------------------------------------------------------
            COLUMN 2: CENTER FEATURED PHOTO STAGE & SPEECH BUBBLE NOTCH
           ------------------------------------------------------------------- */}
        {/* -------------------------------------------------------------------
            COLUMN 2: CENTER FEATURED PHOTO STAGE & COMPOSITION (EXACT MATCH IMAGE 2)
           ------------------------------------------------------------------- */}
        <section className="ref-center-stage">
          <div className="ref-main-photo-frame">
            {isLiveVisual(currentStudioBgUrl) ? (
              <video
                key={currentStudioBgUrl}
                ref={bgVisualRef}
                src={currentStudioBgUrl}
                autoPlay
                loop
                muted
                playsInline
                onLoadedData={(e) => evaluateForestVisual(e.currentTarget)}
                className="ref-main-photo-img"
              />
            ) : (
              <>
                {getStudioWallpaperThumbUrl(currentStudioBgUrl) !== currentStudioBgUrl && (
                  <img
                    src={getStudioWallpaperThumbUrl(currentStudioBgUrl)}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className="ref-main-photo-img"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      zIndex: 1,
                      filter: 'blur(8px)',
                      transform: 'scale(1.03)',
                      pointerEvents: 'none'
                    }}
                  />
                )}
                <img
                  key={currentStudioBgUrl}
                  ref={bgVisualRef}
                  src={getStudioWallpaperOptimizedUrl(currentStudioBgUrl)}
                  alt={activeTrack.title || "Studio Visual"}
                  fetchPriority="high"
                  decoding="async"
                  onLoad={(e) => evaluateForestVisual(e.currentTarget)}
                  onError={(e) => {
                    if (e.currentTarget.dataset.fallbackTried !== '1' && currentStudioBgUrl && e.currentTarget.src !== currentStudioBgUrl) {
                      e.currentTarget.dataset.fallbackTried = '1';
                      e.currentTarget.src = currentStudioBgUrl;
                    }
                  }}
                  className="ref-main-photo-img"
                />
              </>
            )}

            {/* 🍂 Falling Autumn Leaves (active only for the misty forest background, full screen) */}
            {showFallingLeaves && (
              <FallingLeaves
                fullScreen
                respectReducedMotion={false}
                zIndex={9999}
                count={28}
                size={[12, 22]}
                speed={[0.45, 1.05]}
                wind={[-0.2, 0.45]}
                opacity={0.82}
                colors={['#d97706', '#b45309', '#f59e0b', '#dc2626', '#84cc16']}
              />
            )}

            {/* Vertical Volume Slider on Edge ("from below") */}
            <EdgeVolumeSlider
              volume={volume}
              onVolumeChange={onVolumeChange}
              accentColor={currentTheme?.accent || '#f4a000'}
            />

            {/* Top Navigation Floating Badges & Center Canopy */}
            <div className="ref-photo-top-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  className="ref-badge-back-home"
                  onClick={prevTrack ? handlePrevSong : onClose}
                  title={prevTrack ? `Previous: ${prevTrack.title} (Click to Play)` : "Return to Cozy Bedroom Studio"}
                >
                  <span className="ref-badge-arrow">◀◀</span> <span>{prevTrack ? (prevTrack.title.length > 14 ? `${prevTrack.title.substring(0, 13)}…` : prevTrack.title) : 'Back to Home'}</span>
                </button>
              </div>

              {/* 🌟 Top Center Canopy Box: Live Listeners & AI Controls */}
              <div
                className={`ref-badge-center-stats ${isCanopyOpen || isAirControlsActive ? 'is-open is-hovered' : ''}`}
                onMouseEnter={handleCanopyMouseEnter}
                onMouseLeave={handleCanopyMouseLeave}
                title="Top Canopy Controls (Hover to drop down, stays 1s)"
              >
                {/* 1. Live Listeners Count: Green Dot + Number (No 'in tuned' text) */}
                <div className="ref-canopy-stat-item ref-canopy-listeners" title={`Live listeners: ${listeners} active`}>
                  <span className="live-dot pulse-glow" />
                  <span className="ref-stat-num">{listeners}</span>
                </div>

                {/* 2. Air Controls Hand Button */}
                <button
                  id="btn-air-controls"
                  type="button"
                  className={`ref-canopy-btn ref-canopy-air-btn ${isAirControlsActive ? 'highlight-active active' : ''}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    playClickSound();
                    if (onOpenAirControls) {
                      onOpenAirControls();
                    }
                    showToast(!isAirControlsActive ? "Air Controls active (Webcam gestures enabled)" : "Air Controls turned off");
                  }}
                  title={isAirControlsActive ? "Air Controls Active (Webcam AI Running) — Click to disable" : "Air Controls — Control playback with webcam hand gestures (Click to enable)"}
                  aria-label="Air Controls"
                >
                  <Hand size={16} />
                  <span className={`air-hand-dot ${isAirControlsActive ? 'active' : ''}`} />
                </button>

                {/* 3. Voice Control Mic Button */}
                {voiceManager && (
                  <VoiceControlUI voiceManager={voiceManager} user={user} isAdmin={isAdmin} />
                )}
              </div>

              <button
                className="ref-badge-next-song"
                onClick={handleNextSong}
                title={`Next: ${nextTrack ? nextTrack.title : 'Next Track'}`}
              >
                <span>{nextTrack ? (nextTrack.title.length > 14 ? `${nextTrack.title.substring(0, 13)}…` : nextTrack.title) : 'Next Track'}</span> <span className="ref-badge-arrow">▶▶</span>
              </button>
            </div>

            {/* Floating Touch Action Button (Play / Pause toggle) */}
            <button
              className={`ref-floating-hand-btn ${isPlaying ? 'playing-pulse' : ''}`}
              onClick={() => {
                if (onTogglePlay) onTogglePlay();
                showToast(isPlaying ? "Paused" : "Playing track");
              }}
              title={isPlaying ? "Pause playback" : "Play track"}
            >
              <Hand size={22} color="#ffffff" />
            </button>

            {/* Bottom-Right Frosted Glass Artist Card */}
            <div className="ref-frosted-artist-card">
              <div className="ref-script-title-wrapper">
                <div className="ref-script-artist-lines">
                  <span className="ref-script-line1">MUSICLY</span>
                </div>
                <span className="ref-script-accent-x">X</span>
              </div>

              {/* Source Selector: musicly or own */}
              <div className="ref-source-selector">
                <button
                  type="button"
                  className={`ref-source-btn ${playSource === 'musicly' ? 'active' : ''}`}
                  onClick={() => handleSourceChange('musicly')}
                  title="Play from Musicly catalog"
                >
                  musicly
                </button>
                <span className="ref-source-sep">or</span>
                <button
                  type="button"
                  className={`ref-source-btn ${playSource === 'own' ? 'active' : ''}`}
                  onClick={() => handleSourceChange('own')}
                  title="Play strictly from your private Mine Playlist"
                >
                  own
                </button>
              </div>

              {/* Transparent Black Dead Poets Society Quote Pill */}
              <div
                className="ref-quote-pill-transparent"
                title="Dead Poets Society"
              >
                <Quote size={12} className="ref-quote-pill-icon" style={{ color: currentTheme?.accent || '#f59e0b' }} />
                <span className="ref-quote-pill-text">"{dpsQuote.quote}"</span>
              </div>
            </div>

            {/* Bottom-Left Speech Bubble Island with 3D Flip */}
            <div className={`ref-speech-bubble-island-container ${isLyricsOpen ? 'is-flipped' : ''}`}>
              <div className="ref-island-flip-card">

                {/* FRONT FACE: Artist & Track Info */}
                <div className="ref-island-face ref-island-front">
                  <button
                    type="button"
                    className="ref-lyrics-toggle-btn"
                    onClick={() => {
                      setIsLyricsOpen(true);
                      playClickSound('light');
                    }}
                    title="Flip card to view synchronized lyrics"
                  >
                    <Mic2 size={12} className="ref-lyrics-icon" />
                    <span className="ref-lyrics-text">Lyrics</span>
                    {lyricsData?.isSynced && <span className="ref-lyrics-synced-indicator" />}
                  </button>

                  <div className="ref-bubble-artist">
                    <span className="ref-artist-header">Artist</span>
                    <button
                      className="ref-artist-val-btn"
                      onClick={() => {
                        navigator.clipboard?.writeText(activeTrack?.artist || "Musicly Artist");
                        showToast(`Copied: ${activeTrack?.artist || "Musicly Artist"}`);
                      }}
                      title="Click to copy artist name"
                    >
                      <span className="ref-artist-name">
                        {activeTrack?.artist || 'Musicly Artist'}
                      </span>
                    </button>
                  </div>

                  <div className="ref-bubble-meta-date">
                    <span className="ref-date-header">Now Playing</span>
                    <div className="ref-date-row" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="ref-date-num" style={{ fontSize: '0.82rem', fontWeight: 700, maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {activeTrack?.title || 'Track'}
                      </span>
                      <button
                        type="button"
                        className={`ref-top-stat-btn ref-now-playing-heart-btn ${isHeartActive ? 'is-fav is-favorited' : ''} ${justLiked ? 'just-liked' : ''}`}
                        onClick={handleLikeClick}
                        onPointerDown={(e) => {
                          if (e && e.stopPropagation) e.stopPropagation();
                        }}
                        title={isHeartActive ? "Hearted (Click to remove)" : "Heart song"}
                        aria-label={isHeartActive ? "Unlike track" : "Like track"}
                      >
                        {justLiked && (
                          <span className="minimal-like-aura" aria-hidden="true" style={{ pointerEvents: 'none' }}>
                            <span className="zen-ripple-ring" />
                            <span className="zen-glow-bloom" />
                            <span className="zen-floating-mini-heart">❤️</span>
                            <span className="zen-sparkle s-1" />
                            <span className="zen-sparkle s-2" />
                            <span className="zen-sparkle s-3" />
                            <span className="zen-sparkle s-4" />
                            <span className="zen-sparkle s-5" />
                            <span className="zen-sparkle s-6" />
                          </span>
                        )}
                        <span className={`ref-stat-num ${justLiked ? 'stat-num-pop' : ''}`}>{likeCount}</span>
                        <Heart
                          size={15}
                          className={`heart-icon ${justLiked ? 'heart-zen-pop' : ''}`}
                          fill={isHeartActive ? "#ff4d6d" : "transparent"}
                          color={isHeartActive ? "#ff4d6d" : "rgba(255, 255, 255, 0.85)"}
                          strokeWidth={2}
                          style={{
                            fill: isHeartActive ? '#ff4d6d' : 'transparent',
                            color: isHeartActive ? '#ff4d6d' : 'rgba(255, 255, 255, 0.85)',
                            stroke: isHeartActive ? '#ff4d6d' : 'rgba(255, 255, 255, 0.85)',
                            filter: isHeartActive ? 'drop-shadow(0 0 10px rgba(255, 77, 109, 0.85))' : 'none'
                          }}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                {/* BACK FACE: Full-Box Synchronized Lyrics inside this exact box */}
                <div className="ref-island-face ref-island-back">
                  {/* Floating Flip-Back to Info Button with Musicly Icon (unclipped) */}
                  <button
                    type="button"
                    className="ref-lyrics-toggle-btn is-active ref-lyrics-musicly-btn"
                    onClick={() => {
                      setIsLyricsOpen(false);
                      playClickSound('light');
                    }}
                    title="Flip back to Song Info"
                    aria-label="Back to Song Info"
                  >
                    <img
                      src="/favicon.svg"
                      alt="Musicly"
                      className="ref-lyrics-musicly-icon"
                    />
                  </button>

                  {/* Fixed Stationary Highlight Bar: Anchored permanently in the center of the card; lyrics glide naturally through it */}
                  {lyricsData?.lines && lyricsData.lines.length > 0 && !isLyricsLoading && !lyricsData?.instrumental && (
                    <div className="ref-island-lyrics-fixed-bar" aria-hidden="true" />
                  )}

                  {/* Full-Box Lyrics Container */}
                  <div
                    ref={lyricsContainerRef}
                    className="ref-island-lyrics-content is-full-box"
                    onScroll={handleLyricsManualScroll}
                  >
                    {isLyricsLoading ? (
                      <LyricsSkeleton lines={7} />
                    ) : lyricsData?.instrumental ? (
                      <div className="ref-island-lyrics-empty">
                        <Music size={16} style={{ opacity: 0.5 }} />
                        <span>Instrumental (no lyrics)</span>
                      </div>
                    ) : lyricsData?.lines && lyricsData.lines.length > 0 ? (
                      <div className="ref-island-lyrics-stream">
                        {lyricsData.lines.map((line, idx) => {
                          const isActive = idx === activeLineIndex;
                          const isPassed = activeLineIndex !== -1 && idx < activeLineIndex;
                          return (
                            <div
                              key={idx}
                              ref={isActive ? activeLineRef : null}
                              className={`ref-island-lyric-line ${isActive ? 'is-active' : ''} ${isPassed ? 'is-passed' : ''}`}
                              onClick={() => {
                                const targetTime = line.time !== undefined
                                  ? line.time
                                  : (lyricsData?.lines?.length > 0 ? (idx / lyricsData.lines.length) * (duration || 180) : undefined);
                                if (targetTime !== undefined && onSeek) {
                                  isUserScrollingRef.current = false;
                                  if (userScrollTimeoutRef.current) clearTimeout(userScrollTimeoutRef.current);
                                  lastTimeRef.current = targetTime;
                                  setLivePlayTime(targetTime);
                                  onSeek(targetTime);
                                  setTimeout(() => {
                                    scrollToActiveLyricLine('smooth');
                                  }, 20);
                                }
                              }}
                            >
                              <span className="ref-island-lyric-text">{line.text}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="ref-island-lyrics-empty">
                        <span>Lyrics unavailable</span>
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>

            {/* Micro Toast Feedback */}
            {toastMsg && (
              <div className="ref-center-toast" style={{ borderColor: currentTheme.accent }}>
                {toastMsg}
              </div>
            )}
          </div>
        </section>

        {/* -------------------------------------------------------------------
            COLUMN 3: RIGHT WIDGET STACK (Mini Player, Stats & Media)
           ------------------------------------------------------------------- */}
        <aside className="ref-right-column">
          {/* 1. Musicly Header & Song Language Pills */}
          <div className="ref-hometown-row">
            <div className="ref-musicly-top-meta">
              <span className="ref-musicly-top-label">Musicly</span>
            </div>

            {/* Song Language Selection Pills */}
            <div className="ref-genre-tags-row ref-lang-tags-row" role="group" aria-label="Song Language Selection">
              {LANGUAGES.map((lang) => {
                const isActive = activeLangs.some(l => l.toLowerCase() === lang.toLowerCase());
                return (
                  <button
                    key={lang}
                    type="button"
                    className={`ref-tag-pill ref-lang-pill ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleLanguageClick(lang)}
                    title={
                      isActive
                        ? `Selected: ${lang} (click to deselect)`
                        : `Select ${lang} songs`
                    }
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1b. Adaptive Neomorphic Search Bar (Changes color with active background image) */}
          <div
            ref={studioSearchRef}
            className={`ref-neo-search-wrap ${isStudioSearchFocused ? 'is-focused' : ''} ${studioSearchQuery.trim() ? 'has-query' : ''}`}
          >
            <div className="ref-neo-search-shell">
              <Search size={13} className="ref-neo-search-icon" />
              <input
                type="text"
                className="ref-neo-search-input"
                placeholder="Search songs, artists..."
                value={studioSearchQuery}
                onFocus={() => setIsStudioSearchFocused(true)}
                onChange={(e) => {
                  setStudioSearchQuery(e.target.value);
                  setIsStudioSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Escape') {
                    setIsStudioSearchFocused(false);
                    e.currentTarget.blur();
                  } else if (e.key === 'Enter' && studioSearchResults.length > 0) {
                    e.preventDefault();
                    handleSelectStudioSearchTrack(studioSearchResults[0]);
                  }
                }}
                aria-label="Search songs in studio"
              />
              {studioSearchQuery && (
                <button
                  type="button"
                  className="ref-neo-search-clear"
                  onClick={() => {
                    setStudioSearchQuery('');
                    setIsStudioSearchFocused(true);
                  }}
                  title="Clear search"
                  aria-label="Clear search"
                >
                  <X size={11} />
                </button>
              )}
            </div>

            {isStudioSearchFocused && studioSearchQuery.trim() && (
              <div className="ref-neo-search-dropdown" role="listbox">
                {studioSearchResults.length > 0 ? (
                  studioSearchResults.map((track) => {
                    const isCurrent = currentTrack?.id === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        className={`ref-neo-search-item ${isCurrent ? 'is-current' : ''}`}
                        onClick={() => handleSelectStudioSearchTrack(track)}
                      >
                        <img
                          src={getSafeTrackCover(track.cover)}
                          alt=""
                          className="ref-neo-search-thumb"
                          onLoad={handleTrackCoverLoad}
                          onError={handleTrackCoverError}
                        />
                        <div className="ref-neo-search-meta">
                          <span className="ref-neo-search-title">{track.title || track.name}</span>
                          <span className="ref-neo-search-artist">{track.artist || 'Unknown Artist'}</span>
                        </div>
                        <Play size={11} fill="currentColor" className="ref-neo-search-play" />
                      </button>
                    );
                  })
                ) : (
                  <div className="ref-neo-search-empty">No matching songs found</div>
                )}
              </div>
            )}
          </div>

          {/* 2. Amber Gadget Player Box */}
          <div className="ref-gadget-player-box">
            {/* 3 Top Speaker Dots */}
            <div className="ref-gadget-speaker-dots">
              <span className="ref-dot" />
              <span className="ref-dot" />
              <span className="ref-dot" />
            </div>

            {/* Solid Golden Screen with dynamic waveform visualizer and song name */}
            <div className="ref-gadget-screen">
              <div className="ref-gadget-screen-header">
                <span className="ref-gadget-song-title" title={activeTrack.title}>
                  {activeTrack.title || 'Untitled Track'}
                </span>
                <span className="ref-gadget-song-artist" title={activeTrack.artist}>
                  {activeTrack.artist || 'Unknown Artist'}
                </span>
              </div>

              {/* Internal subtle equalizer bars when playing */}
              <div className="ref-screen-equalizer">
                {Array.from({ length: 9 }).map((_, i) => (
                  <span
                    key={i}
                    className={`ref-eq-bar ${isPlaying ? 'animating' : ''}`}
                    style={{ animationDelay: `${i * 0.12}s` }}
                  />
                ))}
              </div>
            </div>

            {/* Seek Bar with Playhead Dot */}
            <div
              ref={waveformRef}
              className="ref-gadget-seek-track"
              onClick={handleWaveformClick}
              title="Seek audio track"
            >
              <div className="ref-gadget-seek-bg" />
              <div
                className="ref-gadget-seek-fill"
                style={{ width: `${progressPercent}%` }}
              />
              <div
                className="ref-gadget-seek-thumb"
                style={{ left: `${progressPercent}%` }}
              />
            </div>

            {/* Gold Transport Buttons */}
            <div className="ref-gadget-controls-row">
              <button
                className="ref-gadget-btn"
                onClick={handlePrevSong}
                title="Previous track"
              >
                ◀◀
              </button>

              <button
                className="ref-gadget-btn ref-gadget-play-btn"
                onClick={onTogglePlay}
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? "❚❚" : "▶"}
              </button>

              <button
                className="ref-gadget-btn"
                onClick={handleNextSong}
                title="Next track"
              >
                ▶▶
              </button>
            </div>

            {/* Currently Playing Playlist Badge */}
            {activePlayingPlaylistName && (
              <div
                className="ref-gadget-playlist-banner"
                title={`Currently playing from: ${activePlayingPlaylistName} • Click to open playlist`}
                onClick={onOpenPlaylistDrawer}
              >
                <span className="ref-gadget-playlist-disc">💿</span>
                <span className="ref-gadget-playlist-name">{activePlayingPlaylistName}</span>
              </div>
            )}
          </div>

          {/* 3. Live Current Time & Year Clock Card */}
          {(() => {
            const clockYear = studioTime.getFullYear();
            const rawHours = studioTime.getHours();
            const rawMinutes = studioTime.getMinutes();
            const rawSeconds = studioTime.getSeconds();
            const ampm = rawHours >= 12 ? 'PM' : 'AM';
            const displayHours = is24Hour ? String(rawHours).padStart(2, '0') : String(rawHours % 12 || 12);
            const displayMinutes = String(rawMinutes).padStart(2, '0');
            const fullDateStr = studioTime.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
            const clockHourAngle = ((rawHours % 12) + rawMinutes / 60) * 30;
            const clockMinuteAngle = (rawMinutes + rawSeconds / 60) * 6;

            return (
              <div
                className="ref-years-active-box ref-live-clock-card"
                onClick={() => setIs24Hour(prev => !prev)}
                title={`Local Time: ${fullDateStr} • Click to switch 12h/24h format`}
              >
                <div className="ref-years-text-col">
                  <span className="ref-years-sublabel">Current Time</span>
                  <div className="ref-years-main-num">
                    <div className="ref-time-digits-box">
                      <span className="ref-num-bold">
                        {displayHours}<span className="ref-clock-colon">:</span>{displayMinutes}
                      </span>
                      <span className="ref-time-year-row">{clockYear}</span>
                    </div>
                    {!is24Hour && <span className="ref-time-ampm">{ampm}</span>}
                  </div>
                </div>

                {/* Circular Golden Gauge with Dynamic Live Clock Hands */}
                <div className="ref-clock-gauge" title={`${displayHours}:${displayMinutes} ${!is24Hour ? ampm : ''} • Year ${clockYear}`}>
                  <div className="ref-clock-inner-disc">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      {/* Pivot Pin */}
                      <circle cx="10" cy="10" r="1.6" fill={currentTheme.accent || "#f4a000"} />
                      {/* Hour Hand */}
                      <line
                        x1="10" y1="10" x2="10" y2="4.8"
                        stroke={currentTheme.accent || "#f4a000"}
                        strokeWidth="2"
                        strokeLinecap="round"
                        transform={`rotate(${clockHourAngle} 10 10)`}
                      />
                      {/* Minute Hand */}
                      <line
                        x1="10" y1="10" x2="10" y2="2.5"
                        stroke="#ffffff"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        opacity="0.95"
                        transform={`rotate(${clockMinuteAngle} 10 10)`}
                      />
                    </svg>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 4. Genre Selector Box (Click & Scroll to Change Song Genre) */}
          <div className="ref-media-section ref-genre-section">
            <div className="ref-media-header">
              <div className="ref-genre-header-left">
                <span className="ref-media-title">Genre</span>
                <span className="ref-genre-counter-pill">
                  {currentGenreIndex + 1}/{availableStudioGenres.length}
                </span>
              </div>
              <div className="ref-media-arrows">
                <button
                  onClick={(e) => { e.stopPropagation(); changeGenre(-1); }}
                  title="Previous genre"
                >
                  ◀◀
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); changeGenre(1); }}
                  title="Next genre"
                >
                  ▶▶
                </button>
              </div>
            </div>

            {/* Floating Pure Glass Capsule Genre Selector with Genre Specific Background Image */}
            <div
              ref={genreBoxRef}
              className="ref-genre-glass-capsule"
              onClick={() => changeGenre(1)}
              title="Click or scroll mouse wheel to switch genre & songs"
              role="button"
              tabIndex={0}
            >
              {/* Specific Genre Background Image Layer */}
              <div
                className="ref-genre-box-bg-image"
                style={{
                  backgroundImage: `linear-gradient(rgba(14, 15, 22, 0.44), rgba(14, 15, 22, 0.68)), url(${currentGenreObj.image})`
                }}
              />
              <span className="ref-genre-badge-title">
                {currentGenreObj.name}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* =====================================================================
          BOTTOM FLOATING FOOTER DOCK (URL, 4 Color Swatches, Bookmark & Refresh)
         ===================================================================== */}
      <footer className="ref-outer-bottom-bar">
        {/* Left Website URL */}
        <div className="ref-bottom-web-link">
          <Globe size={14} className="ref-web-icon" />
          <span>www.pinterest.com/danduiild</span>
        </div>

        {/* Center 4 Color Swatches */}
        <div className="ref-color-swatches-dock">
          <div
            className={`ref-swatch swatch-amber ${selectedColorIndex === 0 ? 'selected' : ''}`}
            onClick={() => setSelectedColorIndex(0)}
            title="Amber Palette"
          />
          <div
            className={`ref-swatch swatch-light-gray ${selectedColorIndex === 1 ? 'selected' : ''}`}
            onClick={() => setSelectedColorIndex(1)}
            title="Silver Palette"
          />
          <div
            className={`ref-swatch swatch-dark-slate ${selectedColorIndex === 2 ? 'selected' : ''}`}
            onClick={() => setSelectedColorIndex(2)}
            title="Charcoal Palette"
          />
          <div
            className={`ref-swatch swatch-off-white ${selectedColorIndex === 3 ? 'selected' : ''}`}
            onClick={() => setSelectedColorIndex(3)}
            title="White Palette"
          />
        </div>

        {/* Right Action Buttons */}
        <div className="ref-bottom-right-actions">
          <button
            className="ref-save-later-btn"
            onClick={() => setIsSaved(!isSaved)}
          >
            <span>Save for later</span>
            <Bookmark size={12} fill={isSaved ? "#fff" : "none"} />
          </button>

          {/* Circular Refresh Button */}
          <button
            className="ref-refresh-circle-btn"
            onClick={() => setMediaPhotoIndex((prev) => (prev + 1) % studioBackgrounds.length)}
            title="Refresh layout visual"
          >
            <RotateCw size={15} />
          </button>
        </div>
      </footer>

      {/* Admin Background Gallery Manager Modal */}
      {isUserAdmin && (
        <AdminBackgroundGalleryModal
          isOpen={isAdminGalleryOpen}
          onClose={() => setIsAdminGalleryOpen(false)}
          backgrounds={studioBackgrounds}
          activeBackgroundIndex={mediaPhotoIndex % (studioBackgrounds.length || 1)}
          activeBackgroundUrl={currentStudioBgUrl}
          onSelectBackground={handleSelectStudioBg}
          onAddBackground={handleAddStudioBg}
          onRemoveBackground={handleRemoveStudioBg}
          onResetDefaults={handleResetStudioBgDefaults}
          isAutoCycleBg={isAutoCycleBg}
          onToggleAutoCycleBg={handleToggleAutoCycleBg}
          onShuffleBackground={handleShuffleBackground}
          showToast={showToast}
        />
      )}

      {/* 🎨 Cascading Atmosphere Color Themes Palette Modal */}
      <StudioThemePaletteModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
        autoTheme={autoTheme}
        isAutoTheme={isAutoTheme}
        onToggleAutoTheme={handleToggleAutoTheme}
        onSelectCustomHex={handleSelectCustomHex}
        isAutoCycleBg={isAutoCycleBg}
        onToggleAutoCycleBg={handleToggleAutoCycleBg}
      />

      {/* Anonymous Avatar Picker Popover (Right-click on profile avatar) */}
      {(isAnonymousUser || isUserAdmin) && anonAvatarPickerPos && createPortal(
        <div
          ref={anonAvatarPickerRef}
          className="anon-avatar-picker-glass"
          style={{ left: `${anonAvatarPickerPos.left}px`, top: `${anonAvatarPickerPos.top}px` }}
          role="dialog"
          aria-label="Choose Profile Picture"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="anon-avatar-picker-grid">
            {allAnonAvatars.map((av) => {
              const isSelected = manualAnonAvatarId === av.id || (!manualAnonAvatarId && activeAnonAvatar.id === av.id);
              return (
                <div key={av.id} className="anon-avatar-option-wrap">
                  <button
                    type="button"
                    className={`anon-avatar-option ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectAnonAvatar(av.id)}
                    title={av.label}
                  >
                    <img src={av.src} alt={av.label} className="anon-avatar-option-img" />
                  </button>
                  {isUserAdmin && av.isCustom && (
                    <button
                      type="button"
                      className="anon-avatar-remove-badge"
                      onClick={(e) => handleAdminRemoveAnonAvatar(av.id, e)}
                      title="Remove custom avatar"
                      aria-label="Remove custom avatar"
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>
              );
            })}

            {isUserAdmin && (
              <>
                <button
                  type="button"
                  className="anon-avatar-add-btn"
                  onClick={() => anonAvatarFileInputRef.current?.click()}
                  title="Add new avatar (Admin)"
                  aria-label="Add new avatar"
                >
                  <Plus size={18} />
                </button>
                <input
                  ref={anonAvatarFileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleAdminAddAnonAvatar}
                />
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
