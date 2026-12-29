// One control per measure on the "about you" step: a number wheel for age, a standing tape for height,
// a bathroom-scale dial for current weight and a track with the healthy range for the target.
import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Minus, Plus } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';

const round1 = (n) => Math.round(n * 10) / 10;

function useValue({ value, min, max, step, onChange }) {
  const current = Number(value);
  const limit = (n) => Math.min(max, Math.max(min, round1(n)));
  const set = (n) => {
    const next = limit(Math.round(n / step) * step);
    if (next !== current) { triggerHaptic('light'); onChange(next); }
  };
  return { current, set, bump: (d) => set(current + d * step), typed: (n) => onChange(limit(n)) };
}

/** Pointer handlers that turn a drag along one axis into steps of the value. */
function useDrag(api, { axis = 'x', px, step, direction = -1 }) {
  const start = useRef(null);
  const read = (e) => (axis === 'x' ? e.clientX : e.clientY);
  return {
    onPointerDown: (e) => { start.current = { at: read(e), value: api.current }; e.currentTarget.setPointerCapture?.(e.pointerId); },
    onPointerMove: (e) => { if (start.current) api.set(start.current.value + direction * ((read(e) - start.current.at) / px) * step); },
    onPointerUp: () => { start.current = null; },
    onPointerCancel: () => { start.current = null; },
    onKeyDown: (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); api.bump(1); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); api.bump(-1); }
    },
  };
}

const slider = (label, api, min, max) => ({ role: 'slider', tabIndex: 0, 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max, 'aria-valuenow': api.current });
const roundButton = 'w-10 h-10 shrink-0 rounded-full border border-white/10 bg-white/[0.05] flex items-center justify-center text-white cursor-pointer active:scale-90 transition-transform';

/** The big number, which can be typed, with − and + beside it. */
function Readout({ label, unit, api }) {
  const [draft, setDraft] = useState(null);
  const commit = () => { const n = parseFloat(draft); if (Number.isFinite(n)) api.typed(n); setDraft(null); };
  return (
    <div className="flex items-center justify-between w-full">
      <button type="button" className={roundButton} onClick={() => api.bump(-1)} aria-label={`Lower ${label}`}><Minus size={17} /></button>
      <div className="flex items-baseline gap-1">
        <input inputMode="decimal" aria-label={label} value={draft ?? api.current}
          onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ''))}
          onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
          className="w-28 bg-transparent text-center font-display text-[40px] leading-none font-bold text-white tabular-nums focus:outline-none" />
        <span className="w-7 text-[13px] text-zinc-500">{unit}</span>
      </div>
      <button type="button" className={roundButton} onClick={() => api.bump(1)} aria-label={`Raise ${label}`}><Plus size={17} /></button>
    </div>
  );
}

export function AgeWheel({ value, min = 16, max = 95, onChange }) {
  const api = useValue({ value, min, max, step: 1, onChange });
  const drag = useDrag(api, { px: 22, step: 1 });
  const around = [-3, -2, -1, 0, 1, 2, 3].map((d) => ({ d, n: api.current + d })).filter((x) => x.n >= min && x.n <= max);
  return (
    <div className="flex flex-col items-center gap-2">
      <div {...drag} {...slider('Age', api, min, max)} className="relative w-full h-[104px] cursor-ew-resize select-none focus:outline-none overflow-hidden" style={{ touchAction: 'pan-y' }}>
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[84px] h-[88px] rounded-[26px] bg-violet-500/15 border border-violet-400/50" />
        {around.map(({ d, n }) => (
          <motion.span key={n} className="absolute left-1/2 top-1/2 w-16 -ml-8 -mt-6 h-12 flex items-center justify-center font-display text-[42px] font-bold text-white tabular-nums"
            initial={{ x: d * 62, opacity: 0 }} animate={{ x: d * (Math.abs(d) > 0 ? 58 : 0) + (d ? Math.sign(d) * 10 : 0), scale: d ? Math.max(0.36, 0.68 - Math.abs(d) * 0.1) : 1, opacity: d ? Math.max(0.12, 0.6 - Math.abs(d) * 0.15) : 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 40 }}>{n}</motion.span>
        ))}
      </div>
      <p className="text-[12px] text-zinc-500">years · swipe the wheel</p>
      <div className="flex gap-3">
        <button type="button" className={roundButton} onClick={() => api.bump(-1)} aria-label="Lower age"><Minus size={17} /></button>
        <button type="button" className={roundButton} onClick={() => api.bump(1)} aria-label="Raise age"><Plus size={17} /></button>
      </div>
    </div>
  );
}

