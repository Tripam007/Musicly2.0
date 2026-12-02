import React, { useEffect, useState } from 'react';
import './BluetoothAirpodsOverlay.css';

/**
 * Minimal Frosted Earbuds + Green Dot Connection Indicator (Right Corner)
 * Shows for 5 seconds ONLY when headphones are newly connected while the app is open.
 */
export default function BluetoothAirpodsOverlay({
  bluetoothDevice,
  isPlaying
}) {
  const [visible, setVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (!bluetoothDevice?.connected || !bluetoothDevice?.justConnected || !bluetoothDevice?.connectedAt) {
      setVisible(false);
      setIsExiting(false);
      return;
    }

    setIsExiting(false);
    setVisible(true);

    const fadeTimer = setTimeout(() => {
      setIsExiting(true);
    }, 4650);

    const hideTimer = setTimeout(() => {
      setVisible(false);
      setIsExiting(false);
    }, 5000);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [bluetoothDevice?.connected, bluetoothDevice?.justConnected, bluetoothDevice?.connectedAt]);

  if (!visible) return null;

  return (
    <div
      className="bt-airpods-anchor"
      role="status"
      aria-live="polite"
      title={bluetoothDevice.name || 'Bluetooth Headphones Connected'}
    >
      <div className={`bt-airpods-minimal-badge ${isExiting ? 'is-exiting' : ''}`}>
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
