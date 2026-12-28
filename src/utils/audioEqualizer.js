/**
 * Real-Time Web Audio Equalizer (EQ) Manager for Musicly
 * Provides 5-band parametric equalizer:
 * - Bass (Sub/Punch: Low-Shelf @ 120 Hz)
 * - Low-Mid (Warmth/Body: Peaking @ 400 Hz)
 * - Mid (Vocals/Lead: Peaking @ 1200 Hz)
 * - High-Mid (Presence/Clarity: Peaking @ 3600 Hz)
 * - Treble (Air/Sparkle: High-Shelf @ 8500 Hz)
 */

import { getSharedAudioContext } from './audioSynth';

const EQ_STORAGE_KEY = 'musicly_equalizer_settings';

export const EQ_PRESETS = [
  {
    id: 'flat',
    name: 'Flat',
    desc: 'Pure authentic reference response',
    bands: { bass: 0, lowMid: 0, mid: 0, highMid: 0, treble: 0 }
  },
  {
    id: 'bass_boost',
    name: 'Bass Boost',
    desc: 'Deep sub-bass impact & heavy low-end body',
    bands: { bass: 11, lowMid: 6, mid: -2, highMid: 0, treble: 2 }
  },
  {
    id: 'lofi',
    name: 'Lo-Fi Warmth',
    desc: 'Cozy tape warmth with rolled-off highs',
    bands: { bass: 7, lowMid: 5, mid: 1, highMid: -6, treble: -11 }
  },
  {
    id: 'vocal',
    name: 'Vocal Clarity',
    desc: 'Clean vocal intelligibility & reduced rumble',
    bands: { bass: -8, lowMid: -4, mid: 7, highMid: 9, treble: 5 }
  },
  {
    id: 'vocal_only',
    name: 'Vocal Only',
    desc: 'Isolate singer voice & attenuate background music',
    bands: { bass: -10, lowMid: -6, mid: 6, highMid: 6, treble: -4 }
  },
  {
    id: 'electronic',
    name: 'Electronic / Synth',
    desc: 'Punchy kick, scooped mids & crisp treble',
    bands: { bass: 10, lowMid: 1, mid: -5, highMid: 6, treble: 10 }
  },
  {
    id: 'chill',
    name: 'Chill Acoustic',
    desc: 'Natural warmth & soothing acoustic body',
    bands: { bass: 4, lowMid: 4, mid: 4, highMid: 2, treble: -3 }
  }
];

export const EQ_BANDS_INFO = [
  { key: 'bass', label: 'Bass', freq: '160 Hz', sublabel: 'Sub & Punch', type: 'lowshelf' },
  { key: 'lowMid', label: 'Low-Mid', freq: '380 Hz', sublabel: 'Warmth & Body', type: 'peaking' },
  { key: 'mid', label: 'Mid-Range', freq: '1.1 kHz', sublabel: 'Vocals & Lead', type: 'peaking' },
  { key: 'highMid', label: 'High-Mid', freq: '3.2 kHz', sublabel: 'Presence & Bite', type: 'peaking' },
  { key: 'treble', label: 'Treble', freq: '6.5 kHz', sublabel: 'Air & Sparkle', type: 'highshelf' }
];

const DEFAULT_EQ_STATE = {
  enabled: true,
  vocalIsolate: false,
  preset: 'flat',
  bands: { bass: 0, lowMid: 0, mid: 0, highMid: 0, treble: 0 }
};

class AudioEqualizerManager {
  constructor() {
    this.state = this.loadState();
    this.listeners = new Set();
    this.ctx = null;
    this.attachedElement = null;
    this.candidateElement = null;
    this.mediaSource = null;
    this.nodes = {};
  }

