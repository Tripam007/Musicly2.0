// YouTube IFrame Audio Engine Bridge for Musicly - High Performance, Zero-Delay Engine

import { getStreamingSettings, subscribeStreamingSettings } from './streamingSettings';

export function extractYouTubeId(url) {
  if (!url || typeof url !== 'string') return null;
  // Clean surrounding whitespace, quotes, backticks, markdown angle brackets, and parentheses
  let clean = url.trim().replace(/^["'`<(\[]+|[>"'`\)\]]+$/g, '').trim();

  // If already an 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(clean)) {
    return clean;
  }

  // Handle standard, embed, shorts, live, mobile, music, and partial /watch?v= URLs
  const regExp = /(?:youtube(?:-nocookie)?\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?|shorts|live)\/|\S*?[?&]v=)|youtu\.be\/|music\.youtube\.com\/(?:watch\?v=|live\/)|(?:^|[/?&])watch\?(?:.*&)?v=|(?:^|[?&])v=)([a-zA-Z0-9_-]{11})/i;
  const match = clean.match(regExp);
  if (match) return match[1];

  // Also check if any standalone 11-char YouTube ID exists after v= or v/
  const looseMatch = clean.match(/(?:[?&]v=|v\/|youtu\.be\/|live\/)([a-zA-Z0-9_-]{11})/i);
  return looseMatch ? looseMatch[1] : null;
}

export function extractYouTubeStartTime(url) {
  if (!url || typeof url !== 'string') return 0;
  const match = url.match(/[?&](?:t|start)=([0-9hms]+)/i);
  if (!match) return 0;
  const val = match[1].toLowerCase();
  if (/^\d+$/.test(val)) return parseInt(val, 10);
  let total = 0;
  const hours = val.match(/(\d+)h/);
  const mins = val.match(/(\d+)m/);
  const secs = val.match(/(\d+)s/);
  if (hours) total += parseInt(hours[1], 10) * 3600;
  if (mins) total += parseInt(mins[1], 10) * 60;
  if (secs) total += parseInt(secs[1], 10);
  return total || 0;
}

let isAPIReady = false;
let apiLoadingPromise = null;

// Dynamically load YouTube IFrame API script once with fast resolution
export function loadYouTubeAPI() {
  if (isAPIReady && window.YT && window.YT.Player) {
    return Promise.resolve();
  }

  if (apiLoadingPromise) {
    return apiLoadingPromise;
  }

  apiLoadingPromise = new Promise((resolve) => {
    if (window.YT && window.YT.Player) {
      isAPIReady = true;
      resolve();
      return;
    }

    const previousOnReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousOnReady === 'function') previousOnReady();
      isAPIReady = true;
      resolve();
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      const firstScriptTag = document.getElementsByTagName('script')[0];
      if (firstScriptTag && firstScriptTag.parentNode) {
        firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
      } else {
        document.head.appendChild(tag);
      }
    }
  });

  return apiLoadingPromise;
}

class YouTubeAudioEngine {
  constructor() {
    this.player = null;
    this.currentVideoId = null;
    this.callbacks = {
      onTimeUpdate: null,
      onDurationChange: null,
      onEnded: null,
      onError: null,
      onStateChange: null,
      onBuffering: null
    };
    this.progressInterval = null;
    this.isReady = false;
    this.initPromise = null;
    this.pendingVideoId = null;
    this.pendingStartTime = 0;
    this.pendingVolume = 1;
    this.lastPlaybackRate = 1.0;
    this.isSeeking = false;
    this.isPaused = false;
    this.lastSeekTime = 0;

    // Reactively adjust active player quality when settings change
    subscribeStreamingSettings((settings) => {
      const q = settings.dataUsage === 'low' ? 'small' : 'default';
      this.setQuality(q);
    });
  }

