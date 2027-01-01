import React from 'react';
import Skeleton from 'react-loading-skeleton';

export function SceneSkeletonFallback({ bg = '#090b10' }) {
  return (
    <div
      className="scene-skeleton-fallback"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: bg,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '24px 28px',
        pointerEvents: 'none',
      }}
      aria-busy="true"
      aria-label="Loading scene"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <Skeleton width={132} height={36} borderRadius={999} />
        <Skeleton width={320} height={40} borderRadius={999} />
        <Skeleton width={160} height={36} borderRadius={999} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, margin: 'auto 0' }}>
        <Skeleton width={220} height={220} borderRadius={24} />
        <Skeleton width={260} height={24} borderRadius={8} />
        <Skeleton width={170} height={14} borderRadius={8} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <Skeleton width="min(780px, 92vw)" height={68} borderRadius={999} />
      </div>
    </div>
  );
}

export function LyricsSkeleton({ lines = 6, compact = false }) {
  const widths = ['78%', '92%', '64%', '86%', '72%', '88%', '60%'];
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 8 : 12,
        padding: compact ? '6px 4px' : '10px 4px',
        width: '100%',
      }}
      aria-busy="true"
      aria-label="Loading lyrics"
    >
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          width={widths[idx % widths.length]}
          height={compact ? 11 : 14}
          borderRadius={6}
        />
      ))}
    </div>
  );
}

export function TrackListSkeleton({ count = 5 }) {
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '6px 2px', width: '100%' }}
      aria-busy="true"
      aria-label="Loading tracks"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 12px',
            borderRadius: 14,
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          <Skeleton width={46} height={46} borderRadius={10} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skeleton width={idx % 2 === 0 ? '58%' : '46%'} height={14} borderRadius={6} />
            <Skeleton width={idx % 2 === 0 ? '34%' : '28%'} height={11} borderRadius={6} />
          </div>
          <Skeleton width={92} height={32} borderRadius={999} />
        </div>
      ))}
    </div>
  );
}

export function LedgerListSkeleton({ count = 4 }) {
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', padding: '4px 0' }}
      aria-busy="true"
      aria-label="Loading contributions"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 14px',
            borderRadius: 14,
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.06)',
          }}
        >
          <Skeleton circle width={36} height={36} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skeleton width="42%" height={13} borderRadius={6} />
            <Skeleton width="70%" height={11} borderRadius={6} />
          </div>
          <Skeleton width={58} height={22} borderRadius={8} />
        </div>
      ))}
    </div>
  );
}
