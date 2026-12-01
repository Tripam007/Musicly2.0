import React, { useEffect, useState } from 'react';
import { Bluetooth, Minimize2, X } from 'lucide-react';
import './BluetoothAirpodsOverlay.css';

function getBatteryColor(pct) {
  if (pct === null || pct === undefined) return 'rgba(226, 232, 240, 0.45)';
  if (pct > 40) return '#34d399';
  if (pct > 20) return '#fbbf24';
  return '#f87171';
}

function BudBatteryRing({ side, pct }) {
  const hasVal = typeof pct === 'number';
  const radius = 10.5;
  const circumference = 2 * Math.PI * radius;
  const offset = hasVal ? circumference * (1 - pct / 100) : circumference * 0.72;
  const color = getBatteryColor(hasVal ? pct : null);

  return (
    <div className="bt-bud-battery-cell">
      <div className="bt-battery-ring-wrap">
        <svg className="bt-battery-ring-svg" width="28" height="28" viewBox="0 0 28 28">
          <circle
            cx="14"
            cy="14"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="2.8"
          />
          <circle
            cx="14"
            cy="14"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="bt-bud-letter">{side}</span>
      </div>
      <div>
        <div className="bt-battery-pct">
          {hasVal ? `${pct}%` : 'OS'}
        </div>
        <div className="bt-battery-label">{side === 'L' ? 'Left Bud' : 'Right Bud'}</div>
      </div>
    </div>
  );
}

