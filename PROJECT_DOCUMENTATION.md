# Musicly — Complete Architecture, Tech Stack & Engineering Reference

> **Repository:** `d:\apps\Musicly` (`https://github.com/Tripam007/Musicly2.0.git`)  
> **App Type:** Single-Page Web Application (React + Vite) with Serverless APIs, Firebase Backend, Local IndexedDB Persistence, Web Audio / YouTube Hybrid Playback, Voice AI, and Computer-Vision Air Gestures.

---

## 1. Executive Summary

**Musicly** is a cinematic, Apple-inspired glassmorphic music streaming and ambient experience web application. It combines:
- **Hybrid Audio Playback**: Seamless playback across local/uploaded audio files, curated/public Firestore tracks, synthesized Web Audio ambience, and YouTube audio streams — with Spotify-style 2-second seamless crossfading, equalizer presets, and OS MediaSession / Bluetooth headphone hardware control integration.
- **Immersive Visual Scenes**: Multiple interactive, audio-reactive, and animated environments (`MinimalStudioScene`, `VinylScene`, `AfterglowScene`, `VelocityScene`, `ChooseYourVibeScene`, `VisionSpatialGallery`) plus semantic song-vibe wallpaper matching.
- **Hands-Free Voice AI ("Hey Musicly")**: Dual-provider speech recognition (Browser Web Speech / Google Cloud STT & ElevenLabs Scribe) and TTS (ElevenLabs & Google Cloud TTS), conversational AI agents, multilingual command parsing (English, Hindi, Bengali, Hinglish), and a centralized `MusiclyActionRegistry`.
- **Air AI (Computer-Vision Hand & Face Gestures)**: Real-time MediaPipe hand/face landmark tracking paired with both a custom JS inference/training pipeline and a Python `scikit-learn` ML pipeline.
- **Offline-First + Cloud Sync**: Local `IndexedDB` (`MusiclyAppDB`) for zero-latency custom tracks/blobs paired with Firebase Authentication, Cloud Firestore real-time collections, and Firebase Cloud Functions.

---

## 2. Complete Tech Stack

### 2.1 Frontend Core & Build System
| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Framework** | `react` / `react-dom` | `^19.2.8` | Component architecture, hooks, state management |
| **Bundler / Dev Server** | `vite` + `@vitejs/plugin-react` | `^8.2.2` / `^6.1.0` | Fast HMR, Rollup manual chunking (`react-vendor`, `firebase-vendor`, `mediapipe-vendor`, `lucide-vendor`), custom `/api/youtube-search` dev/preview middleware |
| **Styling** | `tailwindcss` + `@tailwindcss/vite` + `postcss` + `autoprefixer` | `^4.3.3` | Utility-first CSS + custom Apple-glass CSS modules in `src/styles/` |
| **Class Utilities** | `clsx`, `tailwind-merge` | `^2.1.1` / `^3.7.0` | Conditional class merging (`src/lib/utils.ts`) |
| **Icons** | `lucide-react` | `^1.38.0` | UI iconography |
| **3D & Visual Effects** | `three`, `canvas-confetti`, `falling-leaves` | `^0.186.1` / `^1.9.4` / `^0.1.0` | 3D intro scene (`src/intro/`), celebration particles, ambient falling leaves |
| **TypeScript / Linting** | `typescript` (`^7.0.2`), `oxlint` (`^1.79.0`) | — | Type checking & fast linting |

### 2.2 AI, Computer Vision & Audio APIs
| Domain | Technology / Package | Purpose |
| :--- | :--- | :--- |
| **Hand & Face Tracking** | `@mediapipe/tasks-vision` (`^1.0.1`) | Real-time hand/face landmark detection for Air Controls |
| **Custom Gesture ML** | Browser JS (`src/utils/airAi*.js`) + Python (`ml/`: `numpy`, `scipy`, `scikit-learn`, `joblib`) | Custom dataset collection, preprocessing, model training (`src/data/airAiModel_v1.json`), and evaluation |
| **Wake Word & Browser STT** | Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) | 100% local offline wake-word spotting (`Hey`, `Hello`, `Hey Musicly`, etc.) |
| **Cloud STT / TTS** | **ElevenLabs** (Scribe v1/v2 STT, TTS, Conversational Agent WebSocket) & **Google Cloud** (`@google-cloud/speech`, `@google-cloud/text-to-speech`) | High-accuracy command transcription, persona TTS voices, and conversational replies |
| **Conversational LLM** | **Gemini Voice Agent** (`src/voice/GeminiVoiceAgent.js`) & **ElevenLabs Agent** | Natural-language music recommendations & Q&A |
| **Audio Playback** | Native `HTMLAudioElement` + Web Audio API + YouTube IFrame Player API | Dual-mode playback, crossfading, EQ (`audioEqualizer.js`), visualizer, ambient sound synthesis (`audioSynth.js`, `musicSynth.js`) |

