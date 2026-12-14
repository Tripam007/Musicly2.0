import React, { useState, useRef, useMemo, useEffect } from 'react';
import { 
  X, 
  Crown, 
  Upload, 
  Music, 
  Trash2, 
  Edit3, 
  Play, 
  Pause, 
  Check, 
  Plus, 
  Search, 
  ShieldCheck, 
  AlertCircle, 
  Globe, 
  FileAudio, 
  Palette,
  Sparkles,
  Image as ImageIcon,
  Wand2,
  RefreshCw,
  Sliders,
  Layers,
  Zap,
  Coffee,
  Lightbulb,
  CloudRain,
  Eye,
  Maximize2,
  Radio,
  Clock,
  MessageSquare,
  ExternalLink,
  User,
  Calendar,
  FileText,
  ChevronDown,
  ChevronUp,
  Link,
  Star,
  Mail,
  Activity,
  RotateCcw,
  MonitorPlay,
  ListMusic,
  Lock,
  Mic
} from 'lucide-react';
import { 
  subscribeVoiceRegistry, 
  addCustomVoice, 
  deleteCustomVoice, 
  extractVoiceId,
  getCustomElevenLabsApiKey,
  setCustomElevenLabsApiKey
} from '../utils/voiceRegistryDB';
import { playVoicePreview, stopVoicePreview } from '../utils/elevenLabsTTS';
import { PLAYLIST_LANGUAGES, normalizePlaylistLang, getUnifiedMusiclyPlaylists, isSongMatchingPlaylistLang } from '../utils/publicPlaylistsDB';

import { GENRES, LANGUAGES, getAvailableSections, getAvailableGenres, isGhazalLanguage, isCountryLanguage, isRabindraSangeetLanguage } from '../data/tracks';
import { extractYouTubeId, extractYouTubeStartTime } from '../utils/youtubePlayer';
import { detectSongLanguage, detectSongSections } from '../utils/languageDetector';
import { parseAudioFilename, parseYouTubeTitle, fetchYouTubeMetadata } from '../utils/trackParser';
import { playTingSound, playClickSound } from '../utils/audioSynth';
import { extractPaletteFromImage } from '../utils/aiThemeGenerator';
import { loadSongRequests, updateSongRequestStatus, deleteSongRequest, updateSongRequestAdminNote, updateSongRequestAudio, updateSongRequestDetails } from '../utils/songRequestsDB';
import { loadAdminEmailConfig, saveAdminEmailConfig, sendSongRequestNotificationEmail, APPS_SCRIPT_SNIPPET } from '../utils/emailNotifier';
import { loadSavedFeedback, subscribeFeedback, deleteFeedback } from '../utils/feedbackDB';
import { fetchLiveStreamRecommendations, LIVE_STREAM_PRESETS } from '../utils/youtubeLiveAgent';
import { filterAndRankTracks, scoreSearchMatch } from '../utils/fuzzySearch';
import { 
  getStudioBackgrounds, 
  saveStudioBackgrounds, 
  resetStudioBackgroundsToDefaults, 
  process4KImageFile, 
  setActiveStudioBackgroundIndex, 
  getActiveStudioBackgroundIndex, 
  addStudioBackground, 
  removeStudioBackground 
} from '../utils/studioBackgroundsDB';

const AVAILABLE_SECTIONS = GENRES.filter(g => g !== 'All');
const AVAILABLE_LANGUAGES = LANGUAGES;

