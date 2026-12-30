import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { Beef, Brain, Check, ChevronDown, ChevronRight, Droplets, Flame, Footprints, HeartPulse, Salad, Shield } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { logWaterOffline } from '../../utils/offlineStore';
import { triggerHaptic } from '../../utils/haptics';
import { playCelebrationChime, playWaterDropSound } from '../../utils/audio';
import { ARM, HEAD, LEG, MIRROR, TORSO, mirrorD } from '../../utils/bodyShapes';
import { PARTS, PART_KEYS, STAGES, THALI_SLOTS } from '../../utils/levelEngine';
import { Bar, Panel, Pill } from './kit';

const SEEN_KEY = 'wellora_level_seen';
const SCENE_H = 316;

const both = (el) => [null, MIRROR].map((t) => <g key={t || 'left'} transform={t || undefined}>{el}</g>);

// Where each body part sits on the figure
const ART = {
  brain: <ellipse cx="50" cy="12.5" rx="7.6" ry="6" />,
  heart: <path d="M54.6 58.4C52.4 55.8 56 52.8 57.6 55.2C59.4 52.8 63.4 55.8 60.8 58.8L57.6 63.4Z" />,
  kidneys: both(<path d="M38.4 77Q34.8 81 38.2 88Q42.4 87 42 82Q41.4 77.6 38.4 77Z" />),
  gut: <path d="M44 84Q43 94 48 99.4Q50 101 52 99.4Q57 94 56 84Q50 79.5 44 84Z" />,
  muscles: both(<>
    <path d="M33.6 45Q42 42 49 47L49 51Q41 56 33.2 53Z" />
    <ellipse cx="26.6" cy="47" rx="4.6" ry="6.4" />
    <ellipse cx="23.2" cy="64" rx="3.6" ry="10" transform="rotate(8 23.2 64)" />
    <ellipse cx="41.6" cy="132" rx="6.6" ry="22" />
    <ellipse cx="42.6" cy="182" rx="3.9" ry="13" />
  </>),
};
const DRAW_ORDER = ['muscles', 'kidneys', 'gut', 'heart', 'brain'];

/** The user's body: every part starts as a faint outline and glows brighter as its own level rises. */
function LivingBody({ parts, selected, onSelect, light }) {
  const skin = light ? '70,52,130' : '255,255,255';
  const outline = [HEAD, TORSO, ARM, mirrorD(ARM), LEG, mirrorD(LEG)];
  return (
    <svg viewBox="8 -2 84 218" className="w-[104px] h-[268px] overflow-visible" role="img" aria-label="Your body, lit up by what you log">
      <g fill={`rgba(${skin},0.05)`} stroke={`rgba(${skin},0.3)`} strokeWidth="1" strokeLinejoin="round">
        <path d="M45.4 24.5L54.6 24.5L55.4 32.5Q50 35 44.6 32.5Z" />
        {outline.map((d) => <path key={d} d={d} />)}
      </g>
      {DRAW_ORDER.map((k) => {
        const { level, pct } = parts[k];
        const strength = Math.min(1, (level - 1 + pct / 100) / 8); // fully bright by level 9
        const isSel = selected === k;
        return (
          <g key={k} fill={PARTS[k].color} onClick={() => onSelect(k)} className="cursor-pointer"
            style={{
              opacity: selected && !isSel ? 0.14 : 0.22 + 0.78 * (isSel ? Math.max(strength, 0.6) : strength),
              filter: isSel || strength > 0.12 ? `drop-shadow(0 0 ${isSel ? 5 : 1 + strength * 5}px ${PARTS[k].color})` : undefined,
              transition: 'opacity .5s',
            }}>
            {ART[k]}
          </g>
        );
      })}
    </svg>
  );
}

// Each world circles the body at the height of the part it stands for, starting on alternate sides
const ORBS = {
  brain: { y: 40, angle: 14, icon: Brain },
  heart: { y: 92, angle: 166, icon: HeartPulse },
  kidneys: { y: 148, angle: 14, icon: Droplets },
  gut: { y: 200, angle: 166, icon: Salad },
  muscles: { y: 254, angle: 14, icon: Beef },
};
const RING = 2 * Math.PI * 23;
const rad = (deg) => (deg * Math.PI) / 180;

