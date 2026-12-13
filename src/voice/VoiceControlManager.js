/**
 * VoiceControlManager.js
 * 
 * Master coordinator for the Musicly Voice AI System.
 * Connects:
 * 1. WakeWordManager (Local offline "Hey Musicly" detector)
 * 2. VoiceRecorder (Opus MediaRecorder with real-time speech/silence detection)
 * 3. VoiceCommandClient (Firebase Cloud Functions -> Google Cloud STT & ElevenLabs TTS)
 * 4. VoiceCommandParser (Normalization, multilingual intents & fuzzy library matching)
 * 5. MusiclyActionRegistry (Centralized authoritative player action execution)
 * 6. VoiceResponseManager (ElevenLabs isolated playback with smooth music audio ducking)
 */

import { VOICE_STATES, MUSICLY_ACTIONS, DEFAULT_VOICE_CONFIG, VOICE_PROVIDERS, VOICE_PERSONALITIES } from './voiceConfig.js';
import { WakeWordManager } from './WakeWordManager.js';
import { VoiceRecorder } from './VoiceRecorder.js';
import { VoiceCommandClient } from './VoiceCommandClient.js';
import { VoiceCommandParser } from './VoiceCommandParser.js';
import { MusiclyActionRegistry } from './MusiclyActionRegistry.js';
import { VoiceResponseManager } from './VoiceResponseManager.js';
import { ConversationalAgentClient } from './ConversationalAgentClient.js';
import { geminiVoiceAgent } from './GeminiVoiceAgent.js';
import { getSelectedVoiceId, setSelectedVoiceId } from '../utils/voiceRegistryDB.js';

export class VoiceControlManager {
  constructor(options = {}) {
    const savedVoiceId = getSelectedVoiceId();
    this.config = { ...DEFAULT_VOICE_CONFIG, voiceId: savedVoiceId, ...options.config };
    this.state = VOICE_STATES.IDLE;
    this.listeners = new Set();
    this.permissionGranted = false;
    this.lastDebugInfo = null;
    this.commandTimeoutId = null;
    this.inactivityTimeoutId = null;
    this.inactivityDurationMs = 5 * 60 * 1000; // Auto-off after 5 minutes of no commands
    this.isVoiceControlActive = false;
    try {
      this.isVoiceControlActive = localStorage.getItem('musicly_voice_enabled') === 'true';
    } catch {}

    // Sub-components
    this.actionRegistry = MusiclyActionRegistry.getInstance();
    this.commandClient = new VoiceCommandClient({ functions: options.functions });
    this.recorder = new VoiceRecorder({
      maxDurationMs: this.config.maxCommandDurationMs,
      initialSilenceTimeoutMs: this.config.initialSilenceTimeoutMs,
      endOfSpeechSilenceMs: this.config.endOfSpeechSilenceMs,
      silenceThresholdRms: this.config.silenceThresholdRms,
    });

    this.wakeWordManager = new WakeWordManager({
      wakePhrase: this.config.wakePhrase,
      wakePhraseVariants: this.config.wakePhraseVariants,
      cooldownMs: this.config.wakeCooldownMs,
      lang: this.config.language,
      onWakeWord: (payload) => this._onWakeWordTriggered(payload),
      onError: (errCode, errMsg) => this._onWakeWordError(errCode, errMsg),
    });

    this.responseManager = new VoiceResponseManager({
      getCurrentVolume: options.getCurrentVolume,
      setTemporaryVolume: options.setTemporaryVolume,
      commandClient: this.commandClient,
      voiceId: this.config.voiceId,
      duckFactor: this.config.duckingVolumeRatio,
      enabled: this.config.enableVoiceResponses,
      duckingEnabled: this.config.enableDucking,
    });

    // Conversational AI WebSocket Client
    this.conversationTranscript = [];
    this.conversationalClient = new ConversationalAgentClient({
      commandClient: this.commandClient,
      actionRegistry: this.actionRegistry,
      responseProvider: this.config.responseProvider,
      personality: VOICE_PERSONALITIES[this.config.personalityId] || VOICE_PERSONALITIES.DEFAULT,
      onTranscriptUpdate: (transcript) => {
        this.conversationTranscript = transcript;
        this._notify({ conversationTranscript: transcript });
      },
      onStateChange: (agentState) => {
        if (agentState === 'SPEAKING') {
          this._setState(VOICE_STATES.SPEAKING);
        } else if (agentState === 'LISTENING') {
          this._setState(VOICE_STATES.CONVERSING);
        } else if (agentState === 'DISCONNECTED') {
          if (this.state === VOICE_STATES.CONVERSING || this.state === VOICE_STATES.SPEAKING) {
            this._setState(VOICE_STATES.IDLE);
          }
        }
      }
    });

    // Sub-chime audio context
    this.audioCtx = null;

    // Telemetry
    this.telemetryKey = 'musicly_voice_analytics';
    this.telemetry = this._loadTelemetry();

    // Playback coordinator callbacks
    this.pausePlayback = options.pausePlayback || (() => {
      const ctx = this.actionRegistry.contextProvider() || {};
      if (ctx.isPlaying) {
        this.actionRegistry.execute({ action: MUSICLY_ACTIONS.PAUSE });
      }
    });

    this.resumePlayback = options.resumePlayback || (() => {
      this.actionRegistry.execute({ action: MUSICLY_ACTIONS.PLAY });
    });

    this.getIsPlaying = options.getIsPlaying || (() => {
      const ctx = this.actionRegistry.contextProvider() || {};
      return !!ctx.isPlaying;
    });

    this.wasPlayingBeforeCommand = false;
  }

