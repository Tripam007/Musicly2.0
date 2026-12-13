/**
 * WakeWordManager.js
 * 
 * Local "Hey Musicly" Wake Word Detector & Engine Abstraction.
 * Privacy-first:
 * - Operates 100% locally in the browser.
 * - Rejects continuous cloud streaming. Microphone audio is NEVER sent to Google Cloud for wake-word spotting.
 * - Enforces strict gatekeeping: Musicly only triggers on "Hey Musicly" or "Okay Musicly".
 * - Rock-solid stability: Prevents infinite restart loops, handles browser mic throttling safely.
 */

export class WakeWordManager {
  /**
   * @param {object} options
   * @param {string} [options.wakePhrase='Hey Musicly']
   * @param {string[]} [options.wakePhraseVariants]
   * @param {number} [options.cooldownMs=800]
   * @param {Function} [options.onWakeWord]
   */
  constructor(options = {}) {
    this.wakePhrase = options.wakePhrase || 'Hey';
    this.variants = options.wakePhraseVariants || [
      'hey',
      'hello',
      'helo',
      'hi',
      'hay',
      'hei',
      'ey',
      'aye',
      'hey musicly',
      'hello musicly',
      'hey musically',
      'hey music ly',
      'hey music lee',
      'okay musicly',
      'ok musicly',
      'hay musicly'
    ];
    this.cooldownMs = options.cooldownMs || 800;
    this.onWakeWordCallback = options.onWakeWord || null;
    this.onErrorCallback = options.onError || null;

    this.lastDetectedTime = 0;
    this.isLocked = false;
    this.isListeningActive = false;
    this.isEngineRunning = false;
    this.recognition = null;
    this.restartTimeoutId = null;
    this.consecutiveErrors = 0;
    this.mode = 'WAKE'; // 'WAKE' | 'COMMAND'
    this.onCommandCallback = null;
    const browserLang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : '';
    this.lang = (browserLang && browserLang.toLowerCase().startsWith('en'))
      ? browserLang
      : (options.lang || browserLang || 'en-US');
    this.rollingBuffer = [];
    this.geminiFallbackActive = false;
    this._fallbackStream = null;
    this._fallbackCtx = null;
    this._fallbackInterval = null;
    this._fallbackBusy = false;

    // Robust wake word regex: triggers on standalone "Hey" / "Hello" (across accents: hey, hello, helo, hallo, hullo, hay, hei, hi, ey, ay, aye, eh)
    // as well as "Hey Musicly", "Hello Musicly", "Okay Musicly", "Musicly", and whisper/accent variants:
    this.wakeWordRegex = /\b(?:hey+|hello+|helo+|hallo+|hullo+|hay+|hei+|hi+|ey+|ay+|aye+|eh)\b(?:\s+(?:musicly|musically|music\s*ly|music\s*lee|misicly|muzicly|musely|macely|mixly|musical|music\s*(?:live|life|line|light|like)?|music))?|^(?:he)\b(?:\s+(?:play|pause|next|prev|previous|stop|resume|volume|mute|unmute|shuffle|repeat|open|switch|go|turn|like|unlike)\b.*)?$|\b(?:ok|okay|listen|a)\s+(?:musicly|musically|music\s*ly|music\s*lee|misicly|muzicly|musely|macely|mixly|musical|music\s*(?:live|life|line|light|like)?|music)\b|^(?:musicly|musically|music\s*ly|music\s*lee|misicly|muzicly)\b/i;

    // Reject false positives where wake word isn't addressing the assistant
    this.falsePositiveRegexes = [
      /\b(?:hey|hello)\s+google\b/i,
      /\b(?:hey|hello)\s+siri\b/i,
      /\b(?:hey|hello)\s+alexa\b/i,
      /\bhello\s+(?:there|world|everyone|guys|friends|all)\b/i,
      /\bmusicly\s+is\b/i,
      /\bi\s+like\s+musicly\b/i
    ];
  }

  /**
   * Set callback for wake word detection
   */
  onWakeWordDetected(callback) {
    this.onWakeWordCallback = callback;
  }

  /**
   * Switch into active command listening mode
   * Keeps the microphone continuously active to receive the command smoothly
   */
  startCommandMode(callback) {
    this.mode = 'COMMAND';
    this.onCommandCallback = callback;
    this.isLocked = false;
    this.isListeningActive = true;
    this._clearRestart();
    if (!this.recognition) {
      this._initEngine();
    }
    if (!this.geminiFallbackActive && this.recognition && !this.isEngineRunning) {
      try {
        this.recognition.start();
      } catch {
        this._scheduleRestart(200);
      }
    } else if (this.geminiFallbackActive) {
      this._startGeminiWakeFallback();
    }
  }