export function HeightTape({ value, min = 120, max = 225, onChange }) {
  const api = useValue({ value, min, max, step: 1, onChange });
  const drag = useDrag(api, { axis: 'y', px: 7, step: 1, direction: 1 });
  const ticks = [];
  for (let n = api.current - 14; n <= api.current + 14; n += 1) if (n >= min && n <= max) ticks.push(n);
  const feet = Math.floor(api.current / 30.48);
  const inches = Math.round(api.current / 2.54 - feet * 12);
  const scale = 0.55 + ((api.current - min) / (max - min)) * 0.45;
  return (
    <div className="flex items-stretch gap-3 h-[176px]">
      <div className="flex-1 flex flex-col items-center justify-center gap-2">
        <div className="flex items-baseline gap-1">
          <span className="font-display text-[44px] leading-none font-bold text-white tabular-nums">{api.current}</span>
          <span className="text-[13px] text-zinc-500">cm</span>
        </div>
        <p className="text-[12.5px] text-zinc-400 tabular-nums">{inches === 12 ? feet + 1 : feet} ft {inches === 12 ? 0 : inches} in</p>
        <div className="flex gap-3 mt-1">
          <button type="button" className={roundButton} onClick={() => api.bump(-1)} aria-label="Lower height"><Minus size={17} /></button>
          <button type="button" className={roundButton} onClick={() => api.bump(1)} aria-label="Raise height"><Plus size={17} /></button>
        </div>
      </div>
      <div className="w-16 flex items-end justify-center" aria-hidden="true">
        <motion.svg viewBox="0 0 40 120" className="h-full origin-bottom" animate={{ scaleY: scale, scaleX: 0.8 + scale * 0.2 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
          <defs><linearGradient id="ob-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a78bfa" /><stop offset="1" stopColor="#d946ef" stopOpacity="0.35" /></linearGradient></defs>
          <circle cx="20" cy="12" r="10" fill="url(#ob-body)" />
          <path d="M20 26c10 0 15 6 15 16v22c0 5-7 5-7 0V46h-2v68c0 6-9 6-9 0V80h-2v34c0 6-9 6-9 0V46h-2v18c0 5-7 5-7 0V42c0-10 5-16 23-16z" fill="url(#ob-body)" />
        </motion.svg>
      </div>
      <div {...drag} {...slider('Height', api, min, max)} className="relative w-[84px] cursor-ns-resize select-none rounded-2xl bg-white/[0.04] overflow-hidden focus:outline-none" style={{ touchAction: 'none' }}>
        <div className="absolute inset-0" style={{ maskImage: 'linear-gradient(transparent, #000 25%, #000 75%, transparent)', WebkitMaskImage: 'linear-gradient(transparent, #000 25%, #000 75%, transparent)' }}>
          {ticks.map((n) => (
            <div key={n} className="absolute left-3 right-2 flex items-center gap-1.5 -translate-y-1/2" style={{ top: `calc(50% - ${(n - api.current) * 7}px)` }}>
              <span className={`h-px bg-white ${n % 10 === 0 ? 'w-7 opacity-60' : n % 5 === 0 ? 'w-5 opacity-40' : 'w-3 opacity-20'}`} />
              {n % 10 === 0 && <span className="text-[10px] text-zinc-500 tabular-nums">{n}</span>}
            </div>
          ))}
        </div>
        <span className="absolute left-1.5 right-1.5 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-violet-500 shadow-[0_0_14px_rgba(139,92,246,0.9)]" />
      </div>
    </div>
  );
}

export function WeightDial({ value, min = 35, max = 220, onChange }) {
  const api = useValue({ value, min, max, step: 0.5, onChange });
  const drag = useDrag(api, { px: 9, step: 0.5 });
  const ticks = [];
  const index = Math.round(api.current * 2);
  for (let n = index - 26; n <= index + 26; n += 1) if (n / 2 >= min && n / 2 <= max) ticks.push(n);
  const R = 132; const CX = 160; const CY = 150;
  const point = (deg, r) => [CX + r * Math.sin((deg * Math.PI) / 180), CY - r * Math.cos((deg * Math.PI) / 180)];
  return (
    <div className="flex flex-col items-center">
      <div {...drag} {...slider('Current weight', api, min, max)} className="w-full cursor-ew-resize select-none focus:outline-none" style={{ touchAction: 'pan-y' }}>
        <svg viewBox="0 0 320 112" className="w-full">
          <path d={`M ${point(-62, R)} A ${R} ${R} 0 0 1 ${point(62, R)}`} fill="none" stroke="#8b5cf6" strokeOpacity="0.25" strokeWidth="26" strokeLinecap="round" />
          {ticks.map((n) => {
            const deg = (n - api.current * 2) * 2.6;
            if (Math.abs(deg) > 62) return null;
            const major = n % 10 === 0;
            const [x1, y1] = point(deg, R + (major ? 11 : 6));
            const [x2, y2] = point(deg, R - (major ? 11 : 6));
            const [tx, ty] = point(deg, R - 24);
            return (
              <g key={n} className="text-white" opacity={1 - Math.abs(deg) / 80}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={major ? 1.6 : 1} strokeOpacity={major ? 0.8 : 0.35} />
                {major && <text x={tx} y={ty + 3} textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity="0.55">{n / 2}</text>}
              </g>
            );
          })}
          <path d={`M ${CX - 7} 2 L ${CX + 7} 2 L ${CX} 34 Z`} fill="#8b5cf6" />
        </svg>
      </div>
      <div className="-mt-4 w-full"><Readout label="Current weight" unit="kg" api={api} /></div>
    </div>
  );
}

export function TargetTrack({ value, current, heightCm, min = 35, max = 220, onChange }) {
  const api = useValue({ value, min, max, step: 0.5, onChange });
  const bar = useRef(null);
  const dragging = useRef(false);
  const m2 = (Number(heightCm) / 100) ** 2;
  const low = round1(18.5 * m2); const high = round1(24.9 * m2);
  // The track is fixed while dragging: it depends on the current weight and height, not on the target
  const from = Math.max(min, Math.floor(Math.min(low, current) - 8));
  const to = Math.min(max, Math.ceil(Math.max(high, current) + 8));
  const at = (n) => `${Math.min(100, Math.max(0, ((n - from) / (to - from)) * 100))}%`;
  const move = (e) => {
    if (!dragging.current) return;
    const r = bar.current.getBoundingClientRect();
    api.set(from + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * (to - from));
  };
  const bmi = round1(api.current / m2);
  const band = bmi < 18.5 ? 'below the healthy range' : bmi < 25 ? 'in the healthy range' : 'above the healthy range';
  const diff = round1(api.current - current);
  return (
    <div className="flex flex-col items-center gap-1.5">
      <Readout label="Target weight" unit="kg" api={api} />
      <div ref={bar} {...slider('Target weight', api, from, to)} onKeyDown={(e) => { if (e.key === 'ArrowRight') api.bump(1); if (e.key === 'ArrowLeft') api.bump(-1); }}
        onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); move(e); }} onPointerMove={move}
        onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}
        className="relative w-full h-14 cursor-pointer select-none focus:outline-none" style={{ touchAction: 'pan-y' }}>
        <span className="absolute left-0 right-0 top-6 h-2 rounded-full bg-white/10" />
        <span className="absolute top-6 h-2 rounded-full bg-emerald-500/50" style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }} />
        <span className="absolute top-6 h-2 rounded-full bg-violet-500" style={{ left: at(Math.min(current, api.current)), width: `calc(${at(Math.max(current, api.current))} - ${at(Math.min(current, api.current))})` }} />
        <span className="absolute top-4 w-0.5 h-6 -ml-px bg-white/60 rounded-full" style={{ left: at(current) }} />
        <span className="absolute top-0 -translate-x-1/2 text-[9.5px] text-zinc-500 whitespace-nowrap" style={{ left: at(current) }}>now {current}</span>
        <span className="absolute top-[14px] w-7 h-7 -ml-3.5 rounded-full bg-violet-500 border-[3px] border-white shadow-[0_4px_16px_rgba(139,92,246,0.9)]" style={{ left: at(api.current) }} />
        <span className="absolute top-11 -translate-x-1/2 text-[9.5px] text-emerald-300 whitespace-nowrap" style={{ left: `calc((${at(low)} + ${at(high)}) / 2)` }}>healthy {Math.round(low)}–{Math.round(high)} kg</span>
      </div>
      <p className="text-[12px] text-zinc-400 text-center tabular-nums">{diff > 0 ? '+' : ''}{diff} kg · BMI {bmi}, {band}</p>
    </div>
  );
}
