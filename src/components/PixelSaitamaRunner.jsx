import React from 'react';

/**
 * Pixel-art Saitama running sprite (facing right, crisp pixel edges).
 * Alternates stride frame via `stridePhase` (0 or 1) as horizontal scroll progresses.
 */
export default function PixelSaitamaRunner({ className = '', style = {} }) {
  return (
    <div className={`pixel-saitama-runner ${className}`} style={style} aria-hidden="true">
      <svg
        width="64"
        height="64"
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className="pixel-saitama-svg"
      >
        {/* Flowing White Cape (behind left) */}
        <g className="saitama-cape">
          <rect x="2" y="7" width="6" height="2" fill="#f8fafc" />
          <rect x="1" y="9" width="7" height="2" fill="#e2e8f0" />
          <rect x="0" y="11" width="6" height="2" fill="#cbd5e1" />
          <rect x="2" y="13" width="4" height="1" fill="#94a3b8" />
        </g>

        {/* Bald Head (leaning forward right) */}
        <rect x="12" y="2" width="5" height="1" fill="#fcd39d" />
        <rect x="11" y="3" width="7" height="4" fill="#fbbe78" />
        <rect x="12" y="7" width="5" height="1" fill="#e5a05d" />
        {/* Shine on head */}
        <rect x="12" y="3" width="2" height="1" fill="#fff5e6" />
        {/* Determined Eye & Brow */}
        <rect x="15" y="4" width="2" height="1" fill="#1e293b" />
        <rect x="16" y="5" width="1" height="1" fill="#0f172a" />

        {/* Collar / Cape Clasp */}
        <rect x="11" y="7" width="2" height="2" fill="#1e293b" />
        <rect x="12" y="8" width="1" height="1" fill="#f8fafc" />

        {/* Yellow Jumpsuit Torso */}
        <rect x="9" y="8" width="6" height="5" fill="#facc15" />
        <rect x="10" y="9" width="5" height="3" fill="#eab308" />
        {/* White Zipper / Chest highlight */}
        <rect x="14" y="9" width="1" height="3" fill="#fef08a" />

        {/* Black Belt */}
        <rect x="9" y="13" width="6" height="1" fill="#1e293b" />
        <rect x="12" y="13" width="2" height="1" fill="#cbd5e1" />

        {/* Back Arm + Red Glove */}
        <rect x="6" y="9" width="3" height="2" fill="#eab308" />
        <rect x="4" y="10" width="2" height="2" fill="#ef4444" />

        {/* Front Arm + Red Glove */}
        <rect x="14" y="9" width="3" height="2" fill="#facc15" />
        <rect x="17" y="10" width="2" height="2" fill="#dc2626" />

        {/* Frame A Legs (wide running stride) */}
        <g className="saitama-legs-a">
          {/* Front leg forward */}
          <rect x="12" y="14" width="3" height="2" fill="#eab308" />
          <rect x="14" y="16" width="3" height="2" fill="#ef4444" />
          <rect x="16" y="17" width="3" height="2" fill="#dc2626" />
          {/* Back leg kicked back */}
          <rect x="8" y="14" width="3" height="2" fill="#ca8a04" />
          <rect x="6" y="16" width="3" height="2" fill="#dc2626" />
          <rect x="5" y="17" width="2" height="2" fill="#991b1b" />
        </g>

        {/* Frame B Legs (tucked passing stride) */}
        <g className="saitama-legs-b">
          <rect x="10" y="14" width="3" height="3" fill="#eab308" />
          <rect x="10" y="17" width="3" height="3" fill="#ef4444" />
          <rect x="12" y="19" width="3" height="1" fill="#dc2626" />
        </g>
      </svg>
    </div>
  );
}
