import React, { useEffect, useState } from 'react';
import { Bluetooth, Minimize2, X, BatteryCharging } from 'lucide-react';
import './BluetoothAirpodsOverlay.css';

/**
 * Premium AirPods-inspired Frosted Glass Bluetooth Overlay (Right Corner)
 * Shows an obsidian open charging case by default; clicking the case reveals
 * sculpted AirPods Pro earbuds with a smooth spring pop-out animation.
 */
export default function BluetoothAirpodsOverlay({
  bluetoothDevice,
  isPlaying,
  onRequestBattery
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isPodsOpen, setIsPodsOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Auto-expand when a device newly connects, then tuck into compact pill after 8s
  useEffect(() => {
    if (!bluetoothDevice?.connected) {
      setIsDismissed(false);
      setIsPodsOpen(false);
      return;
    }

    if (bluetoothDevice.justConnected) {
      setIsDismissed(false);
      setIsExpanded(true);
      setIsPodsOpen(false);
    }

    const timer = setTimeout(() => {
      setIsExpanded(false);
    }, 8000);

    return () => clearTimeout(timer);
  }, [bluetoothDevice?.connected, bluetoothDevice?.justConnected, bluetoothDevice?.name]);

  if (!bluetoothDevice?.connected || isDismissed) return null;

  const hasBattery = typeof bluetoothDevice.batteryLevel === 'number';
  const batteryPct = hasBattery ? bluetoothDevice.batteryLevel : null;
  const batteryColor =
    batteryPct === null
      ? '#e2e8f0'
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
          <Bluetooth size={13} className="text-slate-200" />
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

        {/* Interactive Stage: Obsidian Charging Case <-> Pop-Out AirPods Pro */}
        <div
          className={`bt-airpods-stage ${isPlaying ? 'is-playing' : ''} ${isPodsOpen ? 'is-pods-open' : ''}`}
          onClick={() => setIsPodsOpen((prev) => !prev)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsPodsOpen((prev) => !prev);
            }
          }}
          title={isPodsOpen ? 'Click to return to case' : 'Click to reveal earbuds'}
        >
          <div className="bt-aura-ring bt-aura-ring-1" />
          <div className="bt-aura-ring bt-aura-ring-2" />
          <div className="bt-stage-floor-shadow" />

          {/* 1. Glossy Obsidian Open Charging Case */}
          <div className={`bt-case-wrap ${isPodsOpen ? 'is-hidden' : 'is-visible'}`}>
            <svg
              className="bt-case-svg"
              viewBox="0 0 140 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="obsLidOuter" x1="20" y1="12" x2="120" y2="54" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="28%" stopColor="#1e293b" />
                  <stop offset="70%" stopColor="#0b0f17" />
                  <stop offset="100%" stopColor="#334155" />
                </linearGradient>
                <radialGradient id="obsLidInner" cx="50%" cy="62%" r="60%">
                  <stop offset="0%" stopColor="#020617" />
                  <stop offset="75%" stopColor="#0f172a" />
                  <stop offset="100%" stopColor="#1e293b" />
                </radialGradient>
                <linearGradient id="obsCaseBody" x1="18" y1="54" x2="122" y2="108" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#334155" />
                  <stop offset="18%" stopColor="#1e293b" />
                  <stop offset="55%" stopColor="#090d16" />
                  <stop offset="88%" stopColor="#1e293b" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
                <linearGradient id="obsRimHighlight" x1="22" y1="54" x2="118" y2="54" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.2" />
                  <stop offset="50%" stopColor="#f8fafc" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.2" />
                </linearGradient>
                <linearGradient id="obsBudShell" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#475569" />
                  <stop offset="40%" stopColor="#0f172a" />
                  <stop offset="100%" stopColor="#020617" />
                </linearGradient>
              </defs>

              {/* Open Hinged Lid */}
              <path
                d="M24 52 C24 23, 42 15, 70 15 C98 15, 116 23, 116 52 Z"
                fill="url(#obsLidOuter)"
              />
              <path
                d="M27 52 C27 27, 44 20, 70 20 C96 20, 113 27, 113 52 Z"
                fill="url(#obsLidInner)"
              />
              {/* Specular Arc on Lid Top */}
              <path
                d="M36 24 C48 18, 92 18, 104 24"
                stroke="#e2e8f0"
                strokeOpacity="0.45"
                strokeWidth="1.4"
                strokeLinecap="round"
              />

              {/* Nestled Dark Earbuds Inside Case */}
              <g>
                <ellipse cx="48" cy="48" rx="14" ry="11" transform="rotate(-14 48 48)" fill="url(#obsBudShell)" />
                <ellipse cx="45" cy="44" rx="5.5" ry="2.2" transform="rotate(-18 45 44)" fill="#cbd5e1" fillOpacity="0.32" />
                <ellipse cx="50" cy="44" rx="3.2" ry="1.4" transform="rotate(-15 50 44)" fill="#020617" />

                <ellipse cx="92" cy="48" rx="14" ry="11" transform="rotate(14 92 48)" fill="url(#obsBudShell)" />
                <ellipse cx="95" cy="44" rx="5.5" ry="2.2" transform="rotate(18 95 44)" fill="#cbd5e1" fillOpacity="0.32" />
                <ellipse cx="90" cy="44" rx="3.2" ry="1.4" transform="rotate(15 90 44)" fill="#020617" />
              </g>

              {/* Case Deck & Rim */}
              <rect x="20" y="51" width="100" height="7" rx="3.5" fill="#1e293b" />
              <line x1="23" y1="52.5" x2="117" y2="52.5" stroke="url(#obsRimHighlight)" strokeWidth="1.2" />

              {/* Lower Case Body */}
              <path
                d="M20 55 H120 V74 C120 96, 104 106, 70 106 C36 106, 20 96, 20 74 Z"
                fill="url(#obsCaseBody)"
              />
              {/* Bottom Rim Specular */}
              <path
                d="M36 101 C48 104.5, 92 104.5, 104 101"
                stroke="#cbd5e1"
                strokeOpacity="0.32"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              {/* Status LED */}
              <circle cx="70" cy="76" r="2.2" fill="#f8fafc" />
              <circle cx="70" cy="76" r="5" fill="#34d399" fillOpacity="0.22" />
            </svg>
          </div>

          {/* 2. Detailed Sculpted AirPods Pro Earbuds (Pop-Out View) */}
          <div className={`bt-pods-wrap ${isPodsOpen ? 'is-visible' : 'is-hidden'}`}>
            <svg
              className="bt-pods-svg"
              viewBox="0 0 180 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="proShellL" x1="18" y1="12" x2="78" y2="104" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="55%" stopColor="#eef2f6" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
                <linearGradient id="proShellR" x1="162" y1="12" x2="102" y2="104" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="55%" stopColor="#eef2f6" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
                <linearGradient id="proTipGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#f8fafc" />
                  <stop offset="100%" stopColor="#d8dee9" />
                </linearGradient>
                <linearGradient id="chromeRing" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#64748b" />
                  <stop offset="50%" stopColor="#f8fafc" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
              </defs>

              {/* Left AirPod Pro */}
              <g className="bt-pro-left">
                {/* Silicone Ear Tip */}
                <ellipse cx="66" cy="46" rx="13" ry="16" transform="rotate(-10 66 46)" fill="url(#proTipGrad)" stroke="#cbd5e1" strokeWidth="0.9" />
                {/* Main Sculpted Head */}
                <path
                  d="M22 36 C22 18, 42 12, 56 22 C66 30, 66 54, 52 60 L52 98 C52 103, 38 103, 38 98 L38 58 C26 54, 22 46, 22 36 Z"
                  fill="url(#proShellL)"
                  stroke="#94a3b8"
                  strokeOpacity="0.45"
                  strokeWidth="0.9"
                />
                {/* Glossy Highlight */}
                <path d="M27 34 C28 22, 39 17, 48 20" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.9" />
                {/* Acoustic Mesh Vent */}
                <rect x="40" y="27" width="7" height="17" rx="3.5" fill="#1e293b" />
                <rect x="41.2" y="28.5" width="4.6" height="14" rx="2.3" fill="#090d16" />
                {/* Stem Chrome Contact Tip */}
                <path d="M38.5 98 C41 102, 49 102, 51.5 98" stroke="url(#chromeRing)" strokeWidth="2.6" strokeLinecap="round" />
                <text x="43" y="84" fill="#94a3b8" fontSize="8" fontWeight="600" fontFamily="sans-serif">L</text>
              </g>

              {/* Right AirPod Pro */}
              <g className="bt-pro-right">
                {/* Silicone Ear Tip */}
                <ellipse cx="108" cy="48" rx="14" ry="15.5" transform="rotate(14 108 48)" fill="url(#proTipGrad)" stroke="#cbd5e1" strokeWidth="0.9" />
                <ellipse cx="101" cy="50" rx="5.5" ry="7.5" transform="rotate(14 101 50)" fill="#334155" />
                {/* Main Sculpted Head */}
                <path
                  d="M158 37 C158 20, 138 14, 124 24 C114 32, 114 54, 128 60 L128 98 C128 103, 142 103, 142 98 L142 58 C154 54, 158 47, 158 37 Z"
                  fill="url(#proShellR)"
                  stroke="#94a3b8"
                  strokeOpacity="0.45"
                  strokeWidth="0.9"
                />
                {/* Glossy Highlight */}
                <path d="M152 34 C150 23, 140 18, 132 21" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.9" />
                {/* Side Acoustic Vent */}
                <rect x="134" y="26" width="15" height="6.5" rx="3.25" transform="rotate(-24 134 26)" fill="#1e293b" />
                {/* Stem Chrome Contact Tip */}
                <path d="M128.5 98 C131 102, 139 102, 141.5 98" stroke="url(#chromeRing)" strokeWidth="2.6" strokeLinecap="round" />
                <text x="132.5" y="84" fill="#94a3b8" fontSize="8" fontWeight="600" fontFamily="sans-serif">R</text>
              </g>
            </svg>
          </div>

          <span className="bt-stage-hint">
            {isPodsOpen ? 'Tap for case' : 'Tap to open'}
          </span>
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
