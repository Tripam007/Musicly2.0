import React from 'react';
import './BluetoothAirpodsOverlay.css';

/**
 * Minimal Frosted Earbuds + Green Dot Connection Indicator (Right Corner)
 * Displays the AirPods Pro earbuds image with a glowing green dot underneath
 * whenever Bluetooth / wireless headphones are connected on any device.
 */
export default function BluetoothAirpodsOverlay({
  bluetoothDevice,
  isPlaying
}) {
  if (!bluetoothDevice?.connected) return null;

  return (
    <div
      className="bt-airpods-anchor"
      role="status"
      aria-live="polite"
      title={bluetoothDevice.name || 'Bluetooth Headphones Connected'}
    >
      <div className="bt-airpods-minimal-badge">
        <img
          src="/assets/images/airpods_buds.png"
          alt="Connected Earbuds"
          className={`bt-buds-img ${isPlaying ? 'is-playing' : ''}`}
          decoding="async"
        />
        <span className="bt-green-dot" aria-label="Connected" />
      </div>
    </div>
  );
}