// Security helper: sanitize external URLs to prevent javascript: pseudo-protocol XSS
const sanitizeSafeHttpUrl = (url) => (/^https?:\/\//i.test((url || '').trim()) ? url.trim() : '#');

const PRESET_THEMES = [
  {
    name: 'Cozy Kyoto Rain',
    image: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1920&auto=format&fit=crop&q=80',
    desc: 'Japanese alley lamps, soft rain & lantern reflections'
  },
  {
    name: 'Autumn Bookstore Cafe',
    image: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=1920&auto=format&fit=crop&q=80',
    desc: 'Vintage bookshelves, ambient desk lamp & rain outside'
  },
  {
    name: 'Cyberpunk Tokyo Night',
    image: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1920&auto=format&fit=crop&q=80',
    desc: 'Vibrant neon reflections, cyberpunk skyline & purple hues'
  },
  {
    name: 'Moonlit Mountain Lake',
    image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920&auto=format&fit=crop&q=80',
    desc: 'Gentle night tide, deep indigo sky & tranquil breeze'
  }
];

export default function AdminDashboardModal({
  isOpen,
  onClose,
  user,
  isAdmin,
  publicTracks = [],
  onPublishTrack,
  onUpdateTrack,
  onDeleteTrack,
  onPlayTrack,
  currentTrackId,
  isPlaying,
  currentTime = 0,
  playbackDuration = 0,
  onSeek,
  customScenes = [],
  onAddScene,
  onDeleteScene,
  onSelectScene,
  onApplyWebappTheme,
  onResetWebappTheme,
  onOpenAirAiDashboard,
  publicPlaylists = [],
  onPublishPublicPlaylist,
  onUpdatePublicPlaylist,
  onDeletePublicPlaylist,
  allTracks = []
}) {
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'upload' | 'scenes' | 'playlists'
  const [searchQuery, setSearchQuery] = useState('');

  // 🎵 Playlist Management States
  const [playlistSearchQuery, setPlaylistSearchQuery] = useState('');
  const [playlistLangFilter, setPlaylistLangFilter] = useState('All'); // 'All' | 'English' | 'Hindi' | 'Bengali' | 'Other'
  const [isCreatingPl, setIsCreatingPl] = useState(false);
  const [newPlTitle, setNewPlTitle] = useState('');
  const [newPlLang, setNewPlLang] = useState('All');
  const [newPlSelectedTrackIds, setNewPlSelectedTrackIds] = useState([]);
  const [plTrackSearch, setPlTrackSearch] = useState('');
  const [managingPl, setManagingPl] = useState(null); // Playlist being edited for songs
  const [editingPlId, setEditingPlId] = useState(null);

  // 🎙️ Voice AI Models & ElevenLabs States
  const [voiceList, setVoiceList] = useState([]);
  const [adminVoiceUrl, setAdminVoiceUrl] = useState('');
  const [adminVoiceName, setAdminVoiceName] = useState('');
  const [adminVoiceGender, setAdminVoiceGender] = useState('Male');
  const [adminVoiceStyle, setAdminVoiceStyle] = useState('British Calm & Suspense');
  const [adminVoiceDesc, setAdminVoiceDesc] = useState('');
  const [adminVoiceSample, setAdminVoiceSample] = useState('');
  const [adminVoiceSaving, setAdminVoiceSaving] = useState(false);
  const [adminVoiceFeedback, setAdminVoiceFeedback] = useState(null);
  const [adminPreviewVoiceId, setAdminPreviewVoiceId] = useState(null);
  const [adminApiKey, setAdminApiKey] = useState(getCustomElevenLabsApiKey());
  const [showApiKeySetting, setShowApiKeySetting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      stopVoicePreview();
      setAdminPreviewVoiceId(null);
      return;
    }
    const unsub = subscribeVoiceRegistry((voices) => {
      setVoiceList(voices);
    });
    return () => {
      stopVoicePreview();
      unsub();
    };
  }, [isOpen, activeTab]);

  // Automatically autoselect language from active playlist filter when opening create modal
  useEffect(() => {
    if (isCreatingPl) {
      setNewPlLang(playlistLangFilter || 'All');
    }
  }, [isCreatingPl, playlistLangFilter]);

  // 🔴 Live Stream AI Agent States
  const [isLiveAgentActive, setIsLiveAgentActive] = useState(false);
  const [liveRecommendations, setLiveRecommendations] = useState(LIVE_STREAM_PRESETS);
  const [isLoadingLiveStreams, setIsLoadingLiveStreams] = useState(false);
  const [liveSearchNonce, setLiveSearchNonce] = useState(0);
  const [addingTrackId, setAddingTrackId] = useState(null);
  const [addedTrackIds, setAddedTrackIds] = useState(new Set());
  const [agentToast, setAgentToast] = useState('');

  const streamAbortControllerRef = useRef(null);

  // Auto-fetch real-time YouTube recommendations when search query changes
  // Optimized for instant as-you-type letter search with AbortController
  React.useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setLiveRecommendations(LIVE_STREAM_PRESETS);
      setIsLoadingLiveStreams(false);
      return;
    }

    if (streamAbortControllerRef.current) {
      streamAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    streamAbortControllerRef.current = controller;

    let isMounted = true;
    setIsLoadingLiveStreams(true);

    const timer = setTimeout(async () => {
      try {
        const results = await fetchLiveStreamRecommendations(trimmed, controller.signal);
        if (isMounted && !controller.signal.aborted) {
          setLiveRecommendations(results);
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.warn("Live stream recommendations fetch error:", err);
        }
      } finally {
        if (isMounted && !controller.signal.aborted) {
          setIsLoadingLiveStreams(false);
        }
      }
    }, 100);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, liveSearchNonce]);

  // Instant As-You-Type Stream Results with Phonetic Soundex & Single-Letter Fuzzy Matching
  const displayedStreams = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return LIVE_STREAM_PRESETS;

    // 1. Phonetic & Fuzzy Search on Live Recommendations
    const rankedRecs = filterAndRankTracks(liveRecommendations, q);
    if (rankedRecs.length > 0) {
      return rankedRecs;
    }

    // 2. Instant local search from publicTracks catalog
    const localMatches = filterAndRankTracks(publicTracks, q).map(t => ({
      id: `pub-${t.id}`,
      youtubeId: t.youtubeId || null,
      title: t.title,
      artist: t.artist,
      duration: t.duration || 220,
      durationText: `${Math.floor((t.duration || 220) / 60)}:${((t.duration || 220) % 60).toString().padStart(2, '0')}`,
      cover: t.cover,
      audioUrl: t.audioUrl,
      isLive: false,
      isYouTube: !!t.isYouTube,
      genre: t.genre || 'Indie',
      genres: t.genres || [t.genre || 'Indie'],
      language: t.language || 'English',
      isPublic: true
    }));

    return localMatches;
  }, [searchQuery, liveRecommendations, publicTracks]);

  // Open edit modal for live stream track before adding to Musicly Public Library
  const handleStartAddStreamTrack = (streamTrack) => {
    if (addedTrackIds.has(streamTrack.id)) return;

    const detectedLang = (streamTrack.language && streamTrack.language !== 'English')
      ? streamTrack.language
      : detectSongLanguage(streamTrack.title, streamTrack.artist, `${streamTrack.rawTitle || ''} ${streamTrack.channelName || ''}`);

    let chosenSections = Array.isArray(streamTrack.genres) && streamTrack.genres.length > 0 
      ? streamTrack.genres 
      : (streamTrack.genre ? [streamTrack.genre] : []);

    if (chosenSections.length === 0 || (chosenSections.length === 1 && chosenSections[0] === 'Lo-Fi' && !/\blofi\b|\blo-fi\b/i.test(`${streamTrack.title} ${streamTrack.artist}`))) {
      chosenSections = detectSongSections(streamTrack.title, streamTrack.artist, 'All');
    }

    setEditingTrack({
      ...streamTrack,
      isNewStreamTrack: true,
      originalStreamItem: streamTrack
    });
    setEditTitle(streamTrack.title || '');
    setEditArtist(streamTrack.artist || 'YouTube Artist');
    setEditSections(chosenSections.length > 0 ? chosenSections : ['Indie']);
    setEditLanguage(detectedLang || 'English');
    setEditAudioUrl(streamTrack.audioUrl || (streamTrack.youtubeId ? `https://www.youtube.com/watch?v=${streamTrack.youtubeId}` : ''));
    setEditFileObject(null);
    setEditFileError('');
  };

  const handleAddLiveStreamToLibrary = handleStartAddStreamTrack;

  // Play audio only of live recommendation stream
  const handlePlayLiveStreamAudio = (streamTrack) => {
    const isYt = Boolean(streamTrack.youtubeId || (streamTrack.audioUrl && (streamTrack.audioUrl.includes('youtube.com') || streamTrack.audioUrl.includes('youtu.be'))));
    const ytId = streamTrack.youtubeId || (isYt ? extractYouTubeId(streamTrack.audioUrl) : null);
    const playableTrack = {
      id: streamTrack.id,
      title: streamTrack.title,
      artist: streamTrack.artist,
      duration: streamTrack.duration || 240,
      cover: streamTrack.cover,
      audioUrl: streamTrack.audioUrl || (ytId ? `https://www.youtube.com/watch?v=${ytId}` : ''),
      isYouTube: isYt,
      youtubeId: ytId,
      genre: streamTrack.genre || 'Lo-Fi',
      genres: streamTrack.genres || ['Lo-Fi'],
      language: streamTrack.language || 'English',
      isPublic: true
    };
    onPlayTrack(playableTrack);
  };
  
  // Upload form state
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [fileObject, setFileObject] = useState(null);
  const [selectedSections, setSelectedSections] = useState([]);
  const [isManualSections, setIsManualSections] = useState(false);
  const [language, setLanguage] = useState(null);
  const [isManualLanguage, setIsManualLanguage] = useState(false);
  const [duration, setDuration] = useState(180);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingYtMeta, setIsLoadingYtMeta] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  // Editing state
  const [editingTrack, setEditingTrack] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editSections, setEditSections] = useState([]);
  const [editLanguage, setEditLanguage] = useState('English');
  const [editAudioUrl, setEditAudioUrl] = useState('');
  const [editFileObject, setEditFileObject] = useState(null);
  const [editFileError, setEditFileError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const editFileInputRef = useRef(null);

  // Scene addition state
  const [sceneName, setSceneName] = useState('');
  const [sceneImage, setSceneImage] = useState('');
  const [sceneDesc, setSceneDesc] = useState('');
  const [sceneSubmitting, setSceneSubmitting] = useState(false);
  const [sceneError, setSceneError] = useState('');
  const [sceneSuccess, setSceneSuccess] = useState('');
  const sceneFileInputRef = useRef(null);

  const [themePalette, setThemePalette] = useState(null);

  // Song Requests state
  const [songRequests, setSongRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [requestFilter, setRequestFilter] = useState('pending'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [requestSearch, setRequestSearch] = useState('');
  const [approvingId, setApprovingId] = useState(null);
  const [requestActionMsg, setRequestActionMsg] = useState('');
  const [adminNotesMap, setAdminNotesMap] = useState({});
  const [savingNoteId, setSavingNoteId] = useState(null);
  const [savedNoteSuccessId, setSavedNoteSuccessId] = useState(null);
  const [expandedRequesters, setExpandedRequesters] = useState({});
  const [requestAudioInputs, setRequestAudioInputs] = useState({});
  const [requestAudioFiles, setRequestAudioFiles] = useState({});
  const [requestItemErrors, setRequestItemErrors] = useState({});
  const [openAddMusic, setOpenAddMusic] = useState({});
  const [attachingMusicId, setAttachingMusicId] = useState(null);
  const [markingUploadedId, setMarkingUploadedId] = useState(null);
  const [showEmailSetup, setShowEmailSetup] = useState(false);
  const [gmailWebhookInput, setGmailWebhookInput] = useState('');
  const [emailSetupSavedMsg, setEmailSetupSavedMsg] = useState('');
  const [emailSnippetCopied, setEmailSnippetCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !user?.uid) return;
    loadAdminEmailConfig(user.uid).then((cfg) => {
      if (cfg?.gmailWebhookUrl) setGmailWebhookInput(cfg.gmailWebhookUrl);
    });
  }, [isOpen, user?.uid]);
  const [editingRequestId, setEditingRequestId] = useState(null);
  const [editReqTitle, setEditReqTitle] = useState('');
  const [editReqArtist, setEditReqArtist] = useState('');
  const [editReqSections, setEditReqSections] = useState([]);
  const [editReqLanguage, setEditReqLanguage] = useState('');
  const [savingEditReqId, setSavingEditReqId] = useState(null);

  // Feedback reviews state
  const [feedbacks, setFeedbacks] = useState([]);
  const [loadingFeedbacks, setLoadingFeedbacks] = useState(false);
  const [feedbackSearch, setFeedbackSearch] = useState('');
  const [feedbackRatingFilter, setFeedbackRatingFilter] = useState('all'); // 'all' | '5' | '4' | '1-3' | 'has_comments'
  const [deletingFeedbackId, setDeletingFeedbackId] = useState(null);
  const [feedbackActionMsg, setFeedbackActionMsg] = useState('');

  const fileInputRef = useRef(null);

  // Fetch song requests when modal opens or activeTab switches
  const fetchRequests = async () => {
    setLoadingRequests(true);
    try {
      const data = await loadSongRequests();
      setSongRequests(data);
    } catch (err) {
      console.warn("Failed to load song requests:", err);
    } finally {
      setLoadingRequests(false);
    }
  };

  // Fetch user reviews / feedbacks
  const fetchFeedbacks = async () => {
    setLoadingFeedbacks(true);
    try {
      const data = await loadSavedFeedback();
      setFeedbacks(data || []);
    } catch (err) {
      console.warn("Failed to load feedback reviews:", err);
    } finally {
      setLoadingFeedbacks(false);
    }
  };

  // Studio Wallpapers & 4K Backgrounds State
  const [studioBackgrounds, setStudioBackgrounds] = useState([]);
  const [activeStudioBgIndex, setActiveStudioBgIndexState] = useState(0);
  const [bgProcessing, setBgProcessing] = useState(false);
  const [bgSuccess, setBgSuccess] = useState('');
  const [bgError, setBgError] = useState('');
  const [bgUrlInput, setBgUrlInput] = useState('');
  const [bgTitleInput, setBgTitleInput] = useState('');
  const [bgDragOver, setBgDragOver] = useState(false);
  const bgFileInputRef = useRef(null);

  // Load studio backgrounds and active index, syncing with window event
  React.useEffect(() => {
    let isMounted = true;
    const loadBgs = () => {
      getStudioBackgrounds().then((bgs) => {
        if (isMounted && Array.isArray(bgs) && bgs.length > 0) {
          setStudioBackgrounds(bgs);
        }
      }).catch(() => {});
      try {
        const idx = getActiveStudioBackgroundIndex();
        if (isMounted) setActiveStudioBgIndexState(idx);
      } catch (e) {}
    };

    loadBgs();
    window.addEventListener('musicly_studio_bg_updated', loadBgs);
    return () => {
      isMounted = false;
      window.removeEventListener('musicly_studio_bg_updated', loadBgs);
    };
  }, []);

  const handleSelectWallpaper = (idx) => {
    const item = studioBackgrounds[idx];
    const bgUrl = typeof item === 'string' ? item : (item?.url || '');
    setActiveStudioBackgroundIndex(idx, bgUrl);
    setActiveStudioBgIndexState(idx);
    playTingSound();
    setBgSuccess(`Activated background: ${studioBackgrounds[idx]?.title || `Wallpaper ${idx + 1}`}`);
    setTimeout(() => setBgSuccess(''), 3000);
  };

  const handleUploadWallpaperFile = async (file) => {
    if (!file) return;
    try {
      setBgProcessing(true);
      setBgError('');
      setBgSuccess('Preserving 4K crystal-clear resolution...');
      const processed = await process4KImageFile(file);
      const newBg = {
        id: `bg-admin-${Date.now()}`,
        url: processed.url,
        title: bgTitleInput.trim() || processed.title || file.name.replace(/\.[^/.]+$/, "") || 'Studio 4K Visual',
        isCustom: true,
        is4K: true,
        width: processed.width,
        height: processed.height
      };
      const updated = await addStudioBackground(newBg);
      setStudioBackgrounds(updated);
      setActiveStudioBgIndexState(0);
      setBgTitleInput('');
      setBgSuccess(`Added & Activated 4K Wallpaper: "${newBg.title}"!`);
      playTingSound();
      setTimeout(() => setBgSuccess(''), 4000);
    } catch (err) {
      console.error(err);
      setBgError(err.message || 'Failed to process and upload 4K wallpaper.');
    } finally {
      setBgProcessing(false);
      if (bgFileInputRef.current) bgFileInputRef.current.value = '';
    }
  };

  const handleAddWallpaperUrl = async (e) => {
    if (e) e.preventDefault();
    const cleanUrl = bgUrlInput.trim();
    if (!cleanUrl) return;

    try {
      setBgProcessing(true);
      setBgError('');
      setBgSuccess('Processing 4K visual link...');
      const processed = await process4KImageFile(cleanUrl);
      const newBg = {
        id: `bg-admin-url-${Date.now()}`,
        url: processed.url || cleanUrl,
        title: bgTitleInput.trim() || processed.title || 'Studio Web Visual',
        isCustom: true,
        is4K: true,
        width: processed.width || 3840,
        height: processed.height || 2160
      };
      const updated = await addStudioBackground(newBg);
      setStudioBackgrounds(updated);
      setActiveStudioBgIndexState(0);
      setBgUrlInput('');
      setBgTitleInput('');
      setBgSuccess(`Added & Activated 4K Wallpaper: "${newBg.title}"!`);
      playTingSound();
      setTimeout(() => setBgSuccess(''), 4000);
    } catch (err) {
      console.error(err);
      setBgError(err.message || 'Failed to add image from URL.');
    } finally {
      setBgProcessing(false);
    }
  };

  const handleDeleteWallpaper = async (idx) => {
    if (studioBackgrounds.length <= 1) {
      setBgError('At least one studio background must remain in the catalog.');
      return;
    }
    const target = studioBackgrounds[idx];
    if (window.confirm(`Delete wallpaper "${target?.title || `Visual ${idx + 1}`}"?`)) {
      try {
        const updated = await removeStudioBackground(idx);
        setStudioBackgrounds(updated);
        const nextIdx = getActiveStudioBackgroundIndex();
        setActiveStudioBgIndexState(nextIdx);
        playClickSound();
        setBgSuccess('Wallpaper removed successfully.');
        setTimeout(() => setBgSuccess(''), 3000);
      } catch (err) {
        setBgError('Failed to remove wallpaper.');
      }
    }
  };

  const handleResetWallpapers = async () => {
    if (window.confirm('Reset studio gallery back to official default 4K visuals (including Zenitsu)?')) {
      try {
        const defaults = await resetStudioBackgroundsToDefaults();
        setStudioBackgrounds(defaults);
        setActiveStudioBgIndexState(0);
        playTingSound();
        setBgSuccess('Restored official default 4K wallpapers.');
        setTimeout(() => setBgSuccess(''), 3000);
      } catch (err) {
        setBgError('Failed to reset wallpapers.');
      }
    }
  };

  React.useEffect(() => {
    if (!isOpen) return;
    fetchRequests();
    fetchFeedbacks();
    const unsubFeedback = subscribeFeedback((liveFeedbacks) => {
      setFeedbacks(liveFeedbacks || []);
      setLoadingFeedbacks(false);
    });
    return () => {
      if (unsubFeedback) unsubFeedback();
    };
  }, [isOpen, activeTab]);

  // Clear initial selections when opening or when form is untouched
  React.useEffect(() => {
    if (isOpen && !audioUrl && !fileObject && !title && !artist) {
      setSelectedSections([]);
      setLanguage(null);
      setIsManualSections(false);
      setIsManualLanguage(false);
    }
  }, [isOpen]);

  // Instant As-You-Type Filter for public songs directory with Phonetic & Fuzzy Search
  const filteredPublicTracks = useMemo(() => {
    if (!publicTracks || !Array.isArray(publicTracks)) return [];
    const q = searchQuery.trim();
    if (!q) return publicTracks;
    return filterAndRankTracks(publicTracks, q);
  }, [publicTracks, searchQuery]);

  if (!isOpen || !isAdmin) return null;

  const pendingRequestsCount = songRequests.filter(r => r.status === 'pending').length;

  const filteredRequests = songRequests.filter(req => {
    if (requestFilter !== 'all' && req.status !== requestFilter) return false;
    if (!requestSearch) return true;
    const q = requestSearch.toLowerCase();
    return (
      (req.title && req.title.toLowerCase().includes(q)) ||
      (req.artist && req.artist.toLowerCase().includes(q)) ||
      (req.userName && req.userName.toLowerCase().includes(q)) ||
      (req.userEmail && req.userEmail.toLowerCase().includes(q))
    );
  });

  // Feedback review computations & actions
  const handleDeleteFeedback = async (id, userName) => {
    if (!window.confirm(`Delete review from "${userName || 'Listener'}"?`)) return;
    setDeletingFeedbackId(id);
    try {
      await deleteFeedback(id);
      setFeedbacks(prev => prev.filter(f => f.id !== id));
      playClickSound();
      setFeedbackActionMsg('Feedback review removed.');
      setTimeout(() => setFeedbackActionMsg(''), 3500);
    } catch (err) {
      console.error("Failed to delete feedback:", err);
    } finally {
      setDeletingFeedbackId(null);
    }
  };

  const getFeedbackCommentText = (item) =>
    String(item?.comments || item?.comment || item?.message || '').trim();

  const ratedFeedbacks = feedbacks.filter((f) => Number(f.rating) > 0);
  const averageRating = ratedFeedbacks.length > 0
    ? (ratedFeedbacks.reduce((acc, f) => acc + Number(f.rating), 0) / ratedFeedbacks.length).toFixed(1)
    : '0.0';

  const feedbacksWithCommentsCount = feedbacks.filter((f) => getFeedbackCommentText(f).length > 0).length;

  const filteredFeedbacks = feedbacks.filter(item => {
    const commentText = getFeedbackCommentText(item);
    if (feedbackRatingFilter === '5' && Number(item.rating) !== 5) return false;
    if (feedbackRatingFilter === '4' && Number(item.rating) !== 4) return false;
    if (feedbackRatingFilter === '1-3' && Number(item.rating) > 3) return false;
    if (feedbackRatingFilter === 'has_comments' && !commentText) return false;

    if (feedbackSearch) {
      const q = feedbackSearch.toLowerCase();
      const matchUser = (item.userName || '').toLowerCase().includes(q);
      const matchEmail = (item.userEmail || '').toLowerCase().includes(q);
      const matchComment = commentText.toLowerCase().includes(q);
      return matchUser || matchEmail || matchComment;
    }
    return true;
  });

  const toggleRequesterExpand = (id) => {
    setExpandedRequesters(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleAudioUrlInputChange = (id, val) => {
    setRequestAudioInputs(prev => ({ ...prev, [id]: val }));
    if (requestItemErrors[id]) {
      setRequestItemErrors(prev => ({ ...prev, [id]: '' }));
    }
  };

  const handleRequestFileUpload = (id, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      setRequestItemErrors(prev => ({ ...prev, [id]: 'Please select a valid audio file (MP3, WAV, M4A, OGG)' }));
      return;
    }
    setRequestAudioFiles(prev => ({ ...prev, [id]: file }));
    setRequestItemErrors(prev => ({ ...prev, [id]: '' }));
    playTingSound();
  };

  const handleClearRequestFile = (id) => {
    setRequestAudioFiles(prev => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  };

  const toggleAddMusic = (id) => {
    setOpenAddMusic(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleSaveAttachedAudio = async (request) => {
    setAttachingMusicId(request.id);
    setRequestItemErrors(prev => ({ ...prev, [request.id]: '' }));

    try {
      const providedUrl = (requestAudioInputs[request.id] !== undefined ? requestAudioInputs[request.id] : (request.audioUrl || '')).trim();
      const uploadedFile = requestAudioFiles[request.id] || null;

      if (!providedUrl && !uploadedFile) {
        setRequestItemErrors(prev => ({
          ...prev,
          [request.id]: '⚠️ Please provide a YouTube link or select an audio file first.'
        }));
        setAttachingMusicId(null);
        return;
      }

      let finalAudioUrl = providedUrl;
      const ytId = extractYouTubeId(providedUrl);
      const isYt = !!ytId;

      if (uploadedFile) {
        finalAudioUrl = URL.createObjectURL(uploadedFile);
      }

      // Update in songRequests database & local state
      await updateSongRequestAudio(request.id, finalAudioUrl, {
        isYouTube: isYt,
        youtubeId: ytId || null
      });

      setSongRequests(prev => prev.map(r => r.id === request.id ? {
        ...r,
        audioUrl: finalAudioUrl,
        isYouTube: isYt,
        youtubeId: ytId || null
      } : r));

      // If already published to publicTracks, update the live public track
      if (onUpdateTrack) {
        const existingTrack = publicTracks.find(t => 
          (request.publicTrackId && t.id === request.publicTrackId) ||
          (t.title?.toLowerCase() === request.title?.toLowerCase() && t.artist?.toLowerCase() === request.artist?.toLowerCase())
        );

        if (existingTrack) {
          await onUpdateTrack(existingTrack.id, {
            ...existingTrack,
            audioUrl: finalAudioUrl,
            blob: uploadedFile || existingTrack.blob || null,
            isYouTube: isYt,
            youtubeId: ytId || null
          });
        }
      }

      playTingSound();
      setRequestActionMsg(`Music attached to "${request.title}" successfully!`);
      setTimeout(() => setRequestActionMsg(''), 4000);
      setOpenAddMusic(prev => ({ ...prev, [request.id]: false }));
    } catch (err) {
      console.error("Error attaching audio to request:", err);
      setRequestItemErrors(prev => ({
        ...prev,
        [request.id]: err.message || 'Failed to attach audio to request.'
      }));
    } finally {
      setAttachingMusicId(null);
    }
  };

  const handleToggleEditRequest = (request) => {
    if (editingRequestId === request.id) {
      setEditingRequestId(null);
      return;
    }
    setEditingRequestId(request.id);
    setEditReqTitle(request.title || '');
    setEditReqArtist(request.artist || '');
    const currentSecs = Array.isArray(request.sections) && request.sections.length > 0 
      ? [...request.sections] 
      : (request.genre ? request.genre.split(',').map(s => s.trim()).filter(Boolean) : []);
    setEditReqSections(currentSecs);
    setEditReqLanguage(request.language || 'English');
  };

  const handleSaveRequestEdit = async (requestId) => {
    if (!editReqTitle.trim()) {
      setRequestItemErrors(prev => ({ ...prev, [requestId]: '⚠️ Song title cannot be empty.' }));
      return;
    }
    setSavingEditReqId(requestId);
    setRequestItemErrors(prev => ({ ...prev, [requestId]: '' }));

    try {
      const updatedFields = {
        title: editReqTitle.trim(),
        artist: editReqArtist.trim() || 'Unknown',
        sections: editReqSections,
        genre: editReqSections.join(', '),
        language: editReqLanguage || 'English'
      };

      // 1. Update in songRequestsDB
      await updateSongRequestDetails(requestId, updatedFields);

      // 2. Update local state
      setSongRequests(prev => prev.map(r => r.id === requestId ? { ...r, ...updatedFields } : r));

      // 3. If published to publicTracks, update the public track
      const currReq = songRequests.find(r => r.id === requestId);
      if (currReq && onUpdateTrack) {
        const liveTrack = publicTracks.find(t => 
          (currReq.publicTrackId && t.id === currReq.publicTrackId) ||
          (t.title?.toLowerCase() === currReq.title?.toLowerCase() && t.artist?.toLowerCase() === currReq.artist?.toLowerCase())
        );

        if (liveTrack) {
          await onUpdateTrack(liveTrack.id, {
            ...liveTrack,
            title: updatedFields.title,
            artist: updatedFields.artist,
            genres: updatedFields.sections,
            genre: updatedFields.sections.join(', '),
            language: updatedFields.language
          });
        }
      }

      playTingSound();
      setRequestActionMsg(`Updated song details for "${editReqTitle.trim()}"!`);
      setTimeout(() => setRequestActionMsg(''), 4000);
      setEditingRequestId(null);
    } catch (err) {
      console.error("Error saving request edits:", err);
      setRequestItemErrors(prev => ({
        ...prev,
        [requestId]: err.message || 'Failed to update song details.'
      }));
    } finally {
      setSavingEditReqId(null);
    }
  };

  const handleApproveRequest = async (request) => {
    setApprovingId(request.id);
    setRequestActionMsg('');
    setRequestItemErrors(prev => ({ ...prev, [request.id]: '' }));

    try {
      const providedUrl = (requestAudioInputs[request.id] !== undefined ? requestAudioInputs[request.id] : (request.audioUrl || '')).trim();
      const uploadedFile = requestAudioFiles[request.id] || null;

      // Validate that at least a YouTube link, streaming audio link, or uploaded audio file exists!
      if (!providedUrl && !uploadedFile) {
        setRequestItemErrors(prev => ({
          ...prev,
          [request.id]: '⚠️ Please provide a YouTube link or upload an audio file below before publishing.'
        }));
        setApprovingId(null);
        return;
      }

      const ytId = extractYouTubeId(providedUrl);
      const isYt = !!ytId;
      const chosenSections = Array.isArray(request.sections) && request.sections.length > 0 
        ? request.sections 
        : (request.genre ? request.genre.split(',').map(s => s.trim()) : ['Lo-Fi']);

      let finalAudioUrl = providedUrl;
      let finalCover = isYt 
        ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
        : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80';

      if (uploadedFile) {
        finalAudioUrl = URL.createObjectURL(uploadedFile);
      }

      const trackPayload = {
        id: `public-${Date.now()}`,
        title: request.title,
        artist: request.artist || 'Musicly Public',
        genre: chosenSections.join(', '),
        genres: chosenSections,
        language: request.language || 'English',
        duration: 240,
        cover: finalCover,
        audioUrl: finalAudioUrl,
        blob: uploadedFile || null,
        isYouTube: isYt,
        youtubeId: ytId || null,
        isPublic: true,
        requestedBy: request.userName || request.userEmail || null
      };

      await onPublishTrack(trackPayload, uploadedFile || null);
      await updateSongRequestStatus(request.id, 'approved', trackPayload.id, { fulfillmentType: 'uploaded' });

      setSongRequests(prev => prev.map(r => r.id === request.id ? { ...r, status: 'approved', publicTrackId: trackPayload.id, fulfillmentType: 'uploaded' } : r));
      const emailRes = await sendSongRequestNotificationEmail({ ...request, fulfillmentType: 'uploaded' }, user?.uid);
      playTingSound();
      if (emailRes.status === 'sent') {
        setRequestActionMsg(`Approved "${request.title}", published to Public Library, and emailed ${request.userEmail}!`);
      } else if (emailRes.status === 'skipped_anonymous') {
        setRequestActionMsg(`Approved "${request.title}" & notified in-app (anonymous listener — no email sent).`);
      } else if (emailRes.status === 'not_configured') {
        setRequestActionMsg(`Approved "${request.title}" & notified in-app! Configure Gmail Webhook in Song Requests to also send emails.`);
      } else {
        setRequestActionMsg(`Approved "${request.title}" and published to Public Library!`);
      }
      setTimeout(() => setRequestActionMsg(''), 5500);
    } catch (err) {
      console.error("Error approving song request:", err);
      setRequestItemErrors(prev => ({
        ...prev,
        [request.id]: err.message || 'Failed to approve and publish track.'
      }));
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectRequest = async (requestId) => {
    try {
      await updateSongRequestStatus(requestId, 'rejected');
      setSongRequests(prev => prev.map(r => r.id === requestId ? { ...r, status: 'rejected' } : r));
      playClickSound();
    } catch (err) {
      console.error("Error rejecting song request:", err);
    }
  };

  const handleMarkAlreadyUploaded = async (request) => {
    if (!request || request.status === 'approved') return;
    setMarkingUploadedId(request.id);
    try {
      await updateSongRequestStatus(request.id, 'approved', null, { fulfillmentType: 'already_uploaded' });
      setSongRequests(prev => prev.map(r => r.id === request.id ? { ...r, status: 'approved', fulfillmentType: 'already_uploaded' } : r));
      const emailRes = await sendSongRequestNotificationEmail({ ...request, fulfillmentType: 'already_uploaded' }, user?.uid);
      playTingSound();
      if (emailRes.status === 'sent') {
        setRequestActionMsg(`Marked "${request.title}" as already uploaded & emailed ${request.userEmail}!`);
      } else if (emailRes.status === 'skipped_anonymous') {
        setRequestActionMsg(`Marked "${request.title}" as already uploaded & notified in-app (anonymous listener — no email sent).`);
      } else if (emailRes.status === 'not_configured') {
        setRequestActionMsg(`Marked "${request.title}" as already uploaded & notified in-app! Configure Gmail Webhook above to also send emails.`);
      } else {
        setRequestActionMsg(`Marked "${request.title}" as already uploaded!`);
      }
      setTimeout(() => setRequestActionMsg(''), 5500);
    } catch (err) {
      console.error("Error marking song request as already uploaded:", err);
      setRequestItemErrors(prev => ({
        ...prev,
        [request.id]: err.message || 'Failed to mark as already uploaded.'
      }));
    } finally {
      setMarkingUploadedId(null);
    }
  };

  const handleDeleteRequest = async (requestId) => {
    try {
      await deleteSongRequest(requestId);
      setSongRequests(prev => prev.filter(r => r.id !== requestId));
      playClickSound();
    } catch (err) {
      console.error("Error deleting song request:", err);
    }
  };

  const handleSaveAdminNote = async (requestId) => {
    setSavingNoteId(requestId);
    const noteContent = adminNotesMap[requestId] !== undefined
      ? adminNotesMap[requestId]
      : (songRequests.find(r => r.id === requestId)?.adminNote || '');

    try {
      await updateSongRequestAdminNote(requestId, noteContent);
      setSongRequests(prev => prev.map(r => r.id === requestId ? { ...r, adminNote: noteContent } : r));
      setSavedNoteSuccessId(requestId);
      playTingSound();
      setTimeout(() => setSavedNoteSuccessId(null), 2500);
    } catch (err) {
      console.error("Error saving admin note:", err);
    } finally {
      setSavingNoteId(null);
    }
  };

  const toggleUploadSection = (sec) => {
    setIsManualSections(true);
    setSelectedSections(prev => 
      prev.includes(sec) ? prev.filter(s => s !== sec) : [...prev, sec]
    );
  };

  const handleLanguageSelect = (lang) => {
    setIsManualLanguage(true);
    setLanguage(prev => (prev === lang ? null : lang));
  };

  const toggleEditSection = (sec) => {
    setEditSections(prev => 
      prev.includes(sec) ? prev.filter(s => s !== sec) : [...prev, sec]
    );
  };

  const updateSongAuto = (currTitle, currArtist, extraContext = '') => {
    const combined = `${currTitle || ''} ${currArtist || ''} ${extraContext || ''}`.trim();
    if (!combined) return;

    if (!isManualLanguage) {
      const detected = detectSongLanguage(currTitle, currArtist, extraContext);
      if (detected) {
        setLanguage(detected);
      }
    }
    if (!isManualSections) {
      const detectedSecs = detectSongSections(currTitle, currArtist, 'All');
      if (detectedSecs && detectedSecs.length > 0) {
        setSelectedSections(detectedSecs);
      }
    }
  };

  const handleAudioUrlChange = async (val) => {
    setAudioUrl(val);
    const ytId = extractYouTubeId(val);
    if (ytId) {
      setIsLoadingYtMeta(true);
      try {
        const meta = await fetchYouTubeMetadata(ytId);
        if (meta && meta.title) {
          setTitle(meta.title);
          setArtist(meta.artist || 'Musicly Public');
          updateSongAuto(meta.title, meta.artist, meta.rawTitle);
        }
      } catch (err) {
        console.warn("YouTube metadata fetch error:", err);
      } finally {
        setIsLoadingYtMeta(false);
      }
    }
  };

  const processFile = (file) => {
    if (!file) return;
    setFileObject(file);
    const { title: parsedTitle, artist: parsedArtist } = parseAudioFilename(file.name);
    setTitle(parsedTitle);
    setArtist(parsedArtist || 'Musicly Artist');
    updateSongAuto(parsedTitle, parsedArtist, file.name);

    try {
      const tempAudio = new Audio();
      const objectUrl = URL.createObjectURL(file);
      tempAudio.src = objectUrl;
      tempAudio.addEventListener('loadedmetadata', () => {
        if (tempAudio.duration && !isNaN(tempAudio.duration)) {
          setDuration(Math.round(tempAudio.duration));
        }
      });
    } catch (e) {}
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    processFile(file);
  };

  const resetUploadForm = () => {
    setTitle('');
    setArtist('');
    setAudioUrl('');
    setFileObject(null);
    setSelectedSections([]);
    setLanguage(null);
    setIsManualSections(false);
    setIsManualLanguage(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setActiveTab('list');
  };

  const handlePublishSubmit = async (e) => {
    e.preventDefault();
    setUploadError('');
    setUploadSuccess('');
    setIsSubmitting(true);

    try {
      let rawUrl = audioUrl.trim();
      let finalAudioUrl = fileObject ? URL.createObjectURL(fileObject) : rawUrl;
      const ytId = extractYouTubeId(rawUrl) || extractYouTubeId(finalAudioUrl);
      const isYt = !!ytId;

      if (!fileObject && !rawUrl) {
        throw new Error("Please provide either a streaming/YouTube URL or upload an audio file.");
      }

      const chosenSections = selectedSections.length > 0 ? selectedSections : ['Lo-Fi'];
      const finalTitle = title.trim() || (isYt ? 'Public YouTube Song' : (fileObject ? fileObject.name : 'Public Track'));
      const finalArtist = artist.trim() || 'Unknown';

      const trackPayload = {
        id: `public-${Date.now()}`,
        title: finalTitle,
        artist: finalArtist,
        genre: chosenSections.join(', '),
        genres: chosenSections,
        language: language || 'English',
        duration: duration || (isYt ? 240 : 180),
        cover: isYt 
          ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
          : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
        audioUrl: isYt ? `https://www.youtube.com/watch?v=${ytId}` : finalAudioUrl,
        isYouTube: isYt,
        youtubeId: ytId || null,
        isPublic: true
      };

      await onPublishTrack(trackPayload, fileObject);

      playTingSound();
      setUploadSuccess(`"${finalTitle}" published successfully to Musicly Public Library!`);
      // Reset form
      setTitle('');
      setArtist('');
      setAudioUrl('');
      setFileObject(null);
      setSelectedSections([]);
      setLanguage(null);
      setIsManualSections(false);
      setIsManualLanguage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => {
        setActiveTab('list');
        setUploadSuccess('');
      }, 1500);
    } catch (err) {
      setUploadError(err.message || "Failed to publish public track.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEditTrack = (track) => {
    setEditingTrack(track);
    setEditTitle(track.title || '');
    setEditArtist(track.artist || '');

    const detectedLang = (track.language && track.language !== 'English')
      ? track.language
      : detectSongLanguage(track.title, track.artist, `${track.rawTitle || ''}`);

    let sections = Array.isArray(track.genres) && track.genres.length > 0 ? track.genres : [track.genre || ''];
    sections = sections.filter(Boolean);
    if (sections.length === 0 || (sections.length === 1 && sections[0] === 'Lo-Fi' && !/\blofi\b|\blo-fi\b/i.test(`${track.title} ${track.artist}`))) {
      sections = detectSongSections(track.title, track.artist, 'All');
    }

    setEditSections(sections.length > 0 ? sections : ['Indie']);
    setEditLanguage(detectedLang || 'English');
    setEditAudioUrl(track.audioUrl || (track.youtubeId ? `https://www.youtube.com/watch?v=${track.youtubeId}` : ''));
    setEditFileObject(null);
    setEditFileError('');
  };

  const handleSaveEdit = async () => {
    if (!editingTrack || isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      const chosen = editSections.length > 0 ? editSections : ['Lo-Fi'];
      const rawUrl = (editAudioUrl || '').trim();
      let finalAudioUrl = editingTrack.audioUrl;
      let finalBlob = editingTrack.blob || null;
      let isYt = editingTrack.isYouTube !== undefined ? editingTrack.isYouTube : true;
      let ytId = editingTrack.youtubeId;
      let finalCover = editingTrack.cover;

      if (editFileObject) {
        finalBlob = editFileObject;
        finalAudioUrl = URL.createObjectURL(editFileObject);
        isYt = false;
        ytId = null;
      } else if (rawUrl && rawUrl !== editingTrack.audioUrl) {
        const extractedId = extractYouTubeId(rawUrl);
        if (extractedId) {
          isYt = true;
          ytId = extractedId;
          finalAudioUrl = `https://www.youtube.com/watch?v=${extractedId}`;
          finalCover = `https://img.youtube.com/vi/${extractedId}/hqdefault.jpg`;
          finalBlob = null;
        } else {
          isYt = false;
          ytId = null;
          finalAudioUrl = rawUrl;
        }
      }

      if (editingTrack.isNewStreamTrack) {
        const streamItem = editingTrack.originalStreamItem || editingTrack;
        setAddingTrackId(streamItem.id);
        const trackPayload = {
          id: `public-${Date.now()}`,
          title: editTitle.trim() || streamItem.title,
          artist: editArtist.trim() || 'Unknown',
          genre: chosen.join(', '),
          genres: chosen,
          language: editLanguage || 'English',
          duration: streamItem.duration || 240,
          cover: finalCover || streamItem.cover || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : ''),
          audioUrl: finalAudioUrl || streamItem.audioUrl || (ytId ? `https://www.youtube.com/watch?v=${ytId}` : ''),
          isYouTube: isYt,
          youtubeId: ytId || streamItem.youtubeId,
          isPublic: true,
          requestedBy: 'Live Stream AI Agent'
        };

        await onPublishTrack(trackPayload, finalBlob);
        playTingSound();
        setAddedTrackIds(prev => new Set(prev).add(streamItem.id));
        setAgentToast(`Added "${trackPayload.title}" to Musicly Public Library!`);
        setTimeout(() => setAgentToast(''), 4500);
        setEditingTrack(null);
        setAddingTrackId(null);
        return;
      }

      await onUpdateTrack(editingTrack.id, {
        title: editTitle.trim() || editingTrack.title,
        artist: editArtist.trim() || 'Unknown',
        genres: chosen,
        genre: chosen.join(', '),
        language: editLanguage,
        audioUrl: finalAudioUrl,
        blob: finalBlob,
        isYouTube: isYt,
        youtubeId: ytId,
        cover: finalCover
      });
      playTingSound();
      setEditingTrack(null);
    } catch (err) {
      alert(err.message || "Failed to update track");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async (trackId, trackTitle) => {
    if (window.confirm(`Are you sure you want to permanently delete "${trackTitle}" from the Musicly Public Library? It will be removed for all users worldwide.`)) {
      try {
        await onDeleteTrack(trackId);
        playClickSound();
      } catch (err) {
        alert(err.message || "Failed to delete track");
      }
    }
  };

  const handleAddSceneSubmit = async (e) => {
    e.preventDefault();
    if (!sceneName.trim()) {
      setSceneError('Please enter a room theme name');
      return;
    }
    if (!sceneImage.trim()) {
      setSceneError('Please enter an image URL or upload an image file');
      return;
    }

    setSceneSubmitting(true);
    setSceneError('');
    setSceneSuccess('');

    try {
      if (onAddScene) {
        await onAddScene({
          name: sceneName.trim(),
          image: sceneImage.trim(),
          desc: sceneDesc.trim() || 'Custom room theme',
          primaryColor: themePalette?.primaryColor || '#3b82f6',
          secondaryColor: themePalette?.secondaryColor || '#60a5fa',
          glowColor: themePalette?.glowColor || 'rgba(59, 130, 246, 0.45)',
          isTheme: true,
          isInteractive: false,
          interactiveHotspots: []
        });
      }
      playTingSound();
      setSceneSuccess(`🎉 Room theme "${sceneName.trim()}" published & added to room scenes!`);
      setSceneName('');
      setSceneImage('');
      setSceneDesc('');
      setThemePalette(null);
    } catch (err) {
      setSceneError(err.message || 'Failed to publish room theme');
    } finally {
      setSceneSubmitting(false);
    }
  };

  const handleSceneFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSceneError('Please select a valid image file (JPG, PNG, WebP)');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (loadEvt) => {
      const dataUrl = loadEvt.target.result;
      setSceneImage(dataUrl);
      setSceneError('');
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      const titleName = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
      if (!sceneName) {
        setSceneName(titleName);
      }

      // Automatically extract vibrant theme colors from uploaded image
      try {
        const palette = await extractPaletteFromImage(dataUrl);
        setThemePalette(palette);
      } catch (err) {}
      playTingSound();
    };
    reader.readAsDataURL(file);
  };

  // 🎵 Public Playlists Management Handlers
  const handleCreatePublicPlaylist = async (e) => {
    e?.preventDefault?.();
    if (!newPlTitle.trim()) return;
    try {
      const allAvailableTracks = [...publicTracks, ...(allTracks || [])];
      const cover = newPlSelectedTrackIds.length > 0
        ? (allAvailableTracks.find(t => t.id === newPlSelectedTrackIds[0])?.cover)
        : null;

      await onPublishPublicPlaylist?.({
        title: newPlTitle.trim(),
        trackIds: newPlSelectedTrackIds,
        image: cover,
        language: newPlLang || 'All'
      });
      setIsCreatingPl(false);
      setNewPlTitle('');
      setNewPlLang('All');
      setNewPlSelectedTrackIds([]);
      playTingSound();
    } catch (err) {
      alert(err.message || "Failed to create public playlist");
    }
  };

  const handleUpdatePlaylistLanguage = async (playlistId, newLanguage) => {
    try {
      await onUpdatePublicPlaylist?.(playlistId, { language: newLanguage });
      playClickSound('light');
    } catch (err) {
      alert(err.message || "Failed to update playlist language");
    }
  };

  const handleToggleSongInPublicPlaylist = async (playlist, trackId) => {
    try {
      const currentIds = Array.isArray(playlist.trackIds) ? playlist.trackIds : [];
      const newIds = currentIds.includes(trackId)
        ? currentIds.filter(id => id !== trackId)
        : [...currentIds, trackId];

      await onUpdatePublicPlaylist?.(playlist.id, { trackIds: newIds });
      playClickSound('light');
    } catch (err) {
      alert(err.message || "Failed to update playlist songs");
    }
  };

  return (
    <div className="modal-overlay admin-modal-overlay" onClick={onClose}>
      <div className="glass-modal-panel admin-dashboard-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="admin-modal-header">
          <div className="admin-title-badge-group">
            <div className="admin-shield-icon-wrapper">
              <Crown size={22} className="admin-crown-icon" />
            </div>
            <div>
              <div className="admin-title-row">
                <h3>Musicly Public Library</h3>
                <span className="admin-status-badge">
                  <ShieldCheck size={13} /> {isAdmin ? 'Verified Admin' : 'Admin Portal'}
                </span>
              </div>
              <p className="admin-subtitle">
                Official public songs published here are streamed by all visitors worldwide.
              </p>
            </div>
          </div>
          <button className="glass-close-btn bookmark-close-btn" onClick={onClose} title="Close" aria-label="Close">
            <X size={17} />
          </button>
        </div>

        {/* Dashboard Navigation Tabs */}
        <div className="admin-nav-tabs">
          <button 
            className={`admin-nav-btn ${activeTab === 'list' ? 'active' : ''}`}
            onClick={() => setActiveTab('list')}
          >
            <Music size={15} /> Public Directory ({publicTracks.length})
          </button>
          <button 
            className={`admin-nav-btn ${activeTab === 'upload' ? 'active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            <Upload size={15} /> Publish New Song
          </button>
          <button 
            className={`admin-nav-btn ${activeTab === 'scenes' ? 'active' : ''}`}
            onClick={() => setActiveTab('scenes')}
          >
            <Sparkles size={15} /> Room Themes ({customScenes.length})
          </button>
          <button 
            className={`admin-nav-btn ${activeTab === 'playlists' ? 'active' : ''}`}
            onClick={() => setActiveTab('playlists')}
          >
            <ListMusic size={15} /> Playlists ({publicPlaylists.length})
          </button>
          <button 
            className={`admin-nav-btn ${activeTab === 'wallpapers' ? 'active' : ''}`}
            onClick={() => setActiveTab('wallpapers')}
          >
            <ImageIcon size={15} /> Studio Wallpapers ({studioBackgrounds.length})
          </button>
          <button 
            className={`admin-nav-btn ${activeTab === 'requests' ? 'active' : ''}`}
            onClick={() => setActiveTab('requests')}
          >
            <Radio size={15} /> Song Requests {pendingRequestsCount > 0 && <span className="admin-requests-badge">{pendingRequestsCount}</span>}
          </button>
          <button 
            className={`admin-nav-btn ${activeTab === 'feedback' ? 'active' : ''}`}
            onClick={() => setActiveTab('feedback')}
          >
            <Star size={15} /> Feedback ({feedbacks.length})
          </button>
          <button 
            className={`admin-nav-btn ${activeTab === 'voices' ? 'active' : ''}`}
            onClick={() => setActiveTab('voices')}
          >
            <Mic size={15} /> Voice AI Personas ({voiceList.length})
          </button>
          {onOpenAirAiDashboard && (
            <button 
              type="button"
              className="admin-nav-btn air-ai-tab-link"
              onClick={() => {
                onClose();
                onOpenAirAiDashboard();
              }}
              style={{ color: '#38bdf8' }}
              title="Open Musicly Air AI Model Analytics & Metrics"
            >
              <Activity size={15} /> Air AI Model Analytics
            </button>
          )}
        </div>

        {/* TAB 1: Public Directory */}
        {activeTab === 'list' && (
          <div className="admin-tab-content">
            <div className="admin-search-and-stats">
              <div className="admin-search-bar">
                <Search size={15} />
                <input 
                  type="text" 
                  placeholder={
                    isLiveAgentActive 
                      ? "Search YouTube audio streams (e.g. Coldplay, Kesariya, Lo-Fi, Arijit)..." 
                      : "Filter public tracks..."
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {isLiveAgentActive && (
                  <button
                    type="button"
                    className="admin-clear-search-btn"
                    onClick={() => setLiveSearchNonce((n) => n + 1)}
                    style={{ color: '#c084fc', opacity: isLoadingLiveStreams ? 0.9 : 0.75 }}
                    title={isLoadingLiveStreams ? 'Scanning YouTube...' : 'Refresh YouTube search results'}
                    aria-label="Refresh YouTube search results"
                  >
                    <RefreshCw size={13} className={isLoadingLiveStreams ? 'spin-slow' : ''} />
                  </button>
                )}
                {searchQuery && (
                  <button 
                    type="button" 
                    className="admin-clear-search-btn" 
                    onClick={() => setSearchQuery('')}
                    title="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* 🔴 LIVE STREAM AI AGENT ICON BUTTON */}
              <button 
                type="button"
                className={`admin-ai-stream-agent-btn ${isLiveAgentActive ? 'is-active' : ''}`}
                onClick={() => setIsLiveAgentActive(prev => !prev)}
                title={isLiveAgentActive ? "Live Stream AI Agent (Active) - Click to deactivate" : "Live Stream AI Agent - Search YouTube live audio & import tracks"}
                aria-label="Live Stream AI Agent"
              >
                <span className="live-stream-radar-dot" />
                <Radio size={16} className="live-stream-radio-icon" />
              </button>

              <button 
                className="admin-quick-add-btn"
                onClick={() => setActiveTab('upload')}
              >
                <Plus size={14} /> Add Public Track
              </button>
            </div>

            {/* Notification Toast for Live Stream AI Agent Actions */}
            {agentToast && (
              <div className="admin-ai-agent-toast">
                <Check size={14} className="ai-toast-check-icon" />
                <span>{agentToast}</span>
              </div>
            )}

            {/* VIEW MODE A: Live Stream AI Agent Active */}
            {isLiveAgentActive ? (
              <div className="admin-ai-agent-deck">
                {/* Quick Stream Preset Filters */}
                <div className="admin-ai-presets-row">
                  <span className="ai-presets-label">Prompt Presets:</span>
                  {[
                    { label: '🔥 Trending Live', q: 'live music radio stream' },
                    { label: '📚 24/7 Lofi Girl', q: 'lofi hip hop radio beats to relax study to' },
                    { label: '☕ Rainy Cafe & Jazz', q: 'coffee shop jazz radio warm rain' },
                    { label: '🌙 Midnight Hindi Lo-Fi', q: 'hindi lofi chill beats live' },
                    { label: '🌌 Synthwave Chill', q: 'synthwave radio retro beats live' },
                    { label: '🎸 Live Concerts', q: 'live concert acoustic set audio' },
                    { label: '🌧️ Sleep Waves', q: 'deep sleep rain sound ambient music' }
                  ].map(preset => (
                    <button
                      key={preset.label}
                      type="button"
                      className={`ai-preset-chip ${searchQuery === preset.q ? 'active' : ''}`}
                      onClick={() => setSearchQuery(preset.q)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Live Stream Recommendations List */}
                <div className="admin-tracks-scroll-area">
                  {displayedStreams.length === 0 ? (
                    isLoadingLiveStreams ? (
                      <div className="admin-empty-state">
                        <RefreshCw size={36} className="spin-slow" style={{ opacity: 0.6, color: '#c084fc' }} />
                        <p>Searching YouTube audio streams for "{searchQuery}"...</p>
                      </div>
                    ) : (
                      <div className="admin-empty-state">
                        <Radio size={36} style={{ opacity: 0.4 }} />
                        <p>No streams found for "{searchQuery}". Try searching for another artist or song.</p>
                      </div>
                    )
                  ) : (
                    <div className="admin-streams-list">
                      {displayedStreams.map(item => {
                        const isCurrent = currentTrackId === item.id;
                        const isTrackPlaying = isCurrent && isPlaying;
                        const isAdded = addedTrackIds.has(item.id) || publicTracks.some(pt => pt.youtubeId === item.youtubeId);
                        const isAdding = addingTrackId === item.id;

                        return (
                          <div 
                            key={item.id} 
                            className={`admin-stream-card ${isCurrent ? 'active' : ''} ${isTrackPlaying ? 'playing' : ''}`}
                            onClick={() => handlePlayLiveStreamAudio(item)}
                            title={isTrackPlaying ? `Pause audio stream "${item.title}"` : `Play pure audio stream "${item.title}"`}
                          >
                            <div className="admin-stream-cover-wrap">
                              <img src={item.cover} alt={item.title} className="admin-stream-cover" loading="lazy" />
                              <div className="admin-stream-live-pill">
                                {item.isLive ? 'LIVE' : (item.durationText || 'AUDIO')}
                              </div>
                              <button 
                                type="button"
                                className="admin-stream-play-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePlayLiveStreamAudio(item);
                                }}
                                title={isTrackPlaying ? "Pause audio" : "Play pure audio stream"}
                              >
                                {isTrackPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                              </button>
                            </div>

                            <div className="admin-stream-info">
                              <div className="admin-stream-title-row">
                                <span className="admin-stream-title">{item.title}</span>
                                <span className="admin-audio-only-pill" title="Audio Only">🎧</span>
                              </div>
                              <p className="admin-stream-artist">{item.artist}</p>
                              <div className="admin-stream-chips">
                                {item.isTopMatch && (
                                  <span className="admin-chip top-match-chip" title="Top Match">⭐</span>
                                )}
                                <span className="admin-chip genre">{item.genre || 'Lo-Fi'}</span>
                                <span className="admin-chip lang">{item.language || 'English'}</span>
                                {item.isLive && <span className="admin-chip live-broadcast-chip">Live Broadcast</span>}
                              </div>
                            </div>

                            {isCurrent && !item.isLive && (playbackDuration > 0 || item.durationSeconds > 0) && (() => {
                              const totalDur = playbackDuration > 0 ? playbackDuration : (item.durationSeconds || 0);
                              const pct = totalDur > 0 ? Math.min(100, Math.max(0, (currentTime / totalDur) * 100)) : 0;
                              const fmt = (s) => {
                                if (!s || isNaN(s) || !isFinite(s)) return '0:00';
                                const m = Math.floor(s / 60);
                                const sec = Math.floor(s % 60);
                                return `${m}:${sec < 10 ? '0' : ''}${sec}`;
                              };
                              const seekAtPointer = (e) => {
                                if (!onSeek || totalDur <= 0) return;
                                const rect = e.currentTarget.getBoundingClientRect();
                                const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
                                onSeek(ratio * totalDur);
                              };
                              return (
                                <div
                                  className="admin-stream-scrubber"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <span className="admin-stream-time">{fmt(currentTime)}</span>
                                  <div
                                    className="admin-stream-scrub-hit"
                                    onPointerDown={(e) => {
                                      e.stopPropagation();
                                      e.currentTarget.setPointerCapture(e.pointerId);
                                      e.currentTarget.dataset.dragging = '1';
                                      seekAtPointer(e);
                                    }}
                                    onPointerMove={(e) => {
                                      if (e.currentTarget.dataset.dragging !== '1') return;
                                      e.stopPropagation();
                                      seekAtPointer(e);
                                    }}
                                    onPointerUp={(e) => {
                                      if (e.currentTarget.dataset.dragging === '1') {
                                        e.stopPropagation();
                                        delete e.currentTarget.dataset.dragging;
                                        try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
                                      }
                                    }}
                                    onPointerCancel={(e) => {
                                      delete e.currentTarget.dataset.dragging;
                                    }}
                                    title="Click or drag to seek"
                                  >
                                    <div className="admin-stream-scrub-track">
                                      <div className="admin-stream-scrub-fill" style={{ width: `${pct}%` }} />
                                    </div>
                                  </div>
                                  <span className="admin-stream-time">{fmt(totalDur)}</span>
                                </div>
                              );
                            })()}

                            <div className="admin-stream-actions" onClick={(e) => e.stopPropagation()}>
                              <button 
                                type="button" 
                                className={`admin-stream-add-btn ${isAdded ? 'is-added' : ''}`}
                                disabled={isAdding}
                                onClick={() => {
                                  if (isAdded) {
                                    const existing = publicTracks.find(pt => pt.youtubeId === item.youtubeId || pt.id === item.id);
                                    if (existing) {
                                      startEditTrack(existing);
                                    } else {
                                      handleAddLiveStreamToLibrary(item);
                                    }
                                  } else {
                                    handleAddLiveStreamToLibrary(item);
                                  }
                                }}
                                title={isAdded ? "Already in library — click to edit metadata & genres" : "Edit metadata and add to Musicly Public Library"}
                              >
                                {isAdded ? (
                                  <>
                                    <Check size={13} />
                                    <span>In Library</span>
                                  </>
                                ) : isAdding ? (
                                  <>
                                    <RefreshCw size={13} className="spin-slow" />
                                    <span>Adding...</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus size={13} />
                                    <span>Add to Library</span>
                                  </>
                                )}
                              </button>
                              {isAdded && (
                                <button
                                  type="button"
                                  className="admin-action-icon-btn edit"
                                  style={{ marginLeft: 6 }}
                                  onClick={() => {
                                    const existing = publicTracks.find(pt => pt.youtubeId === item.youtubeId || pt.id === item.id);
                                    if (existing) {
                                      startEditTrack(existing);
                                    } else {
                                      handleAddLiveStreamToLibrary(item);
                                    }
                                  }}
                                  title="Edit genres & track details"
                                >
                                  <Edit3 size={14} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* VIEW MODE B: Standard Musicly Public Directory */
              <div className="admin-tracks-scroll-area">
                {filteredPublicTracks.length === 0 ? (
                  <div className="admin-empty-state">
                    <Music size={36} style={{ opacity: 0.4 }} />
                    <p>No public songs found.</p>
                    <button className="admin-publish-action-btn" onClick={() => setActiveTab('upload')}>
                      Publish First Song
                    </button>
                  </div>
                ) : (
                  <div className="admin-tracks-list">
                    {filteredPublicTracks.map(track => {
                      const isCurrent = currentTrackId === track.id;
                      const isTrackPlaying = isCurrent && isPlaying;
                      return (
                        <div 
                          key={track.id} 
                          className={`admin-track-card ${isCurrent ? 'active' : ''} ${isTrackPlaying ? 'playing' : ''}`}
                          onClick={() => onPlayTrack(track)}
                          title={isTrackPlaying ? `Click anywhere to pause "${track.title}"` : `Click anywhere to play "${track.title}"`}
                        >
                          <div className="admin-track-cover-wrap">
                            <img src={track.cover} alt={track.title} className="admin-track-cover" />
                            <button 
                              type="button"
                              className="admin-track-play-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPlayTrack(track);
                              }}
                              title={isTrackPlaying ? "Pause" : "Play preview"}
                            >
                              {isTrackPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                            </button>
                          </div>

                          <div className="admin-track-info">
                            <div className="admin-track-header-row">
                              <span className="admin-track-title">{track.title}</span>
                              <span className="admin-public-badge">Public</span>
                            </div>
                            <p className="admin-track-artist">{track.artist}</p>
                            <div className="admin-track-meta-chips">
                              <span className="admin-chip genre">{track.genre}</span>
                              <span className="admin-chip lang">{track.language || 'English'}</span>
                              <span className="admin-chip type">
                                {track.isYouTube ? 'YouTube Stream' : 'Direct Audio'}
                              </span>
                            </div>
                          </div>

                          <div className="admin-track-actions" onClick={(e) => e.stopPropagation()}>
                            <button 
                              type="button"
                              className="admin-action-icon-btn edit"
                              onClick={(e) => {
                                e.stopPropagation();
                                startEditTrack(track);
                              }}
                              title="Edit metadata"
                            >
                              <Edit3 size={15} />
                            </button>
                            <button 
                              type="button" 
                              className="admin-action-icon-btn delete"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(track.id, track.title);
                              }}
                              title="Delete from public library"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Upload / Publish Form */}
        {activeTab === 'upload' && (
          <form className="admin-tab-content admin-upload-form" onSubmit={handlePublishSubmit}>
            {uploadError && (
              <div className="admin-alert error">
                <AlertCircle size={16} /> {uploadError}
              </div>
            )}
            {uploadSuccess && (
              <div className="admin-alert success">
                <Check size={16} /> {uploadSuccess}
              </div>
            )}

            <div className="admin-form-grid">
              <div className="admin-form-group">
                <label>Song Title *</label>
                <input 
                  type="text"
                  placeholder="e.g. Midnight Horizon"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="admin-form-group">
                <label>Artist / Publisher Name *</label>
                <input 
                  type="text"
                  placeholder="e.g. Musicly Records / Synth Collective"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="admin-form-group">
              <label>YouTube Link or Streaming Audio URL</label>
              <div className="admin-input-wrapper">
                <input 
                  type="text"
                  placeholder="https://www.youtube.com/watch?v=... or https://.../audio.mp3"
                  value={audioUrl}
                  onChange={(e) => handleAudioUrlChange(e.target.value)}
                  style={{ paddingRight: isLoadingYtMeta ? '135px' : '16px' }}
                />
                {isLoadingYtMeta && (
                  <div style={{ 
                    position: 'absolute', 
                    right: '12px', 
                    top: '50%', 
                    transform: 'translateY(-50%)', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '6px', 
                    color: '#ffd166', 
                    fontSize: '0.8rem',
                    pointerEvents: 'none'
                  }}>
                    <RefreshCw size={14} className="spin-icon" />
                    <span>Auto-detecting...</span>
                  </div>
                )}
              </div>
              <span className="admin-form-hint">Paste any YouTube URL or streaming link to stream directly.</span>
            </div>

            <div className="admin-divider-text">
              <span>OR UPLOAD AUDIO FILE</span>
            </div>

            <div 
              className={`admin-file-upload-box ${isDragOver ? 'drag-over' : ''} ${fileObject ? 'file-selected' : ''}`} 
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  processFile(e.dataTransfer.files[0]);
                }
              }}
            >
              <FileAudio size={28} />
              <p>
                {fileObject ? fileObject.name : "Click to select or drag MP3, WAV, FLAC, or OGG file"}
              </p>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept="audio/*" 
                style={{ display: 'none' }} 
              />
            </div>

            <div className="admin-form-group">
              <label>Genre / Section Categorization (Select all that apply)</label>
              <div className="admin-chips-picker">
                {Array.from(new Set([...getAvailableSections(language), ...selectedSections])).map(sec => {
                  const isSel = selectedSections.includes(sec);
                  return (
                    <button 
                      key={sec}
                      type="button"
                      className={`admin-picker-chip ${isSel ? 'selected' : ''}`}
                      onClick={() => toggleUploadSection(sec)}
                    >
                      {isSel && <Check size={12} />} {sec}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="admin-form-group">
              <label>Language</label>
              <div className="admin-chips-picker">
                {AVAILABLE_LANGUAGES.map(lang => (
                  <button 
                    key={lang}
                    type="button"
                    className={`admin-picker-chip ${language === lang ? 'selected' : ''}`}
                    onClick={() => handleLanguageSelect(lang)}
                  >
                    {language === lang && <Check size={12} />} {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="admin-form-footer">
              <button 
                type="button" 
                className="admin-cancel-btn" 
                onClick={resetUploadForm}
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="admin-publish-action-btn"
                disabled={isSubmitting}
              >
                <Upload size={16} /> {isSubmitting ? 'Publishing...' : 'Publish to Public Library'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: Room Themes & Scenes */}
        {activeTab === 'scenes' && (
          <div className="admin-tab-content admin-scenes-tab">
            <div className="admin-scenes-intro">
              <div className="status-indicator-header">
                <Palette size={24} style={{ color: '#ffd166' }} />
                <div>
                  <h4>Musicly Room Themes & Backdrops</h4>
                  <p>Publish custom visual environments and atmospheres visible to all visitors worldwide</p>
                </div>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {onResetWebappTheme && (
                    <button
                      type="button"
                      className="admin-reset-theme-btn"
                      onClick={() => {
                        onResetWebappTheme();
                        playClickSound();
                      }}
                      title="Reset WebApp colors back to default Musicly gold/amber"
                    >
                      <RefreshCw size={12} /> Reset Colors
                    </button>
                  )}
                  <span className="badge-pill granted">
                    {customScenes.length} Custom {customScenes.length === 1 ? 'Theme' : 'Themes'}
                  </span>
                </div>
              </div>
            </div>

            <div className="admin-scenes-builder-layout">
              {/* Form to add a new scene */}
              <form className="admin-scene-form-card" onSubmit={handleAddSceneSubmit}>
                <div className="admin-scene-form-header">
                  <h5>Add & Publish Room Theme</h5>
                  <span className="admin-form-hint">Upload any image file or enter an image URL</span>
                </div>

                {sceneError && (
                  <div className="admin-alert error">
                    <AlertCircle size={15} /> {sceneError}
                  </div>
                )}
                {sceneSuccess && (
                  <div className="admin-alert success">
                    <Check size={15} /> {sceneSuccess}
                  </div>
                )}

                {/* Quick Presets */}
                <div className="admin-theme-presets-wrap">
                  <label className="admin-preset-label">1-Click Aesthetic Presets:</label>
                  <div className="admin-presets-row">
                    {PRESET_THEMES.map(pr => (
                      <button
                        key={pr.name}
                        type="button"
                        className="admin-preset-chip"
                        onClick={() => {
                          setSceneName(pr.name);
                          setSceneImage(pr.image);
                          setSceneDesc(pr.desc);
                          setSceneError('');
                          extractPaletteFromImage(pr.image).then(pal => setThemePalette(pal)).catch(() => {});
                        }}
                        title={`Load "${pr.name}"`}
                      >
                        {pr.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="admin-form-group">
                  <label>Theme Title *</label>
                  <input
                    type="text"
                    placeholder="e.g. Spider-Man City Lights"
                    value={sceneName}
                    onChange={(e) => setSceneName(e.target.value)}
                    required
                  />
                </div>

                <div className="admin-form-group">
                  <label>Upload Image File or Enter URL *</label>
                  <div className="admin-input-file-combo">
                    <input
                      type="url"
                      placeholder="https://images.unsplash.com/... or direct image link"
                      value={sceneImage.startsWith('data:') ? '[Uploaded Custom Image File]' : sceneImage}
                      onChange={(e) => {
                        const url = e.target.value;
                        setSceneImage(url);
                        if (url && url.startsWith('http')) {
                          extractPaletteFromImage(url).then(pal => setThemePalette(pal)).catch(() => {});
                        }
                      }}
                    />
                    <input
                      type="file"
                      ref={sceneFileInputRef}
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleSceneFileUpload}
                    />
                    <button
                      type="button"
                      className="admin-secondary-file-btn"
                      onClick={() => sceneFileInputRef.current?.click()}
                      title="Upload local JPG / PNG / WebP image"
                    >
                      <Upload size={14} /> Upload Image
                    </button>
                  </div>
                </div>

                {/* Extracted Theme Colors */}
                {themePalette && (
                  <div className="admin-form-group">
                    <label>Auto-Extracted Theme Colors</label>
                    <div className="ai-palette-preview" style={{ marginTop: '4px' }}>
                      <span className="palette-label">Palette:</span>
                      <span className="color-swatch" style={{ background: themePalette.primaryColor }} title={`Primary Accent: ${themePalette.primaryColor}`} />
                      <span className="color-swatch" style={{ background: themePalette.secondaryColor }} title={`Secondary Accent: ${themePalette.secondaryColor}`} />
                      <span className="color-swatch" style={{ background: themePalette.glowColor }} title="Ambient Glow" />
                      <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', marginLeft: '6px' }}>Matches your image</span>
                    </div>
                  </div>
                )}

                <div className="admin-form-group">
                  <label>Atmosphere & Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Neon city skyline, quiet night & deep ambient vibes"
                    value={sceneDesc}
                    onChange={(e) => setSceneDesc(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="admin-publish-action-btn"
                  disabled={sceneSubmitting}
                >
                  <Sparkles size={16} /> {sceneSubmitting ? 'Publishing Theme...' : 'Publish Room Theme'}
                </button>
              </form>

              {/* Live Card Preview */}
              <div className="admin-scene-preview-box">
                <label className="admin-preview-label">Live Theme Preview</label>
                <div className="scene-card admin-live-preview-card">
                  <div className="scene-thumb-wrapper">
                    <img
                      src={sceneImage || '/assets/images/cozy_bedroom.jpg'}
                      alt="Theme Preview"
                      className="scene-thumb-img"
                      onError={(e) => { e.target.src = '/assets/images/cozy_bedroom.jpg'; }}
                    />
                    <div className="scene-preview-live-tag">
                      <Sparkles size={11} /> Preview
                    </div>
                  </div>
                  <div className="scene-card-info">
                    <h5>{sceneName || 'Custom Atmosphere'}</h5>
                    <p>{sceneDesc || 'Uploaded room background theme'}</p>
                  </div>

                  {sceneImage && (
                    <div className="admin-preview-action-row" style={{ marginTop: '12px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {onApplyWebappTheme && (
                        <button
                          type="button"
                          className="ai-btn-apply-webapp"
                          onClick={() => {
                            const pal = themePalette || { primaryColor: '#3b82f6', secondaryColor: '#60a5fa', glowColor: 'rgba(59, 130, 246, 0.45)' };
                            onApplyWebappTheme(pal);
                            if (onSelectScene) {
                              onSelectScene({
                                id: 'custom_preview',
                                name: sceneName || 'Custom Theme',
                                image: sceneImage,
                                desc: sceneDesc,
                                primaryColor: pal.primaryColor,
                                secondaryColor: pal.secondaryColor,
                                glowColor: pal.glowColor,
                                isTheme: true
                              });
                            }
                            playTingSound();
                            setSceneSuccess('✨ Applied theme to the whole webapp!');
                          }}
                        >
                          <Palette size={14} /> Apply to WebApp
                        </button>
                      )}
                      {onSelectScene && (
                        <button
                          type="button"
                          className="ai-btn-apply-bg"
                          onClick={() => {
                            const pal = themePalette || { primaryColor: '#3b82f6', secondaryColor: '#60a5fa', glowColor: 'rgba(59, 130, 246, 0.45)' };
                            onSelectScene({
                              id: 'custom_preview',
                              name: sceneName || 'Custom Theme',
                              image: sceneImage,
                              desc: sceneDesc,
                              primaryColor: pal.primaryColor,
                              secondaryColor: pal.secondaryColor,
                              glowColor: pal.glowColor,
                              isTheme: true
                            });
                            playClickSound();
                            setSceneSuccess('🖼️ Set as active background scene!');
                          }}
                        >
                          <ImageIcon size={14} /> Set as Background
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Custom Scenes List */}
            <div className="admin-custom-scenes-directory">
              <div className="admin-scenes-dir-header">
                <h5>Published Custom Themes ({customScenes.length})</h5>
                <span className="admin-scenes-dir-sub">All visitors can select these backdrops from Room Themes</span>
              </div>

              {customScenes.length === 0 ? (
                <div className="admin-empty-scenes-notice">
                  <Palette size={32} style={{ opacity: 0.35 }} />
                  <p>No custom room themes published yet. Use the form above to publish your first aesthetic backdrop!</p>
                </div>
              ) : (
                <div className="admin-scenes-cards-list">
                  {customScenes.map((sc) => (
                    <div key={sc.id} className="admin-scene-item-row">
                      <img src={sc.image} alt={sc.name} className="admin-scene-item-thumb" />
                      <div className="admin-scene-item-text">
                        <h6>{sc.name}</h6>
                        <p>{sc.desc}</p>
                      </div>
                      <div className="admin-scene-item-actions">
                        {onSelectScene && (
                          <button
                            type="button"
                            className="admin-scene-apply-btn"
                            onClick={() => {
                              onSelectScene(sc);
                              playClickSound();
                            }}
                            title="Set as your active background"
                          >
                            Apply Now
                          </button>
                        )}
                        {onDeleteScene && (
                          <button
                            type="button"
                            className="admin-action-icon-btn delete"
                            onClick={() => {
                              if (window.confirm(`Delete room theme "${sc.name}"? It will be removed for all users.`)) {
                                onDeleteScene(sc.id);
                                playClickSound();
                              }
                            }}
                            title="Delete theme"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: Studio Wallpapers & 4K Backgrounds */}
        {activeTab === 'wallpapers' && (
          <div className="admin-tab-content admin-wallpapers-tab">
            <div className="admin-scenes-intro">
              <div className="status-indicator-header">
                <ImageIcon size={24} style={{ color: '#ffd166' }} />
                <div>
                  <h4>Minimal Studio 4K Wallpapers & Visuals</h4>
                  <p>Upload true native 4K wallpapers, manage visual backdrops, and switch the active studio background in real time</p>
                </div>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="admin-reset-theme-btn"
                    onClick={handleResetWallpapers}
                    title="Reset gallery to pristine official default visuals (including centered Zenitsu)"
                  >
                    <RotateCcw size={12} /> Reset Defaults
                  </button>
                  <span className="badge-pill granted">
                    {studioBackgrounds.length} {studioBackgrounds.length === 1 ? 'Visual' : 'Visuals'}
                  </span>
                </div>
              </div>
            </div>

            <div className="admin-scenes-builder-layout">
              {/* Card 1: Add & Upload 4K Wallpaper */}
              <div className="admin-scene-form-card">
                <div className="admin-scene-form-header">
                  <h5>Add & Upload 4K Wallpaper</h5>
                  <span className="admin-form-hint">Upload any image file or enter a direct image link (Preserves 100% 4K Quality)</span>
                </div>

                {bgError && (
                  <div className="admin-alert error">
                    <AlertCircle size={15} /> {bgError}
                  </div>
                )}
                {bgSuccess && (
                  <div className="admin-alert success">
                    <Check size={15} /> {bgSuccess}
                  </div>
                )}

                {/* Title Input */}
                <div className="admin-form-group">
                  <label>Wallpaper Title (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Zenitsu Thunder 4K / Cyberpunk Tokyo"
                    value={bgTitleInput}
                    onChange={(e) => setBgTitleInput(e.target.value)}
                  />
                </div>

                {/* Drag and Drop Upload Zone */}
                <div className="admin-form-group">
                  <label>Upload Image File (Preserves True 4K Native Resolution)</label>
                  <div 
                    className={`admin-bg-dropzone ${bgDragOver ? 'drag-over' : ''} ${bgProcessing ? 'processing' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setBgDragOver(true); }}
                    onDragLeave={() => setBgDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setBgDragOver(false);
                      const file = e.dataTransfer?.files?.[0];
                      if (file) handleUploadWallpaperFile(file);
                    }}
                    onClick={() => bgFileInputRef.current?.click()}
                    style={{ cursor: 'pointer', padding: '24px', textAlign: 'center', border: '2px dashed rgba(255,255,255,0.2)', borderRadius: '16px', background: 'rgba(255,255,255,0.02)' }}
                  >
                    <input 
                      type="file"
                      ref={bgFileInputRef}
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadWallpaperFile(file);
                      }}
                    />
                    <div className="admin-bg-dropzone-inner" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                      <div className="admin-bg-upload-icon-circle" style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'rgba(244,160,0,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Upload size={20} color="#f4a000" />
                      </div>
                      <span style={{ fontWeight: 600, color: '#fff', fontSize: '0.9rem' }}>
                        {bgProcessing ? 'Preserving 4K crystal-clear resolution...' : 'Click or Drag & Drop 4K Image File'}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.5)' }}>
                        Supports PNG, JPG, WebP, AVIF up to full 3840×2160 UHD & beyond
                      </span>
                    </div>
                  </div>
                </div>

                {/* Direct Image URL Form */}
                <div className="admin-form-group">
                  <label>Or Enter Direct Image Link</label>
                  <div className="admin-input-file-combo">
                    <input
                      type="url"
                      placeholder="https://images.unsplash.com/... or direct image link"
                      value={bgUrlInput}
                      onChange={(e) => setBgUrlInput(e.target.value)}
                    />
                    <button
                      type="button"
                      className="admin-secondary-file-btn"
                      disabled={!bgUrlInput.trim() || bgProcessing}
                      onClick={handleAddWallpaperUrl}
                      style={{ background: '#f4a000', color: '#1a1b22', fontWeight: 700 }}
                    >
                      <Plus size={14} /> Add Visual
                    </button>
                  </div>
                </div>
              </div>

              {/* Card 2: Gallery of Available Visuals */}
              <div className="admin-scenes-directory-card">
                <div className="admin-scenes-directory-header">
                  <h5>Visual Wallpapers Gallery ({studioBackgrounds.length})</h5>
                  <span className="admin-scenes-dir-sub">Click any card to immediately switch active studio background</span>
                </div>

                <div className="admin-bg-grid" style={{ padding: '4px', maxHeight: '520px', overflowY: 'auto' }}>
                  {studioBackgrounds.map((bg, idx) => {
                    const isActive = idx === activeStudioBgIndex;
                    const bgUrl = typeof bg === 'string' ? bg : (bg?.url || '');
                    const bgTitle = typeof bg === 'string' ? `Visual 0${idx + 1}` : (bg?.title || `Wallpaper ${idx + 1}`);

                    return (
                      <div 
                        key={bg?.id || idx}
                        className={`admin-bg-thumb-card ${isActive ? 'is-active' : ''}`}
                        onClick={() => handleSelectWallpaper(idx)}
                        style={{ position: 'relative', cursor: 'pointer' }}
                        title={`Click to set as Studio Background: "${bgTitle}"`}
                      >
                        <img 
                          src={bgUrl} 
                          alt={bgTitle} 
                          className="admin-bg-thumb-img" 
                          loading="lazy" 
                        />

                        {/* Top Badges */}
                        <div className="admin-bg-thumb-top-badges">
                          {isActive ? (
                            <span className="admin-bg-active-tag">
                              <Check size={10} strokeWidth={3} /> ACTIVE
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.62rem', background: 'rgba(0,0,0,0.65)', color: '#ffd166', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                              4K UHD
                            </span>
                          )}
                        </div>

                        {/* Delete Button */}
                        <button
                          type="button"
                          className="admin-bg-thumb-del-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteWallpaper(idx);
                          }}
                          title="Delete this wallpaper"
                        >
                          <Trash2 size={13} />
                        </button>

                        {/* Info Overlay at Bottom */}
                        <div className="admin-bg-thumb-info">
                          <span className="admin-bg-thumb-title">
                            {bgTitle}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Song Requests & Approvals */}
        {activeTab === 'requests' && (
          <div className="admin-tab-content admin-requests-tab">
            <div className="admin-requests-header">
              <div className="admin-search-bar" style={{ maxWidth: '380px' }}>
                <Search size={15} />
                <input 
                  type="text" 
                  placeholder="Filter requests by title, artist, user..."
                  value={requestSearch}
                  onChange={(e) => setRequestSearch(e.target.value)}
                />
              </div>

              <div className="admin-request-filter-pills">
                <button
                  type="button"
                  className={`admin-filter-pill filter-all ${requestFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setRequestFilter('all')}
                >
                  All ({songRequests.length})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill filter-pending ${requestFilter === 'pending' ? 'active' : ''}`}
                  onClick={() => setRequestFilter('pending')}
                >
                  Pending ({pendingRequestsCount})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill filter-approved ${requestFilter === 'approved' ? 'active' : ''}`}
                  onClick={() => setRequestFilter('approved')}
                >
                  Approved ({songRequests.filter(r => r.status === 'approved').length})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill filter-rejected ${requestFilter === 'rejected' ? 'active' : ''}`}
                  onClick={() => setRequestFilter('rejected')}
                >
                  Rejected ({songRequests.filter(r => r.status === 'rejected').length})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill admin-email-setup-toggle ${showEmailSetup ? 'active' : ''}`}
                  onClick={() => setShowEmailSetup(prev => !prev)}
                  title="Configure Gmail notifications for logged-in requesters"
                >
                  <Mail size={12} /> Gmail Setup {gmailWebhookInput.trim() ? '✓' : ''}
                </button>
              </div>
            </div>

            {showEmailSetup && (
              <div className="admin-email-setup-card">
                <div className="admin-email-setup-head">
                  <div>
                    <strong>Gmail Auto-Notification Setup (Logged-in Users Only)</strong>
                    <p>
                      Deploy a free Google Apps Script Web App from your Gmail (<code>script.google.com</code>) and paste its URL below so logged-in users automatically receive emails when their requested song is uploaded.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="admin-copy-script-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(APPS_SCRIPT_SNIPPET);
                      setEmailSnippetCopied(true);
                      setTimeout(() => setEmailSnippetCopied(false), 2000);
                    }}
                  >
                    {emailSnippetCopied ? '✓ Copied Script' : 'Copy Apps Script'}
                  </button>
                </div>
                <div className="admin-email-setup-row">
                  <input
                    type="url"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={gmailWebhookInput}
                    onChange={(e) => setGmailWebhookInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="admin-attach-audio-action-btn"
                    onClick={async () => {
                      await saveAdminEmailConfig(user?.uid, { gmailWebhookUrl: gmailWebhookInput });
                      playTingSound();
                      setEmailSetupSavedMsg('Saved! Logged-in users will now receive Gmail updates.');
                      setTimeout(() => setEmailSetupSavedMsg(''), 3500);
                    }}
                  >
                    Save URL
                  </button>
                </div>
                {emailSetupSavedMsg && (
                  <div className="admin-email-setup-saved">{emailSetupSavedMsg}</div>
                )}
              </div>
            )}

            {requestActionMsg && (
              <div className="admin-request-action-banner">
                <Check size={16} />
                <span>{requestActionMsg}</span>
              </div>
            )}

            {filteredRequests.length === 0 ? (
              <div className="admin-empty-state">
                <Radio size={36} style={{ opacity: 0.4 }} />
                <p>
                  {requestFilter === 'pending'
                    ? 'No pending song requests right now! All caught up.'
                    : 'No song requests found matching your filter.'}
                </p>
              </div>
            ) : (
              <div className="admin-requests-list">
                {filteredRequests.map(req => {
                  const isApproved = req.status === 'approved';
                  const isRejected = req.status === 'rejected';
                  const isPending = req.status === 'pending';

                  return (
                    <div key={req.id} className={`admin-request-card status-${req.status}`}>
                      {/* Card Header: Requested Song, Expand Button & Status */}
                      <div className="admin-request-card-header">
                        <div className="admin-request-main-info">
                          <div className="admin-request-icon-wrap">
                            <Music size={18} />
                          </div>
                          <div className="admin-request-header-content">
                            <div className="admin-requester-header-lead">
                              <span className="admin-requester-prominent-name" title={`Requested by: ${req.userName || 'Musicly Listener'}`}>
                                {req.userName || 'Musicly Listener'}
                              </span>
                            </div>
                            <div className="admin-request-title-row">
                              <h5 className="admin-request-title">{req.title}</h5>
                              <button
                                type="button"
                                className={`admin-request-inline-pencil-btn ${editingRequestId === req.id ? 'active' : ''}`}
                                onClick={() => handleToggleEditRequest(req)}
                                title="Directly change song title, artist, or sections"
                              >
                                <Edit3 size={13} />
                              </button>
                            </div>
                            <p className="admin-request-artist">by {req.artist || 'Unknown Artist'}</p>
                          </div>
                          {req.note && (
                            <div className="admin-request-inline-note" title={`Requester Note: "${req.note}"`}>
                              <MessageSquare size={13} />
                              <span>"{req.note}"</span>
                            </div>
                          )}
                        </div>

                        <div className="admin-request-header-right">
                          <button
                            type="button"
                            className={`admin-requester-expand-btn ${expandedRequesters[req.id] ? 'expanded' : ''}`}
                            onClick={() => toggleRequesterExpand(req.id)}
                            title={expandedRequesters[req.id] ? "Hide requester details" : "Click to view requester details"}
                          >
                            <User size={13} />
                            <span className="admin-requester-name-text">Requester Details</span>
                            <span className="admin-requester-info-badge">
                              {expandedRequesters[req.id] ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                            </span>
                          </button>

                          <span className={`admin-request-status-pill status-${req.status}`}>
                            {isApproved && <><Check size={12} /> Status: Approved</>}
                            {isPending && <><Clock size={12} /> Status: Pending</>}
                            {isRejected && <><X size={12} /> Status: Rejected</>}
                          </span>
                        </div>
                      </div>

                      {/* Requester Details (Collapsible when expand icon is clicked) */}
                      {expandedRequesters[req.id] && (
                        <div className="admin-request-expanded-wrap">
                          <div className="admin-request-details-grid">
                            {/* 1. Requester Name & Email */}
                            <div className="admin-request-grid-item">
                              <div className="admin-grid-label">
                                <User size={13} />
                                <span>Requester:</span>
                              </div>
                              <div className="admin-grid-val">
                                <strong>{req.userName || 'Musicly Listener'}</strong>
                                {req.userEmail ? (
                                  <span className="admin-request-email">({req.userEmail})</span>
                                ) : (
                                  <span className="admin-request-guest-tag">(Guest Listener)</span>
                                )}
                              </div>
                            </div>

                            {/* 2. Date & Time */}
                            <div className="admin-request-grid-item">
                              <div className="admin-grid-label">
                                <Calendar size={13} />
                                <span>Date & Time:</span>
                              </div>
                              <div className="admin-grid-val admin-datetime-text">
                                {req.createdAt ? (
                                  <>
                                    <span>{new Date(req.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                                    <span className="admin-time-sub"> at {new Date(req.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                  </>
                                ) : (
                                  <span>Unknown time</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Requester's Dedication / Note */}
                          {req.note && (
                            <div className="admin-request-note-box">
                              <MessageSquare size={13} />
                              <p><strong>Requester Note:</strong> "{req.note}"</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Genre / Mood & Language Tags */}
                      <div className="admin-request-tags-row">
                        <span className="admin-grid-label"><Layers size={12} /> Section:</span>
                        <div className="admin-request-tags">
                          {req.sections && req.sections.map(s => (
                            <span key={s} className="admin-tag-pill genre-tag">{s}</span>
                          ))}
                          {req.language && (
                            <span className="admin-tag-pill lang-tag">{req.language}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          className={`admin-edit-sections-inline-btn ${editingRequestId === req.id ? 'active' : ''}`}
                          onClick={() => handleToggleEditRequest(req)}
                          title="Directly change sections or genre tags"
                        >
                          <Edit3 size={11} />
                          <span>Edit</span>
                        </button>
                      </div>

                      {/* Inline Request Editor (Title, Artist, Sections) */}
                      {editingRequestId === req.id && (
                        <div className="admin-request-inline-editor-card">
                          <div className="admin-inline-editor-top">
                            <div className="admin-inline-editor-title">
                              <Edit3 size={13} />
                              <span>Edit Song & Sections</span>
                            </div>
                            <button
                              type="button"
                              className="admin-inline-editor-close-btn"
                              onClick={() => setEditingRequestId(null)}
                              title="Close editor"
                            >
                              <X size={13} />
                            </button>
                          </div>

                          <div className="admin-inline-editor-inputs-grid">
                            <div className="admin-inline-editor-field">
                              <label>Song Title</label>
                              <input
                                type="text"
                                className="admin-inline-editor-input"
                                value={editReqTitle}
                                onChange={(e) => setEditReqTitle(e.target.value)}
                                placeholder="Enter song title..."
                                autoFocus
                              />
                            </div>
                            <div className="admin-inline-editor-field">
                              <label>Artist Name</label>
                              <input
                                type="text"
                                className="admin-inline-editor-input"
                                value={editReqArtist}
                                onChange={(e) => setEditReqArtist(e.target.value)}
                                placeholder="Enter artist name..."
                              />
                            </div>
                          </div>

                          <div className="admin-inline-editor-sections-wrap">
                            <label className="admin-inline-editor-label">
                              <Layers size={12} /> Song Sections / Genres (Click to toggle):
                            </label>
                            <div className="admin-inline-editor-section-chips">
                              {Array.from(new Set([...getAvailableSections(req.language || 'All'), ...editReqSections])).map(sec => {
                                const isSelected = editReqSections.includes(sec);
                                return (
                                  <button
                                    key={sec}
                                    type="button"
                                    className={`admin-editor-chip ${isSelected ? 'selected' : ''}`}
                                    onClick={() => {
                                      setEditReqSections(prev =>
                                        prev.includes(sec) ? prev.filter(s => s !== sec) : [...prev, sec]
                                      );
                                    }}
                                  >
                                    {isSelected && <Check size={11} />}
                                    <span>{sec}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="admin-inline-editor-actions">
                            <button
                              type="button"
                              className="admin-save-editor-btn"
                              onClick={() => handleSaveRequestEdit(req.id)}
                              disabled={savingEditReqId === req.id}
                            >
                              <Check size={13} />
                              <span>{savingEditReqId === req.id ? 'Saving Changes...' : 'Save Changes'}</span>
                            </button>
                            <button
                              type="button"
                              className="admin-cancel-editor-btn"
                              onClick={() => setEditingRequestId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Space to upload song by YouTube URL / File Upload */}
                      {(openAddMusic[req.id] || isPending) && (
                        <div className="admin-request-audio-source-card">
                          <div className="admin-audio-source-header">
                            <div className="admin-audio-source-title">
                              <FileAudio size={14} />
                              <span>Audio Source for Public Library:</span>
                            </div>
                            <span className="admin-audio-source-hint">
                              {requestAudioFiles[req.id] 
                                ? `Selected: ${requestAudioFiles[req.id].name}` 
                                : ((requestAudioInputs[req.id] !== undefined ? requestAudioInputs[req.id] : req.audioUrl) 
                                    ? 'Stream link ready' 
                                    : 'Provide YouTube URL or upload audio file')}
                            </span>
                          </div>

                          <div className="admin-audio-source-controls">
                            {/* YouTube URL input */}
                            <div className="admin-audio-input-field-wrap">
                              <Link size={13} className="admin-link-icon" />
                              <input
                                type="text"
                                className="admin-audio-source-input"
                                placeholder="Paste YouTube link (https://youtube.com/watch?v=...) or audio URL"
                                value={requestAudioInputs[req.id] !== undefined ? requestAudioInputs[req.id] : (req.audioUrl || '')}
                                onChange={(e) => handleAudioUrlInputChange(req.id, e.target.value)}
                                disabled={!!requestAudioFiles[req.id]}
                              />
                              {(requestAudioInputs[req.id] || req.audioUrl) && (
                                <a
                                  href={sanitizeSafeHttpUrl(requestAudioInputs[req.id] || req.audioUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="admin-audio-preview-external"
                                  title="Test audio link in new tab"
                                >
                                  <ExternalLink size={13} />
                                </a>
                              )}
                            </div>

                            <span className="admin-audio-source-or">or</span>

                            {/* File Upload Button */}
                            <div className="admin-audio-file-upload-wrap">
                              <input
                                type="file"
                                id={`request-file-${req.id}`}
                                accept="audio/*"
                                style={{ display: 'none' }}
                                onChange={(e) => handleRequestFileUpload(req.id, e)}
                              />
                              <button
                                type="button"
                                className={`admin-audio-pick-file-btn ${requestAudioFiles[req.id] ? 'has-file' : ''}`}
                                onClick={() => document.getElementById(`request-file-${req.id}`)?.click()}
                                title="Upload MP3 / WAV audio file from device"
                              >
                                <Upload size={13} />
                                <span>{requestAudioFiles[req.id] ? requestAudioFiles[req.id].name : 'Upload Audio File'}</span>
                              </button>
                              {requestAudioFiles[req.id] && (
                                <button
                                  type="button"
                                  className="admin-clear-file-btn"
                                  onClick={() => handleClearRequestFile(req.id)}
                                  title="Remove uploaded file"
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="admin-audio-source-save-row">
                            <button
                              type="button"
                              className="admin-attach-audio-action-btn"
                              onClick={() => handleSaveAttachedAudio(req)}
                              disabled={attachingMusicId === req.id}
                              title="Save audio to this request"
                            >
                              <Check size={13} />
                              <span>
                                {attachingMusicId === req.id 
                                  ? 'Attaching...' 
                                  : (isApproved ? 'Attach & Update Public Track' : 'Attach & Save Audio')}
                              </span>
                            </button>
                            <button
                              type="button"
                              className={`admin-already-uploaded-btn ${isApproved ? 'is-approved' : ''}`}
                              onClick={() => handleMarkAlreadyUploaded(req)}
                              disabled={isApproved || markingUploadedId === req.id}
                              title={isApproved ? 'Already marked as uploaded' : 'Mark as already uploaded in library'}
                            >
                              <Check size={13} />
                              <span>
                                {markingUploadedId === req.id ? 'Marking...' : 'Already Uploaded'}
                              </span>
                            </button>
                            {openAddMusic[req.id] && (
                              <button
                                type="button"
                                className="admin-cancel-add-music-btn"
                                onClick={() => toggleAddMusic(req.id)}
                              >
                                Cancel
                              </button>
                            )}
                          </div>

                          {requestItemErrors[req.id] && (
                            <div className="admin-request-item-error">
                              <AlertCircle size={13} />
                              <span>{requestItemErrors[req.id]}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Admin Notes Section */}
                      <div className="admin-request-admin-notes-card">
                        <div className="admin-notes-top-bar">
                          <div className="admin-notes-title">
                            <FileText size={13} />
                            <span>Admin Notes:</span>
                          </div>
                          {savedNoteSuccessId === req.id && (
                            <span className="admin-note-saved-pill">
                              <Check size={11} /> Saved
                            </span>
                          )}
                        </div>
                        <div className="admin-notes-input-row">
                          <input
                            type="text"
                            className="admin-notes-field"
                            placeholder="Add admin notes (e.g. approved for midnight lofi, audio verified)..."
                            value={adminNotesMap[req.id] !== undefined ? adminNotesMap[req.id] : (req.adminNote || '')}
                            onChange={(e) => setAdminNotesMap(prev => ({ ...prev, [req.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveAdminNote(req.id);
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="admin-save-note-action-btn"
                            onClick={() => handleSaveAdminNote(req.id)}
                            disabled={savingNoteId === req.id}
                            title="Save note to database"
                          >
                            {savingNoteId === req.id ? 'Saving...' : 'Save Note'}
                          </button>
                        </div>
                      </div>

                      {/* URL & Actions */}
                      <div className="admin-request-actions-row">
                        <div className="admin-request-stream-info">
                          {(requestAudioInputs[req.id] || req.audioUrl || requestAudioFiles[req.id]) ? (
                            <div className="admin-audio-ready-flex">
                              {requestAudioFiles[req.id] ? (
                                <span className="admin-ready-file-tag" title={requestAudioFiles[req.id].name}>
                                  <FileAudio size={13} /> {requestAudioFiles[req.id].name}
                                </span>
                              ) : (
                                <a
                                  href={sanitizeSafeHttpUrl(requestAudioInputs[req.id] || req.audioUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="admin-request-stream-link"
                                >
                                  <ExternalLink size={13} />
                                  <span>Preview Stream Link</span>
                                </a>
                              )}
                              <button
                                type="button"
                                className="admin-inline-add-music-btn edit-mode"
                                onClick={() => toggleAddMusic(req.id)}
                                title="Change or update audio"
                              >
                                <Music size={12} />
                                <span>{openAddMusic[req.id] ? 'Hide' : 'Change Audio'}</span>
                              </button>
                            </div>
                          ) : (
                            <div className="admin-no-audio-flex">
                              <span className="admin-request-no-url">No audio link provided yet</span>
                              <button
                                type="button"
                                className={`admin-inline-add-music-btn ${openAddMusic[req.id] ? 'active' : ''}`}
                                onClick={() => toggleAddMusic(req.id)}
                                title="Upload or paste audio URL for this request"
                              >
                                <Plus size={13} />
                                <span>{openAddMusic[req.id] ? 'Close' : 'Add Music'}</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="admin-request-btns-group">
                          {isPending && (
                            <>
                              <button
                                type="button"
                                className="admin-request-approve-btn"
                                onClick={() => handleApproveRequest(req)}
                                disabled={approvingId === req.id}
                              >
                                <Check size={14} />
                                <span>{approvingId === req.id ? 'Publishing...' : 'Approve & Publish to Public'}</span>
                              </button>
                              <button
                                type="button"
                                className="admin-request-reject-btn"
                                onClick={() => handleRejectRequest(req.id)}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {isRejected && (
                            <button
                              type="button"
                              className="admin-request-approve-btn"
                              onClick={() => handleApproveRequest(req)}
                              disabled={approvingId === req.id}
                            >
                              <Check size={14} />
                              <span>Re-Approve & Publish</span>
                            </button>
                          )}
                          {isApproved && (
                            <span className="admin-request-approved-label">
                              <Check size={14} /> Live in Public Library
                            </span>
                          )}
                          <button
                            type="button"
                            className="admin-action-icon-btn delete"
                            onClick={() => {
                              if (window.confirm(`Delete request for "${req.title}"?`)) {
                                handleDeleteRequest(req.id);
                              }
                            }}
                            title="Delete Request Record"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: Feedback & Listener Reviews */}
        {activeTab === 'feedback' && (
          <div className="admin-tab-content admin-feedback-tab">
            {/* Header & Score Metrics */}
            <div className="admin-feedback-summary-banner">
              <div className="admin-feedback-score-card">
                <div className="admin-feedback-score-val">
                  <Star size={24} className="score-star-icon" fill="#ffb703" color="#ffb703" />
                  <span>{averageRating}</span>
                </div>
                <div className="admin-feedback-score-meta">
                  <h6>Average Listener Score</h6>
                  <span>from {feedbacks.length} total rating{feedbacks.length === 1 ? '' : 's'}</span>
                </div>
              </div>

              <div className="admin-feedback-stat-pills">
                <div className="admin-stat-badge" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '4px' }}>
                  <span className="stat-num">{feedbacks.filter(f => Number(f.rating) === 5).length}</span>
                  <span className="stat-lbl">★ 5 Stars</span>
                </div>
                <div className="admin-stat-badge" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '4px' }}>
                  <span className="stat-num">{feedbacks.filter(f => Number(f.rating) === 4).length}</span>
                  <span className="stat-lbl">★ 4 Stars</span>
                </div>
                <div className="admin-stat-badge" style={{ display: 'inline-flex', alignItems: 'baseline', gap: '4px' }}>
                  <span className="stat-num">{feedbacksWithCommentsCount}</span>
                  <span className="stat-lbl">With Comments</span>
                </div>
              </div>

              <button
                type="button"
                className="admin-refresh-requests-btn"
                onClick={() => {
                  fetchFeedbacks();
                  playClickSound();
                }}
                disabled={loadingFeedbacks}
                title="Refresh user feedback from database"
              >
                <RefreshCw size={14} className={loadingFeedbacks ? 'spinning' : ''} />
                <span>{loadingFeedbacks ? 'Syncing...' : 'Refresh'}</span>
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="admin-requests-header" style={{ marginTop: '16px' }}>
              <div className="admin-search-bar" style={{ maxWidth: '380px' }}>
                <Search size={15} />
                <input 
                  type="text" 
                  placeholder="Filter by user name, gmail, or review..."
                  value={feedbackSearch}
                  onChange={(e) => setFeedbackSearch(e.target.value)}
                />
              </div>

              <div className="admin-request-filter-pills">
                <button
                  type="button"
                  className={`admin-filter-pill filter-all ${feedbackRatingFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setFeedbackRatingFilter('all')}
                >
                  All ({feedbacks.length})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill filter-approved ${feedbackRatingFilter === '5' ? 'active' : ''}`}
                  onClick={() => setFeedbackRatingFilter('5')}
                >
                  ★ 5 Stars ({feedbacks.filter(f => Number(f.rating) === 5).length})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill filter-pending ${feedbackRatingFilter === '4' ? 'active' : ''}`}
                  onClick={() => setFeedbackRatingFilter('4')}
                >
                  ★ 4 Stars ({feedbacks.filter(f => Number(f.rating) === 4).length})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill filter-rejected ${feedbackRatingFilter === '1-3' ? 'active' : ''}`}
                  onClick={() => setFeedbackRatingFilter('1-3')}
                >
                  ★ 1-3 Stars ({feedbacks.filter(f => Number(f.rating) <= 3).length})
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill ${feedbackRatingFilter === 'has_comments' ? 'active' : ''}`}
                  onClick={() => setFeedbackRatingFilter('has_comments')}
                >
                  Written Suggestions ({feedbacksWithCommentsCount})
                </button>
              </div>
            </div>

            {/* Notification message */}
            {feedbackActionMsg && (
              <div className="admin-alert success" style={{ margin: '14px 0 6px' }}>
                <Check size={14} /> {feedbackActionMsg}
              </div>
            )}

            {/* Feedback Cards List */}
            {filteredFeedbacks.length === 0 ? (
              <div className="admin-empty-scenes-notice" style={{ marginTop: '24px' }}>
                <Star size={36} style={{ opacity: 0.35, color: '#ffb703' }} />
                <p>
                  {feedbacks.length === 0 
                    ? "No user reviews submitted yet. When listeners submit ratings or suggestions, they will be listed here."
                    : "No feedback reviews match your search or filter."}
                </p>
              </div>
            ) : (
              <div className="admin-feedback-cards-grid">
                {filteredFeedbacks.map((item) => {
                  const ratingVal = Number(item.rating) || 5;
                  const formattedDate = item.createdAt 
                    ? new Date(item.createdAt).toLocaleString([], { 
                        month: 'short', 
                        day: 'numeric', 
                        year: 'numeric', 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })
                    : 'Recent';

                  const ratingLabel = 
                    ratingVal === 5 ? 'Euphoric & Chill ✨' :
                    ratingVal === 4 ? 'Calm & Cozy ☕' :
                    ratingVal === 3 ? 'Gentle / Neutral 🌿' :
                    ratingVal === 2 ? 'Needs Better Flow 🌧️' : 'Distracting / Off-Key ⚡';

                  return (
                    <div key={item.id} className="admin-feedback-card">
                      {/* Top Bar: Stars + Rating Label + Date + Delete */}
                      <div className="admin-fb-card-top">
                        <div className="admin-fb-stars-rating-badge">
                          <div className="admin-fb-stars-row">
                            {[1, 2, 3, 4, 5].map((starNum) => (
                              <Star 
                                key={starNum} 
                                size={14} 
                                fill={starNum <= ratingVal ? '#ffb703' : 'transparent'} 
                                color={starNum <= ratingVal ? '#ffb703' : 'rgba(255, 255, 255, 0.22)'} 
                              />
                            ))}
                          </div>
                          <span className="admin-fb-rating-digit">{ratingVal}.0 / 5.0</span>
                          <span className="admin-fb-mood-tag">{ratingLabel}</span>
                        </div>

                        <div className="admin-fb-card-top-right">
                          <span className="admin-fb-date">
                            <Clock size={12} /> {formattedDate}
                          </span>
                        </div>
                      </div>

                      {/* User Info Line: Name + Gmail + Status + Delete on the right */}
                      <div className="admin-fb-user-row">
                        <div className="admin-fb-user-avatar">
                          {(item.userName || 'U')[0].toUpperCase()}
                        </div>
                        <div className="admin-fb-user-details">
                          <div className="admin-fb-user-name-line">
                            <span className="admin-fb-user-name">{item.userName || 'Anonymous Listener'}</span>
                            {item.isAnonymous ? (
                              <span className="admin-fb-guest-badge">Guest</span>
                            ) : (
                              <span className="admin-fb-member-badge">
                                <ShieldCheck size={11} /> Member
                              </span>
                            )}
                          </div>
                          <div className="admin-fb-user-email">
                            <Mail size={12} />
                            <span>{item.userEmail || 'No Gmail / email provided'}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="admin-action-icon-btn delete admin-fb-user-delete-btn"
                          onClick={() => handleDeleteFeedback(item.id, item.userName)}
                          disabled={deletingFeedbackId === item.id}
                          title="Delete this feedback record"
                          aria-label="Delete feedback record"
                          style={{ marginLeft: 'auto', flexShrink: 0 }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {/* Written Suggestions / Feedback Text (if written) */}
                      {(item.comments || item.comment || item.message) && String(item.comments || item.comment || item.message).trim().length > 0 ? (
                        <div className="admin-fb-comment-bubble">
                          <div className="admin-fb-comment-header">
                            <MessageSquare size={13} className="admin-fb-quote-icon" />
                            <span>Listener Feedback & Feature Suggestions:</span>
                          </div>
                          <p className="admin-fb-comment-text">{item.comments || item.comment || item.message}</p>
                        </div>
                      ) : (
                        <div className="admin-fb-no-comment-pill">
                          <span>Rating submitted without written comment</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB: Official Playlists Management */}
        {activeTab === 'playlists' && (
          <div className="admin-tab-content admin-playlists-tab">
            {/* Top Toolbar: Search, Language Filter, and Create Action */}
            <div className="admin-search-and-stats">
              <div className="admin-search-bar">
                <Search size={15} />
                <input 
                  type="text" 
                  placeholder="Search official playlists by name or language..." 
                  value={playlistSearchQuery}
                  onChange={(e) => setPlaylistSearchQuery(e.target.value)}
                />
                {playlistSearchQuery && (
                  <button 
                    type="button" 
                    className="admin-search-clear-btn" 
                    onClick={() => setPlaylistSearchQuery('')}
                    title="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <button 
                type="button" 
                className="admin-create-playlist-btn"
                onClick={() => {
                  setIsCreatingPl(true);
                  setNewPlTitle('');
                  setNewPlLang(playlistLangFilter || 'All');
                  setNewPlSelectedTrackIds([]);
                  setPlTrackSearch('');
                  playClickSound('light');
                }}
              >
                <Plus size={15} /> Create Official Playlist
              </button>
            </div>

            {/* Language Filter Pills */}
            <div className="admin-playlist-lang-filter-bar">
              <span className="admin-pl-filter-lbl">Filter by Language:</span>
              <div className="admin-pl-lang-filter-pills">
                <button
                  type="button"
                  className={`admin-pl-filter-pill ${playlistLangFilter === 'All' ? 'active' : ''}`}
                  onClick={() => setPlaylistLangFilter('All')}
                >
                  All Languages ({publicPlaylists.length})
                </button>
                {PLAYLIST_LANGUAGES.filter(l => l !== 'All').map(lang => {
                  const count = publicPlaylists.filter(p => normalizePlaylistLang(p.language) === lang).length;
                  return (
                    <button
                      key={lang}
                      type="button"
                      className={`admin-pl-filter-pill lang-${lang.toLowerCase()} ${playlistLangFilter === lang ? 'active' : ''}`}
                      onClick={() => setPlaylistLangFilter(lang)}
                    >
                      {lang} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Helper Notice for Admin */}
            <div className="admin-playlist-lang-notice">
              <Sparkles size={14} className="text-amber-400" />
              <span>
                <strong>Language-Curated Visibility:</strong> When listeners select a language (English, Hindi, Bengali, Other, or All), only playlists curated for that specific language will appear across all scenes.
              </span>
            </div>

            {/* Playlists Grid */}
            {publicPlaylists.length === 0 ? (
              <div className="admin-empty-playlists-box">
                <ListMusic size={38} className="empty-icon" />
                <h4>No Official Playlists Created Yet</h4>
                <p>Create public playlists and designate them for English, Hindi, Bengali, Other, or All languages.</p>
                <button 
                  type="button" 
                  className="admin-create-playlist-btn"
                  onClick={() => setIsCreatingPl(true)}
                >
                  <Plus size={14} /> Create Your First Official Playlist
                </button>
              </div>
            ) : (
              <div className="admin-playlists-grid">
                {publicPlaylists
                  .filter(pl => {
                    const matchesSearch = !playlistSearchQuery || 
                      scoreSearchMatch(playlistSearchQuery, pl.title) > 0 ||
                      scoreSearchMatch(playlistSearchQuery, pl.language) > 0;
                    const matchesLang = playlistLangFilter === 'All' || normalizePlaylistLang(pl.language) === playlistLangFilter;
                    return matchesSearch && matchesLang;
                  })
                  .map(pl => {
                    const allAvailableTracks = [...publicTracks, ...(allTracks || [])];
                    const plTracks = (pl.trackIds || []).map(id => allAvailableTracks.find(t => t.id === id)).filter(Boolean);
                    const cover = pl.image || plTracks[0]?.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80';
                    const currentLang = normalizePlaylistLang(pl.language || 'All');

                    return (
                      <div key={pl.id} className="admin-playlist-card">
                        <div className="admin-pl-card-thumb-wrap">
                          <img src={cover} alt={pl.title} className="admin-pl-card-thumb" />
                          <span className={`admin-pl-card-lang-badge lang-${currentLang.toLowerCase()}`}>
                            {currentLang}
                          </span>
                        </div>

                        <div className="admin-pl-card-body">
                          <div className="admin-pl-card-title-row">
                            <h4 className="admin-pl-card-title">{pl.title}</h4>
                            <span className="admin-pl-card-count">{plTracks.length} tracks</span>
                          </div>

                          <div className="admin-pl-lang-switch-box">
                            <span className="admin-pl-switch-label">Target Language:</span>
                            <div className="admin-pl-switch-pills">
                              {PLAYLIST_LANGUAGES.map(lang => (
                                <button
                                  key={lang}
                                  type="button"
                                  className={`admin-pl-mini-lang-pill ${currentLang === lang ? 'active' : ''}`}
                                  onClick={() => handleUpdatePlaylistLanguage(pl.id, lang)}
                                  title={`Change target language to ${lang}`}
                                >
                                  {lang}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="admin-pl-card-footer">
                            <button
                              type="button"
                              className="admin-pl-manage-songs-btn"
                              onClick={() => {
                                setManagingPl(pl);
                                setPlTrackSearch('');
                                playClickSound('light');
                              }}
                            >
                              <Music size={13} /> Manage Songs ({pl.trackIds?.length || 0})
                            </button>

                            <button
                              type="button"
                              className="admin-action-icon-btn delete"
                              onClick={() => {
                                if (window.confirm(`Delete official playlist "${pl.title}"? This will remove it for all users worldwide.`)) {
                                  onDeletePublicPlaylist?.(pl.id);
                                }
                              }}
                              title="Delete official playlist"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* MODAL 1: Create New Official Playlist with Language Selection */}
        {isCreatingPl && (
          <div className="admin-submodal-overlay" onClick={() => setIsCreatingPl(false)}>
            <div className="admin-submodal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
              <div className="submodal-header">
                <h4>Create Official Musicly Playlist</h4>
                <button 
                  className="glass-close-btn bookmark-close-btn" 
                  onClick={() => setIsCreatingPl(false)} 
                  title="Close" 
                  aria-label="Close"
                >
                  <X size={15} />
                </button>
              </div>

              <form onSubmit={handleCreatePublicPlaylist} className="submodal-body">
                <div className="admin-form-group">
                  <label>PLAYLIST NAME</label>
                  <input
                    type="text"
                    placeholder="e.g. Hindi Retro Classics, Bengal Folk Sessions, English Lo-Fi..."
                    value={newPlTitle}
                    onChange={(e) => setNewPlTitle(e.target.value)}
                    autoFocus
                    required
                  />
                </div>

                <div className="admin-form-group">
                  <label>TARGET LANGUAGE</label>
                  <p className="admin-form-help-text" style={{ fontSize: '12px', color: '#a1a1aa', marginBottom: '8px' }}>
                    Select the language filter where this playlist should appear. English playlists show only in English, Hindi in Hindi, Bengali in Bengali, Other in Other, and All in All.
                  </p>
                  <div className="admin-chips-picker">
                    {PLAYLIST_LANGUAGES.map(lang => {
                      const isSel = newPlLang === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          className={`admin-picker-chip lang-${lang.toLowerCase()} ${isSel ? 'selected' : ''}`}
                          onClick={() => setNewPlLang(lang)}
                        >
                          {isSel && <Check size={12} />} {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="admin-form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ margin: 0 }}>SELECT SONGS ({newPlSelectedTrackIds.length} chosen)</label>
                    <span style={{ fontSize: '11px', color: '#38bdf8' }}>Optional - add songs now or later</span>
                  </div>
                  
                  <input
                    type="text"
                    placeholder="Search songs to include..."
                    value={plTrackSearch}
                    onChange={(e) => setPlTrackSearch(e.target.value)}
                    style={{ marginBottom: '8px' }}
                  />

                  <div className="admin-song-picker-list" style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', padding: '6px' }}>
                    {(() => {
                      const trackMap = new Map();
                      [...(publicTracks || []), ...(allTracks || [])].forEach(t => {
                        if (t?.id && !trackMap.has(t.id)) trackMap.set(t.id, t);
                      });
                      return Array.from(trackMap.values())
                        .filter(t => isSongMatchingPlaylistLang(t, newPlLang))
                        .filter(t => !plTrackSearch || (t.title || '').toLowerCase().includes(plTrackSearch.toLowerCase()) || (t.artist || '').toLowerCase().includes(plTrackSearch.toLowerCase()))
                        .slice(0, 100)
                        .map(track => {
                          const isChosen = newPlSelectedTrackIds.includes(track.id);
                          return (
                            <div
                              key={track.id}
                              className={`admin-song-picker-row ${isChosen ? 'selected' : ''}`}
                              onClick={() => {
                                setNewPlSelectedTrackIds(prev => 
                                  isChosen ? prev.filter(id => id !== track.id) : [...prev, track.id]
                                );
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                padding: '6px 8px',
                                cursor: 'pointer',
                                borderRadius: '6px',
                                background: isChosen ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                                marginBottom: '3px'
                              }}
                            >
                              <input type="checkbox" checked={isChosen} readOnly style={{ pointerEvents: 'none' }} />
                              <img src={track.cover} alt={track.title} style={{ width: '28px', height: '28px', borderRadius: '4px', objectFit: 'cover' }} />
                              <div style={{ flex: 1, overflow: 'hidden' }}>
                                <div style={{ fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</div>
                                <div style={{ fontSize: '11px', color: '#a1a1aa' }}>{track.artist} • {track.language || 'Global'}</div>
                              </div>
                            </div>
                          );
                        });
                    })()}
                  </div>
                </div>

                <div className="submodal-actions">
                  <button type="button" className="admin-cancel-btn" onClick={() => setIsCreatingPl(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="admin-save-btn">
                    <Check size={14} /> Publish Official Playlist
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL 2: Manage Songs in Existing Official Playlist */}
        {managingPl && (
          <div className="admin-submodal-overlay" onClick={() => setManagingPl(null)}>
            <div className="admin-submodal-panel" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
              <div className="submodal-header">
                <div>
                  <h4>Manage Songs: {managingPl.title}</h4>
                  <span style={{ fontSize: '12px', color: '#a1a1aa' }}>
                    Language: <strong style={{ color: '#38bdf8' }}>{managingPl.language || 'All'}</strong> • {managingPl.trackIds?.length || 0} songs in playlist
                  </span>
                </div>
                <button 
                  className="glass-close-btn bookmark-close-btn" 
                  onClick={() => setManagingPl(null)} 
                  title="Close" 
                  aria-label="Close"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="submodal-body">
                <input
                  type="text"
                  placeholder="Search tracks to add or remove..."
                  value={plTrackSearch}
                  onChange={(e) => setPlTrackSearch(e.target.value)}
                  style={{ marginBottom: '10px' }}
                />

                <div className="admin-song-picker-list" style={{ maxHeight: '320px', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', padding: '6px' }}>
                  {(() => {
                    const trackMap = new Map();
                    [...(publicTracks || []), ...(allTracks || [])].forEach(t => {
                      if (t?.id && !trackMap.has(t.id)) trackMap.set(t.id, t);
                    });
                    return Array.from(trackMap.values())
                      .filter(t => isSongMatchingPlaylistLang(t, managingPl.language))
                      .filter(t => !plTrackSearch || (t.title || '').toLowerCase().includes(plTrackSearch.toLowerCase()) || (t.artist || '').toLowerCase().includes(plTrackSearch.toLowerCase()))
                      .slice(0, 100)
                      .map(track => {
                        const isIncluded = (managingPl.trackIds || []).includes(track.id);
                        return (
                          <div
                            key={track.id}
                            className={`admin-song-picker-row ${isIncluded ? 'selected' : ''}`}
                            onClick={() => {
                              handleToggleSongInPublicPlaylist(managingPl, track.id);
                              // Also update local state so UI toggles immediately
                              setManagingPl(prev => {
                                if (!prev) return null;
                                const current = Array.isArray(prev.trackIds) ? prev.trackIds : [];
                                const updated = current.includes(track.id)
                                  ? current.filter(id => id !== track.id)
                                  : [...current, track.id];
                                return { ...prev, trackIds: updated };
                              });
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              padding: '7px 10px',
                              cursor: 'pointer',
                              borderRadius: '6px',
                              background: isIncluded ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                              marginBottom: '3px'
                            }}
                          >
                            <input type="checkbox" checked={isIncluded} readOnly style={{ pointerEvents: 'none' }} />
                            <img src={track.cover} alt={track.title} style={{ width: '32px', height: '32px', borderRadius: '4px', objectFit: 'cover' }} />
                            <div style={{ flex: 1, overflow: 'hidden' }}>
                              <div style={{ fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{track.title}</div>
                              <div style={{ fontSize: '11px', color: '#a1a1aa' }}>{track.artist} • {track.language || 'Global'}</div>
                            </div>
                            <span style={{ fontSize: '11px', color: isIncluded ? '#38bdf8' : '#71717a' }}>
                              {isIncluded ? 'In Playlist' : 'Click to Add'}
                            </span>
                          </div>
                        );
                      });
                  })()}
                </div>

                <div className="submodal-actions">
                  <button type="button" className="admin-save-btn" onClick={() => setManagingPl(null)}>
                    <Check size={14} /> Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: Voice AI & Personas Management */}
        {activeTab === 'voices' && (
          <div className="admin-tab-content admin-voices-tab" style={{ padding: '20px 24px' }}>
            {/* Header intro */}
            <div style={{ marginBottom: '22px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <Mic size={20} color="#a855f7" />
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#f8fafc' }}>
                  Voice AI Personas & ElevenLabs Integration
                </h3>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'rgba(255, 255, 255, 0.6)', lineHeight: 1.5 }}>
                Manage voice models that respond to user voice commands ("Hey Musicly") and system announcements. 
                Paste any ElevenLabs voice URL (e.g. <code>https://elevenlabs.io/voices/AeRdCCKzvd23BpJoofzx</code>) or Voice ID to publish it globally across Musicly.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 420px) 1fr', gap: '24px', alignItems: 'start' }}>
              {/* Form Card: Add Voice */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '16px',
                padding: '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '10px' }}>
                  <Plus size={16} color="#38bdf8" />
                  <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#ffffff' }}>Add New Voice Model</span>
                </div>

                <form onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanId = extractVoiceId(adminVoiceUrl);
                  if (!cleanId) {
                    setAdminVoiceFeedback({ type: 'error', message: 'Please provide a valid ElevenLabs voice URL or Voice ID.' });
                    return;
                  }
                  if (!adminVoiceName.trim()) {
                    setAdminVoiceFeedback({ type: 'error', message: 'Please enter a name for the voice.' });
                    return;
                  }
                  setAdminVoiceSaving(true);
                  setAdminVoiceFeedback(null);
                  try {
                    const added = await addCustomVoice({
                      id: cleanId,
                      url: adminVoiceUrl.startsWith('http') ? adminVoiceUrl : `https://elevenlabs.io/voices/${cleanId}`,
                      name: adminVoiceName.trim(),
                      gender: adminVoiceGender,
                      style: adminVoiceStyle.trim(),
                      description: adminVoiceDesc.trim() || 'Custom ElevenLabs voice model.',
                      samplePhrase: adminVoiceSample.trim() || `Hello! I am ${adminVoiceName.trim()}. Ready to curate your music on Musicly.`
                    }, user);
                    setAdminVoiceFeedback({ type: 'success', message: `Added "${added.name}" successfully!` });
                    setAdminVoiceUrl('');
                    setAdminVoiceName('');
                    setAdminVoiceDesc('');
                    setAdminVoiceSample('');
                    setTimeout(() => setAdminVoiceFeedback(null), 3000);
                  } catch (err) {
                    setAdminVoiceFeedback({ type: 'error', message: err?.message || 'Failed to add voice.' });
                  } finally {
                    setAdminVoiceSaving(false);
                  }
                }} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="admin-form-group">
                    <label style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>ElevenLabs Voice URL or Voice ID *</label>
                    <input
                      type="text"
                      placeholder="e.g. https://elevenlabs.io/voices/AeRdCCKzvd23BpJoofzx"
                      value={adminVoiceUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAdminVoiceUrl(val);
                        const ext = extractVoiceId(val);
                        if (ext === 'AeRdCCKzvd23BpJoofzx' && !adminVoiceName) {
                          setAdminVoiceName('Nathaniel C');
                          setAdminVoiceStyle('British Calm & Suspense');
                          setAdminVoiceGender('Male');
                          setAdminVoiceDesc('Calm, suspenseful British storyteller voice.');
                        }
                      }}
                      required
                      style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', padding: '8px 10px', color: '#fff', fontSize: '0.8rem' }}
                    />
                    {adminVoiceUrl && (
                      <span style={{ fontSize: '0.7rem', color: '#34d399', marginTop: '3px', display: 'block' }}>
                        Detected ID: {extractVoiceId(adminVoiceUrl)}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div className="admin-form-group">
                      <label style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>Display Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Nathaniel C"
                        value={adminVoiceName}
                        onChange={(e) => setAdminVoiceName(e.target.value)}
                        required
                        style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', padding: '8px 10px', color: '#fff', fontSize: '0.8rem' }}
                      />
                    </div>
                    <div className="admin-form-group">
                      <label style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>Gender</label>
                      <select
                        value={adminVoiceGender}
                        onChange={(e) => setAdminVoiceGender(e.target.value)}
                        style={{ background: '#181b26', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', padding: '8px 10px', color: '#fff', fontSize: '0.8rem' }}
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Neutral">Neutral</option>
                      </select>
                    </div>
                  </div>

                  <div className="admin-form-group">
                    <label style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>Voice Style / Accent</label>
                    <input
                      type="text"
                      placeholder="e.g. British Calm & Suspense"
                      value={adminVoiceStyle}
                      onChange={(e) => setAdminVoiceStyle(e.target.value)}
                      style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', padding: '8px 10px', color: '#fff', fontSize: '0.8rem' }}
                    />
                  </div>

                  <div className="admin-form-group">
                    <label style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>Description</label>
                    <input
                      type="text"
                      placeholder="e.g. Deep, calm narrative voice for relaxed music sessions"
                      value={adminVoiceDesc}
                      onChange={(e) => setAdminVoiceDesc(e.target.value)}
                      style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', padding: '8px 10px', color: '#fff', fontSize: '0.8rem' }}
                    />
                  </div>

                  <div className="admin-form-group">
                    <label style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>Preview Quote (Sample Phrase)</label>
                    <input
                      type="text"
                      placeholder="e.g. Hello, I am ready to curate your music on Musicly."
                      value={adminVoiceSample}
                      onChange={(e) => setAdminVoiceSample(e.target.value)}
                      style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', padding: '8px 10px', color: '#fff', fontSize: '0.8rem' }}
                    />
                  </div>

                  {/* API Key Toggle */}
                  <div style={{ marginTop: '2px' }}>
                    <button
                      type="button"
                      onClick={() => setShowApiKeySetting(!showApiKeySetting)}
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '0.72rem', cursor: 'pointer', padding: 0 }}
                    >
                      {showApiKeySetting ? 'Hide ElevenLabs API Key Override' : '+ Configure ElevenLabs API Key Override'}
                    </button>
                    {showApiKeySetting && (
                      <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                        <input
                          type="password"
                          placeholder="Paste ElevenLabs xi-api-key"
                          value={adminApiKey}
                          onChange={(e) => setAdminApiKey(e.target.value)}
                          style={{ flex: 1, background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '6px 8px', color: '#fff', fontSize: '0.75rem' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setCustomElevenLabsApiKey(adminApiKey);
                            setAdminVoiceFeedback({ type: 'success', message: 'API key saved locally.' });
                            setTimeout(() => setAdminVoiceFeedback(null), 3000);
                          }}
                          style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', borderRadius: '6px', padding: '0 10px', fontSize: '0.72rem', cursor: 'pointer' }}
                        >
                          Save
                        </button>
                      </div>
                    )}
                  </div>

                  {adminVoiceFeedback && (
                    <div style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      background: adminVoiceFeedback.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                      color: adminVoiceFeedback.type === 'success' ? '#34d399' : '#f87171',
                      border: `1px solid ${adminVoiceFeedback.type === 'success' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`
                    }}>
                      {adminVoiceFeedback.message}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={adminVoiceSaving}
                    style={{
                      marginTop: '6px',
                      background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#ffffff',
                      padding: '9px 14px',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      boxShadow: '0 4px 14px rgba(99, 102, 241, 0.3)'
                    }}
                  >
                    <Plus size={16} />
                    <span>{adminVoiceSaving ? 'Publishing...' : 'Save & Publish Voice'}</span>
                  </button>
                </form>
              </div>

              {/* List Column: Active & Custom Voices */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <span style={{ fontSize: '0.94rem', fontWeight: 600, color: '#f1f5f9' }}>
                    Available Voices ({voiceList.length})
                  </span>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                    Includes Nathaniel C, Curated Voices & Admin Additions
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '520px', overflowY: 'auto', paddingRight: '4px' }}>
                  {voiceList.map((v) => {
                    const isPreviewing = adminPreviewVoiceId === v.id;
                    return (
                      <div
                        key={v.id}
                        style={{
                          background: 'rgba(255, 255, 255, 0.03)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          borderRadius: '12px',
                          padding: '12px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px'
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#ffffff' }}>{v.name}</span>
                            {v.isFeatured && (
                              <span style={{ fontSize: '0.65rem', background: 'rgba(234, 179, 8, 0.2)', color: '#facc15', border: '1px solid rgba(234, 179, 8, 0.35)', padding: '1px 5px', borderRadius: '4px' }}>
                                Featured
                              </span>
                            )}
                            {v.provider === 'elevenlabs' ? (
                              <span style={{ fontSize: '0.65rem', background: 'rgba(56, 189, 248, 0.15)', color: '#7dd3fc', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '1px 5px', borderRadius: '4px' }}>
                                ElevenLabs
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.65rem', background: 'rgba(148, 163, 184, 0.15)', color: '#cbd5e1', border: '1px solid rgba(148, 163, 184, 0.25)', padding: '1px 5px', borderRadius: '4px' }}>
                                System Native
                              </span>
                            )}
                            {v.isCustom && (
                              <span style={{ fontSize: '0.65rem', background: 'rgba(168, 85, 247, 0.2)', color: '#c084fc', border: '1px solid rgba(168, 85, 247, 0.35)', padding: '1px 5px', borderRadius: '4px' }}>
                                Admin Added
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                            {v.gender} • {v.style || v.accent || 'Natural'} • <span style={{ fontFamily: 'monospace', color: '#93c5fd' }}>{v.id}</span>
                          </div>
                          {v.description && (
                            <div style={{ fontSize: '0.72rem', color: 'rgba(255, 255, 255, 0.4)', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {v.description}
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={async () => {
                              if (adminPreviewVoiceId === v.id) {
                                stopVoicePreview();
                                setAdminPreviewVoiceId(null);
                                return;
                              }
                              setAdminPreviewVoiceId(v.id);
                              try {
                                await playVoicePreview(v);
                              } catch (err) {
                                console.warn(err);
                              } finally {
                                setAdminPreviewVoiceId(null);
                              }
                            }}
                            style={{
                              background: isPreviewing ? 'rgba(236, 72, 153, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                              border: `1px solid ${isPreviewing ? 'rgba(236, 72, 153, 0.5)' : 'rgba(255, 255, 255, 0.15)'}`,
                              color: isPreviewing ? '#f472b6' : '#fff',
                              borderRadius: '8px',
                              padding: '5px 10px',
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Play size={11} fill="currentColor" />
                            <span>{isPreviewing ? 'Playing' : 'Preview'}</span>
                          </button>

                          {v.isCustom && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (window.confirm(`Are you sure you want to remove the voice "${v.name}"?`)) {
                                  try {
                                    await deleteCustomVoice(v.id);
                                  } catch (err) {
                                    alert('Failed to delete voice: ' + err.message);
                                  }
                                }
                              }}
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#f87171',
                                cursor: 'pointer',
                                padding: '6px',
                                borderRadius: '6px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}
                              title="Delete custom voice"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* INLINE EDIT MODAL OVERLAY */}
        {editingTrack && (
          <div className="admin-submodal-overlay" onClick={() => setEditingTrack(null)}>
            <div className="admin-submodal-panel" onClick={(e) => e.stopPropagation()}>
              <div className="submodal-header">
                <h4>Edit Public Track</h4>
                <button className="glass-close-btn bookmark-close-btn" onClick={() => setEditingTrack(null)} title="Close" aria-label="Close">
                  <X size={15} />
                </button>
              </div>
              <div className="submodal-body">
                <div className="admin-form-group">
                  <label>Title</label>
                  <input 
                    type="text" 
                    value={editTitle} 
                    onChange={(e) => setEditTitle(e.target.value)} 
                  />
                </div>
                <div className="admin-form-group">
                  <label>Artist</label>
                  <input 
                    type="text" 
                    placeholder="Unknown"
                    value={editArtist} 
                    onChange={(e) => setEditArtist(e.target.value)} 
                  />
                </div>
                <div className="admin-form-group">
                  <label>Sections / Moods</label>
                  <div className="admin-chips-picker">
                    {Array.from(new Set([...getAvailableSections(editLanguage), ...editSections])).map(sec => {
                      const isSel = editSections.includes(sec);
                      return (
                        <button 
                          key={sec}
                          type="button"
                          className={`admin-picker-chip ${isSel ? 'selected' : ''}`}
                          onClick={() => toggleEditSection(sec)}
                        >
                          {isSel && <Check size={12} />} {sec}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="admin-form-group">
                  <label>Language</label>
                  <div className="admin-chips-picker">
                    {AVAILABLE_LANGUAGES.map(lang => (
                      <button 
                        key={lang}
                        type="button"
                        className={`admin-picker-chip ${editLanguage === lang ? 'selected' : ''}`}
                        onClick={() => setEditLanguage(lang)}
                      >
                        {editLanguage === lang && <Check size={12} />} {lang}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="admin-form-group">
                  <label>
                    <FileAudio size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Audio Source (YouTube URL or Upload Audio File)
                  </label>
                  <div className="admin-input-file-combo">
                    <input 
                      type="text" 
                      placeholder="https://www.youtube.com/watch?v=... or direct audio link"
                      value={editFileObject ? `[New Audio File: ${editFileObject.name}]` : editAudioUrl} 
                      onChange={(e) => {
                        setEditAudioUrl(e.target.value);
                        setEditFileObject(null);
                        setEditFileError('');
                      }}
                      disabled={!!editFileObject}
                    />
                    <input 
                      type="file" 
                      ref={editFileInputRef}
                      accept="audio/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          if (!file.type.startsWith('audio/')) {
                            setEditFileError('Please select a valid audio file (MP3, WAV, M4A, OGG)');
                            return;
                          }
                          setEditFileObject(file);
                          setEditFileError('');
                          playTingSound();
                        }
                      }}
                    />
                    <button 
                      type="button" 
                      className={`admin-secondary-file-btn ${editFileObject ? 'has-file' : ''}`}
                      onClick={() => editFileInputRef.current?.click()}
                      title="Upload local MP3/WAV file from your computer"
                    >
                      <Upload size={14} /> {editFileObject ? 'Change File' : 'Upload File'}
                    </button>
                  </div>

                  {editFileObject && (
                    <div className="admin-edit-file-info">
                      <span className="admin-file-badge">
                        <FileAudio size={12} /> {editFileObject.name} ({(editFileObject.size / (1024 * 1024)).toFixed(1)} MB)
                      </span>
                      <button 
                        type="button" 
                        className="admin-clear-edit-file"
                        onClick={() => {
                          setEditFileObject(null);
                          if (editFileInputRef.current) editFileInputRef.current.value = '';
                        }}
                        title="Remove file and use URL instead"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}

                  {editFileError && (
                    <div className="admin-alert error" style={{ marginTop: '6px' }}>
                      <AlertCircle size={13} /> {editFileError}
                    </div>
                  )}
                  <span className="admin-form-hint">
                    Enter a new YouTube/audio URL or upload an audio file to replace this track's stream.
                  </span>
                </div>
              </div>
              <div className="submodal-footer">
                <button className="admin-cancel-btn" onClick={() => setEditingTrack(null)} disabled={isSavingEdit}>Cancel</button>
                <button className="admin-publish-action-btn" onClick={handleSaveEdit} disabled={isSavingEdit}>
                  {isSavingEdit ? (
                    <>
                      <RefreshCw size={13} className="spin-slow" style={{ marginRight: 6 }} />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
