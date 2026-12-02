/**
 * VoiceCommandParser.js
 * 
 * Production Natural Language Intent & Slot Parser for Musicly Voice AI.
 * Pipeline:
 * RAW TRANSCRIPT -> LOWERCASE -> TRIM -> PUNCTUATION NORMALIZATION
 * -> SPEECH NORMALIZATION (Numbers/Aliases) -> MULTILINGUAL MAPPING
 * -> INTENT DETECTION -> ENTITY EXTRACTION -> MULTI-LAYER CONFIDENCE
 * -> ACTION & AMBIGUITY RESOLUTION.
 */

import { MUSICLY_ACTIONS } from './voiceConfig.js';
import {
  normalizeText,
  normalizeNumbers,
  stringSimilarity,
  mapMultilingualPhrase
} from './normalization.js';

export class VoiceCommandParser {
  /**
   * Parse a raw transcript into a structured, validated action.
   * 
   * @param {string} rawTranscript - Raw speech string returned from STT
   * @param {object} context - Current player context { allTracks, currentTrack, currentScene, allScenes, volume, isPlaying, favorites, isAdmin }
   * @param {number} speechConfidence - Confidence score from STT engine (0.0 - 1.0)
   * @returns {object} Parsed action object
   */
  static parse(rawTranscript, context = {}, speechConfidence = 0.90) {
    if (!rawTranscript || typeof rawTranscript !== 'string') {
      return {
        action: MUSICLY_ACTIONS.UNKNOWN,
        intentConfidence: 0,
        speechConfidence: 0,
        entityConfidence: 0,
        actionConfidence: 0,
        feedback: "Didn't catch that.",
        spokenText: "Sorry, I didn't hear a command."
      };
    }

    // 1. Pipeline: Normalize text
    let cleanLower = normalizeText(rawTranscript);

    // Strip leading or trailing wake words ("Hey", "Hello", "Hey Musicly", accent variants) & polite conversational prefixes
    cleanLower = cleanLower
      .replace(/^(?:(?:hey+|hello+|helo+|hallo+|hullo+|hay+|hei+|hi+|ey+|ay+|aye+|eh)\b(?:\s+(?:musicly|musically|music\s*ly|music\s*lee|assistant))?|(?:ok|okay)\s+(?:musicly|musically|music\s*ly|music\s*lee|assistant)|(?:musicly|musically|music\s*ly|music\s*lee|assistant))\b[,:\s]*/i, '')
      .replace(/^(?:(?:please|could you|can you|would you|will you|i want to|i'd like to|i would like to|i want you to|help me|go ahead and|let's|lets|tell me|show me|just)\s+)+/i, '')
      .replace(/\b(?:please|musicly|musically)\b$/i, '')
      .trim();

    // 2. Multilingual phrase translation (Hindi/Bengali/Hinglish -> Canonical)
    const { translated: canonicalText } = mapMultilingualPhrase(cleanLower);

    // 3. Normalize numbers on canonical text (e.g. "volume fifty" -> "volume 50")
    const withNumbers = normalizeNumbers(canonicalText);
    const text = withNumbers.trim();

    // 3. Low Speech Confidence Gate
    if (speechConfidence < 0.40) {
      return {
        action: MUSICLY_ACTIONS.UNKNOWN,
        rawCommand: rawTranscript,
        speechConfidence,
        intentConfidence: 0.3,
        actionConfidence: 0.3,
        feedback: "Could you repeat that?",
        spokenText: "I couldn't understand that. Please repeat."
      };
    }

    // 3.5. AMBIGUITY CANDIDATE SELECTION (When "Which one did you mean?" is active)
    if (context.ambiguousCandidates && context.ambiguousCandidates.length > 0) {
      const candidates = context.ambiguousCandidates;

      // Cancel / Dismiss
      if (/^(?:cancel|dismiss|never\s*mind|none|no|exit|stop)$/i.test(text)) {
        return {
          action: MUSICLY_ACTIONS.CANCEL,
          params: {},
          rawCommand: rawTranscript,
          intentConfidence: 0.99,
          speechConfidence,
          actionConfidence: 0.99,
          feedback: "Cancelled.",
          spokenText: "Cancelled."
        };
      }

      let selectedIndex = -1;
      if (/^(?:the\s+)?(?:first(?:\s+(?:one|1))?|one|1|number\s+(?:one|1)|1(?:st)?|top(?:\s+(?:one|1))?)$/i.test(text)) {
        selectedIndex = 0;
      } else if (/^(?:the\s+)?(?:second(?:\s+(?:one|2|two))?|two|2|number\s+(?:two|2)|2(?:nd)?|middle(?:\s+(?:one|2|two))?)$/i.test(text)) {
        selectedIndex = 1;
      } else if (/^(?:the\s+)?(?:third(?:\s+(?:one|3|three))?|three|3|number\s+(?:three|3)|3(?:rd)?|last(?:\s+(?:one|3|three))?|bottom(?:\s+(?:one|3|three))?)$/i.test(text)) {
        selectedIndex = 2;
      } else {
        // Check if user spoke a song title or artist that matches one of the candidates
        const cleanChoice = normalizeText(text.replace(/^(?:play|choose|select|pick)\s+/i, ''));
        const matchedCandIndex = candidates.findIndex(c => {
          const title = normalizeText(c.title || '');
          const artist = normalizeText(c.artist || '');
          return (cleanChoice.length >= 3 && (title.includes(cleanChoice) || cleanChoice.includes(title))) ||
                 (artist && cleanChoice.length >= 3 && (artist.includes(cleanChoice) || cleanChoice.includes(artist)));
        });
        if (matchedCandIndex !== -1) {
          selectedIndex = matchedCandIndex;
        }
      }

      if (selectedIndex >= 0 && selectedIndex < candidates.length) {
        const chosen = candidates[selectedIndex];
        return {
          action: MUSICLY_ACTIONS.PLAY_SEARCH_RESULT,
          params: {
            track: chosen,
            targetTrack: chosen
          },
          rawCommand: rawTranscript,
          intentConfidence: 0.98,
          speechConfidence,
          actionConfidence: 0.98,
          feedback: `Playing ${chosen.title}.`,
          spokenText: `Playing ${chosen.title}.`
        };
      }
    }

    // 4. CANCEL / DISMISS
    if (/^(cancel|nevermind|stop listening|close|dismiss|exit|chup|thamo)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.CANCEL,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.99,
        speechConfidence,
        actionConfidence: 0.99,
        feedback: "Cancelled.",
        spokenText: "Cancelled."
      };
    }

