import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from 'react';
import { SkeletonTheme } from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import { SceneSkeletonFallback } from './components/LoadingSkeletons';
import { lazyWithRetry } from './utils/lazyWithRetry';
import TopBar from './components/TopBar';
import Player from './components/Player';
import MobileMinimalUI from './components/MobileMinimalUI';
import MobileLibraryView from './components/MobileLibraryView';
import MobileMinimalLoader from './components/MobileMinimalLoader';
import MobileVinylView from './components/MobileVinylView';
import MobileAfterHoursView from './components/MobileAfterHoursView';
import MobileMinimalStudioView from './components/MobileMinimalStudioView';
import AmbientMixer, { getScaledPresetVolumes } from './components/AmbientMixer';
import InteractiveBackdropHotspots from './components/InteractiveBackdropHotspots';
import ShootingStarSky from './components/ShootingStarSky';
import IndieSnowfallOverlay from './components/IndieSnowfallOverlay';
import CastleFogOverlay from './components/CastleFogOverlay';
import RetroTVMonitor from './components/RetroTVMonitor';
import LofiTurntableHotspot from './components/LofiTurntableHotspot';
import HeavensDoorHotspot from './components/HeavensDoorHotspot';
import AfterglowIntro from './components/AfterglowIntro';
import CinematicOpeningScreen from './components/CinematicOpeningScreen';
import FloatingFeedbackNote from './components/FloatingFeedbackNote';
import AirControlsFeedback from './components/AirControlsFeedback';
import BluetoothAirpodsOverlay from './components/BluetoothAirpodsOverlay';

// Lazy-loaded heavy scenes & modals to keep initial bundle small and startup jitter-free
import PlaylistDrawer from './components/PlaylistDrawer';
const AuthModal = lazyWithRetry(() => import('./components/AuthModal'));
const SceneSelector = lazyWithRetry(() => import('./components/SceneSelector'));
const UploadModal = lazyWithRetry(() => import('./components/UploadModal'));
const FirebaseConfigModal = lazyWithRetry(() => import('./components/FirebaseConfigModal'));
const ChooseYourVibeScene = lazyWithRetry(() => import('./components/ChooseYourVibeScene'));
const AfterglowScene = lazyWithRetry(() => import('./components/AfterglowScene'));
const AfterglowCinematicFilm = lazyWithRetry(() => import('./components/AfterglowCinematicFilm'));
const MinimalStudioScene = lazyWithRetry(() => import('./components/MinimalStudioScene'));
const VinylScene = lazyWithRetry(() => import('./components/VinylScene'));
const MosswoodScene = lazyWithRetry(() => import('./components/MosswoodScene'));
const VelocityScene = lazyWithRetry(() => import('./components/VelocityScene'));
const CoffeeSupportModal = lazyWithRetry(() => import('./components/CoffeeSupportModal'));
const AboutUsExperience = lazyWithRetry(() => import('./components/AboutUsExperience'));
const AdminDashboardModal = lazyWithRetry(() => import('./components/AdminDashboardModal'));
const FeedbackModal = lazyWithRetry(() => import('./components/FeedbackModal'));
const SongRequestModal = lazyWithRetry(() => import('./components/SongRequestModal'));
const CommandPalette = lazyWithRetry(() => import('./components/CommandPalette'));
const KeyboardShortcutsModal = lazyWithRetry(() => import('./components/KeyboardShortcutsModal'));
const AudioSettingsModal = lazyWithRetry(() => import('./components/AudioSettingsModal'));
const AirControlsPreview = lazyWithRetry(() => import('./components/AirControlsPreview'));
const AirControlsModal = lazyWithRetry(() => import('./components/AirControlsModal'));
const AirInstructionsGlassBox = lazyWithRetry(() => import('./components/AirInstructionsGlassBox'));
const AirAiAdminDashboard = lazyWithRetry(() => import('./components/AirAiAdminDashboard'));
const AirAiDatasetCollector = lazyWithRetry(() => import('./components/AirAiDatasetCollector'));
import { airControlsService } from './utils/airControlsService';
import './styles/airControls.css';
import { VoiceControlManager, MUSICLY_ACTIONS } from './voice';
import TourBot from './components/TourBot';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useHeadphoneControls } from './hooks/useHeadphoneControls';
import { useButtonTactileFeedback } from './hooks/useButtonTactileFeedback';
import { TRACKS, SCENES, GENRE_BACKDROPS, isGhazalLanguage, isCountryLanguage, LANGUAGES, isTrackInLanguages, isAutoPlayEligible } from './data/tracks';
import { ambientEngine, playTingSound, resumeAudioSynthContext } from './utils/audioSynth';
import { audioEngine } from './utils/audioEngine';
import { ytEngine, extractYouTubeId } from './utils/youtubePlayer';
import { saveTrackToDB, loadSavedTracksFromDB, deleteTrackFromDB, updateTrackGenresInDB, loadFromLocalCache, subscribeCustomTracks } from './utils/storageDB';
import { loadPublicTracks, publishPublicTrack, updatePublicTrack, deletePublicTrack, getLocalPublicTracks, getDeletedPublicTrackIds, subscribePublicTracks, reconcileLocalPublicTracksToCloud, INITIAL_PURGED_IDS } from './utils/publicLibraryDB';
import { checkIsAdmin, syncUserProfile } from './utils/userModel';
import { downloadYouTubeAudio, generateInstantAudioBlob, triggerFileDownload, convertBlobToMp3 } from './utils/audioDownloader';
import { preloadMusiclyAssets } from './utils/assetPreloader';
import { loadPublicScenes, publishPublicScene, deletePublicScene, loadSceneOverrides, saveSceneOverride, removeSceneOverride, loadSceneVisuals, isLiveVisual, subscribeSceneOverrides, subscribePublicScenes } from './utils/publicScenesDB';
import { subscribeCoffeeDonations, getLocalCoffeeDonations, hasUserDonatedCoffee } from './utils/coffeeLedgerDB';
import { initRealtimeRelay } from './utils/realtimeRelay';
import { loadPublicPlaylists, publishPublicPlaylist, updatePublicPlaylist, deletePublicPlaylist, getLocalPublicPlaylists, getUnifiedMusiclyPlaylists, subscribePublicPlaylists } from './utils/publicPlaylistsDB';
import { getLocalUserPlaylists, saveUserPlaylists, getLocalUserFavorites, loadUserFavorites, saveUserFavorites, subscribeUserFavorites } from './utils/userPlaylistsDB';
import { subscribeFeedback } from './utils/feedbackDB';
import { subscribeSongRequests, getMySongRequestIds, updateSongRequestStatus, loadSongRequests } from './utils/songRequestsDB';
import { initMusiclyLenis } from './utils/lenisManager';
import { loadSavedWebappTheme, applyWebappTheme, resetWebappTheme } from './utils/aiThemeGenerator';
import { resolveOriginalTrack, resolveTrackAudioStreamAsync, isDirectPlayableAudio } from './utils/originalTrackResolver';
import { deduplicateTracks, findDuplicateTrack } from './utils/trackDeduplicator';
import { detectSongLanguage, detectSongSections } from './utils/languageDetector';
import { detectLightBackground } from './utils/themeExtractor';
import { auth, functions, onAuthStateChanged, signOut } from './firebase';
import { 
  purgeLegacyAudioSettings, 
  logAudioOutputDiagnostics, 
  normalizeVolume 
} from './utils/audioOutputManager';

