import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipBack, SkipForward, Music, Image as ImageIcon, X, Menu, LogOut, Settings, Check, SlidersHorizontal, ChevronLeft, ChevronRight } from 'lucide-react';
import { getSafeTrackCover, handleTrackCoverError, handleTrackCoverLoad } from '../utils/coverFallback';
import MosswoodTicketWidgets from './MosswoodTicketWidgets';

const BARS = 22;
const BAR_CONFIG = Array.from({ length: BARS }, (_, i) => ({
  base: 0.28 + Math.abs(Math.sin(i * 0.65)) * 0.52,
  dur: (0.65 + (i % 5) * 0.14).toFixed(2),
  delay: (-(i * 0.13) % 1.2).toFixed(2),
}));
const WIDGET_POS_KEY = 'musicly_mosswood_widget_pos_v2';
const MENU_DOCK_KEY = 'musicly_mosswood_menu_dock_v1';
const FROG_PREFS_KEY = 'musicly_mosswood_frog_prefs_v1';
const CLOCK_STYLE_KEY = 'musicly_mosswood_clock_style_v1';
const TICKET_PREFS_KEY = 'musicly_mosswood_ticket_prefs_v1';
const DEFAULT_CLOCK_STYLE = { opacity: 1, scale: 1, rotate: 0, hue: null };
const DEFAULT_TICKET_PREFS = {
  visibleCards: { weather: true, calc: true, notes: true },
  visibilityMode: 'permanent', // 'permanent' | 'hover'
  playerDisplayMode: 'playlist_hover', // 'playlist_hover' | 'song_always'
};

function loadTicketPrefs() {
  try {
    const raw = localStorage.getItem(TICKET_PREFS_KEY);
    if (!raw) return DEFAULT_TICKET_PREFS;
    const p = JSON.parse(raw);
    return {
      visibleCards: {
        weather: p?.visibleCards?.weather !== false,
        calc: p?.visibleCards?.calc !== false,
        notes: p?.visibleCards?.notes !== false,
      },
      visibilityMode: p?.visibilityMode === 'hover' ? 'hover' : 'permanent',
      playerDisplayMode: p?.playerDisplayMode === 'song_always' ? 'song_always' : 'playlist_hover',
    };
  } catch {
    return DEFAULT_TICKET_PREFS;
  }
}

function loadClockStyle() {
  try {
    const raw = localStorage.getItem(CLOCK_STYLE_KEY);
    if (!raw) return DEFAULT_CLOCK_STYLE;
    const p = JSON.parse(raw);
    return {
      opacity: Number.isFinite(p?.opacity) ? Math.min(1, Math.max(0.15, p.opacity)) : 1,
      scale: Number.isFinite(p?.scale) ? Math.min(1.8, Math.max(0.5, p.scale)) : 1,
      rotate: Number.isFinite(p?.rotate) ? Math.min(180, Math.max(-180, p.rotate)) : 0,
      hue: p?.hue === null || p?.hue === undefined
        ? null
        : Number.isFinite(p.hue)
        ? Math.min(360, Math.max(0, p.hue))
        : null,
    };
  } catch {
    return DEFAULT_CLOCK_STYLE;
  }
}

function loadFrogPrefs() {
  try {
    const raw = localStorage.getItem(FROG_PREFS_KEY);
    if (!raw) return { frogPinned: true, eyesStill: false, autoBlink: false };
    const p = JSON.parse(raw);
    return {
      frogPinned: typeof p?.frogPinned === 'boolean' ? p.frogPinned : true,
      eyesStill: Boolean(p?.eyesStill),
      autoBlink: Boolean(p?.autoBlink),
    };
  } catch {
    return { frogPinned: true, eyesStill: false, autoBlink: false };
  }
}

function loadMenuDock() {
  try {
    const raw = localStorage.getItem(MENU_DOCK_KEY);
    if (!raw) return { side: 'right', top: 12, offset: 20 };
    const parsed = JSON.parse(raw);
    const side = parsed?.side === 'left' ? 'left' : 'right';
    const rawTop = Number.isFinite(parsed?.top) ? parsed.top : 12;
    const rawOffset = Number.isFinite(parsed?.offset) ? parsed.offset : 20;
    const maxTop = typeof window !== 'undefined' ? Math.max(8, window.innerHeight - 62) : 600;
    return {
      side,
      top: Math.min(maxTop, Math.max(8, rawTop)),
      offset: Math.min(110, Math.max(8, rawOffset)),
    };
  } catch {
    return { side: 'right', top: 12, offset: 20 };
  }
}

