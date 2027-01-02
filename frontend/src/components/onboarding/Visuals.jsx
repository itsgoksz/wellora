// The picture at the top of each question. Each one answers to the choice made underneath it.
import { motion, AnimatePresence } from 'framer-motion';

const card = 'relative rounded-[22px] border border-white/[0.08] bg-white/[0.03] overflow-hidden';
const EASE = [0.16, 1, 0.3, 1];
const smooth = { duration: 0.6, ease: EASE };

const GOALS = {
  lose_fat: { line: 'M8 24 C60 30 90 52 130 58 S220 76 292 78', note: 'Weight steps down, muscle stays' },
  maintain: { line: 'M8 50 C60 42 90 58 130 50 S220 44 292 50', note: 'Weight holds steady' },
  build_muscle: { line: 'M8 68 C60 66 90 58 130 54 S220 46 292 40', note: 'A slow climb, mostly muscle' },
  gain_weight: { line: 'M8 80 C60 74 90 56 130 48 S220 28 292 20', note: 'A steady rise in weight' },
};

export function GoalChart({ goal }) {
  const g = GOALS[goal] || { line: GOALS.maintain.line, note: 'Pick one to see the idea' };
  return (
    <div className={card}>
      <svg viewBox="0 0 300 96" className="w-full">
        <defs>
          <linearGradient id="ob-goal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#7c3aed" /><stop offset="1" stopColor="#d946ef" /></linearGradient>
          <linearGradient id="ob-goal-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b5cf6" stopOpacity="0.28" /><stop offset="1" stopColor="#8b5cf6" stopOpacity="0" /></linearGradient>
        </defs>
        {[24, 50, 76].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="#8b5cf6" strokeOpacity="0.14" strokeDasharray="2 5" />)}
        <motion.path initial={false} animate={{ d: `${g.line} L292 96 L8 96 Z` }} transition={smooth} fill="url(#ob-goal-fill)" />
        <motion.path initial={{ pathLength: 0, d: g.line }} animate={{ pathLength: 1, d: g.line }} transition={smooth} fill="none" stroke="url(#ob-goal)" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <div className="flex items-center justify-between px-3 pb-2 text-[10.5px] text-zinc-500">
        <span>Today</span>
        <AnimatePresence mode="wait"><motion.span key={g.note} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.18 }} className="text-[11.5px] font-medium text-violet-300">{g.note}</motion.span></AnimatePresence>
        <span>Later</span>
      </div>
    </div>
  );
}

const PLATES = {
  veg: ['Dal', 'Paneer', 'Roti', 'Curd'],
  eggetarian: ['Eggs', 'Dal', 'Rice', 'Curd'],
  non_veg: ['Chicken', 'Fish', 'Rice', 'Raita'],
  vegan: ['Chana', 'Tofu', 'Millets', 'Greens'],
  jain: ['Moong dal', 'Paneer', 'Roti', 'Curd'],
};
const SLOTS = ['left-3 top-3', 'right-3 top-3', 'left-3 bottom-3', 'right-3 bottom-3'];

