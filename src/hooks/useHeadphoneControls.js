import { useEffect, useRef, useState, useCallback } from 'react';
import { audioEngine } from '../utils/audioEngine';

/**
 * Regex to detect headphones, headsets, earphones, and bluetooth audio devices
 */
const HEADPHONE_DEVICE_REGEX = /headphone|headset|earphone|earbud|airpod|pods|buds|tws|bluetooth|hands-free|wireless|neckband|iem|wh-|wf-|usb\s*audio|type-c|aux|sennheiser|akg|shure|marshall|skullcandy|jabra|anker|soundcore|sony|jbl|bose|beats|boat|oneplus|nothing|cmf|oppo|vivo|realme|boult|noise|hammer|ptron|mivi|zebronics|portronics|fire-boltt|xiaomi|samsung|apple|logitech|razer|hyperx|steelseries|corsair|galaxy\s*buds|pixel\s*buds|redmi/i;
const BLUETOOTH_DEVICE_REGEX = /airpod|pods|buds|tws|bluetooth|hands-free|wireless|neckband|wh-|wf-|beats|bose|jbl|boat|oneplus|nothing|cmf|soundcore|jabra|skullcandy|marshall|realme|boult|noise|oppo|vivo/i;

/**
 * Dedicated Headphone & Hardware Media Remote Controller
 * 
 * Supports:
 * 1. navigator.mediaSession API for Bluetooth/wired headphone buttons:
 *    - Play / Pause (single click) at current time
 *    - Next Song (double click)
 *    - Previous Song (triple click)
 *    - Seek Forward (+5s or hardware offset)
 *    - Seek Backward (-5s or hardware offset)
 *    - Seek To exact position
 * 2. Hardware media key events:
 *    - MediaPlayPause, MediaTrackNext, MediaTrackPrevious, MediaStop
 *    - AudioVolumeUp, AudioVolumeDown (headphone volume buttons)
 *    - AudioVolumeMute
 * 3. Headphone Connection & Disconnection Sensing:
 *    - navigator.mediaDevices.ondevicechange
 *    - Auto-pause when headphones are disconnected ("Becoming Noisy" protection)
 *    - Auto-route audio output sink to headphones via setSinkId if supported
 *    - Micro-HUD feedback for headphone button actions
 */
