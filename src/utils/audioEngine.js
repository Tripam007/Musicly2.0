// Authoritative Native Audio Playback Engine for Musicly
// Single persistent HTMLAudioElement singleton surviving all React renders,
// route/scene transitions, modals, and scrolling.
// Pure native stereo output directly to system default (laptop speakers, Bluetooth, wired, USB/HDMI).
// Zero DSP, zero compressors, zero biquad filters, zero mono downmixing, zero artificial gain reduction.

import { ytEngine, extractYouTubeId } from './youtubePlayer';
import { resolveOriginalTrack, resolveTrackAudioStreamAsync, isDirectPlayableAudio } from './originalTrackResolver';
import { audioEqualizer } from './audioEqualizer';
import { getStreamingSettings, subscribeStreamingSettings } from './streamingSettings';

class AudioEngine {
  constructor() {
    this.audio = null;
    this.fadingOutAudio = null;
    this.fadeOutRaf = null;
    this.fadeInRaf = null;
    this.currentTrack = null;
    this.isPlaying = false;
    this.currentTime = 0;
    this.duration = 0;
    this.volume = 1.0;
    this.playbackMode = 'none'; // 'native' | 'youtube' | 'none'
    this.isSeeking = false;
    this.listeners = new Set();
    this.isInitialized = false;

    // Crossfade (2s Spotify-style blend) state
    this.crossfadeEnabled = Boolean(getStreamingSettings()?.crossfadeEnabled);
    this.crossfadeTriggeredTrackId = null;
    this.pendingCrossfadeIn = false;
    subscribeStreamingSettings((s) => {
      this.crossfadeEnabled = Boolean(s?.crossfadeEnabled);
    });

    // Track loading & retry state
    this.activeLoadPromise = null;
    this.playRequestSeq = 0;
    this.lastSrc = '';
    this.keepaliveAudio = null;

    this.initNativeAudio();
    this.initYouTubeBridge();

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        // When tab moves to background, requestAnimationFrame pauses — snap any in-flight
        // crossfade to full target volume so tracks never get stuck at 5% volume.
        if (document.hidden) {
          this.stopCrossfadeAnimations();
          if (this.isPlaying) {
            if (this.playbackMode === 'native' && this.audio) {
              try { this.audio.volume = this.volume; } catch {}
            } else if (this.playbackMode === 'youtube') {
              ytEngine.setVolume(this.volume);
            }
          }
        }
      });
    }
  }

  /**
   * Silent 1-second WAV keepalive so the top-level window retains OS MediaSession
   * ownership (Bluetooth headphone Next/Prev/Play/Pause) during YouTube iframe playback.
   */
  startMediaSessionKeepalive() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    try {
      if (!this.keepaliveAudio) {
        // Minimal valid 8kHz mono 8-bit PCM silent WAV (8000 samples of 0x80 = 1s silence)
        const sampleRate = 8000;
        const numSamples = 8000;
        const buffer = new ArrayBuffer(44 + numSamples);
        const view = new DataView(buffer);
        const writeStr = (offset, str) => {
          for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
        };
        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + numSamples, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate, true);
        view.setUint16(32, 1, true);
        view.setUint16(34, 8, true);
        writeStr(36, 'data');
        view.setUint32(40, numSamples, true);
        // Pure digital silence (0x80 = 128 in unsigned 8-bit PCM) — zero hum, buzz, or tone.
        const samples = new Uint8Array(buffer, 44);
        samples.fill(128);
        const blob = new Blob([buffer], { type: 'audio/wav' });
        this.keepaliveAudio = new Audio(URL.createObjectURL(blob));
        this.keepaliveAudio.loop = true;
        this.keepaliveAudio.volume = 0.001;
      }
      if (this.keepaliveAudio.paused) {
        this.keepaliveAudio.play().catch(() => {});
      }
    } catch {}
  }

  stopMediaSessionKeepalive() {
    if (this.keepaliveAudio && !this.keepaliveAudio.paused) {
      try {
        this.keepaliveAudio.pause();
      } catch {}
    }
  }

  initNativeAudio() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    if (this.audio) return;

    this.audio = new Audio();
    this.audio.preload = 'auto';
    // Do NOT force crossOrigin='anonymous' globally, because non-CORS remote MP3 servers fail to load
    // and trigger the synth fallback hymn when Vocal Only / EQ is enabled.
    this.audio.playbackRate = this.playbackRate || 1.0;
    this.audio.defaultPlaybackRate = this.playbackRate || 1.0;
    this.audio.volume = 1.0;
    this.audio.muted = false;

    // Register native audio element for EQ (only attaches WebAudio graph when non-flat EQ is active)
    try {
      audioEqualizer.registerMediaElement(this.audio);
    } catch (e) {}

    // Register native lifecycle listeners ONCE
    this.audio.addEventListener('play', () => {
      this.logDiag('PLAY');
      if (this.playbackMode === 'native') {
        this.isPlaying = true;
        this.notifyState();
      }
    });

    this.audio.addEventListener('playing', () => {
      this.logDiag('PLAYING');
      if (this.playbackMode === 'native') {
        this.isPlaying = true;
        this.notifyState();
      }
    });

    this.audio.addEventListener('pause', () => {
      this.logDiag('PAUSE');
      if (this.stallTimeout) clearTimeout(this.stallTimeout);
      if (this._isSwitchingNativeSrc) return;
      if (this.playbackMode === 'native' && !this.isSeeking) {
        this.isPlaying = false;
        this.notifyState();
      }
    });

    this.audio.addEventListener('timeupdate', () => {
      if (this.playbackMode === 'native' && !this.isSeeking) {
        const time = this.audio.currentTime || 0;
        this.currentTime = time;
        this.notifyTime(time);
        this.checkCrossfadeTrigger(time, this.audio.duration || this.duration);
      }
    });

    this.audio.addEventListener('loadedmetadata', () => {
      this.logDiag('LOADEDMETADATA');
      if (this.playbackMode === 'native') {
        const dur = this.audio.duration;
        if (dur && !isNaN(dur) && isFinite(dur)) {
          this.duration = dur;
          this.notifyDuration(dur);
        }
      }
    });

    this.audio.addEventListener('durationchange', () => {
      if (this.playbackMode === 'native') {
        const dur = this.audio.duration;
        if (dur && !isNaN(dur) && isFinite(dur)) {
          this.duration = dur;
          this.notifyDuration(dur);
        }
      }
    });

    this.audio.addEventListener('canplay', () => {
      this.logDiag('CANPLAY');
      if (this.stallTimeout) clearTimeout(this.stallTimeout);
    });

    this.audio.addEventListener('waiting', () => {
      this.logDiag('WAITING');
      this.handleNativeBufferStall();
    });

    this.audio.addEventListener('stalled', () => {
      this.logDiag('STALLED');
      this.handleNativeBufferStall();
    });

    this.audio.addEventListener('ended', () => {
      this.logDiag('ENDED');
      if (this.playbackMode === 'native') {
        this.isPlaying = false;
        this.notifyEnded();
      }
    });

    this.audio.addEventListener('error', (err) => {
      this.logDiag('ERROR', {
        error: this.audio.error,
        src: this.audio.src,
        track: this.currentTrack?.title
      });
      if (this.playbackMode === 'native') {
        this.handleNativeAudioError();
      }
    });

    this.isInitialized = true;

    // Attach global diagnostic inspector for console debugging
    if (typeof window !== 'undefined') {
      window.__musiclyAudioDiag = () => this.getDiagnostics();
    }
  }

  initYouTubeBridge() {
    ytEngine.setCallbacks({
      onTimeUpdate: (time) => {
        if (this.playbackMode === 'youtube' && !this.isSeeking) {
          this.currentTime = time;
          this.notifyTime(time);
          this.checkCrossfadeTrigger(time, this.duration);
        }
      },
      onDurationChange: (dur) => {
        if (this.playbackMode === 'youtube') {
          if (dur && !isNaN(dur) && dur > 0) {
            if (this.currentTrack?.duration > 60 && dur <= 35) {
              return;
            }
            this.duration = dur;
            this.notifyDuration(dur);
          }
        }
      },
      onEnded: () => {
        if (this.playbackMode === 'youtube') {
          this.isPlaying = false;
          this.notifyEnded();
        }
      },
      onError: (errInfo) => {
        this.logDiag('YOUTUBE ERROR', errInfo);
        if (this.playbackMode === 'youtube') {
          this.handleYouTubeError(errInfo);
        }
      },
      onStateChange: (state) => {
        if (this.playbackMode === 'youtube') {
          if (window.YT && state === window.YT.PlayerState.PLAYING) {
            if (ytEngine.isPaused) {
              // Guard against YouTube starting late after an explicit user/app pause
              ytEngine.pause();
              return;
            }
            this.isPlaying = true;
            this.startMediaSessionKeepalive();
            this.notifyState();
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('musicly-mediasession-sync'));
            }
          } else if (window.YT && state === window.YT.PlayerState.PAUSED) {
            if (!ytEngine.isPaused) {
              // Hidden YouTube iframe has no user pause UI — unintended PAUSED states are buffer/tab hiccups
              const now = Date.now();
              if (typeof document === 'undefined' || !document.hidden) {
                if (now - (this._lastYtNudgeAt || 0) > 1500) {
                  this._lastYtNudgeAt = now;
                  ytEngine.resume();
                }
              }
              return;
            }
            if (!this.isSeeking) {
              this.isPlaying = false;
              this.stopMediaSessionKeepalive();
              this.notifyState();
            }
          }
        }
      }
    });
  }

  logDiag(event, extra = null) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(
        `%c[Musicly AudioEngine] ${event}%c`,
        'background: #1e1e2e; color: #a6e3a1; font-weight: bold; padding: 2px 6px; border-radius: 4px;',
        '',
        extra ? extra : ''
      );
    }
  }

  getDiagnostics() {
    return {
      playbackMode: this.playbackMode,
      isPlaying: this.isPlaying,
      currentTime: this.currentTime,
      duration: this.duration,
      volume: this.volume,
      currentTrack: this.currentTrack ? {
        id: this.currentTrack.id,
        title: this.currentTrack.title,
        artist: this.currentTrack.artist,
        audioUrl: this.currentTrack.audioUrl,
        youtubeId: this.currentTrack.youtubeId,
        isYouTube: this.currentTrack.isYouTube
      } : null,
      nativeAudio: this.audio ? {
        src: this.audio.src,
        currentSrc: this.audio.currentSrc,
        paused: this.audio.paused,
        muted: this.audio.muted,
        volume: this.audio.volume,
        playbackRate: this.audio.playbackRate,
        readyState: this.audio.readyState,
        networkState: this.audio.networkState,
        bufferedRanges: this.audio.buffered.length > 0
          ? `${this.audio.buffered.start(0).toFixed(1)}s - ${this.audio.buffered.end(0).toFixed(1)}s`
          : 'none'
      } : null
    };
  }

  // Determine optimal playback route for a track
  resolvePlaybackRoute(track) {
    if (!track) return { mode: 'none', url: '', ytId: null };

    const resolved = resolveOriginalTrack(track);
    let resolvedUrl = resolved.audioUrl || '';
    const ytId = resolved.youtubeId || extractYouTubeId(resolvedUrl);

    // 1. Direct local file or user-uploaded blob -> Native HTMLAudioElement
    const isRealLocalFile = resolvedUrl && resolvedUrl.startsWith('/assets/audio/');
    const isUserUploadedBlob = resolved.blob instanceof Blob || (resolvedUrl && resolvedUrl.startsWith('blob:'));
    const isDirectAudio = isDirectPlayableAudio(resolvedUrl);

    if (isRealLocalFile || isUserUploadedBlob || (isDirectAudio && !resolved.isYouTube)) {
      if (resolved.blob instanceof Blob && (!resolvedUrl || !resolvedUrl.startsWith('blob:'))) {
        if (this._activeBlobUrl && this._activeBlobUrl !== resolvedUrl) {
          try { URL.revokeObjectURL(this._activeBlobUrl); } catch {}
        }
        resolvedUrl = URL.createObjectURL(resolved.blob);
        this._activeBlobUrl = resolvedUrl;
        resolved.audioUrl = resolvedUrl;
      }
      return {
        mode: 'native',
        url: resolvedUrl,
        ytId: null,
        duration: resolved.duration || 0
      };
    }

    // 2. YouTube track with valid ID -> YouTube engine
    if (ytId || resolved.isYouTube) {
      return {
        mode: 'youtube',
        url: `https://www.youtube.com/watch?v=${ytId}`,
        ytId,
        duration: resolved.duration || 0
      };
    }

    // 3. Any playable audio stream
    if (resolvedUrl && isDirectPlayableAudio(resolvedUrl)) {
      return {
        mode: 'native',
        url: resolvedUrl,
        ytId: null,
        duration: resolved.duration || 0
      };
    }

    return { mode: 'none', url: resolvedUrl, ytId };
  }

  stopCrossfadeAnimations() {
    if (this.fadeOutTimer) {
      clearInterval(this.fadeOutTimer);
      this.fadeOutTimer = null;
    }
    if (this.fadeInTimer) {
      clearInterval(this.fadeInTimer);
      this.fadeInTimer = null;
    }
    if (this.fadingOutAudio) {
      try {
        this.fadingOutAudio.pause();
        this.fadingOutAudio.removeAttribute('src');
      } catch {}
      this.fadingOutAudio = null;
    }
  }

  checkCrossfadeTrigger(time, duration) {
    if (!this.crossfadeEnabled || !this.isPlaying || this.isSeeking) return;
    if (!duration || isNaN(duration) || duration <= 6) return;
    const trackId = this.currentTrack?.id;
    if (!trackId || this.crossfadeTriggeredTrackId === trackId) return;

    const isHidden = typeof document !== 'undefined' && document.hidden;
    const remaining = duration - time;
    if (this.playbackMode === 'native') {
      if (remaining > 0.05 && remaining <= 2.05) {
        this.crossfadeTriggeredTrackId = trackId;
        this.pendingCrossfadeIn = !isHidden;
        this.emit({ type: 'CROSSFADE_NEXT' });
      }
    } else if (this.playbackMode === 'youtube') {
      if (!isHidden && remaining > 0 && remaining <= 2.0) {
        const ratio = Math.max(0.05, Math.min(1, remaining / 2.0));
        ytEngine.setVolume(this.volume * ratio);
      }
      if (remaining > 0 && remaining <= 0.4) {
        this.crossfadeTriggeredTrackId = trackId;
        this.pendingCrossfadeIn = !isHidden;
        this.emit({ type: 'CROSSFADE_NEXT' });
      }
    }
  }

  startDeckFadeOut(outgoingAudio, durationMs = 2000) {
    if (!outgoingAudio) return;
    if (this.fadeOutTimer) clearInterval(this.fadeOutTimer);
    this.fadingOutAudio = outgoingAudio;
    const startVol = Math.max(0, Math.min(1, outgoingAudio.volume ?? this.volume));
    const startTs = performance.now();

    const finishFadeOut = () => {
      if (this.fadeOutTimer) {
        clearInterval(this.fadeOutTimer);
        this.fadeOutTimer = null;
      }
      try {
        outgoingAudio.pause();
        outgoingAudio.removeAttribute('src');
      } catch {}
      if (this.fadingOutAudio === outgoingAudio) this.fadingOutAudio = null;
    };

    if (typeof document !== 'undefined' && document.hidden) {
      finishFadeOut();
      return;
    }

    this.fadeOutTimer = setInterval(() => {
      if (this.fadingOutAudio !== outgoingAudio) {
        clearInterval(this.fadeOutTimer);
        this.fadeOutTimer = null;
        return;
      }
      const elapsed = performance.now() - startTs;
      const t = Math.min(1, elapsed / durationMs);
      try {
        outgoingAudio.volume = Math.max(0, startVol * (1 - t));
      } catch {}
      if (t >= 1 || outgoingAudio.paused) {
        finishFadeOut();
      }
    }, 40);
  }

  startIncomingFadeIn(durationMs = 2000, mode = 'native') {
    if (this.fadeInTimer) clearInterval(this.fadeInTimer);
    const applyVolume = (vol) => {
      if (mode === 'native' && this.audio && this.playbackMode === 'native') {
        try {
          this.audio.volume = vol;
        } catch {}
      } else if (mode === 'youtube' && this.playbackMode === 'youtube') {
        ytEngine.setVolume(vol);
      }
    };

    if (typeof document !== 'undefined' && document.hidden) {
      applyVolume(this.volume);
      return;
    }

    const startTs = performance.now();
    this.fadeInTimer = setInterval(() => {
      const t = (typeof document !== 'undefined' && document.hidden)
        ? 1
        : Math.min(1, (performance.now() - startTs) / durationMs);
      applyVolume(this.volume * t);
      if (t >= 1 || !this.isPlaying) {
        clearInterval(this.fadeInTimer);
        this.fadeInTimer = null;
      }
    }, 40);
  }

  // Load and play a specific track
  async playTrack(track, startTime = 0) {
    if (!track) return;
    const playKey = `${track.id || track.youtubeId || track.title}:${Math.round(startTime || 0)}`;
    const now = Date.now();
    if (this._lastPlayTrackKey === playKey && !this._explicitlyPaused && now - (this._lastPlayTrackAt || 0) < 600) {
      return;
    }
    this._explicitlyPaused = false;
    this._lastPlayTrackKey = playKey;
    this._lastPlayTrackAt = now;

    const reqId = ++this.playRequestSeq;
    const isHidden = typeof document !== 'undefined' && document.hidden;
    const shouldCrossfade = Boolean(this.pendingCrossfadeIn && this.crossfadeEnabled && !isHidden);
    this.pendingCrossfadeIn = false;
    this.crossfadeTriggeredTrackId = null;

    if (!shouldCrossfade) {
      this.stopCrossfadeAnimations();
    } else if (this.playbackMode === 'native' && this.audio && !this.audio.paused) {
      // Hand off current audio element to fade-out deck and spin up fresh primary element
      const outgoing = this.audio;
      this.audio = null;
      this.lastSrc = '';
      this.initNativeAudio();
      this.startDeckFadeOut(outgoing, 2000);
    }

    this.currentTrack = track;

    const route = this.resolvePlaybackRoute(track);
    this.duration = route.duration || track.duration || 0;
    this.currentTime = startTime;

    if (route.mode === 'youtube' && route.ytId) {
      this.playbackMode = 'youtube';
      // Stop native audio cleanly (unless it's fading out during a crossfade)
      if (!shouldCrossfade && this.audio) {
        this.audio.pause();
        if (this.audio.src) this.audio.removeAttribute('src');
      }
      this.isPlaying = true;
      this.startMediaSessionKeepalive();
      this.notifyState();
      const startVol = shouldCrossfade ? 0.05 : this.volume;
      await ytEngine.playVideo(route.ytId, startTime, startVol);
      if (reqId !== this.playRequestSeq) {
        if (this._explicitlyPaused) ytEngine.pause();
        return;
      }
      if (shouldCrossfade) this.startIncomingFadeIn(1500, 'youtube');
    } else if (route.mode === 'native' && route.url) {
      this.playbackMode = 'native';
      this.stopMediaSessionKeepalive();
      // Stop YouTube cleanly
      ytEngine.stop();
      this.isPlaying = true;
      this.notifyState();
      await this.playNativeUrl(route.url, startTime, shouldCrossfade, reqId);
      if (reqId !== this.playRequestSeq) {
        if (this.audio && this._explicitlyPaused) this.audio.pause();
        return;
      }
      if (shouldCrossfade) this.startIncomingFadeIn(2000, 'native');
    } else {
      // Stream upgrade attempt (fallback resolution without synthetic chord fallback)
      const upgraded = await resolveTrackAudioStreamAsync(track);
      if (reqId !== this.playRequestSeq) return;
      if (upgraded && upgraded.audioUrl && isDirectPlayableAudio(upgraded.audioUrl)) {
        this.playbackMode = 'native';
        ytEngine.stop();
        this.isPlaying = true;
        this.notifyState();
        await this.playNativeUrl(upgraded.audioUrl, startTime, false, reqId);
      } else {
        const fallbackYtId = track.youtubeId || extractYouTubeId(track.audioUrl || '');
        if (fallbackYtId) {
          this.playbackMode = 'youtube';
          if (this.audio) this.audio.pause();
          this.isPlaying = true;
          this.notifyState();
          await ytEngine.playVideo(fallbackYtId, startTime, this.volume);
          if (reqId !== this.playRequestSeq) {
            ytEngine.pause();
          }
        } else {
          console.warn('[Musicly AudioEngine] No playable audio source found for track:', track.title);
        }
      }
    }
  }

  async playNativeUrl(url, startTime = 0, startMutedForCrossfade = false, reqId = null) {
    if (!this.audio) this.initNativeAudio();
    const audio = this.audio;

    const isSameSrc = this.isSameAudioSrc(url);
    if (!isSameSrc) {
      this._isSwitchingNativeSrc = true;
      try {
        audio.src = url;
        this.lastSrc = url;
        audio.preload = 'auto';
        audio.load();
      } finally {
        this._isSwitchingNativeSrc = false;
      }
    }

    // Explicitly enforce playback rates
    audio.playbackRate = this.playbackRate || 1.0;
    audio.defaultPlaybackRate = this.playbackRate || 1.0;
    audio.volume = startMutedForCrossfade ? 0 : this.volume;
    audio.muted = false;

    // Wait for enough data to play smoothly before calling play()
    // This prevents glitching/stuttering on new track loads
    if (!isSameSrc && audio.readyState < 3) {
      await new Promise((resolve) => {
        const onReady = () => {
          audio.removeEventListener('canplay', onReady);
          audio.removeEventListener('error', onReady);
          resolve();
        };
        audio.addEventListener('canplay', onReady, { once: true });
        audio.addEventListener('error', onReady, { once: true });
        // Safety timeout — don't block indefinitely
        setTimeout(resolve, 3000);
      });
    }

    if (reqId !== null && reqId !== this.playRequestSeq) {
      return;
    }

    if (startTime > 0) {
      try {
        if (Math.abs(audio.currentTime - startTime) > 2.5) {
          audio.currentTime = startTime;
        }
      } catch (e) {}
    }

    try {
      this.isPlaying = true;
      this.notifyState();
      try {
        audioEqualizer.registerMediaElement(audio);
        if (audioEqualizer.attachedElement === audio) {
          audioEqualizer.resume();
        }
      } catch (e) {}
      await audio.play();
    } catch (err) {
      this.logDiag('Play call exception:', err);
      // Wait for user gesture or retry on loadedmetadata
      if (err.name !== 'AbortError') {
        console.warn('[Musicly AudioEngine] Native play warning:', err);
        if (reqId === null || reqId === this.playRequestSeq) {
          this.isPlaying = false;
          this.notifyState();
        }
      }
    }
  }

  isSameAudioSrc(url) {
    if (!this.audio || !this.audio.src) return false;
    try {
      return this.audio.src === new URL(url, window.location.href).href;
    } catch (e) {
      return this.audio.src === url;
    }
  }

  handleNativeBufferStall() {
    if (this.stallTimeout) clearTimeout(this.stallTimeout);
    this.stallTimeout = setTimeout(() => {
      if (this.isPlaying && this.playbackMode === 'native' && this.audio && this.audio.paused && this.audio.readyState >= 2) {
        console.log('[Musicly AudioEngine] Auto-resuming stalled native audio');
        this.audio.play().catch(() => {});
      }
    }, 2000);
  }

  // Resume or start playback of current track smoothly without flushing buffers
  async resume(track = null, startTime = 0) {
    this._explicitlyPaused = false;
    if (this.isPlaying) return;

    if (this.playbackMode === 'youtube') {
      this.isPlaying = true;
      this.startMediaSessionKeepalive();
      this.notifyState();
      ytEngine.resume();
    } else if (this.playbackMode === 'native' && this.audio) {
      this.stopMediaSessionKeepalive();
      try {
        this.audio.volume = this.volume;
        this.audio.muted = false;
        this.isPlaying = true;
        this.notifyState();
        try {
          audioEqualizer.registerMediaElement(this.audio);
          if (audioEqualizer.attachedElement === this.audio) {
            audioEqualizer.resume();
          }
        } catch (e) {}
        await this.audio.play();
      } catch (err) {
        this.logDiag('Resume native error:', err);
        if (track || this.currentTrack) {
          await this.playTrack(track || this.currentTrack, startTime || this.currentTime);
        }
      }
    } else if (track || this.currentTrack) {
      await this.playTrack(track || this.currentTrack, startTime || this.currentTime);
    }
  }

  // Resume or start playback of current track
  async play() {
    return this.resume();
  }

  // Pause playback
  pause() {
    this._explicitlyPaused = true;
    this.playRequestSeq++;
    if (this.stallTimeout) clearTimeout(this.stallTimeout);
    this.isPlaying = false;
    this.stopCrossfadeAnimations();
    this.stopMediaSessionKeepalive();
    this.notifyState();

    // Always pause both backends so nothing lingers in the background
    ytEngine.pause();
    if (this.audio) {
      try { this.audio.pause(); } catch {}
    }
  }

  // Authoritative seek: the ONLY place where audio.currentTime is written!
  seek(targetTime) {
    const clamped = Math.max(0, Math.min(this.duration || Infinity, targetTime));
    this.currentTime = clamped;
    this.isSeeking = true;
    this.crossfadeTriggeredTrackId = null;

    if (this.playbackMode === 'youtube') {
      ytEngine.seek(clamped, this.isPlaying);
      setTimeout(() => { this.isSeeking = false; }, 200);
    } else if (this.playbackMode === 'native' && this.audio) {
      try {
        this.audio.currentTime = clamped;
      } catch (e) {
        console.warn('[Musicly AudioEngine] Seek error:', e);
      }
      setTimeout(() => { this.isSeeking = false; }, 200);
    } else {
      this.isSeeking = false;
    }

    this.notifyTime(clamped);
  }

  setVolume(vol) {
    const safeVol = Math.max(0, Math.min(1.0, isNaN(vol) ? 1.0 : Number(vol)));
    this.volume = safeVol;

    if (this.audio) {
      this.audio.volume = safeVol;
      this.audio.muted = (safeVol === 0);
    }
    ytEngine.setVolume(safeVol);
    this.notifyVolume(safeVol);
  }

  setPlaybackRate(rate) {
    const safeRate = Math.max(0.5, Math.min(2.0, Number.isFinite(Number(rate)) ? Number(rate) : 1.0));
    this.playbackRate = safeRate;

    if (this.audio) {
      try {
        this.audio.defaultPlaybackRate = safeRate;
        this.audio.playbackRate = safeRate;
        if ('preservesPitch' in this.audio) this.audio.preservesPitch = true;
        if ('mozPreservesPitch' in this.audio) this.audio.mozPreservesPitch = true;
        if ('webkitPreservesPitch' in this.audio) this.audio.webkitPreservesPitch = true;
      } catch (e) {}
    }
    ytEngine.setPlaybackRate(safeRate);
  }

  // Route audio output directly to a specific device (e.g. connected headphones)
  async setAudioOutputSink(deviceId) {
    if (!deviceId) return false;
    if (this.audio && typeof this.audio.setSinkId === 'function') {
      try {
        await this.audio.setSinkId(deviceId);
        this.logDiag('SET_SINK_ID', { deviceId });
        return true;
      } catch (err) {
        console.warn('[Musicly AudioEngine] setSinkId error:', err);
        return false;
      }
    }
    return false;
  }

  handleNativeAudioError() {
    if (!this.currentTrack) return;
    console.warn('[Musicly AudioEngine] Native stream error on track:', this.currentTrack.title);

    // If stream fails, check if track has a YouTube fallback
    const ytId = this.currentTrack.youtubeId || extractYouTubeId(this.currentTrack.audioUrl || '');
    if (ytId) {
      console.log('[Musicly AudioEngine] Falling back to YouTube stream:', ytId);
      this.playbackMode = 'youtube';
      ytEngine.playVideo(ytId, this.currentTime, this.volume);
    }
  }

  async handleYouTubeError(errInfo) {
    console.warn('[Musicly AudioEngine] YouTube playback notice:', errInfo);
    if (!this.currentTrack || this._isAutoRecovering) return;

    // Check if error is 150, 101 (restricted), 100 (deleted/not found), or 2 (invalid)
    const isUnplayable = errInfo?.isRestricted || errInfo?.isNotFound || errInfo?.isInvalid || errInfo?.code === 150 || errInfo?.code === 101 || errInfo?.code === 100 || errInfo?.code === 2;
    if (isUnplayable) {
      // 1. First attempt: check if original direct audio stream is available
      try {
        const upgraded = await resolveTrackAudioStreamAsync(this.currentTrack);
        if (upgraded && upgraded.audioUrl && isDirectPlayableAudio(upgraded.audioUrl)) {
          console.log('[Musicly AudioEngine] Switching restricted YouTube track to direct audio stream');
          this.playbackMode = 'native';
          ytEngine.stop();
          await this.playNativeUrl(upgraded.audioUrl, this.currentTime);
          return;
        }
      } catch (e) {}

      // 2. Second attempt: auto-recover alternate playable embeddable YouTube stream
      const recovered = await this.autoRecoverBrokenTrack(this.currentTrack, this.currentTime, errInfo?.videoId);
      if (!recovered) {
        this.isPlaying = false;
        this.stopMediaSessionKeepalive();
        this.notifyState();
      }
    }
  }

  async autoRecoverBrokenTrack(track, startTime = 0, explicitFailedId = null) {
    if (!track || this._isAutoRecovering) return false;
    this._isAutoRecovering = true;
    try {
      if (!track._failedYtIds) track._failedYtIds = new Set();
      if (track.youtubeId) track._failedYtIds.add(track.youtubeId);
      if (explicitFailedId) track._failedYtIds.add(explicitFailedId);
      if (track._failedYtIds.size > 6) {
        return false;
      }

      const cleanTitle = (track.title || '').replace(/\(.*\)|\[.*\]/g, '').trim();
      const cleanArtist = (track.artist || '').replace(/\(.*\)|\[.*\]/g, '').trim();
      const queryStr = `${cleanTitle} ${cleanArtist} lyrics audio`.trim();
      console.log(`[Musicly AudioEngine] Auto-recovering restricted/broken track "${track.title}" via search "${queryStr}"...`);

      const res = await fetch(`/api/youtube-search?q=${encodeURIComponent(queryStr)}`);
      if (res.ok) {
        const data = await res.json();
        const candidates = data?.results || [];
        // Find an authentic alternate playable candidate with strict artist and duration validation
        const origDuration = track.duration || 0;
        const artistLower = cleanArtist.toLowerCase();

        // Prefer non-VEVO/official-MV uploads first since VEVO/label MVs most often block embeds (150/101)
        const sortedCandidates = [...candidates.slice(0, 12)].sort((a, b) => {
          const aVevo = /vevo|official\s*(music\s*)?video/i.test(`${a.title || ''} ${a.artist || ''}`) ? 1 : 0;
          const bVevo = /vevo|official\s*(music\s*)?video/i.test(`${b.title || ''} ${b.artist || ''}`) ? 1 : 0;
          return aVevo - bVevo;
        });

        for (const candidate of sortedCandidates) {
          if (!candidate.youtubeId || track._failedYtIds.has(candidate.youtubeId)) continue;

          const candTitleLower = (candidate.title || '').toLowerCase();
          const candArtistLower = (candidate.artist || '').toLowerCase();
          const candDur = candidate.duration || 0;

          // Guard 1: Reject videos that differ excessively in duration (e.g. 7-minute live jams vs 3-minute studio tracks)
          if (origDuration > 0 && candDur > 0) {
            const diff = Math.abs(candDur - origDuration);
            if (diff > 75 || candDur > origDuration * 1.5) {
              continue;
            }
          }

          // Guard 2: Reject lessons, tutorials, and third-party covers
          if (/\b(cover|tutorial|lesson|guitar lesson|chords|reaction|parody|mashup)\b/i.test(candTitleLower) &&
              !/\b(cover|tutorial|lesson)\b/i.test(cleanTitle)) {
            continue;
          }

          // Guard 3: If original artist is specified, ensure candidate matches the artist
          if (artistLower && artistLower.length > 2) {
            const matchesArtist = candTitleLower.includes(artistLower) || candArtistLower.includes(artistLower);
            if (!matchesArtist && !candArtistLower.includes('topic')) {
              continue;
            }
          }

          console.log(`[Musicly AudioEngine] Auto-recovery: switching to verified authentic stream "${candidate.title}" (${candidate.youtubeId})`);
          track.youtubeId = candidate.youtubeId;
          track.audioUrl = `https://www.youtube.com/watch?v=${candidate.youtubeId}`;
          track.isYouTube = true;
          this.playbackMode = 'youtube';
          this.isPlaying = true;
          this.notifyState();
          await ytEngine.playVideo(candidate.youtubeId, startTime || 0, this.volume);
          return true;
        }
      }
    } catch (e) {
      console.warn('[Musicly AudioEngine] Auto-recovery error:', e);
    } finally {
      this._isAutoRecovering = false;
    }
    return false;
  }

  // Event Subscription System
  subscribe(listener) {
    this.listeners.add(listener);
    // Send immediate current state
    try {
      listener({
        type: 'INIT',
        isPlaying: this.isPlaying,
        currentTime: this.currentTime,
        duration: this.duration,
        volume: this.volume,
        playbackMode: this.playbackMode,
        currentTrack: this.currentTrack
      });
    } catch (e) {}

    return () => {
      this.listeners.delete(listener);
    };
  }

  notifyState() {
    const state = {
      type: 'STATE_CHANGE',
      isPlaying: this.isPlaying,
      playbackMode: this.playbackMode,
      currentTime: this.currentTime,
      duration: this.duration,
      volume: this.volume,
      currentTrack: this.currentTrack
    };
    for (const listener of this.listeners) {
      try { listener(state); } catch (e) {}
    }
  }

  notifyTime(time) {
    const state = {
      type: 'TIME_UPDATE',
      currentTime: time,
      duration: this.duration
    };
    for (const listener of this.listeners) {
      try { listener(state); } catch (e) {}
    }
  }

  notifyDuration(dur) {
    const state = {
      type: 'DURATION_CHANGE',
      duration: dur
    };
    for (const listener of this.listeners) {
      try { listener(state); } catch (e) {}
    }
  }

  notifyVolume(vol) {
    const state = {
      type: 'VOLUME_CHANGE',
      volume: vol
    };
    for (const listener of this.listeners) {
      try { listener(state); } catch (e) {}
    }
  }

  notifyEnded() {
    const state = {
      type: 'ENDED'
    };
    for (const listener of this.listeners) {
      try { listener(state); } catch (e) {}
    }
  }

  getState() {
    return {
      isPlaying: this.isPlaying,
      currentTime: this.currentTime,
      duration: this.duration,
      volume: this.volume,
      playbackMode: this.playbackMode,
      currentTrack: this.currentTrack
    };
  }
}

// Export singleton instance
export const audioEngine = new AudioEngine();
export default audioEngine;