/** One world: tap it to see what feeds it. It passes behind the body as the scene turns. */
function Orb({ k, part, spin, radius, selected, dimmed, onPick, still }) {
  const { y, angle, icon: Icon } = ORBS[k];
  const { color, label } = PARTS[k];
  const x = useTransform(spin, (s) => Math.cos(rad(angle + s)) * radius);
  const top = useTransform(spin, (s) => Math.sin(rad(angle + s)) * 14);
  const scale = useTransform(spin, (s) => 0.9 + Math.sin(rad(angle + s)) * 0.14);
  const zIndex = useTransform(spin, (s) => (Math.sin(rad(angle + s)) < 0 ? 5 : 20));
  const opacity = useTransform(spin, (s) => (Math.sin(rad(angle + s)) < 0 ? 0.45 : 1));
  return (
    <motion.div className="absolute left-1/2" style={{ top: y, x, y: top, scale, zIndex, opacity, marginLeft: -36, marginTop: -30 }}>
      <button type="button" onClick={() => onPick(k)} aria-pressed={selected} aria-label={`${label}, level ${part.level}`}
        className={`w-[72px] flex flex-col items-center cursor-pointer transition-opacity duration-300 ${dimmed ? 'opacity-40' : ''}`}>
        <span className={`relative w-[52px] h-[52px] ${still ? '' : 'arena-float'}`} style={{ animationDelay: `${-y / 40}s` }}>
          <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="26" cy="26" r="23" fill={`${color}${selected ? '40' : '1f'}`} stroke="rgba(150,140,180,0.25)" strokeWidth="2.5" />
            <circle cx="26" cy="26" r="23" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={RING}
              strokeDashoffset={RING * (1 - Math.max(0.02, Math.min(1, part.pct / 100)))} style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.16,1,.3,1)', filter: selected ? `drop-shadow(0 0 5px ${color})` : undefined }} />
          </svg>
          <Icon size={19} strokeWidth={1.9} className="absolute inset-0 m-auto" style={{ color }} />
        </span>
        <span className="mt-1 text-[11px] leading-none font-medium text-zinc-300 whitespace-nowrap">{label} <b className="font-semibold text-white tabular-nums">{part.level}</b></span>
      </button>
    </motion.div>
  );
}

/** Your light: the body, five worlds around it, and a sky that fills up as you go from Spark to Universe. */
function Scene({ data, selected, onPick, light }) {
  const box = useRef(null);
  const [width, setWidth] = useState(353);
  const still = useReducedMotion();
  const spin = useMotionValue(0);
  const start = useRef(0);
  const dragged = useRef(false);
  const { stage } = data;

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const stars = useMemo(() => Array.from({ length: 14 + stage.index * 9 }, (_, i) => {
    const r = (n) => { const v = Math.sin((i + 1) * n) * 43758.5453; return v - Math.floor(v); };
    return { x: r(12.9) * 100, y: r(78.2) * 100, s: 0.8 + r(37.7) * 1.5, o: 0.15 + r(93.9) * 0.5 };
  }), [stage.index]);

  const radius = Math.min(170, width / 2 - 46);
  const pick = (k) => { if (!dragged.current) onPick(k); };

  return (
    <motion.div ref={box} className="relative touch-pan-y cursor-grab active:cursor-grabbing" style={{ height: SCENE_H }}
      onPanStart={() => { spin.stop(); start.current = spin.get(); dragged.current = true; }}
      onPan={(_, i) => spin.set(start.current - (i.offset.x / radius) * 70)}
      onPanEnd={(_, i) => {
        // settles with the worlds at the sides again, further round after a harder flick
        const from = Math.round(start.current / 180);
        const moved = spin.get() - from * 180 - i.velocity.x * 0.12;
        const turns = Math.sign(moved) * Math.max(Math.abs(moved) > 30 ? 1 : 0, Math.round(Math.abs(moved) / 180));
        animate(spin, (from + turns) * 180, { type: 'spring', stiffness: 60, damping: 15 });
        triggerHaptic('light');
        setTimeout(() => { dragged.current = false; }, 60);
      }}>
      <div aria-hidden="true" className="absolute inset-0">
        <div className="absolute left-1/2 top-[44%] w-[300px] h-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(circle, ${stage.color}${light ? '38' : '33'}, transparent 66%)`, transition: 'background 1s' }} />
        {!light && stars.map((s, i) => <span key={i} className="absolute rounded-full bg-white" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, opacity: s.o }} />)}
        <svg className="absolute inset-0 w-full h-full" fill="none">
          {PART_KEYS.map((k) => <ellipse key={k} cx="50%" cy={ORBS[k].y - 4} rx={radius} ry="14" stroke={selected === k ? PARTS[k].color : 'rgba(150,140,190,0.16)'} strokeOpacity={selected === k ? 0.55 : 1} style={{ transition: 'stroke .3s' }} />)}
        </svg>
      </div>
      <div className="absolute inset-0 flex justify-center pt-5 z-10 pointer-events-none"><div className="pointer-events-auto h-fit"><LivingBody parts={data.parts} selected={selected} onSelect={pick} light={light} /></div></div>
      {PART_KEYS.map((k) => <Orb key={k} k={k} part={data.parts[k]} spin={spin} radius={radius} selected={selected === k} dimmed={selected && selected !== k} onPick={pick} still={still} />)}
    </motion.div>
  );
}