function saveMenuDock(next) {
  try {
    localStorage.setItem(MENU_DOCK_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function clampPos(pos, width = 280, height = 130) {
  if (!pos || !Number.isFinite(pos.left) || !Number.isFinite(pos.top)) return null;
  if (typeof window === 'undefined') return pos;
  const pad = 8;
  const maxLeft = Math.max(pad, window.innerWidth - width - pad);
  const maxTop = Math.max(pad, window.innerHeight - height - pad);
  return {
    left: Math.min(maxLeft, Math.max(pad, pos.left)),
    top: Math.min(maxTop, Math.max(pad, pos.top)),
  };
}

function loadSavedWidgetPositions() {
  try {
    const raw = localStorage.getItem(WIDGET_POS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result = {};
    const player = clampPos(parsed.player, 280, 120);
    const clock = clampPos(parsed.clock, 220, 96);
    const date = clampPos(parsed.date, 126, 40);
    if (player) result.player = player;
    if (clock) result.clock = clock;
    if (date) result.date = date;
    return result;
  } catch {
    return {};
  }
}

function saveWidgetPositions(next) {
  try {
    localStorage.setItem(WIDGET_POS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

/**
 * Computes a smooth tapered ribbon SVG path along a quadratic Bezier curve
 * from (x1, y1) (wide mouth base) to a tip at progress `t` in [0..1] (narrow end).
 */
function buildTaperedTonguePath(x1, y1, cx, cy, x2, y2, progress = 1, baseHalfW = 14, tipHalfW = 3.2) {
  const steps = 18;
  const leftPts = [];
  const rightPts = [];
  const maxT = Math.max(0.02, Math.min(1, progress));

  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * maxT;
    const oneMinusU = 1 - u;
    const px = oneMinusU * oneMinusU * x1 + 2 * oneMinusU * u * cx + u * u * x2;
    const py = oneMinusU * oneMinusU * y1 + 2 * oneMinusU * u * cy + u * u * y2;

    // Tangent vector
    const tx = 2 * oneMinusU * (cx - x1) + 2 * u * (x2 - cx);
    const ty = 2 * oneMinusU * (cy - y1) + 2 * u * (y2 - cy);
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;

    // Smoothly taper from wide base inside mouth to narrow end near the sticky tip
    const frac = i / steps;
    const eased = Math.pow(frac, 0.72);
    const hw = baseHalfW * (1 - eased) + tipHalfW * eased;

    leftPts.push(`${(px + nx * hw).toFixed(1)} ${(py + ny * hw).toFixed(1)}`);
    rightPts.push(`${(px - nx * hw).toFixed(1)} ${(py - ny * hw).toFixed(1)}`);
  }

  // Tip center point
  const m = 1 - maxT;
  const ex = m * m * x1 + 2 * m * maxT * cx + maxT * maxT * x2;
  const ey = m * m * y1 + 2 * m * maxT * cy + maxT * maxT * y2;

  // Rounded semicircular base cap so the tongue root emerges smoothly from inside the throat
  const t0x = 2 * (cx - x1);
  const t0y = 2 * (cy - y1);
  const t0Len = Math.hypot(t0x, t0y) || 1;
  const bx = -(t0x / t0Len) * baseHalfW * 0.72;
  const by = -(t0y / t0Len) * baseHalfW * 0.72;
  const startL = leftPts[0].split(' ').map(Number);
  const startR = rightPts[0].split(' ').map(Number);
  const baseCtrlX = x1 + bx;
  const baseCtrlY = y1 + by;

  return {
    d: `M ${leftPts.join(' L ')} L ${rightPts.reverse().join(' L ')} Q ${baseCtrlX.toFixed(1)} ${baseCtrlY.toFixed(1)} ${startL[0].toFixed(1)} ${startL[1].toFixed(1)} Z`,
    tipX: ex,
    tipY: ey,
  };
}

export default function MosswoodScene({
  currentScene,
  currentTrack,
  activePlaylistName = '',
  isPlaying,
  currentTime = 0,
  duration = 0,
  onSeek,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  onOpenPlaylistDrawer,
  onOpenSceneModal,
  onOpenAudioSettings,
  onOpenCoffeeModal,
  isCoffeeOpen = false,
  isAdmin = false,
  onClose,
  isFavorite = false,
  onToggleFavorite,
}) {
  const [now, setNow] = useState(() => new Date());
  const [is24Hour, setIs24Hour] = useState(true);
  const [clockStyle, setClockStyle] = useState(() => loadClockStyle());
  const [ticketPrefs, setTicketPrefs] = useState(() => loadTicketPrefs());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playerHovered, setPlayerHovered] = useState(false);
  const [clockMenu, setClockMenu] = useState(null); // { left, top } | null

  useEffect(() => {
    try {
      localStorage.setItem(TICKET_PREFS_KEY, JSON.stringify(ticketPrefs));
    } catch {
      // ignore storage errors
    }
  }, [ticketPrefs]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onEsc = (e) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    const onOutside = (e) => {
      if (!e.target.closest('[data-mw-settings="true"]')) setSettingsOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    window.addEventListener('pointerdown', onOutside);
    return () => {
      window.removeEventListener('keydown', onEsc);
      window.removeEventListener('pointerdown', onOutside);
    };
  }, [settingsOpen]);
  const [clockMenuDragging, setClockMenuDragging] = useState(false);
  const clockMenuDragRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuClosing, setMenuClosing] = useState(false);
  const menuCloseAnimRef = useRef(null);

  const handleClockMenuPointerDown = useCallback((e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button, input')) return;
    e.stopPropagation();
    if (!clockMenu) return;
    clockMenuDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: clockMenu.left,
      originTop: clockMenu.top,
      width: e.currentTarget.offsetWidth || 248,
      height: e.currentTarget.offsetHeight || 240,
    };
    setClockMenuDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  }, [clockMenu]);

  const handleClockMenuPointerMove = useCallback((e) => {
    const st = clockMenuDragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const pad = 8;
    const maxLeft = Math.max(pad, window.innerWidth - st.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - st.height - pad);
    const left = Math.min(maxLeft, Math.max(pad, st.originLeft + (e.clientX - st.startX)));
    const top = Math.min(maxTop, Math.max(pad, st.originTop + (e.clientY - st.startY)));
    setClockMenu({ left, top });
  }, []);

  const handleClockMenuPointerUp = useCallback((e) => {
    const st = clockMenuDragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    clockMenuDragRef.current = null;
    setClockMenuDragging(false);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CLOCK_STYLE_KEY, JSON.stringify(clockStyle));
    } catch {
      // ignore storage errors
    }
  }, [clockStyle]);

  useEffect(() => {
    if (!clockMenu) return;
    const closeOnEsc = (e) => {
      if (e.key === 'Escape') setClockMenu(null);
    };
    const closeOnOutside = (e) => {
      if (!e.target.closest('[data-clock-menu="true"]')) setClockMenu(null);
    };
    window.addEventListener('keydown', closeOnEsc);
    window.addEventListener('pointerdown', closeOnOutside);
    return () => {
      window.removeEventListener('keydown', closeOnEsc);
      window.removeEventListener('pointerdown', closeOnOutside);
    };
  }, [clockMenu]);

  const handleClockContextMenu = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const menuW = 248;
    const menuH = 264;
    const pad = 12;
    const left = Math.min(Math.max(pad, e.clientX), Math.max(pad, window.innerWidth - menuW - pad));
    const top = Math.min(Math.max(pad, e.clientY), Math.max(pad, window.innerHeight - menuH - pad));
    setClockMenu({ left, top });
  }, []);
  const [menuHovered, setMenuHovered] = useState(false);
  const [menuDock, setMenuDock] = useState(() => loadMenuDock());
  const [menuDragging, setMenuDragging] = useState(false);
  const menuAutoCloseRef = useRef(null);
  const menuDragRef = useRef(null);
  const menuDidDragRef = useRef(false);
  const [scrubPct, setScrubPct] = useState(null);

  useEffect(() => {
    return () => {
      if (menuAutoCloseRef.current) clearTimeout(menuAutoCloseRef.current);
      if (menuCloseAnimRef.current) clearTimeout(menuCloseAnimRef.current);
    };
  }, []);

  const closeMenuAnimated = useCallback((onAction) => {
    if (menuAutoCloseRef.current) {
      clearTimeout(menuAutoCloseRef.current);
      menuAutoCloseRef.current = null;
    }
    if (menuCloseAnimRef.current) {
      clearTimeout(menuCloseAnimRef.current);
      menuCloseAnimRef.current = null;
    }
    setMenuClosing(true);
    if (onAction) {
      setTimeout(() => onAction(), 360);
    }
    menuCloseAnimRef.current = setTimeout(() => {
      setMenuHovered(false);
      setMenuOpen(false);
      setMenuClosing(false);
      menuCloseAnimRef.current = null;
    }, 960);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setMenuDock((prev) => {
        const maxTop = Math.max(8, window.innerHeight - 62);
        return {
          ...prev,
          top: Math.min(maxTop, Math.max(8, prev.top)),
          offset: Math.min(110, Math.max(8, prev.offset)),
        };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleMenuMouseEnter = useCallback(() => {
    setMenuHovered(true);
    // Cancel auto-close while the user is actively hovering the menu
    if (menuAutoCloseRef.current) {
      clearTimeout(menuAutoCloseRef.current);
      menuAutoCloseRef.current = null;
    }
  }, []);

  const handleMenuMouseLeave = useCallback(() => {
    setMenuHovered(false);
    if (menuDragging || menuClosing) return;
    if (menuAutoCloseRef.current) clearTimeout(menuAutoCloseRef.current);
    // If menu is open and user is not hovering, keep it open for 1s then wrap-spin close
    if (menuOpen) {
      menuAutoCloseRef.current = setTimeout(() => {
        closeMenuAnimated();
      }, 1000);
    }
  }, [menuOpen, menuDragging, menuClosing, closeMenuAnimated]);

  const handleMenuBtnPointerDown = useCallback((e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation();
    if (menuAutoCloseRef.current) clearTimeout(menuAutoCloseRef.current);
    menuDidDragRef.current = false;
    menuDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originTop: menuDock.top,
      originOffset: menuDock.offset,
      originSide: menuDock.side,
      moved: false,
    };
    setMenuDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  }, [menuDock]);

  const handleMenuBtnPointerMove = useCallback((e) => {
    const st = menuDragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > 5) {
      st.moved = true;
      menuDidDragRef.current = true;
    }
    if (!st.moved) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxTop = Math.max(8, vh - 62);
    let top = Math.min(maxTop, Math.max(8, st.originTop + dy));

    // Allow flipping sides by dragging across the horizontal midpoint
    const side = e.clientX < vw / 2 ? 'left' : 'right';
    // Constrain horizontal distance from the active edge ("a bit, not too further")
    const rawFromEdge = side === 'left' ? e.clientX - 28 : vw - e.clientX - 28;
    const offset = Math.min(110, Math.max(8, rawFromEdge));

    // Live X/Y symmetry smart guides & magnetic Y snapping against viewport & other widgets
    const SNAP = 8;
    const btnHalf = 19; // 38px circular button
    const btnPadTop = 10;
    const myCy = top + btnPadTop + btnHalf;
    const myCx = side === 'left' ? offset + btnHalf : vw - offset - btnHalf;

    const yCandidates = [{ target: vh / 2, actual: myCy }];
    const xCandidates = [];
    for (const refEl of [playerRef.current, clockRef.current]) {
      if (!refEl) continue;
      const r = refEl.getBoundingClientRect();
      yCandidates.push(
        { target: r.top + r.height / 2, actual: myCy },
        { target: r.top, actual: top + btnPadTop },
        { target: r.bottom, actual: top + btnPadTop + btnHalf * 2 }
      );
      xCandidates.push(
        { target: vw - (r.left + r.width / 2), actual: myCx },
        { target: r.left + r.width / 2, actual: myCx }
      );
    }

    let hY = null;
    let bestY = SNAP + 1;
    for (const c of yCandidates) {
      const diff = Math.abs(c.actual - c.target);
      if (diff <= SNAP && diff < bestY) {
        bestY = diff;
        hY = c.target;
        const delta = c.target - c.actual;
        top = Math.min(maxTop, Math.max(8, top + delta));
      }
    }

    let vX = null;
    let bestX = SNAP + 1;
    for (const c of xCandidates) {
      const diff = Math.abs(c.actual - c.target);
      if (diff <= SNAP && diff < bestX) {
        bestX = diff;
        vX = c.target;
      }
    }

    setGuides({
      vX,
      hY,
      cx: myCx,
      cy: top + btnPadTop + btnHalf,
    });
    setMenuDock({ side, top, offset });
  }, []);

  const handleMenuBtnPointerUp = useCallback((e) => {
    const st = menuDragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    menuDragRef.current = null;
    setMenuDragging(false);
    setGuides(null);
    if (st.moved) {
      setMenuDock((prev) => {
        saveMenuDock(prev);
        return prev;
      });
    }
  }, []);
  const seekBarRef = useRef(null);
  const isSeekingRef = useRef(false);
  // Draggable positions (persisted in localStorage) for player + clock
  const [widgetPos, setWidgetPos] = useState(() => loadSavedWidgetPositions());
  const [draggingKey, setDraggingKey] = useState(null);
  const [guides, setGuides] = useState(null); // { vX, hY, vLabel, hLabel, cx, cy, x, y }
  const dragStateRef = useRef(null);
  const playerRef = useRef(null);
  const clockRef = useRef(null);
  const dateRef = useRef(null);
  const clockDidDragRef = useRef(false);
  const dateDidDragRef = useRef(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calViewDate, setCalViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  useEffect(() => {
    if (!calendarOpen) return;
    const onEsc = (e) => {
      if (e.key === 'Escape') setCalendarOpen(false);
    };
    const onOutside = (e) => {
      if (!e.target.closest('[data-mw-calendar="true"]')) setCalendarOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    window.addEventListener('pointerdown', onOutside);
    return () => {
      window.removeEventListener('keydown', onEsc);
      window.removeEventListener('pointerdown', onOutside);
    };
  }, [calendarOpen]);

  const startDrag = useCallback((key, e, skipButtons = false) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (skipButtons && e.target.closest('button, a, input')) return;

    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();
    const otherEl = key === 'player' ? clockRef.current : playerRef.current;
    const otherRect = otherEl ? otherEl.getBoundingClientRect() : null;
    dragStateRef.current = {
      key,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      width: rect.width,
      height: rect.height,
      otherRect,
      moved: false,
    };
    if (key === 'clock') clockDidDragRef.current = false;
    if (key === 'date') dateDidDragRef.current = false;
    setDraggingKey(key);
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  }, []);

  const moveDrag = useCallback((e) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > 5) {
      st.moved = true;
      if (st.key === 'clock') clockDidDragRef.current = true;
      if (st.key === 'date') dateDidDragRef.current = true;
    }
    if (!st.moved) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;
    const maxLeft = Math.max(pad, vw - st.width - pad);
    const maxTop = Math.max(pad, vh - st.height - pad);
    let left = Math.min(maxLeft, Math.max(pad, st.originLeft + dx));
    let top = Math.min(maxTop, Math.max(pad, st.originTop + dy));

    const SNAP = 8;
    const myCx = left + st.width / 2;
    const myCy = top + st.height / 2;

    // Smart X alignment & symmetry candidates
    const xCandidates = [
      { target: vw / 2, actual: myCx, offset: -st.width / 2, label: 'Center X' },
    ];
    // Smart Y alignment & symmetry candidates
    const yCandidates = [
      { target: vh / 2, actual: myCy, offset: -st.height / 2, label: 'Center Y' },
    ];

    if (st.otherRect) {
      const o = st.otherRect;
      const oCx = o.left + o.width / 2;
      const oCy = o.top + o.height / 2;
      xCandidates.push(
        { target: vw - oCx, actual: myCx, offset: -st.width / 2, label: 'Symmetric X' },
        { target: oCx, actual: myCx, offset: -st.width / 2, label: 'Align X' },
        { target: o.left, actual: left, offset: 0, label: 'Align Left' },
        { target: o.right, actual: left + st.width, offset: -st.width, label: 'Align Right' }
      );
      yCandidates.push(
        { target: vh - oCy, actual: myCy, offset: -st.height / 2, label: 'Symmetric Y' },
        { target: oCy, actual: myCy, offset: -st.height / 2, label: 'Align Y' },
        { target: o.top, actual: top, offset: 0, label: 'Align Top' },
        { target: o.bottom, actual: top + st.height, offset: -st.height, label: 'Align Bottom' }
      );
    }

    let snappedX = null;
    let bestXDiff = SNAP + 1;
    for (const c of xCandidates) {
      const diff = Math.abs(c.actual - c.target);
      if (diff <= SNAP && diff < bestXDiff) {
        bestXDiff = diff;
        snappedX = c;
      }
    }
    if (snappedX) {
      left = Math.min(maxLeft, Math.max(pad, snappedX.target + snappedX.offset));
    }

    let snappedY = null;
    let bestYDiff = SNAP + 1;
    for (const c of yCandidates) {
      const diff = Math.abs(c.actual - c.target);
      if (diff <= SNAP && diff < bestYDiff) {
        bestYDiff = diff;
        snappedY = c;
      }
    }
    if (snappedY) {
      top = Math.min(maxTop, Math.max(pad, snappedY.target + snappedY.offset));
    }

    setGuides({
      vX: snappedX ? snappedX.target : null,
      hY: snappedY ? snappedY.target : null,
      vLabel: snappedX ? snappedX.label : null,
      hLabel: snappedY ? snappedY.label : null,
      cx: left + st.width / 2,
      cy: top + st.height / 2,
      x: Math.round(left),
      y: Math.round(top),
    });

    setWidgetPos((prev) => ({
      ...prev,
      [st.key]: { left, top },
    }));
  }, []);

  const endDrag = useCallback((e) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setDraggingKey(null);
    setGuides(null);
    if (st.moved) {
      setWidgetPos((prev) => {
        saveWidgetPositions(prev);
        return prev;
      });
    }
  }, []);

  const lastViewportRef = useRef({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  useEffect(() => {
    const rescaleAllWidgets = () => {
      const newW = window.innerWidth;
      const newH = window.innerHeight;
      const oldW = lastViewportRef.current.w;
      const oldH = lastViewportRef.current.h;
      if (newW === oldW && newH === oldH) return;

      const scalePos = (pos, el, fallbackW, fallbackH) => {
        if (!pos || !Number.isFinite(pos.left) || !Number.isFinite(pos.top)) return null;
        const rect = el?.getBoundingClientRect();
        const w = rect?.width || fallbackW;
        const h = rect?.height || fallbackH;
        const pad = 8;
        const oldSpanX = Math.max(1, oldW - w - pad * 2);
        const oldSpanY = Math.max(1, oldH - h - pad * 2);
        const newSpanX = Math.max(1, newW - w - pad * 2);
        const newSpanY = Math.max(1, newH - h - pad * 2);
        const rx = Math.min(1, Math.max(0, (pos.left - pad) / oldSpanX));
        const ry = Math.min(1, Math.max(0, (pos.top - pad) / oldSpanY));
        return {
          left: Math.round(pad + rx * newSpanX),
          top: Math.round(pad + ry * newSpanY),
        };
      };

      setWidgetPos((prev) => {
        const next = {};
        if (prev.player) next.player = scalePos(prev.player, playerRef.current, 280, 120);
        if (prev.clock) next.clock = scalePos(prev.clock, clockRef.current, 220, 96);
        if (prev.date) next.date = scalePos(prev.date, dateRef.current, 126, 40);
        return next;
      });

      setMenuDock((prev) => {
        const maxOldTop = Math.max(1, oldH - 62 - 8);
        const maxNewTop = Math.max(1, newH - 62 - 8);
        const ry = Math.min(1, Math.max(0, (prev.top - 8) / maxOldTop));
        return {
          ...prev,
          top: Math.round(8 + ry * maxNewTop),
          offset: Math.min(110, Math.max(8, prev.offset)),
        };
      });

      lastViewportRef.current = { w: newW, h: newH };
    };

    window.addEventListener('resize', rescaleAllWidgets);
    document.addEventListener('fullscreenchange', rescaleAllWidgets);
    return () => {
      window.removeEventListener('resize', rescaleAllWidgets);
      document.removeEventListener('fullscreenchange', rescaleAllWidgets);
    };
  }, []);

  // Interactive frog + tongue + eye-tracking state (persisted in localStorage)
  const initialFrogPrefs = useRef(loadFrogPrefs()).current;
  const [frogVisible, setFrogVisible] = useState(false);
  const [frogPinned, setFrogPinned] = useState(initialFrogPrefs.frogPinned);
  const [tongue, setTongue] = useState(null); // { id, x1, y1, x2, y2, cx, cy, progress, phase: 'out' | 'in' }
  const [eyesStill, setEyesStill] = useState(initialFrogPrefs.eyesStill);
  const [autoBlink, setAutoBlink] = useState(initialFrogPrefs.autoBlink);

  // Guarantee exact persistence whenever any draggable widget, menu dock, or frog state changes
  useEffect(() => {
    saveWidgetPositions(widgetPos);
  }, [widgetPos]);

  useEffect(() => {
    saveMenuDock(menuDock);
  }, [menuDock]);

  useEffect(() => {
    try {
      localStorage.setItem(
        FROG_PREFS_KEY,
        JSON.stringify({ frogPinned, eyesStill, autoBlink })
      );
    } catch {
      // ignore storage errors
    }
  }, [frogPinned, eyesStill, autoBlink]);
  const [isBlinking, setIsBlinking] = useState(false);
  const [eyeOffset, setEyeOffset] = useState({ lx: 0, ly: 0, rx: 0, ry: 0 });
  const leftEyeRef = useRef(null);
  const rightEyeRef = useRef(null);
  const mouthRef = useRef(null);
  const retractTimerRef = useRef(null);
  const hideTimerRef = useRef(null);
  const blinkTimerRef = useRef(null);
  const autoBlinkLoopRef = useRef(null);
  const doubleBlinkTimerRef = useRef(null);
  const rafRef = useRef(null);
  const lastFrogTapRef = useRef(0);
  const lastEyeRightClickRef = useRef(0);
  const eyeRightClickSingleTimerRef = useRef(null);
  const shotIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (retractTimerRef.current) clearTimeout(retractTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (blinkTimerRef.current) clearTimeout(blinkTimerRef.current);
      if (autoBlinkLoopRef.current) clearTimeout(autoBlinkLoopRef.current);
      if (doubleBlinkTimerRef.current) clearTimeout(doubleBlinkTimerRef.current);
      if (eyeRightClickSingleTimerRef.current) clearTimeout(eyeRightClickSingleTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Track mouse position across the screen for smooth, natural frog eye movement
  useEffect(() => {
    if (eyesStill || (!frogVisible && !frogPinned)) {
      setEyeOffset({ lx: 0, ly: 0, rx: 0, ry: 0 });
      return;
    }
    const handleMouseMove = (e) => {
      const calcOffset = (el) => {
        if (!el) return { x: 0, y: 0 };
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy) || 1;
        // Max pupil shift inside the amber iris (% of eye element width/height)
        const maxPct = 17;
        const strength = Math.min(1, dist / 180);
        return {
          x: (dx / dist) * maxPct * strength,
          y: (dy / dist) * maxPct * strength,
        };
      };
      const l = calcOffset(leftEyeRef.current);
      const r = calcOffset(rightEyeRef.current);
      setEyeOffset({ lx: l.x, ly: l.y, rx: r.x, ry: r.y });
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [eyesStill, frogVisible, frogPinned]);

  const triggerEyeBlink = useCallback(() => {
    if (blinkTimerRef.current) clearTimeout(blinkTimerRef.current);
    setIsBlinking(true);
    blinkTimerRef.current = setTimeout(() => {
      setIsBlinking(false);
    }, 220);
  }, []);

  // Natural continuous blinking loop (randomized intervals + occasional double-blink)
  useEffect(() => {
    if (!autoBlink || eyesStill || (!frogVisible && !frogPinned)) {
      if (autoBlinkLoopRef.current) clearTimeout(autoBlinkLoopRef.current);
      if (doubleBlinkTimerRef.current) clearTimeout(doubleBlinkTimerRef.current);
      return;
    }

    let cancelled = false;
    const scheduleNext = () => {
      if (cancelled) return;
      const delay = 2200 + Math.random() * 2800; // natural 2.2s - 5.0s gap
      autoBlinkLoopRef.current = setTimeout(() => {
        if (cancelled) return;
        triggerEyeBlink();
        // ~22% chance of a cute natural double-blink
        if (Math.random() < 0.22) {
          doubleBlinkTimerRef.current = setTimeout(() => {
            if (!cancelled) triggerEyeBlink();
          }, 360);
        }
        scheduleNext();
      }, delay);
    };

    // Immediate blink when enabled, then loop naturally
    triggerEyeBlink();
    scheduleNext();

    return () => {
      cancelled = true;
      if (autoBlinkLoopRef.current) clearTimeout(autoBlinkLoopRef.current);
      if (doubleBlinkTimerRef.current) clearTimeout(doubleBlinkTimerRef.current);
    };
  }, [autoBlink, eyesStill, frogVisible, frogPinned, triggerEyeBlink]);

  const handleEyeContextMenu = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const nowMs = Date.now();
    if (nowMs - lastEyeRightClickRef.current < 380) {
      // Double right-click on eyes -> toggle still/tracking mode
      if (eyeRightClickSingleTimerRef.current) {
        clearTimeout(eyeRightClickSingleTimerRef.current);
        eyeRightClickSingleTimerRef.current = null;
      }
      lastEyeRightClickRef.current = 0;
      setEyesStill((prev) => {
        const next = !prev;
        if (next) {
          setEyeOffset({ lx: 0, ly: 0, rx: 0, ry: 0 });
          setAutoBlink(false);
        }
        return next;
      });
      triggerEyeBlink();
      return;
    }
    lastEyeRightClickRef.current = nowMs;
    if (eyeRightClickSingleTimerRef.current) clearTimeout(eyeRightClickSingleTimerRef.current);
    eyeRightClickSingleTimerRef.current = setTimeout(() => {
      // Single right-click toggles continuous natural blinking on/off
      setAutoBlink((prev) => !prev);
      eyeRightClickSingleTimerRef.current = null;
    }, 200);
  }, [triggerEyeBlink]);

  const toggleFrogPinned = useCallback(() => {
    if (retractTimerRef.current) clearTimeout(retractTimerRef.current);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setTongue(null);
    setFrogVisible(false);
    setFrogPinned((prev) => !prev);
  }, []);

  const handleFrogZoneClick = useCallback((e) => {
    // Support mobile/touch double-tap (desktop uses onDoubleClick)
    if (e.pointerType === 'touch' || e.type === 'touchend') {
      const nowMs = Date.now();
      if (nowMs - lastFrogTapRef.current < 340) {
        e.stopPropagation();
        lastFrogTapRef.current = 0;
        toggleFrogPinned();
        return;
      }
      lastFrogTapRef.current = nowMs;
    }
  }, [toggleFrogPinned]);

  const handleFrogZoneDoubleClick = useCallback((e) => {
    e.stopPropagation();
    toggleFrogPinned();
  }, [toggleFrogPinned]);

  const handleSceneClick = useCallback((e) => {
    // Ignore clicks on interactive UI controls (buttons, inputs, links)
    if (e.target.closest('button, a, input, [data-mosswood-ui="true"]')) return;

    const mouthEl = mouthRef.current;
    if (!mouthEl) return;

    const rect = mouthEl.getBoundingClientRect();
    const x1 = rect.left + rect.width / 2;
    const y1 = rect.top + rect.height / 2;
    const x2 = e.clientX;
    const y2 = e.clientY;

    // Gentle playful curve perpendicular to the shot vector
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const curveOffset = Math.min(46, dist * 0.14) * (dx >= 0 ? -1 : 1);
    const nx = -dy / dist;
    const ny = dx / dist;
    const cx = (x1 + x2) / 2 + nx * curveOffset;
    const cy = (y1 + y2) / 2 + ny * curveOffset;

    if (retractTimerRef.current) clearTimeout(retractTimerRef.current);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    shotIdRef.current += 1;
    const id = shotIdRef.current;

    if (!frogPinned) setFrogVisible(true);

    // Animate smooth 60fps shoot-out (120ms)
    const shootStart = performance.now();
    const shootDur = 120;
    const tickShoot = (nowMs) => {
      if (shotIdRef.current !== id) return;
      const t = Math.min(1, (nowMs - shootStart) / shootDur);
      const eased = 1 - Math.pow(1 - t, 3);
      setTongue({ id, x1, y1, x2, y2, cx, cy, progress: eased, phase: 'out' });
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tickShoot);
      }
    };
    setTongue({ id, x1, y1, x2, y2, cx, cy, progress: 0.06, phase: 'out' });
    rafRef.current = requestAnimationFrame(tickShoot);

    // Hold extended, then animate smooth retract (160ms)
    retractTimerRef.current = setTimeout(() => {
      if (shotIdRef.current !== id) return;
      const retStart = performance.now();
      const retDur = 160;
      const tickRetract = (nowMs) => {
        if (shotIdRef.current !== id) return;
        const t = Math.min(1, (nowMs - retStart) / retDur);
        const eased = 1 - t * t;
        setTongue({ id, x1, y1, x2, y2, cx, cy, progress: eased, phase: 'in' });
        if (t < 1) {
          rafRef.current = requestAnimationFrame(tickRetract);
        } else {
          setTongue((prev) => (prev && prev.id === id ? null : prev));
        }
      };
      rafRef.current = requestAnimationFrame(tickRetract);
    }, 680);

    // Tuck frog gently back behind the leaves after tongue retracts (unless pinned permanently!)
    if (!frogPinned) {
      hideTimerRef.current = setTimeout(() => {
        setFrogVisible(false);
      }, 1250);
    }
  }, [frogPinned]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const hours = now.getHours();
  const displayHour = is24Hour
    ? String(hours).padStart(2, '0')
    : String(hours % 12 || 12).padStart(2, '0');
  const displayMin = String(now.getMinutes()).padStart(2, '0');
  const dayLabel = now.toLocaleDateString('en-US', { weekday: 'short' });
  const dateLabel = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const effectiveDuration = (duration && duration > 0) ? duration : (currentTrack?.duration || 180);
  const livePct = effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0;
  const pct = scrubPct !== null ? scrubPct : livePct;

  const getSeekRatio = useCallback((clientX) => {
    const el = seekBarRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / (rect.width || 1)));
  }, []);

  const handleSeekPointerDown = useCallback((e) => {
    e.stopPropagation();
    if (!onSeek) return;
    isSeekingRef.current = true;
    const ratio = getSeekRatio(e.clientX);
    setScrubPct(ratio * 100);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  }, [onSeek, getSeekRatio]);

  const handleSeekPointerMove = useCallback((e) => {
    if (!isSeekingRef.current) return;
    e.stopPropagation();
    const ratio = getSeekRatio(e.clientX);
    setScrubPct(ratio * 100);
  }, [getSeekRatio]);

  const handleSeekPointerUp = useCallback((e) => {
    if (!isSeekingRef.current) return;
    e.stopPropagation();
    isSeekingRef.current = false;
    const ratio = getSeekRatio(e.clientX);
    setScrubPct(null);
    onSeek?.(ratio * effectiveDuration);
  }, [getSeekRatio, onSeek, effectiveDuration]);

  return (
    <div
      className="mosswood-scene-root"
      onClick={handleSceneClick}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        backgroundColor: '#05130a',
        overflow: 'hidden',
        userSelect: 'none',
        cursor: 'pointer',
      }}
    >
      {/* Inline keyframes for snappy frog pop + tongue shoot/retract + click boop */}
      <style>{`
        @keyframes mwTongueShoot {
          0% { stroke-dashoffset: 1; opacity: 0.9; }
          100% { stroke-dashoffset: 0; opacity: 1; }
        }
        @keyframes mwTongueRetract {
          0% { stroke-dashoffset: 0; opacity: 1; }
          100% { stroke-dashoffset: 1; opacity: 0; }
        }
        @keyframes mwTipPop {
          0% { transform: scale(0.1); opacity: 0; }
          65% { transform: scale(1.25); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes mwRipple {
          0% { transform: scale(0.35); opacity: 0.75; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        @keyframes mwEqBounce {
          0%, 100% { transform: scaleY(0.24); }
          50% { transform: scaleY(1); }
        }
        @keyframes mwMenuSpinRollRight {
          0% { transform: translateX(0) rotate(0deg) scale(1); opacity: 1; }
          28% { transform: translateX(0) rotate(95deg) scale(1.08); opacity: 1; }
          55% { transform: translateX(12px) rotate(210deg) scale(0.95); opacity: 0.92; }
          100% { transform: translateX(74px) rotate(360deg) scale(0.55); opacity: 0; }
        }
        @keyframes mwMenuSpinRollLeft {
          0% { transform: translateX(0) rotate(0deg) scale(1); opacity: 1; }
          28% { transform: translateX(0) rotate(-95deg) scale(1.08); opacity: 1; }
          55% { transform: translateX(-12px) rotate(-210deg) scale(0.95); opacity: 0.92; }
          100% { transform: translateX(-74px) rotate(-360deg) scale(0.55); opacity: 0; }
        }
        @keyframes mwPillWrap {
          0% { transform: translateX(0) scale(1) rotate(0deg); opacity: 1; }
          70% { opacity: 0.7; }
          100% { transform: translateX(var(--mw-wrap-dx, 120px)) scale(0.18) rotate(var(--mw-wrap-rot, 16deg)); opacity: 0; }
        }
        .mw-clock-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 6px;
          border-radius: 999px;
          outline: none;
          cursor: pointer;
        }
        .mw-clock-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #ecfccb;
          border: 2px solid #4d7c0f;
          box-shadow: 0 0 8px rgba(163, 230, 53, 0.7);
          cursor: pointer;
        }
        .mw-clock-slider::-moz-range-thumb {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #ecfccb;
          border: 2px solid #4d7c0f;
          box-shadow: 0 0 8px rgba(163, 230, 53, 0.7);
          cursor: pointer;
        }
        .mw-clock-btn:focus,
        .mw-clock-btn:focus-visible {
          outline: none !important;
          box-shadow: none !important;
        }
        /* Reveal on-hover ticket cards and edge-hidden hamburger button during TourBot spotlight */
        html[data-mw-tour-step="mosswood-tickets"] [data-tour="mosswood-tickets"],
        html[data-mw-tour-step="mosswood-tickets"] [data-mosswood-ticket="true"] {
          opacity: 1 !important;
          transform: translateX(0) !important;
        }
        html[data-mw-tour-step="mosswood-menu"] [data-tour="mosswood-menu"] button {
          opacity: 1 !important;
          transform: translateX(0) !important;
        }
      `}</style>

      {/* Locked 16:9 cover stage so frog, leaves, background & mouth stay pixel-aligned at every viewport */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 'max(100vw, 177.7778vh)',
          height: 'max(100vh, 56.25vw)',
          transform: 'translate(-50%, -50%)',
          pointerEvents: 'none',
        }}
      >
        {/* Layer 1: Clean Mosswood canopy WITHOUT the frog */}
        <img
          src="/assets/images/mosswood_scene_nofrog.webp?v=2"
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'fill',
            display: 'block',
          }}
        />

        {/* Layer 1b: Exact original full-frog Mosswood backdrop (with both hands & toes) when pinned via double-tap */}
        <img
          src="/assets/images/mosswood_scene.webp?v=4"
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'fill',
            display: 'block',
            opacity: frogPinned ? 1 : 0,
            transition: frogPinned
              ? 'opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
              : 'opacity 0.32s ease-in',
            pointerEvents: 'none',
          }}
        />

        {/* Layer 2: Animated Frog hiding behind the foreground leaves & popping up on single click */}
        <img
          src="/assets/images/mosswood_frog.png?v=1"
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            left: '36%',
            top: '46.222%',
            width: '22.5%',
            height: '32%',
            transform: frogVisible && !frogPinned
              ? 'translateY(0%) scale(1)'
              : 'translateY(58%) scale(0.92)',
            opacity: frogVisible && !frogPinned ? 1 : 0,
            transformOrigin: '52% 85%',
            transition: frogVisible && !frogPinned
              ? 'transform 0.34s cubic-bezier(0.22, 1.4, 0.36, 1), opacity 0.16s ease-out'
              : 'transform 0.42s cubic-bezier(0.55, 0, 0.85, 0.35), opacity 0.28s ease-in',
            filter: frogVisible && !frogPinned ? 'drop-shadow(0 8px 18px rgba(0, 0, 0, 0.42))' : 'none',
            willChange: 'transform, opacity',
          }}
        />

        {/* Layer 3: Foreground monstera leaves sitting IN FRONT of the frog for authentic depth */}
        <img
          src="/assets/images/mosswood_fg_leaves.png?v=2"
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            left: '36%',
            top: '46.222%',
            width: '22.5%',
            height: '32%',
            opacity: frogPinned ? 0 : 1,
            transition: 'opacity 0.22s ease',
            pointerEvents: 'none',
          }}
        />

        {/* Invisible double-tap / double-click hitbox right over the frog's hiding spot */}
        <div
          data-tour="mosswood-frog"
          onDoubleClick={handleFrogZoneDoubleClick}
          onTouchEnd={handleFrogZoneClick}
          style={{
            position: 'absolute',
            left: '36%',
            top: '46.222%',
            width: '22.5%',
            height: '32%',
            pointerEvents: 'auto',
            cursor: 'pointer',
            zIndex: 5,
          }}
        />

        {/* Interactive Tracking Frog Eyes (follow mouse • right-click blinks • double right-click toggles still) */}
        {(frogVisible || frogPinned) && [
          {
            key: 'left',
            ref: leftEyeRef,
            left: '44.204%',
            top: '52.767%',
            width: '3.611%',
            height: '6.42%',
            tx: eyeOffset.lx,
            ty: eyeOffset.ly,
          },
          {
            key: 'right',
            ref: rightEyeRef,
            left: '52.834%',
            top: '52.896%',
            width: '3.682%',
            height: '6.545%',
            tx: eyeOffset.rx,
            ty: eyeOffset.ry,
          },
        ].map((eye) => (
          <div
            key={eye.key}
            ref={eye.ref}
            data-mosswood-ui="true"
            onContextMenu={handleEyeContextMenu}
            style={{
              position: 'absolute',
              left: eye.left,
              top: eye.top,
              width: eye.width,
              height: eye.height,
              transform: 'translate(-50%, -50%)',
              borderRadius: '50%',
              overflow: 'hidden',
              pointerEvents: 'auto',
              cursor: 'pointer',
              zIndex: 7,
              background:
                'radial-gradient(circle at 42% 38%, #f3c88b 0%, #e3ad6a 68%, #b97d36 100%)',
              boxShadow: 'inset 0 0 0 1.5px rgba(42, 76, 17, 0.55)',
            }}
          >
            {/* Moving glossy black pupil */}
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: '74%',
                height: '74%',
                borderRadius: '50%',
                background: 'radial-gradient(circle at 38% 35%, #1c1917 0%, #050505 70%, #000000 100%)',
                transform: `translate(calc(-50% + ${eye.tx}%), calc(-50% + ${eye.ty}%))`,
                transition: eyesStill
                  ? 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'transform 0.085s ease-out',
                willChange: 'transform',
              }}
            >
              {/* Crisp main specular glint */}
              <span
                style={{
                  position: 'absolute',
                  top: '14%',
                  left: '16%',
                  width: '28%',
                  height: '28%',
                  borderRadius: '50%',
                  background: '#ffffff',
                  boxShadow: '0 0 4px rgba(255,255,255,0.85)',
                }}
              />
              {/* Tiny secondary sparkle */}
              <span
                style={{
                  position: 'absolute',
                  bottom: '20%',
                  right: '19%',
                  width: '10%',
                  height: '10%',
                  borderRadius: '50%',
                  background: 'rgba(255,255,255,0.55)',
                }}
              />
            </div>

            {/* Smooth upper frog eyelid (blink animation) */}
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: '-6%',
                right: '-6%',
                height: '62%',
                background: 'linear-gradient(180deg, #b8e858 0%, #7bb024 72%, #4c7c16 100%)',
                borderBottom: '2px solid rgba(35, 64, 12, 0.72)',
                borderRadius: '0 0 46% 46%',
                transform: isBlinking ? 'translateY(0%)' : 'translateY(-108%)',
                transition: isBlinking
                  ? 'transform 0.095s cubic-bezier(0.4, 0, 0.8, 0.6)'
                  : 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)',
                pointerEvents: 'none',
                willChange: 'transform',
              }}
            />

            {/* Subtle lower eyelid rising to meet upper lid on blink */}
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: '-6%',
                right: '-6%',
                height: '44%',
                background: 'linear-gradient(0deg, #74a920 0%, #5a8c18 100%)',
                borderTop: '1.5px solid rgba(35, 64, 12, 0.55)',
                borderRadius: '46% 46% 0 0',
                transform: isBlinking ? 'translateY(0%)' : 'translateY(108%)',
                transition: isBlinking
                  ? 'transform 0.095s cubic-bezier(0.4, 0, 0.8, 0.6)'
                  : 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)',
                pointerEvents: 'none',
                willChange: 'transform',
              }}
            />
          </div>
        ))}

        {/* Exact mouth anchor deep inside the open mouth cavity */}
        <span
          ref={mouthRef}
          style={{
            position: 'absolute',
            left: '48.45%',
            top: '61.1%',
            width: 4,
            height: 4,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
          }}
        />
        {(frogVisible || frogPinned) && (
          <svg
            aria-hidden="true"
            viewBox="0 0 120 62"
            style={{
              position: 'absolute',
              left: '48.45%',
              top: '59.15%',
              width: '10.6%',
              height: '5.8%',
              transform: tongue
                ? 'translate(-50%, -18%) scaleY(1) scaleX(1)'
                : 'translate(-50%, -18%) scaleY(0.05) scaleX(0.96)',
              opacity: tongue ? 1 : 0,
              transformOrigin: '50% 20%',
              transition: tongue
                ? 'transform 0.11s cubic-bezier(0.22, 1.35, 0.36, 1), opacity 0.08s ease-out'
                : 'transform 0.16s ease-in, opacity 0.12s ease-in',
              pointerEvents: 'none',
              zIndex: 6,
              filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.32))',
            }}
          >
            <defs>
              <radialGradient id="mwMouthCavity" cx="50%" cy="46%" r="58%">
                <stop offset="0%" stopColor="#1b030a" />
                <stop offset="52%" stopColor="#4c0d20" />
                <stop offset="100%" stopColor="#7a1636" />
              </radialGradient>
            </defs>
            {/* Full corner-to-corner open frog mouth cavity */}
            <path
              d="M 2 18 Q 60 0 118 18 Q 112 56 60 59 Q 8 56 2 18 Z"
              fill="url(#mwMouthCavity)"
              stroke="#24470c"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            {/* Soft dark upper inner throat shadow */}
            <path
              d="M 8 19 Q 60 5 112 19 Q 60 28 8 19 Z"
              fill="rgba(12, 2, 6, 0.65)"
            />
            {/* Soft cream-peach lower inner lip rim tucked cleanly along the bottom curve */}
            <path
              d="M 10 29 Q 60 61 110 29"
              fill="none"
              stroke="rgba(255, 240, 200, 0.36)"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>

      {/* Full-viewport tapered SVG Frog Tongue (wider at mouth -> narrow at tip) */}
      {tongue && (() => {
        const { d, tipX, tipY } = buildTaperedTonguePath(
          tongue.x1,
          tongue.y1,
          tongue.cx,
          tongue.cy,
          tongue.x2,
          tongue.y2,
          tongue.progress,
          12.5,
          3.4
        );
        const { d: hlD } = buildTaperedTonguePath(
          tongue.x1,
          tongue.y1,
          tongue.cx,
          tongue.cy,
          tongue.x2,
          tongue.y2,
          tongue.progress,
          3.8,
          1.0
        );
        return (
          <svg
            key={tongue.id}
            aria-hidden="true"
            style={{
              position: 'fixed',
              inset: 0,
              width: '100vw',
              height: '100vh',
              pointerEvents: 'none',
              zIndex: 9,
              overflow: 'visible',
              filter: 'drop-shadow(0 5px 10px rgba(0, 0, 0, 0.36))',
            }}
          >
            <defs>
              <linearGradient
                id={`mwTongueGrad-${tongue.id}`}
                gradientUnits="userSpaceOnUse"
                x1={tongue.x1}
                y1={tongue.y1}
                x2={tongue.x2}
                y2={tongue.y2}
              >
                <stop offset="0%" stopColor="#6b0d28" />
                <stop offset="18%" stopColor="#be123c" />
                <stop offset="52%" stopColor="#f43f5e" />
                <stop offset="86%" stopColor="#fb7185" />
                <stop offset="100%" stopColor="#fda4af" />
              </linearGradient>
            </defs>

            {/* Smooth tapered rounded-root tongue body */}
            <path
              d={d}
              fill={`url(#mwTongueGrad-${tongue.id})`}
              stroke="#700f2e"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
            {/* Delicate wet specular sheen along center */}
            <path
              d={hlD}
              fill="rgba(255, 255, 255, 0.28)"
            />

            {/* Sticky rounded tip right at the end of the tapered tongue */}
            <circle
              cx={tipX}
              cy={tipY}
              r={5.5}
              fill="#fb7185"
              stroke="#881337"
              strokeWidth={2}
            />
            <circle
              cx={tipX - 1.5}
              cy={tipY - 1.5}
              r={1.8}
              fill="rgba(255,255,255,0.72)"
            />

            {/* Click boop ripple right where user clicked */}
            {tongue.phase === 'out' && tongue.progress > 0.82 && (
              <circle
                cx={tongue.x2}
                cy={tongue.y2}
                r={12}
                fill="none"
                stroke="#bef264"
                strokeWidth={2}
                style={{
                  transformOrigin: `${tongue.x2}px ${tongue.y2}px`,
                  animation: 'mwRipple 0.42s ease-out forwards',
                }}
              />
            )}
          </svg>
        );
      })()}
      {/* Subtle deep-canopy edge vignette */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 55%, transparent 45%, rgba(2, 12, 6, 0.55) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Dockable Hamburger Slide-Out Menu (left or right edge, drag vertically & slightly horizontally) */}
      <div
        data-mosswood-ui="true"
        data-tour="mosswood-menu"
        onMouseEnter={handleMenuMouseEnter}
        onMouseLeave={handleMenuMouseLeave}
        style={{
          position: 'fixed',
          top: menuDock.top,
          ...(menuDock.side === 'left'
            ? {
                left: 0,
                padding: `10px 36px 14px ${menuDock.offset}px`,
                flexDirection: 'row-reverse',
              }
            : {
                right: 0,
                padding: `10px ${menuDock.offset}px 14px 36px`,
                flexDirection: 'row',
              }),
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          zIndex: 14,
          overflow: 'visible',
        }}
      >
        {/* Sliding action pills (unmounted when closed so they can NEVER flash back after wrap animation) */}
        {(menuOpen || menuClosing) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            overflow: menuClosing ? 'visible' : 'hidden',
            maxWidth: menuOpen ? 440 : 0,
            opacity: menuOpen ? 1 : 0,
            transform: menuOpen
              ? 'translateX(0)'
              : menuDock.side === 'left'
              ? 'translateX(-18px)'
              : 'translateX(18px)',
            transition: menuClosing
              ? 'none'
              : 'max-width 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease-out, transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
            pointerEvents: menuOpen && !menuClosing ? 'auto' : 'none',
            whiteSpace: 'nowrap',
          }}
        >
          {[
            {
              key: 'scene',
              label: 'Scene',
              icon: <ImageIcon size={14} />,
              delay: '0ms',
              dist: 248,
              action: () => onOpenSceneModal?.(),
            },
            {
              key: 'library',
              label: 'Library',
              icon: <Music size={14} />,
              delay: '45ms',
              dist: 170,
              action: () => onOpenPlaylistDrawer?.(),
            },
            {
              key: 'settings',
              label: 'Settings',
              icon: <Settings size={14} />,
              delay: '90ms',
              dist: 92,
              action: () => setSettingsOpen((v) => !v),
            },
            {
              key: 'exit',
              label: 'Exit',
              icon: <LogOut size={13} />,
              delay: '135ms',
              dist: 22,
              ariaLabel: 'Exit Mosswood Scene',
              action: () => onClose?.(),
            },
          ].map((item) => {
            const dir = menuDock.side === 'left' ? -1 : 1;
            return (
              <button
                key={item.key}
                type="button"
                aria-label={item.ariaLabel}
                onClick={(e) => {
                  e.stopPropagation();
                  closeMenuAnimated(item.action);
                }}
                style={{
                  ...pillBtnStyle,
                  '--mw-wrap-dx': `${dir * item.dist}px`,
                  '--mw-wrap-rot': `${dir * 14}deg`,
                  transformOrigin: menuDock.side === 'left' ? '0% 50%' : '100% 50%',
                  willChange: 'transform, opacity',
                  animation: menuClosing
                    ? `mwPillWrap 0.44s cubic-bezier(0.32, 0, 0.2, 1) ${item.delay} both`
                    : 'none',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
        )}

        {/* Circular Hamburger Toggle Button (wraps pills inside, then spins & rolls away on close) */}
        <button
          type="button"
          onPointerDown={handleMenuBtnPointerDown}
          onPointerMove={handleMenuBtnPointerMove}
          onPointerUp={handleMenuBtnPointerUp}
          onPointerCancel={handleMenuBtnPointerUp}
          onClick={(e) => {
            e.stopPropagation();
            if (menuDidDragRef.current) {
              menuDidDragRef.current = false;
              return;
            }
            if (menuClosing) return;
            if (menuAutoCloseRef.current) clearTimeout(menuAutoCloseRef.current);
            if (menuOpen) {
              closeMenuAnimated();
            } else {
              setMenuOpen(true);
            }
          }}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          style={{
            ...pillBtnStyle,
            width: 38,
            height: 38,
            padding: 0,
            justifyContent: 'center',
            flexShrink: 0,
            touchAction: 'none',
            cursor: menuDragging ? 'grabbing' : 'pointer',
            opacity: menuHovered || menuOpen || menuDragging ? 1 : 0,
            transform:
              menuHovered || menuOpen || menuDragging
                ? 'translateX(0)'
                : menuDock.side === 'left'
                ? 'translateX(-60px)'
                : 'translateX(60px)',
            willChange: 'transform, opacity',
            animation: menuClosing
              ? `${menuDock.side === 'left' ? 'mwMenuSpinRollLeft' : 'mwMenuSpinRollRight'} 0.78s cubic-bezier(0.28, 0, 0.2, 1) 0.18s both`
              : 'none',
            transition: menuDragging || menuClosing
              ? 'none'
              : 'opacity 0.24s ease, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease',
            background: menuOpen ? 'rgba(132, 204, 22, 0.24)' : 'rgba(8, 28, 14, 0.72)',
            border: menuOpen
              ? '1px solid rgba(163, 230, 53, 0.65)'
              : '1px solid rgba(134, 239, 172, 0.25)',
          }}
        >
          {menuOpen ? <X size={17} /> : <Menu size={17} />}
        </button>
      </div>

      {/* Live X / Y symmetry smart guides shown while dragging any widget or ticket card */}
      {guides && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 18,
          }}
        >
          {/* Subtle viewport center X & Y reference axes */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: '50%',
              width: 1,
              borderLeft: '1px dashed rgba(255, 255, 255, 0.24)',
              transform: 'translateX(-0.5px)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '50%',
              height: 1,
              borderTop: '1px dashed rgba(255, 255, 255, 0.24)',
              transform: 'translateY(-0.5px)',
            }}
          />

          {/* Live crosshair following dragged widget center */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: guides.cx,
              width: 1,
              background: guides.vX !== null ? 'transparent' : 'rgba(190, 242, 100, 0.26)',
              transform: 'translateX(-0.5px)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: guides.cy,
              height: 1,
              background: guides.hY !== null ? 'transparent' : 'rgba(190, 242, 100, 0.26)',
              transform: 'translateY(-0.5px)',
            }}
          />

          {/* Glowing snapped X (vertical) symmetry line */}
          {guides.vX !== null && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: guides.vX,
                width: 2,
                background: '#a3e635',
                boxShadow: '0 0 12px rgba(163, 230, 53, 0.9)',
                transform: 'translateX(-1px)',
              }}
            />
          )}

          {/* Glowing snapped Y (horizontal) symmetry line */}
          {guides.hY !== null && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: guides.hY,
                height: 2,
                background: '#a3e635',
                boxShadow: '0 0 12px rgba(163, 230, 53, 0.9)',
                transform: 'translateY(-1px)',
              }}
            />
          )}
        </div>
      )}

      {/* Draggable Visualizer + Now Playing Green Glass Widget */}
      <div
        ref={playerRef}
        data-mosswood-ui="true"
        data-tour="mosswood-player"
        onPointerDown={(e) => startDrag('player', e, true)}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{
          position: 'fixed',
          ...(widgetPos.player
            ? { left: widgetPos.player.left, top: widgetPos.player.top }
            : { top: 24, left: 26 }),
          width: 'min(278px, 76vw)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: draggingKey === 'player' ? 20 : 10,
          cursor: draggingKey === 'player' ? 'grabbing' : 'default',
          touchAction: 'none',
        }}
      >
        {/* Dancing Moss-Green Bars (hidden smoothly when no song is playing) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 3,
            height: 44,
            padding: '0 6px',
            opacity: isPlaying ? 1 : 0,
            transform: isPlaying ? 'translateY(0)' : 'translateY(8px)',
            transition: 'opacity 0.28s ease, transform 0.28s ease',
            pointerEvents: 'none',
          }}
          aria-hidden="true"
        >
          {BAR_CONFIG.map((b, i) => (
            <span
              key={i}
              style={{
                flex: 1,
                height: `${Math.round(b.base * 100)}%`,
                borderRadius: 999,
                transformOrigin: '50% 100%',
                transform: isPlaying ? undefined : 'scaleY(0.22)',
                animation: isPlaying
                  ? `mwEqBounce ${b.dur}s ease-in-out ${b.delay}s infinite`
                  : 'none',
                background:
                  'linear-gradient(180deg, #bef264 0%, #4ade80 65%, #166534 100%)',
                boxShadow: isPlaying ? '0 0 8px rgba(134, 239, 172, 0.35)' : 'none',
                willChange: 'transform',
              }}
            />
          ))}
        </div>

        {/* Translucent Forest Player Card (smooth morph between playlist title & full song controls on hover) */}
        {(() => {
          const cleanPlaylistName = typeof activePlaylistName === 'string' ? activePlaylistName.trim() : '';
          const canShowPlaylist =
            ticketPrefs.playerDisplayMode !== 'song_always' &&
            Boolean(cleanPlaylistName);
          const showPlaylistView = canShowPlaylist && !playerHovered;
          return (
        <div
          onMouseEnter={() => setPlayerHovered(true)}
          onMouseLeave={() => setPlayerHovered(false)}
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            height: showPlaylistView ? 48 : 70,
            padding: '0 12px',
            borderRadius: 16,
            overflow: 'hidden',
            background: showPlaylistView ? 'rgba(8, 28, 14, 0.72)' : 'rgba(8, 28, 14, 0.8)',
            backdropFilter: 'blur(18px) saturate(140%)',
            WebkitBackdropFilter: 'blur(18px) saturate(140%)',
            border: showPlaylistView
              ? '1px solid rgba(134, 239, 172, 0.24)'
              : '1px solid rgba(163, 230, 53, 0.4)',
            boxShadow: showPlaylistView
              ? '0 14px 36px rgba(0, 0, 0, 0.45)'
              : '0 16px 40px rgba(0, 0, 0, 0.52), 0 0 18px rgba(132, 204, 22, 0.14)',
            transition:
              'height 0.36s cubic-bezier(0.22, 1, 0.36, 1), background 0.3s ease, border-color 0.3s ease, box-shadow 0.32s ease',
            willChange: 'height',
          }}
        >
          {/* Minimal centered playlist name layer */}
          {canShowPlaylist && (
            <div
              aria-hidden={!showPlaylistView}
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 18px',
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: '0.02em',
                color: '#d9f99d',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                opacity: showPlaylistView ? 1 : 0,
                transform: showPlaylistView
                  ? 'translateY(0px) scale(1)'
                  : 'translateY(-10px) scale(0.95)',
                filter: showPlaylistView ? 'blur(0px)' : 'blur(4px)',
                transition:
                  'opacity 0.24s ease, transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), filter 0.26s ease',
                pointerEvents: 'none',
                willChange: 'opacity, transform, filter',
              }}
            >
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {cleanPlaylistName}
              </span>
            </div>
          )}

          {/* Full song player layer */}
          <div
            aria-hidden={showPlaylistView}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              width: '100%',
              opacity: showPlaylistView ? 0 : 1,
              transform: showPlaylistView
                ? 'translateY(10px) scale(0.96)'
                : 'translateY(0px) scale(1)',
              filter: showPlaylistView ? 'blur(4px)' : 'blur(0px)',
              transition: showPlaylistView
                ? 'opacity 0.2s ease, transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), filter 0.24s ease'
                : 'opacity 0.28s ease 0.06s, transform 0.38s cubic-bezier(0.22, 1, 0.36, 1) 0.04s, filter 0.26s ease 0.05s',
              pointerEvents: showPlaylistView ? 'none' : 'auto',
              willChange: 'opacity, transform, filter',
            }}
          >
            <img
              src={getSafeTrackCover(currentTrack?.cover)}
              alt={currentTrack?.title || 'Now Playing'}
              onLoad={handleTrackCoverLoad}
              onError={handleTrackCoverError}
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                objectFit: 'cover',
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: '#ecfdf5',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {currentTrack?.title || 'Mosswood'}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'rgba(187, 247, 208, 0.78)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {currentTrack?.artist || 'Select a track'}
              </div>
              <div
                ref={seekBarRef}
                role="slider"
                aria-label="Seek track"
                aria-valuemin={0}
                aria-valuemax={Math.round(effectiveDuration)}
                aria-valuenow={Math.round((pct / 100) * effectiveDuration)}
                tabIndex={showPlaylistView ? -1 : 0}
                onPointerDown={handleSeekPointerDown}
                onPointerMove={handleSeekPointerMove}
                onPointerUp={handleSeekPointerUp}
                onPointerCancel={handleSeekPointerUp}
                onClick={(e) => e.stopPropagation()}
                style={{
                  marginTop: 2,
                  padding: '6px 0',
                  cursor: onSeek ? 'pointer' : 'default',
                  touchAction: 'none',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    height: 5,
                    borderRadius: 999,
                    background: 'rgba(255, 255, 255, 0.18)',
                    overflow: 'visible',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${pct}%`,
                      borderRadius: 999,
                      background: '#86efac',
                      transition: scrubPct !== null ? 'none' : 'width 0.18s linear',
                    }}
                  />
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: '50%',
                      left: `${pct}%`,
                      width: scrubPct !== null ? 11 : 0,
                      height: scrubPct !== null ? 11 : 0,
                      borderRadius: '50%',
                      background: '#d9f99d',
                      boxShadow: '0 0 8px rgba(163, 230, 53, 0.8)',
                      transform: 'translate(-50%, -50%)',
                      transition: 'width 0.12s ease, height 0.12s ease',
                      pointerEvents: 'none',
                    }}
                  />
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onPrevTrack?.(); }}
                style={iconBtnStyle}
                aria-label="Previous"
                tabIndex={showPlaylistView ? -1 : 0}
              >
                <SkipBack size={13} />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onTogglePlay?.(); }}
                style={{
                  ...iconBtnStyle,
                  width: 28,
                  height: 28,
                  background: '#a3e635',
                  color: '#052e16',
                }}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                tabIndex={showPlaylistView ? -1 : 0}
              >
                {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onNextTrack?.(); }}
                style={iconBtnStyle}
                aria-label="Next"
                tabIndex={showPlaylistView ? -1 : 0}
              >
                <SkipForward size={13} />
              </button>
            </div>
          </div>
        </div>
          );
        })()}
      </div>

      {/* Draggable Playful Clock (right-click to customize transparency, size, rotation & color) */}
      <button
        ref={clockRef}
        type="button"
        className="mw-clock-btn"
        data-mosswood-ui="true"
        data-tour="mosswood-clock"
        onContextMenu={handleClockContextMenu}
        onPointerDown={(e) => startDrag('clock', e, false)}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={() => {
          if (clockDidDragRef.current) {
            clockDidDragRef.current = false;
            return;
          }
          setIs24Hour((v) => !v);
        }}
        style={{
          position: 'fixed',
          ...(widgetPos.clock
            ? { left: widgetPos.clock.left, top: widgetPos.clock.top }
            : { top: '20%', right: '17%' }),
          background: 'transparent',
          border: 'none',
          outline: 'none',
          boxShadow: 'none',
          padding: 0,
          cursor: draggingKey === 'clock' ? 'grabbing' : 'default',
          touchAction: 'none',
          fontFamily: "'Fredoka', 'Outfit', sans-serif",
          fontSize: 'clamp(3.6rem, 8.6vw, 6.8rem)',
          fontWeight: 700,
          letterSpacing: '0.03em',
          color: clockStyle.hue === null ? '#ffffff' : `hsl(${clockStyle.hue}, 92%, 76%)`,
          opacity: clockStyle.opacity,
          transform: `scale(${clockStyle.scale}) rotate(${clockStyle.rotate}deg)`,
          transformOrigin: '50% 50%',
          fontVariantNumeric: 'tabular-nums',
          textShadow: '0 8px 26px rgba(2, 20, 8, 0.72), 0 3px 0 rgba(20, 83, 45, 0.65)',
          lineHeight: 1,
          zIndex: draggingKey === 'clock' ? 20 : 10,
        }}
      >
        {displayHour}:{displayMin}
      </button>

      {/* Frameless Draggable Right-Click Clock Style Controls (Transparency, Size, Rotation & Color) */}
      {clockMenu && (
        <div
          data-mosswood-ui="true"
          data-clock-menu="true"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={handleClockMenuPointerDown}
          onPointerMove={handleClockMenuPointerMove}
          onPointerUp={handleClockMenuPointerUp}
          onPointerCancel={handleClockMenuPointerUp}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            position: 'fixed',
            left: clockMenu.left,
            top: clockMenu.top,
            width: 244,
            padding: '4px 6px',
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
            color: '#ecfdf5',
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.9), 0 1px 2px rgba(0, 0, 0, 0.85)',
            zIndex: 30,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            cursor: clockMenuDragging ? 'grabbing' : 'default',
            touchAction: 'none',
            userSelect: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#bbf7d0' }}>
              Clock Style
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                onClick={() => setClockStyle(DEFAULT_CLOCK_STYLE)}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(134, 239, 172, 0.22)',
                  borderRadius: 999,
                  padding: '2px 9px',
                  color: '#d9f99d',
                  fontSize: 10.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setClockMenu(null)}
                aria-label="Close clock style menu"
                style={{
                  ...iconBtnStyle,
                  width: 22,
                  height: 22,
                }}
              >
                <X size={12} />
              </button>
            </div>
          </div>

          {/* Transparency */}
          <label
            onDoubleClick={(e) => {
              e.stopPropagation();
              setClockStyle((s) => ({ ...s, opacity: DEFAULT_CLOCK_STYLE.opacity }));
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 5 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#dcfce7' }}>
              <span>Transparency</span>
              <span style={{ color: '#a3e635', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {Math.round(clockStyle.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              value={Math.round(clockStyle.opacity * 100)}
              onChange={(e) => setClockStyle((s) => ({ ...s, opacity: Number(e.target.value) / 100 }))}
              className="mw-clock-slider"
              style={{
                background: `linear-gradient(90deg, rgba(163,230,53,0.18) 0%, #a3e635 ${((clockStyle.opacity * 100 - 15) / 85) * 100}%, rgba(255,255,255,0.16) ${((clockStyle.opacity * 100 - 15) / 85) * 100}%)`,
              }}
            />
          </label>

          {/* Size */}
          <label
            onDoubleClick={(e) => {
              e.stopPropagation();
              setClockStyle((s) => ({ ...s, scale: DEFAULT_CLOCK_STYLE.scale }));
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 5 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#dcfce7' }}>
              <span>Size</span>
              <span style={{ color: '#a3e635', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {Math.round(clockStyle.scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={180}
              value={Math.round(clockStyle.scale * 100)}
              onChange={(e) => setClockStyle((s) => ({ ...s, scale: Number(e.target.value) / 100 }))}
              className="mw-clock-slider"
              style={{
                background: `linear-gradient(90deg, #86efac 0%, #a3e635 ${((clockStyle.scale * 100 - 50) / 130) * 100}%, rgba(255,255,255,0.16) ${((clockStyle.scale * 100 - 50) / 130) * 100}%)`,
              }}
            />
          </label>

          {/* Rotation */}
          <label
            onDoubleClick={(e) => {
              e.stopPropagation();
              setClockStyle((s) => ({ ...s, rotate: DEFAULT_CLOCK_STYLE.rotate }));
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 5 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#dcfce7' }}>
              <span>Rotation</span>
              <span style={{ color: '#a3e635', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {clockStyle.rotate}°
              </span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={clockStyle.rotate}
              onChange={(e) => setClockStyle((s) => ({ ...s, rotate: Number(e.target.value) }))}
              className="mw-clock-slider"
              style={{
                background: `linear-gradient(90deg, rgba(163,230,53,0.4) 0%, #a3e635 ${((clockStyle.rotate + 180) / 360) * 100}%, rgba(255,255,255,0.16) ${((clockStyle.rotate + 180) / 360) * 100}%)`,
              }}
            />
          </label>

          {/* Color Hue Bar + White reset swatch */}
          <label
            onDoubleClick={(e) => {
              e.stopPropagation();
              setClockStyle((s) => ({ ...s, hue: DEFAULT_CLOCK_STYLE.hue }));
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 5 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: '#dcfce7' }}>
              <span>Color</span>
              <button
                type="button"
                onClick={() => setClockStyle((s) => ({ ...s, hue: null }))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  background: clockStyle.hue === null ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.08)',
                  border: clockStyle.hue === null ? '1px solid #fff' : '1px solid rgba(255,255,255,0.22)',
                  borderRadius: 999,
                  padding: '2px 8px',
                  fontSize: 10.5,
                  fontWeight: 600,
                  color: '#fff',
                  cursor: 'pointer',
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ffffff' }} />
                White
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              value={clockStyle.hue ?? 120}
              onChange={(e) => setClockStyle((s) => ({ ...s, hue: Number(e.target.value) }))}
              className="mw-clock-slider"
              style={{
                background:
                  'linear-gradient(90deg, hsl(0,92%,70%), hsl(60,92%,70%), hsl(120,92%,70%), hsl(180,92%,70%), hsl(240,92%,70%), hsl(300,92%,70%), hsl(360,92%,70%))',
              }}
            />
          </label>
        </div>
      )}

      {/* Mosswood Settings Panel (Widgets, Hover/Permanent mode & Audio/Tactile Settings) */}
      {settingsOpen && (
        <div
          data-mosswood-ui="true"
          data-mw-settings="true"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: 64,
            right: 24,
            width: 280,
            maxWidth: 'calc(100vw - 32px)',
            padding: '16px',
            borderRadius: 20,
            background: 'rgba(8, 28, 14, 0.88)',
            backdropFilter: 'blur(24px) saturate(150%)',
            WebkitBackdropFilter: 'blur(24px) saturate(150%)',
            border: '1px solid rgba(134, 239, 172, 0.28)',
            boxShadow: '0 22px 54px rgba(0, 0, 0, 0.58)',
            color: '#ecfdf5',
            zIndex: 35,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#bbf7d0' }}>
              Mosswood Settings
            </span>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="Close Mosswood settings"
              style={{ ...iconBtnStyle, width: 24, height: 24 }}
            >
              <X size={13} />
            </button>
          </div>

          {/* Open full Audio Equalizer / Data & Streaming / Tactile Feedback settings */}
          {onOpenAudioSettings && (
            <button
              type="button"
              onClick={() => {
                setSettingsOpen(false);
                onOpenAudioSettings();
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                padding: '9px 12px',
                borderRadius: 12,
                background: 'rgba(132, 204, 22, 0.16)',
                border: '1px solid rgba(163, 230, 53, 0.36)',
                color: '#ecfccb',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <SlidersHorizontal size={14} color="#a3e635" />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span>Audio &amp; Tactile Settings</span>
                <span style={{ fontSize: 10, color: 'rgba(217, 249, 157, 0.72)', fontWeight: 500 }}>
                  Equalizer • Data &amp; Streaming • Feedback
                </span>
              </div>
            </button>
          )}

          {/* Tick options for which ticket cards to show */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'rgba(187, 247, 208, 0.75)' }}>
              Visible Boxes
            </span>
            {[
              { key: 'weather', label: 'Weather' },
              { key: 'calc', label: 'Calculator (0–9 keys)' },
              { key: 'notes', label: 'Notes & To-Do' },
            ].map((item) => {
              const checked = Boolean(ticketPrefs.visibleCards[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    setTicketPrefs((prev) => ({
                      ...prev,
                      visibleCards: {
                        ...prev.visibleCards,
                        [item.key]: !prev.visibleCards[item.key],
                      },
                    }))
                  }
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '7px 10px',
                    borderRadius: 10,
                    border: checked
                      ? '1px solid rgba(163, 230, 53, 0.45)'
                      : '1px solid rgba(255, 255, 255, 0.12)',
                    background: checked ? 'rgba(132, 204, 22, 0.14)' : 'rgba(255, 255, 255, 0.04)',
                    color: checked ? '#ecfccb' : 'rgba(236, 253, 245, 0.65)',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 5,
                      border: checked ? '1px solid #a3e635' : '1px solid rgba(255,255,255,0.3)',
                      background: checked ? '#a3e635' : 'transparent',
                      color: '#052e16',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {checked && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Permanent vs Transparent (Hover Only) mode */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'rgba(187, 247, 208, 0.75)' }}>
              Box Visibility
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {[
                { key: 'permanent', label: 'Permanent' },
                { key: 'hover', label: 'On Hover' },
              ].map((opt) => {
                const active = ticketPrefs.visibilityMode === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setTicketPrefs((prev) => ({
                        ...prev,
                        visibilityMode: opt.key,
                      }))
                    }
                    style={{
                      padding: '7px 10px',
                      borderRadius: 10,
                      border: active
                        ? '1px solid #a3e635'
                        : '1px solid rgba(255, 255, 255, 0.14)',
                      background: active ? 'rgba(132, 204, 22, 0.24)' : 'rgba(255, 255, 255, 0.05)',
                      color: active ? '#ecfccb' : 'rgba(236, 253, 245, 0.7)',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Player card title display mode */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'rgba(187, 247, 208, 0.75)' }}>
              Player Title
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {[
                { key: 'playlist_hover', label: 'Playlist Name' },
                { key: 'song_always', label: 'Always Song' },
              ].map((opt) => {
                const active = (ticketPrefs.playerDisplayMode || 'playlist_hover') === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setTicketPrefs((prev) => ({
                        ...prev,
                        playerDisplayMode: opt.key,
                      }))
                    }
                    style={{
                      padding: '7px 10px',
                      borderRadius: 10,
                      border: active
                        ? '1px solid #a3e635'
                        : '1px solid rgba(255, 255, 255, 0.14)',
                      background: active ? 'rgba(132, 204, 22, 0.24)' : 'rgba(255, 255, 255, 0.05)',
                      color: active ? '#ecfccb' : 'rgba(236, 253, 245, 0.7)',
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <span style={{ fontSize: 10, color: 'rgba(187, 247, 208, 0.62)', lineHeight: 1.35 }}>
              Shows the current playlist at rest and reveals song details on hover, or always shows the song.
            </span>
          </div>
        </div>
      )}

      {/* Transparent Perforated Ticket Cards: Weather, Calculator & Notes/To-Do */}
      <MosswoodTicketWidgets
        onGuidesChange={setGuides}
        otherWidgetRefs={[playerRef, clockRef, dateRef]}
        visibleCards={ticketPrefs.visibleCards}
        visibilityMode={ticketPrefs.visibilityMode}
      />

      {/* Draggable Date Pill (click to open calendar • drag with X/Y symmetry axes) */}
      <button
        ref={dateRef}
        type="button"
        data-mosswood-ui="true"
        data-mw-calendar="true"
        onPointerDown={(e) => startDrag('date', e, false)}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={(e) => {
          e.stopPropagation();
          if (dateDidDragRef.current) {
            dateDidDragRef.current = false;
            return;
          }
          setCalendarOpen((v) => !v);
        }}
        style={{
          position: 'fixed',
          ...(widgetPos.date
            ? { left: widgetPos.date.left, top: widgetPos.date.top }
            : { bottom: 24, right: 92 }),
          padding: '9px 14px',
          borderRadius: 14,
          background: calendarOpen ? 'rgba(132, 204, 22, 0.24)' : 'rgba(8, 28, 14, 0.72)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: calendarOpen
            ? '1px solid rgba(163, 230, 53, 0.6)'
            : '1px solid rgba(134, 239, 172, 0.22)',
          color: '#dcfce7',
          fontSize: 12,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          zIndex: draggingKey === 'date' ? 20 : 12,
          cursor: draggingKey === 'date' ? 'grabbing' : 'default',
          touchAction: 'none',
        }}
      >
        <span style={{ color: '#a3e635', fontWeight: 700 }}>{dayLabel}</span>
        <span style={{ opacity: 0.45 }}>•</span>
        <span>{dateLabel}</span>
      </button>

      {/* Matching Frosted Forest-Glass Calendar Popover */}
      {calendarOpen && (() => {
        const year = calViewDate.getFullYear();
        const month = calViewDate.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const monthTitle = calViewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        const cells = [
          ...Array.from({ length: firstDay }, () => null),
          ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
        ];

        // Position near the date pill, safely clamped inside viewport
        const pillRect = dateRef.current?.getBoundingClientRect();
        const calW = 264;
        const calH = 278;
        const pad = 12;
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
        const rawLeft = pillRect ? pillRect.right - calW : vw - calW - 24;
        const rawTop = pillRect
          ? pillRect.top > calH + 18
            ? pillRect.top - calH - 10
            : pillRect.bottom + 10
          : vh - calH - 72;
        const left = Math.min(Math.max(pad, rawLeft), Math.max(pad, vw - calW - pad));
        const top = Math.min(Math.max(pad, rawTop), Math.max(pad, vh - calH - pad));

        const isToday = (day) =>
          day === now.getDate() && month === now.getMonth() && year === now.getFullYear();

        return (
          <div
            data-mosswood-ui="true"
            data-mw-calendar="true"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left,
              top,
              width: calW,
              padding: '14px 14px 12px',
              borderRadius: 18,
              background: 'rgba(8, 28, 14, 0.88)',
              backdropFilter: 'blur(24px) saturate(150%)',
              WebkitBackdropFilter: 'blur(24px) saturate(150%)',
              border: '1px solid rgba(134, 239, 172, 0.28)',
              boxShadow: '0 22px 54px rgba(0, 0, 0, 0.58)',
              color: '#ecfdf5',
              zIndex: 32,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#d9f99d' }}>
                {monthTitle}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  onClick={() => setCalViewDate(new Date(year, month - 1, 1))}
                  aria-label="Previous month"
                  style={iconBtnStyle}
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setCalViewDate(new Date(now.getFullYear(), now.getMonth(), 1))}
                  style={{
                    background: 'rgba(132, 204, 22, 0.16)',
                    border: '1px solid rgba(163, 230, 53, 0.35)',
                    borderRadius: 999,
                    padding: '2px 8px',
                    fontSize: 10,
                    fontWeight: 700,
                    color: '#d9f99d',
                    cursor: 'pointer',
                  }}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setCalViewDate(new Date(year, month + 1, 1))}
                  aria-label="Next month"
                  style={iconBtnStyle}
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                <span key={d} style={{ fontSize: 10, fontWeight: 700, color: 'rgba(187, 247, 208, 0.65)', paddingBottom: 2 }}>
                  {d}
                </span>
              ))}
              {cells.map((day, idx) => (
                <span
                  key={idx}
                  style={{
                    height: 28,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 8,
                    fontSize: 11.5,
                    fontWeight: day && isToday(day) ? 800 : 500,
                    background: day && isToday(day) ? '#a3e635' : 'transparent',
                    color: day
                      ? isToday(day)
                        ? '#052e16'
                        : '#ecfdf5'
                      : 'transparent',
                    boxShadow: day && isToday(day) ? '0 0 12px rgba(163, 230, 53, 0.5)' : 'none',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {day ?? ''}
                </span>
              ))}
            </div>
          </div>
        );
      })()}
      {/* Steaming Coffee Cup Button in Bottom-Right Corner */}
      {onOpenCoffeeModal && (
        <button
          type="button"
          data-mosswood-ui="true"
          className={`corner-coffee-cup-btn ${isCoffeeOpen ? 'cup-active' : ''} ${isAdmin ? 'admin-coffee-cup' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpenCoffeeModal();
          }}
          aria-label={isAdmin ? 'Coffee Earnings & Received Ledger' : 'Buy me a coffee'}
          style={{
            position: 'fixed',
            bottom: 18,
            right: 20,
            zIndex: 14,
          }}
        >
          <div className="realistic-cup-container">
            <div className="cup-smoke-stream" aria-hidden="true">
              <span className="cup-smoke-wisp wisp-1"></span>
              <span className="cup-smoke-wisp wisp-2"></span>
              <span className="cup-smoke-wisp wisp-3"></span>
              <span className="cup-smoke-wisp wisp-4"></span>
            </div>
            <img
              src="/assets/images/coffee_cup_real.jpg"
              alt="Steaming Coffee Cup"
              className="borderless-coffee-img"
            />
          </div>
        </button>
      )}
    </div>
  );
}

const pillBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '8px 13px',
  borderRadius: 999,
  background: 'rgba(8, 28, 14, 0.72)',
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
  border: '1px solid rgba(134, 239, 172, 0.25)',
  color: '#dcfce7',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
};

const iconBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 24,
  height: 24,
  borderRadius: '50%',
  background: 'rgba(255, 255, 255, 0.08)',
  border: 'none',
  color: '#ecfdf5',
  cursor: 'pointer',
  padding: 0,
};
