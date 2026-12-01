import React, { useEffect, useState } from 'react';
import { Bluetooth, Minimize2, X, BatteryCharging } from 'lucide-react';
import './BluetoothAirpodsOverlay.css';

/**
 * AirPods-inspired Frosted Glass Bluetooth Overlay (Right Corner)
 * Appears automatically when Bluetooth/wireless headphones are detected.
 */
export default function BluetoothAirpodsOverlay({
  bluetoothDevice,
  isPlaying,
  onRequestBattery
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isDismissed, setIsDismissed] = useState(false);

  // Auto-expand when a device newly connects, then tuck into compact pill after 7.5s
  useEffect(() => {
    if (!bluetoothDevice?.connected) {
      setIsDismissed(false);
      return;
    }

    if (bluetoothDevice.justConnected) {
      setIsDismissed(false);
      setIsExpanded(true);
    }

    const timer = setTimeout(() => {
      setIsExpanded(false);
    }, 7500);

    return () => clearTimeout(timer);
  }, [bluetoothDevice?.connected, bluetoothDevice?.justConnected, bluetoothDevice?.name]);

  if (!bluetoothDevice?.connected || isDismissed) return null;

  const hasBattery = typeof bluetoothDevice.batteryLevel === 'number';
  const batteryPct = hasBattery ? bluetoothDevice.batteryLevel : null;
  const batteryColor =
    batteryPct === null
      ? '#38bdf8'
      : batteryPct > 40
        ? '#34d399'
        : batteryPct > 20
          ? '#fbbf24'
          : '#f87171';

  const ringRadius = 11;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    batteryPct !== null
      ? ringCircumference * (1 - batteryPct / 100)
      : ringCircumference * 0.25;

  if (!isExpanded) {
    return (
      <div className="bt-airpods-anchor">
        <button
          type="button"
          className="bt-airpods-pill"
          onClick={() => setIsExpanded(true)}
          title="Show Bluetooth device details"
        >
          <span className="bt-status-dot" />
          <Bluetooth size={13} className="text-sky-300" />
          <span className="bt-pill-name">{bluetoothDevice.name || 'Bluetooth Audio'}</span>
          {hasBattery && <span className="bt-pill-battery">{batteryPct}%</span>}
        </button>
      </div>
    );
  }

  return (
    <div className="bt-airpods-anchor" role="status" aria-live="polite">
      <div className="bt-airpods-glass-card">
        {/* Header */}
        <div className="bt-card-header">
          <span className="bt-status-pill">
            <span className="bt-status-dot" />
            Connected
          </span>
          <div className="bt-header-actions">
            <button
              type="button"
              className="bt-icon-btn"
              onClick={() => setIsExpanded(false)}
              title="Minimize to pill"
              aria-label="Minimize Bluetooth card"
            >
              <Minimize2 size={12} />
            </button>
            <button
              type="button"
              className="bt-icon-btn"
              onClick={() => setIsDismissed(true)}
              title="Dismiss"
              aria-label="Dismiss Bluetooth card"
            >
              <X size={12} />
            </button>
          </div>
        </div>

        {/* Floating AirPods Animation Stage */}
        <div className={`bt-airpods-stage ${isPlaying ? 'is-playing' : ''}`}>
          <div className="bt-aura-ring bt-aura-ring-1" />
          <div className="bt-aura-ring bt-aura-ring-2" />

          <svg
            className="bt-airpods-svg"
            viewBox="0 0 112 96"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="podBody" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
              <linearGradient id="caseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f8fafc" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.88" />
              </linearGradient>
            </defs>

            {/* Subtle Case Base */}
            <rect x="27" y="61" width="58" height="27" rx="11" fill="url(#caseGrad)" />
            <rect x="27" y="61" width="58" height="9" rx="4" fill="#ffffff" fillOpacity="0.55" />
            {/* Case Status LED */}
            <circle cx="56" cy="74" r="2.4" fill="#34d399" />

            {/* Left AirPod */}
            <g className="bt-pod-left">
              <rect x="33" y="31" width="7" height="33" rx="3.5" fill="url(#podBody)" />
              <ellipse cx="38" cy="24" rx="10.5" ry="9" fill="url(#podBody)" />
              <ellipse cx="45" cy="24" rx="3.2" ry="4.6" fill="#334155" />
              <rect x="35" y="61" width="3" height="3" rx="1" fill="#94a3b8" />
            </g>

            {/* Right AirPod */}
            <g className="bt-pod-right">
              <rect x="72" y="31" width="7" height="33" rx="3.5" fill="url(#podBody)" />
              <ellipse cx="74" cy="24" rx="10.5" ry="9" fill="url(#podBody)" />
              <ellipse cx="67" cy="24" rx="3.2" ry="4.6" fill="#334155" />
              <rect x="74" y="61" width="3" height="3" rx="1" fill="#94a3b8" />
            </g>
          </svg>
        </div>

        {/* Device Name */}
        <div className="bt-device-info">
          <div className="bt-device-name" title={bluetoothDevice.name}>
            {bluetoothDevice.name || 'Bluetooth Audio'}
          </div>
          <div className="bt-device-sub">Next / Prev &amp; Play Ready</div>
        </div>

        {/* Battery Percentage Panel */}
        <div className="bt-battery-panel">
          <div className="bt-battery-left">
            <div className="bt-battery-ring-wrap">
              <svg className="bt-battery-ring-svg" width="30" height="30" viewBox="0 0 30 30">
                <circle
                  cx="15"
                  cy="15"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="3"
                />
                <circle
                  cx="15"
                  cy="15"
                  r={ringRadius}
                  fill="none"
                  stroke={batteryColor}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <BatteryCharging
                size={11}
                style={{ position: 'absolute', color: batteryColor }}
              />
            </div>

            <div>
              <div className="bt-battery-pct">
                {hasBattery ? `${batteryPct}%` : 'BT Active'}
              </div>
              <div className="bt-battery-label">
                {hasBattery
                  ? 'Live Battery'
                  : bluetoothDevice.batteryStatus === 'unavailable'
                    ? 'OS Managed'
                    : bluetoothDevice.batteryStatus === 'unsupported'
                      ? 'Browser N/A'
                      : 'Headphone Battery'}
              </div>
            </div>
          </div>

          {!hasBattery && bluetoothDevice.batteryStatus !== 'unsupported' && (
            <button
              type="button"
              className="bt-battery-btn"
              onClick={onRequestBattery}
              disabled={bluetoothDevice.batteryStatus === 'reading'}
              title="Pair via Web Bluetooth to read live BLE battery %"
            >
              {bluetoothDevice.batteryStatus === 'reading' ? 'Reading...' : 'Check %'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
