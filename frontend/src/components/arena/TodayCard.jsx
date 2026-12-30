import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight, Sparkles } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { triggerHaptic } from '../../utils/haptics';
import { PARTS, THALI_SLOTS, XP } from '../../utils/levelEngine';
import { Bar, Panel } from './kit';

// A steel thali seen from above: one compartment per main meal
const at = (deg, r) => [50 + r * Math.cos((deg * Math.PI) / 180), 50 + r * Math.sin((deg * Math.PI) / 180)].map((n) => n.toFixed(2)).join(' ');
const wedge = (i) => {
  const a = -90 + i * 120 + 5; const b = a + 110;
  return `M${at(a, 14)}L${at(a, 40)}A40 40 0 0 1 ${at(b, 40)}L${at(b, 14)}A14 14 0 0 0 ${at(a, 14)}Z`;
};
const THALI = {
  breakfast: { label: 'Breakfast', color: '#f2c14e' },
  lunch: { label: 'Lunch', color: '#4fbf8b' },
  dinner: { label: 'Dinner', color: '#e0764a' },
};

function Thali({ slots, done, light }) {
  const steel = light ? '90,70,150' : '255,255,255';
  return (
    <svg viewBox="0 0 100 100" className="w-[76px] h-[76px] shrink-0" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill={`rgba(${steel},0.05)`} stroke={done ? '#f2c14e' : `rgba(${steel},0.22)`} strokeWidth="2" style={{ filter: done ? 'drop-shadow(0 0 5px rgba(242,193,78,.55))' : undefined, transition: 'stroke .5s' }} />
      {THALI_SLOTS.map((s, i) => (
        <g key={s}>
          <path d={wedge(i)} fill={`rgba(${steel},0.05)`} stroke={`rgba(${steel},0.13)`} strokeWidth="1" />
          <motion.path d={wedge(i)} fill={THALI[s].color} initial={false} animate={{ opacity: slots.has(s) ? 0.92 : 0, scale: slots.has(s) ? 1 : 0.7 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }} style={{ transformOrigin: '50px 50px' }} />
        </g>
      ))}
      <circle cx="50" cy="50" r="10" fill={done ? '#f2c14e' : `rgba(${steel},0.08)`} style={{ transition: 'fill .5s' }} />
    </svg>
  );
}

/** Today's two bonuses: the Full Thali and one quest. */
export default function TodayCard({ data, isToday }) {
  const navigate = useNavigate();
  const light = useStore((s) => s.theme) === 'light';
  const { day, quest } = data;
  const missing = THALI_SLOTS.filter((s) => !day.slots.has(s));
  return (
    <Panel aria-label="Today's bonuses" className="select-none">
      {/* Full Thali */}
      <div className="flex items-center gap-4 px-5 py-4 ">
        <Thali slots={day.slots} done={day.thali} light={light} />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-white">Full Thali</h3>
            <span className={`text-[12px] font-semibold tabular-nums ${day.thali ? 'text-emerald-400' : 'text-zinc-500'}`}>+{XP.thali} XP</span>
          </div>
          <p className="mt-0.5 text-[12px] text-zinc-500">
            {day.thali ? 'Breakfast, lunch and dinner are all in.' : 'Log all three meals to earn the bonus.'}
          </p>
          {missing.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {missing.map((s) => (
                <button key={s} type="button" onClick={() => { triggerHaptic('light'); navigate('/search', { state: { slot: s } }); }}
                  className="h-8 pl-3 pr-2 rounded-full bg-white/[0.06] border border-white/[0.1] text-[12px] font-medium text-zinc-200 flex items-center gap-1 cursor-pointer active:scale-95 transition-transform">
                  {THALI[s].label}<ChevronRight size={13} className="text-zinc-500" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* One quest a day, for the part that needs it most */}
      {quest && (
        <div className="px-5 py-4 border-t border-white/[0.07]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12px] font-medium" style={{ color: PARTS[quest.part].color }}>
              <Sparkles size={13} />{isToday ? "Today's quest" : 'Quest that day'} for your {PARTS[quest.part].label.toLowerCase()}
            </span>
            <span className={`text-[12px] font-semibold tabular-nums ${quest.done ? 'text-emerald-400' : 'text-zinc-500'}`}>+{XP.quest} XP</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-semibold text-white">{quest.title}</h3>
            <AnimatePresence initial={false}>
              {quest.done && (
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                  className="w-6 h-6 rounded-full bg-emerald-400 flex items-center justify-center shrink-0"><Check size={14} strokeWidth={3} color="#06281d" /></motion.span>
              )}
            </AnimatePresence>
          </div>
          <p className="mt-0.5 text-[12px] text-zinc-500">{quest.hint}</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex-1"><Bar className="h-1.5" pct={quest.pct} color={PARTS[quest.part].color} /></div>
            <span className="text-[11.5px] text-zinc-400 tabular-nums">{quest.progress}</span>
          </div>
        </div>
      )}
    </Panel>
  );
}
