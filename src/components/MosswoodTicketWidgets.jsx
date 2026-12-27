import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Cloud,
  Sun,
  CloudRain,
  CloudSnow,
  CloudLightning,
  Wind,
  Droplets,
  RefreshCw,
  Plus,
  Trash2,
  Check,
  Delete,
  MapPin,
  Navigation,
} from 'lucide-react';

const TODOS_KEY = 'musicly_mosswood_todos_v1';
const TICKET_POS_KEY = 'musicly_mosswood_ticket_pos_v1';
const WEATHER_MODE_KEY = 'musicly_mosswood_weather_mode_v1';

function loadWeatherMode() {
  try {
    const v = localStorage.getItem(WEATHER_MODE_KEY);
    return v === 'live' || v === 'auto' ? v : null;
  } catch {
    return null;
  }
}

function clampTicketPos(pos, width = 204, height = 152) {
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

function loadTicketPositions() {
  try {
    const raw = localStorage.getItem(TICKET_POS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out = {};
    const w = clampTicketPos(parsed.weather, 204, 152);
    const c = clampTicketPos(parsed.calc, 196, 152);
    const n = clampTicketPos(parsed.notes, 222, 152);
    if (w) out.weather = w;
    if (c) out.calc = c;
    if (n) out.notes = n;
    return out;
  } catch {
    return {};
  }
}

function saveTicketPositions(next) {
  try {
    localStorage.setItem(TICKET_POS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

function loadTodos() {
  try {
    const raw = localStorage.getItem(TODOS_KEY);
    if (!raw) {
      return [
        { id: 1, text: 'Chill & enjoy the music', done: false },
        { id: 2, text: 'Try double-clicking the frog', done: false },
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function describeWeatherCode(code) {
  if (code === 0) return { label: 'Clear Sky', Icon: Sun };
  if (code <= 3) return { label: 'Partly Cloudy', Icon: Cloud };
  if (code <= 48) return { label: 'Misty', Icon: Cloud };
  if (code <= 67) return { label: 'Rainy', Icon: CloudRain };
  if (code <= 77) return { label: 'Snowy', Icon: CloudSnow };
  if (code <= 82) return { label: 'Showers', Icon: CloudRain };
  return { label: 'Stormy', Icon: CloudLightning };
}

/** Safe arithmetic evaluator supporting +, -, *, / without eval() */
function safeEvaluate(expr) {
  const sanitized = expr.replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!sanitized || !/^[0-9+\-*/.() ]+$/.test(sanitized)) return null;
  try {
    const tokens = sanitized.match(/(\d+\.?\d*|\.\d+|[+\-*/()])/g);
    if (!tokens) return null;
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parsePrimary = () => {
      const tok = peek();
      if (tok === '(') {
        consume();
        const val = parseExpr();
        if (peek() === ')') consume();
        return val;
      }
      if (tok === '-') {
        consume();
        return -parsePrimary();
      }
      if (tok === '+') {
        consume();
        return parsePrimary();
      }
      const num = parseFloat(consume());
      return Number.isFinite(num) ? num : NaN;
    };

    const parseTerm = () => {
      let left = parsePrimary();
      while (peek() === '*' || peek() === '/') {
        const op = consume();
        const right = parsePrimary();
        if (op === '*') left *= right;
        else left = right === 0 ? NaN : left / right;
      }
      return left;
    };

    const parseExpr = () => {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = consume();
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const result = parseExpr();
    if (!Number.isFinite(result) || pos !== tokens.length) return null;
    return Number(result.toFixed(6)).toString();
  } catch {
    return null;
  }
}

/** True transparent perforated-notch ticket card mask (matches the scalloped left/right bites) */
const ticketMaskStyle = {
  WebkitMaskImage:
    'radial-gradient(circle 7px at 0% 24%, transparent 0, transparent 6.5px, #000 7px), radial-gradient(circle 7px at 0% 76%, transparent 0, transparent 6.5px, #000 7px), radial-gradient(circle 7px at 100% 24%, transparent 0, transparent 6.5px, #000 7px), radial-gradient(circle 7px at 100% 76%, transparent 0, transparent 6.5px, #000 7px)',
  WebkitMaskComposite: 'destination-in',
  maskImage:
    'radial-gradient(circle 7px at 0% 24%, transparent 0, transparent 6.5px, #000 7px), radial-gradient(circle 7px at 0% 76%, transparent 0, transparent 6.5px, #000 7px), radial-gradient(circle 7px at 100% 24%, transparent 0, transparent 6.5px, #000 7px), radial-gradient(circle 7px at 100% 76%, transparent 0, transparent 6.5px, #000 7px)',
  maskComposite: 'intersect',
};

const baseCardStyle = {
  ...ticketMaskStyle,
  position: 'relative',
  width: 204,
  height: 152,
  flexShrink: 0,
  borderRadius: 18,
  padding: '13px 16px',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  backdropFilter: 'blur(20px) saturate(145%)',
  WebkitBackdropFilter: 'blur(20px) saturate(145%)',
  boxShadow: '0 14px 32px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
  color: '#f0fdf4',
  boxSizing: 'border-box',
  overflow: 'hidden',
};

export default function MosswoodTicketWidgets({
  onGuidesChange,
  otherWidgetRefs = [],
  visibleCards = { weather: true, calc: true, notes: true },
  visibilityMode = 'permanent', // 'permanent' | 'hover'
}) {
  /* ---------------- Draggable Positions + Symmetry Guides ---------------- */
  const [ticketPos, setTicketPos] = useState(() => loadTicketPositions());
  const [draggingId, setDraggingId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const dragRef = useRef(null);
  const weatherRef = useRef(null);
  const calcRef = useRef(null);
  const notesRef = useRef(null);

  // Always persist exact ticket card positions whenever moved or adjusted
  useEffect(() => {
    saveTicketPositions(ticketPos);
  }, [ticketPos]);

  const lastTicketViewportRef = useRef({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  });

  useEffect(() => {
    const rescaleTickets = () => {
      const newW = window.innerWidth;
      const newH = window.innerHeight;
      const oldW = lastTicketViewportRef.current.w;
      const oldH = lastTicketViewportRef.current.h;
      if (newW === oldW && newH === oldH) return;

      const scaleCard = (pos, el, fallbackW, fallbackH) => {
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

      setTicketPos((prev) => {
        const next = {};
        if (prev.weather) next.weather = scaleCard(prev.weather, weatherRef.current, 204, 152);
        if (prev.calc) next.calc = scaleCard(prev.calc, calcRef.current, 196, 152);
        if (prev.notes) next.notes = scaleCard(prev.notes, notesRef.current, 222, 152);
        return next;
      });

      lastTicketViewportRef.current = { w: newW, h: newH };
    };

    window.addEventListener('resize', rescaleTickets);
    document.addEventListener('fullscreenchange', rescaleTickets);
    return () => {
      window.removeEventListener('resize', rescaleTickets);
      document.removeEventListener('fullscreenchange', rescaleTickets);
    };
  }, []);

  const startCardDrag = useCallback((id, e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('button, input, textarea, a')) return;
    e.stopPropagation();

    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();

    // Collect snap target rects: other ticket cards + player/clock from parent
    const cardRefs = { weather: weatherRef, calc: calcRef, notes: notesRef };
    const otherRects = [];
    for (const [k, r] of Object.entries(cardRefs)) {
      if (k !== id && r.current) otherRects.push(r.current.getBoundingClientRect());
    }
    for (const r of otherWidgetRefs) {
      if (r?.current) otherRects.push(r.current.getBoundingClientRect());
    }

    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      lastSafeLeft: rect.left,
      lastSafeTop: rect.top,
      width: rect.width,
      height: rect.height,
      otherRects,
      moved: false,
    };
    setDraggingId(id);
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  }, [otherWidgetRefs]);

  const moveCardDrag = useCallback((e) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (!st.moved && Math.hypot(dx, dy) > 4) {
      st.moved = true;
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

    const xCandidates = [{ target: vw / 2, actual: myCx, offset: -st.width / 2 }];
    const yCandidates = [{ target: vh / 2, actual: myCy, offset: -st.height / 2 }];

    for (const o of st.otherRects) {
      const oCx = o.left + o.width / 2;
      const oCy = o.top + o.height / 2;
      xCandidates.push(
        { target: vw - oCx, actual: myCx, offset: -st.width / 2 },
        { target: oCx, actual: myCx, offset: -st.width / 2 },
        { target: o.left, actual: left, offset: 0 },
        { target: o.right, actual: left + st.width, offset: -st.width }
      );
      yCandidates.push(
        { target: vh - oCy, actual: myCy, offset: -st.height / 2 },
        { target: oCy, actual: myCy, offset: -st.height / 2 },
        { target: o.top, actual: top, offset: 0 },
        { target: o.bottom, actual: top + st.height, offset: -st.height }
      );
    }

    let snappedX = null;
    let bestX = SNAP + 1;
    for (const c of xCandidates) {
      const diff = Math.abs(c.actual - c.target);
      if (diff <= SNAP && diff < bestX) {
        bestX = diff;
        snappedX = c;
      }
    }
    if (snappedX) left = Math.min(maxLeft, Math.max(pad, snappedX.target + snappedX.offset));

    let snappedY = null;
    let bestY = SNAP + 1;
    for (const c of yCandidates) {
      const diff = Math.abs(c.actual - c.target);
      if (diff <= SNAP && diff < bestY) {
        bestY = diff;
        snappedY = c;
      }
    }
    if (snappedY) top = Math.min(maxTop, Math.max(pad, snappedY.target + snappedY.offset));

    // Prevent dragging/dropping on top of any existing box (slide cleanly along its edge)
    const GAP = 8;
    const collidesAt = (candLeft, candTop) =>
      st.otherRects.some(
        (o) =>
          candLeft < o.right + GAP &&
          candLeft + st.width + GAP > o.left &&
          candTop < o.bottom + GAP &&
          candTop + st.height + GAP > o.top
      );

    if (collidesAt(left, top)) {
      if (!collidesAt(left, st.lastSafeTop)) {
        top = st.lastSafeTop;
      } else if (!collidesAt(st.lastSafeLeft, top)) {
        left = st.lastSafeLeft;
      } else {
        left = st.lastSafeLeft;
        top = st.lastSafeTop;
      }
    } else {
      st.lastSafeLeft = left;
      st.lastSafeTop = top;
    }

    onGuidesChange?.({
      vX: snappedX ? snappedX.target : null,
      hY: snappedY ? snappedY.target : null,
      cx: left + st.width / 2,
      cy: top + st.height / 2,
    });

    setTicketPos((prev) => ({
      ...prev,
      [st.id]: { left, top },
    }));
  }, [onGuidesChange]);

  const endCardDrag = useCallback((e) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragRef.current = null;
    setDraggingId(null);
    onGuidesChange?.(null);
    if (st.moved) {
      setTicketPos((prev) => {
        saveTicketPositions(prev);
        return prev;
      });
    }
  }, [onGuidesChange]);

  /* ---------------- Live Weather (Live GPS vs Nearby Auto choice) ---------------- */
  const [weatherMode, setWeatherMode] = useState(() => loadWeatherMode());
  const [showLocationPicker, setShowLocationPicker] = useState(() => !loadWeatherMode());
  const [weather, setWeather] = useState({
    loading: false,
    temp: null,
    code: 0,
    humidity: null,
    wind: null,
    city: 'Choose',
  });

  const loadForCoords = useCallback(async (lat, lon, cityLabel) => {
    try {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`
      );
      const data = await res.json();
      const cur = data?.current;
      if (!cur) throw new Error('no weather data');
      setWeather({
        loading: false,
        temp: Math.round(cur.temperature_2m),
        code: cur.weather_code ?? 0,
        humidity: Math.round(cur.relative_humidity_2m ?? 0),
        wind: Math.round(cur.wind_speed_10m ?? 0),
        city: cityLabel,
      });
    } catch {
      setWeather({
        loading: false,
        temp: 24,
        code: 1,
        humidity: 58,
        wind: 8,
        city: cityLabel,
      });
    }
  }, []);

  const fetchNearbyAuto = useCallback(async () => {
    setWeather((prev) => ({ ...prev, loading: true, city: 'Finding...' }));
    try {
      const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
      const data = await res.json();
      const lat = parseFloat(data?.latitude);
      const lon = parseFloat(data?.longitude);
      const city = data?.city || data?.region || 'Nearby';
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        await loadForCoords(lat, lon, city);
        return;
      }
    } catch {
      // fall through to default nearby city
    }
    await loadForCoords(22.5726, 88.3639, 'Kolkata');
  }, [loadForCoords]);

  const fetchWeather = useCallback(async (modeOverride) => {
    const mode = modeOverride ?? weatherMode;
    if (!mode) return;
    setWeather((prev) => ({ ...prev, loading: true }));

    if (mode === 'live' && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          await loadForCoords(pos.coords.latitude, pos.coords.longitude, 'Live');
        },
        () => {
          // User denied or unavailable -> smoothly fall back to nearby IP city
          fetchNearbyAuto();
        },
        { timeout: 6000 }
      );
      return;
    }

    await fetchNearbyAuto();
  }, [weatherMode, loadForCoords, fetchNearbyAuto]);

  const chooseWeatherMode = useCallback((mode) => {
    setWeatherMode(mode);
    setShowLocationPicker(false);
    try {
      localStorage.setItem(WEATHER_MODE_KEY, mode);
    } catch {
      // ignore storage errors
    }
    fetchWeather(mode);
  }, [fetchWeather]);

  useEffect(() => {
    if (weatherMode) {
      fetchWeather(weatherMode);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- Calculator ---------------- */
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('0');
  const [calcPeek, setCalcPeek] = useState(false);
  const calcPeekTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (calcPeekTimerRef.current) clearTimeout(calcPeekTimerRef.current);
    };
  }, []);

  const triggerCalcPeek = useCallback(() => {
    setCalcPeek(true);
    if (calcPeekTimerRef.current) clearTimeout(calcPeekTimerRef.current);
    calcPeekTimerRef.current = setTimeout(() => {
      setCalcPeek(false);
      calcPeekTimerRef.current = null;
    }, 2800);
  }, []);

  const handleCalcKey = useCallback((key) => {
    triggerCalcPeek();
    if (key === 'C') {
      setCalcExpr('');
      setCalcResult('0');
      return;
    }
    if (key === 'DEL') {
      setCalcExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '=') {
      setCalcExpr((prevExpr) => {
        const val = safeEvaluate(prevExpr || calcResult);
        if (val !== null) {
          setCalcResult(val);
          return val;
        }
        setCalcResult('Err');
        return prevExpr;
      });
      return;
    }
    setCalcExpr((prev) => (prev.length < 18 ? prev + key : prev));
  }, [calcResult, triggerCalcPeek]);

  // Route number keys (0-9) and math operators exclusively to the Calculator when enabled
  useEffect(() => {
    if (!visibleCards.calc) return;
    const onKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;

      const k = e.key;
      if (/^[0-9]$/.test(k) || k === '.' || k === '+' || k === '-') {
        e.preventDefault();
        e.stopPropagation();
        handleCalcKey(k);
      } else if (k === '*') {
        e.preventDefault();
        e.stopPropagation();
        handleCalcKey('×');
      } else if (k === '/') {
        e.preventDefault();
        e.stopPropagation();
        handleCalcKey('÷');
      } else if (k === 'Enter' || k === '=') {
        e.preventDefault();
        e.stopPropagation();
        handleCalcKey('=');
      } else if (k === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        handleCalcKey('DEL');
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [visibleCards.calc, handleCalcKey]);

  /* ---------------- Notes / To-Do List ---------------- */
  const [todos, setTodos] = useState(() => loadTodos());
  const [draft, setDraft] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(TODOS_KEY, JSON.stringify(todos));
    } catch {
      // ignore storage errors
    }
  }, [todos]);

  const addTodo = (e) => {
    e?.preventDefault();
    e?.stopPropagation();
    const text = draft.trim();
    if (!text) return;
    setTodos((prev) => [{ id: Date.now(), text, done: false }, ...prev]);
    setDraft('');
  };

  const toggleTodo = (id) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
  };

  const removeTodo = (id) => {
    setTodos((prev) => prev.filter((t) => t.id !== id));
  };

  const { label: wxLabel, Icon: WxIcon } = describeWeatherCode(weather.code);

  // Compute slide-in-from-edge transform when visibilityMode === 'hover' and card sits near left/right edge
  const getEdgeRevealStyle = (id, width, defaultLeft) => {
    const isShown =
      visibilityMode !== 'hover' ||
      hoveredId === id ||
      draggingId === id ||
      (id === 'calc' && calcPeek);

    const saved = ticketPos[id];
    const leftPx = saved ? saved.left : defaultLeft;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const EDGE_THRESHOLD = 110;
    const nearLeft = leftPx <= EDGE_THRESHOLD;
    const nearRight = vw - (leftPx + width) <= EDGE_THRESHOLD;

    let hiddenTransform = 'translateX(0)';
    if (nearLeft) hiddenTransform = 'translateX(-58%)';
    else if (nearRight) hiddenTransform = 'translateX(58%)';

    return {
      opacity: isShown ? 1 : 0.04,
      transform: isShown ? 'translateX(0)' : hiddenTransform,
      transition:
        draggingId === id
          ? 'none'
          : 'opacity 0.28s ease, transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)',
    };
  };

  return (
    <>
      <style>{`
        .mw-todo-scroll::-webkit-scrollbar { width: 3px; }
        .mw-todo-scroll::-webkit-scrollbar-thumb {
          background: rgba(216, 180, 254, 0.35);
          border-radius: 999px;
        }
        .mw-calc-btn:hover {
          background: rgba(254, 240, 138, 0.22) !important;
        }
        .mw-calc-btn:active {
          transform: scale(0.94);
        }
      `}</style>

      {/* Card 1: Current Weather (Translucent Emerald-Teal Ticket) */}
      {visibleCards.weather && (
      <div
        ref={weatherRef}
        data-mosswood-ui="true"
        data-mosswood-ticket="true"
        data-tour="mosswood-tickets"
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setHoveredId('weather')}
        onMouseLeave={() => setHoveredId((prev) => (prev === 'weather' ? null : prev))}
        onPointerDown={(e) => startCardDrag('weather', e)}
        onPointerMove={moveCardDrag}
        onPointerUp={endCardDrag}
        onPointerCancel={endCardDrag}
        style={{
          ...baseCardStyle,
          position: 'fixed',
          ...(ticketPos.weather
            ? { left: ticketPos.weather.left, top: ticketPos.weather.top }
            : { bottom: 24, left: 24 }),
          zIndex: draggingId === 'weather' ? 20 : 11,
          cursor: draggingId === 'weather' ? 'grabbing' : 'default',
          touchAction: 'none',
          ...getEdgeRevealStyle('weather', 204, 24),
          background:
            'linear-gradient(145deg, rgba(16, 185, 129, 0.24) 0%, rgba(6, 78, 59, 0.38) 100%)',
          border: '1px solid rgba(110, 231, 183, 0.34)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: '#a7f3d0',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {showLocationPicker ? 'Weather Location' : `Weather • ${weather.city}`}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowLocationPicker((v) => !v);
              }}
              aria-label="Change location mode"
              title="Choose Live GPS or Nearby Auto"
              style={{
                background: showLocationPicker ? 'rgba(167, 243, 208, 0.28)' : 'rgba(255,255,255,0.1)',
                border: 'none',
                borderRadius: '50%',
                width: 22,
                height: 22,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#d1fae5',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <MapPin size={11} />
            </button>
            {!showLocationPicker && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fetchWeather();
                }}
                aria-label="Refresh weather"
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  borderRadius: '50%',
                  width: 22,
                  height: 22,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#d1fae5',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <RefreshCw size={11} style={{ animation: weather.loading ? 'spin 0.8s linear infinite' : 'none' }} />
              </button>
            )}
          </div>
        </div>

        {showLocationPicker ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4, flex: 1, justifyContent: 'center' }}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                chooseWeatherMode('live');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                padding: '7px 10px',
                borderRadius: 10,
                border: weatherMode === 'live'
                  ? '1px solid rgba(110, 231, 183, 0.7)'
                  : '1px solid rgba(167, 243, 208, 0.25)',
                background: weatherMode === 'live'
                  ? 'rgba(16, 185, 129, 0.34)'
                  : 'rgba(0, 0, 0, 0.24)',
                color: '#ecfdf5',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <Navigation size={12} />
              <span>Use Live Location</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                chooseWeatherMode('auto');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                padding: '7px 10px',
                borderRadius: 10,
                border: weatherMode === 'auto'
                  ? '1px solid rgba(110, 231, 183, 0.7)'
                  : '1px solid rgba(167, 243, 208, 0.25)',
                background: weatherMode === 'auto'
                  ? 'rgba(16, 185, 129, 0.34)'
                  : 'rgba(0, 0, 0, 0.24)',
                color: '#ecfdf5',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <MapPin size={12} />
              <span>Nearby Place (Auto)</span>
            </button>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
              <div>
                <div
                  style={{
                    fontFamily: "'Fredoka', 'Outfit', sans-serif",
                    fontSize: 38,
                    fontWeight: 700,
                    lineHeight: 1,
                    color: '#ecfdf5',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {weather.temp !== null ? `${weather.temp}°` : '--°'}
                </div>
                <div style={{ fontSize: 11.5, color: 'rgba(209, 250, 229, 0.88)', marginTop: 3 }}>
                  {wxLabel}
                </div>
              </div>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: '50%',
                  background: 'rgba(167, 243, 208, 0.2)',
                  border: '1px solid rgba(167, 243, 208, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#d1fae5',
                }}
              >
                <WxIcon size={22} />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={weatherPillStyle}>
                <Droplets size={10} />
                {weather.humidity !== null ? `${weather.humidity}%` : '--'}
              </span>
              <span style={weatherPillStyle}>
                <Wind size={10} />
                {weather.wind !== null ? `${weather.wind} km/h` : '--'}
              </span>
            </div>
          </>
        )}
      </div>
      )}

      {/* Card 2: Mini Calculator (Translucent Warm Amber Ticket) */}
      {visibleCards.calc && (
      <div
        ref={calcRef}
        data-mosswood-ui="true"
        data-mosswood-ticket="true"
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setHoveredId('calc')}
        onMouseLeave={() => setHoveredId((prev) => (prev === 'calc' ? null : prev))}
        onPointerDown={(e) => startCardDrag('calc', e)}
        onPointerMove={moveCardDrag}
        onPointerUp={endCardDrag}
        onPointerCancel={endCardDrag}
        style={{
          ...baseCardStyle,
          position: 'fixed',
          ...(ticketPos.calc
            ? { left: ticketPos.calc.left, top: ticketPos.calc.top }
            : { bottom: 24, left: 240 }),
          zIndex: draggingId === 'calc' ? 20 : 11,
          cursor: draggingId === 'calc' ? 'grabbing' : 'default',
          touchAction: 'none',
          ...getEdgeRevealStyle('calc', 196, 240),
          width: 196,
          background:
            'linear-gradient(145deg, rgba(251, 191, 36, 0.22) 0%, rgba(120, 53, 15, 0.34) 100%)',
          border: '1px solid rgba(253, 224, 71, 0.32)',
          padding: '10px 14px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(0, 0, 0, 0.24)',
            borderRadius: 9,
            padding: '4px 8px',
            marginBottom: 6,
            border: '1px solid rgba(254, 240, 138, 0.16)',
          }}
        >
          <span
            style={{
              fontSize: 10,
              color: 'rgba(254, 240, 138, 0.72)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: 68,
            }}
          >
            {calcExpr || 'Calc'}
          </span>
          <span
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 14,
              fontWeight: 700,
              color: '#fef9c3',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {calcExpr ? (safeEvaluate(calcExpr) ?? calcResult) : calcResult}
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 4,
            flex: 1,
          }}
        >
          {['C', 'DEL', '÷', '×', '7', '8', '9', '-', '4', '5', '6', '+', '1', '2', '3', '=', '0', '.'].map((k) => {
            const isOp = ['÷', '×', '-', '+', '='].includes(k);
            const isZero = k === '0';
            const isEq = k === '=';
            return (
              <button
                key={k}
                type="button"
                className="mw-calc-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCalcKey(k);
                }}
                style={{
                  gridColumn: isZero ? 'span 2' : 'span 1',
                  gridRow: isEq ? 'span 2' : 'span 1',
                  border: 'none',
                  borderRadius: 7,
                  background: isEq
                    ? 'rgba(250, 204, 21, 0.42)'
                    : isOp
                    ? 'rgba(254, 240, 138, 0.16)'
                    : 'rgba(255, 255, 255, 0.1)',
                  color: '#fef9c3',
                  fontSize: k === 'DEL' ? 10 : 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                  transition: 'background 0.14s ease, transform 0.08s ease',
                }}
              >
                {k === 'DEL' ? <Delete size={12} /> : k}
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* Card 3: Notes / To-Do List (Translucent Lavender-Violet Ticket) */}
      {visibleCards.notes && (
      <div
        ref={notesRef}
        data-mosswood-ui="true"
        data-mosswood-ticket="true"
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setHoveredId('notes')}
        onMouseLeave={() => setHoveredId((prev) => (prev === 'notes' ? null : prev))}
        onPointerDown={(e) => startCardDrag('notes', e)}
        onPointerMove={moveCardDrag}
        onPointerUp={endCardDrag}
        onPointerCancel={endCardDrag}
        style={{
          ...baseCardStyle,
          position: 'fixed',
          ...(ticketPos.notes
            ? { left: ticketPos.notes.left, top: ticketPos.notes.top }
            : { bottom: 24, left: 448 }),
          zIndex: draggingId === 'notes' ? 20 : 11,
          cursor: draggingId === 'notes' ? 'grabbing' : 'default',
          touchAction: 'none',
          ...getEdgeRevealStyle('notes', 222, 448),
          width: 222,
          background:
            'linear-gradient(145deg, rgba(192, 132, 252, 0.24) 0%, rgba(59, 7, 100, 0.36) 100%)',
          border: '1px solid rgba(216, 180, 254, 0.34)',
          padding: '11px 14px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 6,
          }}
        >
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: '#e9d5ff',
            }}
          >
            Notes &amp; To-Do
          </span>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: 999,
              background: 'rgba(233, 213, 255, 0.18)',
              color: '#f3e8ff',
            }}
          >
            {todos.filter((t) => !t.done).length} left
          </span>
        </div>

        <div
          className="mw-todo-scroll"
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            paddingRight: 2,
          }}
        >
          {todos.length === 0 ? (
            <div style={{ fontSize: 11, color: 'rgba(233, 213, 255, 0.6)', padding: '6px 0' }}>
              All clear — add a note below
            </div>
          ) : (
            todos.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '3px 6px',
                  borderRadius: 7,
                  background: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleTodo(item.id);
                  }}
                  aria-label="Toggle task"
                  style={{
                    width: 15,
                    height: 15,
                    borderRadius: 4,
                    border: '1px solid rgba(233, 213, 255, 0.5)',
                    background: item.done ? 'rgba(192, 132, 252, 0.7)' : 'transparent',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0,
                    flexShrink: 0,
                  }}
                >
                  {item.done && <Check size={10} strokeWidth={3} />}
                </button>
                <span
                  style={{
                    flex: 1,
                    fontSize: 11,
                    color: item.done ? 'rgba(233, 213, 255, 0.5)' : '#faf5ff',
                    textDecoration: item.done ? 'line-through' : 'none',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {item.text}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeTodo(item.id);
                  }}
                  aria-label="Delete task"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'rgba(233, 213, 255, 0.6)',
                    cursor: 'pointer',
                    padding: 0,
                    display: 'inline-flex',
                  }}
                >
                  <Trash2 size={11} />
                </button>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={addTodo}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            marginTop: 6,
          }}
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="Add note..."
            style={{
              flex: 1,
              minWidth: 0,
              background: 'rgba(0, 0, 0, 0.24)',
              border: '1px solid rgba(233, 213, 255, 0.24)',
              borderRadius: 7,
              padding: '4px 8px',
              color: '#faf5ff',
              fontSize: 11,
              outline: 'none',
            }}
          />
          <button
            type="submit"
            aria-label="Add note"
            style={{
              width: 24,
              height: 24,
              borderRadius: 7,
              border: 'none',
              background: 'rgba(216, 180, 254, 0.32)',
              color: '#faf5ff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
              flexShrink: 0,
            }}
          >
            <Plus size={13} />
          </button>
        </form>
      </div>
      )}
    </>
  );
}

const weatherPillStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '3px 8px',
  borderRadius: 999,
  background: 'rgba(0, 0, 0, 0.26)',
  border: '1px solid rgba(167, 243, 208, 0.22)',
  color: '#d1fae5',
  fontSize: 10.5,
  fontWeight: 600,
};