    // 5. VOICE ASSISTANT CONTROLS
    if (/^(stop talking|mute voice|mute musicly voice|voice off|turn voice off)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.VOICE_OFF,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Voice muted.",
        spokenText: "Voice muted."
      };
    }

    // 6. WHAT IS PLAYING / SONG QUERY
    if (/^(?:what\s+(?:song|track|music)\s+is\s+(?:this|playing)|what\s+is\s+playing|whats\s+playing|who\s+is\s+singing|who\s+sings\s+this|current\s+(?:song|track)|which\s+song\s+is\s+this|song\s+name|track\s+name|tell\s+me\s+the\s+song)$/i.test(text)) {
      const cur = context.currentTrack;
      const resp = cur ? `Currently playing ${cur.title}${cur.artist ? ' by ' + cur.artist : ''}.` : 'No music is currently playing.';
      return {
        action: MUSICLY_ACTIONS.WHAT_IS_PLAYING,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.99,
        speechConfidence,
        actionConfidence: 0.99,
        feedback: resp,
        spokenText: resp
      };
    }

    // 7. PLAYBACK CONTROLS
    // Play / Resume / Play me a song / Play something
    if (/^(?:play|resume|continue|unpause|start|start\s+(?:playing|playback|music|the\s+music|song|the\s+song)|play\s+(?:me\s+)?(?:a\s+|some\s+|any\s+|the\s+)?(?:songs?|tracks?|music|tunes?|something(?:\s+good)?)|play\s+(?:me\s+)?something|resume\s+(?:the\s+)?(?:music|song|playback))$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.PLAY,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Resuming playback.",
        spokenText: "Playing."
      };
    }

    // Pause / Stop
    if (/^(?:pause|stop|halt|hold\s*on|wait|freeze|pause\s+(?:music|the\s+music|song|the\s+song|playback|playing)|stop\s+(?:music|the\s+music|song|the\s+song|playback|playing))$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.PAUSE,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Music paused.",
        spokenText: "Paused."
      };
    }

    // Next Track / Skip
    if (/^(?:next|skip|next\s+(?:track|song|music)|play\s+next(?:\s+(?:track|song))?|skip\s+(?:this|track|song|to\s+next(?:\s+(?:track|song))?)|go\s+next|forward\s+track)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.NEXT_TRACK,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Playing next track.",
        spokenText: "Next track."
      };
    }

    // Previous Track / Rewind to previous
    if (/^(?:previous|prev|previous\s+(?:track|song)|prev\s+(?:track|song)|play\s+previous(?:\s+(?:track|song))?|go\s+back(?:\s+(?:a\s+song|track|song))?|back\s+song|last\s+(?:song|track))$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.PREVIOUS_TRACK,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Playing previous track.",
        spokenText: "Previous track."
      };
    }

    // Restart / Replay current song
    if (/^(?:restart|restart\s+(?:this\s+song|track|song)|replay|play\s+from\s+beginning|start\s+over|again)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.REPLAY,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Replaying track.",
        spokenText: "Replaying."
      };
    }

    // 8. SEEKING (Forward / Backward relative or absolute seconds)
    // E.g. "forward 10 seconds", "skip 30 seconds", "rewind 20 seconds", "go back 15 seconds"
    const seekMatch = text.match(/(?:skip|forward|jump|go|rewind|back)\s+(?:forward\s+|ahead\s+|back\s+)?(\d+)\s*(?:seconds?|secs?)?/i);
    if (seekMatch) {
      const seconds = parseInt(seekMatch[1], 10);
      const isBackward = /rewind|back/i.test(text);
      return {
        action: MUSICLY_ACTIONS.SEEK,
        params: {
          type: 'relative',
          direction: isBackward ? 'backward' : 'forward',
          offsetSeconds: seconds,
          seconds: isBackward ? -seconds : seconds
        },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: `${isBackward ? 'Rewound' : 'Skipped'} ${seconds} seconds.`,
        spokenText: `${isBackward ? 'Rewound' : 'Skipped'} ${seconds} seconds.`
      };
    }

    // 9. VOLUME CONTROLS
    // Absolute Volume: "volume 50", "set volume to 70", "volume at 80 percent", "turn it to 50"
    const volNumMatch = text.match(/(?:set\s+)?volume\s+(?:to\s+|at\s+)?(\d+)(?:\s*percent|%)?/i) ||
      text.match(/^(?:turn\s+(?:it\s+)?(?:up\s+|down\s+)?to\s+|volume\s+)(\d+)(?:\s*percent|%)?$/i);
    if (volNumMatch) {
      const val = parseInt(volNumMatch[1], 10);
      const clampedPercent = Math.max(0, Math.min(100, val));
      const decimalValue = clampedPercent / 100;
      return {
        action: MUSICLY_ACTIONS.SET_VOLUME,
        params: { value: decimalValue, percent: clampedPercent },
        rawCommand: rawTranscript,
        intentConfidence: 0.97,
        speechConfidence,
        actionConfidence: 0.97,
        feedback: `Volume set to ${clampedPercent}%.`,
        spokenText: `Volume set to ${clampedPercent} percent.`
      };
    }

    // Volume Up / Louder
    if (/^(?:volume\s+up|turn\s+(?:the\s+)?(?:volume\s+|it\s+)?up|louder|make\s+it\s+louder|increase\s+(?:the\s+)?volume|boost\s+volume|raise\s+(?:the\s+)?volume|up\s+volume|crank\s+it\s+up)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.VOLUME_UP,
        params: { step: 0.10 },
        rawCommand: rawTranscript,
        intentConfidence: 0.97,
        speechConfidence,
        actionConfidence: 0.97,
        feedback: "Volume increased.",
        spokenText: "Volume up."
      };
    }

    // Volume Down / Quieter
    if (/^(?:volume\s+down|turn\s+(?:the\s+)?(?:volume\s+|it\s+)?down|quieter|make\s+it\s+quieter|decrease\s+(?:the\s+)?volume|lower\s+(?:the\s+)?volume|drop\s+volume|reduce\s+(?:the\s+)?volume|down\s+volume)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.VOLUME_DOWN,
        params: { step: 0.10 },
        rawCommand: rawTranscript,
        intentConfidence: 0.97,
        speechConfidence,
        actionConfidence: 0.97,
        feedback: "Volume decreased.",
        spokenText: "Volume down."
      };
    }

    // Mute
    if (/^(?:mute|silence|turn\s+off\s+(?:the\s+)?(?:sound|audio|volume|music)|mute\s+(?:the\s+)?(?:sound|audio|volume|music|it|musicly)|quiet)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.MUTE,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Muted.",
        spokenText: "Muted."
      };
    }

    // Unmute
    if (/^(?:unmute|restore\s+(?:the\s+)?sound|turn\s+(?:the\s+)?sound\s+back\s+on|turn\s+on\s+(?:the\s+)?(?:sound|audio)|unmute\s+(?:the\s+)?(?:sound|audio|volume|it))$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.UNMUTE,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Unmuted.",
        spokenText: "Unmuted."
      };
    }

    // 10. SHUFFLE & REPEAT
    if (/^(?:shuffle|turn\s+shuffle\s+on|turn\s+on\s+shuffle|enable\s+shuffle|start\s+shuffle|shuffle\s+(?:on|songs|music|playlist))$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.TOGGLE_SHUFFLE,
        params: { value: true },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Shuffle enabled.",
        spokenText: "Shuffle on."
      };
    }
    if (/^(?:turn\s+shuffle\s+off|turn\s+off\s+shuffle|disable\s+shuffle|stop\s+shuffle|shuffle\s+off)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.TOGGLE_SHUFFLE,
        params: { value: false },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Shuffle disabled.",
        spokenText: "Shuffle off."
      };
    }

    if (/^(?:repeat|loop|turn\s+repeat\s+on|turn\s+on\s+repeat|enable\s+repeat|repeat\s+(?:on|this\s+song|song|track)|loop\s+(?:this\s+song|song|track))$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.TOGGLE_REPEAT,
        params: { mode: 'one' },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Repeating current track.",
        spokenText: "Repeating this song."
      };
    }
    if (/^(?:turn\s+repeat\s+off|turn\s+off\s+repeat|disable\s+repeat|stop\s+repeat|stop\s+loop|repeat\s+off|no\s+repeat)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.TOGGLE_REPEAT,
        params: { mode: 'off' },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Repeat turned off.",
        spokenText: "Repeat off."
      };
    }

    // 10. LIKE / FAVORITES
    if (/^(like|like this|like this song|favorite this|add to favorites|i love this song)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.LIKE,
        params: { trackId: context.currentTrack?.id },
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: "Added to favorites.",
        spokenText: "Added to favorites."
      };
    }
    if (/^(unlike|unlike this|remove from favorites|dislike this)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.UNLIKE,
        params: { trackId: context.currentTrack?.id },
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: "Removed from favorites.",
        spokenText: "Removed from favorites."
      };
    }

    // 11. NAVIGATION & MODALS
    if (/^(open my library|open library|show my library|show library|my music|open playlists|show playlists|show liked songs)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_LIBRARY,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: "Opening your library.",
        spokenText: "Opening your library."
      };
    }

    if (/^(go home|open home|home screen)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_HOME,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: "Navigated home.",
        spokenText: "Navigating home."
      };
    }

    if (/^(open settings|settings|keyboard shortcuts|show shortcuts)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_SETTINGS,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening settings.",
        spokenText: "Settings."
      };
    }

    if (/^(open feedback|give feedback|send feedback)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_FEEDBACK,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening feedback.",
        spokenText: "Opening feedback."
      };
    }

    if (/^(buy me a coffee|support musicly|open coffee)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_COFFEE,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening Coffee modal.",
        spokenText: "Opening coffee."
      };
    }

    if (/^(request song|request a song|song request)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.REQUEST_SONG,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening song requests.",
        spokenText: "Opening song request."
      };
    }

    // 12. AMBIENCE SOUNDSCAPES
    if (/^(turn ambience on|ambience on|start rain|play rain|enable ambience)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.AMBIENCE_ON,
        params: { value: true },
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: "Ambience turned on.",
        spokenText: "Ambience on."
      };
    }
    if (/^(turn ambience off|ambience off|stop rain|disable ambience|mute ambience)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.AMBIENCE_OFF,
        params: { value: false },
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: "Ambience turned off.",
        spokenText: "Ambience off."
      };
    }
    if (/^(toggle ambience|switch ambience)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.TOGGLE_AMBIENCE,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.94,
        speechConfidence,
        actionConfidence: 0.94,
        feedback: "Toggled ambience.",
        spokenText: "Ambience toggled."
      };
    }

    // 13. SCENE SWITCHING
    // E.g. "open Afterglow", "switch to Drive", "open Studio", "go to vinyl", "switch scene"
    const SCENE_ALIASES = {
      vinyl: 'vinyl',
      turntable: 'vinyl',
      'record player': 'vinyl',
      vintage: 'vinyl',
      minimal: 'minimal_studio',
      studio: 'minimal_studio',
      'minimal studio': 'minimal_studio',
      'after hours': 'vibe_carousel',
      afterhours: 'vibe_carousel',
      afterglow: 'vibe_carousel',
      vibe: 'vibe_carousel',
      carousel: 'vibe_carousel',
      'choose your vibe': 'vibe_carousel',
      cozy: 'cozy_bedroom',
      bedroom: 'cozy_bedroom',
      'cozy bedroom': 'cozy_bedroom',
      'cozy bedroom studio': 'cozy_bedroom'
    };

    const sceneMatch = text.match(/^(?:switch\s+to|change\s+to|open|go\s+to|show|enter|launch|switch\s+scene\s+to)\s+(?:the\s+)?([a-z0-9\s]+?)(?:\s+(?:scene|mode|view|room))?$/i);
    if (sceneMatch) {
      const queryScene = sceneMatch[1].trim().toLowerCase();
      const allScenes = context.allScenes || [];
      const aliasedId = SCENE_ALIASES[queryScene];
      const matchedScene = allScenes.find((s) => {
        const sName = normalizeText(s.name);
        const sId = normalizeText(s.id);
        return (
          (aliasedId && s.id === aliasedId) ||
          sName === queryScene ||
          sId === queryScene ||
          sName.includes(queryScene) ||
          stringSimilarity(sName, queryScene) > 0.75
        );
      });

      if (matchedScene) {
        return {
          action: MUSICLY_ACTIONS.CHANGE_SCENE,
          params: { scene: matchedScene, sceneId: matchedScene.id, sceneName: matchedScene.name },
          rawCommand: rawTranscript,
          intentConfidence: 0.95,
          speechConfidence,
          entityConfidence: 0.96,
          actionConfidence: 0.95,
          feedback: `Switching to ${matchedScene.name}.`,
          spokenText: `Switching to ${matchedScene.name}.`
        };
      }
    }

    if (/^(switch scene|next scene|change scene)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.NEXT_SCENE,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Switching scene.",
        spokenText: "Switching scene."
      };
    }

    // 13.5 GENRE, LANGUAGE & PLAYLIST PLAYBACK
    const GENRE_ALIASES = {
      all: 'All',
      'all songs': 'All',
      everything: 'All',
      retro: 'Retro',
      classic: 'Retro',
      indie: 'Indie',
      lofi: 'Lo-Fi',
      'lo fi': 'Lo-Fi',
      'lo-fi': 'Lo-Fi',
      synthwave: 'Synthwave',
      synth: 'Synthwave',
      peace: 'Peace',
      peaceful: 'Peace',
      chill: 'Chill/Sleep',
      sleep: 'Chill/Sleep',
      'chill sleep': 'Chill/Sleep',
      ghazal: 'Ghazals',
      ghazals: 'Ghazals',
      country: 'Country'
    };

    const genreMatch = text.match(/^(?:play|switch\s+(?:genre\s+)?to|change\s+genre\s+to|open|filter\s+by)\s+(?:some\s+|the\s+)?([a-z\s-]+?)(?:\s+(?:songs?|music|tracks?|genre|vibes?|mode))?$/i);
    if (genreMatch) {
      const candidateGenre = genreMatch[1].trim().toLowerCase();
      if (GENRE_ALIASES[candidateGenre]) {
        const canonicalGenre = GENRE_ALIASES[candidateGenre];
        return {
          action: MUSICLY_ACTIONS.PLAY_GENRE,
          params: { genre: canonicalGenre },
          rawCommand: rawTranscript,
          intentConfidence: 0.95,
          speechConfidence,
          entityConfidence: 0.96,
          actionConfidence: 0.95,
          feedback: `Playing ${canonicalGenre}.`,
          spokenText: `Playing ${canonicalGenre} music.`
        };
      }

      const LANG_ALIASES = {
        english: 'English',
        hindi: 'Hindi',
        bengali: 'Bengali',
        bangla: 'Bengali',
        other: 'Other'
      };
      if (LANG_ALIASES[candidateGenre]) {
        const canonicalLang = LANG_ALIASES[candidateGenre];
        return {
          action: MUSICLY_ACTIONS.PLAY_LANGUAGE,
          params: { language: canonicalLang },
          rawCommand: rawTranscript,
          intentConfidence: 0.95,
          speechConfidence,
          entityConfidence: 0.96,
          actionConfidence: 0.95,
          feedback: `Playing ${canonicalLang} songs.`,
          spokenText: `Playing ${canonicalLang} songs.`
        };
      }
    }

    // Liked songs / Favorites / Named Playlist playback
    if (/^(?:play\s+(?:my\s+)?(?:liked\s+songs?|favorites?|favourites?))$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.PLAY_PLAYLIST,
        params: { isFavorites: true, playlistName: 'Liked Songs' },
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: 'Playing your liked songs.',
        spokenText: 'Playing your liked songs.'
      };
    }

    const playlistMatch = text.match(/^(?:play|open|start)\s+(?:my\s+|the\s+)?(.+?)\s+playlist$/i);
    if (playlistMatch) {
      const plQuery = normalizeText(playlistMatch[1]);
      const allPls = [...(context.userPlaylists || []), ...(context.publicPlaylists || [])];
      const matchedPl = allPls.find(p => {
        const pName = normalizeText(p.name || p.title || '');
        return pName === plQuery || pName.includes(plQuery) || stringSimilarity(pName, plQuery) >= 0.72;
      });
      if (matchedPl) {
        return {
          action: MUSICLY_ACTIONS.PLAY_PLAYLIST,
          params: { playlist: matchedPl, playlistName: matchedPl.name || matchedPl.title },
          rawCommand: rawTranscript,
          intentConfidence: 0.95,
          speechConfidence,
          entityConfidence: 0.94,
          actionConfidence: 0.95,
          feedback: `Playing ${matchedPl.name || matchedPl.title}.`,
          spokenText: `Playing ${matchedPl.name || matchedPl.title}.`
        };
      }
    }

    // 14. ADMIN ACTIONS (Checked for context.isAdmin)
    if (/^(open admin dashboard|admin dashboard|open admin)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.ADMIN_OPEN_DASHBOARD,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: "Opening admin dashboard.",
        spokenText: "Opening admin dashboard."
      };
    }
    if (/^(show feedback|open admin feedback|admin feedback)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.ADMIN_SHOW_FEEDBACK,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Showing feedback in dashboard.",
        spokenText: "Opening feedback dashboard."
      };
    }
    if (/^(open air ai|show air ai|air ai dashboard)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.ADMIN_SHOW_AIR_AI,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening Air AI dashboard.",
        spokenText: "Opening Air AI."
      };
    }
    if (/^(show song requests|open song requests admin)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.ADMIN_SHOW_REQUESTS,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Showing song requests.",
        spokenText: "Showing song requests."
      };
    }

    // Natural-language comfort / help phrases
    if (/^(?:what\s+can\s+you\s+(?:do|2)|help|help\s+me|commands)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.GENERAL_ANSWER,
        params: {
          answer: 'I can play songs or moods, control volume, switch scenes, toggle ambient sounds, dim lights, queue tracks, and open any page.'
        },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: 'Showing voice capabilities.',
        spokenText: 'I can play songs or moods, control volume, switch scenes, toggle ambient sounds, dim lights, queue tracks, and open any page.'
      };
    }
    if (/^(?:it'?s\s+)?too\s+loud$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.VOLUME_DOWN,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.93,
        speechConfidence,
        actionConfidence: 0.93,
        feedback: 'Lowering volume.',
        spokenText: 'Lowering volume.'
      };
    }
    if (/^(?:it'?s\s+)?too\s+dark$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.SET_BRIGHTNESS,
        params: { direction: 'up' },
        rawCommand: rawTranscript,
        intentConfidence: 0.93,
        speechConfidence,
        actionConfidence: 0.93,
        feedback: 'Brightening the room.',
        spokenText: 'Brightening the room.'
      };
    }
    if (/^(?:it'?s\s+)?too\s+bright$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.SET_BRIGHTNESS,
        params: { direction: 'down' },
        rawCommand: rawTranscript,
        intentConfidence: 0.93,
        speechConfidence,
        actionConfidence: 0.93,
        feedback: 'Dimming the lights.',
        spokenText: 'Dimming the lights.'
      };
    }
    if (/^(?:who\s+sings\s+this|what\s+song\s+is\s+this|what\s+track\s+is\s+this)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.WHAT_IS_PLAYING,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: 'Checking current track.',
        spokenText: 'Checking what is playing.'
      };
    }

    // 14.5 EXTENDED IN-APP CONTROLS (Ambient channels, Lighting, Queue, Moods, Navigation, Air Controls)
    // Close modals / panels
    if (/^(?:close|close\s+(?:this|modal|panel|drawer|window|all)|dismiss|exit\s+modal)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.CLOSE_MODALS,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Closed open panels.",
        spokenText: "Closed."
      };
    }

    // About Us / Story
    if (/^(?:open\s+about(?:\s+us)?|about\s+(?:us|musicly|page)|show\s+(?:the\s+)?story|open\s+(?:the\s+)?story)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_ABOUT_US,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: "Opening About Musicly.",
        spokenText: "Opening About Musicly."
      };
    }

    // Audio Settings / Equalizer
    if (/^(?:open\s+audio\s+settings|audio\s+settings|open\s+equalizer|equalizer|sound\s+settings)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_AUDIO_SETTINGS,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening audio settings.",
        spokenText: "Opening audio settings."
      };
    }

    // Keyboard Shortcuts & Command Palette & Upload
    if (/^(?:open\s+|show\s+)?(?:keyboard\s+)?shortcuts$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_SHORTCUTS,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Showing keyboard shortcuts.",
        spokenText: "Showing keyboard shortcuts."
      };
    }
    if (/^(?:open\s+|show\s+)?command\s+palette$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_COMMAND_PALETTE,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening command palette.",
        spokenText: "Opening command palette."
      };
    }
    if (/^(?:upload(?:\s+a)?\s+(?:song|track|music)|open\s+upload)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_UPLOAD,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening track uploader.",
        spokenText: "Opening uploader."
      };
    }

    // Air Controls (Hand Gestures)
    if (/^(?:turn\s+on|enable|start|activate)\s+(?:air\s+controls?|hand\s+gestures?|gestures?)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.TOGGLE_AIR_CONTROLS,
        params: { enabled: true },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Air controls enabled.",
        spokenText: "Air controls enabled."
      };
    }
    if (/^(?:turn\s+off|disable|stop|deactivate)\s+(?:air\s+controls?|hand\s+gestures?|gestures?)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.TOGGLE_AIR_CONTROLS,
        params: { enabled: false },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Air controls disabled.",
        spokenText: "Air controls disabled."
      };
    }
    if (/^(?:open\s+)?air\s+controls?\s+settings$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_AIR_CONTROLS_SETTINGS,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.94,
        speechConfidence,
        actionConfidence: 0.94,
        feedback: "Opening air controls settings.",
        spokenText: "Opening air controls settings."
      };
    }

    // Lighting / Brightness / Lamp
    const brightnessNumMatch = text.match(/^(?:set\s+)?(?:room\s+)?brightness\s+(?:to\s+)?(\d{1,3})\s*%?$/i);
    if (brightnessNumMatch) {
      const pct = Math.max(25, Math.min(115, parseInt(brightnessNumMatch[1], 10)));
      return {
        action: MUSICLY_ACTIONS.SET_BRIGHTNESS,
        params: { value: pct / 100 },
        rawCommand: rawTranscript,
        intentConfidence: 0.96,
        speechConfidence,
        actionConfidence: 0.96,
        feedback: `Brightness set to ${pct}%.`,
        spokenText: `Brightness set to ${pct} percent.`
      };
    }
    if (/^(?:dim\s+(?:the\s+)?lights?|darker|lower\s+brightness|brightness\s+down)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.SET_BRIGHTNESS,
        params: { direction: 'down' },
        rawCommand: rawTranscript,
        intentConfidence: 0.94,
        speechConfidence,
        actionConfidence: 0.94,
        feedback: "Dimming the lights.",
        spokenText: "Dimming the lights."
      };
    }
    if (/^(?:brighten\s+(?:the\s+)?(?:lights?|room)|brighter|increase\s+brightness|brightness\s+up)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.SET_BRIGHTNESS,
        params: { direction: 'up' },
        rawCommand: rawTranscript,
        intentConfidence: 0.94,
        speechConfidence,
        actionConfidence: 0.94,
        feedback: "Brightening the room.",
        spokenText: "Brightening the room."
      };
    }
    if (/^(?:toggle\s+(?:the\s+)?lamp|turn\s+(?:on|off)\s+(?:the\s+)?lamp)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.TOGGLE_LAMP,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Toggled room lamp.",
        spokenText: "Toggled lamp."
      };
    }

    // Specific Ambient Sounds & Mixer
    if (/^(?:open\s+(?:the\s+)?ambient(?:\s+sound)?\s+mixer|open\s+sound\s+mixer)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.OPEN_AMBIENT_MIXER,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Opening ambient mixer.",
        spokenText: "Opening ambient mixer."
      };
    }
    const ambientChannelMatch = text.match(/^(turn\s+on|enable|start|play|add|turn\s+off|disable|stop|remove)\s+(?:the\s+)?(rain|rainfall|thunder|cafe|coffee\s*shop|fire|fireplace|campfire|vinyl|crackle|keyboard|typing|bugs|crickets|forest|night)(?:\s+(?:sound|ambience|noise))?$/i);
    if (ambientChannelMatch) {
      const verb = ambientChannelMatch[1].toLowerCase();
      const sound = ambientChannelMatch[2].toLowerCase().replace(/\s+/g, '');
      const enabled = !/off|disable|stop|remove/.test(verb);
      return {
        action: MUSICLY_ACTIONS.SET_AMBIENT_SOUND,
        params: { sound, enabled },
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: enabled ? `Turning on ${sound} ambience.` : `Turning off ${sound} ambience.`,
        spokenText: enabled ? `Turned on ${sound}.` : `Turned off ${sound}.`
      };
    }

    // Queue & Random & Moods
    if (/^(?:clear\s+(?:the\s+)?queue|empty\s+queue)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.CLEAR_QUEUE,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Queue cleared.",
        spokenText: "Queue cleared."
      };
    }
    const queueMatch = text.match(/^(?:add\s+(.+?)\s+to\s+(?:the\s+)?queue|queue\s+(.+)|play\s+(.+?)\s+next)$/i);
    if (queueMatch) {
      const q = (queueMatch[1] || queueMatch[2] || queueMatch[3] || '').trim();
      if (q) {
        return {
          action: MUSICLY_ACTIONS.QUEUE_TRACK,
          params: { query: q },
          rawCommand: rawTranscript,
          intentConfidence: 0.93,
          speechConfidence,
          actionConfidence: 0.93,
          feedback: `Adding ${q} to queue.`,
          spokenText: `Adding ${q} to queue.`
        };
      }
    }
    if (/^(?:play\s+(?:a\s+)?random(?:\s+song)?|surprise\s+me|play\s+anything)$/i.test(text)) {
      return {
        action: MUSICLY_ACTIONS.PLAY_RANDOM,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.95,
        speechConfidence,
        actionConfidence: 0.95,
        feedback: "Playing a surprise track.",
        spokenText: "Playing a random song."
      };
    }
    const moodMatch = text.match(/^(?:play\s+(?:something\s+|some\s+)?)(chill|relax|relaxing|sleep|sleepy|focus|study|sad|happy|energetic|workout|romantic|late\s*night|night)(?:\s+(?:music|songs?|vibes?))?$/i);
    if (moodMatch) {
      const rawMood = moodMatch[1].toLowerCase().replace(/\s+/g, '');
      const mood = rawMood === 'relaxing' ? 'relax' : rawMood === 'sleepy' ? 'sleep' : rawMood === 'latenight' ? 'night' : rawMood;
      return {
        action: MUSICLY_ACTIONS.PLAY_MOOD,
        params: { mood },
        rawCommand: rawTranscript,
        intentConfidence: 0.93,
        speechConfidence,
        actionConfidence: 0.93,
        feedback: `Playing ${mood} music.`,
        spokenText: `Playing something ${mood}.`
      };
    }

    // 15. MUSIC SEARCH & PLAY ENTITY EXTRACTION
    // E.g. "play Faasle", "play something by Kaavish", "play Coldplay", "put on Yellow", "listen to Faasle", "search for Coldplay"
    const searchPlayMatch = text.match(/(?:play\s+something\s+(?:by|from)|play\s+(?:some\s+)?|search\s+(?:for\s+)?|find\s+|put\s+on\s+|listen\s+to\s+)(.+)/i);
    let rawSearchQuery = searchPlayMatch ? searchPlayMatch[1].trim() : text;

    // Clean extraneous filler words from song search query
    let searchQuery = rawSearchQuery
      .replace(/^(?:the\s+song|the\s+track|song\s+named|track\s+named|music\s+by|song\s+by)\s+/i, '')
      .replace(/\s+(?:please|now)$/i, '')
      .trim();

    // If search query is generic filler like "a song", "me a song", "music", "something"
    if (/^(?:(?:me\s+)?(?:a\s+|some\s+|any\s+)?(?:songs?|tracks?|music|something))$/i.test(searchQuery)) {
      return {
        action: MUSICLY_ACTIONS.PLAY,
        params: {},
        rawCommand: rawTranscript,
        intentConfidence: 0.98,
        speechConfidence,
        actionConfidence: 0.98,
        feedback: "Resuming playback.",
        spokenText: "Playing."
      };
    }

    if (searchQuery && searchQuery.length > 1) {
      const allTracks = context.allTracks || [];
      const cleanQuery = normalizeText(searchQuery);

      // Scored matching against Musicly Library
      const scoredTracks = allTracks.map((track) => {
        const titleNorm = normalizeText(track.title);
        const artistNorm = normalizeText(track.artist);
        const genreNorm = normalizeText(track.genre);

        let score = 0;
        let matchType = 'none';

        // 1. Exact match on title
        if (titleNorm === cleanQuery) {
          score = 1.0;
          matchType = 'exact_title';
        }
        // 2. Exact match on artist
        else if (artistNorm === cleanQuery) {
          score = 0.95;
          matchType = 'exact_artist';
        }
        // 3. Title contains query or query contains title
        else if (titleNorm.includes(cleanQuery) || cleanQuery.includes(titleNorm)) {
          const ratio = Math.min(titleNorm.length, cleanQuery.length) / Math.max(titleNorm.length, cleanQuery.length);
          score = 0.88 + ratio * 0.08;
          matchType = 'partial_title';
        }
        // 4. Artist contains query
        else if (artistNorm.includes(cleanQuery) || cleanQuery.includes(artistNorm)) {
          score = 0.85;
          matchType = 'partial_artist';
        }
        // 5. Genre contains query (e.g. "hindi songs", "lo-fi")
        else if (genreNorm.includes(cleanQuery) || cleanQuery.includes(genreNorm)) {
          score = 0.80;
          matchType = 'genre';
        }
        // 6. Fuzzy string similarity
        else {
          const titleSim = stringSimilarity(titleNorm, cleanQuery);
          const artistSim = stringSimilarity(artistNorm, cleanQuery);
          const bestSim = Math.max(titleSim, artistSim);
          if (bestSim >= 0.65) {
            score = bestSim * 0.85;
            matchType = 'fuzzy';
          }
        }

        return { track, score, matchType };
      });

      // Filter matches above threshold and sort descending
      const matches = scoredTracks.filter((m) => m.score >= 0.60).sort((a, b) => b.score - a.score);

      // Ambiguity Check (Phase 12):
      // Distinguish song title ambiguity (e.g. original vs remix) from general artist playback
      const isArtistRequest = matches.length > 1 && matches[0]?.matchType === 'exact_artist' && matches[1]?.matchType === 'exact_artist';
      const hasCloseCompetitor = !isArtistRequest && matches.length > 1 && (
        (matches[0].score - matches[1].score) < 0.15 ||
        (matches[1].score >= 0.88 && matches[1].track?.title?.toLowerCase().includes(cleanQuery))
      );

      if (hasCloseCompetitor && matches.length > 0) {
        const topCandidates = matches.slice(0, 3).map((m) => m.track);
        return {
          action: MUSICLY_ACTIONS.AMBIGUOUS_CHOICE,
          params: {
            candidates: topCandidates,
            query: searchQuery
          },
          rawCommand: rawTranscript,
          intentConfidence: 0.90,
          speechConfidence,
          entityConfidence: matches[0]?.score || 0.8,
          actionConfidence: 0.85,
          feedback: "Which one did you mean?",
          spokenText: "Which one did you mean?"
        };
      }

      // Strong single match found
      if (matches.length > 0) {
        const top = matches[0];
        const spokenTitle = top.track.title;
        return {
          action: MUSICLY_ACTIONS.PLAY_SEARCH_RESULT,
          params: {
            track: top.track,
            targetTrack: top.track,
            query: searchQuery,
            score: top.score,
            matchType: top.matchType
          },
          rawCommand: rawTranscript,
          intentConfidence: 0.94,
          speechConfidence,
          entityConfidence: top.score,
          actionConfidence: Math.round(((speechConfidence + top.score) / 2) * 100) / 100,
          feedback: `Playing ${spokenTitle}.`,
          spokenText: `Playing ${spokenTitle}.`
        };
      }

      // If user said "search for [x]", open drawer in search mode
      if (/^(?:search\s+for|search|find)\s+/i.test(text)) {
        return {
          action: MUSICLY_ACTIONS.SEARCH,
          params: { query: searchQuery },
          rawCommand: rawTranscript,
          intentConfidence: 0.92,
          speechConfidence,
          actionConfidence: 0.92,
          feedback: `Searching for ${searchQuery}.`,
          spokenText: `Searching for ${searchQuery}.`
        };
      }
    }

    // Default: UNKNOWN
    return {
      action: MUSICLY_ACTIONS.UNKNOWN,
      params: { rawText: text },
      rawCommand: rawTranscript,
      intentConfidence: 0.20,
      speechConfidence,
      entityConfidence: 0,
      actionConfidence: 0.20,
      feedback: "Command not recognized.",
      spokenText: "Sorry, I didn't recognize that command."
    };
  }
}