/** What feeds the chosen world today, with the shortest way to do it. */
function Feed({ k, part, day, date, isToday, onTab }) {
  const navigate = useNavigate();
  const { color, label } = PARTS[k];
  const next = THALI_SLOTS.find((s) => !day.slots.has(s));
  const water = (ml) => { triggerHaptic('medium'); playWaterDropSound(); logWaterOffline(ml, 'water', date); };
  const food = (slot) => { triggerHaptic('light'); navigate('/search', slot ? { state: { slot } } : undefined); };
  return (
    <div className="px-5 pb-5">
      <div className="flex items-baseline justify-between">
        <h3 className="text-[15px] font-semibold text-white">{label} <span className="font-normal text-zinc-500">level {part.level}</span></h3>
        <span className="text-[12px] text-zinc-500 tabular-nums">{Math.max(1, Math.ceil(part.toNext)).toLocaleString('en-IN')} XP to {part.level + 1}</span>
      </div>
      <div className="mt-3 space-y-3">
        {part.tasks.map((t) => (
          <div key={t.label}>
            <div className="flex items-center justify-between gap-3 text-[12.5px]">
              <span className="text-zinc-300">{t.label}</span>
              <span className="flex items-center gap-2 tabular-nums"><span className="text-zinc-500">{t.text}</span>
                <span className={`font-semibold flex items-center gap-0.5 ${t.done ? 'text-emerald-400' : 'text-zinc-400'}`}>{t.done && <Check size={12} strokeWidth={3} />}{t.done ? '' : 'up to '}+{t.xp}</span></span>
            </div>
            <Bar className="mt-1.5 h-1" pct={t.pct} color={color} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {k === 'kidneys' && [250, 500].map((ml) => <Pill key={ml} onClick={() => water(ml)}><Droplets size={13} style={{ color }} />Add {ml} ml</Pill>)}
        {k === 'brain' && next && <Pill onClick={() => food(next)}>Log {next}<ChevronRight size={13} className="text-zinc-500" /></Pill>}
        {(k === 'gut' || k === 'muscles') && <Pill onClick={() => food()}>Log food<ChevronRight size={13} className="text-zinc-500" /></Pill>}
        {k === 'muscles' && <Pill onClick={() => onTab('gym')}>Open Gym<ChevronRight size={13} className="text-zinc-500" /></Pill>}
        {k === 'heart' && isToday && <Pill onClick={() => onTab('walk')}><Footprints size={13} style={{ color }} />Start a walk</Pill>}
      </div>
    </div>
  );
}

/** Every stage, from Spark to Universe, with the user's place on it. */
function Path({ stage, level }) {
  const here = useRef(null);
  useEffect(() => { const el = here.current; if (el) el.parentElement.scrollLeft = el.offsetLeft - 60; }, []);
  return (
    <div className="relative flex overflow-x-auto no-scrollbar px-5 pt-1 pb-4">
      {STAGES.map((s, i) => {
        const got = i <= stage.index;
        return (
          <div key={s.name} ref={i === stage.index ? here : undefined} className="relative shrink-0 w-[72px] flex flex-col items-center text-center">
            {i > 0 && <span className="absolute top-[15px] right-1/2 w-full h-px" style={{ background: got ? s.color : 'rgba(150,140,180,0.25)' }} />}
            <span className="relative w-[31px] h-[31px] rounded-full flex items-center justify-center" style={{ background: got ? `radial-gradient(circle at 38% 32%, #fff, ${s.color} 58%)` : 'rgba(130,125,150,0.28)', boxShadow: i === stage.index ? `0 0 14px ${s.color}` : undefined }} />
            <span className={`mt-1.5 text-[12px] ${i === stage.index ? 'text-white font-semibold' : got ? 'text-zinc-300' : 'text-zinc-500'}`}>{s.name}</span>
            <span className="text-[10.5px] text-zinc-500 tabular-nums">{level >= s.from ? 'Reached' : `Level ${s.from}`}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function LevelCard({ data, date, isToday, streak, shields, onTab }) {
  const light = useStore((s) => s.theme) === 'light';
  const [selected, setSelected] = useState(null);
  const detail = useRef(null);
  const [showPath, setShowPath] = useState(false);
  const pick = (k) => { triggerHaptic('light'); setSelected((cur) => (cur === k ? null : k)); };
  const { stage, day } = data;

  // XP that arrives while the card is open floats up from the body
  const [gain, setGain] = useState(null);
  const lastXp = useRef({ date, xp: day.xp });
  useEffect(() => {
    const was = lastXp.current;
    lastXp.current = { date, xp: day.xp };
    if (was.date === date && day.xp > was.xp) setGain({ id: Date.now(), xp: day.xp - was.xp });
  }, [date, day.xp]);

  // The level last shown to the user. The first visit counts everything already logged, so it gets its own line.
  const [seen] = useState(() => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { return data.level; } });
  const levelledUp = seen > 0 && data.level > seen;
  useEffect(() => {
    let last = 0;
    try { last = Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { /* ignore */ }
    if (data.level === last) return;
    if (last > 0 && data.level > last) { triggerHaptic('success'); playCelebrationChime(); }
    try { localStorage.setItem(SEEN_KEY, String(data.level)); } catch { /* ignore */ }
  }, [data.level]);

  const toStage = stage.next ? stage.next.from - data.level : 0;
  return (
    <Panel aria-label="Your level" className="select-none">
      <div className="relative z-30 flex items-start justify-between px-5 pt-5">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-[44px] leading-none font-semibold text-white tabular-nums">{data.level}</span>
            <button type="button" aria-expanded={showPath} onClick={() => { triggerHaptic('light'); setShowPath((v) => !v); }}
              className="flex items-center gap-1 text-[17px] font-semibold cursor-pointer active:scale-95 transition-transform" style={{ color: light ? undefined : stage.color }}>
              {stage.name}<ChevronDown size={15} className={`text-zinc-500 transition-transform ${showPath ? 'rotate-180' : ''}`} />
            </button>
          </div>
          <p className="mt-1.5 text-[12px] text-zinc-500">
            {levelledUp ? `You reached level ${data.level}.` : stage.next ? `${toStage} ${toStage === 1 ? 'level' : 'levels'} to ${stage.next.name}` : 'The brightest there is'}
          </p>
        </div>
        <div className="flex items-center gap-3 pt-2 text-[12.5px] font-semibold text-white tabular-nums">
          <span className="flex items-center gap-1" title="Days in a row"><Flame size={14} className="text-orange-400" />{streak}<span className="sr-only"> day streak</span></span>
          <span className="flex items-center gap-1" title="Shields protect your streak on a missed day"><Shield size={14} className="text-sky-400" />{shields}<span className="sr-only"> streak shields</span></span>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {showPath && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden pt-4">
            <Path stage={stage} level={data.level} />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative">
        <Scene data={data} selected={selected} onPick={pick} light={light} />
        <AnimatePresence>
          {gain && (
            <motion.span key={gain.id} initial={{ opacity: 0, y: 10, scale: 0.8 }} animate={{ opacity: [0, 1, 1, 0], y: -60, scale: 1 }} transition={{ duration: 1.6 }} onAnimationComplete={() => setGain(null)}
              className="absolute z-30 left-0 right-0 top-[40%] text-center font-display text-[22px] font-semibold text-emerald-400 pointer-events-none">+{gain.xp} XP</motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="px-5 pb-4">
        <div className="flex items-baseline justify-between text-[12px] tabular-nums">
          <span className="text-zinc-400">{data.toNext.toLocaleString('en-IN')} XP to level {data.level + 1}</span>
          {day.xp > 0 && <span className="font-semibold text-emerald-400">+{day.xp} {isToday ? 'today' : 'that day'}</span>}
        </div>
        <Bar className="mt-2 h-1.5" pct={data.pct} color={`linear-gradient(90deg, ${stage.color}, ${stage.next?.color || '#fff'})`} />
      </div>

      <AnimatePresence initial={false} mode="wait">
        <motion.div key={selected || 'hint'} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden scroll-mb-28" aria-live="polite"
          ref={detail} onAnimationComplete={() => { if (selected) detail.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }}>
          {selected
            ? <Feed k={selected} part={data.parts[selected]} day={day} date={date} isToday={isToday} onTab={onTab} />
            : <p className="px-5 pb-5 text-[12px] leading-relaxed text-zinc-500">{seen === 0 && data.level > 1 ? 'Everything you already logged counts towards your level. ' : ''}Tap a world to feed it, or swipe to turn. These are game levels, not health readings.</p>}
        </motion.div>
      </AnimatePresence>
    </Panel>
  );
}