  setCallbacks(callbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  async init(containerId = 'musicly-yt-player-container') {
    if (this.isReady && this.player && typeof this.player.loadVideoById === 'function') {
      return this.player;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      await loadYouTubeAPI();

      let container = document.getElementById(containerId);
      if (!container) {
        container = document.createElement('div');
        container.id = containerId;
        // Minimum 320x180 viewport-anchored container (0.5% opacity, pointer-events none)
        // Prevents YouTube & Chromium from throttling tiny/occluded iframes while staying visually invisible
        container.style.position = 'fixed';
        container.style.bottom = '0px';
        container.style.right = '0px';
        container.style.width = '320px';
        container.style.height = '180px';
        container.style.opacity = '0.005';
        container.style.pointerEvents = 'none';
        // Keep above fullscreen opaque scenes (e.g. Mosswood at z-45) so Chromium never throttles/occludes playback
        container.style.zIndex = '60';
        container.style.overflow = 'hidden';
        document.body.appendChild(container);
      }

      const playerDiv = document.createElement('div');
      playerDiv.id = 'yt-inner-player-frame';
      playerDiv.style.width = '320px';
      playerDiv.style.height = '180px';
      container.innerHTML = '';
      container.appendChild(playerDiv);

      return new Promise((resolve) => {
        try {
          const initialVid = this.pendingVideoId || 'rm9coqlk8fY';
          this.player = new window.YT.Player('yt-inner-player-frame', {
            height: '180',
            width: '320',
            videoId: initialVid,
            playerVars: {
              autoplay: this.pendingVideoId ? 1 : 0,
              controls: 0,
              disablekb: 1,
              fs: 0,
              playsinline: 1,
              rel: 0,
              modestbranding: 1,
              iv_load_policy: 3,
              enablejsapi: 1,
              origin: typeof window !== 'undefined' ? window.location.origin : undefined
            },
            events: {
              onReady: (e) => {
                this.isReady = true;
                // Unmute initially to prevent browser silent lock
                try {
                  if (this.player.unMute) this.player.unMute();
                } catch (muteErr) {}

                if (this.pendingVideoId && !this.isPaused) {
                  const pVid = this.pendingVideoId;
                  const pStart = this.pendingStartTime;
                  const pVol = this.pendingVolume;
                  this.pendingVideoId = null;
                  this.playVideo(pVid, pStart, pVol);
                } else {
                  this.pendingVideoId = null;
                }
                resolve(this.player);
              },
              onStateChange: (event) => {
                if (this.callbacks.onStateChange) {
                  this.callbacks.onStateChange(event.data);
                }
                if (event.data === window.YT.PlayerState.PLAYING) {
                  this.clearBufferingWatchdog();
                  this.startProgressTracking();
                  if (this.player) {
                    try {
                      if (this.player.unMute) this.player.unMute();
                      this._tempMutedForAutoplay = false;
                      if (this.lastVolume !== undefined) {
                        this.setVolume(this.lastVolume);
                        if (this.lastPlaybackRate && this.lastPlaybackRate !== 1.0) {
                          this.setPlaybackRate(this.lastPlaybackRate);
                        }
                      }
                    } catch {}
                  }
                  if (this.player && this.player.getDuration) {
                    try {
                      const dur = this.player.getDuration();
                      if (dur && !isNaN(dur) && dur > 0 && this.callbacks.onDurationChange) {
                        this.callbacks.onDurationChange(Math.round(dur));
                      }
                    } catch (dErr) {}
                  }
                } else if (event.data === window.YT.PlayerState.BUFFERING) {
                  if (this.callbacks.onBuffering) {
                    this.callbacks.onBuffering(true);
                  }
                  this.startBufferingWatchdog();
                } else if (event.data === window.YT.PlayerState.ENDED) {
                  this.clearBufferingWatchdog();
                  this.stopProgressTracking();
                } else {
                  this.stopProgressTracking();
                }

                if (event.data === window.YT.PlayerState.ENDED) {
                  if (this.callbacks.onEnded) {
                    this.callbacks.onEnded();
                  }
                }
              },
              onError: (event) => {
                const code = event?.data;
                const erroredVid = this.currentVideoId;
                console.warn("YouTube Player error event code:", code, "for video:", erroredVid);
                // If it occurred during pre-warm or no video is actually playing, ignore
                if (!erroredVid) return;
                this.currentVideoId = null;
                this.clearBufferingWatchdog();
                this.stopProgressTracking();

                if (this.callbacks.onError) {
                  this.callbacks.onError({
                    code,
                    videoId: erroredVid,
                    isRestricted: code === 101 || code === 150,
                    isNotFound: code === 100,
                    isInvalid: code === 2
                  });
                }
              }
            }
          });
        } catch (initErr) {
          console.warn("YouTube Player instantiation notice:", initErr);
          resolve(null);
        }
      });
    })();

    return this.initPromise;
  }