export default function App() {
  // Universal cool button tactile feedback on any click/tap
  useButtonTactileFeedback();

  // Audio & Library state
  const [publicTracks, setPublicTracks] = useState(() => getLocalPublicTracks());
  const [customTracks, setCustomTracks] = useState([]);
  const [adminAlertsSeenAt, setAdminAlertsSeenAt] = useState(() => {
    try {
      return Number(localStorage.getItem('musicly_admin_alerts_seen_at') || 0);
    } catch {
      return 0;
    }
  });
  const [latestAdminAlertAt, setLatestAdminAlertAt] = useState(0);
  const [previewTrack, setPreviewTrack] = useState(null);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [currentTrackId, setCurrentTrackId] = useState(() => {
    try {
      const saved = localStorage.getItem('musicly_last_track_id');
      if (saved) return saved;
    } catch (e) {}
    return TRACKS[0]?.id || 'lofi-1';
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(173);
  const [playbackRate, setPlaybackRate] = useState(1.0);

  useEffect(() => {
    audioEngine.setPlaybackRate(playbackRate);
  }, [playbackRate]);

  // Pre-warm frequently used modal/panel chunks during idle time so switching feels instant
  useEffect(() => {
    const warm = () => {
      import('./components/SceneSelector').catch(() => {});
      import('./components/AudioSettingsModal').catch(() => {});
      import('./components/AuthModal').catch(() => {});
      import('./components/FeedbackModal').catch(() => {});
      import('./components/UploadModal').catch(() => {});
    };
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, { timeout: 2500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const t = setTimeout(warm, 1400);
    return () => clearTimeout(t);
  }, []);

  const [volume, setVolume] = useState(() => {
    try {
      const saved = localStorage.getItem('musicly_volume');
      if (saved) {
        const parsed = parseFloat(saved);
        return Math.max(0, Math.min(1, isNaN(parsed) ? 0.85 : parsed));
      }
      return 0.85;
    } catch (e) {
      return 0.85;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('musicly_volume', volume.toString());
    } catch (e) {}
  }, [volume]);

  // Purge any legacy device settings and log default audio routing diagnostics on mount
  useEffect(() => {
    purgeLegacyAudioSettings();
    logAudioOutputDiagnostics();
  }, []);

  // Handle system audio device changes (e.g. Bluetooth connected/disconnected, headphones plugged/unplugged)
  useEffect(() => {
    const handleDeviceChange = () => {
      console.log('[Musicly Audio] Output: default (system device change detected)');
      console.log('[Musicly Audio] Playback device: browser default');

      // Wake up Web Audio sound effect contexts if suspended
      resumeAudioSynthContext();

      // If playback was active when the device changed, ensure it continues seamlessly through the new default output
      if (isPlayingRef.current) {
        setTimeout(() => {
          audioEngine.play();
        }, 300);
      }
    };

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
      return () => navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
    }
  }, []);

  // Hydrate saved custom webapp theme if one was applied
  useEffect(() => {
    loadSavedWebappTheme();
  }, []);

  const [isShuffle, setIsShuffle] = useState(true);
  const [repeatMode, setRepeatMode] = useState('off'); // 'off' | 'all' | 'one'

  // Browser route state for cinematic /about-us experience & /admin/air-ai routes
  const [currentRoute, setCurrentRoute] = useState(() => {
    if (typeof window !== 'undefined') {
      const p = window.location.pathname;
      if (p === '/about-us' || p === '/admin/air-ai' || p.startsWith('/admin/air-ai')) {
        return p;
      }
      return '/';
    }
    return '/';
  });

  useEffect(() => {
    const handlePopState = () => {
      const p = window.location.pathname;
      if (p === '/about-us' || p === '/admin/air-ai' || p.startsWith('/admin/air-ai')) {
        setCurrentRoute(p);
      } else {
        setCurrentRoute('/');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path) => {
    if (path === currentRoute) return;
    window.history.pushState(null, '', path);
    setCurrentRoute(path);
  };

  // User Auth & Role state
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAdminDashboardOpen, setIsAdminDashboardOpen] = useState(false);

  // Load official Musicly Public Library tracks (accessible 100% of the time worldwide)
  useEffect(() => {
    let isMounted = true;
    async function initPublicTracks() {
      try {
        const loaded = await loadPublicTracks();
        if (isMounted && loaded && loaded.length > 0) {
          setPublicTracks(loaded);
        }
      } catch (e) {
        console.warn("Public tracks load warning:", e);
      }
    }
    initPublicTracks();

    // Listen to real-time public library change events across tabs/components
    const handlePublicChange = (e) => {
      const deletedId = e.detail?.deletedId;
      if (deletedId) {
        setPublicTracks(prev => prev.filter(t => t.id !== deletedId));
        setDeletedTrackIds(prev => prev.includes(deletedId) ? prev : [...prev, deletedId]);
      } else {
        setPublicTracks(getLocalPublicTracks());
      }
    };
    window.addEventListener('musicly_public_library_changed', handlePublicChange);

    // Cross-device cloud sync: listen in real time for any new songs, edits, or deletions by Admin
    const unsubCloud = subscribePublicTracks((fresh) => {
      if (isMounted && fresh && fresh.length > 0) {
        setPublicTracks(fresh);
      }
    });

    return () => { 
      isMounted = false; 
      window.removeEventListener('musicly_public_library_changed', handlePublicChange);
      if (unsubCloud) unsubCloud();
    };
  }, []);

  // Custom Room Themes & Scenes published by Admin
  const [customScenes, setCustomScenes] = useState([]);
  const [coffeeDonations, setCoffeeDonations] = useState(() => getLocalCoffeeDonations());
  const [coffeeUnlockTick, setCoffeeUnlockTick] = useState(0);

  useEffect(() => {
    const unsubCoffee = subscribeCoffeeDonations((list) => {
      if (Array.isArray(list)) setCoffeeDonations(list);
    });
    const onUnlock = () => setCoffeeUnlockTick((t) => t + 1);
    window.addEventListener('musicly:coffee-unlocked', onUnlock);
    return () => {
      if (typeof unsubCoffee === 'function') unsubCoffee();
      window.removeEventListener('musicly:coffee-unlocked', onUnlock);
    };
  }, []);

  const hasDonatedCoffee = useMemo(() => {
    return hasUserDonatedCoffee(user, coffeeDonations);
  }, [user, coffeeDonations, coffeeUnlockTick]);

  // Load official Musicly Public Room Themes / Scenes (accessible 100% of the time worldwide)
  useEffect(() => {
    let isMounted = true;
    async function initPublicScenes() {
      try {
        const loaded = await loadPublicScenes();
        if (isMounted && loaded && loaded.length > 0) {
          setCustomScenes(loaded);
        }
      } catch (e) {
        console.warn("Public scenes load warning:", e);
      }
    }
    initPublicScenes();

    // Cross-device cloud sync: listen in real time for new/edited custom scenes by Admin
    const unsubCloud = subscribePublicScenes((scenes) => {
      if (isMounted && scenes && scenes.length > 0) {
        setCustomScenes(scenes);
      }
    });

    return () => { 
      isMounted = false; 
      if (unsubCloud) unsubCloud();
    };
  }, []);

  // Scene Image Overrides (Allows Admin to customize theme images for any scene)
  const [sceneOverrides, setSceneOverrides] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('musicly_scene_overrides_cache') || '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    let isMounted = true;
    async function initSceneOverrides() {
      try {
        const loaded = await loadSceneOverrides();
        if (isMounted && loaded && Object.keys(loaded).length > 0) {
          setSceneOverrides(loaded);
        }
      } catch (e) {
        console.warn("Scene overrides load warning:", e);
      }
    }
    initSceneOverrides();

    // Cross-device cloud sync: listen in real time for scene image changes by Admin
    const unsubCloud = subscribeSceneOverrides((overrides) => {
      if (isMounted && overrides) {
        setSceneOverrides(overrides);
      }
    });

    return () => { 
      isMounted = false; 
      if (unsubCloud) unsubCloud();
    };
  }, []);

  // Official Musicly Public Playlists (created exclusively by verified Admin, viewable/playable publicly)
  const [publicPlaylists, setPublicPlaylists] = useState(getLocalPublicPlaylists());

  useEffect(() => {
    let isMounted = true;
    async function initPublicPlaylists() {
      try {
        const loaded = await loadPublicPlaylists();
        if (isMounted && loaded && loaded.length > 0) {
          setPublicPlaylists(loaded);
        }
      } catch (e) {
        console.warn("Public playlists load warning:", e);
      }
    }
    initPublicPlaylists();

    const handlePlaylistsChange = () => {
      setPublicPlaylists(getLocalPublicPlaylists());
    };
    window.addEventListener('musicly_public_playlists_changed', handlePlaylistsChange);

    // Cross-device cloud sync: listen in real time for official playlist changes by Admin
    const unsubCloud = subscribePublicPlaylists((fresh) => {
      if (isMounted && fresh && fresh.length > 0) {
        setPublicPlaylists(fresh);
      }
    });

    return () => {
      isMounted = false;
      window.removeEventListener('musicly_public_playlists_changed', handlePlaylistsChange);
      if (unsubCloud) unsubCloud();
    };
  }, []);

  // Favorites persistence with cross-device cloud sync
  const [favorites, setFavorites] = useState(() => getLocalUserFavorites(user));

  useEffect(() => {
    const localFavs = getLocalUserFavorites(user);
    if (localFavs && localFavs.length > 2) {
      setFavorites(localFavs);
    }

    loadUserFavorites(user).then(favs => {
      if (Array.isArray(favs) && favs.length > 0) {
        setFavorites(favs);
      }
    });

    const unsub = subscribeUserFavorites(user, (freshFavs) => {
      if (Array.isArray(freshFavs) && freshFavs.length > 0) {
        setFavorites(freshFavs);
      }
    });

    return () => {
      if (unsub) unsub();
    };
  }, [user?.uid]);

  // User customizable genre/section overrides for any track in library
  const [genreOverrides, setGenreOverrides] = useState({});

  useEffect(() => {
    const storageKey = (user && !user.isAnonymous) ? `musicly_genre_overrides_${user.uid}` : 'musicly_genre_overrides_guest';
    try {
      const saved = localStorage.getItem(storageKey);
      setGenreOverrides(saved ? JSON.parse(saved) : {});
    } catch (e) {
      setGenreOverrides({});
    }
  }, [user?.uid]);

  useEffect(() => {
    const storageKey = (user && !user.isAnonymous) ? `musicly_genre_overrides_${user.uid}` : 'musicly_genre_overrides_guest';
    try {
      localStorage.setItem(storageKey, JSON.stringify(genreOverrides));
    } catch (e) {}
  }, [genreOverrides, user?.uid]);

  // Load permanently saved uploaded tracks whenever auth user changes
  useEffect(() => {
    if (!user || user.isAnonymous) {
      setCustomTracks([]);
      return;
    }

    // 1. Instant 0ms synchronous load from local cache so tracks show up immediately!
    const instant = loadFromLocalCache(user.uid, user.email);
    if (instant && instant.length > 0) {
      setCustomTracks(instant);
    }

    // 2. Background sync from IndexedDB + Cloud Firestore
    let isMounted = true;
    async function loadPersistedTracks() {
      try {
        const saved = await loadSavedTracksFromDB(user);
        if (isMounted && saved && saved.length > 0) {
          setCustomTracks(saved);
        }
      } catch (e) {
        console.warn("Error loading persisted audio tracks:", e);
      }
    }
    loadPersistedTracks();

    // 3. Real-time multi-device subscription for custom uploaded tracks
    const unsubCustom = subscribeCustomTracks(user, (cloudTracks) => {
      if (isMounted && Array.isArray(cloudTracks)) {
        setCustomTracks(prev => {
          const map = new Map();
          prev.forEach(t => map.set(t.id, t));
          cloudTracks.forEach(t => map.set(t.id, { ...(map.get(t.id) || {}), ...t }));
          return Array.from(map.values());
        });
      }
    });

    return () => {
      isMounted = false;
      if (unsubCustom) unsubCustom();
    };
  }, [user?.uid, user?.email]);

  // 🔄 Cross-device Auto-Reconciliation: Upload any local public tracks cached on this device to Cloud Firestore
  useEffect(() => {
    if (user && !user.isAnonymous && checkIsAdmin(user)) {
      reconcileLocalPublicTracksToCloud(user).then(syncedCount => {
        if (syncedCount > 0) {
          console.log(`[Musicly Cloud Sync] Reconciled and published ${syncedCount} missing tracks to Firestore.`);
        }
      }).catch(err => {
        console.warn("[Musicly Cloud Sync] Auto-reconciliation notice:", err);
      });
    }
  }, [user?.uid]);

  // 🌊 Global Lenis Smooth Scrolling (Root + Nested Modals/Drawers/Scenes)
  useEffect(() => {
    const cleanupLenis = initMusiclyLenis();
    return () => {
      cleanupLenis?.();
    };
  }, []);

  // 🔔 Real-time Admin Notification Dot: listen for new feedback or song requests
  useEffect(() => {
    if (!user || user.isAnonymous || !checkIsAdmin(user)) return;

    const bumpLatest = (items) => {
      if (!Array.isArray(items) || items.length === 0) return;
      let maxTs = 0;
      for (const item of items) {
        const ts = Number(item?.createdAt || item?.timestamp || 0);
        if (ts > maxTs) maxTs = ts;
      }
      if (maxTs > 0) {
        setLatestAdminAlertAt((prev) => (maxTs > prev ? maxTs : prev));
      }
    };

    const unsubFb = subscribeFeedback(bumpLatest);
    const unsubReq = subscribeSongRequests((reqs) => {
      const pending = (reqs || []).filter((r) => !r.status || r.status === 'pending');
      bumpLatest(pending);
    });

    return () => {
      if (unsubFb) unsubFb();
      if (unsubReq) unsubReq();
    };
  }, [user?.uid, user?.email]);

  // 🎵 Real-time User Notification: notify listener in-app when their requested song is uploaded or already uploaded
  const [songRequestNotif, setSongRequestNotif] = useState(null);
  const lastNotifiedReqKeyRef = useRef('');

  const dismissSongRequestNotif = useCallback((notif) => {
    const target = notif || songRequestNotif;
    if (target?.id) {
      try {
        const raw = localStorage.getItem('musicly_seen_approved_requests');
        const seen = raw ? JSON.parse(raw) : [];
        const nextSeen = Array.from(new Set([...(Array.isArray(seen) ? seen : []), target.id, `${target.id}_${target.reviewedAt || ''}`])).slice(-100);
        localStorage.setItem('musicly_seen_approved_requests', JSON.stringify(nextSeen));
      } catch {}
    }
    setSongRequestNotif(null);
  }, [songRequestNotif]);

  const [globalUploadedBanner, setGlobalUploadedBanner] = useState(null);
  const initialApprovedInitRef = useRef(false);
  const seenGlobalApprovedRef = useRef(new Set());
  const globalBannerTimerRef = useRef(null);

  const triggerGlobalUploadedBanner = useCallback((req) => {
    if (!req || req.fulfillmentType === 'already_uploaded') return;
    setGlobalUploadedBanner(req);
    if (globalBannerTimerRef.current) clearTimeout(globalBannerTimerRef.current);
    globalBannerTimerRef.current = setTimeout(() => {
      setGlobalUploadedBanner(null);
    }, 8500);
  }, []);

  useEffect(() => {
    const unsub = subscribeSongRequests((reqs) => {
      if (!Array.isArray(reqs) || reqs.length === 0) return;

      const approvedAll = reqs
        .filter((r) => r?.status === 'approved')
        .sort((a, b) => (b.reviewedAt || b.createdAt || 0) - (a.reviewedAt || a.createdAt || 0));

      if (!initialApprovedInitRef.current) {
        initialApprovedInitRef.current = true;
        approvedAll.forEach((r) => {
          seenGlobalApprovedRef.current.add(`${r.id}_${r.reviewedAt || ''}`);
        });
        const freshUpload = approvedAll.find((r) =>
          r.fulfillmentType !== 'already_uploaded' &&
          r.reviewedAt &&
          Date.now() - r.reviewedAt < 45000
        );
        if (freshUpload) {
          triggerGlobalUploadedBanner(freshUpload);
        }
      } else {
        const newlyUploaded = approvedAll.filter((r) => {
          const key = `${r.id}_${r.reviewedAt || ''}`;
          if (seenGlobalApprovedRef.current.has(key)) return false;
          seenGlobalApprovedRef.current.add(key);
          return r.fulfillmentType !== 'already_uploaded';
        });
        if (newlyUploaded.length > 0) {
          triggerGlobalUploadedBanner(newlyUploaded[0]);
        } else {
          // If the currently displayed banner's title/artist was rectified by admin, refresh it in place
          setGlobalUploadedBanner((prev) => {
            if (!prev) return prev;
            const refreshed = approvedAll.find((r) => r.id === prev.id);
            if (
              refreshed &&
              (refreshed.publishedTitle !== prev.publishedTitle ||
                refreshed.title !== prev.title ||
                refreshed.publicTrackId !== prev.publicTrackId)
            ) {
              return refreshed;
            }
            return prev;
          });
        }
      }

      const myIds = getMySongRequestIds();
      const userEmailLower = user?.email ? user.email.toLowerCase() : '';
      let seen = [];
      try {
        const raw = localStorage.getItem('musicly_seen_approved_requests');
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) seen = parsed;
      } catch {}

      const myReviewed = reqs
        .filter((r) => {
          if (r?.status !== 'approved' && r?.status !== 'rejected') return false;
          const matchesUser =
            (user?.uid && r.userId === user.uid) ||
            (userEmailLower && r.userEmail && r.userEmail.toLowerCase() === userEmailLower) ||
            myIds.includes(r.id);
          if (!matchesUser) return false;
          const seenKey = `${r.id}_${r.reviewedAt || ''}`;
          return !seen.includes(r.id) && !seen.includes(seenKey);
        })
        .sort((a, b) => (b.reviewedAt || b.createdAt || 0) - (a.reviewedAt || a.createdAt || 0));

      if (myReviewed.length > 0) {
        const latest = myReviewed[0];
        const notifKey = `${latest.id}_${latest.status}_${latest.reviewedAt || ''}`;
        setSongRequestNotif(latest);
        if (lastNotifiedReqKeyRef.current !== notifKey) {
          lastNotifiedReqKeyRef.current = notifKey;
          try { playTingSound(); } catch {}
        }
      }
    });

    return () => {
      if (unsub) unsub();
      if (globalBannerTimerRef.current) clearTimeout(globalBannerTimerRef.current);
    };
  }, [user?.uid, user?.email, triggerGlobalUploadedBanner]);

  // Deleted tracks persistence (allows manual deletion of any song per user)
  const [deletedTrackIds, setDeletedTrackIds] = useState([]);

  useEffect(() => {
    const storageKey = (user && !user.isAnonymous) ? `musicly_deleted_${user.uid}` : 'musicly_deleted_guest';
    try {
      const saved = localStorage.getItem(storageKey);
      setDeletedTrackIds(saved ? JSON.parse(saved) : []);
    } catch (e) {
      setDeletedTrackIds([]);
    }
  }, [user?.uid]);

  useEffect(() => {
    const storageKey = (user && !user.isAnonymous) ? `musicly_deleted_${user.uid}` : 'musicly_deleted_guest';
    try {
      localStorage.setItem(storageKey, JSON.stringify(deletedTrackIds));
    } catch (e) {}
  }, [deletedTrackIds, user?.uid]);

  // Auto-reconcile deletedTrackIds: ensure active public tracks are never suppressed by stale local deletions
  useEffect(() => {
    if (publicTracks && publicTracks.length > 0 && deletedTrackIds.length > 0) {
      const publicIdSet = new Set(publicTracks.map(t => t.id));
      const hasStale = deletedTrackIds.some(id => publicIdSet.has(id));
      if (hasStale) {
        const cleaned = deletedTrackIds.filter(id => !publicIdSet.has(id));
        setDeletedTrackIds(cleaned);
        const storageKey = (user && !user.isAnonymous) ? `musicly_deleted_${user.uid}` : 'musicly_deleted_guest';
        try {
          localStorage.setItem(storageKey, JSON.stringify(cleaned));
        } catch (_e) {}
      }
    }
  }, [publicTracks, deletedTrackIds, user?.uid]);

  // Selected music languages state: array of ['English', 'Hindi', 'Bengali']
  // When empty ([]), NO language filter is active: all songs play freely without restriction
  // Users can select a single language, or multiple languages (e.g. ['English', 'Hindi']), or deselect all
  const [selectedLanguages, setSelectedLanguages] = useState(() => {
    try {
      const savedList = localStorage.getItem('musicly_selected_languages');
      if (savedList) {
        const parsed = JSON.parse(savedList);
        if (Array.isArray(parsed)) {
          // If all 3 regional languages (English, Hindi, Bengali) or >= 3 languages are saved,
          // normalize immediately to [] ("All") so the full 129 track catalog is active
          if (parsed.length >= 3 || (parsed.includes('English') && parsed.includes('Hindi') && parsed.includes('Bengali'))) {
            try {
              localStorage.removeItem('musicly_selected_languages');
              localStorage.removeItem('musicly_selected_language');
            } catch (_) {}
            return [];
          }
          return parsed.filter(l => l && l !== 'Hinglish' && LANGUAGES.includes(l));
        }
      }
      const legacy = localStorage.getItem('musicly_selected_language');
      if (legacy && legacy !== 'All' && legacy !== 'Hinglish' && LANGUAGES.includes(legacy)) {
        return [legacy];
      }
      return [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('musicly_selected_languages', JSON.stringify(selectedLanguages));
      if (selectedLanguages.length === 1) {
        localStorage.setItem('musicly_selected_language', selectedLanguages[0]);
      } else {
        localStorage.removeItem('musicly_selected_language');
      }
    } catch (e) {}
  }, [selectedLanguages]);

  // Ensure Ghazal is ONLY accessible for Hindi, and Country ONLY for English
  useEffect(() => {
    if (selectedGenre && selectedGenre.toLowerCase() === 'ghazal' && !isGhazalLanguage(selectedLanguages)) {
      handleSelectGenre('All');
    }
    if (selectedGenre && selectedGenre.toLowerCase() === 'country' && !isCountryLanguage(selectedLanguages)) {
      handleSelectGenre('All');
    }
  }, [selectedLanguages, selectedGenre]);

  // Multi-select / single-select / deselect toggle handler
  const handleSelectLanguage = (langOrLangs) => {
    let nextLangs = [];
    if (!langOrLangs || langOrLangs === 'All') {
      nextLangs = [];
    } else if (Array.isArray(langOrLangs)) {
      nextLangs = langOrLangs.filter(l => l && l !== 'Hinglish' && LANGUAGES.includes(l));
      if (nextLangs.length >= 3 || (nextLangs.includes('English') && nextLangs.includes('Hindi') && nextLangs.includes('Bengali'))) {
        nextLangs = [];
      }
    } else {
      // Single language toggle: tapping an active single language resets to All,
      // selecting another language switches exclusively to that language
      if (selectedLanguages.length === 1 && selectedLanguages[0].toLowerCase() === langOrLangs.toLowerCase()) {
        nextLangs = [];
      } else {
        nextLangs = [langOrLangs];
      }
    }
    setSelectedLanguages(nextLangs);
    setActivePlayingPlaylistId(null);
    try {
      localStorage.removeItem('musicly_active_playlist_id');
    } catch {}

    // If NOT playing, cue up the first song of the newly selected section/language
    // If IS playing, keep the current song playing completely uninterrupted!
    // When the current song naturally finishes, handleNextTrackAuto will transition to the new language/genre pool.
    if (!isPlayingRef.current) {
      if (nextLangs.length > 0) {
        const target = selectedGenre.toLowerCase();
        const genreTracks = (selectedGenre === 'All')
          ? allTracks
          : allTracks.filter(track => {
              const matchGenre = track.genre?.toLowerCase() === target;
              const matchArray = Array.isArray(track.genres) && track.genres.some(g => g && g.toLowerCase() === target);
              const matchSplit = typeof track.genre === 'string' && track.genre.split(',').map(s => s.trim().toLowerCase()).includes(target);
              return matchGenre || matchArray || matchSplit;
            });
        const match = genreTracks.find(t => isTrackInLanguages(t.language, nextLangs))
          || allTracks.find(t => isTrackInLanguages(t.language, nextLangs));
        if (match) {
          setCurrentTrackId(match.id);
          setCurrentTime(0);
          currentTimeRef.current = 0;
        }
      } else {
        const target = selectedGenre.toLowerCase();
        const genreTracks = (selectedGenre === 'All')
          ? allTracks
          : allTracks.filter(track => {
              const matchGenre = track.genre?.toLowerCase() === target;
              const matchArray = Array.isArray(track.genres) && track.genres.some(g => g && g.toLowerCase() === target);
              const matchSplit = typeof track.genre === 'string' && track.genre.split(',').map(s => s.trim().toLowerCase()).includes(target);
              return matchGenre || matchArray || matchSplit;
            });
        const firstTrack = genreTracks[0] || allTracks[0];
        if (firstTrack) {
          setCurrentTrackId(firstTrack.id);
          setCurrentTime(0);
          currentTimeRef.current = 0;
        }
      }
    }
  };

  // Backwards-compatible single string representation
  const selectedLanguage = useMemo(() => {
    if (selectedLanguages.length === 1) return selectedLanguages[0];
    if (selectedLanguages.length > 1) return selectedLanguages.join(', ');
    return null;
  }, [selectedLanguages]);

  // Compute all available tracks:
  // 1. Musicly Public Library (visible worldwide to everyone, logged in or logged out!)
  // 2. User Private Uploads (strictly visible ONLY when authenticated to that specific account)
  // 3. Built-in Curated Catalog
  const allTracks = useMemo(() => {
    const isAuthed = user && !user.isAnonymous;
    const activeCustom = isAuthed ? customTracks : [];

    // Sanitize Public Library tracks (accessible 100% of the time, even when logged out)
    // Live canonical Firestore catalog tracks are protected from stale local storage suppressions
    const sanitizedPublic = publicTracks.filter(t => !INITIAL_PURGED_IDS.includes(t.id)).map(t => {
      const overridden = genreOverrides[t.id];
      if (overridden) {
        return {
          ...t,
          isPublic: true,
          genres: overridden,
          genre: overridden.join(', ')
        };
      }
      return {
        ...t,
        isPublic: true
      };
    });

    const sanitizedCatalog = TRACKS.filter(t => !INITIAL_PURGED_IDS.includes(t.id)).map(t => {
      const overridden = genreOverrides[t.id];
      if (overridden) {
        return {
          ...t,
          isPublic: true,
          language: t.language || 'English',
          genres: overridden,
          genre: overridden.join(', ')
        };
      }
      return {
        ...t,
        isPublic: true,
        language: t.language || 'English'
      };
    });

    // 🔒 When without login, show official Musicly Public Library AND Curated Catalog!
    // (Only user private custom uploads require authentication)
    if (!isAuthed) {
      const combined = [...sanitizedPublic, ...sanitizedCatalog];
      return deduplicateTracks(combined).map(t => resolveOriginalTrack(t));
    }

    const sanitizedCustom = activeCustom.map(t => {
      const overridden = genreOverrides[t.id];
      let cleanGenres = overridden || (Array.isArray(t.genres) 
        ? t.genres.filter(g => g && g.toLowerCase() !== 'custom')
        : []);
      if (cleanGenres.length === 0 && t.genre && t.genre.toLowerCase() !== 'custom') {
        cleanGenres = t.genre.split(',').map(s => s.trim()).filter(g => g && g.toLowerCase() !== 'custom');
      }
      if (cleanGenres.length === 0 || (cleanGenres.length === 1 && cleanGenres[0] === 'Lo-Fi' && !/\blofi\b|\blo-fi\b/i.test(`${t.title} ${t.artist}`))) {
        cleanGenres = detectSongSections(t.title, t.artist, 'All');
      }

      const finalLang = (t.language && t.language !== 'English') 
        ? t.language 
        : detectSongLanguage(t.title, t.artist);

      return {
        ...t,
        isCustom: true,
        language: finalLang || 'English',
        genres: cleanGenres,
        genre: cleanGenres.join(', ')
      };
    });

    const combined = [...sanitizedCustom, ...sanitizedPublic, ...sanitizedCatalog];
    return deduplicateTracks(combined).map(t => resolveOriginalTrack(t));
  }, [publicTracks, customTracks, genreOverrides, deletedTrackIds, user]);

  // Active track list (supports multi-genre matching AND language filtering across all sections)
  const activePlaylist = useMemo(() => {
    // 1. Filter by section / mood
    let filtered = allTracks;
    if (selectedGenre !== 'All') {
      const target = selectedGenre.toLowerCase();
      filtered = filtered.filter(track => {
        const matchGenre = track.genre?.toLowerCase() === target;
        const matchArray = Array.isArray(track.genres) && track.genres.some(g => g && g.toLowerCase() === target);
        const matchSplit = typeof track.genre === 'string' && track.genre.split(',').map(s => s.trim().toLowerCase()).includes(target);
        return matchGenre || matchArray || matchSplit;
      });
    }

    // 2. Filter by language if any languages are actively selected; otherwise exclude gym1 & "Other" lang from auto-play
    if (selectedLanguages && selectedLanguages.length > 0) {
      const langFiltered = filtered.filter(
        track => isTrackInLanguages(track.language, selectedLanguages) &&
          isAutoPlayEligible(track, { selectedLanguages, selectedGenre, isPlaylistActive: false })
      );
      if (langFiltered.length > 0) {
        return langFiltered;
      }
      // Strict fallback: when a language is selected, never return tracks from other languages
      const allLangFiltered = allTracks.filter(
        track => isTrackInLanguages(track.language, selectedLanguages) &&
          isAutoPlayEligible(track, { selectedLanguages, selectedGenre, isPlaylistActive: false })
      );
      return allLangFiltered;
    }

    const eligible = filtered.filter(track => isAutoPlayEligible(track, { selectedLanguages, selectedGenre, isPlaylistActive: false }));
    if (eligible.length > 0) return eligible;
    const allEligible = allTracks.filter(track => isAutoPlayEligible(track, { selectedLanguages, selectedGenre, isPlaylistActive: false }));
    return allEligible.length > 0 ? allEligible : (filtered.length > 0 ? filtered : allTracks);
  }, [allTracks, selectedGenre, selectedLanguages]);

  // Room Lighting & Brightness state (0.25 = deep dark cozy night to 1.25 = bright day)
  const [roomBrightness, setRoomBrightness] = useState(() => {
    try {
      const saved = localStorage.getItem('musicly_room_brightness');
      const val = saved ? parseFloat(saved) : 1.0;
      return (!isNaN(val) && val >= 0.25) ? val : 1.0;
    } catch (e) {
      return 1.0;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('musicly_room_brightness', roomBrightness.toString());
    } catch (e) {}
  }, [roomBrightness]);

  const handleToggleLamp = () => {
    const isCurrentlyDim = roomBrightness < 0.6;
    const nextVal = isCurrentlyDim ? 1.0 : 0.35;
    setRoomBrightness(nextVal);
  };

  // Scene / Visual state: Musicly ALWAYS starts on the main scene (Cozy Bedroom Studio) at first and on reload.
  // When a user explicitly chooses a scene in-app, it stays active until they change it or click Back to Home.
  const [currentScene, setCurrentScene] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        // Unconditionally purge any legacy minimal_studio / selected scene flags so reload never gets hijacked
        try {
          localStorage.removeItem('musicly_user_chose_scene');
          const saved = localStorage.getItem('musicly_selected_scene_id');
          if (!saved || saved === 'minimal_studio' || saved === 'minimal') {
            localStorage.setItem('musicly_selected_scene_id', 'cozy_bedroom');
          }
          if (window.location.search && (window.location.search.includes('minimal_studio') || window.location.search.includes('minimal'))) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        } catch {}

        // Respect explicit URL parameter only if non-minimal (e.g. ?scene=vinyl)
        const params = new URLSearchParams(window.location.search);
        const sceneParam = params.get('scene');
        if (sceneParam && sceneParam.toLowerCase() !== 'minimal_studio' && sceneParam.toLowerCase() !== 'minimal') {
          const match = SCENES.find(s => s.id.toLowerCase() === sceneParam.toLowerCase() || s.name.toLowerCase() === sceneParam.toLowerCase());
          if (match) return match;
        }
      }
    } catch {}
    // Default main scene: Cozy Bedroom Studio
    return SCENES.find(s => s.id === 'cozy_bedroom') || SCENES[0];
  });

  const [backdropImage, setBackdropImage] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const sceneParam = params.get('scene');
        if (sceneParam && sceneParam.toLowerCase() !== 'minimal_studio' && sceneParam.toLowerCase() !== 'minimal') {
          const match = SCENES.find(s => s.id.toLowerCase() === sceneParam.toLowerCase() || s.name.toLowerCase() === sceneParam.toLowerCase());
          if (match?.image) return match.image;
        }
      }
    } catch {}
    return GENRE_BACKDROPS['All'] || SCENES.find(s => s.id === 'cozy_bedroom')?.image || SCENES[0]?.image || '/assets/images/cozy_bedroom.jpg';
  });
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [overlayOpacity, setOverlayOpacity] = useState(0.45);
  const [isLightBackdrop, setIsLightBackdrop] = useState(false);

  // 🎬 Cinematic Opening Screen (Skip automatically on mobile & Capacitor APK for instant startup)
  const [showCinematicIntro, setShowCinematicIntro] = useState(() => {
    if (typeof window === 'undefined') return false;
    const p = window.location.pathname;
    if (p === '/about-us' || p.startsWith('/admin/air-ai')) return false;
    const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
    const isCompactViewport = window.innerWidth <= 820 || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    if (isNativeApp || isCompactViewport) return false;
    return true;
  });

  // Automatically detect light/bright backgrounds after intro closes so startup stays 60fps
  useEffect(() => {
    if (showCinematicIntro) return;
    let active = true;
    detectLightBackground(backdropImage)
      .then((isLight) => {
        if (active) setIsLightBackdrop(Boolean(isLight));
      })
      .catch(() => {
        if (active) setIsLightBackdrop(false);
      });
    return () => { active = false; };
  }, [backdropImage, showCinematicIntro]);
  const allScenes = useMemo(() => {
    const mergedDefault = SCENES.map(sc => {
      const overrideImg = sceneOverrides[sc.id]?.image || sceneOverrides[sc.id];
      if (overrideImg) {
        return { ...sc, image: overrideImg, isOverridden: true };
      }
      return sc;
    });
    const defaultIds = new Set(SCENES.map(s => s.id));
    const validCustom = (customScenes || []).filter(sc => sc && sc.id && !defaultIds.has(sc.id) && sc.name && sc.name.trim());
    const mergedCustom = validCustom.map(sc => {
      const overrideImg = sceneOverrides[sc.id]?.image || sceneOverrides[sc.id];
      if (overrideImg) {
        return { ...sc, image: overrideImg, isOverridden: true };
      }
      return sc;
    });
    return [...mergedDefault, ...mergedCustom];
  }, [customScenes, sceneOverrides]);

  // Keep Cozy Bedroom Studio's main interactive home backdrop fixed to the original room
  // while preserving any custom Scene-box thumbnail override in sceneOverrides.cozy_bedroom
  useEffect(() => {
    const ORIGINAL_BEDROOM_IMG = '/assets/images/cozy_bedroom.jpg';
    if (currentScene?.id === 'cozy_bedroom' && selectedGenre === 'All' && backdropImage !== ORIGINAL_BEDROOM_IMG) {
      setBackdropImage(ORIGINAL_BEDROOM_IMG);
    }
  }, [currentScene?.id, selectedGenre, backdropImage]);

  // Restore Cozy Bedroom Studio's Scene-box thumbnail if it was cleared by the previous hotfix
  useEffect(() => {
    const RECOVER_FLAG = 'musicly_recover_bedroom_scene_thumb_v1';
    try {
      if (localStorage.getItem(RECOVER_FLAG) === 'true') return;
      localStorage.setItem(RECOVER_FLAG, 'true');
    } catch {}

    if (sceneOverrides?.cozy_bedroom) return;
    loadSceneVisuals('cozy_bedroom')
      .then((visuals) => {
        if (!Array.isArray(visuals)) return;
        const customVis = visuals.find(v => v?.url && v.url !== '/assets/images/cozy_bedroom.jpg' && (v.id?.startsWith('vis_') || v.isCustom));
        if (customVis?.url) {
          setSceneOverrides(prev => ({ ...prev, cozy_bedroom: customVis.url }));
          if (isAdmin && user && !user.isAnonymous) {
            saveSceneOverride('cozy_bedroom', customVis.url, user).catch(() => {});
          }
        }
      })
      .catch(() => {});
  }, [isAdmin, user, sceneOverrides?.cozy_bedroom]);

  // Instant real-time cross-device synchronization relay (SSE + PubSub)
  useEffect(() => {
    let isMounted = true;
    const unsubRelay = initRealtimeRelay({
      onSceneOverride: (sceneId, image) => {
        if (!isMounted || !sceneId || !image) return;
        try {
          const overrides = JSON.parse(localStorage.getItem('musicly_scene_overrides_cache') || '{}');
          overrides[sceneId] = image;
          localStorage.setItem('musicly_scene_overrides_cache', JSON.stringify(overrides));
        } catch {}

        setSceneOverrides(prev => ({
          ...prev,
          [sceneId]: image
        }));

        setCurrentScene(prev => {
          if (prev?.id === sceneId) {
            setBackdropImage(image);
            return { ...prev, image };
          }
          return prev;
        });
      },
      onSceneReset: (sceneId) => {
        if (!isMounted || !sceneId) return;
        try {
          const overrides = JSON.parse(localStorage.getItem('musicly_scene_overrides_cache') || '{}');
          delete overrides[sceneId];
          localStorage.setItem('musicly_scene_overrides_cache', JSON.stringify(overrides));
        } catch {}

        setSceneOverrides(prev => {
          const next = { ...prev };
          delete next[sceneId];
          return next;
        });

        setCurrentScene(prev => {
          if (prev?.id === sceneId) {
            const def = SCENES.find(s => s.id === sceneId);
            if (def) {
              setBackdropImage(def.image);
              return { ...prev, image: def.image };
            }
          }
          return prev;
        });
      },
      onStudioVisual: (activeIndex, backgrounds) => {
        if (!isMounted) return;
        if (typeof activeIndex === 'number') {
          try {
            localStorage.setItem('musicly_studio_bg_index', String(activeIndex));
          } catch {}
        }
        if (Array.isArray(backgrounds) && backgrounds.length > 0) {
          try {
            localStorage.setItem('musicly_studio_bg_gallery', JSON.stringify(backgrounds));
          } catch {}
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('musicly_studio_bg_updated', {
            detail: { activeIndex, count: backgrounds?.length }
          }));
        }
      }
    });

    return () => {
      isMounted = false;
      if (unsubRelay) unsubRelay();
    };
  }, []);

  // Afterglow Experience State ('film' | 'classic')
  const [afterglowMode, setAfterglowMode] = useState('film');
  const [afterglowChosenGenre, setAfterglowChosenGenre] = useState('Lo-Fi');

  // Ambient sound state
  const [ambientVolumes, setAmbientVolumes] = useState({
    rain: 0,
    thunder: 0,
    cafe: 0,
    fire: 0,
    vinyl: 0,
    keyboard: 0,
    bugs: 0
  });
  const userClearedAmbienceRef = useRef(false);

  // Modal Visibility states
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDrawerSearchMode, setIsDrawerSearchMode] = useState(false);
  const [isAmbientOpen, setIsAmbientOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSceneOpen, setIsSceneOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isCoffeeOpen, setIsCoffeeOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isSongRequestOpen, setIsSongRequestOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isAudioSettingsOpen, setIsAudioSettingsOpen] = useState(false);

  // Defer heavy asset & scene chunk preloading until after the opening intro finishes
  // Skip aggressive background downloads on mobile/APK/save-data so startup & playback stay instant
  useEffect(() => {
    if (typeof window === 'undefined' || showCinematicIntro) return;
    const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
    const isCompactViewport = window.innerWidth <= 820;
    const saveData = Boolean(navigator.connection?.saveData);
    if (isNativeApp || isCompactViewport || saveData) return;

    const warmUp = () => {
      preloadMusiclyAssets();
      import('./components/MinimalStudioScene').catch(() => {});
      import('./components/VinylScene').catch(() => {});
      import('./components/ChooseYourVibeScene').catch(() => {});
      import('./components/AfterglowScene').catch(() => {});
      import('./components/AfterglowCinematicFilm').catch(() => {});
      import('./components/AboutUsExperience').catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warmUp, { timeout: 1500 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(warmUp, 800);
    return () => clearTimeout(timer);
  }, [showCinematicIntro]);

  const handleEnterCinematicIntro = useCallback(() => {
    setShowCinematicIntro(false);
  }, []);

  // Expose easy development reset hook (run window.resetMusiclyIntro() in console to replay)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.resetMusiclyIntro = () => {
        try {
          sessionStorage.removeItem('musicly_cinematic_opening_dismissed');
          localStorage.removeItem('musicly_cinematic_opening_seen');
          localStorage.removeItem('musicly_intro_v3_seen');
          localStorage.removeItem('musicly_intro_v2_seen');
          localStorage.removeItem('musiclyIntroSeen');
        } catch (e) {}
        setShowCinematicIntro(true);
      };
    }
  }, []);

  // About Us button visibility tied strictly to clicking the coffee cup icon
  const [isAboutUsVisible, setIsAboutUsVisible] = useState(false);
  const [isAboutUsExiting, setIsAboutUsExiting] = useState(false);

  useEffect(() => {
    if (isCoffeeOpen && currentRoute !== '/about-us' && !isAdminDashboardOpen) {
      setIsAboutUsVisible(true);
      setIsAboutUsExiting(false);
    } else if (isAboutUsVisible) {
      setIsAboutUsExiting(true);
      const timer = setTimeout(() => {
        setIsAboutUsVisible(false);
        setIsAboutUsExiting(false);
      }, 280);
      return () => clearTimeout(timer);
    }
  }, [isCoffeeOpen, currentRoute, isAdminDashboardOpen, isAboutUsVisible]);

  // Auto-feedback session prompt refs
  const wasAutoPausedForFeedbackRef = useRef(false);
  const lastCountedTrackIdRef = useRef(null);

  const audioRef = useRef(audioEngine.audio);
  audioRef.current = audioEngine.audio;
  const prevTrackIdRef = useRef(null);
  const currentTimeRef = useRef(0);
  currentTimeRef.current = currentTime;
  const lastUiUpdateRef = useRef(0);

  const currentTrack = useMemo(() => {
    // 1. Always prefer live library record so real-time title/artist/cover edits reflect immediately
    const found = allTracks.find(t => t.id === currentTrackId);
    if (found) {
      return found;
    }
    // 2. If playing a preview stream (e.g. YouTube search) that was just added/updated in library, match by youtubeId
    if (previewTrack && previewTrack.id === currentTrackId) {
      if (previewTrack.youtubeId) {
        const liveByYt = allTracks.find(t => t.youtubeId && t.youtubeId === previewTrack.youtubeId);
        if (liveByYt) return liveByYt;
      }
      return previewTrack;
    }
    // 3. Fallback when currentTrackId is empty/invalid: pick strictly from selectedLanguages
    if (selectedLanguages && selectedLanguages.length > 0) {
      const activeMatch = (activePlaylist || []).find(t => isTrackInLanguages(t.language, selectedLanguages));
      if (activeMatch) return activeMatch;
      const anyLangMatch = allTracks.find(t => isTrackInLanguages(t.language, selectedLanguages));
      if (anyLangMatch) return anyLangMatch;
    }
    return activePlaylist[0] || allTracks[0] || TRACKS[0];
  }, [allTracks, currentTrackId, activePlaylist, previewTrack, selectedLanguages]);

  // Keep currentTrackId in sync with currentTrack so UI and audio are 100% consistent with active language
  useEffect(() => {
    if (currentTrack && currentTrack.id !== currentTrackId) {
      setCurrentTrackId(currentTrack.id);
    }
  }, [currentTrack, currentTrackId]);

  // Persist the last played track ID so the app resumes from where user left off (only for saved library tracks)
  useEffect(() => {
    if (currentTrackId && allTracks.some(t => t.id === currentTrackId)) {
      try {
        localStorage.setItem('musicly_last_track_id', currentTrackId);
      } catch (e) {}
    }
  }, [currentTrackId, allTracks]);

  // Live state refs to avoid stale closure issues in audio callbacks and intervals
  const activePlaylistRef = useRef(activePlaylist);
  activePlaylistRef.current = activePlaylist;

  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;

  const isShuffleRef = useRef(isShuffle);
  isShuffleRef.current = isShuffle;

  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;

  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  // Custom Playback Queue (allows user to reorder upcoming songs via drag & drop)
  const [customQueue, setCustomQueue] = useState([]);
  const customQueueRef = useRef(customQueue);
  customQueueRef.current = customQueue;

  // Active playing playlist tracking (ensures playback terminates when playlist finishes)
  const [activePlayingPlaylistId, setActivePlayingPlaylistId] = useState(() => {
    try {
      return localStorage.getItem('musicly_active_playlist_id') || null;
    } catch {
      return null;
    }
  });
  const activePlayingPlaylistIdRef = useRef(activePlayingPlaylistId);
  activePlayingPlaylistIdRef.current = activePlayingPlaylistId;

  // Active playing playlist object resolution (strictly verifies currentTrack is an actual member)
  const activePlayingPlaylist = useMemo(() => {
    if (!activePlayingPlaylistId || !currentTrack) return null;
    const unified = getUnifiedMusiclyPlaylists(allTracks, publicPlaylists);
    let pl = unified.find(p => p.id === activePlayingPlaylistId);
    if (!pl) {
      const userPls = getLocalUserPlaylists(user);
      const foundUser = userPls.find(p => p.id === activePlayingPlaylistId);
      if (foundUser) {
        const plTracks = (foundUser.trackIds || []).map(tId => allTracks.find(t => t.id === tId)).filter(Boolean);
        pl = { ...foundUser, tracks: plTracks };
      }
    }
    if (!pl || !Array.isArray(pl.tracks) || pl.tracks.length === 0) return null;
    const isCurrentInPl = pl.tracks.some(t => 
      t && currentTrack && (
        t.id === currentTrack.id || 
        (t.title && currentTrack.title && t.title.toLowerCase().trim() === currentTrack.title.toLowerCase().trim())
      )
    );
    return isCurrentInPl ? pl : null;
  }, [activePlayingPlaylistId, allTracks, publicPlaylists, user, currentTrack]);

  // Synchronize localStorage with activePlayingPlaylistId and auto-clear stale playlist state if current track does not belong
  useEffect(() => {
    if (!activePlayingPlaylistId) {
      try {
        localStorage.removeItem('musicly_active_playlist_id');
      } catch {}
      return;
    }

    if (!currentTrack) {
      setActivePlayingPlaylistId(null);
      try { localStorage.removeItem('musicly_active_playlist_id'); } catch {}
      return;
    }

    const unified = getUnifiedMusiclyPlaylists(allTracks, publicPlaylists);
    let pl = unified.find(p => p.id === activePlayingPlaylistId);
    if (!pl) {
      const userPls = getLocalUserPlaylists(user);
      const foundUser = userPls.find(p => p.id === activePlayingPlaylistId);
      if (foundUser) {
        const plTracks = (foundUser.trackIds || []).map(tId => allTracks.find(t => t.id === tId)).filter(Boolean);
        pl = { ...foundUser, tracks: plTracks };
      }
    }

    if (pl && Array.isArray(pl.tracks) && pl.tracks.length > 0) {
      const belongs = pl.tracks.some(t => 
        t && currentTrack && (
          t.id === currentTrack.id || 
          (t.title && currentTrack.title && t.title.toLowerCase().trim() === currentTrack.title.toLowerCase().trim())
        )
      );
      if (!belongs) {
        setActivePlayingPlaylistId(null);
        try { localStorage.removeItem('musicly_active_playlist_id'); } catch {}
      } else {
        try { localStorage.setItem('musicly_active_playlist_id', activePlayingPlaylistId); } catch {}
      }
    } else if (allTracks && allTracks.length > 0) {
      setActivePlayingPlaylistId(null);
      try { localStorage.removeItem('musicly_active_playlist_id'); } catch {}
    }
  }, [currentTrack, activePlayingPlaylistId, allTracks, publicPlaylists, user]);

  const handleNextTrackAutoRef = useRef(null);

  // Shuffle Tracking: Ensure played songs are never repeated in shuffle mode until all songs in playlist have been played
  const playedShuffleTrackIdsRef = useRef(new Set());
  const shuffleHistoryRef = useRef([]);
  const forwardHistoryRef = useRef([]);
  const isNavigatingPrevRef = useRef(false);
  const isNavigatingForwardRef = useRef(false);
  const [upcomingShuffleTrackId, setUpcomingShuffleTrackId] = useState(null);
  const upcomingShuffleTrackIdRef = useRef(null);
  const [prevHistoryTrackId, setPrevHistoryTrackId] = useState(null);

  const pickNextShuffleCandidate = useCallback((list, currentId) => {
    if (!Array.isArray(list) || list.length === 0) return null;
    if (list.length === 1) return list[0];
    const unplayed = list.filter(t => t.id !== currentId && !playedShuffleTrackIdsRef.current.has(t.id));
    if (unplayed.length > 0) {
      return unplayed[Math.floor(Math.random() * unplayed.length)];
    }
    const fresh = list.filter(t => t.id !== currentId);
    return fresh.length > 0 ? fresh[Math.floor(Math.random() * fresh.length)] : list[0];
  }, []);

  // Sync play history & pre-roll the next upcoming shuffle song whenever track/playlist/shuffle changes
  useEffect(() => {
    if (currentTrackId) {
      playedShuffleTrackIdsRef.current.add(currentTrackId);
      if (!isNavigatingPrevRef.current) {
        const hist = shuffleHistoryRef.current;
        if (hist[hist.length - 1] !== currentTrackId) {
          hist.push(currentTrackId);
        }
      }
      isNavigatingPrevRef.current = false;
    }

    const hist = shuffleHistoryRef.current;
    setPrevHistoryTrackId(hist.length > 1 ? hist[hist.length - 2] : null);

    if (!isShuffle) {
      upcomingShuffleTrackIdRef.current = null;
      setUpcomingShuffleTrackId(null);
      isNavigatingForwardRef.current = false;
      return;
    }

    // If user navigated Previous, keep the exact song they came from as the Next song (never re-shuffle it)
    const fwd = forwardHistoryRef.current;
    if (fwd.length > 0) {
      const nextFwdId = fwd[fwd.length - 1];
      if (nextFwdId && nextFwdId !== currentTrackId) {
        upcomingShuffleTrackIdRef.current = nextFwdId;
        setUpcomingShuffleTrackId(nextFwdId);
        isNavigatingForwardRef.current = false;
        return;
      }
    }
    isNavigatingForwardRef.current = false;

    const existingId = upcomingShuffleTrackIdRef.current;
    const isExistingValid = existingId && existingId !== currentTrackId && activePlaylist.some(t => t.id === existingId);
    if (!isExistingValid) {
      const nextCand = pickNextShuffleCandidate(activePlaylist, currentTrackId);
      const nextId = nextCand?.id || null;
      upcomingShuffleTrackIdRef.current = nextId;
      setUpcomingShuffleTrackId(nextId);
    }
  }, [currentTrackId, isShuffle, activePlaylist, pickNextShuffleCandidate]);

  // When playing any playlist, keep the Cozy Bedroom Studio background image (/assets/images/cozy_bedroom.jpg).
  // Do not dynamically swap the backdrop to other scenes (country, ghazals, etc.) when any playlist is played.
  useEffect(() => {
    const defaultBedroomImg = '/assets/images/cozy_bedroom.jpg';

    if (activePlayingPlaylistId) {
      // While playing any playlist, enforce keeping the Cozy Bedroom Studio background image
      if (backdropImage !== defaultBedroomImg) {
        setIsTransitioning(true);
        setTimeout(() => {
          setBackdropImage(defaultBedroomImg);
          setTimeout(() => setIsTransitioning(false), 60);
        }, 150);
      }
    } else {
      // If a thematic playlist backdrop was left over from a previous session, restore to default
      if (backdropImage === '/assets/images/country_scene.jpg' || backdropImage === '/assets/images/ghazals_bg.jpg') {
        const targetBackdrop = (selectedGenre && selectedGenre !== 'All' && GENRE_BACKDROPS[selectedGenre]) || defaultBedroomImg;
        if (backdropImage !== targetBackdrop) {
          setIsTransitioning(true);
          setTimeout(() => {
            setBackdropImage(targetBackdrop);
            setTimeout(() => setIsTransitioning(false), 60);
          }, 150);
        }
      }
    }
  }, [activePlayingPlaylistId, backdropImage, sceneOverrides, selectedGenre]);

  // When active language(s) change, verify queue matches selected language.
  // If NOT playing, cue up a matching track; if IS playing, allow current track to complete naturally!
  useEffect(() => {
    if (!selectedLanguages || selectedLanguages.length === 0) return;

    // Clean out queue items that do not match the selected language
    setCustomQueue(prev => {
      if (!prev || prev.length === 0) return prev;
      return prev.filter(t => isTrackInLanguages(t.language, selectedLanguages));
    });

    // If NOT playing and the cued track does not match the selected language, cue up a matching track.
    // If IS playing, do NOT interrupt playback—allow the song to finish naturally!
    if (!isPlayingRef.current) {
      const curr = (previewTrack && previewTrack.id === currentTrackId) 
        ? previewTrack 
        : (allTracks.find(t => t.id === currentTrackId) || currentTrackRef.current);
      if (curr && !isTrackInLanguages(curr.language, selectedLanguages)) {
        const match = (activePlaylistRef.current || []).find(t => isTrackInLanguages(t.language, selectedLanguages))
          || allTracks.find(t => isTrackInLanguages(t.language, selectedLanguages));
        if (match) {
          setPreviewTrack(null);
          setCurrentTrackId(match.id);
          setCurrentTime(0);
          currentTimeRef.current = 0;
        }
      }
    }
  }, [selectedLanguages]);

  // Reset or initialize shuffle pool when shuffle mode toggles
  useEffect(() => {
    if (isShuffle) {
      const currentId = currentTrackRef.current?.id;
      playedShuffleTrackIdsRef.current = new Set(currentId ? [currentId] : []);
      shuffleHistoryRef.current = currentId ? [currentId] : [];
    } else {
      playedShuffleTrackIdsRef.current.clear();
    }
  }, [isShuffle]);

  // Air Controls State (Camera Hand Gesture Navigation)
  const [isAirControlsEnabled, setIsAirControlsEnabled] = useState(() => {
    try {
      return localStorage.getItem('musicly_air_controls_enabled') === 'true';
    } catch (e) {
      return false;
    }
  });
  const [isAirControlsModalOpen, setIsAirControlsModalOpen] = useState(false);
  const [showAirInstructions, setShowAirInstructions] = useState(false);
  const [airInstructionsCountdown, setAirInstructionsCountdown] = useState(8);
  const [showAirPreview, setShowAirPreview] = useState(true);
  const [isAirDebug, setIsAirDebug] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.location.search.includes('airDebug=true');
    }
    return false;
  });
  const [airFeedback, setAirFeedback] = useState(null);

  const favoritesRef = useRef(favorites);
  favoritesRef.current = favorites;

  const ambientVolumesRef = useRef(ambientVolumes);
  ambientVolumesRef.current = ambientVolumes;

  const prevVolumeRef = useRef(volume > 0 ? volume : 0.85);
  if (volume > 0) prevVolumeRef.current = volume;

  const allTracksRef = useRef(allTracks);
  allTracksRef.current = allTracks;

  const allScenesRef = useRef(allScenes);
  allScenesRef.current = allScenes;

  const currentSceneRef = useRef(currentScene);
  currentSceneRef.current = currentScene;

  const selectedGenreRef = useRef(selectedGenre);
  selectedGenreRef.current = selectedGenre;

  const userRef = useRef(user);
  userRef.current = user;

  const isAdminRef = useRef(isAdmin);
  isAdminRef.current = isAdmin;

  const durationRef = useRef(duration);
  durationRef.current = duration;

  const actionsRef = useRef({});

  // Voice Control System ("Hey Musicly")
  // Privacy-first: strictly inactive (IDLE) until the user manually clicks the microphone button.
  const [voiceManager] = useState(() => {
    try {
      return new VoiceControlManager({
        functions,
        getCurrentVolume: () => volumeRef.current,
        setTemporaryVolume: (vol) => {
          try {
            audioEngine.setVolume(vol);
          } catch (e) {
            // ignore
          }
        },
        pausePlayback: () => {
          if (isPlayingRef.current) {
            actionsRef.current.togglePlay?.();
          }
        },
        resumePlayback: () => {
          if (!isPlayingRef.current) {
            actionsRef.current.togglePlay?.();
          }
        },
        getIsPlaying: () => !!isPlayingRef.current
      });
    } catch (e) {
      console.warn('[VoiceControl] Failed to initialize VoiceControlManager:', e);
      return null;
    }
  });

  // Listen to Firebase Auth state & sync admin privileges
  useEffect(() => {
    if (auth) {
      const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
        setUser(currentUser || null);
        const isAdm = checkIsAdmin(currentUser);
        setIsAdmin(isAdm);

        if (currentUser && !currentUser.isAnonymous) {
          syncUserProfile(currentUser).then(({ isAdmin: syncdAdm }) => {
            setIsAdmin(syncdAdm);
          });
          const instant = loadFromLocalCache(currentUser.uid, currentUser.email);
          if (instant && instant.length > 0) {
            setCustomTracks(instant);
          }
        } else {
          setCustomTracks([]);
        }
      });
      return () => unsubscribe();
    }
  }, []);

  // Subscribe to authoritative AudioEngine events on mount
  useEffect(() => {
    // Eagerly pre-warm YouTube Audio Engine in background so it's ready instantly when user plays
    ytEngine.init().catch(e => console.warn("YouTube Engine pre-warm notice:", e));

    const unsubscribe = audioEngine.subscribe((event) => {
      if (event.type === 'STATE_CHANGE' || event.type === 'INIT') {
        setIsPlaying(event.isPlaying);
        if (event.duration && !isNaN(event.duration) && event.duration > 0) {
          setDuration(Math.round(event.duration));
        }
      } else if (event.type === 'TIME_UPDATE') {
        const time = event.currentTime;
        currentTimeRef.current = time;
        if (Math.abs(time - lastUiUpdateRef.current) >= 0.25) {
          lastUiUpdateRef.current = time;
          setCurrentTime(time);
        }
      } else if (event.type === 'DURATION_CHANGE') {
        if (event.duration && !isNaN(event.duration) && event.duration > 0) {
          setDuration(Math.round(event.duration));
        }
      } else if (event.type === 'ENDED' || event.type === 'CROSSFADE_NEXT') {
        handleNextTrackAutoRef.current?.();
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Synchronize playback with AudioEngine on track or play state change
  useEffect(() => {
    if (!currentTrack) return;

    const isNewTrack = prevTrackIdRef.current !== currentTrack.id;
    prevTrackIdRef.current = currentTrack.id;

    if (isNewTrack) {
      const playingTrack = audioEngine.currentTrack;
      const isSameUnderlyingStream = Boolean(
        playingTrack && (
          (currentTrack.youtubeId && playingTrack.youtubeId === currentTrack.youtubeId) ||
          (currentTrack.audioUrl && playingTrack.audioUrl === currentTrack.audioUrl && !currentTrack.audioUrl.startsWith('blob:'))
        )
      );

      if (isSameUnderlyingStream) {
        // Keep playing the exact same stream without resetting time or restarting when its ID changes (e.g. yt-* -> public-*)
        audioEngine.currentTrack = currentTrack;
        if (currentTrack.duration && duration <= 0) {
          setDuration(currentTrack.duration);
        }
      } else {
        currentTimeRef.current = 0;
        setCurrentTime(0);
        if (currentTrack.duration) {
          setDuration(currentTrack.duration);
        }
        if (isPlaying) {
          if (audioEngine.currentTrack?.id !== currentTrack.id || !audioEngine.isPlaying) {
            const startSec = currentTrack.startTime || 0;
            audioEngine.playTrack(currentTrack, startSec);
          }
        }
      }
    } else {
      if (isPlaying) {
        if (!audioEngine.isPlaying) {
          audioEngine.resume(currentTrack, currentTimeRef.current || 0);
        }
      } else {
        if (audioEngine.isPlaying) {
          audioEngine.pause();
        }
      }
    }
  }, [currentTrack?.id, isPlaying]);

  // Volume synchronization with AudioEngine and AmbientSoundEngine
  useEffect(() => {
    const safeVol = normalizeVolume(volume);
    audioEngine.setVolume(safeVol);
    ambientEngine.setMasterVolume(safeVol);
  }, [volume]);

  // Authoritative Playback Toggle (supports optional forced state from headphone remotes)
  const togglePlay = (forcedState = null) => {
    resumeAudioSynthContext();
    console.log('[Musicly Audio] AudioContext: running');
    console.log('[Musicly Audio] Output: default');

    const nextState = typeof forcedState === 'boolean' ? forcedState : !isPlaying;
    if (nextState === isPlaying) return;
    setIsPlaying(nextState);

    if (!nextState) {
      audioEngine.pause();
    } else {
      audioEngine.resume(currentTrack, currentTimeRef.current || 0);

      // Auto-activate Chill/Sleep ambient soundscape when playing in Chill/Sleep section
      // Only when ambience has not been explicitly cleared by the user
      if (!userClearedAmbienceRef.current && (currentTrack?.genre === 'Chill/Sleep' || selectedGenre === 'Chill/Sleep')) {
        const isMuted = Object.values(ambientVolumes).every(v => v === 0);
        if (isMuted) {
          const sleepVolumes = getScaledPresetVolumes('sleep', volume);
          setAmbientVolumes(prev => ({ ...prev, ...sleepVolumes }));
          Object.entries(sleepVolumes).forEach(([ch, vol]) => ambientEngine.setVolume(ch, vol));
        }
      }
    }
  };

  // Dedicated single-track selector
  const handleSelectTrack = (track, shouldPlay = true, isPartOfPlaylistPlayback = false) => {
    if (!track) return;
    if (!isPartOfPlaylistPlayback && activePlayingPlaylistIdRef.current) {
      setActivePlayingPlaylistId(null);
      try {
        localStorage.removeItem('musicly_active_playlist_id');
      } catch {}
    }
    setPreviewTrack(null);
    if (track.language && selectedLanguages && selectedLanguages.length > 0 && !isTrackInLanguages(track.language, selectedLanguages)) {
      setSelectedLanguages([track.language]);
    }
    setCurrentTrackId(track.id);
    setCurrentTime(0);
    currentTimeRef.current = 0;
    // Track in shuffle played pool so it is not repeated automatically
    playedShuffleTrackIdsRef.current.add(track.id);
    if (shuffleHistoryRef.current[shuffleHistoryRef.current.length - 1] !== track.id) {
      shuffleHistoryRef.current.push(track.id);
    }
    // Manual track selection starts a fresh forward path
    forwardHistoryRef.current = [];
    upcomingShuffleTrackIdRef.current = null;
    setUpcomingShuffleTrackId(null);
    if (shouldPlay) {
      setIsPlaying(true);
      audioEngine.playTrack(track, 0);
    } else {
      setIsPlaying(false);
      audioEngine.pause();
    }
  };

  // Seek handler: delegates cleanly to AudioEngine with ZERO continuous loops
  const handleSeek = (newTime) => {
    const maxDur = (duration && duration > 0) ? duration : (currentTrack?.duration || 180);
    const clampedTime = Math.max(0, Math.min(maxDur, newTime));
    setCurrentTime(clampedTime);
    currentTimeRef.current = clampedTime;
    audioEngine.seek(clampedTime);

    if (!isPlaying) {
      setIsPlaying(true);
      if (audioEngine.playbackMode === 'none' || !audioEngine.currentTrack) {
        audioEngine.playTrack(currentTrack, clampedTime);
      } else {
        audioEngine.play();
      }
    }
  };

  // Next Track: Jumps to the next song in the active (selected) section without repeating played songs in shuffle mode
  const handleNextTrack = () => {
    // 1. Prioritize user's customized playback queue if present
    if (customQueueRef.current && customQueueRef.current.length > 0) {
      let filteredQueue = customQueueRef.current;
      if (!activePlayingPlaylistIdRef.current && selectedLanguages && selectedLanguages.length > 0) {
        filteredQueue = filteredQueue.filter(t => isTrackInLanguages(t.language, selectedLanguages));
      }
      if (filteredQueue.length > 0) {
        const [nextQueuedTrack, ...remainingQueue] = filteredQueue;
        setCustomQueue(remainingQueue);
        customQueueRef.current = remainingQueue;
        if (nextQueuedTrack) {
          setCurrentTime(0);
          currentTimeRef.current = 0;
          setCurrentTrackId(nextQueuedTrack.id);
          setIsPlaying(true);
          return;
        }
      } else {
        setCustomQueue([]);
        customQueueRef.current = [];
      }
    }

    // 2. If a playlist was actively playing and its queue is now exhausted, stop playback!
    if (activePlayingPlaylistIdRef.current) {
      setIsPlaying(false);
      audioEngine.pause();
      setActivePlayingPlaylistId(null);
      try {
        localStorage.removeItem('musicly_active_playlist_id');
      } catch {}
      return;
    }

    const list = activePlaylistRef.current || [];
    if (list.length === 0) return;

    const track = currentTrackRef.current;
    const shuffle = isShuffleRef.current;

    let nextTrack;
    // If user previously stepped back with Previous, return to the exact forward song without shuffling
    if (forwardHistoryRef.current.length > 0) {
      const fwdId = forwardHistoryRef.current.pop();
      nextTrack = list.find(t => t.id === fwdId) || allTracks.find(t => t.id === fwdId);
      if (nextTrack) {
        isNavigatingForwardRef.current = true;
        upcomingShuffleTrackIdRef.current = forwardHistoryRef.current.length > 0
          ? forwardHistoryRef.current[forwardHistoryRef.current.length - 1]
          : null;
      }
    }

    if (!nextTrack && shuffle) {
      const currentId = track?.id;
      const preRolledId = upcomingShuffleTrackIdRef.current;
      if (preRolledId && preRolledId !== currentId) {
        nextTrack = list.find(t => t.id === preRolledId);
      }

      if (!nextTrack) {
        // Filter out current track and any track that has already played in this shuffle cycle
        const unplayedCandidates = list.filter(t => t.id !== currentId && !playedShuffleTrackIdsRef.current.has(t.id));

        if (unplayedCandidates.length > 0) {
          nextTrack = unplayedCandidates[Math.floor(Math.random() * unplayedCandidates.length)];
        } else {
          // All songs in the playlist have been played! Reset pool and start a new shuffle cycle
          playedShuffleTrackIdsRef.current.clear();
          if (currentId) {
            playedShuffleTrackIdsRef.current.add(currentId);
          }
          const freshCandidates = list.filter(t => t.id !== currentId);
          nextTrack = freshCandidates.length > 0
            ? freshCandidates[Math.floor(Math.random() * freshCandidates.length)]
            : list[0];
        }
      } else {
        // Check if we exhausted the unplayed pool and need to reset for the next cycle
        const remainingUnplayed = list.filter(t => t.id !== currentId && t.id !== nextTrack.id && !playedShuffleTrackIdsRef.current.has(t.id));
        if (remainingUnplayed.length === 0) {
          playedShuffleTrackIdsRef.current.clear();
        }
      }

      // Clear pre-rolled ID so the next track effect rolls the following song
      upcomingShuffleTrackIdRef.current = null;

      if (nextTrack) {
        playedShuffleTrackIdsRef.current.add(nextTrack.id);
        const hist = shuffleHistoryRef.current;
        if (hist[hist.length - 1] !== nextTrack.id) {
          hist.push(nextTrack.id);
        }
      }
    } else {
      const currentIdxInActive = list.findIndex(t => t.id === track?.id);
      if (currentIdxInActive === -1) {
        // Current playing song was from a previous section; start playing from the newly selected section!
        nextTrack = list[0];
      } else {
        const nextIdx = (currentIdxInActive + 1) % list.length;
        nextTrack = list[nextIdx];
      }
    }

    if (nextTrack) {
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setCurrentTrackId(nextTrack.id);
      setIsPlaying(true);
    }
  };

  const handleNextTrackAuto = () => {
    const rMode = repeatModeRef.current;
    const track = currentTrackRef.current;
    const list = activePlaylistRef.current || [];
    const shuffle = isShuffleRef.current;

    if (rMode === 'one') {
      setCurrentTime(0);
      currentTimeRef.current = 0;
      audioEngine.seek(0);
      audioEngine.play();
    } else {
      // 1. Prioritize user's customized playback queue if present
      if (customQueueRef.current && customQueueRef.current.length > 0) {
        handleNextTrack();
        return;
      }

      // 2. If a playlist was actively playing and all songs have finished playing -> STOP PLAYBACK!
      if (activePlayingPlaylistIdRef.current) {
        setIsPlaying(false);
        audioEngine.pause();
        setActivePlayingPlaylistId(null);
        try {
          localStorage.removeItem('musicly_active_playlist_id');
        } catch {}
        return;
      }

      if (rMode === 'all') {
        handleNextTrack();
      } else {
        // Repeat mode is OFF
        if (shuffle) {
          const unplayed = list.filter(t => t.id !== track?.id && !playedShuffleTrackIdsRef.current.has(t.id));
          if (unplayed.length === 0) {
            // All songs in shuffle have finished and repeat is OFF -> stop playback
            setIsPlaying(false);
            audioEngine.pause();
            return;
          }
        } else {
          const currentIdxInActive = list.findIndex(t => t.id === track?.id);
          if (currentIdxInActive !== -1 && currentIdxInActive === list.length - 1) {
            setIsPlaying(false);
            audioEngine.pause();
            return;
          }
        }
        handleNextTrack();
      }
    }
  };
  handleNextTrackAutoRef.current = handleNextTrackAuto;

  // Previous Track: Jumps strictly to the previous song in history (never shuffles) and preserves current song as Next
  const handlePrevTrack = () => {
    const list = activePlaylistRef.current || [];
    if (list.length === 0) return;

    const track = currentTrackRef.current;
    let prevTrack;

    if (shuffleHistoryRef.current.length > 1) {
      const poppedId = shuffleHistoryRef.current.pop(); // remove current song
      if (poppedId && forwardHistoryRef.current[forwardHistoryRef.current.length - 1] !== poppedId) {
        forwardHistoryRef.current.push(poppedId);
      }
      const prevId = shuffleHistoryRef.current[shuffleHistoryRef.current.length - 1];
      prevTrack = list.find(t => t.id === prevId) || allTracks.find(t => t.id === prevId);
      isNavigatingPrevRef.current = true;
    }

    if (!prevTrack) {
      if (track?.id && forwardHistoryRef.current[forwardHistoryRef.current.length - 1] !== track.id) {
        forwardHistoryRef.current.push(track.id);
      }
      const currentIdxInActive = list.findIndex(t => t.id === track?.id);
      if (currentIdxInActive === -1) {
        prevTrack = list[list.length - 1];
      } else {
        const prevIdx = (currentIdxInActive === 0 ? list.length - 1 : currentIdxInActive - 1);
        prevTrack = list[prevIdx];
      }
      isNavigatingPrevRef.current = true;
    }

    if (prevTrack) {
      // Keep the song we just left as the immediate upcoming next song (don't shuffle it away)
      if (track?.id && track.id !== prevTrack.id) {
        upcomingShuffleTrackIdRef.current = track.id;
        setUpcomingShuffleTrackId(track.id);
      }
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setCurrentTrackId(prevTrack.id);
      setIsPlaying(true);
    }
  };

  // Exact previews of the next and previous tracks that handleNextTrack / handlePrevTrack will play
  const upcomingNextTrack = useMemo(() => {
    if (Array.isArray(customQueue) && customQueue.length > 0) {
      let filteredQueue = customQueue;
      if (!activePlayingPlaylistId && selectedLanguages && selectedLanguages.length > 0) {
        filteredQueue = filteredQueue.filter(t => isTrackInLanguages(t.language, selectedLanguages));
      }
      if (filteredQueue.length > 0) return filteredQueue[0];
    }
    if (activePlayingPlaylistId) return null;
    if (!Array.isArray(activePlaylist) || activePlaylist.length === 0) return null;
    if (isShuffle && upcomingShuffleTrackId) {
      const match = activePlaylist.find(t => t.id === upcomingShuffleTrackId);
      if (match) return match;
    }
    const idx = activePlaylist.findIndex(t => t.id === currentTrackId);
    if (idx === -1) return activePlaylist[0];
    return activePlaylist[(idx + 1) % activePlaylist.length];
  }, [customQueue, selectedLanguages, activePlayingPlaylistId, activePlaylist, isShuffle, upcomingShuffleTrackId, currentTrackId]);

  const upcomingPrevTrack = useMemo(() => {
    if (!Array.isArray(activePlaylist) || activePlaylist.length === 0) return null;
    if (prevHistoryTrackId) {
      const match = activePlaylist.find(t => t.id === prevHistoryTrackId) || allTracks.find(t => t.id === prevHistoryTrackId);
      if (match) return match;
    }
    const idx = activePlaylist.findIndex(t => t.id === currentTrackId);
    if (idx === -1) return activePlaylist[activePlaylist.length - 1];
    return activePlaylist[idx === 0 ? activePlaylist.length - 1 : idx - 1];
  }, [activePlaylist, allTracks, prevHistoryTrackId, currentTrackId]);

  const handleToggleRepeat = () => {
    setRepeatMode(prev => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  };

  const handleToggleFavorite = (trackOrId) => {
    if (!trackOrId) trackOrId = currentTrack;
    if (!trackOrId) return;

    let targetId = null;
    let targetTitle = null;

    if (typeof trackOrId === 'object' && trackOrId !== null) {
      targetId = trackOrId.id;
      targetTitle = trackOrId.title || trackOrId.name;
    } else {
      targetId = String(trackOrId);
    }

    // Canonical lookup: if targetId is missing or is custom/poster, resolve canonical ID from allTracks by title
    if (targetTitle && (!targetId || (typeof targetId === 'string' && targetId.startsWith('poster-')))) {
      const matched = (allTracks || []).find(t => (t.title || '').trim().toLowerCase() === targetTitle.trim().toLowerCase());
      if (matched && matched.id) {
        targetId = matched.id;
      }
    }

    if (!targetId && targetTitle) {
      targetId = 'track-' + targetTitle.toLowerCase().replace(/\s+/g, '-');
    }

    if (!targetId) return;
    const strId = String(targetId);

    setFavorites(prev => {
      const safePrev = Array.isArray(prev) ? prev : [];
      const exists = safePrev.some(item => {
        const favId = typeof item === 'object' && item !== null ? String(item.id) : String(item);
        return favId.toLowerCase() === strId.toLowerCase();
      });
      const next = exists 
        ? safePrev.filter(item => {
            const favId = typeof item === 'object' && item !== null ? String(item.id) : String(item);
            return favId.toLowerCase() !== strId.toLowerCase();
          }) 
        : [...safePrev, strId];
      saveUserFavorites(next, user);
      return next;
    });
  };

  // Unified Scene Selection
  const handleSelectScene = useCallback((scene) => {
    if (!scene) return;
    if (scene.id === 'afterglow') {
      setAfterglowMode('film');
    }
    setCurrentScene(scene);
    // Interactive fullscreen scenes (Minimal, Vinyl, After Hours) render their own stage;
    // avoid flashing their card preview thumbnail onto the underlying room backdrop.
    const isFullscreenInteractive = scene.id === 'minimal_studio' || scene.id === 'vinyl' || scene.id === 'vibe_carousel';
    if (!isFullscreenInteractive) {
      setBackdropImage(scene.id === 'cozy_bedroom' ? '/assets/images/cozy_bedroom.jpg' : scene.image);
    }
    try {
      localStorage.setItem('musicly_selected_scene_id', scene.id);
      if (scene.id === 'cozy_bedroom') {
        localStorage.removeItem('musicly_user_chose_scene');
      } else {
        localStorage.setItem('musicly_user_chose_scene', 'true');
      }
    } catch {}
    if (scene.primaryColor || scene.isTheme) {
      applyWebappTheme({
        primaryColor: scene.primaryColor || '#ffb703',
        secondaryColor: scene.secondaryColor || '#fb8500',
        glowColor: scene.glowColor || 'rgba(251, 133, 0, 0.4)'
      });
    } else {
      resetWebappTheme();
    }
    setIsSceneOpen(false);
  }, []);

  // Return to the main home scene (Cozy Bedroom Studio)
  const handleReturnToHomeScene = useCallback(() => {
    const bedroomScene = SCENES.find(s => s.id === 'cozy_bedroom') || SCENES[0];
    setCurrentScene(bedroomScene);
    setBackdropImage(bedroomScene.image);
    try {
      localStorage.setItem('musicly_selected_scene_id', 'cozy_bedroom');
      localStorage.removeItem('musicly_user_chose_scene');
      if (typeof window !== 'undefined' && window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {}
    resetWebappTheme();
  }, []);

  // Keyboard and Navigation Handlers
  const handleGoHome = useCallback(() => {
    handleReturnToHomeScene();
    setSelectedGenre('All');
    setIsDrawerOpen(false);
  }, [handleReturnToHomeScene]);

  const handleSeekForward = useCallback(() => {
    const dur = duration || 180;
    const current = currentTimeRef.current || currentTime || 0;
    const target = Math.min(dur, current + 5);
    handleSeek(target);
  }, [duration, currentTime, handleSeek]);

  const handleSeekBackward = useCallback(() => {
    const dur = duration || 180;
    const current = currentTimeRef.current || currentTime || 0;
    const target = Math.max(0, current - 5);
    handleSeek(target);
  }, [duration, currentTime, handleSeek]);

  const handleVolumeUp = useCallback(() => {
    setVolume(prev => Math.min(1, Math.round((prev + 0.05) * 100) / 100));
  }, []);

  const handleVolumeDown = useCallback(() => {
    setVolume(prev => Math.max(0, Math.round((prev - 0.05) * 100) / 100));
  }, []);

  const handleNextScene = useCallback(() => {
    if (!allScenes || allScenes.length === 0) return;
    const currentIdx = allScenes.findIndex(sc => sc.id === currentScene?.id);
    const nextIdx = (currentIdx + 1) % allScenes.length;
    handleSelectScene(allScenes[nextIdx]);
  }, [allScenes, currentScene?.id, handleSelectScene]);

  const handleOpenSearch = useCallback(() => {
    setIsDrawerSearchMode(true);
    setIsDrawerOpen(true);
  }, []);

  const handleOpenLibrary = useCallback(() => {
    setIsDrawerSearchMode(false);
    setIsDrawerOpen(true);
  }, []);

  const handleLogout = useCallback(async () => {
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
  }, []);

  const handleToggleAmbient = useCallback(() => {
    setIsAmbientOpen(prev => !prev);
  }, []);

  // Topmost modal closure handler for ESC
  const handleCloseTopmostModal = useCallback(() => {
    if (isCommandPaletteOpen) {
      setIsCommandPaletteOpen(false);
      return;
    }
    if (isAudioSettingsOpen) {
      setIsAudioSettingsOpen(false);
      return;
    }
    if (isShortcutsOpen) {
      setIsShortcutsOpen(false);
      return;
    }
    if (isDrawerOpen) {
      setIsDrawerOpen(false);
      return;
    }
    if (isSceneOpen) {
      setIsSceneOpen(false);
      return;
    }
    if (isUploadOpen) {
      setIsUploadOpen(false);
      return;
    }
    if (isFeedbackOpen) {
      setIsFeedbackOpen(false);
      return;
    }
    if (isCoffeeOpen) {
      setIsCoffeeOpen(false);
      return;
    }
    if (isSongRequestOpen) {
      setIsSongRequestOpen(false);
      return;
    }
    if (isAmbientOpen) {
      setIsAmbientOpen(false);
      return;
    }
    if (voiceManager && (voiceManager.state === 'LISTENING_FOR_COMMAND' || voiceManager.state === 'WAKE_WORD_DETECTED')) {
      voiceManager._returnToWakeWordListening();
      return;
    }
    if (isAirControlsModalOpen) {
      setIsAirControlsModalOpen(false);
      return;
    }
    if (isAdminDashboardOpen) {
      setIsAdminDashboardOpen(false);
      return;
    }
    if (isAuthOpen) {
      setIsAuthOpen(false);
      return;
    }
  }, [
    isCommandPaletteOpen,
    isShortcutsOpen,
    isAirControlsModalOpen,
    isDrawerOpen,
    isSceneOpen,
    isUploadOpen,
    isFeedbackOpen,
    isCoffeeOpen,
    isSongRequestOpen,
    isAmbientOpen,
    isAdminDashboardOpen,
    isAuthOpen
  ]);

  // Central Authoritative Keyboard Shortcut Manager
  useKeyboardShortcuts({
    isPlaying,
    onTogglePlay: togglePlay,
    onPrevTrack: handlePrevTrack,
    onNextTrack: handleNextTrack,
    currentTime,
    duration,
    onSeek: handleSeek,
    volume,
    onVolumeChange: setVolume,
    isShuffle,
    onToggleShuffle: () => setIsShuffle(!isShuffle),
    repeatMode,
    onToggleRepeat: handleToggleRepeat,
    isFavorite: favorites.includes(currentTrack?.id),
    onToggleFavorite: () => handleToggleFavorite(currentTrack?.id),
    onOpenSearch: handleOpenSearch,
    onOpenLibrary: handleOpenLibrary,
    onGoHome: handleGoHome,
    onOpenUpload: () => {
      if (!user || user.isAnonymous) {
        setIsAuthOpen(true);
      } else {
        setIsUploadOpen(true);
      }
    },
    onToggleAmbient: handleToggleAmbient,
    isAmbientOpen,
    onOpenSceneModal: () => setIsSceneOpen(true),
    onSelectScene: handleSelectScene,
    allScenes,
    currentScene,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    isShortcutsOpen,
    setIsShortcutsOpen,
    onOpenCinematicIntro: () => setShowCinematicIntro(true),
    onCloseTopmostModal: handleCloseTopmostModal
  });

  // Dedicated Headphone & Hardware Media Remote Controller (MediaSession, Headphone Buttons, Auto-Pause on Disconnect)
  const { bluetoothDevice, requestBluetoothBattery } = useHeadphoneControls({
    currentTrack,
    isPlaying,
    onTogglePlay: (forcedState) => togglePlay(forcedState),
    onPrevTrack: handlePrevTrack,
    onNextTrack: handleNextTrack,
    currentTime,
    duration,
    onSeek: handleSeek,
    volume,
    onVolumeChange: setVolume,
    onFeedback: (fb) => {
      setAirFeedback(fb);
    }
  });

  // 💬 Automatic Feedback Prompt Trigger (4 songs OR 5 mins, then +3 mins each time if skipped; never again once submitted)
  const FEEDBACK_TRACKER_KEY = 'musicly_feedback_tracker_v1';
  const FEEDBACK_SONGS_TARGET = 4;
  const feedbackPromptOpenRef = useRef(false);
  feedbackPromptOpenRef.current = isFeedbackOpen;

  const readFeedbackTracker = useCallback(() => {
    try {
      const raw = localStorage.getItem(FEEDBACK_TRACKER_KEY);
      if (!raw) return { submitted: false, dismissCount: 0, songsCount: 0, timeMs: 0 };
      const parsed = JSON.parse(raw);
      return {
        submitted: Boolean(parsed?.submitted),
        dismissCount: Number.isFinite(parsed?.dismissCount) && parsed.dismissCount >= 0 ? Math.floor(parsed.dismissCount) : 0,
        songsCount: Number.isFinite(parsed?.songsCount) && parsed.songsCount >= 0 ? Math.floor(parsed.songsCount) : 0,
        timeMs: Number.isFinite(parsed?.timeMs) && parsed.timeMs >= 0 ? parsed.timeMs : 0,
      };
    } catch {
      return { submitted: false, dismissCount: 0, songsCount: 0, timeMs: 0 };
    }
  }, []);

  const writeFeedbackTracker = useCallback((next) => {
    try {
      localStorage.setItem(FEEDBACK_TRACKER_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const triggerFeedbackPrompt = useCallback(() => {
    if (isAdmin || isAdminDashboardOpen || feedbackPromptOpenRef.current) return;
    const tracker = readFeedbackTracker();
    if (tracker.submitted) return;
    // Mark prompt active and reset cycle counters when shown
    feedbackPromptOpenRef.current = true;
    setIsPlaying((prevPlaying) => {
      if (prevPlaying) wasAutoPausedForFeedbackRef.current = true;
      return false;
    });
    setIsFeedbackOpen(true);
  }, [isAdmin, isAdminDashboardOpen, readFeedbackTracker]);

  // Song counter trigger (every 4 songs played)
  useEffect(() => {
    if (isAdmin || isAdminDashboardOpen) return;
    if (!isPlaying || !currentTrack?.id) return;

    // Avoid double counting on re-renders/restarts of the same song
    if (lastCountedTrackIdRef.current === currentTrack.id) return;
    lastCountedTrackIdRef.current = currentTrack.id;

    const tracker = readFeedbackTracker();
    if (tracker.submitted) return;

    const nextCount = tracker.songsCount + 1;
    writeFeedbackTracker({ ...tracker, songsCount: nextCount });

    if (nextCount >= FEEDBACK_SONGS_TARGET) {
      const timer = setTimeout(() => {
        triggerFeedbackPrompt();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [isPlaying, currentTrack?.id, isAdmin, isAdminDashboardOpen, readFeedbackTracker, writeFeedbackTracker, triggerFeedbackPrompt]);

  // Active time counter trigger (5 mins initially, then 8, 11, 14... mins after each skip)
  useEffect(() => {
    if (isAdmin || isAdminDashboardOpen || isFeedbackOpen) return;
    const initial = readFeedbackTracker();
    if (initial.submitted) return;

    const TICK_MS = 15000;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (feedbackPromptOpenRef.current) return;

      const tracker = readFeedbackTracker();
      if (tracker.submitted) {
        clearInterval(interval);
        return;
      }

      const nextTimeMs = tracker.timeMs + TICK_MS;
      const thresholdMs = (5 + tracker.dismissCount * 3) * 60 * 1000;
      writeFeedbackTracker({ ...tracker, timeMs: nextTimeMs });

      if (nextTimeMs >= thresholdMs) {
        clearInterval(interval);
        triggerFeedbackPrompt();
      }
    }, TICK_MS);

    return () => clearInterval(interval);
  }, [isAdmin, isAdminDashboardOpen, isFeedbackOpen, readFeedbackTracker, writeFeedbackTracker, triggerFeedbackPrompt]);

  // Immediately close feedback if admin dashboard is opened
  useEffect(() => {
    if (isAdminDashboardOpen && isFeedbackOpen) {
      setIsFeedbackOpen(false);
    }
  }, [isAdminDashboardOpen, isFeedbackOpen]);

  // Handle closing / skipping / submitting feedback modal
  const handleCloseFeedback = ({ submitted = false } = {}) => {
    setIsFeedbackOpen(false);
    const tracker = readFeedbackTracker();
    if (submitted) {
      writeFeedbackTracker({ ...tracker, submitted: true, songsCount: 0, timeMs: 0 });
    } else if (!tracker.submitted) {
      // Reset cycle counters and escalate time target by +3 mins (5 -> 8 -> 11...)
      writeFeedbackTracker({
        submitted: false,
        dismissCount: tracker.dismissCount + 1,
        songsCount: 0,
        timeMs: 0,
      });
    }
    // If playback was paused for automatic feedback prompt, resume it
    if (wasAutoPausedForFeedbackRef.current) {
      wasAutoPausedForFeedbackRef.current = false;
      setIsPlaying(true);
    }
  };

  // Genre filter selection + Animated Dynamic Backdrop Switch
  const handleSelectGenre = (genre) => {
    setSelectedGenre(genre);
    setActivePlayingPlaylistId(null);
    try {
      localStorage.removeItem('musicly_active_playlist_id');
    } catch {}

    // If NOT playing, cue up the first song of the newly selected section
    // If IS playing, keep the current song playing completely uninterrupted!
    if (!isPlayingRef.current) {
      let genrePlaylist = (genre === 'All')
        ? allTracks
        : allTracks.filter(track => {
            const matchGenre = track.genre?.toLowerCase() === genre.toLowerCase();
            const matchArray = Array.isArray(track.genres) && track.genres.some(g => g.toLowerCase() === genre.toLowerCase());
            const matchSplit = typeof track.genre === 'string' && track.genre.split(',').map(s => s.trim().toLowerCase()).includes(genre.toLowerCase());
            return matchGenre || matchArray || matchSplit;
          });
      // Strictly enforce active language filter if present
      if (selectedLanguages && selectedLanguages.length > 0) {
        const langMatches = genrePlaylist.filter(track => isTrackInLanguages(track.language, selectedLanguages));
        genrePlaylist = langMatches.length > 0
          ? langMatches
          : allTracks.filter(track => isTrackInLanguages(track.language, selectedLanguages));
      }
      const firstTrack = genrePlaylist[0] || allTracks[0];
      if (firstTrack) {
        setCurrentTrackId(firstTrack.id);
        setCurrentTime(0);
        currentTimeRef.current = 0;
      }
    }

    const defaultSceneImg = currentScene?.id === 'cozy_bedroom'
      ? '/assets/images/cozy_bedroom.jpg'
      : ((currentScene && (sceneOverrides[currentScene.id]?.image || sceneOverrides[currentScene.id])) || currentScene?.image || SCENES[0].image);
    const nextBackdrop = genre === 'All' ? defaultSceneImg : (GENRE_BACKDROPS[genre] || defaultSceneImg);
    if (nextBackdrop && nextBackdrop !== backdropImage) {
      setIsTransitioning(true);
      setTimeout(() => {
        setBackdropImage(nextBackdrop);
        setTimeout(() => setIsTransitioning(false), 60);
      }, 200);
    }
  };

  // Ambient sound fader - allows full manual control (0% to 100%)
  const handleAmbientVolumeChange = (type, vol) => {
    userClearedAmbienceRef.current = false;
    const rawNum = typeof vol === 'number' ? vol : parseFloat(vol);
    const safeVol = Math.max(0, Math.min(1, !isNaN(rawNum) ? rawNum : 0));
    setAmbientVolumes(prev => {
      const next = { ...prev, [type]: safeVol };
      try {
        localStorage.setItem('musicly_ambient_volumes', JSON.stringify(next));
      } catch {}
      return next;
    });
    try {
      if (safeVol <= 0) {
        ambientEngine.stopSound(type);
      } else {
        ambientEngine.setVolume(type, safeVol);
      }
    } catch (e) {
      console.warn('[ambientEngine] setVolume error:', e);
    }
  };

  const handleResetAmbient = () => {
    userClearedAmbienceRef.current = true;
    const silent = { rain: 0, thunder: 0, cafe: 0, fire: 0, vinyl: 0, keyboard: 0, bugs: 0 };
    setAmbientVolumes(silent);
    ambientEngine.stopAll();
    try {
      localStorage.setItem('musicly_ambient_volumes', JSON.stringify(silent));
    } catch {}
  };

  const activeAmbientCount = Object.values(ambientVolumes).filter(v => v > 0).length;

  // Air Controls Activation & Camera Stream Lifecycle
  // Strict Privacy: Camera is NEVER accessed unless user explicitly enables Air Controls.
  useEffect(() => {
    try {
      localStorage.setItem('musicly_air_controls_enabled', isAirControlsEnabled ? 'true' : 'false');
    } catch (e) {}

    if (isAirControlsEnabled) {
      airControlsService.start();
    } else {
      airControlsService.stop();
    }
  }, [isAirControlsEnabled]);

  // Clean up media tracks and loops on unmount
  useEffect(() => {
    return () => {
      airControlsService.stop();
    };
  }, []);

  // 8-Second Glass Box Instructions Countdown (First-Time Activation)
  useEffect(() => {
    if (!showAirInstructions) return;

    const interval = setInterval(() => {
      setAirInstructionsCountdown(prev => {
        if (prev <= 1) {
          setShowAirInstructions(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const timer = setTimeout(() => {
      setShowAirInstructions(false);
    }, 8000);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [showAirInstructions]);

  // Click on Air icon: directly open camera & show 8s glass instructions for the first time
  const handleAirIconClick = () => {
    if (!isAirControlsEnabled) {
      setIsAirControlsEnabled(true);
      try {
        const hasSeen = localStorage.getItem('musicly_air_intro_seen');
        if (!hasSeen) {
          setShowAirInstructions(true);
          setAirInstructionsCountdown(8);
          localStorage.setItem('musicly_air_intro_seen', 'true');
        }
      } catch (e) {
        setShowAirInstructions(true);
        setAirInstructionsCountdown(8);
      }
    } else {
      setIsAirControlsEnabled(false);
      setShowAirInstructions(false);
    }
  };

  // Air Controls Gesture Action Dispatcher
  // Critical: Calls the EXACT same underlying player functions. Zero duplicate audio players!
  useEffect(() => {
    if (!isAirControlsEnabled) return;

    const unsub = airControlsService.subscribeGesture((gesture) => {
      console.log('[AirControls] Dispatched gesture:', gesture);

      switch (gesture) {
        case 'OPEN_PALM': {
          togglePlay();
          setAirFeedback({
            type: isPlayingRef.current ? 'PAUSE' : 'PLAY',
            label: isPlayingRef.current ? 'Ⅱ PAUSED' : '▶ PLAYING',
            sublabel: 'Open Palm'
          });
          break;
        }
        case 'FACE_RIGHT': {
          handleNextTrack();
          setAirFeedback({
            type: 'NEXT',
            label: 'NEXT TRACK →',
            sublabel: 'Face Right'
          });
          break;
        }
        case 'FACE_LEFT': {
          handlePrevTrack();
          setAirFeedback({
            type: 'PREV',
            label: 'PREVIOUS TRACK ←',
            sublabel: 'Face Left'
          });
          break;
        }
        case 'ONE_FINGER_UP': {
          setVolume(prev => {
            const next = Math.min(1, Math.round((prev + 0.05) * 100) / 100);
            setAirFeedback({
              type: 'VOL_UP',
              label: `VOL ${Math.round(next * 100)}%`,
              sublabel: '+5% Up'
            });
            return next;
          });
          break;
        }
        case 'ONE_FINGER_DOWN': {
          setVolume(prev => {
            const next = Math.max(0, Math.round((prev - 0.05) * 100) / 100);
            setAirFeedback({
              type: 'VOL_DOWN',
              label: `VOL ${Math.round(next * 100)}%`,
              sublabel: '-5% Down'
            });
            return next;
          });
          break;
        }
        case 'PEACE': {
          // Toggle ambience soundscape
          const currentCount = Object.values(ambientVolumesRef.current || {}).filter(v => v > 0).length;
          if (currentCount > 0) {
            handleResetAmbient();
            setAirFeedback({
              type: 'AMBIENCE_OFF',
              label: 'AMBIENCE OFF',
              sublabel: 'Peace Sign'
            });
          } else {
            const defaultSounds = { rain: 0.25, fire: 0.15 };
            setAmbientVolumes(prev => ({ ...prev, ...defaultSounds }));
            ambientEngine.setVolume('rain', 0.25);
            ambientEngine.setVolume('fire', 0.15);
            setAirFeedback({
              type: 'AMBIENCE_ON',
              label: 'AMBIENCE ON',
              sublabel: 'Rain & Fire'
            });
          }
          break;
        }
        case 'LIKE': {
          const trackId = currentTrackRef.current?.id;
          if (trackId) {
            handleToggleFavorite(trackId);
            const isFav = favoritesRef.current.includes(trackId);
            setAirFeedback({
              type: isFav ? 'UNLIKE' : 'LIKE',
              label: isFav ? '♡ UNLIKED' : '♥ LIKED',
              sublabel: isFav ? 'Removed from favorites' : 'Saved to favorites'
            });
          }
          break;
        }
        case 'FIST': {
          // Toggle mute
          if (volumeRef.current > 0) {
            prevVolumeRef.current = volumeRef.current;
            setVolume(0);
            setAirFeedback({
              type: 'MUTE',
              label: 'MUTED',
              sublabel: 'Closed Fist'
            });
          } else {
            const restored = prevVolumeRef.current > 0 ? prevVolumeRef.current : 0.85;
            setVolume(restored);
            setAirFeedback({
              type: 'UNMUTE',
              label: `UNMUTED ${Math.round(restored * 100)}%`,
              sublabel: 'Closed Fist'
            });
          }
          break;
        }
        default:
          break;
      }
    });

    return unsub;
  }, [isAirControlsEnabled, togglePlay, handleNextTrack, handlePrevTrack, handleResetAmbient, handleToggleFavorite]);

  // Keep actionsRef synced with latest handlers on every render
  actionsRef.current = {
    togglePlay,
    handleNextTrack,
    handlePrevTrack,
    handleSeek,
    handleVolumeUp,
    handleVolumeDown,
    setVolume,
    setIsShuffle,
    setRepeatMode,
    handleToggleRepeat,
    handleToggleFavorite,
    setIsDrawerSearchMode,
    setIsDrawerOpen,
    handleSelectTrack,
    handleSelectGenre,
    setSelectedLanguages,
    setCustomQueue,
    setActivePlayingPlaylistId,
    handleSelectScene,
    handleNextScene,
    setIsSceneOpen,
    handleResetAmbient,
    setAmbientVolumes,
    handleAmbientVolumeChange,
    setIsAmbientOpen,
    setRoomBrightness,
    handleToggleLamp,
    handleOpenLibrary,
    handleGoHome,
    navigateTo,
    setIsShortcutsOpen,
    setIsAudioSettingsOpen,
    setIsCommandPaletteOpen,
    setIsUploadOpen,
    setIsAirControlsEnabled,
    setIsAirControlsModalOpen,
    setIsDrawerOpen,
    setIsFeedbackOpen,
    setIsCoffeeOpen,
    setIsAuthOpen,
    setIsSongRequestOpen,
    handleLogout,
    setIsAdminDashboardOpen,
    setCurrentRoute
  };

  // Wire Voice Control Action Registry ("HEY MUSICLY")
  useEffect(() => {
    if (!voiceManager) return;

    // Provide dynamic context to VoiceCommandParser and ActionRegistry using refs to avoid re-renders
    voiceManager.actionRegistry.setContextProvider(() => ({
      currentTrack: currentTrackRef.current,
      isPlaying: isPlayingRef.current,
      volume: volumeRef.current,
      isShuffle: isShuffleRef.current,
      repeatMode: repeatModeRef.current,
      favorites: favoritesRef.current,
      allTracks: allTracksRef.current,
      allScenes: allScenesRef.current,
      currentScene: currentSceneRef.current,
      selectedGenre: selectedGenreRef.current,
      activePlaylist: activePlaylistRef.current,
      publicPlaylists: getUnifiedMusiclyPlaylists(allTracksRef.current || [], publicPlaylists || []),
      userPlaylists: getLocalUserPlaylists(userRef.current),
      user: userRef.current,
      isAdmin: isAdminRef.current,
      ambientVolumes: ambientVolumesRef.current,
    }));

    // Register safe actions
    const reg = voiceManager.actionRegistry;

    // Playback
    reg.register(MUSICLY_ACTIONS.PLAY, async () => {
      if (!currentTrackRef.current && allTracksRef.current?.length > 0) {
        const trackToPlay = allTracksRef.current[0];
        actionsRef.current.handleSelectTrack?.(trackToPlay);
        return `Playing ${trackToPlay.title}.`;
      }
      if (!isPlayingRef.current) {
        actionsRef.current.togglePlay?.();
      }
      return 'Playing.';
    });

    reg.register(MUSICLY_ACTIONS.PAUSE, async () => {
      if (isPlayingRef.current) {
        actionsRef.current.togglePlay?.();
      }
      return 'Paused.';
    });

    reg.register(MUSICLY_ACTIONS.TOGGLE_PLAY, async () => {
      actionsRef.current.togglePlay?.();
      return isPlayingRef.current ? 'Paused.' : 'Playing.';
    });

    reg.register(MUSICLY_ACTIONS.STOP, async () => {
      if (isPlayingRef.current) {
        actionsRef.current.togglePlay?.();
      }
      return 'Stopped.';
    });

    reg.register(MUSICLY_ACTIONS.NEXT_TRACK, async () => {
      actionsRef.current.handleNextTrack?.();
      return 'Next track.';
    });

    reg.register(MUSICLY_ACTIONS.PREVIOUS_TRACK, async () => {
      actionsRef.current.handlePrevTrack?.();
      return 'Previous track.';
    });

    reg.register(MUSICLY_ACTIONS.REPLAY, async () => {
      actionsRef.current.handleSeek?.(0);
      if (!isPlayingRef.current) actionsRef.current.togglePlay?.();
      return 'Replaying track.';
    });

    reg.register(MUSICLY_ACTIONS.WHAT_IS_PLAYING, async () => {
      const cur = currentTrackRef.current;
      if (cur && cur.title) {
        return `Currently playing ${cur.title}${cur.artist ? ' by ' + cur.artist : ''}.`;
      }
      return 'No music is currently playing.';
    });

    // Seeking
    reg.register(MUSICLY_ACTIONS.SEEK, async (params) => {
      const cur = currentTimeRef.current || 0;
      const dur = durationRef.current || 180;
      let target = cur;

      if (params.timestamp !== undefined) {
        target = Math.max(0, Math.min(dur, params.timestamp));
      } else if (params.offsetSeconds !== undefined) {
        const delta = params.direction === 'backward' ? -params.offsetSeconds : params.offsetSeconds;
        target = Math.max(0, Math.min(dur, cur + delta));
      } else if (params.type === 'relative') {
        target = Math.max(0, Math.min(dur, cur + (params.seconds || 0)));
      } else if (params.type === 'absolute') {
        target = Math.max(0, Math.min(dur, params.seconds || 0));
      }

      actionsRef.current.handleSeek?.(target);
      return `Jumped to ${Math.round(target)} seconds.`;
    });

    // Volume
    reg.register(MUSICLY_ACTIONS.SET_VOLUME, async (params) => {
      const vol = Math.max(0, Math.min(1, params.value));
      actionsRef.current.setVolume?.(vol);
      return `Volume set to ${Math.round(vol * 100)} percent.`;
    });

    reg.register(MUSICLY_ACTIONS.VOLUME_UP, async () => {
      actionsRef.current.handleVolumeUp?.();
      return 'Volume up.';
    });

    reg.register(MUSICLY_ACTIONS.VOLUME_DOWN, async () => {
      actionsRef.current.handleVolumeDown?.();
      return 'Volume down.';
    });

    reg.register(MUSICLY_ACTIONS.MUTE, async () => {
      if (volumeRef.current > 0) {
        prevVolumeRef.current = volumeRef.current;
        actionsRef.current.setVolume?.(0);
      }
      return 'Muted.';
    });

    reg.register(MUSICLY_ACTIONS.UNMUTE, async () => {
      const restored = prevVolumeRef.current > 0 ? prevVolumeRef.current : 0.85;
      actionsRef.current.setVolume?.(restored);
      return `Unmuted to ${Math.round(restored * 100)} percent.`;
    });

    // Shuffle & Repeat
    reg.register(MUSICLY_ACTIONS.TOGGLE_SHUFFLE, async (params) => {
      if (params.value !== undefined) {
        actionsRef.current.setIsShuffle?.(params.value);
        return params.value ? 'Shuffle on.' : 'Shuffle off.';
      }
      actionsRef.current.setIsShuffle?.(prev => !prev);
      return isShuffleRef.current ? 'Shuffle off.' : 'Shuffle on.';
    });

    reg.register(MUSICLY_ACTIONS.SHUFFLE_ON, async () => {
      actionsRef.current.setIsShuffle?.(true);
      return 'Shuffle on.';
    });

    reg.register(MUSICLY_ACTIONS.SHUFFLE_OFF, async () => {
      actionsRef.current.setIsShuffle?.(false);
      return 'Shuffle off.';
    });

    reg.register(MUSICLY_ACTIONS.TOGGLE_REPEAT, async (params) => {
      if (params.mode) {
        actionsRef.current.setRepeatMode?.(params.mode);
        return `Repeat set to ${params.mode}.`;
      }
      actionsRef.current.handleToggleRepeat?.();
      return 'Toggled repeat.';
    });

    reg.register(MUSICLY_ACTIONS.REPEAT_ONE, async () => {
      actionsRef.current.setRepeatMode?.('one');
      return 'Repeat one.';
    });

    reg.register(MUSICLY_ACTIONS.REPEAT_ALL, async () => {
      actionsRef.current.setRepeatMode?.('all');
      return 'Repeat all.';
    });

    reg.register(MUSICLY_ACTIONS.REPEAT_OFF, async () => {
      actionsRef.current.setRepeatMode?.('off');
      return 'Repeat off.';
    });

    // Likes
    reg.register(MUSICLY_ACTIONS.LIKE, async () => {
      const trackId = currentTrackRef.current?.id;
      if (trackId && !favoritesRef.current.includes(trackId)) {
        actionsRef.current.handleToggleFavorite?.(trackId);
      }
      return 'Added to favorites.';
    });

    reg.register(MUSICLY_ACTIONS.UNLIKE, async () => {
      const trackId = currentTrackRef.current?.id;
      if (trackId && favoritesRef.current.includes(trackId)) {
        actionsRef.current.handleToggleFavorite?.(trackId);
      }
      return 'Removed from favorites.';
    });

    // Search & Play
    reg.register(MUSICLY_ACTIONS.SEARCH, async (params) => {
      actionsRef.current.setIsDrawerSearchMode?.(true);
      actionsRef.current.setIsDrawerOpen?.(true);
      return params.query ? `Searching for ${params.query}.` : 'Search opened.';
    });

    const playTrackHandler = async (params) => {
      const track = params.track || params.targetTrack;
      if (track) {
        actionsRef.current.handleSelectTrack?.(track, true);
        return `Playing ${track.title}.`;
      }
      return "Couldn't find that track in Musicly.";
    };

    reg.register(MUSICLY_ACTIONS.PLAY_SEARCH, playTrackHandler);
    reg.register(MUSICLY_ACTIONS.PLAY_SEARCH_RESULT, playTrackHandler);
    reg.register(MUSICLY_ACTIONS.PLAY_SPECIFIC_SONG, playTrackHandler);

    // Scenes & Ambience
    reg.register(MUSICLY_ACTIONS.CHANGE_SCENE, async (params) => {
      const scenes = allScenesRef.current || [];
      let targetScene = params.scene;
      if (!targetScene && params.sceneId) {
        targetScene = scenes.find(s => s.id === params.sceneId || s.name?.toLowerCase().includes(params.sceneId.toLowerCase()));
      }
      if (!targetScene && params.sceneName) {
        targetScene = scenes.find(s => s.name?.toLowerCase().includes(params.sceneName.toLowerCase()));
      }

      if (targetScene) {
        actionsRef.current.handleSelectScene?.(targetScene);
        return `Switched to ${targetScene.name || 'scene'}.`;
      }
      return 'Scene not found.';
    });

    reg.register(MUSICLY_ACTIONS.NEXT_SCENE, async () => {
      actionsRef.current.handleNextScene?.();
      return 'Next scene.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_SCENE_SELECTOR, async () => {
      actionsRef.current.setIsSceneOpen?.(true);
      return 'Scenes opened.';
    });

    reg.register(MUSICLY_ACTIONS.PLAY_GENRE, async (params) => {
      const genre = params?.genre || 'All';
      actionsRef.current.handleSelectGenre?.(genre);
      const pool = (allTracksRef.current || []).filter(t => {
        if (genre === 'All') return true;
        const gLower = genre.toLowerCase();
        const matchSingle = t.genre?.toLowerCase() === gLower;
        const matchArr = Array.isArray(t.genres) && t.genres.some(g => g.toLowerCase() === gLower);
        const matchSplit = typeof t.genre === 'string' && t.genre.split(',').map(s => s.trim().toLowerCase()).includes(gLower);
        return matchSingle || matchArr || matchSplit;
      });
      if (pool.length > 0) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        actionsRef.current.handleSelectTrack?.(picked, true);
        return `Playing ${genre} music.`;
      }
      return `Switched to ${genre}.`;
    });

    reg.register(MUSICLY_ACTIONS.PLAY_LANGUAGE, async (params) => {
      const lang = params?.language || 'English';
      actionsRef.current.setSelectedLanguages?.([lang]);
      const pool = (allTracksRef.current || []).filter(t => isTrackInLanguages(t.language, [lang]));
      if (pool.length > 0) {
        const picked = pool[Math.floor(Math.random() * pool.length)];
        actionsRef.current.handleSelectTrack?.(picked, true);
        return `Playing ${lang} songs.`;
      }
      return `Switched to ${lang}.`;
    });

    reg.register(MUSICLY_ACTIONS.PLAY_PLAYLIST, async (params) => {
      const tracks = allTracksRef.current || [];
      let plTracks = [];
      let label = params?.playlistName || 'Playlist';

      if (params?.isFavorites) {
        const favIds = new Set(favoritesRef.current || []);
        plTracks = tracks.filter(t => favIds.has(t.id));
        label = 'Liked Songs';
      } else if (params?.playlist) {
        const pl = params.playlist;
        if (Array.isArray(pl.tracks) && pl.tracks.length > 0) {
          plTracks = pl.tracks;
        } else if (Array.isArray(pl.trackIds)) {
          const idSet = new Set(pl.trackIds);
          plTracks = tracks.filter(t => idSet.has(t.id));
        }
        if (pl.id) {
          actionsRef.current.setActivePlayingPlaylistId?.(pl.id);
        }
      }

      if (plTracks.length > 0) {
        const [first, ...rest] = plTracks;
        actionsRef.current.setCustomQueue?.(rest);
        actionsRef.current.handleSelectTrack?.(first, true, true);
        return `Playing ${label}.`;
      }
      actionsRef.current.handleOpenLibrary?.();
      return `Opened library for ${label}.`;
    });

    const toggleAmbienceHandler = async (params = {}) => {
      if (params.value === false) {
        actionsRef.current.handleResetAmbient?.();
        return 'Ambience turned off.';
      } else if (params.value === true) {
        const defaultSounds = { rain: 0.25, fire: 0.15 };
        actionsRef.current.setAmbientVolumes?.(prev => ({ ...prev, ...defaultSounds }));
        ambientEngine.setVolume('rain', 0.25);
        ambientEngine.setVolume('fire', 0.15);
        return 'Ambience turned on.';
      }
      // Toggle
      const currentCount = Object.values(ambientVolumesRef.current || {}).filter(v => v > 0).length;
      if (currentCount > 0) {
        actionsRef.current.handleResetAmbient?.();
        return 'Ambience off.';
      } else {
        const defaultSounds = { rain: 0.25, fire: 0.15 };
        actionsRef.current.setAmbientVolumes?.(prev => ({ ...prev, ...defaultSounds }));
        ambientEngine.setVolume('rain', 0.25);
        ambientEngine.setVolume('fire', 0.15);
        return 'Ambience on.';
      }
    };

    reg.register(MUSICLY_ACTIONS.TOGGLE_AMBIENCE, toggleAmbienceHandler);
    reg.register(MUSICLY_ACTIONS.AMBIENCE_ON, async () => toggleAmbienceHandler({ value: true }));
    reg.register(MUSICLY_ACTIONS.AMBIENCE_OFF, async () => toggleAmbienceHandler({ value: false }));

    // Navigation & Modals
    reg.register(MUSICLY_ACTIONS.OPEN_LIBRARY, async () => {
      actionsRef.current.handleOpenLibrary?.();
      return 'Opening your library.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_HOME, async () => {
      actionsRef.current.handleGoHome?.();
      return 'Navigated home.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_SETTINGS, async () => {
      actionsRef.current.setIsShortcutsOpen?.(true);
      return 'Settings opened.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_FEEDBACK, async () => {
      actionsRef.current.setIsFeedbackOpen?.(true);
      return 'Opening feedback.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_COFFEE, async () => {
      actionsRef.current.setIsCoffeeOpen?.(true);
      return 'Opening Buy Me a Coffee.';
    });

    reg.register(MUSICLY_ACTIONS.REQUEST_SONG, async () => {
      const u = userRef.current;
      if (!u || u.isAnonymous) {
        actionsRef.current.setIsAuthOpen?.(true);
      } else {
        actionsRef.current.setIsSongRequestOpen?.(true);
      }
      return 'Opening song requests.';
    });

    reg.register(MUSICLY_ACTIONS.ADD_TO_PLAYLIST, async () => {
      const track = currentTrackRef.current;
      if (track) {
        actionsRef.current.handleToggleFavorite?.(track.id);
        return `Added ${track.title} to your library.`;
      }
      return 'No song currently playing.';
    });

    // Auth
    reg.register(MUSICLY_ACTIONS.AUTH_SIGN_IN, async () => {
      actionsRef.current.setIsAuthOpen?.(true);
      return 'Opening sign in.';
    });

    reg.register(MUSICLY_ACTIONS.AUTH_SIGN_OUT, async () => {
      actionsRef.current.handleLogout?.();
      return 'Signed out.';
    });

    // Admin Commands
    reg.register(MUSICLY_ACTIONS.ADMIN_OPEN_DASHBOARD, async () => {
      const u = userRef.current;
      if (!checkIsAdmin(u)) {
        return 'Access denied: Admin authorization required.';
      }
      actionsRef.current.setIsAdminDashboardOpen?.(true);
      return 'Admin dashboard opened.';
    });

    reg.register(MUSICLY_ACTIONS.ADMIN_SHOW_FEEDBACK, async () => {
      const u = userRef.current;
      if (!checkIsAdmin(u)) {
        return 'Access denied: Admin authorization required.';
      }
      actionsRef.current.setIsAdminDashboardOpen?.(true);
      return 'Showing feedback in dashboard.';
    });

    reg.register(MUSICLY_ACTIONS.ADMIN_SHOW_AIR_AI, async () => {
      const u = userRef.current;
      if (!checkIsAdmin(u)) {
        return 'Access denied: Admin authorization required.';
      }
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', '/admin/air-ai');
        actionsRef.current.setCurrentRoute?.('/admin/air-ai');
      }
      return 'Opening Air AI dashboard.';
    });

    reg.register(MUSICLY_ACTIONS.ADMIN_SHOW_REQUESTS, async () => {
      const u = userRef.current;
      if (!checkIsAdmin(u)) {
        return 'Access denied: Admin authorization required.';
      }
      actionsRef.current.setIsAdminDashboardOpen?.(true);
      return 'Showing song requests.';
    });

    // Queue, Liked Songs, Random & Mood Playback
    reg.register(MUSICLY_ACTIONS.QUEUE_TRACK, async (params = {}) => {
      const tracks = allTracksRef.current || [];
      let target = params.track || null;
      if (!target && params.query) {
        const q = String(params.query).toLowerCase().trim();
        target = tracks.find(t =>
          (t.title || '').toLowerCase().includes(q) ||
          (t.artist || '').toLowerCase().includes(q)
        );
      }
      if (!target) {
        return params.query ? `Couldn't find "${params.query}" to queue.` : 'Specify a song to add to queue.';
      }
      actionsRef.current.setCustomQueue?.(prev => [...prev, target]);
      return `Added ${target.title} to your queue.`;
    });

    reg.register(MUSICLY_ACTIONS.CLEAR_QUEUE, async () => {
      actionsRef.current.setCustomQueue?.([]);
      return 'Queue cleared.';
    });

    reg.register(MUSICLY_ACTIONS.PLAY_LIKED_SONGS, async () => {
      const favIds = favoritesRef.current || [];
      const tracks = allTracksRef.current || [];
      const likedTracks = tracks.filter(t => favIds.includes(t.id));
      if (likedTracks.length === 0) {
        actionsRef.current.handleOpenLibrary?.();
        return 'You have no liked songs yet. Opened your library.';
      }
      const [first, ...rest] = likedTracks;
      actionsRef.current.setActivePlayingPlaylistId?.(null);
      actionsRef.current.handleSelectTrack?.(first, true);
      actionsRef.current.setCustomQueue?.(rest);
      return `Playing your liked songs, starting with ${first.title}.`;
    });

    reg.register(MUSICLY_ACTIONS.PLAY_RANDOM, async () => {
      const tracks = allTracksRef.current || [];
      if (tracks.length === 0) return 'No tracks available.';
      const pool = tracks.filter(t => t.id !== currentTrackRef.current?.id);
      const list = pool.length > 0 ? pool : tracks;
      const pick = list[Math.floor(Math.random() * list.length)];
      actionsRef.current.setActivePlayingPlaylistId?.(null);
      actionsRef.current.handleSelectTrack?.(pick, true);
      return `Playing ${pick.title}${pick.artist ? ` by ${pick.artist}` : ''}.`;
    });

    reg.register(MUSICLY_ACTIONS.PLAY_MOOD, async (params = {}) => {
      const mood = String(params.mood || params.query || '').toLowerCase().trim();
      const tracks = allTracksRef.current || [];
      const moodMap = {
        chill: ['chill', 'sleep', 'lofi', 'lo-fi', 'calm', 'peace', 'relax', 'ambient', 'slow'],
        relax: ['chill', 'sleep', 'lofi', 'calm', 'peace', 'relax', 'acoustic', 'soft'],
        sleep: ['sleep', 'chill', 'calm', 'night', 'lullaby', 'rain', 'peace'],
        focus: ['focus', 'study', 'instrumental', 'lofi', 'piano', 'ambient', 'coding'],
        study: ['focus', 'study', 'lofi', 'instrumental', 'piano', 'chill'],
        sad: ['sad', 'heartbreak', 'melancholy', 'slow', 'acoustic', 'ghazal', 'rain', 'emotional'],
        happy: ['happy', 'pop', 'upbeat', 'feel good', 'dance', 'party', 'summer', 'bright'],
        energetic: ['pop', 'rock', 'workout', 'energy', 'electronic', 'drive', 'fast', 'upbeat'],
        workout: ['rock', 'pop', 'electronic', 'energy', 'workout', 'hip hop', 'rap'],
        romantic: ['love', 'romantic', 'bollywood', 'acoustic', 'soft', 'ghazal'],
        night: ['after hours', 'night', 'midnight', 'lofi', 'chill', 'afterglow'],
      };
      const keywords = moodMap[mood] || [mood];
      const matches = tracks.filter(t => {
        const hay = `${t.title || ''} ${t.artist || ''} ${t.genre || ''} ${(t.genres || []).join(' ')} ${t.mood || ''}`.toLowerCase();
        return keywords.some(k => hay.includes(k));
      });
      const pick = matches.length > 0
        ? matches[Math.floor(Math.random() * Math.min(matches.length, 6))]
        : tracks[0];
      if (!pick) return 'No matching tracks found.';
      actionsRef.current.setActivePlayingPlaylistId?.(null);
      actionsRef.current.handleSelectTrack?.(pick, true);
      return `Playing ${pick.title} for a ${mood || 'fresh'} vibe.`;
    });

    // Individual Ambient Sounds & Lighting
    reg.register(MUSICLY_ACTIONS.SET_AMBIENT_SOUND, async (params = {}) => {
      const rawSound = String(params.sound || params.channel || '').toLowerCase().trim();
      const aliasMap = {
        rain: 'rain', rainfall: 'rain', storm: 'rain', drizzle: 'rain',
        thunder: 'thunder', lightning: 'thunder',
        cafe: 'cafe', coffee: 'cafe', coffeeshop: 'cafe', chatter: 'cafe',
        fire: 'fire', fireplace: 'fire', campfire: 'fire', crackling: 'fire',
        vinyl: 'vinyl', crackle: 'vinyl', static: 'vinyl', record: 'vinyl',
        keyboard: 'keyboard', typing: 'keyboard', keys: 'keyboard',
        bugs: 'bugs', crickets: 'bugs', night: 'bugs', forest: 'bugs', nature: 'bugs'
      };
      const channel = aliasMap[rawSound] || Object.keys(ambientVolumesRef.current || {}).find(k => rawSound.includes(k));
      if (!channel) {
        actionsRef.current.setIsAmbientOpen?.(true);
        return 'Opened ambient sound mixer.';
      }
      const enabled = params.enabled !== undefined ? Boolean(params.enabled) : true;
      const targetVol = enabled
        ? Math.max(0, Math.min(1, params.volume !== undefined ? Number(params.volume) : 0.4))
        : 0;
      actionsRef.current.handleAmbientVolumeChange?.(channel, targetVol);
      return enabled ? `${channel} ambience set.` : `${channel} ambience off.`;
    });

    reg.register(MUSICLY_ACTIONS.OPEN_AMBIENT_MIXER, async () => {
      actionsRef.current.setIsAmbientOpen?.(true);
      return 'Opening ambient mixer.';
    });

    reg.register(MUSICLY_ACTIONS.SET_BRIGHTNESS, async (params = {}) => {
      let next = Number(params.value);
      if (Number.isNaN(next)) {
        const dir = String(params.direction || '').toLowerCase();
        const curr = Number(localStorage.getItem('musicly_room_brightness') || 0.9);
        next = dir === 'down' || dir === 'dim' ? Math.max(0.25, curr - 0.25) : Math.min(1.15, curr + 0.25);
      } else if (next > 1.5) {
        next = Math.max(0.25, Math.min(1.15, next / 100));
      }
      actionsRef.current.setRoomBrightness?.(next);
      return `Room brightness set to ${Math.round(next * 100)}%.`;
    });

    reg.register(MUSICLY_ACTIONS.TOGGLE_LAMP, async () => {
      actionsRef.current.handleToggleLamp?.();
      return 'Toggled room lamp.';
    });

    // Extended Navigation & App Controls
    reg.register(MUSICLY_ACTIONS.OPEN_ABOUT_US, async () => {
      actionsRef.current.navigateTo?.('/about-us');
      return 'Opening About Musicly.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_AUDIO_SETTINGS, async () => {
      actionsRef.current.setIsAudioSettingsOpen?.(true);
      return 'Opening audio settings.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_SHORTCUTS, async () => {
      actionsRef.current.setIsShortcutsOpen?.(true);
      return 'Showing keyboard shortcuts.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_COMMAND_PALETTE, async () => {
      actionsRef.current.setIsCommandPaletteOpen?.(true);
      return 'Opening command palette.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_UPLOAD, async () => {
      const u = userRef.current;
      if (!u || u.isAnonymous) {
        actionsRef.current.setIsAuthOpen?.(true);
        return 'Sign in to upload a track.';
      }
      actionsRef.current.setIsUploadOpen?.(true);
      return 'Opening track uploader.';
    });

    reg.register(MUSICLY_ACTIONS.TOGGLE_AIR_CONTROLS, async (params = {}) => {
      const next = params.enabled !== undefined ? Boolean(params.enabled) : undefined;
      if (next !== undefined) {
        actionsRef.current.setIsAirControlsEnabled?.(next);
        return next ? 'Air controls enabled.' : 'Air controls disabled.';
      }
      actionsRef.current.setIsAirControlsEnabled?.(prev => !prev);
      return 'Toggled air controls.';
    });

    reg.register(MUSICLY_ACTIONS.OPEN_AIR_CONTROLS_SETTINGS, async () => {
      actionsRef.current.setIsAirControlsModalOpen?.(true);
      return 'Opening air controls settings.';
    });

    reg.register(MUSICLY_ACTIONS.CLOSE_MODALS, async () => {
      actionsRef.current.setIsDrawerOpen?.(false);
      actionsRef.current.setIsAmbientOpen?.(false);
      actionsRef.current.setIsSceneOpen?.(false);
      actionsRef.current.setIsAuthOpen?.(false);
      actionsRef.current.setIsCoffeeOpen?.(false);
      actionsRef.current.setIsFeedbackOpen?.(false);
      actionsRef.current.setIsSongRequestOpen?.(false);
      actionsRef.current.setIsCommandPaletteOpen?.(false);
      actionsRef.current.setIsShortcutsOpen?.(false);
      actionsRef.current.setIsAudioSettingsOpen?.(false);
      actionsRef.current.setIsUploadOpen?.(false);
      actionsRef.current.setIsAdminDashboardOpen?.(false);
      actionsRef.current.setIsAirControlsModalOpen?.(false);
      return 'Closed open panels.';
    });

    reg.register(MUSICLY_ACTIONS.GENERAL_ANSWER, async (params = {}) => {
      return params.answer || params.spokenText || 'Done.';
    });

    // Auto-resume wake-word listening if user previously enabled voice control
    if (voiceManager.isVoiceControlActive && voiceManager.state === 'IDLE') {
      voiceManager.start({ isAutoResume: true });
    }

  }, [voiceManager]);

  // Add custom track & persist permanently in IndexedDB
  const handleAddCustomTrack = async (newTrack, fileBlob) => {
    // Prevent adding if identical track or URL already exists
    const duplicate = findDuplicateTrack(newTrack, allTracks);
    if (duplicate) {
      console.warn("Duplicate track rejected (already present):", duplicate.title);
      return;
    }

    let cleanGenres = Array.isArray(newTrack.genres)
      ? newTrack.genres.filter(g => g && g.toLowerCase() !== 'custom')
      : [];
    if (cleanGenres.length === 0 && newTrack.genre && newTrack.genre.toLowerCase() !== 'custom') {
      cleanGenres = newTrack.genre.split(',').map(s => s.trim()).filter(g => g && g.toLowerCase() !== 'custom');
    }
    if (cleanGenres.length === 0 || (cleanGenres.length === 1 && cleanGenres[0] === 'Lo-Fi' && !/\blofi\b|\blo-fi\b/i.test(`${newTrack.title} ${newTrack.artist}`))) {
      cleanGenres = detectSongSections(newTrack.title, newTrack.artist, 'All');
    }
    const cleanGenre = cleanGenres.join(', ');

    const detectedLang = (newTrack.language && newTrack.language !== 'English')
      ? newTrack.language
      : detectSongLanguage(newTrack.title, newTrack.artist);

    const userTrack = {
      ...newTrack,
      language: detectedLang || 'English',
      genres: cleanGenres,
      genre: cleanGenre,
      userId: (user && !user.isAnonymous) ? user.uid : 'guest',
      userEmail: user?.email || null
    };

    // 1. Instantly update React state so the track appears in the UI with 0ms delay!
    setCustomTracks(prev => [userTrack, ...prev.filter(t => t.id !== userTrack.id)]);

    // 2. Persist to storage in background
    try {
      await saveTrackToDB(userTrack, fileBlob, user);
    } catch (err) {
      console.warn("Storage persistence notice:", err);
    }

    // If already playing a song, keep current song playing uninterrupted!
    // If not playing, switch to new song and start playing in its section.
    if (!isPlaying) {
      const targetSection = cleanGenres[0] || 'All';
      setSelectedGenre(targetSection);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setDuration(userTrack.duration || 180);
      setCurrentTrackId(userTrack.id);
      setIsPlaying(true);
    }
  };

  // Import an entire YouTube playlist URL into user's library & personal "Mine Playlist"
  const handleImportYouTubePlaylist = async ({ playlistTitle, tracks: importedTracks = [] }) => {
    if (!Array.isArray(importedTracks) || importedTracks.length === 0) return { added: 0, total: 0 };

    const ownerUid = (user && !user.isAnonymous) ? user.uid : 'guest';
    const trackIds = [];
    const newCustomTracks = [];
    const combinedPool = [...allTracks];

    for (let i = 0; i < importedTracks.length; i++) {
      const item = importedTracks[i];
      if (!item?.youtubeId) continue;

      const duplicate = findDuplicateTrack({
        title: item.title,
        artist: item.artist,
        audioUrl: `https://www.youtube.com/watch?v=${item.youtubeId}`,
        youtubeId: item.youtubeId,
      }, combinedPool);

      if (duplicate) {
        if (!trackIds.includes(duplicate.id)) trackIds.push(duplicate.id);
        continue;
      }

      const detectedLang = detectSongLanguage(item.title, item.artist) || 'English';
      const detectedSecs = detectSongSections(item.title, item.artist, 'All');
      const cleanGenres = detectedSecs && detectedSecs.length > 0 ? detectedSecs : ['Lo-Fi'];
      const userTrack = {
        id: `ytpl-${item.youtubeId}-${Date.now()}-${i}`,
        title: item.title || `YouTube Track (${item.youtubeId})`,
        artist: item.artist || 'YouTube Artist',
        language: detectedLang,
        genres: cleanGenres,
        genre: cleanGenres.join(', '),
        duration: item.duration || 180,
        cover: item.cover || `https://i.ytimg.com/vi/${item.youtubeId}/hqdefault.jpg`,
        audioUrl: `https://www.youtube.com/watch?v=${item.youtubeId}`,
        isCustom: true,
        isYouTube: true,
        youtubeId: item.youtubeId,
        startTime: 0,
        userId: ownerUid,
        userEmail: user?.email || null,
      };
      newCustomTracks.push(userTrack);
      combinedPool.push(userTrack);
      trackIds.push(userTrack.id);
    }

    if (newCustomTracks.length > 0) {
      setCustomTracks(prev => {
        const existingIds = new Set(prev.map(t => t.id));
        const uniqueNew = newCustomTracks.filter(t => !existingIds.has(t.id));
        return [...uniqueNew, ...prev];
      });
      // Save tracks to local/cloud storage asynchronously
      for (const tr of newCustomTracks) {
        try {
          await saveTrackToDB(tr, null, user);
        } catch {}
      }
    }

    const existingPlaylists = getLocalUserPlaylists(user);
    const newPlaylist = {
      id: `user_pl_${Date.now()}`,
      title: (playlistTitle || 'YouTube Playlist').trim(),
      trackIds,
      createdAt: Date.now(),
      isCustom: true,
      source: 'youtube_import',
      cover: importedTracks[0]?.cover || '',
    };
    const updatedPlaylists = [newPlaylist, ...existingPlaylists];
    await saveUserPlaylists(updatedPlaylists, user);

    // Notify drawer & scenes to refresh personal playlists immediately
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('musicly-playlists-updated', { detail: { playlist: newPlaylist } }));
    }

    return { added: newCustomTracks.length, total: trackIds.length, playlist: newPlaylist };
  };

  // 🔒 ADMIN ONLY: Publish song to Musicly Public Library
  const handlePublishPublicTrack = async (trackPayload, audioBlob) => {
    try {
      const newTrack = await publishPublicTrack(trackPayload, audioBlob, user);
      setPublicTracks(prev => [newTrack, ...prev.filter(t => t.id !== newTrack.id)]);
      const activeYt = audioEngine.currentTrack?.youtubeId || previewTrack?.youtubeId;
      if (newTrack.youtubeId && activeYt && newTrack.youtubeId === activeYt) {
        audioEngine.currentTrack = newTrack;
        prevTrackIdRef.current = newTrack.id;
        setCurrentTrackId(newTrack.id);
      }
      setPreviewTrack(prev => {
        if (!prev) return prev;
        if (prev.id === newTrack.id || (newTrack.youtubeId && prev.youtubeId === newTrack.youtubeId)) {
          return newTrack;
        }
        return prev;
      });
      return newTrack;
    } catch (err) {
      console.error("Publish public track error:", err);
      throw err;
    }
  };

  // 🔒 ADMIN ONLY: Update public track metadata
  const handleUpdatePublicTrack = async (trackId, updates) => {
    try {
      const updated = await updatePublicTrack(trackId, updates, user);
      setPublicTracks(prev => prev.map(t => t.id === trackId ? updated : t));
      if (updates && (updates.title || updates.artist)) {
        loadSongRequests()
          .then((reqList) => {
            if (!Array.isArray(reqList)) return;
            reqList
              .filter(
                (r) =>
                  r &&
                  (r.publicTrackId === trackId ||
                    (updated.youtubeId && r.youtubeId && r.youtubeId === updated.youtubeId))
              )
              .forEach((r) => {
                updateSongRequestStatus(r.id, r.status || 'approved', trackId, {
                  publishedTitle: updated.title || r.title,
                  publishedArtist: updated.artist || r.artist
                }).catch(() => {});
              });
          })
          .catch(() => {});
      }
      setPreviewTrack(prev => {
        if (!prev) return prev;
        if (prev.id === trackId || (updated.youtubeId && prev.youtubeId === updated.youtubeId)) {
          return updated;
        }
        return prev;
      });
      return updated;
    } catch (err) {
      console.error("Update public track error:", err);
      throw err;
    }
  };

  // 🔒 ADMIN ONLY: Delete song from Musicly Public Library
  const handleDeletePublicTrack = async (trackId) => {
    try {
      await deletePublicTrack(trackId, user);
      setPublicTracks(prev => prev.filter(t => t.id !== trackId));
      setDeletedTrackIds(prev => prev.includes(trackId) ? prev : [...prev, trackId]);
      if (currentTrackId === trackId) {
        const remaining = allTracks.filter(t => t.id !== trackId);
        if (remaining.length > 0) {
          setCurrentTrackId(remaining[0].id);
        }
      }
      return true;
    } catch (err) {
      console.error("Delete public track error:", err);
      throw err;
    }
  };

  // 🔒 ADMIN ONLY: Add official room theme / scene to public catalog
  const handleAddScene = async (sceneData) => {
    try {
      const newScene = await publishPublicScene(sceneData, user);
      setCustomScenes(prev => [newScene, ...prev.filter(s => s.id !== newScene.id)]);
      return newScene;
    } catch (err) {
      console.error("Publish room theme error:", err);
      throw err;
    }
  };

  // 🔒 ADMIN ONLY: Delete room theme / scene
  const handleDeleteScene = async (sceneId) => {
    try {
      await deletePublicScene(sceneId, user);
      setCustomScenes(prev => prev.filter(s => s.id !== sceneId));
      if (currentScene?.id === sceneId) {
        setCurrentScene(SCENES[0]);
        setBackdropImage(SCENES[0].image);
      }
      return true;
    } catch (err) {
      console.error("Delete room theme error:", err);
      throw err;
    }
  };

  // Change theme visual for any scene (Admin Only - Persists globally to cloud across devices and locally)
  const handleUpdateSceneImage = async (sceneId, newImage) => {
    if (!isAdmin) {
      console.warn("Unauthorized: Only verified admin can customize scene theme images.");
      return;
    }
    if (!sceneId || !newImage) return;
    try {
      // 1. Always save to persistent storage (IndexedDB + localStorage + Firestore cloud)
      await saveSceneOverride(sceneId, newImage, user);

      // 2. Guarantee immediate local state and cache update
      let overrides = {};
      try {
        overrides = JSON.parse(localStorage.getItem('musicly_scene_overrides_cache') || '{}');
      } catch (e) {}
      overrides[sceneId] = newImage;
      try {
        localStorage.setItem('musicly_scene_overrides_cache', JSON.stringify(overrides));
      } catch (e) {}

      setSceneOverrides(prev => ({
        ...prev,
        [sceneId]: newImage
      }));
      if (currentScene?.id === sceneId) {
        setCurrentScene(prev => ({ ...prev, image: newImage }));
        if (sceneId !== 'cozy_bedroom') {
          setBackdropImage(newImage);
        }
      }
    } catch (err) {
      console.error("Failed to update scene theme image:", err);
      setSceneOverrides(prev => ({
        ...prev,
        [sceneId]: newImage
      }));
    }
  };

  // Reset theme image for a scene back to original default (Admin Only)
  const handleResetSceneImage = async (sceneId) => {
    if (!isAdmin) {
      console.warn("Unauthorized: Only verified admin can reset scene theme images.");
      return;
    }
    try {
      await removeSceneOverride(sceneId, user);
      setSceneOverrides(prev => {
        const next = { ...prev };
        delete next[sceneId];
        return next;
      });
      if (currentScene?.id === sceneId) {
        const defaultScene = SCENES.find(s => s.id === sceneId);
        if (defaultScene) {
          setCurrentScene(prev => ({ ...prev, image: defaultScene.image }));
          setBackdropImage(defaultScene.image);
        }
      }
    } catch (err) {
      console.warn("Reset scene image notice:", err);
    }
  };

  // Delete any track (custom or default) from library permanently
  const handleDeleteTrack = async (trackId) => {
    // 1. Immediately remove from active React state
    setCustomTracks(prev => prev.filter(t => t.id !== trackId));
    setDeletedTrackIds(prev => prev.includes(trackId) ? prev : [...prev, trackId]);
    setFavorites(prev => {
      const next = prev.filter(id => id !== trackId);
      saveUserFavorites(next, user);
      return next;
    });

    if (currentTrack?.id === trackId) {
      const remaining = allTracks.filter(t => t.id !== trackId);
      if (remaining.length > 0) {
        setCurrentTrackId(remaining[0].id);
      }
      setCurrentTime(0);
      currentTimeRef.current = 0;
    }

    // 2. Persist deletion in IndexedDB, LocalStorage & Firestore
    try {
      await deleteTrackFromDB(trackId, user);
    } catch (err) {
      console.warn("Storage deletion notice:", err);
    }
  };

  // Update sections/genres for any track whenever the user desires
  const handleUpdateTrackGenres = async (trackId, newGenres) => {
    const cleanList = Array.isArray(newGenres) && newGenres.length > 0 ? newGenres : ['Lo-Fi'];
    const cleanGenre = cleanList.join(', ');

    // 1. Update genreOverrides state & persist
    setGenreOverrides(prev => ({
      ...prev,
      [trackId]: cleanList
    }));

    // 2. If it's an uploaded/downloaded track in IndexedDB, update permanent storage
    const isCustom = customTracks.some(t => t.id === trackId);
    if (isCustom) {
      await updateTrackGenresInDB(trackId, cleanList, user);
      setCustomTracks(prev => prev.map(t => {
        if (t.id === trackId) {
          return {
            ...t,
            genres: cleanList,
            genre: cleanGenre
          };
        }
        return t;
      }));
    }
  };

  // Restore all original default tracks if user deleted any
  const handleRestoreDefaultTracks = () => {
    setDeletedTrackIds([]);
  };

  // Download track to local PC as .mp3 & store in IndexedDB for offline playback
  const handleDownloadTrack = async (track) => {
    if (!track) return;
    const ytId = track.youtubeId || extractYouTubeId(track.audioUrl);
    try {
      let audioBlob = track.blob || null;

      // 1. Resolve direct playable URL from track or master original track resolver
      const resolved = resolveOriginalTrack(track);
      const candidateUrls = [track.audioUrl, resolved?.audioUrl].filter(Boolean);

      if (!audioBlob) {
        for (const url of candidateUrls) {
          if (url.startsWith('blob:') || url.startsWith('data:') || (isDirectPlayableAudio(url) && !url.includes('youtube.com'))) {
            try {
              const res = await fetch(url);
              if (res.ok) {
                const fetchedBlob = await res.blob();
                if (fetchedBlob && fetchedBlob.size > 1000) {
                  audioBlob = fetchedBlob;
                  break;
                }
              }
            } catch (fetchErr) {
              // CORS or network error, continue to next candidate
            }
          }
        }
      }

      // 2. If not fetched directly, generate fast offline MP3 audio for this track
      if (!audioBlob) {
        audioBlob = await downloadYouTubeAudio(
          ytId,
          track.title,
          track.genre || (Array.isArray(track.genres) ? track.genres[0] : 'Lo-Fi'),
          20
        );
      }

      // 3. Encode to genuine MP3 (.mp3) and trigger direct local PC file download
      const mp3Blob = await convertBlobToMp3(audioBlob) || audioBlob;
      const safeTitle = (track.title || 'Track').replace(/[\\/:*?"<>|]/g, '_');
      const safeArtist = (track.artist || 'Musicly').replace(/[\\/:*?"<>|]/g, '_');
      const filename = `${safeTitle} - ${safeArtist}.mp3`;
      triggerFileDownload(mp3Blob, filename);

      // 4. Save into IndexedDB for offline library access when signed in
      if (user && !user.isAnonymous) {
        const blobUrl = URL.createObjectURL(mp3Blob);
        const updatedTrack = {
          ...track,
          audioUrl: blobUrl,
          blob: mp3Blob,
          hasOfflineAudio: true,
          isOfflineDownloaded: true,
          isCustom: true
        };

        await saveTrackToDB(updatedTrack, mp3Blob, user);

        setCustomTracks(prev => {
          const exists = prev.some(t => t.id === track.id);
          if (exists) {
            return prev.map(t => t.id === track.id ? updatedTrack : t);
          } else {
            return [updatedTrack, ...prev];
          }
        });
      }

      playTingSound();
    } catch (err) {
      console.warn("Download track notice:", err);
    }
  };

  // Play a song directly from an interactive poster card & save permanently to user library
  const handlePlayPosterTrack = async (trackData) => {
    setActivePlayingPlaylistId(null);
    try {
      localStorage.removeItem('musicly_active_playlist_id');
    } catch {}
    const trackGenre = trackData.genre || 'Retro';
    const trackLanguage = trackData.language || 'English';
    const trackTitle = trackData.title || trackData.name || 'Song';
    const trackId = trackData.id || ('poster-' + (trackData.youtubeId || trackTitle.toLowerCase().replace(/\s+/g, '-')));
    const posterTrack = {
      id: trackId,
      title: trackTitle,
      name: trackTitle,
      artist: trackData.artist || 'Featured Artist',
      genre: trackGenre,
      genres: [trackGenre],
      language: trackLanguage,
      duration: trackData.duration || 240,
      cover: trackData.cover || (trackData.youtubeId 
        ? `https://img.youtube.com/vi/${trackData.youtubeId}/hqdefault.jpg` 
        : '/assets/images/cozy_bedroom.jpg'),
      isYouTube: !!trackData.youtubeId,
      youtubeId: trackData.youtubeId || null,
      audioUrl: trackData.audioUrl || (trackData.youtubeId ? `https://www.youtube.com/watch?v=${trackData.youtubeId}` : ''),
      isCustom: true,
      userId: (user && !user.isAnonymous) ? user.uid : 'guest',
      userEmail: user?.email || null
    };

    // Add to track list and play immediately on user gesture
    setPreviewTrack(posterTrack);
    setCustomTracks(prev => {
      if (prev.some(t => t.id === posterTrack.id)) return prev;
      return [posterTrack, ...prev];
    });
    setCurrentTime(0);
    currentTimeRef.current = 0;
    setDuration(posterTrack.duration);
    setCurrentTrackId(posterTrack.id);
    setIsPlaying(true);
    try {
      audioEngine.playTrack(posterTrack, 0);
    } catch (err) {
      console.warn('Poster track playback note:', err);
    }

    // Persist in background without blocking immediate playback
    saveTrackToDB(posterTrack, null, user).catch(() => {});
  };

  const isRetroScene = backdropImage?.includes('retro_scene');

  const isAnyModalOpen = Boolean(
    isDrawerOpen ||
    isAmbientOpen ||
    isSceneOpen ||
    isAuthOpen ||
    isCoffeeOpen ||
    isFeedbackOpen ||
    isSongRequestOpen ||
    isCommandPaletteOpen ||
    isShortcutsOpen ||
    isAudioSettingsOpen ||
    isAirControlsModalOpen ||
    isAdminDashboardOpen ||
    isUploadOpen
  );

  return (
    <SkeletonTheme
      baseColor="rgba(255, 255, 255, 0.07)"
      highlightColor="rgba(255, 255, 255, 0.18)"
      borderRadius={10}
      duration={1.4}
    >
    <main className={`app-viewport ${isRetroScene ? 'scene-is-retro' : ''} ${isAnyModalOpen ? 'app-modal-open' : ''} ${isDrawerOpen ? 'drawer-modal-open' : ''} ${isLightBackdrop ? 'bg-is-light' : ''}`}>
      {/* Background Wallpaper Image or Live Video Wallpaper with Smooth Crossfade & Filter */}
      {isLiveVisual(backdropImage) ? (
        <video
          key={backdropImage}
          src={backdropImage}
          autoPlay
          loop
          muted
          playsInline
          className={`scene-backdrop-layer scene-backdrop-video ${isTransitioning ? 'transitioning' : ''}`}
          style={{ 
            filter: `brightness(${roomBrightness}) saturate(${roomBrightness < 0.6 ? 0.88 : 1.0})`,
            objectFit: 'cover'
          }}
        />
      ) : (
        <div 
          className={`scene-backdrop-layer ${isTransitioning ? 'transitioning' : ''} ${backdropImage?.includes('cozy_bedroom') ? 'cozy-backdrop' : ''} ${backdropImage?.includes('peace_scene') ? 'peace-backdrop' : ''} ${backdropImage?.includes('retro_scene') ? 'retro-backdrop' : ''} ${backdropImage?.includes('lofi_scene') ? 'lofi-backdrop' : ''} ${backdropImage?.includes('chill_sleep_scene') ? 'chill-backdrop' : ''} ${backdropImage?.includes('ghazals_bg') ? 'ghazal-backdrop' : ''} ${backdropImage?.includes('country_scene') ? 'country-backdrop' : ''}`}
          style={{ 
            backgroundImage: `url(${backdropImage})`,
            filter: `brightness(${roomBrightness}) saturate(${roomBrightness < 0.6 ? 0.88 : 1.0})`
          }}
        />
      )}

      {/* Dim & Lighting Overlay with dynamic room brightness attenuation */}
      <div 
        className="scene-dim-overlay"
        style={{ opacity: Math.max(0.1, overlayOpacity + (1 - roomBrightness) * 0.35) }}
      />

      {/* Ambient Vignette Overlay */}
      <div className="ambient-glow-layer" />

      {/* 🌠 Interactive Shooting Star Sky (desktop only to keep mobile locked at 60fps) */}
      {!showCinematicIntro && typeof window !== 'undefined' && window.innerWidth > 820 && (
        <ShootingStarSky activeBackdrop={backdropImage} />
      )}

      {/* ❄️ Click-activated snowfall effect exclusively for desktop */}
      {!showCinematicIntro && typeof window !== 'undefined' && window.innerWidth > 768 && (
        <IndieSnowfallOverlay
          activeBackdrop={backdropImage}
          isAnyModalOpen={isAnyModalOpen}
          isDrawerOpen={isDrawerOpen}
          isActive={!['vibe_carousel', 'afterglow', 'minimal_studio', 'vinyl', 'mosswood'].includes(currentScene?.id)}
        />
      )}

      {/* 🌫️ Tap-activated temporary smoky fog exclusively for desktop */}
      {!showCinematicIntro && typeof window !== 'undefined' && window.innerWidth > 768 && (
        <CastleFogOverlay
          activeBackdrop={backdropImage}
          isAnyModalOpen={isAnyModalOpen}
          isDrawerOpen={isDrawerOpen}
          isActive={!['vibe_carousel', 'afterglow', 'minimal_studio', 'vinyl', 'mosswood'].includes(currentScene?.id)}
        />
      )}

      {/* Defer room hotspots & widgets to desktop only — keeps mobile lean, cool & locked 60fps */}
      {!showCinematicIntro && typeof window !== 'undefined' && window.innerWidth > 768 && (
        <>
          {/* Interactive Room Posters & Wallpaper Hotspots */}
          <InteractiveBackdropHotspots 
            activeBackdrop={backdropImage} 
            currentScene={currentScene}
            selectedGenre={selectedGenre}
            onPlayTrack={handlePlayPosterTrack}
            roomBrightness={roomBrightness}
            onSetRoomBrightness={setRoomBrightness}
            onToggleLamp={handleToggleLamp}
            currentTrack={currentTrack}
            currentTime={currentTime}
            duration={duration}
          />

          {/* 📺 Retro TV Monitor Display (Song artwork & retro CRT screen) */}
          <RetroTVMonitor
            activeBackdrop={backdropImage}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onTogglePlay={togglePlay}
          />

          {/* 🎵 Lo-Fi Turntable Experience & "Slow Down" Hotspot */}
          <LofiTurntableHotspot
            activeBackdrop={backdropImage}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onPlayTrack={handlePlayPosterTrack}
            onTogglePlay={togglePlay}
            onSelectTrack={(track) => {
              setActivePlayingPlaylistId(null);
              try { localStorage.removeItem('musicly_active_playlist_id'); } catch {}
              setCurrentTime(0);
              currentTimeRef.current = 0;
              setCurrentTrackId(track.id);
              setIsPlaying(true);
            }}
          />

          {/* 🚪 Castle Gate "Knock, knock, knock on heaven's door" Hotspot */}
          <HeavensDoorHotspot
            activeBackdrop={backdropImage}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onPlayTrack={handlePlayPosterTrack}
            onTogglePlay={togglePlay}
            onSelectTrack={(track) => {
              setActivePlayingPlaylistId(null);
              try { localStorage.removeItem('musicly_active_playlist_id'); } catch {}
              setCurrentTime(0);
              currentTimeRef.current = 0;
              setCurrentTrackId(track.id);
              setIsPlaying(true);
            }}
          />
        </>
      )}

      {/* 🪐 AFTER HOURS (vibe_carousel) — Mobile 3D Record Crate & Interactive Turntable */}
      {currentScene?.id === 'vibe_carousel' && (
        <MobileAfterHoursView
          tracks={allTracks}
          publicPlaylists={publicPlaylists}
          user={user}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          onSelectTrack={(track, shouldPlay = true) => {
            if (!track) return;
            setCurrentTime(0);
            currentTimeRef.current = 0;
            setCurrentTrackId(track.id);
            setIsPlaying(shouldPlay);
            if (shouldPlay) {
              audioEngine.playTrack(track, 0);
            }
          }}
          onTogglePlay={togglePlay}
          onNextTrack={handleNextTrack}
          onPrevTrack={handlePrevTrack}
          repeatMode={repeatMode}
          onToggleRepeat={handleToggleRepeat}
          isFavorite={favorites.includes(currentTrack?.id)}
          onToggleFavorite={() => handleToggleFavorite(currentTrack?.id)}
          onOpenSceneModal={() => setIsSceneOpen(true)}
        />
      )}

      {/* 🪐 Choose Your Vibe 3D Glass Cylindrical Scene */}
      {currentScene?.id === 'vibe_carousel' && (typeof window === 'undefined' || window.innerWidth > 768) && (
        <Suspense fallback={<SceneSkeletonFallback bg="#090b10" />}>
          <ChooseYourVibeScene
        currentScene={currentScene}
        onClose={handleReturnToHomeScene}
        onSelectGenre={handleSelectGenre}
        selectedLanguage={selectedLanguage}
        selectedLanguages={selectedLanguages}
        onSelectLanguage={handleSelectLanguage}
        onPlayTrackForGenre={(genre) => {
          setActivePlayingPlaylistId(null);
          try { localStorage.removeItem('musicly_active_playlist_id'); } catch {}
          const match = allTracks.find(t => {
            const matchesGenre = Array.isArray(t.genres)
              ? t.genres.some(g => g.toLowerCase() === genre.toLowerCase())
              : (t.genre || '').toLowerCase().includes(genre.toLowerCase());
            if (!matchesGenre) return false;
            return isTrackInLanguages(t.language, selectedLanguages);
          }) || (selectedLanguages && selectedLanguages.length > 0 ? null : allTracks.find(t => {
            if (Array.isArray(t.genres)) {
              return t.genres.some(g => g.toLowerCase() === genre.toLowerCase());
            }
            return (t.genre || '').toLowerCase().includes(genre.toLowerCase());
          }));
          if (match) {
            setCurrentTime(0);
            currentTimeRef.current = 0;
            setCurrentTrackId(match.id);
            setIsPlaying(true);
          }
        }}
        onSelectTrack={(track) => {
          setActivePlayingPlaylistId(null);
          try { localStorage.removeItem('musicly_active_playlist_id'); } catch {}
          if (currentTrackId === track.id) {
            togglePlay();
          } else {
            setCurrentTime(0);
            currentTimeRef.current = 0;
            setCurrentTrackId(track.id);
            setIsPlaying(true);
          }
        }}
        onTogglePlay={togglePlay}
        tracks={allTracks}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        roomBrightness={roomBrightness}
        onOpenSceneModal={() => setIsSceneOpen(true)}
        onOpenAmbient={() => {
          if (!user || user.isAnonymous) {
            setIsAuthOpen(true);
          } else {
            setIsAmbientOpen(true);
          }
        }}
        activeAmbientCount={activeAmbientCount}
        onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
        onOpenAuthModal={() => setIsAuthOpen(true)}
        user={user}
        isAdmin={isAdmin}
        onOpenAdminDashboard={() => setIsAdminDashboardOpen(true)}
        onOpenSongRequest={() => {
          if (!user || user.isAnonymous) {
            setIsAuthOpen(true);
            return;
          }
          setIsSongRequestOpen(true);
        }}
        onLogout={handleLogout}
        favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
        customTracks={customTracks}
        currentTime={currentTime}
        duration={duration}
        onSeek={handleSeek}
        audioElement={audioRef.current}
        voiceManager={voiceManager}
        onOpenPlaylistDrawer={() => {
          setIsDrawerSearchMode(false);
          setIsDrawerOpen(true);
        }}
      />
        </Suspense>
      )}

      {/* 🌌 AFTERGLOW Immersive Editorial Cinematic Scene (9-Panel Continuous Scroll Film) */}
      <Suspense fallback={null}>
      {currentScene?.id === 'afterglow' && (
        <Suspense fallback={<SceneSkeletonFallback bg="#090b10" />}>
        {afterglowMode === 'classic' ? (
          <AfterglowScene
            currentScene={currentScene}
            onClose={handleReturnToHomeScene}
            currentTrack={currentTrack}
            allTracks={allTracks}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            onSeek={handleSeek}
            onTogglePlay={togglePlay}
            onNextTrack={handleNextTrack}
            onPrevTrack={handlePrevTrack}
            onOpenSceneModal={() => setIsSceneOpen(true)}
            onOpenAmbient={() => setIsAmbientOpen(true)}
            activeAmbientCount={activeAmbientCount}
            audioElement={audioRef.current}
            isShuffle={isShuffle}
            onToggleShuffle={() => setIsShuffle(!isShuffle)}
            repeatMode={repeatMode}
            onToggleRepeat={handleToggleRepeat}
            favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
            onToggleFavorite={handleToggleFavorite}
            onSelectTrack={(track, shouldPlay) => {
              if (!track) return;
              setActivePlayingPlaylistId(null);
              try {
                localStorage.removeItem('musicly_active_playlist_id');
              } catch {}
              setCurrentTrackId(track.id);
              setCurrentTime(0);
              currentTimeRef.current = 0;
              if (shouldPlay !== undefined) {
                setIsPlaying(shouldPlay);
              }
            }}
            onOpenPlaylistDrawer={() => {
              setIsDrawerSearchMode(false);
              setIsDrawerOpen(true);
            }}
            onOpenSearch={() => {
              setIsDrawerSearchMode(true);
              setIsDrawerOpen(true);
            }}
            onOpenAuthModal={() => setIsAuthOpen(true)}
            user={user}
          />
        ) : (
          <AfterglowCinematicFilm
            allTracks={allTracks}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            onSeek={handleSeek}
            onTogglePlay={togglePlay}
            onNextTrack={handleNextTrack}
            onPrevTrack={handlePrevTrack}
            onSelectTrack={(track, shouldPlay) => {
              if (!track) return;
              setActivePlayingPlaylistId(null);
              try {
                localStorage.removeItem('musicly_active_playlist_id');
              } catch {}
              setCurrentTrackId(track.id);
              setCurrentTime(0);
              currentTimeRef.current = 0;
              if (shouldPlay !== undefined) {
                setIsPlaying(shouldPlay);
              }
            }}
            onOpenSceneModal={() => setIsSceneOpen(true)}
            onOpenPlaylistDrawer={() => {
              setIsDrawerSearchMode(false);
              setIsDrawerOpen(true);
            }}
            onOpenSearch={() => {
              setIsDrawerSearchMode(true);
              setIsDrawerOpen(true);
            }}
            onOpenAmbient={() => setIsAmbientOpen(true)}
            activeAmbientCount={activeAmbientCount}
            onOpenAuthModal={() => setIsAuthOpen(true)}
            user={user}
            favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
            onToggleFavorite={handleToggleFavorite}
            onOpenClassic={() => setAfterglowMode('classic')}
            onClose={handleReturnToHomeScene}
            audioElement={audioRef.current}
            selectedLanguage={selectedLanguages}
          />
        )}
        </Suspense>
      )}

      {/* 🏛️ MINIMAL — Mobile Swiss Industrial Dial Player */}
      {currentScene?.id === 'minimal_studio' && (
        <MobileMinimalStudioView
          tracks={allTracks}
          publicPlaylists={publicPlaylists}
          user={user}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          onVolumeChange={setVolume}
          onSeek={handleSeek}
          onSelectTrack={(track, shouldPlay = true) => {
            if (!track) return;
            setCurrentTime(0);
            currentTimeRef.current = 0;
            setCurrentTrackId(track.id);
            setIsPlaying(shouldPlay);
            if (shouldPlay) {
              audioEngine.playTrack(track, 0);
            }
          }}
          onTogglePlay={togglePlay}
          onNextTrack={handleNextTrack}
          onPrevTrack={handlePrevTrack}
          repeatMode={repeatMode}
          onToggleRepeat={handleToggleRepeat}
          isFavorite={favorites.includes(currentTrack?.id)}
          onToggleFavorite={() => handleToggleFavorite(currentTrack?.id)}
          onOpenSceneModal={() => setIsSceneOpen(true)}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          onOpenAmbient={() => setIsAmbientOpen(true)}
          onOpenUploadModal={() => {
            if (!user) setIsAuthOpen(true);
            else setIsUploadOpen(true);
          }}
          onOpenFeedbackModal={() => setIsFeedbackOpen(true)}
          onOpenAuthModal={() => setIsAuthOpen(true)}
        />
      )}

      {/* 🏛️ MINIMAL Modern Architectural Studio Scene */}
      {currentScene?.id === 'minimal_studio' && (typeof window === 'undefined' || window.innerWidth > 768) && (
        <Suspense fallback={<SceneSkeletonFallback bg="#090b10" />}>
        <MinimalStudioScene
          currentScene={currentScene}
          allTracks={allTracks}
          activePlaylist={activePlaylist}
          upcomingNextTrack={upcomingNextTrack}
          upcomingPrevTrack={upcomingPrevTrack}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          onVolumeChange={setVolume}
          onSeek={handleSeek}
          onTogglePlay={togglePlay}
          onNextTrack={handleNextTrack}
          onPrevTrack={handlePrevTrack}
          onOpenAboutUs={() => navigateTo('/about-us')}
          backdropImage={backdropImage}
          activePlayingPlaylistId={activePlayingPlaylistId}
          onSetActivePlayingPlaylistId={setActivePlayingPlaylistId}
          publicPlaylists={publicPlaylists}
          onSelectTrack={(track, shouldPlay, isFromPlaylist = false, playlistId = null) => {
            if (!track) return;
            if (isFromPlaylist && playlistId) {
              setActivePlayingPlaylistId(playlistId);
              try {
                localStorage.setItem('musicly_active_playlist_id', playlistId);
              } catch {}
            } else {
              setActivePlayingPlaylistId(null);
              try {
                localStorage.removeItem('musicly_active_playlist_id');
              } catch {}
            }
            setCurrentTrackId(track.id);
            setCurrentTime(0);
            currentTimeRef.current = 0;
            if (shouldPlay !== undefined) {
              setIsPlaying(shouldPlay);
            }
            if (shouldPlay !== false) {
              audioEngine.playTrack(track, 0);
            }
          }}
          onOpenSceneModal={() => setIsSceneOpen(true)}
          onOpenPlaylistDrawer={() => {
            setIsDrawerSearchMode(false);
            setIsDrawerOpen(true);
          }}
          onOpenSearch={() => {
            setIsDrawerSearchMode(true);
            setIsDrawerOpen(true);
          }}
          onOpenAmbient={() => setIsAmbientOpen(true)}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          activeAmbientCount={activeAmbientCount}
          onOpenAuthModal={() => setIsAuthOpen(true)}
          user={user}
          isAdmin={isAdmin}
          isAirControlsActive={isAirControlsEnabled}
          onOpenAirControls={handleAirIconClick}
          voiceManager={voiceManager}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onClose={handleReturnToHomeScene}
          selectedGenre={selectedGenre}
          onSelectGenre={handleSelectGenre}
          selectedLanguage={selectedLanguage}
          selectedLanguages={selectedLanguages}
          onSelectLanguage={handleSelectLanguage}
          audioElement={audioRef.current}
          customQueue={customQueue}
          onSetCustomQueue={setCustomQueue}
        />
        </Suspense>
      )}

      {/* 💽 VINYL Retro Hi-Fi Editorial Scene */}
      {currentScene?.id === 'vinyl' && (
        <MobileVinylView
          currentTrack={currentTrack}
          upcomingNextTrack={upcomingNextTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          onVolumeChange={setVolume}
          onSeek={handleSeek}
          onTogglePlay={togglePlay}
          onNextTrack={handleNextTrack}
          onPrevTrack={handlePrevTrack}
          repeatMode={repeatMode}
          onToggleRepeat={handleToggleRepeat}
          playbackRate={playbackRate}
          onChangePlaybackRate={setPlaybackRate}
          isFavorite={favorites.includes(currentTrack?.id)}
          onToggleFavorite={() => handleToggleFavorite(currentTrack?.id)}
          onOpenSceneModal={() => setIsSceneOpen(true)}
          onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          onOpenAmbient={() => setIsAmbientOpen(true)}
          onOpenUploadModal={() => {
            if (!user) setIsAuthOpen(true);
            else setIsUploadOpen(true);
          }}
          onOpenFeedbackModal={() => setIsFeedbackOpen(true)}
          onOpenAuthModal={() => setIsAuthOpen(true)}
          tracks={allTracks}
          publicPlaylists={publicPlaylists}
          user={user}
          onSelectTrack={(track) => {
            if (!track) return;
            setCurrentTime(0);
            currentTimeRef.current = 0;
            setCurrentTrackId(track.id);
            setIsPlaying(true);
            audioEngine.playTrack(track, 0);
          }}
        />
      )}
      {currentScene?.id === 'vinyl' && (typeof window === 'undefined' || window.innerWidth > 768) && (
        <Suspense fallback={<SceneSkeletonFallback bg="#090b10" />}>
        <VinylScene
          currentScene={currentScene}
          allTracks={allTracks}
          activePlaylist={activePlaylist}
          upcomingNextTrack={upcomingNextTrack}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          onVolumeChange={setVolume}
          onSeek={handleSeek}
          onTogglePlay={togglePlay}
          onNextTrack={handleNextTrack}
          onPrevTrack={handlePrevTrack}
          isShuffle={isShuffle}
          onToggleShuffle={() => setIsShuffle(!isShuffle)}
          repeatMode={repeatMode}
          onToggleRepeat={handleToggleRepeat}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          customQueue={customQueue}
          onSetCustomQueue={setCustomQueue}
          activePlayingPlaylistId={activePlayingPlaylistId}
          onSetActivePlayingPlaylistId={setActivePlayingPlaylistId}
          onSelectTrack={(track, shouldPlay, isFromPlaylist = false, playlistId = null) => {
            if (!track) return;
            setCurrentTrackId(track.id);
            setCurrentTime(0);
            currentTimeRef.current = 0;
            if (shouldPlay !== undefined) {
              setIsPlaying(shouldPlay);
            }
            if (shouldPlay !== false) {
              audioEngine.playTrack(track, 0);
            }
            setCustomQueue(prev => prev.filter(t => t.id !== track.id));
            if (isFromPlaylist && playlistId) {
              setActivePlayingPlaylistId(playlistId);
              try {
                localStorage.setItem('musicly_active_playlist_id', playlistId);
              } catch {}
            } else {
              setActivePlayingPlaylistId(null);
              try {
                localStorage.removeItem('musicly_active_playlist_id');
              } catch {}
            }
          }}
          onOpenSceneModal={() => setIsSceneOpen(true)}
          onOpenPlaylistDrawer={() => {
            setIsDrawerSearchMode(false);
            setIsDrawerOpen(true);
          }}
          onOpenSearch={(query) => {
            setIsDrawerSearchMode(true);
            setIsDrawerOpen(true);
          }}
          onOpenAmbient={() => setIsAmbientOpen(true)}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          activeAmbientCount={activeAmbientCount}
          onOpenAuthModal={() => setIsAuthOpen(true)}
          onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
          onOpenShortcutsModal={() => setIsShortcutsOpen(true)}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          user={user}
          isAdmin={isAdmin}
          isAdminDashboardOpen={isAdminDashboardOpen}
          onLogout={handleLogout}
          onClose={handleReturnToHomeScene}
          selectedGenre={selectedGenre}
          onSelectGenre={handleSelectGenre}
          audioElement={audioRef.current}
          selectedLanguage={selectedLanguage}
          selectedLanguages={selectedLanguages}
          onSelectLanguage={handleSelectLanguage}
          publicPlaylists={publicPlaylists}
          onPublishPublicPlaylist={(pl) => publishPublicPlaylist(pl, user)}
          onUpdatePublicPlaylist={(id, upd) => updatePublicPlaylist(id, upd, user)}
          onDeletePublicPlaylist={(id) => deletePublicPlaylist(id, user)}
          onOpenAboutUs={() => navigateTo('/about-us')}
          isAnyModalOpen={isAnyModalOpen}
        />
        </Suspense>
      )}

      {/* 🐸 MOSSWOOD Supporter-Exclusive Forest Canopy Scene */}
      {currentScene?.id === 'mosswood' && (isAdmin || hasDonatedCoffee) && (
        <Suspense fallback={<SceneSkeletonFallback bg="#05130a" />}>
          <MosswoodScene
            currentScene={currentScene}
            currentTrack={currentTrack}
            activePlaylistName={activePlayingPlaylist?.title || activePlayingPlaylist?.name || ''}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            onSeek={handleSeek}
            onTogglePlay={togglePlay}
            onNextTrack={handleNextTrack}
            onPrevTrack={handlePrevTrack}
            onOpenPlaylistDrawer={() => {
              setIsDrawerSearchMode(false);
              setIsDrawerOpen(true);
            }}
            onOpenSceneModal={() => setIsSceneOpen(true)}
            onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
            onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
            isCoffeeOpen={isCoffeeOpen}
            isAdmin={isAdmin}
            onClose={handleReturnToHomeScene}
            isFavorite={favorites.includes(currentTrack?.id)}
            onToggleFavorite={handleToggleFavorite}
          />
        </Suspense>
      )}

      {/* Application UI Shell */}
      <MobileMinimalLoader />
      <div className={`app-content-shell ${currentScene?.id === 'vibe_carousel' ? 'vibe-scene-active-shell' : ''} ${currentScene?.id === 'afterglow' ? 'afterglow-scene-active-shell' : ''} ${currentScene?.id === 'minimal_studio' ? 'minimal-scene-active-shell' : ''} ${currentScene?.id === 'vinyl' ? 'vinyl-scene-active-shell' : ''}`}>
        {(typeof window === 'undefined' || window.innerWidth > 768) && (
        <div className="desktop-only-chrome">
        {/* Top Navigation Bar */}
        <TopBar
          isPlaying={isPlaying}
          selectedGenre={selectedGenre}
          onSelectGenre={handleSelectGenre}
          selectedLanguage={selectedLanguage}
          selectedLanguages={selectedLanguages}
          onSelectLanguage={handleSelectLanguage}
          onOpenAmbient={() => setIsAmbientOpen(true)}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          activeAmbientCount={activeAmbientCount}
          onOpenSceneModal={() => setIsSceneOpen(true)}
          onOpenAuthModal={() => setIsAuthOpen(true)}
          isAirControlsActive={isAirControlsEnabled}
          onOpenAirControls={handleAirIconClick}
          onOpenUploadModal={() => {
            if (!user || user.isAnonymous) {
              setIsAuthOpen(true);
            } else {
              setIsUploadOpen(true);
            }
          }}
          onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
          onOpenShortcutsModal={() => setIsShortcutsOpen(true)}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          onOpenCinematicIntro={() => setShowCinematicIntro(true)}
          user={user}
          isAdmin={isAdmin}
          hasNewAdminAlerts={isAdmin && latestAdminAlertAt > adminAlertsSeenAt}
          onOpenAdminDashboard={() => {
            const now = Date.now();
            setAdminAlertsSeenAt(now);
            try { localStorage.setItem('musicly_admin_alerts_seen_at', String(now)); } catch {}
            setIsAdminDashboardOpen(true);
          }}
          onLogout={handleLogout}
          roomBrightness={roomBrightness}
          onSetRoomBrightness={setRoomBrightness}
          onToggleLamp={handleToggleLamp}
          voiceManager={voiceManager}
        />

        {/* Bottom Floating Music Player Bar */}
        <Player
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          onTogglePlay={togglePlay}
          onPrevTrack={handlePrevTrack}
          onNextTrack={handleNextTrack}
          isShuffle={isShuffle}
          onToggleShuffle={() => setIsShuffle(!isShuffle)}
          repeatMode={repeatMode}
          onToggleRepeat={handleToggleRepeat}
          isFavorite={favorites.includes(currentTrack?.id)}
          onToggleFavorite={() => handleToggleFavorite(currentTrack?.id)}
          onTogglePlaylistDrawer={() => {
            setIsDrawerSearchMode(false);
            setIsDrawerOpen(!isDrawerOpen);
          }}
          isDrawerOpen={isDrawerOpen}
          currentTime={currentTime}
          duration={duration}
          onSeek={handleSeek}
          volume={volume}
          onVolumeChange={setVolume}
          playbackRate={playbackRate}
          onChangePlaybackRate={setPlaybackRate}
          onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
          isCoffeeOpen={isCoffeeOpen}
          isAdmin={isAdmin}
          onOpenFeedbackModal={() => setIsFeedbackOpen(true)}
          audioElement={audioRef.current}
          onDownloadTrack={handleDownloadTrack}
          user={user}
          onOpenAuthModal={() => setIsAuthOpen(true)}
          activePlayingPlaylist={activePlayingPlaylist}
        />
        </div>
        )}

        {/* Mobile-Only Minimal UI (<= 768px) — Desktop untouched */}
        <MobileMinimalUI
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          onTogglePlay={togglePlay}
          onPrevTrack={handlePrevTrack}
          onNextTrack={handleNextTrack}
          isShuffle={isShuffle}
          onToggleShuffle={() => setIsShuffle(!isShuffle)}
          repeatMode={repeatMode}
          onToggleRepeat={handleToggleRepeat}
          isFavorite={favorites.includes(currentTrack?.id)}
          onToggleFavorite={() => handleToggleFavorite(currentTrack?.id)}
          currentTime={currentTime}
          duration={duration}
          onSeek={handleSeek}
          selectedGenre={selectedGenre}
          onSelectGenre={handleSelectGenre}
          selectedLanguage={selectedLanguage}
          selectedLanguages={selectedLanguages}
          onSelectLanguage={handleSelectLanguage}
          user={user}
          isDrawerOpen={isDrawerOpen}
          onOpenHome={() => {
            setIsDrawerOpen(false);
            setIsSceneOpen(false);
            setIsAmbientOpen(false);
            setIsAudioSettingsOpen(false);
          }}
          onOpenSearch={() => {
            setIsDrawerSearchMode(true);
            setIsDrawerOpen(true);
          }}
          onOpenLibrary={() => {
            setIsDrawerSearchMode(false);
            setIsDrawerOpen(true);
          }}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          onOpenSceneModal={() => setIsSceneOpen(true)}
          onOpenAmbient={() => setIsAmbientOpen(true)}
          onOpenAuthModal={() => setIsAuthOpen(true)}
          onOpenUploadModal={() => {
            if (!user || user.isAnonymous) {
              setIsAuthOpen(true);
            } else {
              setIsUploadOpen(true);
            }
          }}
          onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
          onOpenFeedbackModal={() => setIsFeedbackOpen(true)}
        />
      </div>

      {/* 📜 Music Library & Search Floating Modal Overlay (Desktop only — mobile uses MobileLibraryView) */}
      {isDrawerOpen && !isAdminDashboardOpen && (typeof window === 'undefined' || window.innerWidth > 768) && (
        <div 
          className="playlist-drawer-backdrop modal-overlay"
          onClick={() => setIsDrawerOpen(false)}
        >
          <PlaylistDrawer
            isOpen={isDrawerOpen && !isAdminDashboardOpen}
            onClose={() => setIsDrawerOpen(false)}
            tracks={allTracks}
            user={user}
            isAdmin={isAdmin}
            publicPlaylists={publicPlaylists}
            onPublishPublicPlaylist={(pl) => publishPublicPlaylist(pl, user)}
            onUpdatePublicPlaylist={(id, upd) => updatePublicPlaylist(id, upd, user)}
            onDeletePublicPlaylist={(id) => deletePublicPlaylist(id, user)}
            activePlayingPlaylistId={activePlayingPlaylistId}
            activePlayingPlaylist={activePlayingPlaylist}
            onSetActivePlayingPlaylistId={setActivePlayingPlaylistId}
            onSetCustomQueue={setCustomQueue}
            onReorderFavorites={(newOrder) => {
              setFavorites(newOrder);
              saveUserFavorites(newOrder, user);
            }}
            onOpenAdminDashboard={() => {
              setIsDrawerOpen(false);
              setIsAdminDashboardOpen(true);
            }}
            selectedLanguage={selectedLanguage}
            selectedLanguages={selectedLanguages}
            onSelectLanguage={handleSelectLanguage}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onSelectTrack={(track, shouldPlay = true, isFromPlaylist = false, playlistId = null) => {
              if (track.genre !== 'Chill/Sleep') {
                const sleepPreset = getScaledPresetVolumes('sleep', volume);
                const isSleepProfileActive = 
                  Math.abs((ambientVolumes.bugs || 0) - (sleepPreset.bugs || 0.10)) < 0.05 ||
                  (Math.abs((ambientVolumes.bugs || 0) - 0.45) < 0.05);
                if (isSleepProfileActive) {
                  handleResetAmbient();
                }
              }
              if (isFromPlaylist && playlistId) {
                setActivePlayingPlaylistId(playlistId);
                try {
                  localStorage.setItem('musicly_active_playlist_id', playlistId);
                } catch {}
              } else if (!isFromPlaylist) {
                setActivePlayingPlaylistId(null);
                try {
                  localStorage.removeItem('musicly_active_playlist_id');
                } catch {}
              }
              setCurrentTime(0);
              currentTimeRef.current = 0;
              setCurrentTrackId(track.id);
              setIsPlaying(shouldPlay !== undefined ? shouldPlay : true);
              if (shouldPlay !== false) {
                audioEngine.playTrack(track, 0);
              }
            }}
            onTogglePlay={togglePlay}
            favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
            onToggleFavorite={handleToggleFavorite}
            onOpenUpload={() => {
              if (!user || user.isAnonymous) {
                setIsDrawerOpen(false);
                setIsAuthOpen(true);
                return;
              }
              setIsDrawerOpen(false);
              setIsUploadOpen(true);
            }}
            onOpenSongRequest={() => {
              if (!user || user.isAnonymous) {
                setIsDrawerOpen(false);
                setIsAuthOpen(true);
                return;
              }
              setIsDrawerOpen(false);
              setIsSongRequestOpen(true);
            }}
            onDeleteTrack={handleDeleteTrack}
            deletedCount={deletedTrackIds.length}
            onRestoreDefaultTracks={handleRestoreDefaultTracks}
            onUpdateTrackGenres={handleUpdateTrackGenres}
            onDownloadTrack={handleDownloadTrack}
            onOpenAuthModal={() => {
              setIsDrawerOpen(false);
              setIsAuthOpen(true);
            }}
            autoFocusSearch={isDrawerSearchMode}
          />
        </div>
      )}

      {/* Mobile-Only Minimal Music Library (<= 768px) — Desktop uses PlaylistDrawer above */}
      {isDrawerOpen && !isAdminDashboardOpen && (
        <MobileLibraryView
          isOpen={isDrawerOpen && !isAdminDashboardOpen}
          onClose={() => setIsDrawerOpen(false)}
          tracks={allTracks}
          publicPlaylists={publicPlaylists}
          user={user}
          selectedLanguage={selectedLanguage}
          selectedLanguages={selectedLanguages}
          onSelectLanguage={handleSelectLanguage}
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          onSeek={handleSeek}
          onSelectTrack={(track, shouldPlay = true, isFromPlaylist = false, playlistId = null) => {
            if (track.genre !== 'Chill/Sleep') {
              const sleepPreset = getScaledPresetVolumes('sleep', volume);
              const isSleepProfileActive =
                Math.abs((ambientVolumes.bugs || 0) - (sleepPreset.bugs || 0.10)) < 0.05 ||
                (Math.abs((ambientVolumes.bugs || 0) - 0.45) < 0.05);
              if (isSleepProfileActive) {
                handleResetAmbient();
              }
            }
            if (isFromPlaylist && playlistId) {
              setActivePlayingPlaylistId(playlistId);
              try {
                localStorage.setItem('musicly_active_playlist_id', playlistId);
              } catch {}
            } else if (!isFromPlaylist) {
              setActivePlayingPlaylistId(null);
              try {
                localStorage.removeItem('musicly_active_playlist_id');
              } catch {}
            }
            setCurrentTime(0);
            currentTimeRef.current = 0;
            setCurrentTrackId(track.id);
            setIsPlaying(shouldPlay !== undefined ? shouldPlay : true);
            if (shouldPlay !== false) {
              audioEngine.playTrack(track, 0);
            }
          }}
          onTogglePlay={togglePlay}
          onPrevTrack={handlePrevTrack}
          onNextTrack={handleNextTrack}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          onOpenSongRequest={() => {
            if (!user || user.isAnonymous) {
              setIsDrawerOpen(false);
              setIsAuthOpen(true);
              return;
            }
            setIsDrawerOpen(false);
            setIsSongRequestOpen(true);
          }}
          onOpenAuthModal={() => {
            setIsDrawerOpen(false);
            setIsAuthOpen(true);
          }}
          onOpenSceneModal={() => setIsSceneOpen(true)}
          onOpenAmbient={() => setIsAmbientOpen(true)}
          onOpenAudioSettings={() => setIsAudioSettingsOpen(true)}
          onOpenUploadModal={() => {
            if (!user) setIsAuthOpen(true);
            else setIsUploadOpen(true);
          }}
          onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
          onOpenFeedbackModal={() => setIsFeedbackOpen(true)}
          autoFocusSearch={isDrawerSearchMode}
        />
      )}

      {/* Ambient Sounds Mixer Modal */}
      <AmbientMixer
        isOpen={isAmbientOpen && !isAdminDashboardOpen}
        onClose={() => setIsAmbientOpen(false)}
        ambientVolumes={ambientVolumes}
        onVolumeChange={handleAmbientVolumeChange}
        onResetAll={handleResetAmbient}
        musicVolume={volume}
      />

      {/* Google Firebase Authentication Modal */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        user={user}
        onLogout={handleLogout}
        onOpenCoffeeModal={() => setIsCoffeeOpen(true)}
        backdropImage={backdropImage}
        onUserLogin={(loggedInUser) => {
          setUser(loggedInUser);
          const adm = checkIsAdmin(loggedInUser);
          setIsAdmin(adm);
          if (loggedInUser && !loggedInUser.isAnonymous) {
            syncUserProfile(loggedInUser).then(({ isAdmin: syncdAdm }) => {
              setIsAdmin(syncdAdm);
            });
            const instant = loadFromLocalCache(loggedInUser.uid, loggedInUser.email);
            if (instant && instant.length > 0) {
              setCustomTracks(instant);
            }
          }
        }}
      />

      {/* Room Themes & Backdrops Modal */}
      <SceneSelector
        isOpen={isSceneOpen && !isAdminDashboardOpen}
        onClose={() => setIsSceneOpen(false)}
        currentScene={currentScene}
        onSelectScene={handleSelectScene}
        overlayOpacity={overlayOpacity}
        onChangeOpacity={setOverlayOpacity}
        scenes={allScenes}
        isAdmin={isAdmin}
        hasDonatedCoffee={hasDonatedCoffee}
        onOpenCoffeeModal={() => {
          setIsSceneOpen(false);
          setIsCoffeeOpen(true);
        }}
        onUpdateSceneImage={handleUpdateSceneImage}
        onResetSceneImage={handleResetSceneImage}
        sceneOverrides={sceneOverrides}
      />

      {/* Custom Music Upload Modal */}
      <UploadModal
        isOpen={isUploadOpen && !isAdminDashboardOpen}
        onClose={() => setIsUploadOpen(false)}
        onAddCustomTrack={handleAddCustomTrack}
        onImportYouTubePlaylist={handleImportYouTubePlaylist}
        currentGenre={selectedGenre}
        existingTracks={allTracks}
      />

      {/* ☕ Buy Me a Coffee Support Modal / Admin Received Coffee Ledger */}
      <CoffeeSupportModal
        isOpen={isCoffeeOpen && !isAdminDashboardOpen}
        onClose={() => setIsCoffeeOpen(false)}
        isAdmin={isAdmin}
        onOpenFeedback={() => setIsFeedbackOpen(true)}
        onOpenAboutUs={() => {
          setIsCoffeeOpen(false);
          navigateTo('/about-us');
        }}
      />

      {/* 💬 Listener Feedback / Review Modal */}
      <FeedbackModal
        isOpen={isFeedbackOpen && !isAdminDashboardOpen}
        onClose={handleCloseFeedback}
        user={user}
        backdropImage={backdropImage}
      />

      {/* 🎵 Song Request Modal */}
      <SongRequestModal
        isOpen={isSongRequestOpen && !isAdminDashboardOpen}
        onClose={() => setIsSongRequestOpen(false)}
        user={user}
      />

      {/* ☁️ Floating Aesthetic Cloud on Left Space (Desktop only) */}
      {(typeof window === 'undefined' || window.innerWidth > 768) && (
      <FloatingFeedbackNote
        isOpen={isCoffeeOpen && !isAdminDashboardOpen}
        onOpenFeedback={() => {
          setIsCoffeeOpen(false);
          if (!isAdminDashboardOpen) {
            setIsFeedbackOpen(true);
          }
        }}
        isFeedbackOpen={isFeedbackOpen}
      />
      )}

      {/* 👑 Admin Dashboard for Musicly Public Library & Themes */}
      <AdminDashboardModal
        isOpen={isAdminDashboardOpen}
        onClose={() => setIsAdminDashboardOpen(false)}
        user={user}
        isAdmin={isAdmin}
        publicTracks={publicTracks}
        onPublishTrack={handlePublishPublicTrack}
        onUpdateTrack={handleUpdatePublicTrack}
        onDeleteTrack={handleDeletePublicTrack}
        onPlayTrack={(track) => {
          if (!track) return;
          setPreviewTrack(track);
          if (track.language && selectedLanguages && selectedLanguages.length > 0 && !isTrackInLanguages(track.language, selectedLanguages)) {
            setSelectedLanguages([track.language]);
          }
          if (currentTrackId === track.id) {
            togglePlay();
          } else {
            setCurrentTime(0);
            currentTimeRef.current = 0;
            setCurrentTrackId(track.id);
            setIsPlaying(true);
            audioEngine.playTrack(track, 0);
          }
        }}
        currentTrackId={currentTrackId}
        isPlaying={isPlaying}
        currentTime={currentTime}
        playbackDuration={duration}
        onSeek={handleSeek}
        customScenes={customScenes}
        allScenes={allScenes}
        onUpdateSceneImage={handleUpdateSceneImage}
        onResetSceneImage={handleResetSceneImage}
        sceneOverrides={sceneOverrides}
        onAddScene={handleAddScene}
        onDeleteScene={handleDeleteScene}
        publicPlaylists={publicPlaylists}
        onPublishPublicPlaylist={(pl) => publishPublicPlaylist(pl, user)}
        onUpdatePublicPlaylist={(id, upd) => updatePublicPlaylist(id, upd, user)}
        onDeletePublicPlaylist={(id) => deletePublicPlaylist(id, user)}
        allTracks={allTracks}
        onSelectScene={(sc) => {
          if (sc.id === 'afterglow') {
            setAfterglowMode('film');
          }
          setCurrentScene(sc);
          setBackdropImage(sc.image);
        }}
        onApplyWebappTheme={applyWebappTheme}
        onResetWebappTheme={resetWebappTheme}
        onOpenAirAiDashboard={() => navigateTo('/admin/air-ai')}
      />

      {/* 🌟 Ultra-Premium Animated "About us" Pill (Shown ONLY when coffee icon is clicked) */}
      {isAboutUsVisible && currentRoute !== '/about-us' && !isAdminDashboardOpen && (
        <button
          type="button"
          id="btn-bottom-left-about-us"
          className={`premium-bottom-about-us-btn ${isAboutUsExiting ? 'is-exiting' : 'is-entering'}`}
          onClick={(e) => {
            e.stopPropagation();
            if (isCoffeeOpen) setIsCoffeeOpen(false);
            navigateTo('/about-us');
          }}
          title="About us"
          aria-label="About us"
        >
          {/* 🌈 Continuous Moving Ambient Glow Halo */}
          <span className="about-us-glow-aura" aria-hidden="true" />

          {/* 💫 Continuous Revolving Neon Border Beam */}
          <span className="about-us-border-track" aria-hidden="true">
            <span className="about-us-border-spinner" />
          </span>

          {/* 🖤 Obsidian Dark Core Surface */}
          <span className="about-us-core-surface" aria-hidden="true" />

          {/* ✨ Specular Light Shimmer */}
          <span className="about-us-shimmer" aria-hidden="true" />

          {/* ✦ Typography & Hover Star Accent */}
          <span className="about-us-pill-content">
            <span className="about-us-sparkle-icon" aria-hidden="true">✦</span>
            <span>About us</span>
          </span>
        </button>
      )}

      {/* 🎬 Cinematic Editorial "ABOUT US" Experience */}
      {currentRoute === '/about-us' && (
        <Suspense fallback={<SceneSkeletonFallback bg="#17120d" />}>
          <AboutUsExperience
            onBack={() => navigateTo('/')}
            onReplayIntro={() => {
              navigateTo('/');
              setShowCinematicIntro(true);
            }}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            onTogglePlay={togglePlay}
            allTracks={allTracks}
            allScenes={allScenes}
            onPlayTrack={(track) => {
              if (currentTrackId === track.id) {
                setIsPlaying(prev => !prev);
              } else {
                setCurrentTime(0);
                currentTimeRef.current = 0;
                setCurrentTrackId(track.id);
                setIsPlaying(true);
              }
            }}
          />
        </Suspense>
      )}

      {/* ⌘ Musicly Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        isPlaying={isPlaying}
        currentTrack={currentTrack}
        volume={volume}
        isShuffle={isShuffle}
        repeatMode={repeatMode}
        isFavorite={favorites.includes(currentTrack?.id)}
        onTogglePlay={togglePlay}
        onNextTrack={handleNextTrack}
        onPrevTrack={handlePrevTrack}
        onSeekForward={handleSeekForward}
        onSeekBackward={handleSeekBackward}
        onVolumeUp={handleVolumeUp}
        onVolumeDown={handleVolumeDown}
        onToggleMute={() => {
          if (volume > 0) {
            setVolume(0);
          } else {
            setVolume(0.85);
          }
        }}
        onToggleShuffle={() => setIsShuffle(!isShuffle)}
        onToggleRepeat={handleToggleRepeat}
        onToggleFavorite={() => handleToggleFavorite(currentTrack?.id)}
        onOpenSearch={handleOpenSearch}
        onOpenLibrary={handleOpenLibrary}
        onGoHome={handleGoHome}
        onOpenUpload={() => {
          if (!user || user.isAnonymous) {
            setIsAuthOpen(true);
          } else {
            setIsUploadOpen(true);
          }
        }}
        onToggleAmbient={handleToggleAmbient}
        onOpenSceneModal={() => setIsSceneOpen(true)}
        onNextScene={handleNextScene}
        onSelectScene={handleSelectScene}
        allScenes={allScenes}
        currentScene={currentScene}
        onOpenShortcutsModal={() => setIsShortcutsOpen(true)}
        onOpenAirControls={handleAirIconClick}
        isAirControlsActive={isAirControlsEnabled}
        onOpenAirAiDashboard={() => navigateTo('/admin/air-ai')}
        onOpenDatasetCollector={() => navigateTo('/admin/air-ai/dataset')}
        onOpenCinematicIntro={() => setShowCinematicIntro(true)}
      />

      {/* ⌨ Keyboard Shortcuts Help Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
        allScenes={allScenes}
      />

      {/* 🎚 Sound & Equalizer Settings Modal */}
      <AudioSettingsModal
        isOpen={isAudioSettingsOpen}
        onClose={() => setIsAudioSettingsOpen(false)}
      />

      {/* ✋ Air Controls Floating Confirmation Toast */}
      <AirControlsFeedback feedback={airFeedback} />

      {/* 📹 Air Controls Floating Camera Preview - Only Enabled for Admin */}
      {isAirControlsEnabled && showAirPreview && isAdmin && (
        <AirControlsPreview
          isOpen={isAirControlsEnabled && showAirPreview && isAdmin}
          onClose={() => {
            setIsAirControlsEnabled(false);
          }}
          onOpenSettings={() => setIsAirControlsModalOpen(true)}
          isDebug={isAirDebug}
          onToggleDebug={() => setIsAirDebug(prev => !prev)}
        />
      )}

      {/* 🧊 Air Controls 8-Second Glass Box Instructions (First-Time Activation) */}
      <AirInstructionsGlassBox
        isOpen={showAirInstructions}
        onClose={() => setShowAirInstructions(false)}
        secondsRemaining={airInstructionsCountdown}
      />

      {/* ✋ Air Controls Settings & Gesture Guide Modal */}
      <AirControlsModal
        isOpen={isAirControlsModalOpen}
        onClose={() => setIsAirControlsModalOpen(false)}
        isEnabled={isAirControlsEnabled}
        onToggleEnabled={() => {
          setIsAirControlsEnabled(prev => !prev);
        }}
        showPreview={showAirPreview}
        onToggleShowPreview={setShowAirPreview}
        isDebug={isAirDebug}
        onToggleDebug={() => setIsAirDebug(prev => !prev)}
        isAdmin={isAdmin}
        onOpenAirAiDashboard={() => navigateTo('/admin/air-ai')}
        onOpenDatasetCollector={() => navigateTo('/admin/air-ai/dataset')}
      />

      {/* 📊 Musicly Air AI - Admin Model Analytics Dashboard */}
      {currentRoute === '/admin/air-ai' && isAdmin && (
        <AirAiAdminDashboard
          onBack={() => navigateTo('/')}
          onNavigateToCollector={() => navigateTo('/admin/air-ai/dataset')}
        />
      )}

      {/* 🎯 Musicly Air AI - Dataset Collection Tool */}
      {currentRoute === '/admin/air-ai/dataset' && isAdmin && (
        <AirAiDatasetCollector
          onBack={() => navigateTo('/')}
          onNavigateToDashboard={() => navigateTo('/admin/air-ai')}
        />
      )}

      </Suspense>

      {/* 🎬 Cinematic Scroll Intro / Entry Experience (kept outside Suspense so lazy chunks never blank it) */}
      {showCinematicIntro && (
        <CinematicOpeningScreen
          activeBackdrop={backdropImage}
          onEnterApp={handleEnterCinematicIntro}
          currentTrack={currentTrack}
        />
      )}

      {/* 🎧 Bluetooth / AirPods 5-Second Connection Overlay (Desktop only) */}
      {!showCinematicIntro && typeof window !== 'undefined' && window.innerWidth > 768 && (
        <BluetoothAirpodsOverlay
          bluetoothDevice={bluetoothDevice}
          isPlaying={isPlaying}
          onRequestBattery={requestBluetoothBattery}
        />
      )}

      {/* ♪ Minimal Boxless Bottom-Left Upload Notice (All Users) */}
      {!showCinematicIntro && globalUploadedBanner && (() => {
        const matchedTrack = (allTracksRef.current || []).find((t) =>
          (globalUploadedBanner.publicTrackId && t.id === globalUploadedBanner.publicTrackId) ||
          (globalUploadedBanner.youtubeId && t.youtubeId === globalUploadedBanner.youtubeId)
        );
        const displayTitle = matchedTrack?.title || globalUploadedBanner.publishedTitle || globalUploadedBanner.title || 'New Song';
        const requesterName = globalUploadedBanner.userName || (globalUploadedBanner.userEmail ? globalUploadedBanner.userEmail.split('@')[0] : 'Listener');
        return (
          <div className="musicly-bottom-left-upload-note" role="status" aria-live="polite">
            <span className="musicly-upload-note-song">
              ♪ {displayTitle}
            </span>
            <span className="musicly-upload-note-user">
              requested by {requesterName}
            </span>
          </div>
        );
      })()}

      {/* 🎵 Song Request Status In-App Notification (Approved or Rejected for requester) */}
      {!showCinematicIntro && songRequestNotif && (() => {
        const isRejected = songRequestNotif.status === 'rejected';
        const isAlready = songRequestNotif.fulfillmentType === 'already_uploaded';
        const tracksList = allTracksRef.current || [];
        const matchedTrack = !isRejected
          ? tracksList.find((t) =>
              (songRequestNotif.publicTrackId && t.id === songRequestNotif.publicTrackId) ||
              (t.title?.toLowerCase() === songRequestNotif.title?.toLowerCase() &&
                (!songRequestNotif.artist || t.artist?.toLowerCase().includes(songRequestNotif.artist.toLowerCase())))
            )
          : null;
        const displayTitle = matchedTrack?.title || songRequestNotif.publishedTitle || songRequestNotif.title;
        const displayArtist = matchedTrack?.artist || songRequestNotif.publishedArtist || songRequestNotif.artist || 'Unknown Artist';

        return (
          <div className={`musicly-request-fulfilled-toast ${isRejected ? 'is-rejected' : ''}`} role="status" aria-live="polite">
            <div className="musicly-request-fulfilled-icon">{isRejected ? '✕' : '♪'}</div>
            <div className="musicly-request-fulfilled-body">
              <div className="musicly-request-fulfilled-title">
                {isRejected
                  ? 'Song Request Declined'
                  : isAlready
                    ? 'Song Already Available!'
                    : 'Requested Song Uploaded!'}
              </div>
              <div className="musicly-request-fulfilled-msg">
                {isRejected
                  ? `"${displayTitle}" by ${displayArtist} was not approved.${songRequestNotif.adminNote ? ` Note: ${songRequestNotif.adminNote}` : ''}`
                  : isAlready
                    ? `"${displayTitle}" by ${displayArtist} is already uploaded in Musicly.`
                    : `"${displayTitle}" by ${displayArtist} has been uploaded and is ready to play.`}
              </div>
              <div className="musicly-request-fulfilled-actions">
                {matchedTrack && (
                  <button
                    type="button"
                    className="musicly-request-fulfilled-play-btn"
                    onClick={() => {
                      handleSelectTrack(matchedTrack, true);
                      dismissSongRequestNotif(songRequestNotif);
                    }}
                  >
                    Play Now
                  </button>
                )}
                <button
                  type="button"
                  className="musicly-request-fulfilled-dismiss-btn"
                  onClick={() => dismissSongRequestNotif(songRequestNotif)}
                >
                  Dismiss
                </button>
              </div>
            </div>
            <button
              type="button"
              className="musicly-request-fulfilled-close"
              onClick={() => dismissSongRequestNotif(songRequestNotif)}
              aria-label="Close notification"
            >
              ✕
            </button>
          </div>
        );
      })()}

      {/* 🧭 Minimal New-User TourBot (Main + Per-Scene First-Visit Walkthroughs) */}
      <TourBot isReady={!showCinematicIntro} sceneId={currentScene?.id || 'default'} />
    </main>
    </SkeletonTheme>
  );
}