  loadState() {
    try {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem(EQ_STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          return {
            enabled: parsed.enabled ?? DEFAULT_EQ_STATE.enabled,
            vocalIsolate: false,
            preset: parsed.preset === 'vocal_only' ? 'flat' : (parsed.preset || 'flat'),
            bands: parsed.preset === 'vocal_only'
              ? { ...DEFAULT_EQ_STATE.bands }
              : { ...DEFAULT_EQ_STATE.bands, ...(parsed.bands || {}) }
          };
        }
      }
    } catch (e) {}
    return { ...DEFAULT_EQ_STATE, bands: { ...DEFAULT_EQ_STATE.bands } };
  }

  saveState() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch (e) {}
    this.notify();
  }

  notify() {
    this.listeners.forEach(fn => {
      try { fn({ ...this.state, bands: { ...this.state.bands } }); } catch (e) {}
    });
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  getState() {
    return { ...this.state, bands: { ...this.state.bands } };
  }

  resume() {
    try {
      if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
        this.ctx.resume().catch(() => {});
      }
    } catch (e) {}
  }

  // Initialize Web Audio filter nodes using shared AudioContext
  initAudioGraph() {
    if (this.nodes.bass) return;
    try {
      this.ctx = getSharedAudioContext();
      if (!this.ctx) return;

      this.resume();

      // Create filter chain with musical, audibly distinct curves
      this.nodes.bass = this.ctx.createBiquadFilter();
      this.nodes.bass.type = 'lowshelf';
      this.nodes.bass.frequency.value = 160;

      this.nodes.lowMid = this.ctx.createBiquadFilter();
      this.nodes.lowMid.type = 'peaking';
      this.nodes.lowMid.frequency.value = 380;
      this.nodes.lowMid.Q.value = 0.7;

      this.nodes.mid = this.ctx.createBiquadFilter();
      this.nodes.mid.type = 'peaking';
      this.nodes.mid.frequency.value = 1100;
      this.nodes.mid.Q.value = 0.75;

      this.nodes.highMid = this.ctx.createBiquadFilter();
      this.nodes.highMid.type = 'peaking';
      this.nodes.highMid.frequency.value = 3200;
      this.nodes.highMid.Q.value = 0.75;

      this.nodes.treble = this.ctx.createBiquadFilter();
      this.nodes.treble.type = 'highshelf';
      this.nodes.treble.frequency.value = 6500;

      // Soft dynamics compressor prevents clipping on +11/+12 dB boosts while preserving punch
      this.nodes.compressor = this.ctx.createDynamicsCompressor();
      this.nodes.compressor.threshold.value = -6;
      this.nodes.compressor.knee.value = 18;
      this.nodes.compressor.ratio.value = 3.5;
      this.nodes.compressor.attack.value = 0.004;
      this.nodes.compressor.release.value = 0.15;

      this.nodes.gain = this.ctx.createGain();
      this.nodes.gain.gain.value = 1.0;

      // Crossfade routing nodes: Normal stereo path vs Vocal-Only (Mid-channel + bandpass) path
      this.nodes.input = this.ctx.createGain();
      this.nodes.input.gain.value = 1.0;

      this.nodes.normalPathGain = this.ctx.createGain();
      this.nodes.normalPathGain.gain.value = this.state.vocalIsolate && this.state.enabled ? 0 : 1;

      this.nodes.vocalPathGain = this.ctx.createGain();
      this.nodes.vocalPathGain.gain.value = this.state.vocalIsolate && this.state.enabled ? 1.0 : 0;

      // Mid-channel extraction (sums center L+R to attenuate panned stereo instruments)
      this.nodes.splitter = this.ctx.createChannelSplitter(2);
      this.nodes.midL = this.ctx.createGain();
      this.nodes.midL.gain.value = 0.5;
      this.nodes.midR = this.ctx.createGain();
      this.nodes.midR.gain.value = 0.5;
      this.nodes.midBus = this.ctx.createGain();
      this.nodes.midBus.gain.value = 1.0;
      this.nodes.merger = this.ctx.createChannelMerger(2);

      // Natural vocal frequency bandpass (cuts kick/bass < 180 Hz and harsh air > 6.5 kHz)
      this.nodes.vocalHighPass = this.ctx.createBiquadFilter();
      this.nodes.vocalHighPass.type = 'highpass';
      this.nodes.vocalHighPass.frequency.value = 180;
      this.nodes.vocalHighPass.Q.value = 0.7;

      this.nodes.vocalLowPass = this.ctx.createBiquadFilter();
      this.nodes.vocalLowPass.type = 'lowpass';
      this.nodes.vocalLowPass.frequency.value = 6500;
      this.nodes.vocalLowPass.Q.value = 0.7;

      // Normal path: input -> normalPathGain -> bass
      this.nodes.input.connect(this.nodes.normalPathGain);
      this.nodes.normalPathGain.connect(this.nodes.bass);

      // Vocal-only path: input -> splitter -> (0.5*L + 0.5*R) -> merger -> HPF -> LPF -> vocalPathGain -> bass
      this.nodes.input.connect(this.nodes.splitter);
      this.nodes.splitter.connect(this.nodes.midL, 0);
      this.nodes.splitter.connect(this.nodes.midR, 1);
      this.nodes.midL.connect(this.nodes.midBus);
      this.nodes.midR.connect(this.nodes.midBus);
      this.nodes.midBus.connect(this.nodes.merger, 0, 0);
      this.nodes.midBus.connect(this.nodes.merger, 0, 1);
      this.nodes.merger.connect(this.nodes.vocalHighPass);
      this.nodes.vocalHighPass.connect(this.nodes.vocalLowPass);
      this.nodes.vocalLowPass.connect(this.nodes.vocalPathGain);
      this.nodes.vocalPathGain.connect(this.nodes.bass);

      // Connect: bass -> lowMid -> mid -> highMid -> treble -> compressor -> gain -> destination
      this.nodes.bass.connect(this.nodes.lowMid);
      this.nodes.lowMid.connect(this.nodes.mid);
      this.nodes.mid.connect(this.nodes.highMid);
      this.nodes.highMid.connect(this.nodes.treble);
      this.nodes.treble.connect(this.nodes.compressor);
      this.nodes.compressor.connect(this.nodes.gain);
      this.nodes.gain.connect(this.ctx.destination);

      // Apply initial gains
      this.applyGainsToGraph();
    } catch (e) {
      console.warn('[Musicly EQ] Audio graph initialization notice:', e);
    }
  }

  hasActiveCustomEq() {
    if (!this.state.enabled) return false;
    if (this.state.vocalIsolate) return true;
    return Object.values(this.state.bands || {}).some(v => Math.abs(Number(v) || 0) > 0.05);
  }

  registerMediaElement(audioElement) {
    if (!audioElement) return;
    this.candidateElement = audioElement;
    if (this.hasActiveCustomEq()) {
      this.attachMediaElement(audioElement);
    }
  }

  canSafelyAttachElement(audioElement) {
    if (!audioElement) return false;
    const src = audioElement.currentSrc || audioElement.src || '';
    if (!src) return false;
    if (src.startsWith('blob:') || src.startsWith('data:')) return true;
    try {
      const url = new URL(src, window.location.origin);
      if (url.origin === window.location.origin) return true;
    } catch {}
    // Never hijack an already-playing cross-origin <audio> without CORS or the browser outputs silence
    return audioElement.crossOrigin === 'anonymous';
  }

  attachMediaElement(audioElement) {
    if (!audioElement) return;
    this.candidateElement = audioElement;
    if (!this.hasActiveCustomEq() && this.attachedElement !== audioElement) return;
    if (this.attachedElement !== audioElement && !this.canSafelyAttachElement(audioElement)) {
      return;
    }
    this.initAudioGraph();
    this.resume();

    if (!this.ctx || !this.nodes.bass) return;
    if (this.attachedElement === audioElement) return;

    try {
      if (!this.mediaSource) {
        this.mediaSource = this.ctx.createMediaElementSource(audioElement);
        this.mediaSource.connect(this.nodes.input || this.nodes.bass);
        this.attachedElement = audioElement;
      }
    } catch (e) {
      // Element might already be connected to source node
    }
  }

  applyGainsToGraph() {
    if (!this.attachedElement && this.candidateElement && this.hasActiveCustomEq()) {
      this.attachMediaElement(this.candidateElement);
    }
    this.resume();
    if (!this.ctx || !this.nodes.bass) return;
    const isBypassed = !this.state.enabled;
    const now = this.ctx.currentTime;

    EQ_BANDS_INFO.forEach(band => {
      const node = this.nodes[band.key];
      if (node && node.gain) {
        const gainVal = isBypassed ? 0 : (this.state.bands[band.key] || 0);
        try {
          node.gain.cancelScheduledValues(now);
          node.gain.setTargetAtTime(gainVal, now, 0.025);
        } catch (e) {
          node.gain.value = gainVal;
        }
      }
    });

    // Smooth click-free crossfade between Normal stereo and Vocal-Only isolation path
    const isolateActive = Boolean(this.state.enabled && this.state.vocalIsolate);
    if (this.nodes.normalPathGain && this.nodes.vocalPathGain) {
      try {
        this.nodes.normalPathGain.gain.cancelScheduledValues(now);
        this.nodes.vocalPathGain.gain.cancelScheduledValues(now);
        this.nodes.normalPathGain.gain.setTargetAtTime(isolateActive ? 0 : 1, now, 0.04);
        this.nodes.vocalPathGain.gain.setTargetAtTime(isolateActive ? 1.0 : 0, now, 0.04);
      } catch (e) {
        this.nodes.normalPathGain.gain.value = isolateActive ? 0 : 1;
        this.nodes.vocalPathGain.gain.value = isolateActive ? 1.0 : 0;
      }
    }
  }

  setVocalIsolate(enabled) {
    this.state.vocalIsolate = Boolean(enabled);
    if (this.state.vocalIsolate && !this.state.enabled) {
      this.state.enabled = true;
    }
    if (this.state.vocalIsolate) {
      const preset = EQ_PRESETS.find(p => p.id === 'vocal_only');
      if (preset) {
        this.state.preset = preset.id;
        this.state.bands = { ...preset.bands };
      }
    } else if (this.state.preset === 'vocal_only') {
      const flat = EQ_PRESETS.find(p => p.id === 'flat');
      if (flat) {
        this.state.preset = flat.id;
        this.state.bands = { ...flat.bands };
      }
    }
    this.resume();
    this.applyGainsToGraph();
    this.saveState();
  }

  setBandGain(bandKey, valueDb) {
    this.resume();
    const clamped = Math.max(-12, Math.min(12, Math.round(Number(valueDb) * 10) / 10));
    this.state.bands[bandKey] = clamped;
    this.state.preset = 'custom';
    this.applyGainsToGraph();
    this.saveState();
  }

  resetBand(bandKey) {
    this.setBandGain(bandKey, 0);
  }

  setEqualizerEnabled(enabled) {
    this.state.enabled = Boolean(enabled);
    this.resume();
    this.applyGainsToGraph();
    this.saveState();
  }

  applyPreset(presetId) {
    const preset = EQ_PRESETS.find(p => p.id === presetId);
    if (!preset) return;
    this.resume();
    this.state.preset = preset.id;
    this.state.bands = { ...preset.bands };
    this.state.vocalIsolate = preset.id === 'vocal_only';
    this.applyGainsToGraph();
    this.saveState();
  }

  resetToFlat() {
    this.applyPreset('flat');
  }
}

export const audioEqualizer = new AudioEqualizerManager();