  startProgressTracking() {
    this.stopProgressTracking();
    this.progressInterval = setInterval(() => {
      if (this.player && this.player.getCurrentTime && !this.isSeeking) {
        try {
          if (this._tempMutedForAutoplay && typeof this.player.isMuted === 'function' && this.player.isMuted()) {
            if (typeof this.player.unMute === 'function') this.player.unMute();
            if (this.lastVolume !== undefined && this.lastVolume > 0) {
              this.setVolume(this.lastVolume);
            }
            if (!this.player.isMuted()) {
              this._tempMutedForAutoplay = false;
            }
          }
          const current = this.player.getCurrentTime();
          const dur = this.player.getDuration ? this.player.getDuration() : null;
          if (dur && !isNaN(dur) && dur > 0 && this.callbacks.onDurationChange) {
            this.callbacks.onDurationChange(Math.round(dur));
          }
          if (current !== undefined && !isNaN(current) && this.callbacks.onTimeUpdate) {
            this.callbacks.onTimeUpdate(current);
          }
        } catch (e) {}
      }
    }, 250);
  }

  stopProgressTracking() {
    if (this.progressInterval) {
      clearInterval(this.progressInterval);
      this.progressInterval = null;
    }
  }

  async playVideo(videoId, startSeconds = 0, volume = 1) {
    if (!videoId) return;
    this.isPaused = false;

    if (!this.isReady || !this.player || typeof this.player.loadVideoById !== 'function') {
      this.pendingVideoId = videoId;
      this.pendingStartTime = startSeconds;
      this.pendingVolume = volume;
      await this.init();
      if (this.isPaused) {
        this.pendingVideoId = null;
        return;
      }
      // Only recurse once the player is genuinely ready (prevents infinite recursion if init resolved early)
      if (this.isReady && this.player && typeof this.player.loadVideoById === 'function') {
        const pVid = this.pendingVideoId || videoId;
        const pStart = this.pendingStartTime !== null ? this.pendingStartTime : startSeconds;
        const pVol = this.pendingVolume !== null ? this.pendingVolume : volume;
        this.pendingVideoId = null;
        return this.playVideo(pVid, pStart, pVol);
      }
      return;
    }

    try {
      this.setVolume(volume);
      if (this.player.unMute) {
        try { this.player.unMute(); } catch (e) {}
      }

      const startSec = Math.floor(startSeconds || 0);
      const streamSettings = getStreamingSettings();
      const targetQuality = streamSettings.dataUsage === 'low' ? 'small' : 'default';

      if (this.currentVideoId !== videoId) {
        this.currentVideoId = videoId;
        if (typeof this.player.loadVideoById === 'function') {
          this.player.loadVideoById(videoId, startSec);
          if (streamSettings.dataUsage === 'low' && typeof this.player.setPlaybackQuality === 'function') {
            try { this.player.setPlaybackQuality(targetQuality); } catch (e) {}
          }
          if (typeof this.player.playVideo === 'function') {
            try { this.player.playVideo(); } catch (e) {}
          }
        } else if (this.player.playVideo) {
          this.player.playVideo();
        }
      } else {
        // Only seek if difference is large (> 3.5s), preventing unnecessary buffer flushing during minor drifts!
        const curr = (this.player.getCurrentTime && this.player.getCurrentTime()) || 0;
        if (startSec > 0 && Math.abs(curr - startSec) > 3.5) {
          this.player.seekTo(startSec, true);
        }
        this.player.playVideo();
      }
      this.startProgressTracking();
      this.startBufferingWatchdog();
    } catch (e) {
      console.warn("Error playing YouTube video:", e);
    }
  }

  setQuality(quality) {
    if (this.player && this.player.setPlaybackQuality) {
      try {
        this.player.setPlaybackQuality(quality);
      } catch (e) {}
    }
  }

  pause() {
    this.isPaused = true;
    this.pendingVideoId = null;
    this.clearBufferingWatchdog();
    this.stopProgressTracking();
    if (this.player && this.player.pauseVideo) {
      try {
        this.player.pauseVideo();
      } catch (e) {}
    }
  }

  resume() {
    this.isPaused = false;
    if (this.player && this.player.playVideo) {
      try {
        if (this.player.unMute) this.player.unMute();
        this.player.playVideo();
        this.startProgressTracking();
      } catch (e) {}
    }
  }

