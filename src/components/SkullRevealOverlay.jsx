import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const FOREST_PANELS = [
  '/assets/about/forest_panel_1.jpg',
  '/assets/about/forest_panel_2.jpg',
  '/assets/about/forest_panel_3.jpg',
  '/assets/about/forest_panel_4.jpg'
];

export default function SkullRevealOverlay({ panelIndex, onClose }) {
  const scrollerRef = useRef(null);
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const soundPlayedRef = useRef(false);
  const rafRef = useRef(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  const bgSrc = FOREST_PANELS[panelIndex] || FOREST_PANELS[0];

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller) {
      scroller.scrollTop = 0;
      scroller.focus();
    }
    soundPlayedRef.current = false;
    setScrollProgress(0);

    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
        video.currentTime = 0;
      } catch {}
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioRef.current) {
        try {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        } catch {}
      }
    };
  }, [panelIndex]);

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    const video = videoRef.current;
    if (!scroller || !video) return;

    const maxScroll = scroller.scrollHeight - scroller.clientHeight;
    if (maxScroll <= 0) return;

    const progress = Math.max(0, Math.min(1, scroller.scrollTop / maxScroll));
    setScrollProgress(progress);

    // Trigger the given video sound when scrolling down into the slice/skull reveal
    if (progress > 0.03 && !soundPlayedRef.current) {
      soundPlayedRef.current = true;
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.currentTime = 0;
          audio.volume = 0.85;
          audio.play().catch(() => {});
        } catch {}
      }
    } else if (progress <= 0.01 && soundPlayedRef.current) {
      soundPlayedRef.current = false;
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {}
      }
    }

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const vid = videoRef.current;
      if (!vid || !vid.duration || isNaN(vid.duration)) return;
      const revealEnd = Math.min(vid.duration, 4.2);
      const targetTime = progress * revealEnd;
      if (Math.abs(vid.currentTime - targetTime) > 0.025) {
        vid.currentTime = targetTime;
      }
    });
  };

  return (
    <div
      ref={scrollerRef}
      className="about-skull-overlay"
      tabIndex={0}
      role="dialog"
      aria-label="Marble Bust Skull Reveal"
      onScroll={handleScroll}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="about-skull-scroll-track">
        <div className="about-skull-sticky-stage">
          {/* Selected forest theme subtly glowing behind the bust */}
          <div
            className="about-skull-theme-bg"
            style={{ backgroundImage: `url('${bgSrc}')` }}
            aria-hidden="true"
          />

          <button
            type="button"
            className="about-skull-close-btn"
            onClick={onClose}
            title="Back to 4 seasons"
            aria-label="Close"
          >
            <X size={20} />
          </button>

          <video
            ref={videoRef}
            src="/assets/about/skull_reveal.mp4"
            className="about-skull-video"
            muted
            playsInline
            preload="auto"
            onLoadedMetadata={() => {
              if (videoRef.current) {
                videoRef.current.pause();
                videoRef.current.currentTime = 0;
              }
            }}
          />

          <audio
            ref={audioRef}
            src="/assets/about/skull_reveal.mp4"
            preload="auto"
          />

          <div
            className="about-skull-scroll-hint"
            style={{ opacity: scrollProgress > 0.06 ? 0 : 0.78 }}
          >
            <span>Scroll down</span>
          </div>
        </div>
      </div>
    </div>
  );
}
