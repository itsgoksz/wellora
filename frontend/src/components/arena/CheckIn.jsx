import { motion } from 'framer-motion';
import { BarbellIcon, CalendarCheckIcon, CheckCircleIcon, MedalIcon } from '@phosphor-icons/react';
import { triggerHaptic } from '../../utils/haptics';
import { goalOptions, goalProgress, goalText } from '../../utils/gymJourney';

const ICON = { days: CalendarCheckIcon, muscle: BarbellIcon, body: MedalIcon };
const NAMES = ['first', 'second', 'last'];

/** The season as three 30-day stretches, so the end never feels far away. */
export function SeasonTrack({ season }) {
  return (
    <div className="mt-2.5 grid grid-cols-3 gap-1.5" role="img" aria-label={`Day ${season.day} of ${season.length}`}>
      {[0, 1, 2].map((i) => {
        const length = i === 2 ? season.length - 60 : 30;
        return <span key={i} className="h-1.5 rounded-full bg-white/[0.1] overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, (season.day - i * 30) / length)) * 100}%`, background: '#ff8a3c' }} /></span>;
      })}
    </div>
  );
}

/** Every 30 days: what the last stretch built, and one goal for the next. Choosing none is a fine answer. */
export default function CheckIn({ gym, chapter, plan, saved, lastSaved, onSave }) {
  const { last, left } = chapter;
  const goal = saved?.goal;
  if (!goal && (saved || left < 7)) return null; // answered, or too late to start something new

  if (goal) {
    const p = goalProgress(goal, chapter);
    const Icon = p.done ? CheckCircleIcon : ICON[goal.type];
    return (
      <div className="mb-5 p-4 rounded-[20px] bg-white/[0.06]">
        <div className="flex items-center gap-3">
          <Icon weight="fill" size={24} className={p.done ? 'text-emerald-400' : 'text-orange-400'} />
          <div className="flex-1 min-w-0">
            <p className="text-[14.5px] font-semibold text-white">{goalText(goal)}</p>
            <p className="mt-0.5 text-[12.5px] text-zinc-400 tabular-nums">{p.done ? 'Done. Everything after this is extra.' : `${p.value} of ${p.target} ${p.unit}, ${left === 0 ? 'last day' : `${left} ${left === 1 ? 'day' : 'days'} left`}`}</p>
          </div>
          {!p.done && <button type="button" onClick={() => { triggerHaptic('light'); onSave(chapter.key, null); }} className="h-11 px-2 -mr-2 text-[12.5px] font-medium text-zinc-400 cursor-pointer">Change</button>}
        </div>
        <div className="mt-3 h-2 rounded-full bg-white/[0.08] overflow-hidden"><motion.div className="h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${Math.max(p.value ? 4 : 0, p.pct)}%` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} style={{ background: p.done ? '#34d399' : 'linear-gradient(90deg,#f07a26,#f2c14e)' }} /></div>
      </div>
    );
  }

  const won = last && lastSaved?.goal && goalProgress(lastSaved.goal, last).done ? goalText(lastSaved.goal) : '';
  const hours = last ? last.minutes / 60 : 0;
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} aria-label="30-day check-in" className="mb-5 p-4 rounded-[22px] bg-white/[0.06]">
      <h3 className="font-display text-[20px] leading-tight font-semibold text-white">{last ? '30-day check-in' : 'A fresh 30 days'}</h3>
      {last?.total > 0 ? (
        <>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-300">You trained on <b className="font-semibold text-white">{last.total} {last.total === 1 ? 'day' : 'days'}</b>{hours >= 1 ? ` for ${Math.round(hours)} hours` : ''}.{last.lines[0] ? ` ${last.lines[0].text}.` : ''}</p>
          {won && <p className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-emerald-400"><CheckCircleIcon weight="fill" size={17} />Goal reached: {won.charAt(0).toLowerCase() + won.slice(1)}</p>}
        </>
      ) : last ? <p className="mt-1.5 text-[13.5px] text-zinc-300">New stretch, clean page. Your metals are where you left them.</p> : null}
      <p className="mt-3 text-[12.5px] text-zinc-400">Pick one goal for the {NAMES[chapter.index]} {chapter.index === 2 ? 'stretch' : '30 days'}</p>
      <div className="mt-2 space-y-2">
        {goalOptions(gym, chapter, plan).map((g) => {
          const Icon = ICON[g.type];
          return (
            <button key={g.type} type="button" onClick={() => { triggerHaptic('success'); onSave(chapter.key, { goal: g }); }}
              className="w-full min-h-12 px-4 py-2.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.11] flex items-center gap-3 text-left text-[14px] font-medium text-white cursor-pointer active:scale-[0.99] transition-all"><Icon weight="fill" size={20} className="text-orange-400 shrink-0" />{goalText(g)}</button>
          );
        })}
      </div>
      <button type="button" onClick={() => { triggerHaptic('light'); onSave(chapter.key, { goal: null }); }} className="mt-1 w-full h-10 text-[13px] text-zinc-400 cursor-pointer">No goal this time</button>
    </motion.section>
  );
}
