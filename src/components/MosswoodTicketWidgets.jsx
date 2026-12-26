import React, { useState, useEffect, useCallback } from 'react';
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
} from 'lucide-react';

const TODOS_KEY = 'musicly_mosswood_todos_v1';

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

export default function MosswoodTicketWidgets() {
  /* ---------------- Live Weather ---------------- */
  const [weather, setWeather] = useState({
    loading: true,
    temp: null,
    code: 0,
    humidity: null,
    wind: null,
    city: 'Local',
  });

  const fetchWeather = useCallback(async () => {
    setWeather((prev) => ({ ...prev, loading: true }));
    const loadForCoords = async (lat, lon, cityLabel) => {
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
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => loadForCoords(pos.coords.latitude, pos.coords.longitude, 'Here'),
        () => loadForCoords(22.5726, 88.3639, 'Kolkata'),
        { timeout: 5000 }
      );
    } else {
      loadForCoords(22.5726, 88.3639, 'Kolkata');
    }
  }, []);

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  /* ---------------- Calculator ---------------- */
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState('0');

  const handleCalcKey = (key) => {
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
      const val = safeEvaluate(calcExpr || calcResult);
      if (val !== null) {
        setCalcResult(val);
        setCalcExpr(val);
      } else {
        setCalcResult('Err');
      }
      return;
    }
    setCalcExpr((prev) => (prev.length < 18 ? prev + key : prev));
  };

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

  return (
    <div
      data-mosswood-ui="true"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className="mosswood-ticket-strip"
      style={{
        position: 'fixed',
        bottom: 24,
        left: 24,
        display: 'flex',
        alignItems: 'stretch',
        gap: 12,
        maxWidth: 'calc(100vw - 180px)',
        overflowX: 'auto',
        overflowY: 'visible',
        paddingBottom: 2,
        zIndex: 11,
        scrollbarWidth: 'none',
      }}
    >
      <style>{`
        .mosswood-ticket-strip::-webkit-scrollbar { display: none; }
        .mw-todo-scroll::-webkit-scrollbar { width: 3px; }
        .mw-todo-scroll::-webkit-scrollbar-thumb {
          background: rgba(216, 180, 254, 0.35);
          border-radius: 999px;
        }
        .mw-ticket-card {
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease;
        }
        .mw-ticket-card:hover {
          transform: translateY(-2px);
        }
        .mw-calc-btn:hover {
          background: rgba(254, 240, 138, 0.22) !important;
        }
        .mw-calc-btn:active {
          transform: scale(0.94);
        }
      `}</style>

      {/* Card 1: Current Weather (Translucent Emerald-Teal Ticket) */}
      <div
        className="mw-ticket-card"
        style={{
          ...baseCardStyle,
          background:
            'linear-gradient(145deg, rgba(16, 185, 129, 0.24) 0%, rgba(6, 78, 59, 0.38) 100%)',
          border: '1px solid rgba(110, 231, 183, 0.34)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: '#a7f3d0',
            }}
          >
            Weather • {weather.city}
          </span>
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
        </div>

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
      </div>

      {/* Card 2: Mini Calculator (Translucent Warm Amber Ticket) */}
      <div
        className="mw-ticket-card"
        style={{
          ...baseCardStyle,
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

      {/* Card 3: Notes / To-Do List (Translucent Lavender-Violet Ticket) */}
      <div
        className="mw-ticket-card"
        style={{
          ...baseCardStyle,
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
    </div>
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