/**
 * Premium White AirPods Pro Frosted Glass Bluetooth Overlay (Right Corner)
 * Features a realistic 3D-shaded white ceramic charging case; clicking it opens
 * the lid and pops both sculpted earbuds upward out of the case wells, with
 * separate Left & Right battery percentage gauges.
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

  const leftPct =
    typeof bluetoothDevice.leftBattery === 'number'
      ? bluetoothDevice.leftBattery
      : typeof bluetoothDevice.batteryLevel === 'number'
        ? bluetoothDevice.batteryLevel
        : null;
  const rightPct =
    typeof bluetoothDevice.rightBattery === 'number'
      ? bluetoothDevice.rightBattery
      : typeof bluetoothDevice.batteryLevel === 'number'
        ? bluetoothDevice.batteryLevel
        : null;
  const hasBattery = leftPct !== null || rightPct !== null;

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
          {hasBattery && (
            <span className="bt-pill-battery">
              L {leftPct ?? '--'}% · R {rightPct ?? '--'}%
            </span>
          )}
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

        {/* Unified 3D White Case + Popping Earbuds Stage */}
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
          title={isPodsOpen ? 'Click to close case' : 'Click to open case & pop out earbuds'}
        >
          <div className="bt-aura-ring bt-aura-ring-1" />
          <div className="bt-aura-ring bt-aura-ring-2" />
          <div className="bt-stage-floor-shadow" />

          <svg
            className="bt-scene-svg"
            viewBox="0 0 180 142"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              {/* Photorealistic Ceramic White Case Gradients */}
              <linearGradient id="whiteCaseBody" x1="36" y1="74" x2="144" y2="128" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#d9e0ea" />
                <stop offset="16%" stopColor="#f8fafc" />
                <stop offset="48%" stopColor="#ffffff" />
                <stop offset="82%" stopColor="#e5ebf3" />
                <stop offset="100%" stopColor="#b8c3d4" />
              </linearGradient>
              <linearGradient id="whiteCaseVertical" x1="90" y1="74" x2="90" y2="128" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
                <stop offset="65%" stopColor="#eef2f7" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.45" />
              </linearGradient>
              <linearGradient id="whiteLidGrad" x1="40" y1="48" x2="140" y2="76" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#dfe5ef" />
                <stop offset="22%" stopColor="#ffffff" />
                <stop offset="68%" stopColor="#f3f6fa" />
                <stop offset="100%" stopColor="#c4cedd" />
              </linearGradient>
              <linearGradient id="cavityWell" x1="90" y1="62" x2="90" y2="82" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="55%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
              <linearGradient id="silverHinge" x1="64" y1="74" x2="116" y2="74" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#94a3b8" />
                <stop offset="35%" stopColor="#f8fafc" />
                <stop offset="65%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#64748b" />
              </linearGradient>

              {/* Photorealistic Earbud 3D Ceramic Shading */}
              <radialGradient id="budCeramicL" cx="38%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="58%" stopColor="#f1f5f9" />
                <stop offset="88%" stopColor="#dbe3ee" />
                <stop offset="100%" stopColor="#b8c4d4" />
              </radialGradient>
              <radialGradient id="budCeramicR" cx="62%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="58%" stopColor="#f1f5f9" />
                <stop offset="88%" stopColor="#dbe3ee" />
                <stop offset="100%" stopColor="#b8c4d4" />
              </radialGradient>
              <linearGradient id="stemShading" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#cfd8e5" />
                <stop offset="35%" stopColor="#ffffff" />
                <stop offset="75%" stopColor="#eef2f7" />
                <stop offset="100%" stopColor="#b4c0d1" />
              </linearGradient>
              <linearGradient id="siliconeTip" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#e8edf5" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
              <filter id="softSpecBlur" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="1.4" />
              </filter>
              <filter id="ledGlow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="2.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Charging Case Assembly (shifts subtly down when earbuds pop out) */}
            <g className="bt-case-assembly">
              {/* Open Interior Cavity & Wells (visible when lid opens) */}
              <g className="bt-cavity-group">
                <ellipse cx="90" cy="75" rx="46" ry="11" fill="url(#cavityWell)" />
                <ellipse cx="70" cy="76" rx="13" ry="6.5" fill="#475569" fillOpacity="0.65" />
                <ellipse cx="110" cy="76" rx="13" ry="6.5" fill="#475569" fillOpacity="0.65" />
              </g>

              {/* White Case Lid */}
              <g className="bt-white-lid">
                <path
                  d="M40 75 C40 53, 56 47, 90 47 C124 47, 140 53, 140 75 Z"
                  fill="url(#whiteLidGrad)"
                />
                {/* Soft Studio Specular Arc on Lid */}
                <path
                  d="M48 58 C62 50, 118 50, 132 58"
                  stroke="#ffffff"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  opacity="0.88"
                  filter="url(#softSpecBlur)"
                />
              </g>

              {/* Popping Earbuds Layer (positioned inside case wells -> pops UP above case!) */}
              <g className="bt-pop-bud-left">
                {/* Silicone Ear Tip */}
                <ellipse cx="76" cy="37" rx="10.5" ry="13.5" transform="rotate(-12 76 37)" fill="url(#siliconeTip)" />
                <ellipse cx="81" cy="39" rx="3.8" ry="6" transform="rotate(-12 81 39)" fill="#334155" fillOpacity="0.85" />
                {/* Sculpted White Ceramic Shell */}
                <path
                  d="M41 28 C41 14, 58 9, 70 18 C78 24, 78 44, 66 49 L66 78 C66 82, 55 82, 55 78 L55 47 C45 43, 41 36, 41 28 Z"
                  fill="url(#budCeramicL)"
                />
                {/* Stem cylindrical highlight */}
                <rect x="55" y="45" width="11" height="34" rx="5.5" fill="url(#stemShading)" />
                {/* Specular highlight */}
                <path d="M46 25 C48 16, 57 13, 64 16" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" filter="url(#softSpecBlur)" />
                {/* Acoustic Vent */}
                <rect x="56" y="21" width="5.5" height="13.5" rx="2.75" fill="#1e293b" />
                {/* Chrome Ring */}
                <rect x="56.5" y="77.5" width="8" height="2" rx="1" fill="url(#silverHinge)" />
              </g>

              <g className="bt-pop-bud-right">
                {/* Silicone Ear Tip */}
                <ellipse cx="104" cy="37" rx="10.5" ry="13.5" transform="rotate(12 104 37)" fill="url(#siliconeTip)" />
                <ellipse cx="99" cy="39" rx="3.8" ry="6" transform="rotate(12 99 39)" fill="#334155" fillOpacity="0.85" />
                {/* Sculpted White Ceramic Shell */}
                <path
                  d="M139 28 C139 14, 122 9, 110 18 C102 24, 102 44, 114 49 L114 78 C114 82, 125 82, 125 78 L125 47 C135 43, 139 36, 139 28 Z"
                  fill="url(#budCeramicR)"
                />
                {/* Stem cylindrical highlight */}
                <rect x="114" y="45" width="11" height="34" rx="5.5" fill="url(#stemShading)" />
                {/* Specular highlight */}
                <path d="M134 25 C132 16, 123 13, 116 16" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" filter="url(#softSpecBlur)" />
                {/* Acoustic Vent */}
                <rect x="118.5" y="21" width="5.5" height="13.5" rx="2.75" fill="#1e293b" />
                {/* Chrome Ring */}
                <rect x="115.5" y="77.5" width="8" height="2" rx="1" fill="url(#silverHinge)" />
              </g>

              {/* Lower White Case Body (in front of stems when tucked inside) */}
              <path
                d="M40 75 H140 V97 C140 118, 124 127, 90 127 C56 127, 40 118, 40 97 Z"
                fill="url(#whiteCaseBody)"
              />
              <path
                d="M40 75 H140 V97 C140 118, 124 127, 90 127 C56 127, 40 118, 40 97 Z"
                fill="url(#whiteCaseVertical)"
              />
              {/* Precision Lid Seam & Thumb Lip */}
              <line x1="40.5" y1="75" x2="139.5" y2="75" stroke="#94a3b8" strokeOpacity="0.5" strokeWidth="1" />
              <rect x="78" y="74.2" width="24" height="2.4" rx="1.2" fill="url(#silverHinge)" />
              {/* Vertical Studio Gloss Highlight */}
              <rect x="49" y="80" width="9" height="36" rx="4.5" fill="#ffffff" fillOpacity="0.45" filter="url(#softSpecBlur)" />
              {/* Glowing Status LED */}
              <circle cx="90" cy="96" r="2.3" fill="#34d399" filter="url(#ledGlow)" />
            </g>
          </svg>

          <span className="bt-stage-hint">
            {isPodsOpen ? 'Tap to close' : 'Tap to open'}
          </span>
        </div>

        {/* Device Name */}
        <div className="bt-device-info">
          <div className="bt-device-name" title={bluetoothDevice.name}>
            {bluetoothDevice.name || 'Bluetooth Audio'}
          </div>
          <div className="bt-device-sub">Next / Prev &amp; Play Ready</div>
        </div>

        {/* Separate Left & Right Bud Battery Percentages */}
        <div className="bt-battery-panel">
          <div className="bt-buds-battery-row">
            <BudBatteryRing side="L" pct={leftPct} />
            <BudBatteryRing side="R" pct={rightPct} />
          </div>

          <div className="bt-battery-footer">
            <span
              className="bt-battery-status-text"
              title="Browsers only read battery from BLE GATT devices; Classic Bluetooth headphones show battery in your OS tray."
            >
              {hasBattery
                ? 'Live BLE Battery'
                : bluetoothDevice.batteryStatus === 'unavailable'
                  ? 'Classic BT (check OS tray)'
                  : bluetoothDevice.batteryStatus === 'unsupported'
                    ? 'Web Bluetooth N/A'
                    : 'Pair BLE for live %'}
            </span>

            {!hasBattery && bluetoothDevice.batteryStatus !== 'unsupported' && (
              <button
                type="button"
                className="bt-battery-btn"
                onClick={onRequestBattery}
                disabled={bluetoothDevice.batteryStatus === 'reading'}
                title="Pair via Web Bluetooth to read live L/R battery %"
              >
                {bluetoothDevice.batteryStatus === 'reading'
                  ? 'Reading...'
                  : bluetoothDevice.batteryStatus === 'unavailable'
                    ? 'Retry BLE'
                    : 'Check %'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