export function useHeadphoneControls({
  currentTrack,
  isPlaying,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  currentTime,
  duration,
  onSeek,
  volume,
  onVolumeChange,
  onFeedback
}) {
  const handlersRef = useRef({});
  handlersRef.current = {
    currentTrack,
    isPlaying,
    onTogglePlay,
    onPrevTrack,
    onNextTrack,
    currentTime,
    duration,
    onSeek,
    volume,
    onVolumeChange,
    onFeedback
  };

  const isHeadphonesConnectedRef = useRef(false);
  const knownDeviceIdsRef = useRef(new Set());
  const prevHeadphoneLabelRef = useRef('');
  const prevInputCountRef = useRef(0);
  const prevOutputCountRef = useRef(0);
  const lastConnectPopupAtRef = useRef(0);
  const initialDetectionDoneRef = useRef(false);
  const lastVolumeTimeRef = useRef(0);
  const gattCharRef = useRef(null);

  const [bluetoothDevice, setBluetoothDevice] = useState({
    connected: false,
    name: '',
    isBluetooth: false,
    batteryLevel: null,
    leftBattery: null,
    rightBattery: null,
    batteryStatus: 'idle', // 'idle' | 'reading' | 'connected' | 'unsupported' | 'unavailable'
    justConnected: false,
    deviceId: null
  });

  // Helper to read live BLE Battery Service (0x180F / 0x2A19) from a BluetoothDevice
  // Supports both single-battery devices and multi-service Left/Right bud reporting.
  const readGattBattery = useCallback(async (device) => {
    if (!device?.gatt) return false;
    try {
      setBluetoothDevice(prev => ({ ...prev, batteryStatus: 'reading' }));
      const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
      const services = await server.getPrimaryServices('battery_service');
      const levels = [];
      let primaryChar = null;

      for (const service of services) {
        try {
          const chars = await service.getCharacteristics('battery_level');
          for (const char of chars) {
            const value = await char.readValue();
            const lvl = Math.max(0, Math.min(100, value.getUint8(0)));
            levels.push(lvl);
            if (!primaryChar) primaryChar = char;
          }
        } catch {}
      }

      if (levels.length === 0) {
        // Fallback: try BLE manufacturer advertisements (e.g. Apple Continuity 0x004C when supported)
        if (typeof device.watchAdvertisements === 'function') {
          try {
            const onAdv = (event) => {
              const appleData = event.manufacturerData?.get(0x004c);
              if (appleData && appleData.byteLength >= 15 && appleData.getUint8(0) === 0x07) {
                const b6 = appleData.getUint8(6);
                const rawL = (b6 >> 4) & 0x0f;
                const rawR = b6 & 0x0f;
                const toPct = (v) => (v <= 10 ? Math.min(100, v * 10) : null);
                const lPct = toPct(rawL);
                const rPct = toPct(rawR);
                if (lPct !== null || rPct !== null) {
                  setBluetoothDevice(prev => ({
                    ...prev,
                    name: device.name || prev.name || 'AirPods',
                    isBluetooth: true,
                    leftBattery: lPct ?? rPct,
                    rightBattery: rPct ?? lPct,
                    batteryLevel: lPct !== null && rPct !== null ? Math.round((lPct + rPct) / 2) : (lPct ?? rPct),
                    batteryStatus: 'connected'
                  }));
                }
              }
            };
            device.addEventListener('advertisementreceived', onAdv, { once: true });
            await device.watchAdvertisements();
            return true;
          } catch {}
        }
        setBluetoothDevice(prev => ({ ...prev, batteryStatus: 'unavailable' }));
        return false;
      }

      const leftVal = levels[0];
      const rightVal = levels.length > 1 ? levels[1] : levels[0];
      const avgVal = Math.round((leftVal + rightVal) / 2);

      setBluetoothDevice(prev => ({
        ...prev,
        name: device.name || prev.name || 'Bluetooth Audio',
        isBluetooth: true,
        batteryLevel: avgVal,
        leftBattery: leftVal,
        rightBattery: rightVal,
        batteryStatus: 'connected'
      }));

      // Subscribe to live battery notifications on primary characteristic
      if (primaryChar) {
        if (gattCharRef.current && gattCharRef.current !== primaryChar) {
          try { await gattCharRef.current.stopNotifications(); } catch {}
        }
        gattCharRef.current = primaryChar;
        try {
          await primaryChar.startNotifications();
          primaryChar.addEventListener('characteristicvaluechanged', (ev) => {
            const updated = ev.target?.value?.getUint8(0);
            if (typeof updated === 'number' && !isNaN(updated)) {
              const clamped = Math.max(0, Math.min(100, updated));
              setBluetoothDevice(prev => ({
                ...prev,
                batteryLevel: clamped,
                leftBattery: clamped,
                rightBattery: prev.rightBattery !== null && levels.length > 1 ? prev.rightBattery : clamped,
                batteryStatus: 'connected'
              }));
            }
          });
        } catch {}
      }

      device.addEventListener('gattserverdisconnected', () => {
        setBluetoothDevice(prev => ({
          ...prev,
          batteryStatus: 'idle'
        }));
      }, { once: true });

      return true;
    } catch {
      setBluetoothDevice(prev => ({
        ...prev,
        batteryStatus: 'unavailable'
      }));
      return false;
    }
  }, []);

  // User-triggered Web Bluetooth pairing to read live headphone battery percentage
  const requestBluetoothBattery = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.bluetooth?.requestDevice) {
      setBluetoothDevice(prev => ({ ...prev, batteryStatus: 'unsupported' }));
      return false;
    }
    try {
      setBluetoothDevice(prev => ({ ...prev, batteryStatus: 'reading' }));
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: ['battery_service']
      });
      if (!device) {
        setBluetoothDevice(prev => ({ ...prev, batteryStatus: 'idle' }));
        return false;
      }
      return await readGattBattery(device);
    } catch {
      setBluetoothDevice(prev => ({ ...prev, batteryStatus: 'idle' }));
      return false;
    }
  }, [readGattBattery]);

  // 1. Initialize & re-assert navigator.mediaSession action handlers
  useEffect(() => {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) {
      return;
    }

    const ms = navigator.mediaSession;

    const handlePlay = () => {
      const h = handlersRef.current;
      h.onTogglePlay?.(true);
      h.onFeedback?.({
        type: 'PLAY',
        label: 'PLAYING',
        sublabel: 'Headphone Remote'
      });
    };

    const handlePause = () => {
      audioEngine.pause();
      const h = handlersRef.current;
      h.onTogglePlay?.(false);
      h.onFeedback?.({
        type: 'PAUSE',
        label: 'PAUSED',
        sublabel: 'Headphone Remote'
      });
    };

    const handlePrev = () => {
      const h = handlersRef.current;
      h.onPrevTrack?.();
      h.onFeedback?.({
        type: 'PREV',
        label: 'PREVIOUS TRACK',
        sublabel: 'Headphone Remote'
      });
    };

    const handleNext = () => {
      const h = handlersRef.current;
      h.onNextTrack?.();
      h.onFeedback?.({
        type: 'NEXT',
        label: 'NEXT TRACK',
        sublabel: 'Headphone Remote'
      });
    };

    const handleSeekBackward = (details) => {
      const h = handlersRef.current;
      const offset = details?.seekOffset || 5;
      const cur = h.currentTime || 0;
      const target = Math.max(0, cur - offset);
      h.onSeek?.(target);
      h.onFeedback?.({
        type: 'PREV',
        label: `-${offset}s`,
        sublabel: 'Headphone Remote'
      });
    };

    const handleSeekForward = (details) => {
      const h = handlersRef.current;
      const offset = details?.seekOffset || 5;
      const dur = h.duration || 180;
      const cur = h.currentTime || 0;
      const target = Math.min(dur, cur + offset);
      h.onSeek?.(target);
      h.onFeedback?.({
        type: 'NEXT',
        label: `+${offset}s`,
        sublabel: 'Headphone Remote'
      });
    };

    const handleSeekTo = (details) => {
      const h = handlersRef.current;
      if (details?.seekTime !== undefined && !isNaN(details.seekTime)) {
        h.onSeek?.(details.seekTime);
      }
    };

    const handleStop = () => {
      const h = handlersRef.current;
      h.onTogglePlay?.(false);
      h.onFeedback?.({
        type: 'PAUSE',
        label: 'STOPPED',
        sublabel: 'Headphone Remote'
      });
    };

    const registerHandlers = () => {
      try {
        ms.setActionHandler('play', handlePlay);
        ms.setActionHandler('pause', handlePause);
        ms.setActionHandler('previoustrack', handlePrev);
        ms.setActionHandler('nexttrack', handleNext);
        // Explicitly clear seekbackward/seekforward so Bluetooth AVRCP & OS media hubs
        // always bind headphone Next/Prev buttons to previoustrack / nexttrack.
        ms.setActionHandler('seekbackward', null);
        ms.setActionHandler('seekforward', null);
        ms.setActionHandler('seekto', handleSeekTo);
        ms.setActionHandler('stop', handleStop);
        ms.playbackState = handlersRef.current.isPlaying ? 'playing' : 'paused';
      } catch (e) {
        console.warn('[Musicly HeadphoneControls] mediaSession setActionHandler error:', e);
      }
    };

    registerHandlers();
    // Re-assert after YouTube IFrame player buffers & starts playing
    const t1 = setTimeout(registerHandlers, 300);
    const t2 = setTimeout(registerHandlers, 1200);
    const t3 = setTimeout(registerHandlers, 2600);

    const onSyncEvent = () => {
      registerHandlers();
      setTimeout(registerHandlers, 150);
    };
    window.addEventListener('musicly-mediasession-sync', onSyncEvent);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener('musicly-mediasession-sync', onSyncEvent);
    };
  }, [currentTrack?.id, isPlaying]);

  // 2. Synchronize MediaMetadata with active track
  useEffect(() => {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;

    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }

    const title = currentTrack.title || 'Unknown Song';
    const artist = currentTrack.artist || 'Musicly';
    const album = currentTrack.album || currentTrack.genre || 'Musicly Studio';
    const artworkSrc = currentTrack.cover || currentTrack.coverUrl || '/favicon.svg';

    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title,
        artist,
        album,
        artwork: [
          { src: artworkSrc, sizes: '512x512', type: 'image/png' },
          { src: artworkSrc, sizes: '256x256', type: 'image/png' },
          { src: artworkSrc, sizes: '128x128', type: 'image/png' },
          { src: artworkSrc, sizes: '96x96', type: 'image/png' }
        ]
      });
    } catch (e) {
      console.warn('[Musicly HeadphoneControls] Failed to update MediaMetadata:', e);
    }
  }, [currentTrack]);

  // 3. Synchronize playbackState (playing / paused / none)
  useEffect(() => {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch (e) {}
  }, [isPlaying]);

  // 4. Synchronize Position State at current time
  useEffect(() => {
    if (typeof window === 'undefined' || !('mediaSession' in navigator)) return;
    if (!('setPositionState' in navigator.mediaSession)) return;

    if (duration && !isNaN(duration) && duration > 0) {
      try {
        navigator.mediaSession.setPositionState({
          duration: Math.max(0, duration),
          playbackRate: 1.0,
          position: Math.max(0, Math.min(duration, currentTime || 0))
        });
      } catch (e) {}
    }
  }, [currentTime, duration]);

  // 4b. Native Android APK MediaSession bridge (notification controls + seekbar)
  const nativeBridgeLastSyncRef = useRef({ key: '', pos: -10, ts: 0 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.__musiclyNativeMediaAction = (action, value) => {
      const h = handlersRef.current;
      if (action === 'play') {
        h.onTogglePlay?.(true);
      } else if (action === 'pause') {
        audioEngine.pause();
        h.onTogglePlay?.(false);
      } else if (action === 'toggle') {
        h.onTogglePlay?.(!h.isPlaying);
      } else if (action === 'next') {
        h.onNextTrack?.();
      } else if (action === 'prev') {
        h.onPrevTrack?.();
      } else if (action === 'seek' && typeof value === 'number' && !isNaN(value)) {
        h.onSeek?.(Math.max(0, value));
      }
    };
    return () => {
      if (window.__musiclyNativeMediaAction) {
        delete window.__musiclyNativeMediaAction;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.MusiclyMediaBridge?.updateState) return;
    const title = currentTrack?.title || 'Musicly';
    const artist = currentTrack?.artist || 'Musicly';
    const coverUrl = currentTrack?.cover || currentTrack?.coverUrl || '';
    const dur = duration && !isNaN(duration) && duration > 0 ? duration : 0;
    const pos = currentTime && !isNaN(currentTime) && currentTime > 0 ? Math.min(dur || currentTime, currentTime) : 0;
    const stateKey = `${currentTrack?.id || ''}|${title}|${artist}|${coverUrl}|${isPlaying ? 1 : 0}|${Math.round(dur)}`;
    const prev = nativeBridgeLastSyncRef.current;
    const now = Date.now();
    const keyChanged = prev.key !== stateKey;
    const jumped = Math.abs(pos - prev.pos) > 1.8 && now - prev.ts > 400;
    const periodic = now - prev.ts > 4000;

    if (!keyChanged && !jumped && !periodic) return;
    nativeBridgeLastSyncRef.current = { key: stateKey, pos, ts: now };

    try {
      window.MusiclyMediaBridge.updateState(title, artist, coverUrl, Boolean(isPlaying), pos, dur);
    } catch (e) {}
  }, [currentTrack?.id, currentTrack?.title, currentTrack?.artist, currentTrack?.cover, currentTrack?.coverUrl, isPlaying, currentTime, duration]);

  // 5. Hardware Media Keys Listener (Headphone Volume Buttons & Remote Buttons)
  useEffect(() => {
    const handleHardwareMediaKeys = (e) => {
      const h = handlersRef.current;
      const key = e.key;

      // Handle Headphone / Media Remote Volume Buttons
      if (key === 'AudioVolumeUp' || key === 'VolumeUp') {
        e.preventDefault();
        const now = Date.now();
        if (e.repeat && now - lastVolumeTimeRef.current < 60) return;
        lastVolumeTimeRef.current = now;

        const currentVol = typeof h.volume === 'number' ? h.volume : 0.8;
        const nextVol = Math.min(1.0, Math.round((currentVol + 0.05) * 100) / 100);
        h.onVolumeChange?.(nextVol);
        h.onFeedback?.({
          type: 'VOL_UP',
          label: `VOL ${Math.round(nextVol * 100)}%`,
          sublabel: 'Headphone Remote'
        });
        return;
      }

      if (key === 'AudioVolumeDown' || key === 'VolumeDown') {
        e.preventDefault();
        const now = Date.now();
        if (e.repeat && now - lastVolumeTimeRef.current < 60) return;
        lastVolumeTimeRef.current = now;

        const currentVol = typeof h.volume === 'number' ? h.volume : 0.8;
        const nextVol = Math.max(0.0, Math.round((currentVol - 0.05) * 100) / 100);
        h.onVolumeChange?.(nextVol);
        h.onFeedback?.({
          type: 'VOL_DOWN',
          label: `VOL ${Math.round(nextVol * 100)}%`,
          sublabel: 'Headphone Remote'
        });
        return;
      }

      if (key === 'AudioVolumeMute' || key === 'VolumeMute') {
        e.preventDefault();
        const currentVol = typeof h.volume === 'number' ? h.volume : 0.8;
        if (currentVol > 0) {
          h.onVolumeChange?.(0);
          h.onFeedback?.({
            type: 'MUTE',
            label: 'MUTED',
            sublabel: 'Headphone Remote'
          });
        } else {
          h.onVolumeChange?.(0.85);
          h.onFeedback?.({
            type: 'UNMUTE',
            label: 'UNMUTED 85%',
            sublabel: 'Headphone Remote'
          });
        }
        return;
      }

      // Handle Headphone Media Keys (Play/Pause, Next, Prev, Stop)
      if (key === 'MediaPlayPause') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const curIsPlaying = audioEngine.isPlaying || h.isPlaying;
        if (curIsPlaying) {
          audioEngine.pause();
          h.onTogglePlay?.(false);
          h.onFeedback?.({
            type: 'PAUSE',
            label: 'PAUSED',
            sublabel: 'Headphone Remote'
          });
        } else {
          h.onTogglePlay?.(true);
          h.onFeedback?.({
            type: 'PLAY',
            label: 'PLAYING',
            sublabel: 'Headphone Remote'
          });
        }
        return;
      }

      if (key === 'MediaTrackNext' || e.code === 'MediaTrackNext') {
        e.preventDefault();
        e.stopImmediatePropagation();
        h.onNextTrack?.();
        h.onFeedback?.({
          type: 'NEXT',
          label: 'NEXT TRACK',
          sublabel: 'Headphone Remote'
        });
        return;
      }

      if (key === 'MediaTrackPrevious' || e.code === 'MediaTrackPrevious') {
        e.preventDefault();
        e.stopImmediatePropagation();
        h.onPrevTrack?.();
        h.onFeedback?.({
          type: 'PREV',
          label: 'PREVIOUS TRACK',
          sublabel: 'Headphone Remote'
        });
        return;
      }

      if (key === 'MediaStop') {
        e.preventDefault();
        e.stopImmediatePropagation();
        audioEngine.pause();
        h.onTogglePlay?.(false);
        h.onFeedback?.({
          type: 'PAUSE',
          label: 'STOPPED',
          sublabel: 'Headphone Remote'
        });
        return;
      }
    };

    window.addEventListener('keydown', handleHardwareMediaKeys, { capture: true });
    return () => window.removeEventListener('keydown', handleHardwareMediaKeys, { capture: true });
  }, []);

  // 6. Headphone Connection & Disconnection Monitoring via navigator.mediaDevices
  useEffect(() => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }

    let isMounted = true;
    let deviceChangeFollowupTimer = null;
    let justConnectedResetTimer = null;

    const checkHeadphoneDevices = async (fromDeviceChange = false) => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!isMounted) return;

        const outputDevices = devices.filter(d => d.kind === 'audiooutput');
        const inputDevices = devices.filter(d => d.kind === 'audioinput');
        const currentIds = new Set(outputDevices.map(d => d.deviceId));
        const prevIds = knownDeviceIdsRef.current;
        const areDevicesMasked = devices.length === 0 || outputDevices.length === 0 || devices.every(d => !d.label);

        const newlyAddedOutputs = prevIds.size > 0
          ? outputDevices.filter(d => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications' && !prevIds.has(d.deviceId))
          : [];

        // Prefer newly added headphone output device if multiple headphone devices exist (e.g. wired + Bluetooth)
        const newlyAddedHeadphone = newlyAddedOutputs.find(d => HEADPHONE_DEVICE_REGEX.test(d.label))
          || newlyAddedOutputs.find(d => !d.label || !/speaker|built-in|internal|realtek|hdmi|nvidia|amd|digital/i.test(d.label));
        const fallbackHeadphone = outputDevices.find(d => HEADPHONE_DEVICE_REGEX.test(d.label))
          || inputDevices.find(d => HEADPHONE_DEVICE_REGEX.test(d.label));
        const headphone = newlyAddedHeadphone || fallbackHeadphone;

        const hasExternalOutput = outputDevices.some(
          d => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications' && (!d.label || !/speaker|built-in|internal|realtek|hdmi|nvidia|amd|digital/i.test(d.label))
        );
        const hasHeadphones = Boolean(headphone);
        const wasDeviceRemoved = prevIds.size > 0 && Array.from(prevIds).some(id => id !== 'default' && id !== 'communications' && !currentIds.has(id));
        const wasDeviceAdded = newlyAddedOutputs.length > 0;
        const maskedCountDecreased = areDevicesMasked && (
          inputDevices.length < prevInputCountRef.current ||
          outputDevices.length < prevOutputCountRef.current
        );
        const maskedCountIncreased = areDevicesMasked && (
          inputDevices.length > prevInputCountRef.current ||
          outputDevices.length > prevOutputCountRef.current
        );

        // First initial pass: register baseline devices and show popup if headphones are already connected
        if (!initialDetectionDoneRef.current) {
          initialDetectionDoneRef.current = true;
          isHeadphonesConnectedRef.current = hasHeadphones;
          knownDeviceIdsRef.current = currentIds;
          prevHeadphoneLabelRef.current = headphone?.label || '';
          prevInputCountRef.current = inputDevices.length;
          prevOutputCountRef.current = outputDevices.length;

          if (hasHeadphones || hasExternalOutput) {
            const now = Date.now();
            lastConnectPopupAtRef.current = now;
            const devLabel = headphone?.label || 'Wireless Audio';
            console.log('[Musicly HeadphoneControls] Headphones detected at launch:', devLabel);
            if (headphone?.deviceId) {
              audioEngine.setAudioOutputSink?.(headphone.deviceId);
            }
            setBluetoothDevice(prev => ({
              ...prev,
              connected: true,
              name: devLabel,
              isBluetooth: headphone?.label ? BLUETOOTH_DEVICE_REGEX.test(headphone.label) : true,
              justConnected: true,
              connectedAt: now,
              deviceId: headphone?.deviceId || null
            }));

            if (justConnectedResetTimer) clearTimeout(justConnectedResetTimer);
            justConnectedResetTimer = setTimeout(() => {
              if (!isMounted) return;
              setBluetoothDevice(prev => (prev.justConnected ? { ...prev, justConnected: false } : prev));
            }, 5200);
          }

          // Auto-check previously paired Web Bluetooth devices if browser supports getDevices()
          if (navigator.bluetooth?.getDevices) {
            navigator.bluetooth.getDevices().then((paired) => {
              if (isMounted && paired?.length > 0) {
                readGattBattery(paired[0]);
              }
            }).catch(() => {});
          }
          return;
        }

        const wasConnected = isHeadphonesConnectedRef.current;
        const headphoneLabelChanged = Boolean(headphone?.label && headphone.label !== prevHeadphoneLabelRef.current);

        // On mobile / Safari / Firefox / unprivileged Chrome, devicechange fires even when enumerateDevices() hides labels/IDs
        const maskedConnectDetected = fromDeviceChange && areDevicesMasked && !maskedCountDecreased;
        const shouldDisconnect = (wasDeviceRemoved && !hasHeadphones) || maskedCountDecreased;
        const shouldConnect = !shouldDisconnect && (
          (!wasConnected && (hasHeadphones || hasExternalOutput)) ||
          wasDeviceAdded ||
          headphoneLabelChanged ||
          maskedCountIncreased ||
          maskedConnectDetected
        );

        if (shouldDisconnect) {
          // Headphones or audio output disconnected!
          isHeadphonesConnectedRef.current = false;
          prevHeadphoneLabelRef.current = '';
          const h = handlersRef.current;
          console.log('[Musicly HeadphoneControls] Headphone/audio device disconnected');

          setBluetoothDevice({
            connected: false,
            name: '',
            isBluetooth: false,
            batteryLevel: null,
            leftBattery: null,
            rightBattery: null,
            batteryStatus: 'idle',
            justConnected: false,
            deviceId: null
          });

          // Becoming Noisy Protection: auto-pause at current time if playing
          const isCurrentlyPlaying = audioEngine.isPlaying || h.isPlaying;
          if (isCurrentlyPlaying) {
            audioEngine.pause();
            h.onTogglePlay?.(false);
            h.onFeedback?.({
              type: 'HEADPHONES_DISCONNECTED',
              label: 'HEADPHONES UNPLUGGED',
              sublabel: 'Playback paused at current time'
            });
          }
        } else if (shouldConnect) {
          const now = Date.now();
          // Debounce duplicate devicechange bursts (e.g. Bluetooth A2DP + HFP profiles registering 200ms apart)
          if (now - lastConnectPopupAtRef.current < 2500) {
            knownDeviceIdsRef.current = currentIds;
            prevInputCountRef.current = inputDevices.length;
            prevOutputCountRef.current = outputDevices.length;
            return;
          }
          lastConnectPopupAtRef.current = now;

          // Headphones newly connected while app is open!
          isHeadphonesConnectedRef.current = true;
          prevHeadphoneLabelRef.current = headphone?.label || '';
          const h = handlersRef.current;
          console.log('[Musicly HeadphoneControls] Headphone/audio device connected:', headphone?.label || 'External Audio');

          if (headphone?.deviceId) {
            audioEngine.setAudioOutputSink?.(headphone.deviceId);
          }

          const detectedName = headphone?.label?.trim() || 'Audio Device Connected';
          setBluetoothDevice(prev => ({
            ...prev,
            connected: true,
            name: detectedName,
            isBluetooth: headphone?.label ? BLUETOOTH_DEVICE_REGEX.test(headphone.label) : true,
            justConnected: true,
            connectedAt: now,
            deviceId: headphone?.deviceId || null
          }));

          if (justConnectedResetTimer) clearTimeout(justConnectedResetTimer);
          justConnectedResetTimer = setTimeout(() => {
            if (!isMounted) return;
            setBluetoothDevice(prev => (prev.justConnected ? { ...prev, justConnected: false } : prev));
          }, 5200);

          // Auto-check previously paired Web Bluetooth devices for battery
          if (navigator.bluetooth?.getDevices) {
            navigator.bluetooth.getDevices().then((paired) => {
              if (isMounted && paired?.length > 0) {
                readGattBattery(paired[0]);
              }
            }).catch(() => {});
          }

          h.onFeedback?.({
            type: 'HEADPHONES_CONNECTED',
            label: 'HEADPHONES CONNECTED',
            sublabel: headphone?.label || 'Remote controls ready'
          });
        }

        knownDeviceIdsRef.current = currentIds;
        prevInputCountRef.current = inputDevices.length;
        prevOutputCountRef.current = outputDevices.length;
      } catch (err) {
        console.warn('[Musicly HeadphoneControls] enumerateDevices error:', err);
      }
    };

    // Initial check
    checkHeadphoneDevices(false);

    // Listen for device change events (Bluetooth connect/disconnect, USB/3.5mm headset plug/unplug)
    const onDeviceChange = () => {
      checkHeadphoneDevices(true);
      // Windows/Chrome/mobile often fires devicechange slightly before the Bluetooth A2DP sink appears in enumerateDevices()
      if (deviceChangeFollowupTimer) clearTimeout(deviceChangeFollowupTimer);
      deviceChangeFollowupTimer = setTimeout(() => {
        if (isMounted) checkHeadphoneDevices(true);
      }, 450);
    };

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkHeadphoneDevices(false);
      }
    };

    navigator.mediaDevices.addEventListener('devicechange', onDeviceChange);
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    if (navigator.audioSession?.addEventListener) {
      navigator.audioSession.addEventListener('statechange', onDeviceChange);
    }

    // Periodic fallback poll for mobile/desktop browsers that update enumerateDevices() without firing devicechange
    const pollInterval = setInterval(() => {
      if (isMounted && document.visibilityState === 'visible') {
        checkHeadphoneDevices(false);
      }
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(pollInterval);
      if (deviceChangeFollowupTimer) clearTimeout(deviceChangeFollowupTimer);
      if (justConnectedResetTimer) clearTimeout(justConnectedResetTimer);
      navigator.mediaDevices.removeEventListener('devicechange', onDeviceChange);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      if (navigator.audioSession?.removeEventListener) {
        navigator.audioSession.removeEventListener('statechange', onDeviceChange);
      }
    };
  }, [readGattBattery]);

  // 7. AudioContext sinkchange & latency fallback (works on mobile & non-HTTPS LAN where mediaDevices is unavailable)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let isMounted = true;
    let resetTimer = null;
    let baselineLatency = null;
    let baselineSampleRate = null;

    const triggerAudioOutputPopup = (label = 'Audio Device Connected') => {
      const now = Date.now();
      if (now - lastConnectPopupAtRef.current < 2500) return;
      lastConnectPopupAtRef.current = now;

      setBluetoothDevice(prev => ({
        ...prev,
        connected: true,
        name: prev.name || label,
        isBluetooth: true,
        justConnected: true,
        connectedAt: now
      }));

      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        if (!isMounted) return;
        setBluetoothDevice(prev => (prev.justConnected ? { ...prev, justConnected: false } : prev));
      }, 5200);
    };

    const onSinkChange = () => {
      if (isMounted) triggerAudioOutputPopup('Audio Output Connected');
    };

    const ctx = audioEngine?.ctx;
    if (ctx?.addEventListener) {
      ctx.addEventListener('sinkchange', onSinkChange);
    }

    const latencyPoll = setInterval(() => {
      const activeCtx = audioEngine?.ctx;
      if (!isMounted || !activeCtx || activeCtx.state !== 'running') return;
      const curLatency = Number(activeCtx.outputLatency || activeCtx.baseLatency || 0);
      const curRate = Number(activeCtx.sampleRate || 0);

      if (baselineLatency === null) {
        baselineLatency = curLatency;
        baselineSampleRate = curRate;
        return;
      }

      const latencyJump = Math.abs(curLatency - baselineLatency) > 0.025;
      const rateChanged = curRate > 0 && baselineSampleRate > 0 && curRate !== baselineSampleRate;
      if (latencyJump || rateChanged) {
        baselineLatency = curLatency;
        baselineSampleRate = curRate;
        triggerAudioOutputPopup('Audio Device Connected');
      }
    }, 2000);

    return () => {
      isMounted = false;
      clearInterval(latencyPoll);
      if (resetTimer) clearTimeout(resetTimer);
      if (ctx?.removeEventListener) {
        ctx.removeEventListener('sinkchange', onSinkChange);
      }
    };
  }, []);

  return {
    bluetoothDevice,
    requestBluetoothBattery
  };
}