### 2.3 Backend, Cloud & Deployment
| Service | Stack / Version | Purpose |
| :--- | :--- | :--- |
| **Firebase Client SDK** | `firebase` (`^12.18.0`) — Auth, Firestore, Storage, Functions (`us-central1`) | Google Sign-In, Email/Password auth, real-time public/user data sync, callable functions |
| **Firebase Cloud Functions** | Node `>=20`, `firebase-functions` (`^6.3.2`), `firebase-admin` (`^13.1.0`), TypeScript (`^5.7.3`) | `transcribeMusiclyCommand`, `generateMusiclyVoice`, `getConversationalAgentSignedUrl`, `interpretMusiclyCommand` |
| **Vercel Hosting & Serverless** | `vercel.json` + `api/youtube-search.js` | SPA static hosting, immutable `/assets/*` caching, `/api/youtube-search` serverless function |
| **Local Persistence** | Browser `IndexedDB` (`MusiclyAppDB` v2) & `localStorage` | Offline audio blob storage, user preferences, voice telemetry, tactile/streaming settings |

---

## 3. Repository Structure

```text
d:\apps\Musicly\
├── api/
│   └── youtube-search.js          # Vercel serverless endpoint (also mounted in Vite dev/preview)
├── assets/ & BG images/           # Source banners, wallpapers, video loops, storyboard assets
├── docs/
│   └── air-ai.md                  # Air AI gesture model documentation
├── functions/                     # Firebase Cloud Functions (TypeScript)
│   ├── package.json
│   └── src/
│       ├── index.ts               # Exports 4 callable cloud functions
│       └── voice/                 # Server-side Google/ElevenLabs voice handlers
├── ml/                            # Python Air AI ML pipeline
│   ├── requirements.txt           # numpy, scipy, scikit-learn, joblib
│   ├── dataset/
│   ├── preprocessing/
│   ├── training/
│   ├── evaluation/
│   └── models/
├── public/                        # Static assets served at /
│   ├── assets/                    # Voice previews (adam, alice, eric, etc.), intro video, wallpapers
│   ├── audio/                     # Local audio assets
│   └── models/                    # MediaPipe / ML model binaries
├── src/
│   ├── main.jsx                   # React root mount
│   ├── App.jsx                    # Master application orchestrator (~4,476 lines)
│   ├── firebase.js                # Firebase app, auth, firestore, storage, functions init
│   ├── index.css & App.css        # Global Tailwind & responsive styles
│   ├── components/                # UI modals, scenes, player, drawers, overlays (~52 files)
│   ├── data/                      # Static track catalog, quotes, studio themes, Air AI model JSON
│   ├── hooks/                     # Custom React hooks (headphone controls, shortcuts, tactile SFX)
│   ├── intro/                     # 3D Three.js intro & logo animation modules
│   ├── lib/utils.ts               # `cn()` Tailwind class helper
│   ├── styles/                    # Feature-specific CSS files (voice, scenes, modals, responsiveness)
│   ├── utils/                     # Engines, DB helpers, resolvers, TTS, ML inference (~44 modules)
│   └── voice/                     # Modular Voice AI engine + automated test suite (17 files)
├── firestore.rules                # Role-based Firestore security rules (admin & owner isolation)
├── firebase.json                  # Firebase Functions & Firestore config
├── vercel.json                    # Vercel rewrites & cache headers
├── vite.config.js                 # Vite plugins, alias `@ -> ./src`, chunk splitting, Wallhaven proxy
└── package.json                   # Scripts: dev, build, lint, preview
```

---

## 4. Core Architecture & End-to-End Workflows

### 4.1 Application Boot & Intro Sequence
1. **Entry**: `index.html` mounts `src/main.jsx` -> `src/App.jsx`.
2. **Opening / Intro**:
   - `CinematicOpeningScreen.jsx` / `AfterglowIntro.jsx` / `src/intro/MusiclyIntro.jsx` (Three.js `IntroScene.jsx`, `FloatingObjects.jsx`, `MusiclyLogo.jsx`, `Reflection.jsx`) render the opening animation.
   - `assetPreloader.js` preloads critical scene media and wallpapers.