  // --- Observer / State Machine ---
  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.getStatePayload());
    return () => this.listeners.delete(listener);
  }

  _notify(extra = {}) {
    const payload = { ...this.getStatePayload(), ...extra };
    this.listeners.forEach((fn) => {
      try {
        fn(payload);
      } catch (err) {
        console.warn('[VoiceControlManager] Listener exception:', err);
      }
    });
  }

  getStatePayload() {
    return {
      state: this.state,
      hasPermission: this.permissionGranted,
      lastRecognized: this.lastRecognized || '',
      lastResponse: this.lastResponse || '',
      confidence: this.lastConfidence || 0,
      ambiguousCandidates: this.ambiguousCandidates || [],
      debugInfo: this.lastDebugInfo || null,
      config: { ...this.config },
      isConversing: this.state === VOICE_STATES.CONVERSING || !!(this.conversationalClient && this.conversationalClient.isConnected),
      conversationTranscript: this.conversationTranscript || [],
      activePersonality: this.config.personalityId || 'DEFAULT',
      recognitionProvider: this.config.recognitionProvider || 'google',
      responseProvider: this.config.responseProvider || 'elevenlabs',
    };
  }

  // --- Personality & Provider Switchers ---
  setPersonality(personalityId) {
    const personality = VOICE_PERSONALITIES[personalityId];
    if (!personality) return;
    this.config.personalityId = personalityId;
    this.config.recognitionProvider = personality.recognitionProvider;
    this.config.responseProvider = personality.responseProvider;
    this.config.voiceId = personality.voiceId;
    if (this.responseManager) {
      this.responseManager.setVoiceId(personality.voiceId);
      this.responseManager.setResponseProvider(personality.responseProvider);
    }
    if (this.conversationalClient) {
      this.conversationalClient.personality = personality;
      this.conversationalClient.responseProvider = personality.responseProvider;
    }
    setSelectedVoiceId(personality.voiceId);
    this._notify();
  }

  setRecognitionProvider(provider) {
    this.config.recognitionProvider = provider;
    this._notify();
  }

  setResponseProvider(provider) {
    this.config.responseProvider = provider;
    if (this.responseManager) {
      this.responseManager.setResponseProvider(provider);
    }
    if (this.conversationalClient) {
      this.conversationalClient.responseProvider = provider;
    }
    this._notify();
  }

  // --- Conversational AI Session Lifecycle ---
  async startConversationalSession() {
    this.isVoiceControlActive = true;
    this._clearInactivityTimer();
    this.wakeWordManager.stop();
    this._setState(VOICE_STATES.CONVERSING);
    const personality = VOICE_PERSONALITIES[this.config.personalityId] || VOICE_PERSONALITIES.DEFAULT;
    return await this.conversationalClient.startConversation({
      agentId: personality.voiceId || this.config.voiceId,
      personality,
      responseProvider: this.config.responseProvider
    });
  }

  stopConversationalSession() {
    if (this.conversationalClient) {
      this.conversationalClient.disconnect();
    }
    if (this.isVoiceControlActive) {
      this._returnToWakeWordListening();
      this._resetInactivityTimer();
    } else {
      this.stop();
    }
  }

  sendConversationalMessage(text) {
    if (this.conversationalClient) {
      this.conversationalClient.sendMessage(text);
    }
  }

  _setState(newState, extra = {}) {
    this.state = newState;
    this._notify(extra);
  }

  // --- Chime Feedback ---
  _playChime(type = 'wake') {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      if (type === 'wake') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.12); // E5
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === 'confirm') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.setValueAtTime(783.99, now + 0.08);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.06, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.22);
      }
    } catch {
      // Audio chime failure should never crash
    }
  }

  // --- Start / Stop / Command Listening Lifecycle ---
  async start(options = {}) {
    const isAutoResume = !!options.isAutoResume;
    this._startedViaAutoResume = isAutoResume;
    try {
      if (!isAutoResume && !this.permissionGranted && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }

      this.isVoiceControlActive = true;
      try {
        localStorage.setItem('musicly_voice_enabled', 'true');
      } catch {}
      const started = this.wakeWordManager.start();
      if (!started) {
        return false;
      }
      this.permissionGranted = true;
      this._resetInactivityTimer();
      this._setState(VOICE_STATES.LISTENING_FOR_WAKE_WORD);
      return true;
    } catch (err) {
      console.warn('[VoiceControlManager] Mic start error:', err);
      this.permissionGranted = false;
      this.isVoiceControlActive = false;
      try {
        localStorage.setItem('musicly_voice_enabled', 'false');
      } catch {}
      this._clearInactivityTimer();
      this._setState(VOICE_STATES.ERROR, {
        lastResponse: 'Microphone access is required for Hey Musicly.',
      });
      return false;
    }
  }

  startCommandListening() {
    this._clearCommandTimeout();
    this.isVoiceControlActive = true;
    try {
      localStorage.setItem('musicly_voice_enabled', 'true');
    } catch {}
    this._resetInactivityTimer();

    // Never pause or lower music playback when waiting for voice commands
    this.wasPlayingBeforeCommand = false;

    const wakeTime = performance.now();
    this._playChime('wake');
    this.permissionGranted = true;
    this._startWaitingForCommand(wakeTime);
    return true;
  }

  cancel() {
    this._clearCommandTimeout();
    this.recorder.stop();
    this.responseManager.cancel();
    this.ambiguousCandidates = [];
    if (this.wasPlayingBeforeCommand) {
      try {
        this.resumePlayback();
      } catch {}
      this.wasPlayingBeforeCommand = false;
    }
    // If user explicitly turned Voice Control ON, keep it listening for wake words!
    if (this.isVoiceControlActive) {
      this._returnToWakeWordListening();
      this._resetInactivityTimer();
    } else {
      this.stop();
    }
  }

  stop() {
    this.isVoiceControlActive = false;
    this._clearInactivityTimer();
    this._clearCommandTimeout();
    this.wakeWordManager.stop();
    this.recorder.stop();
    this.responseManager.cancel();
    this.ambiguousCandidates = [];
    if (this.wasPlayingBeforeCommand) {
      try {
        this.resumePlayback();
      } catch {}
      this.wasPlayingBeforeCommand = false;
    }
    try {
      localStorage.setItem('musicly_voice_enabled', 'false');
    } catch {}
    this._setState(VOICE_STATES.IDLE);
  }

  toggle() {
    // If currently ON, user clicks microphone to manually turn it OFF
    if (this.state !== VOICE_STATES.IDLE && this.isVoiceControlActive) {
      this.stop();
      return false;
    } else {
      // Wake up immediately on first click, then return to "Hey" standby afterwards
      this.isVoiceControlActive = true;
      return this.startCommandListening();
    }
  }

  /**
   * Resets the 5-minute inactivity auto-off timer.
   * If no voice command is given for 5 minutes, Voice Control turns off automatically.
   */
  _resetInactivityTimer() {
    this._clearInactivityTimer();
    if (!this.isVoiceControlActive) return;

    this.inactivityTimeoutId = setTimeout(() => {
      console.log('[VoiceControlManager] 5 minutes with no command spoken. Turning Voice Control off automatically.');
      if (this.isVoiceControlActive) {
        if (this.config.enableVoiceResponses) {
          try {
            this.responseManager.speak("Turning voice control off due to inactivity.");
          } catch {}
        }
        this.stop();
      }
    }, this.inactivityDurationMs);
  }

  _clearInactivityTimer() {
    if (this.inactivityTimeoutId) {
      clearTimeout(this.inactivityTimeoutId);
      this.inactivityTimeoutId = null;
    }
  }

  _onWakeWordError(errCode, errMsg) {
    console.warn('[VoiceControlManager] WakeWord error:', errCode, errMsg);
    this.permissionGranted = errCode !== 'not-allowed' && errCode !== 'service-not-allowed';
    this.isVoiceControlActive = false;
    this._clearCommandTimeout();
    this._clearInactivityTimer();
    try {
      localStorage.setItem('musicly_voice_enabled', 'false');
    } catch {}
    if (this._startedViaAutoResume && (errCode === 'not-allowed' || errCode === 'service-not-allowed')) {
      this._setState(VOICE_STATES.IDLE, { lastResponse: '' });
    } else {
      this._setState(VOICE_STATES.ERROR, {
        lastResponse: errMsg || 'Voice recognition is unavailable.',
      });
    }
  }

  // --- Wake Word Trigger & Pipeline ---
  async _onWakeWordTriggered({ tailCommand }) {
    if (this.state !== VOICE_STATES.LISTENING_FOR_WAKE_WORD) return;
    this._resetInactivityTimer();

    // Keep music playing normally without pausing or lowering volume
    this.wasPlayingBeforeCommand = false;

    const wakeTime = performance.now();
    this._playChime('wake');
    this._setState(VOICE_STATES.WAKE_WORD_DETECTED);

    // If tail command was spoken in the exact same breath ("Hey Musicly play Faasle")
    if (tailCommand && tailCommand.trim().length > 1) {
      setTimeout(() => {
        this._processCommandString(tailCommand.trim(), 0.95, wakeTime);
      }, 250);
      return;
    }

    // Otherwise, transition to listening mode & patiently wait for the command given by the user
    setTimeout(() => {
      this._startWaitingForCommand(wakeTime);
    }, 350);
  }

  _startWaitingForCommand(wakeTime) {
    this.lastRecognized = '';
    this._setState(VOICE_STATES.LISTENING_FOR_COMMAND, { lastRecognized: '' });
    this._clearCommandTimeout();

    const hasSpeechRecognition = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    const shouldUseWebSpeech = (this.config.recognitionProvider === 'google') && hasSpeechRecognition;

    // Primary: If Google STT provider and browser speech recognition is supported, keep mic open and listen live
    if (this.wakeWordManager && shouldUseWebSpeech) {
      let silenceDebounceTimer = null;
      let accumulatedText = '';
      const commandTimeoutDuration = this.config.commandTimeoutMs || 8000;

      // Patiently wait up to 8 seconds for the user to begin speaking their command
      this.commandTimeoutId = setTimeout(() => {
        if (this.state === VOICE_STATES.LISTENING_FOR_COMMAND) {
          if (silenceDebounceTimer) clearTimeout(silenceDebounceTimer);
          this._handleCommandTimeout();
        }
      }, commandTimeoutDuration);

      this.wakeWordManager.startCommandMode(({ text, isFinal }) => {
        if (this.state !== VOICE_STATES.LISTENING_FOR_COMMAND) return;

        const clean = (text || '').trim();
        if (!clean) return;

        accumulatedText = clean;
        this.lastRecognized = clean;
        this._notify({ lastRecognized: clean });

        // Refresh command timeout so user is never cut off while speaking
        this._clearCommandTimeout();

        if (isFinal) {
          if (silenceDebounceTimer) clearTimeout(silenceDebounceTimer);
          this.wakeWordManager.lock();
          this._processCommandString(clean, 0.95, wakeTime);
        } else {
          // Debounce: if user pauses speaking for 1.3s after saying command, execute it
          if (silenceDebounceTimer) clearTimeout(silenceDebounceTimer);
          silenceDebounceTimer = setTimeout(() => {
            if (this.state === VOICE_STATES.LISTENING_FOR_COMMAND && accumulatedText) {
              this.wakeWordManager.lock();
              this._processCommandString(accumulatedText, 0.9, wakeTime);
            }
          }, 1300);
        }
      });
      return;
    }

    // Fallback: If Web Speech engine is unavailable, use MediaRecorder pipeline
    this._recordAndExecuteCommand(wakeTime);
  }

  _clearCommandTimeout() {
    if (this.commandTimeoutId) {
      clearTimeout(this.commandTimeoutId);
      this.commandTimeoutId = null;
    }
  }

  async _handleCommandTimeout() {
    this._clearCommandTimeout();
    this.wasPlayingBeforeCommand = false;
    // No command spoken: silently return to "Hey" wake-word standby while music continues normally
    if (this.isVoiceControlActive) {
      this._returnToWakeWordListening();
    } else {
      this.stop();
    }
  }

  _startWaitingForAmbiguousChoice(wakeTime = 0) {
    this._clearCommandTimeout();
    this._resetInactivityTimer();

    const hasSpeechRecognition = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    const ambiguityTimeoutDuration = 10000; // 10 seconds to respond or click

    this.commandTimeoutId = setTimeout(() => {
      if (this.state === VOICE_STATES.AMBIGUOUS) {
        console.log('[VoiceControlManager] Ambiguity choice timed out, returning to standby.');
        this._finishCommandCycle(1000);
      }
    }, ambiguityTimeoutDuration);

    if (this.wakeWordManager && hasSpeechRecognition) {
      let silenceDebounceTimer = null;
      let accumulatedText = '';

      this.wakeWordManager.startCommandMode(({ text, isFinal }) => {
        if (this.state !== VOICE_STATES.AMBIGUOUS) return;

        const clean = (text || '').trim();
        if (!clean) return;

        accumulatedText = clean;
        this.lastRecognized = clean;
        this._notify({ lastRecognized: clean });

        if (isFinal) {
          if (silenceDebounceTimer) clearTimeout(silenceDebounceTimer);
          this.wakeWordManager.lock();
          this._processCommandString(clean, 0.95, wakeTime);
        } else {
          if (silenceDebounceTimer) clearTimeout(silenceDebounceTimer);
          silenceDebounceTimer = setTimeout(() => {
            if (this.state === VOICE_STATES.AMBIGUOUS && accumulatedText) {
              this.wakeWordManager.lock();
              this._processCommandString(accumulatedText, 0.9, wakeTime);
            }
          }, 1200);
        }
      });
      return;
    }

    // Fallback recorder if Web Speech API not present
    this._recordAndExecuteCommand(wakeTime);
  }

  async _recordAndExecuteCommand(wakeTime) {
    // Pause WakeWordManager recognition so MediaRecorder has exclusive mic access without conflicts
    if (this.wakeWordManager) {
      try { this.wakeWordManager.stop(); } catch {}
    }

    const started = await this.recorder.start();
    if (!started) {
      this._recordTelemetry('mic_capture', false);
      this._setState(VOICE_STATES.ERROR, { lastResponse: 'Microphone unavailable.' });
      this._returnToWakeWordListening();
      return;
    }

    // Wait until recording finishes (silence detector or max duration)
    const { audioBase64, mimeType, durationMs } = await this.recorder.waitForFinish();
    if (this.state !== VOICE_STATES.LISTENING_FOR_COMMAND) {
      return;
    }
    const commandRecordedTime = performance.now();

    if (!audioBase64 || durationMs < this.config.minSpeechDurationMs) {
      this._recordTelemetry('no_speech', false);
      this._setState(VOICE_STATES.ERROR, { lastResponse: "Didn't hear a command." });
      if (this.config.enableVoiceResponses) {
        await this.responseManager.speak("Sorry, I didn't hear a command.");
      }
      this._returnToWakeWordListening();
      return;
    }

    // Transition to processing state
    this._setState(VOICE_STATES.PROCESSING_COMMAND);

    // Call ElevenLabs Scribe STT (direct or Firebase Callable) or Google Cloud Speech-to-Text
    const sttResult = await this.commandClient.transcribeAudio(
      audioBase64,
      mimeType,
      this.config.language,
      this.config.recognitionProvider || 'google'
    );
    const sttCompleteTime = performance.now();
    const sttMs = Math.round(sttCompleteTime - commandRecordedTime);

    if (!sttResult.success || !sttResult.transcript) {
      this._recordTelemetry('stt_failed', false, sttMs);
      this._setState(VOICE_STATES.ERROR, { lastResponse: "Couldn't understand." });
      if (this.config.enableVoiceResponses) {
        await this.responseManager.speak("I couldn't understand that.");
      }
      this._returnToWakeWordListening();
      return;
    }

    // Process the transcribed command
    await this._processCommandString(
      sttResult.transcript,
      sttResult.confidence,
      wakeTime,
      {
        sttDurationMs: sttMs,
        detectedLanguage: sttResult.detectedLanguage,
        alternatives: sttResult.alternatives,
      }
    );
  }

  // --- Command Processing & Intent Parsing ---
  async _processCommandString(commandText, speechConfidence = 0.9, wakeTime = 0, extraTelemetry = {}) {
    try {
      this._resetInactivityTimer();
      this.lastRecognized = commandText;
      this._setState(VOICE_STATES.PROCESSING_COMMAND, { lastRecognized: commandText });

      const parseStartTime = performance.now();
      const baseContext = this.actionRegistry.contextProvider() || {};
      const context = {
        ...baseContext,
        ambiguousCandidates: this.ambiguousCandidates || [],
      };
      const parsed = VoiceCommandParser.parse(commandText, context, speechConfidence);
      const parseEndTime = performance.now();

      // Debug Panel Data Record
      this.lastDebugInfo = {
        wakeWord: 'DETECTED',
        microphone: 'READY',
        recording: 'NO',
        transcript: commandText,
        sttConfidence: speechConfidence,
        detectedLanguage: extraTelemetry.detectedLanguage || this.config.language,
        intent: parsed.action,
        intentConfidence: parsed.intentConfidence || 0,
        entity: parsed.params?.query || parsed.params?.track?.title || parsed.params?.scene?.name || 'None',
        entityConfidence: parsed.entityConfidence || 0,
        action: parsed.action,
        latencies: {
          wakeToCommandMs: wakeTime ? Math.round(parseStartTime - wakeTime) : 0,
          sttMs: extraTelemetry.sttDurationMs || 0,
          parseMs: Math.round(parseEndTime - parseStartTime),
        },
      };

      // 1. Cancel
      if (parsed.action === MUSICLY_ACTIONS.CANCEL) {
        this.ambiguousCandidates = [];
        this._setState(VOICE_STATES.SUCCESS, { lastResponse: 'Cancelled.' });
        if (this.wasPlayingBeforeCommand) {
          try {
            this.resumePlayback();
          } catch {}
          this.wasPlayingBeforeCommand = false;
        }
        this._finishCommandCycle(1200);
        return;
      }

      // 2. Ambiguity Handling (Phase 12)
      if (parsed.action === MUSICLY_ACTIONS.AMBIGUOUS_CHOICE) {
        this.ambiguousCandidates = parsed.params.candidates || [];
        this._setState(VOICE_STATES.AMBIGUOUS, {
          ambiguousCandidates: this.ambiguousCandidates,
          lastResponse: 'Which one did you mean?',
        });
        if (this.config.enableVoiceResponses) {
          try {
            await this.responseManager.speak('Which one did you mean?');
          } catch {}
        }
        // Start listening immediately for user's voice candidate selection (or manual click)
        this._startWaitingForAmbiguousChoice(wakeTime);
        return;
      }

      // If an action was chosen (e.g. from ambiguity or normal command), clear any pending candidates
      this.ambiguousCandidates = [];

      // 3. Unknown or Compound Natural-Language Command -> Route to Google Gemini AI NLU
      const looksCompound = /\b(?:and|then)\b/i.test(commandText) && commandText.split(/\s+/).length >= 5;
      if (parsed.action === MUSICLY_ACTIONS.UNKNOWN || (looksCompound && parsed.intentConfidence < 0.96)) {
        const geminiResult = await geminiVoiceAgent.interpret(commandText, context);
        if (geminiResult?.actions?.length > 0) {
          await this._executeActionSequence(geminiResult.actions, geminiResult.spokenText);
          return;
        }
      }

      if (parsed.action === MUSICLY_ACTIONS.UNKNOWN) {
        this._recordTelemetry(MUSICLY_ACTIONS.UNKNOWN, false);
        this._setState(VOICE_STATES.ERROR, { lastResponse: parsed.feedback || "Didn't catch that." });
        if (this.wasPlayingBeforeCommand) {
          try {
            this.resumePlayback();
          } catch {}
          this.wasPlayingBeforeCommand = false;
        }
        if (this.config.enableVoiceResponses && parsed.spokenText) {
          await this.responseManager.speak(parsed.spokenText);
        }
        this._finishCommandCycle(2000);
        return;
      }

      // 4. Voice assistant mute
      if (parsed.action === MUSICLY_ACTIONS.VOICE_OFF) {
        this.responseManager.setEnabled(false);
        this._setState(VOICE_STATES.SUCCESS, { lastResponse: 'Voice responses muted.' });
        if (this.wasPlayingBeforeCommand) {
          try {
            this.resumePlayback();
          } catch {}
          this.wasPlayingBeforeCommand = false;
        }
        this._finishCommandCycle(1500);
        return;
      }

      // 5. Execute Action via Central Action Registry
      await this._executeAction(parsed);
    } catch (err) {
      console.error('[VoiceControlManager] Command execution caught error:', err);
      this._recordTelemetry(MUSICLY_ACTIONS.UNKNOWN, false);
      this._setState(VOICE_STATES.ERROR, { lastResponse: "Sorry, I couldn't process that." });
      if (this.wasPlayingBeforeCommand) {
        try {
          this.resumePlayback();
        } catch {}
        this.wasPlayingBeforeCommand = false;
      }
      this._finishCommandCycle(2000);
    }
  }

  async _executeActionSequence(actions = [], spokenSummary = null) {
    this._setState(VOICE_STATES.EXECUTING_ACTION);
    this._playChime('confirm');

    let lastResponseText = spokenSummary;
    let anySuccess = false;
    let modifiedPlayback = false;

    const playbackModifyingActions = [
      MUSICLY_ACTIONS.PLAY,
      MUSICLY_ACTIONS.PLAY_TRACK,
      MUSICLY_ACTIONS.PLAY_SEARCH_RESULT,
      MUSICLY_ACTIONS.PLAY_SPECIFIC_SONG,
      MUSICLY_ACTIONS.PLAY_MOOD,
      MUSICLY_ACTIONS.PLAY_RANDOM,
      MUSICLY_ACTIONS.PLAY_LIKED_SONGS,
      MUSICLY_ACTIONS.PLAY_GENRE,
      MUSICLY_ACTIONS.PLAY_LANGUAGE,
      MUSICLY_ACTIONS.PLAY_PLAYLIST,
      MUSICLY_ACTIONS.PAUSE,
      MUSICLY_ACTIONS.STOP,
      MUSICLY_ACTIONS.TOGGLE_PLAY,
      MUSICLY_ACTIONS.NEXT_TRACK,
      MUSICLY_ACTIONS.PREVIOUS_TRACK,
      MUSICLY_ACTIONS.CHANGE_SCENE,
      MUSICLY_ACTIONS.REPLAY,
    ];

    for (const item of actions) {
      const result = await this.actionRegistry.execute(item);
      this._recordTelemetry(item.action, result.success);
      if (result.success) {
        anySuccess = true;
        if (!spokenSummary && result.responseText) {
          lastResponseText = result.responseText;
        }
        if (playbackModifyingActions.includes(item.action)) {
          modifiedPlayback = true;
        }
      }
    }

    const finalText = lastResponseText || (anySuccess ? 'Done.' : "Sorry, I couldn't complete that.");
    this._setState(anySuccess ? VOICE_STATES.SUCCESS : VOICE_STATES.ERROR, { lastResponse: finalText });

    if (finalText && this.config.enableVoiceResponses) {
      await this.responseManager.speak(finalText);
    }

    if (this.wasPlayingBeforeCommand && !modifiedPlayback) {
      try {
        this.resumePlayback();
      } catch {}
    }
    this.wasPlayingBeforeCommand = false;
    this._finishCommandCycle(1400);
  }

  async _executeAction(parsedAction) {
    this._setState(VOICE_STATES.EXECUTING_ACTION);
    this._playChime('confirm');

    const result = await this.actionRegistry.execute(parsedAction);
    const latency = (this.lastDebugInfo?.latencies?.sttMs || 0) + (this.lastDebugInfo?.latencies?.parseMs || 0);
    this._recordTelemetry(parsedAction.action, result.success, latency);

    const responseText = result.responseText || parsedAction.spokenText || null;
    this._setState(result.success ? VOICE_STATES.SUCCESS : VOICE_STATES.ERROR, { lastResponse: responseText });

    if (responseText && this.config.enableVoiceResponses) {
      await this.responseManager.speak(responseText);
    }

    // Handle playback resumption if the action was a non-playback control (like volume, favorite, etc.)
    const playbackModifyingActions = [
      MUSICLY_ACTIONS.PLAY,
      MUSICLY_ACTIONS.PLAY_TRACK,
      MUSICLY_ACTIONS.PLAY_SEARCH_RESULT,
      MUSICLY_ACTIONS.PAUSE,
      MUSICLY_ACTIONS.STOP,
      MUSICLY_ACTIONS.TOGGLE_PLAY,
      MUSICLY_ACTIONS.NEXT_TRACK,
      MUSICLY_ACTIONS.PREVIOUS_TRACK,
      MUSICLY_ACTIONS.SWITCH_SCENE,
      MUSICLY_ACTIONS.SWITCH_GENRE,
      MUSICLY_ACTIONS.REPLAY,
    ];

    if (!playbackModifyingActions.includes(parsedAction.action) && this.wasPlayingBeforeCommand) {
      try {
        this.resumePlayback();
      } catch (e) {
        console.warn('[VoiceControlManager] Resume playback error:', e);
      }
    }
    this.wasPlayingBeforeCommand = false;

    // Conclude command and release microphone cleanly
    this._finishCommandCycle(2000);
  }

  _finishCommandCycle(delayMs = 2000) {
    this._clearCommandTimeout();
    this.ambiguousCandidates = [];
    setTimeout(() => {
      // If user turned on Voice Control, stay active and listen for Hey Musicly / next commands!
      if (this.isVoiceControlActive) {
        this._returnToWakeWordListening();
        this._resetInactivityTimer();
      } else {
        this.stop();
      }
    }, delayMs);
  }

  /**
   * User selects candidate from ambiguity card
   */
  async selectAmbiguousCandidate(track) {
    if (!track) return;
    this.ambiguousCandidates = [];
    await this._executeAction({
      action: MUSICLY_ACTIONS.PLAY_SEARCH_RESULT,
      params: { track, targetTrack: track },
      spokenText: `Playing ${track.title}.`,
    });
  }

  _returnToWakeWordListening() {
    this._clearCommandTimeout();
    this.ambiguousCandidates = [];
    this._setState(VOICE_STATES.COOLDOWN);
    setTimeout(() => {
      if (!this.isVoiceControlActive) return;
      this.wakeWordManager.startWakeWordMode();
      this._setState(VOICE_STATES.LISTENING_FOR_WAKE_WORD, { lastResponse: '' });
    }, this.config.wakeCooldownMs);
  }

  // --- Telemetry & Analytics ---
  _loadTelemetry() {
    try {
      const data = localStorage.getItem(this.telemetryKey);
      if (data) return JSON.parse(data);
    } catch {}
    return {
      totalCommands: 0,
      successfulCommands: 0,
      failedCommands: 0,
      latencies: [],
    };
  }

  _recordTelemetry(action, success, latencyMs = 0) {
    if (!this.config.enableAnalytics) return;
    this.telemetry.totalCommands++;
    if (success) {
      this.telemetry.successfulCommands++;
    } else {
      this.telemetry.failedCommands++;
    }
    if (latencyMs > 0) {
      const list = Array.isArray(this.telemetry.latencies) ? this.telemetry.latencies : [];
      list.push(latencyMs);
      if (list.length > 50) list.shift();
      this.telemetry.latencies = list;
    }
    try {
      localStorage.setItem(this.telemetryKey, JSON.stringify(this.telemetry));
    } catch {}
  }

  getAnalytics() {
    const total = this.telemetry.totalCommands || 0;
    const successful = this.telemetry.successfulCommands || 0;
    const failed = this.telemetry.failedCommands || 0;
    const lats = Array.isArray(this.telemetry.latencies) ? this.telemetry.latencies : [];
    const avgLatencyMs = lats.length > 0
      ? Math.round(lats.reduce((a, b) => a + b, 0) / lats.length)
      : 0;
    return {
      totalCommands: total,
      successfulCommands: successful,
      failedCommands: failed,
      successRate: total > 0 ? Math.round((successful / total) * 100) : 0,
      avgLatencyMs,
    };
  }

  resetAnalytics() {
    this.telemetry = {
      totalCommands: 0,
      successfulCommands: 0,
      failedCommands: 0,
      latencies: [],
    };
    try {
      localStorage.setItem(this.telemetryKey, JSON.stringify(this.telemetry));
    } catch {}
    this._notify();
  }

  updateConfig(updates) {
    this.config = { ...this.config, ...updates };
    if ('personalityId' in updates && updates.personalityId) {
      this.setPersonality(updates.personalityId);
      return;
    }
    if ('recognitionProvider' in updates) {
      this.config.recognitionProvider = updates.recognitionProvider;
    }
    if ('responseProvider' in updates) {
      this.config.responseProvider = updates.responseProvider;
      if (this.responseManager) {
        this.responseManager.setResponseProvider(updates.responseProvider);
      }
      if (this.conversationalClient) {
        this.conversationalClient.responseProvider = updates.responseProvider;
      }
    }
    if ('enableVoiceResponses' in updates) {
      this.responseManager.setEnabled(this.config.enableVoiceResponses);
    }
    if ('enableDucking' in updates) {
      this.responseManager.setDucking(this.config.enableDucking);
    }
    if ('voiceId' in updates && updates.voiceId) {
      this.responseManager.setVoiceId(updates.voiceId);
      setSelectedVoiceId(updates.voiceId);
    }
    this._notify();
  }
}
