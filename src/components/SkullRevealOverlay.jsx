import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function SkullRevealOverlay({ panelIndex, onClose }) {
  const scrollerRef = useRef(null);
  const videoRef = useRef(null);
  const targetTimeRef = useRef(0);
  const lastBackSeekRef = useRef(0);
  const rafRef = useRef(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller) {
      scroller.scrollTop = 0;
      scroller.focus();
    }
    targetTimeRef.current = 0;

    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
        video.currentTime = 0.01;
      } catch {}
    }

    const tick = () => {
      const vid = videoRef.current;
      if (vid && !vid.paused) {
        const cap = Math.min(vid.duration || 9, 2.8);
        if (vid.currentTime >= targetTimeRef.current && targetTimeRef.current < cap) {
          vid.pause();
        } else if (vid.currentTime >= cap) {
          vid.pause();
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (videoRef.current) {
        try {
          videoRef.current.pause();
        } catch {}
      }
    };
  }, [panelIndex]);

  const syncVideoToScroll = () => {
    const scroller = scrollerRef.current;
    const vid = videoRef.current;
    if (!scroller || !vid) return;

    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    if (maxScroll <= 0) return;

    const progress = Math.max(0, Math.min(1, scroller.scrollTop / maxScroll));
    const duration = vid.duration && !isNaN(vid.duration) ? vid.duration : 9;
    const revealEnd = Math.min(duration, 2.8);
    const target = progress * revealEnd;
    targetTimeRef.current = target;

    if (target > vid.currentTime + 0.03) {
      vid.muted = false;
      vid.volume = 0.9;
      if (vid.paused) {
        vid.play().catch(() => {
          vid.muted = true;
          vid.play().catch(() => {});
        });
      }
    } else if (target < vid.currentTime - 0.1) {
      if (!vid.paused) vid.pause();
      const now = performance.now();
      if (now - lastBackSeekRef.current > 80 || progress <= 0.01) {
        lastBackSeekRef.current = now;
        try {
          vid.currentTime = Math.max(0.01, target);
        } catch {}
      }
    }
  };

  return createPortal(
    <div
      ref={scrollerRef}
      className="about-skull-overlay"
      tabIndex={0}
      role="dialog"
      aria-label="Marble Bust Skull Reveal"
      onScroll={syncVideoToScroll}
      onWheel={(e) => {
        e.stopPropagation();
        const scroller = scrollerRef.current;
        if (scroller && Math.abs(e.deltaY) > 0) {
          scroller.scrollTop += e.deltaY;
          syncVideoToScroll();
        }
      }}
      onTouchMove={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClose?.();
      }}
    >
      <div className="about-skull-scroll-track">
        <div className="about-skull-sticky-stage">
          <video
            ref={videoRef}
            src="/assets/about/skull_reveal.mp4"
            className="about-skull-video"
            muted
            playsInline
            preload="auto"
            onLoadedData={() => {
              const vid = videoRef.current;
              if (vid && vid.currentTime < 0.01) {
                try {
                  vid.currentTime = 0.01;
                } catch {}
              }
            }}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