  startBufferingWatchdog() {
    this.clearBufferingWatchdog();
    if (this.isPaused) return;
    // 1. Gently nudge the player if it stays unstarted/cued/paused/buffering
    this.bufferingWatchdog = setTimeout(() => {
      if (this.isPaused) return;
      try {
        if (this.player && typeof this.player.getPlayerState === 'function') {
          const state = this.player.getPlayerState();
          if (state === window.YT.PlayerState.BUFFERING || state === window.YT.PlayerState.PAUSED || state === -1 || state === window.YT.PlayerState.CUED) {
            console.log('[Musicly YouTube] Buffer auto-recovery: nudging player');
            this.player.playVideo();
          }
        }
      } catch (e) {}
    }, 1500);

    // 2. If browser autoplay policy blocked unmuted async playback, unlock with muted start then unmute on PLAYING
    this.autoplayUnlockWatchdog = setTimeout(() => {
      if (this.isPaused) return;
      try {
        if (this.player && typeof this.player.getPlayerState === 'function') {
          const state = this.player.getPlayerState();
          const curTime = (typeof this.player.getCurrentTime === 'function' ? this.player.getCurrentTime() : 0) || 0;
          if (
            state === window.YT.PlayerState.PAUSED ||
            state === -1 ||
            state === window.YT.PlayerState.CUED ||
            (state === window.YT.PlayerState.BUFFERING && curTime < 0.05)
          ) {
            if (typeof this.player.mute === 'function') {
              this._tempMutedForAutoplay = true;
              this.player.mute();
            }
            this.player.playVideo();
          }
        }
      } catch (e) {}
    }, 2000);

    // 3. If buffering or stalled for more than 5.5s (silent embed block), trigger error recovery to swap stream
    this.bufferingFallbackWatchdog = setTimeout(() => {
      if (this.isPaused) return;
      try {
        if (this.player && typeof this.player.getPlayerState === 'function') {
          const state = this.player.getPlayerState();
          if (state === window.YT.PlayerState.BUFFERING || state === -1 || state === window.YT.PlayerState.CUED) {
            console.warn('[Musicly YouTube] Video stalled in unplayable/restricted state -> triggering auto-recovery');
            const stalledVid = this.currentVideoId;
            this.currentVideoId = null;
            if (this.callbacks.onError) {
              this.callbacks.onError({
                code: 150,
                videoId: stalledVid,
                isRestricted: true
              });
            }
          }
        }
      } catch (e) {}
    }, 5500);
  }

  clearBufferingWatchdog() {
    if (this.bufferingWatchdog) {
      clearTimeout(this.bufferingWatchdog);
      this.bufferingWatchdog = null;
    }
    if (this.autoplayUnlockWatchdog) {
      clearTimeout(this.autoplayUnlockWatchdog);
      this.autoplayUnlockWatchdog = null;
    }
    if (this.bufferingFallbackWatchdog) {
      clearTimeout(this.bufferingFallbackWatchdog);
      this.bufferingFallbackWatchdog = null;
    }
  }

  stop() {
    this.isPaused = true;
    this.pendingVideoId = null;
    this.clearBufferingWatchdog();
    this.stopProgressTracking();
    this.currentVideoId = null;
    if (this.player && this.player.stopVideo) {
      try {
        this.player.stopVideo();
      } catch (e) {}
    }
  }

  seek(seconds, shouldResume = !this.isPaused) {
    if (this.player && this.player.seekTo) {
      try {
        this.isSeeking = true;
        this.player.seekTo(seconds, true);
        if (shouldResume && !this.isPaused && this.player.playVideo) {
          this.player.playVideo();
        }
        setTimeout(() => {
          this.isSeeking = false;
        }, 200);
      } catch (e) {}
    }
  }

  setVolume(vol) {
    this.lastVolume = vol;
    if (this.player && this.player.setVolume) {
      try {
        const ytVol = Math.max(0, Math.min(100, Math.round(vol * 100)));
        this.player.setVolume(ytVol);
      } catch (e) {}
    }
  }

  setPlaybackRate(rate) {
    const safeRate = Math.max(0.5, Math.min(2.0, Number.isFinite(Number(rate)) ? Number(rate) : 1.0));
    this.lastPlaybackRate = safeRate;
    if (this.player && typeof this.player.setPlaybackRate === 'function') {
      try {
        const supported = (typeof this.player.getAvailablePlaybackRates === 'function'
          ? this.player.getAvailablePlaybackRates()
          : null) || [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
        // Snap smoothly to nearest supported YouTube IFrame rate
        const closest = supported.reduce((prev, curr) =>
          Math.abs(curr - safeRate) < Math.abs(prev - safeRate) ? curr : prev
        , 1);
        this.player.setPlaybackRate(closest);
      } catch (e) {}
    }
  }
}

export const ytEngine = new YouTubeAudioEngine();