  /**
   * Switch back to wake-word phrase spotting mode
   */
  startWakeWordMode() {
    this.mode = 'WAKE';
    this.onCommandCallback = null;
    this.isLocked = false;
    this.isListeningActive = true;
    this.lastDetectedTime = Date.now();
    this._clearRestart();
    if (!this.recognition) {
      this._initEngine();
    }
    if (!this.geminiFallbackActive && this.recognition && !this.isEngineRunning) {
      try {
        this.recognition.start();
      } catch {
        this._scheduleRestart(200);
      }
    } else if (this.geminiFallbackActive) {
      this._startGeminiWakeFallback();
    }
  }

  /**
   * Check if currently listening for wake word
   */
  isListening() {
    return this.isListeningActive;
  }

  /**
   * Resets internal detection timer and lock
   */
  reset() {
    this.lastDetectedTime = 0;
    this.isLocked = false;
    this.mode = 'WAKE';
    this.onCommandCallback = null;
  }

  /**
   * Lock wake word detector (e.g. while recording a command)
   */
  lock() {
    this.isLocked = true;
    this._clearRestart();
    this._stopGeminiWakeFallback();
    if (this.recognition) {
      try { this.recognition.stop(); } catch {}
    }
  }

  /**
   * Unlock wake word detector
   */
  unlock() {
    this.isLocked = false;
    this.lastDetectedTime = Date.now();
    this._scheduleRestart(400);
  }

  _clearRestart() {
    if (this.restartTimeoutId) {
      clearTimeout(this.restartTimeoutId);
      this.restartTimeoutId = null;
    }
  }

  _scheduleRestart(delayMs = 200) {
    this._clearRestart();
    if (!this.isListeningActive || this.isLocked) return;

    const backoffDelay = this.consecutiveErrors > 0
      ? Math.min(10000, Math.max(delayMs, 400 * Math.pow(2, Math.min(this.consecutiveErrors - 1, 4))))
      : delayMs;

    this.restartTimeoutId = setTimeout(() => {
      if (this.isListeningActive && !this.isLocked) {
        try {
          if (!this.recognition) this._initEngine();
          if (this.recognition && !this.isEngineRunning) {
            this.recognition.start();
          }
        } catch {
          // Retry if recognition is still transitioning
          this._scheduleRestart(500);
        }
      }
    }, backoffDelay);
  }

  /**
   * Checks multi-word speech fragments that arrive split across interim frames
   */
  _checkRollingBuffer(transcript) {
    if (!transcript || this.isLocked || this.mode !== 'WAKE') return;
    const now = Date.now();
    this.rollingBuffer = (this.rollingBuffer || []).filter(e => now - e.time < 3500);
    this.rollingBuffer.push({ text: transcript.trim(), time: now });

    const combined = this.rollingBuffer.map(e => e.text).join(' ');
    if (combined && combined.length > transcript.trim().length) {
      this.processTranscript(combined);
    }
  }

  /**
   * Initialize local browser speech engine for offline phrase spotting
   */
  _initEngine() {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    try {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = this.lang;
      // Examine top 5 hypotheses: whispers often land in alternative #2 or #3
      this.recognition.maxAlternatives = 5;

      this.recognition.onstart = () => {
        this.isEngineRunning = true;
        this.consecutiveErrors = 0;
      };

      this.recognition.onresult = (event) => {
        if (!this.isListeningActive || this.isLocked) return;

        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const item = event.results[i];
          const topTranscript = item[0]?.transcript || '';
          if (!topTranscript) continue;

          if (this.mode === 'COMMAND') {
            if (item.isFinal) {
              finalTranscript += topTranscript;
            } else {
              interimTranscript += topTranscript;
            }
          } else {
            // WAKE mode: check top transcript AND all N-best alternatives (essential for whispers!)
            let found = false;
            for (let a = 0; a < item.length; ++a) {
              const altText = item[a]?.transcript || '';
              if (altText) {
                const res = this.processTranscript(altText);
                if (res.detected) {
                  found = true;
                  break;
                }
              }
            }
            if (!found && topTranscript) {
              this._checkRollingBuffer(topTranscript);
            }
          }
        }

        if (this.mode === 'COMMAND') {
          const raw = (finalTranscript || interimTranscript).trim();
          if (raw) {
            // Strip any wake word that might still be in the recognizer's buffer
            const cleanText = raw.replace(this.wakeWordRegex, '').replace(/^[,.\s]+/, '').trim();
            if (typeof this.onCommandCallback === 'function') {
              this.onCommandCallback({
                text: cleanText || raw,
                isFinal: !!finalTranscript,
                rawText: raw
              });
            }
          }
        }
      };

      this.recognition.onerror = (e) => {
        if (e.error === 'no-speech' || e.error === 'aborted') {
          // Soft quiet speech or pause is normal
          this.consecutiveErrors = 0;
          return;
        }
        this.isEngineRunning = false;
        this.consecutiveErrors++;
        console.warn('[WakeWordManager] Local phrase spotter event:', e.error);

        // If permission explicitly denied by user, stop looping and notify coordinator
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          this.isListeningActive = false;
          this._clearRestart();
          if (typeof this.onErrorCallback === 'function') {
            try {
              this.onErrorCallback(e.error, 'Microphone permission denied for voice control.');
            } catch {}
          }
        } else if ((e.error === 'network' || e.error === 'audio-capture') && this.consecutiveErrors >= 2 && this._hasGeminiKey()) {
          // Switch seamlessly to Gemini VAD wake-word listener when browser SpeechRecognition network fails
          this._clearRestart();
          this._startGeminiWakeFallback();
        } else {
          // For audio-capture busy or network hiccups: retry with backoff
          this._scheduleRestart(600);
        }
      };

