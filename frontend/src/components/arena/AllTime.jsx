import { useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { PlayIcon } from '@phosphor-icons/react';
import { useStore } from '../../store/useStore';
import { triggerHaptic } from '../../utils/haptics';
import { METALS, daysBetween } from '../../utils/gymEngine';
import { moments, nextUp } from '../../utils/gymJourney';
import Medal from './Medal';

const C = 160;
const INNER = 62;
const OUTER = 152;
const SHOWN = 12; // three years of rings; older seasons come into view when picked below
const point = (r, turn) => { const a = turn * 2 * Math.PI - Math.PI / 2; return [C + r * Math.cos(a), C + r * Math.sin(a)].map((n) => n.toFixed(2)); };
const niceDate = (d, year = false) => new Date(`${d}T00:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
const ringColor = (tier) => METALS[Math.max(1, tier)].tones[1];
const turnOf = (s, date) => daysBetween(s.start, date) / s.length;

/** A lifetime of training as growth rings: one ring a season, one notch a gym day. A new season adds a ring and takes nothing away. */
function Rings({ gym, seasons, picked, onPick }) {
  const light = useStore((s) => s.theme) === 'light';
  const still = useReducedMotion();
  const svg = useRef(null);
  const index = seasons.findIndex((s) => s.key === picked.key);
  const from = Math.max(0, Math.min(index, seasons.length - SHOWN));
  const shown = seasons.slice(from, from + SHOWN);
  const step = Math.min(26, (OUTER - INNER) / shown.length);
  const width = step * 0.72;
  const inner = OUTER - step * shown.length;
  const radius = (i) => inner + step * (i + 0.5);

  const choose = (e) => {
    const box = svg.current.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 320 - C;
    const y = ((e.clientY - box.top) / box.height) * 320 - C;
    const r = Math.hypot(x, y);
    if (r < inner - 8 || r > OUTER + 14) return;
    const s = shown[Math.max(0, Math.min(shown.length - 1, Math.floor((r - inner) / step)))];
    const day = (((Math.atan2(y, x) + Math.PI / 2) / (2 * Math.PI) + 1) % 1) * s.length;
    // the nearest gym day on that ring, when there is one close to the finger
    let near = null; let gap = 6;
    for (const d of s.days) { const g = Math.abs(daysBetween(s.start, d.date) + 0.5 - day); if (g < gap) { gap = g; near = d; } }
    if (s.key !== picked.key || near?.date !== picked.day?.date) { triggerHaptic('light'); onPick({ key: s.key, day: near }); }
  };
  const move = (by) => {
    const all = seasons.flatMap((s) => s.days.map((day) => ({ key: s.key, day })));
    const now = picked.day ? all.findIndex((x) => x.day.date === picked.day.date) : by > 0 ? -1 : all.length;
    const next = all[Math.max(0, Math.min(all.length - 1, now + by))];
    if (next) onPick(next);
  };

  return (
    <svg ref={svg} viewBox="0 0 320 320" role="slider" tabIndex={0} aria-label="Your training rings" aria-valuemin={1} aria-valuemax={gym.total} aria-valuenow={picked.day ? gym.days.findIndex((d) => d.date === picked.day.date) + 1 : gym.total}
      aria-valuetext={picked.day ? `${niceDate(picked.day.date, true)}, ${picked.day.focus}` : `${gym.total} gym days`}
      className="block w-full max-w-[330px] mx-auto cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400" style={{ touchAction: 'pan-y' }}
      onKeyDown={(e) => { const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (by) { e.preventDefault(); move(by); } }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); choose(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) choose(e); }}>
      {shown.map((s, i) => {
        const r = radius(i);
        const on = s.key === picked.key;
        const half = 0.36 / s.length;
        const d = s.days.map((x) => { const t = turnOf(s, x.date) + 0.5 / s.length; return `M${point(r, t - half).join(' ')}A${r} ${r} 0 0 1 ${point(r, t + half).join(' ')}`; }).join('');
        return (
          <motion.g key={s.key} initial={still ? false : { opacity: 0, scale: 0.86 }} animate={{ opacity: on ? 1 : 0.5, scale: 1 }} transition={{ duration: 0.5, delay: still ? 0 : i * 0.06 }} style={{ transformOrigin: '160px 160px', transformBox: 'view-box' }}>
            <circle cx={C} cy={C} r={r} fill="none" strokeWidth={width} stroke={light ? 'rgba(80,60,140,0.09)' : 'rgba(255,255,255,0.06)'} />
            <path d={d} fill="none" strokeWidth={width} stroke={ringColor(s.tier)} />
            {on && <circle cx={C} cy={C} r={r + width / 2 + 1.5} fill="none" strokeWidth="1" stroke={light ? 'rgba(60,40,110,0.5)' : 'rgba(255,255,255,0.5)'} />}
            {on && picked.day && (() => { const t = turnOf(s, picked.day.date) + 0.5 / s.length; const [x1, y1] = point(r - width / 2 - 2, t); const [x2, y2] = point(r + width / 2 + 2, t); return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ff8a3c" strokeWidth="5" strokeLinecap="round" />; })()}
          </motion.g>
        );
      })}
      <text x={C} y={C + 4} textAnchor="middle" className="font-display" fontSize="44" fontWeight="600" fill={light ? '#1b1330' : '#fff'}>{gym.total}</text>
      <text x={C} y={C + 24} textAnchor="middle" fontSize="13" fill={light ? '#5d5672' : '#a1a1aa'}>{gym.total === 1 ? 'gym day' : 'gym days'}</text>
    </svg>
  );
}

/** What never resets: a ring for every season, the days worth remembering, and the lifetime marks ahead. */
export default function AllTime({ gym, onPlay }) {
  const seasons = gym.seasons;
  const [picked, setPicked] = useState(() => ({ key: seasons[seasons.length - 1]?.key, day: null }));
  const [more, setMore] = useState(false);
  const story = useMemo(() => moments(gym), [gym]);
  const ahead = useMemo(() => nextUp(gym), [gym]);
  if (!gym.total) return <p className="py-10 text-center text-[13.5px] leading-relaxed text-zinc-400">Every gym day carves a notch here, and every season adds a ring.<br />They stay for good.</p>;
  const s = seasons.find((x) => x.key === picked.key) || seasons[seasons.length - 1];
  const { day } = picked;
  const hours = gym.totalMinutes / 60;
  const open = (date) => { triggerHaptic('light'); const home = seasons.find((x) => date >= x.start && date <= x.end); setPicked({ key: home.key, day: home.days.find((d) => d.date === date) }); document.getElementById('gym-rings')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };

  return (
    <div>
      <div id="gym-rings"><Rings gym={gym} seasons={seasons} picked={{ key: s.key, day }} onPick={setPicked} /></div>

      <div className="mt-4 min-h-[68px] p-3 rounded-[20px] bg-white/[0.06] flex items-center gap-3.5" aria-live="polite">
        <Medal tier={s.tier} size={40} />
        <div className="flex-1 min-w-0">
          <p className="text-[14.5px] font-semibold text-white leading-snug">{day ? day.focus : `${s.label} ${s.year}`}</p>
          <p className="mt-0.5 text-[12.5px] text-zinc-400 tabular-nums">{day ? [niceDate(day.date, true), day.minutes && `${day.minutes} min`].filter(Boolean).join(', ') : `${METALS[s.tier].label} body, ${s.total} gym ${s.total === 1 ? 'day' : 'days'}${s.now ? ' so far' : ''}`}</p>
        </div>
        <button type="button" aria-label={`Replay ${s.label} ${s.year}`} onClick={() => onPlay(s)} className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform" style={{ background: '#ff8a3c', color: '#1d0d02' }}><PlayIcon weight="fill" size={17} /></button>
      </div>
      {seasons.length > 1 ? (
        <div className="mt-3 -mx-5 px-5 flex gap-2 overflow-x-auto no-scrollbar" role="group" aria-label="Seasons">
          {[...seasons].reverse().map((x) => (
            <button key={x.key} type="button" aria-pressed={x.key === s.key} onClick={() => { triggerHaptic('light'); setPicked({ key: x.key, day: null }); }}
              className={`h-10 pl-2 pr-3.5 rounded-full flex items-center gap-2 shrink-0 text-[12.5px] font-medium cursor-pointer transition-colors ${x.key === s.key ? 'bg-white/[0.16] text-white' : 'bg-white/[0.05] text-zinc-400'}`}><Medal tier={x.tier} size={20} />{x.label} {x.year}</button>
          ))}
        </div>
      ) : <p className="mt-3 text-center text-[12.5px] text-zinc-400">Slide around the ring to revisit a workout. Your next season adds a new one.</p>}

      <h4 className="mt-7 font-display text-[18px] font-semibold text-white">Within reach</h4>
      <ul className="mt-3 space-y-4">
        {ahead.map((m) => (
          <li key={m.key}>
            <p className="flex items-baseline justify-between gap-3"><span className="text-[14px] font-medium text-zinc-200">{m.label}</span><span className="text-[12.5px] text-zinc-400 tabular-nums">{m.left} to go</span></p>
            <div className="mt-2 h-2 rounded-full bg-white/[0.08] overflow-hidden"><motion.div className="h-full rounded-full" initial={{ width: 0 }} whileInView={{ width: `${m.pct}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} style={{ background: 'linear-gradient(90deg,#f07a26,#f2c14e)' }} /></div>
          </li>
        ))}
      </ul>

      <div className="mt-7 flex items-baseline justify-between"><h4 className="font-display text-[18px] font-semibold text-white">Your story</h4>{hours >= 1 && <span className="text-[12.5px] text-zinc-400 tabular-nums">{Math.round(hours).toLocaleString('en-IN')} hours trained</span>}</div>
      <ol className="mt-1 divide-y divide-white/[0.07]">
        {(more ? story : story.slice(0, 4)).map((m) => (
          <li key={m.key}>
            <button type="button" onClick={() => open(m.date)} className="w-full py-3 flex items-center gap-3.5 text-left cursor-pointer">
              <span className="w-[52px] shrink-0 text-[12.5px] leading-tight text-zinc-400 tabular-nums">{niceDate(m.date)}<span className="block text-[11.5px] text-zinc-500">{m.date.slice(0, 4)}</span></span>
              <span className="flex-1 min-w-0"><span className="block text-[14.5px] font-semibold text-white">{m.title}</span><span className="block mt-0.5 text-[12.5px] leading-snug text-zinc-400">{m.text}</span></span>
              {m.tier != null && <Medal tier={m.tier} size={26} />}
            </button>
          </li>
        ))}
      </ol>
      {story.length > 4 && <button type="button" aria-expanded={more} onClick={() => { triggerHaptic('light'); setMore((v) => !v); }} className="w-full h-11 text-[13px] font-medium text-zinc-300 cursor-pointer">{more ? 'Show less' : `Show all ${story.length}`}</button>}
    </div>
  );
}