3. **Hydration & Sync**:
   - `onAuthStateChanged` tracks the user session (`Guest` / `Email` / `Google`), assigning anonymous avatar state via `anonymousAvatars.js` when logged out.
   - Real-time Firestore listeners (`publicLibraryDB.js`, `publicPlaylistsDB.js`, `publicScenesDB.js`, `studioBackgroundsDB.js`, `realtimeListeners.js`, `realtimeTrackLikes.js`, `studioNotificationsDB.js`) hydrate public tracks, playlists, scenes, live wallpapers, active listener counts, and track likes.
   - `storageDB.js` opens `IndexedDB` (`MusiclyAppDB`, store `custom_audio_tracks`) to load locally uploaded audio files and custom YouTube-linked tracks.

---

### 4.2 Hybrid Audio Engine & Crossfade Workflow (`src/utils/audioEngine.js`)
`AudioEngine` is a **singleton** surviving all React re-renders, scene switches, and modal transitions.

```text
Track Selected
   │
   ├──► [Direct Audio / Blob / Resolved URL] ──► Native HTMLAudioElement (this.audio)
   │                                              ├── Optional Equalizer (audioEqualizer.js)
   │                                              └── 2s Crossfade (this.fadingOutAudio)
   │
   └──► [YouTube ID / Unresolved] ───────────► YouTube IFrame Bridge (youtubePlayer.js)
                                                  └── 1s Silent WAV Keepalive (retains OS MediaSession)
```

1. **Source Resolution**:
   - Uses `originalTrackResolver.js` and `isDirectPlayableAudio()` to decide between `'native'` (`HTMLAudioElement`) and `'youtube'` (`ytEngine`).
   - Custom uploaded files stored as `Blob`s in IndexedDB are converted to Object URLs for instant offline playback.
2. **Spotify-Style 2s Seamless Crossfade**:
   - Controlled via `streamingSettings.js` (`AudioSettingsModal.jsx` -> *Data & Streaming* -> **2s Seamless Blend** vs **Normal Playback**).
   - When `crossfadeEnabled` is `true`, `AudioEngine` monitors `currentTime` vs `duration`; 2 seconds before track end, it triggers `onTrackEnd` early while fading out the outgoing track on `this.fadingOutAudio` and fading in the incoming track on `this.audio` via `requestAnimationFrame`.
3. **Hardware & Shortcut Integration**:
   - `startMediaSessionKeepalive()` plays a minimal 8kHz silent WAV loop during YouTube playback so OS-level MediaSession controls (Bluetooth AirPods/headphones play/pause/next/prev via `useHeadphoneControls.js`) remain bound to Musicly.
   - `BluetoothAirpodsOverlay.jsx` displays the AirPods-style connection HUD across devices.

---

### 4.3 Scenes, Visuals & Vibe Matching
Musicly supports rich visual modes selectable from `SceneSelector.jsx` and configured in `App.jsx`:
- **`MinimalStudioScene.jsx`**: Minimalist studio canvas with live/static wallpapers, interactive hotspots (`InteractiveBackdropHotspots.jsx`, `HeavensDoorHotspot.jsx`, `LofiTurntableHotspot.jsx`, `RetroTVMonitor.jsx`), floating waveform scrubber, and **Auto Vibe Wallpaper** mode (`vibeWallpaperMatcher.js` + `studioBackgroundsDB.js`), which analyzes the currently playing song's genre/title/mood/language (e.g., restricting Route 66 Americana exclusively to Country tracks) to select matching backgrounds.
- **`VinylScene.jsx`**: Tactile spinning vinyl record player with tonearm, theme palettes (`StudioThemePaletteModal.jsx`, `themeExtractor.js`, `aiThemeGenerator.js`), and ambient mixer (`AmbientMixer.jsx`).
- **`AfterglowScene.jsx` & `AfterglowCinematicFilm.jsx`**: Cinematic atmospheric scenes with `ShootingStarSky.jsx` and `LiquidGlassCanvas.jsx`.
- **`VelocityScene.jsx` & `CircularGalleryScene.jsx`**: Dynamic motion & circular spatial track galleries.
- **`ChooseYourVibeScene.jsx` & `VisionSpatialGallery.jsx`**: Apple Vision-inspired spatial 4-quadrant vibe selector and gallery.
- **`AboutUsExperience.jsx` & `TheMusiclyStory.jsx`**: Interactive brand story featuring `SkullRevealOverlay.jsx` (scroll-driven face-to-skull transition with synced audio) and `AboutCreationView.jsx`.