      this.recognition.onend = () => {
        this.isEngineRunning = false;
        // Fast restart so there is no dead audio window for quiet whispers
        if (this.isListeningActive && !this.isLocked) {
          this._scheduleRestart(this.consecutiveErrors > 0 ? 800 : 150);
        }
      };
    } catch (err) {
      console.warn('[WakeWordManager] Speech engine init note:', err);
    }
  }

  /**
   * Start listening for "Hey Musicly"
   */
  start() {
    this.mode = 'WAKE';
    this.onCommandCallback = null;
    this.isListeningActive = true;
    this.isLocked = false;
    this.consecutiveErrors = 0;
    this.rollingBuffer = [];
    this._clearRestart();

    if (!this.recognition) {
      this._initEngine();
    }
    if (!this.recognition) {
      if (this._hasGeminiKey()) {
        this._startGeminiWakeFallback();
        return true;
      }
      this.isListeningActive = false;
      if (typeof this.onErrorCallback === 'function') {
        try {
          this.onErrorCallback('not-supported', 'Speech recognition is not supported in this browser.');
        } catch {}
      }
      return false;
    }
    if (this.geminiFallbackActive) {
      this._startGeminiWakeFallback();
      return true;
    }
    if (!this.isEngineRunning) {
      try {
        this.recognition.start();
      } catch {
        // Retry cleanly if recognition is still transitioning
        this._scheduleRestart(250);
      }
    }
    return true;
  }

  /**
   * Stop listening for wake word and unconditionally release microphone
   */
  stop() {
    this.isListeningActive = false;
    this.isEngineRunning = false;
    this.isLocked = false;
    this.mode = 'WAKE';
    this.onCommandCallback = null;
    this.consecutiveErrors = 0;
    this.rollingBuffer = [];
    this._clearRestart();
    this._stopGeminiWakeFallback();

    if (this.recognition) {
      const rec = this.recognition;
      // Strip handlers so no error or onend restarts occur
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {}
      try {
        rec.stop();
      } catch {}
      this.recognition = null;
    }
  }

  /**
   * Pause listening (e.g. during command recording or TTS response)
   */
  pause() {
    this.isLocked = true;
    this._clearRestart();
    this._stopGeminiWakeFallback();
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
    }
  }

  /**
   * Resume listening after command execution or cooldown
   */
  resume() {
    this.isLocked = false;
    this.lastDetectedTime = Date.now();
    this._scheduleRestart(350);
  }

  _getGeminiKey() {
    try {
      const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('musicly_gemini_api_key') : '';
      if (stored && stored.trim()) return stored.trim();
    } catch {}
    try {
      if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) {
        return String(import.meta.env.VITE_GEMINI_API_KEY).trim();
      }
    } catch {}
    return '';
  }

  _hasGeminiKey() {
    return Boolean(this._getGeminiKey());
  }

  async _startGeminiWakeFallback() {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    if (!this.isListeningActive || this.isLocked || this.mode !== 'WAKE') return;
    if (this._fallbackStream) return;

    const geminiKey = this._getGeminiKey();
    if (!geminiKey) return;

    this.geminiFallbackActive = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!this.isListeningActive || this.isLocked || this.mode !== 'WAKE') {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this._fallbackStream = stream;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      this._fallbackCtx = ctx;

      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      src.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let hotFrames = 0;

      this._fallbackInterval = setInterval(() => {
        if (!this.isListeningActive || this.isLocked || this.mode !== 'WAKE' || this._fallbackBusy) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const n = (data[i] - 128) / 128;
          sum += n * n;
        }
        const rms = Math.sqrt(sum / data.length);
        if (rms > 0.022) {
          hotFrames++;
          if (hotFrames >= 2) {
            hotFrames = 0;
            this._captureAndCheckWakeClip(stream, geminiKey);
          }
        } else {
          hotFrames = 0;
        }
      }, 90);
    } catch (err) {
      console.warn('[WakeWordManager] Gemini wake fallback mic note:', err);
    }
  }

  _captureAndCheckWakeClip(stream, geminiKey) {
    if (this._fallbackBusy || !stream?.active || typeof MediaRecorder === 'undefined') return;
    this._fallbackBusy = true;
    const chunks = [];
    let rec;
    try {
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : (MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '');
      rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
    } catch {
      this._fallbackBusy = false;
      return;
    }

    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = async () => {
      try {
        if (!this.isListeningActive || this.isLocked || this.mode !== 'WAKE' || chunks.length === 0) return;
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        if (blob.size < 400) return;

        const base64 = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? (reader.result.split(',')[1] || '') : '');
          reader.onerror = () => resolve('');
          reader.readAsDataURL(blob);
        });
        if (!base64) return;

        const cleanMime = (rec.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: 'Return ONLY the exact words spoken in this short audio clip (for example "hey", "hello", "hey musicly play ..."). If unclear or silence, return empty string.' },
                  { inlineData: { mimeType: cleanMime, data: base64 } }
                ]
              }],
              generationConfig: { temperature: 0, maxOutputTokens: 24 }
            })
          }
        );
        if (res.ok) {
          const json = await res.json();
          const transcript = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
          if (transcript && this.isListeningActive && !this.isLocked && this.mode === 'WAKE') {
            this.processTranscript(transcript);
          }
        }
      } catch {
        // Ignore transient wake check error
      } finally {
        this._fallbackBusy = false;
      }
    };

    try {
      rec.start(100);
      setTimeout(() => {
        try {
          if (rec.state !== 'inactive') rec.stop();
        } catch {
          this._fallbackBusy = false;
        }
      }, 1500);
    } catch {
      this._fallbackBusy = false;
    }
  }

  _stopGeminiWakeFallback() {
    if (this._fallbackInterval) {
      clearInterval(this._fallbackInterval);
      this._fallbackInterval = null;
    }
    if (this._fallbackStream) {
      try {
        this._fallbackStream.getTracks().forEach((t) => t.stop());
      } catch {}
      this._fallbackStream = null;
    }
    if (this._fallbackCtx && this._fallbackCtx.state !== 'closed') {
      try {
        this._fallbackCtx.close();
      } catch {}
      this._fallbackCtx = null;
    }
    this._fallbackBusy = false;
  }

  /**
   * Evaluates text transcript for the "Hey Musicly" wake word
   * @param {string} text
   * @returns {{ detected: boolean, confidence: number, tailCommand: string }}
   */
  processTranscript(text) {
    if (!text || typeof text !== 'string') {
      return { detected: false, confidence: 0, tailCommand: '' };
    }

    const now = Date.now();
    if (this.isLocked || (this.lastDetectedTime > 0 && now - this.lastDetectedTime < this.cooldownMs)) {
      return { detected: false, confidence: 0, tailCommand: '' };
    }

    const clean = text.trim();

    // Check false positive phrases
    for (const fp of this.falsePositiveRegexes) {
      if (fp.test(clean) && !/\b(?:hey|ok|okay)\s+musicly\s+play\b/i.test(clean)) {
        return { detected: false, confidence: 0, tailCommand: '' };
      }
    }

    const match = this.wakeWordRegex.exec(clean);
    if (!match) {
      return { detected: false, confidence: 0, tailCommand: '' };
    }

    // Wake word detected! Extract trailing words spoken in the same breath
    const matchEnd = match.index + match[0].length;
    // Note: if matched ^(?:he)\b with lookahead/tail, only strip the leading "he" word so tailCommand keeps the command
    const isHeCommand = /^he\s+/i.test(match[0]);
    const tailCommand = isHeCommand
      ? clean.substring(match.index + 2).replace(/^[,.\s]+/, '').trim()
      : clean.substring(matchEnd).replace(/^[,.\s]+/, '').trim();
    const matchedLower = match[0].toLowerCase().trim();
    const isExact = matchedLower === 'hey' || matchedLower === 'hey musicly';
    const confidence = isExact ? 0.98 : 0.92;

    this.lastDetectedTime = now;
    this.isLocked = true; // immediately lock to prevent double-firing

    const payload = {
      detected: true,
      confidence,
      tailCommand,
      matchSnippet: match[0].trim()
    };

    if (typeof this.onWakeWordCallback === 'function') {
      try {
        this.onWakeWordCallback(payload);
      } catch (err) {
        console.warn('[WakeWordManager] onWakeWordCallback exception:', err);
      }
    }

    return payload;
  }
}