export function Plate({ diet }) {
  const foods = PLATES[diet] || PLATES.veg;
  const turn = Object.keys(PLATES).indexOf(diet) * 72;
  return (
    <div className={`${card} h-[132px]`}>
      <motion.div className="absolute left-1/2 top-1/2 -ml-[52px] -mt-[52px] w-[104px] h-[104px] rounded-full p-[9px]"
        style={{ background: 'conic-gradient(#8b5cf6 0 25%, #d946ef 0 50%, #f59e0b 0 75%, #10b981 0)' }}
        initial={false} animate={{ rotate: turn }} transition={{ type: 'spring', stiffness: 120, damping: 18 }}>
        <span className="block w-full h-full rounded-full bg-[#0c0c14] p-2"><span className="block w-full h-full rounded-full border border-white/10" /></span>
      </motion.div>
      {foods.map((food, i) => (
        <div key={i} className={`absolute ${SLOTS[i]}`}>
          <AnimatePresence mode="wait">
            <motion.span key={food} className="block px-2.5 py-1 rounded-full bg-white/[0.07] border border-white/10 text-[11.5px] text-zinc-200 whitespace-nowrap"
              initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ duration: 0.16, delay: i * 0.04 }}>{food}</motion.span>
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

function beats(level) {
  // more active: more beats across the card, and taller ones
  const count = 2 + level;
  const width = 300 / count;
  const h = 12 + level * 6;
  let d = 'M0 48';
  for (let i = 0; i < count; i += 1) {
    const x = i * width;
    d += ` L${x + width * 0.3} 48 L${x + width * 0.4} ${48 - h} L${x + width * 0.52} ${48 + h * 0.7} L${x + width * 0.62} 48 L${x + width} 48`;
  }
  return d;
}

export function Pulse({ level, maintenance }) {
  return (
    <div className={`${card} h-[118px]`}>
      <svg viewBox="0 0 300 96" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 w-full h-[78px]">
        <path key={`base-${level}`} d={beats(level)} fill="none" stroke="#8b5cf6" strokeOpacity="0.2" strokeWidth="2" />
        <motion.path key={level} d={beats(level)} fill="none" stroke="#d946ef" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: [0, 1] }} transition={{ duration: 3.2 - level * 0.45, repeat: Infinity, ease: 'linear' }} />
      </svg>
      <div className="relative px-4 pt-3 flex items-baseline justify-between">
        <span className="text-[11px] text-zinc-500">Your body uses about</span>
        <span className="tabular-nums">
          <AnimatePresence mode="wait"><motion.span key={maintenance} className="inline-block font-display text-[22px] font-bold text-white" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>{maintenance ? maintenance.toLocaleString() : '–'}</motion.span></AnimatePresence>
          <span className="ml-1 text-[11px] text-zinc-500">kcal a day</span>
        </span>
      </div>
    </div>
  );
}

/** The day's water as glasses of 250 ml. `ml` is empty until a climate is chosen. */
export function Glasses({ ml }) {
  const count = ml ? ml / 250 : 0;
  const slots = Math.max(8, Math.ceil(count));
  return (
    <div className={`${card} px-4 py-3`}>
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] text-zinc-500">Water for you, each day</span>
        <span className="tabular-nums">
          <AnimatePresence mode="wait"><motion.span key={ml || 0} className="inline-block font-display text-[22px] font-bold text-white" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>{ml ? (ml / 1000).toFixed(2).replace(/0$/, '') : '–'}</motion.span></AnimatePresence>
          <span className="ml-1 text-[11px] text-zinc-500">litres</span>
        </span>
      </div>
      <div className="mt-2.5 flex justify-center gap-1" aria-hidden="true">
        {Array.from({ length: slots }, (_, i) => (
          <span key={i} className="relative flex-1 max-w-[26px] h-9 rounded-b-[7px] rounded-t-[3px] bg-white/[0.07] border border-white/10 overflow-hidden">
            <motion.span className="absolute inset-x-0 bottom-0 h-full bg-cyan-400/70 origin-bottom" initial={false} animate={{ scaleY: Math.max(0, Math.min(1, count - i)) * 0.84 }} transition={{ ...smooth, delay: i * 0.03 }} />
          </span>
        ))}
      </div>
      <p className="mt-2 text-center text-[11px] text-zinc-500">{ml ? `About ${Math.round(count)} glasses of 250 ml` : 'Pick one to see yours'}</p>
    </div>
  );
}

export function PaceCurve({ current, target, weeks, date, calories, longest }) {
  const losing = target < current;
  const endX = 20 + Math.max(0.16, Math.min(1, weeks / longest)) * 262;
  const [startY, endY] = losing ? [22, 74] : [74, 22];
  const line = `M18 ${startY} C${18 + (endX - 18) * 0.35} ${startY} ${18 + (endX - 18) * 0.6} ${endY} ${endX} ${endY}`;
  const spring = { type: 'spring', stiffness: 140, damping: 20 };
  return (
    <div className={card}>
      <div className="flex justify-between px-4 pt-3">
        <span><span className="block text-[10.5px] text-zinc-500">You reach {target} kg</span><span className="block font-display text-[18px] font-bold text-white">{date}</span></span>
        <span className="text-right"><span className="block text-[10.5px] text-zinc-500">Eat each day</span><span className="block font-display text-[18px] font-bold text-white tabular-nums">{calories.toLocaleString()} kcal</span></span>
      </div>
      <svg viewBox="0 0 300 96" className="w-full">
        {[22, 48, 74].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="#8b5cf6" strokeOpacity="0.14" strokeDasharray="2 5" />)}
        <motion.path initial={false} animate={{ d: line }} transition={spring} fill="none" stroke="#a855f7" strokeWidth="3" strokeLinecap="round" />
        <circle cx="18" cy={startY} r="4.5" fill="#8b5cf6" />
        <motion.circle initial={false} animate={{ cx: endX }} cy={endY} transition={spring} r="6" fill="#d946ef" />
        <text x="18" y={losing ? startY - 9 : startY + 16} fontSize="10" className="fill-zinc-500">{current}</text>
        <motion.text initial={false} animate={{ x: endX }} transition={spring} y={losing ? endY + 17 : endY - 10} fontSize="10" textAnchor="middle" className="fill-zinc-500">{weeks} weeks</motion.text>
      </svg>
    </div>
  );
}