---

### 4.4 Voice AI System (`src/voice/`)
The Voice AI subsystem is built around a deterministic state machine (`VOICE_STATES` in `voiceConfig.js`) coordinated by `VoiceControlManager.js`.

#### State Machine Flow
```text
IDLE ──(start)──► LISTENING_FOR_WAKE_WORD ──("Hey" / "Hello" / "Hey Musicly")──► WAKE_WORD_DETECTED
                        ▲                                                               │
                        │                                                    (chime + optional tail)
                        │                                                               ▼
                    COOLDOWN ◄──(action/TTS complete)── EXECUTING_ACTION ◄── PROCESSING_COMMAND ◄── LISTENING_FOR_COMMAND
```

#### Key Modules
- **`WakeWordManager.js`**:
  - Runs 100% locally via `SpeechRecognition` (`continuous = true`, `interimResults = true`, `maxAlternatives = 5`).
  - Matches standalone `"Hey"`, `"Hello"`, accent/whisper variants (`hay`, `hei`, `hi`, `helo`, `hullo`, `aye`), and full phrases (`"Hey Musicly"`, `"Okay Musicly"`), while rejecting false positives (`"hey google"`, `"hello world"`, etc.).
  - Supports single-breath tail commands (e.g., `"Hey Musicly play Faasle"` -> skips command wait and immediately parses `"play Faasle"`).
  - Includes rolling interim buffer checks, mode reset (`'WAKE'` vs `'COMMAND'`), exponential backoff restart recovery, and `onError` propagation.
- **`VoiceControlManager.js`**:
  - Coordinates `WakeWordManager`, `VoiceRecorder` (Opus `MediaRecorder` with RMS silence detection), `VoiceCommandClient`, `VoiceCommandParser`, `MusiclyActionRegistry`, and `VoiceResponseManager`.
  - Supports **Google Web Speech**, **ElevenLabs Scribe** (mic handoff from wake spotter to `VoiceRecorder`), **ElevenLabs Conversational Agent** (`ConversationalAgentClient.js`), and **Gemini Voice Agent** (`GeminiVoiceAgent.js`).
  - Tracks real command latency & success/failure telemetry in `localStorage` (`musicly_voice_analytics`), displayed in `VoiceSettingsModal.jsx` and `VoiceDebugPanel.jsx`.
- **`VoiceCommandParser.js` & `normalization.js`**:
  - Multilingual intent matching (English, Hindi, Bengali, Hinglish) and fuzzy catalog matching (`fuzzySearch.js`) with ambiguity detection (`AMBIGUOUS_CHOICE` when multiple songs match, e.g. `"Faasle"` vs `"Faasle (Remix)"`).
- **`MusiclyActionRegistry.js`**:
  - Centralized action dispatcher registered in `App.jsx` for playback, seeking, volume, shuffle/repeat, likes, scenes, ambience, playlists, navigation, and general AI answers.
- **Automated Tests**: `node src/voice/voiceControl.test.js` runs **67 unit tests** covering wake word detection, false-positive gatekeeping, playback/seek/volume/scene commands, multilingual intents, ambiguity resolution, and registry execution.

---

### 4.5 Air AI (Hand & Face Gesture Controls)
1. **Tracking**: `airControlsService.js` initializes `@mediapipe/tasks-vision` (`HandLandmarker` / face tracking) on webcam frames.
2. **Classification**:
   - Rule-based + ML inference via `airGestureClassifier.js`, `faceGestureClassifier.js`, and `airAiInferenceEngine.js` using weights in `src/data/airAiModel_v1.json`.
3. **In-App & Offline Training**:
   - Users/Admins can collect labeled gesture samples (`AirAiDatasetCollector.jsx`), train/inspect (`airAiTrainer.js`, `AirAiAdminDashboard.jsx`), or run the Python training pipeline in `ml/` (`preprocessing/`, `training/`, `evaluation/`).
4. **UI Feedback**: `AirControlsModal.jsx`, `AirControlsPreview.jsx`, `AirControlsFeedback.jsx`, `AirInstructionsGlassBox.jsx`.

---

### 4.6 Backend, Cloud Functions & Security

#### Vercel Serverless (`/api/youtube-search.js`)
- Queries YouTube search results, disambiguates artist vs. track title using `KNOWN_ARTISTS`, collaboration tags (`feat.`, `ft.`), and channel name matching, and scores results via `scoreSearchMatch` (`src/utils/fuzzySearch.js`).
- Mounted in production by Vercel and locally by `youtubeSearchDevPlugin()` inside `vite.config.js`.

#### Firebase Cloud Functions (`functions/src/index.ts`)
Four `onCall` functions in `us-central1`:
1. `transcribeMusiclyCommand`: Server-side `@google-cloud/speech` transcription.
2. `generateMusiclyVoice`: Server-side `@google-cloud/text-to-speech` synthesis.
3. `getConversationalAgentSignedUrl`: Issues authenticated WebSocket URLs for ElevenLabs Conversational Agents.
4. `interpretMusiclyCommand`: Server-side NLU/command interpretation fallback.

#### Firestore Collections & Security (`firestore.rules`)
- **Public Read / Admin Write**: `public_tracks`, `public_deleted_tracks`, `public_scenes`, `public_scene_visuals`, `public_scene_overrides`, `public_settings`, `public_playlists`.
- **Realtime Community**: `active_listeners`, `track_likes`, `song_requests`, `feedback`, `coffee_donations`.
- **Owner-Isolated Private Data**: `users/{userId}` and `users/{userId}/{allPaths=**}` (protected against IDOR and `role` privilege escalation; admin is `tripambiswas007@gmail.com` or `role == 'admin'`).

---

## 5. Development, Testing & Deployment Workflows

### Local Development
```bash
npm install
npm run dev          # Starts Vite dev server + /api/youtube-search + /api/wallhaven proxy
```

### Verification & Linting
```bash
node src/voice/voiceControl.test.js   # Run all 67 Voice AI unit tests
npm run lint                          # Run oxlint across the codebase
npm run build                         # Build production client bundle to dist/
npm run preview                       # Preview production build locally
```

### Cloud Functions & Deployment
- **Frontend (Vercel)**: Push to `main` on GitHub (`Tripam007/Musicly2.0`) or deploy via Vercel CLI. `vercel.json` rewrites all routes to `/index.html` and sets immutable cache headers on `/assets/*`.
- **Firebase Functions**:
  ```bash
  cd functions
  npm install
  npm run build        # Compiles TypeScript (src/ -> lib/)
  npm run deploy       # Deploys functions to Firebase project musicly-9fb78
  ```

---

## 6. Key Files Quick-Reference

| File | Responsibility |
| :--- | :--- |
| [App.jsx](file:///d:/apps/Musicly/src/App.jsx) | Global state, scene routing, modal orchestration, Voice/Air/Audio integration |
| [audioEngine.js](file:///d:/apps/Musicly/src/utils/audioEngine.js) | Singleton HTML5 + YouTube audio engine, 2s crossfade, MediaSession keepalive |
| [storageDB.js](file:///d:/apps/Musicly/src/utils/storageDB.js) | IndexedDB (`MusiclyAppDB`) + Firestore custom track persistence |
| [firebase.js](file:///d:/apps/Musicly/src/firebase.js) | Firebase Auth, Firestore, Storage, Functions initialization |
| [VoiceControlManager.js](file:///d:/apps/Musicly/src/voice/VoiceControlManager.js) | Voice AI state machine, STT/TTS routing, telemetry |
| [WakeWordManager.js](file:///d:/apps/Musicly/src/voice/WakeWordManager.js) | Local wake-word spotting (`Hey` / `Hello` / `Hey Musicly`) & error recovery |
| [voiceConfig.js](file:///d:/apps/Musicly/src/voice/voiceConfig.js) | Voice states, providers, personalities, action enums |
| [airControlsService.js](file:///d:/apps/Musicly/src/utils/airControlsService.js) | MediaPipe webcam gesture tracking service |
| [vibeWallpaperMatcher.js](file:///d:/apps/Musicly/src/utils/vibeWallpaperMatcher.js) | Semantic song-vibe to wallpaper matcher |
| [youtube-search.js](file:///d:/apps/Musicly/api/youtube-search.js) | Serverless YouTube search & artist/title disambiguation |
| [vite.config.js](file:///d:/apps/Musicly/vite.config.js) | Vite build config, manual chunks, local API/Wallhaven proxies |
| [firestore.rules](file:///d:/apps/Musicly/firestore.rules) | Firestore RBAC & collection access control |
