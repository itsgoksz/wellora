import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarbellIcon, CaretDownIcon, CheckIcon, HeartbeatIcon, PlusIcon, TrashIcon, WatchIcon, XIcon } from '@phosphor-icons/react';
import { useStore } from '../../store/useStore';
import { triggerHaptic } from '../../utils/haptics';
import { GYM_SPLIT_OPTIONS, buildGymSession, getEffortMeta, sessionEffort, watchWorkoutOf, workoutId } from '../../utils/movementEngine';
import { sessionKeys } from '../../utils/gymEngine';
import { Label, Panel, Pill, Primary } from './kit';

const clock = (sec) => { const s = Math.max(0, Math.round(sec || 0)); return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const secondsOf = (w) => w.duration_sec || (w.duration_min || 0) * 60;

// the effort colours are made for black; on white they need more depth to be readable
const useInk = (color) => (useStore((s) => s.theme) === 'light' ? `color-mix(in srgb, ${color} 68%, #14082e)` : color);

function EffortDot({ score, size = 36 }) {
  const m = getEffortMeta(score);
  const ink = useInk(m.color);
  return <span className="rounded-full flex items-center justify-center font-semibold shrink-0 tabular-nums" style={{ width: size, height: size, fontSize: Math.max(11, size * 0.38), background: m.tint, color: ink }}>{m.score}</span>;
}

/** Four bars like the watch's own effort dial. */
function EffortBars({ score }) {
  const m = getEffortMeta(score);
  return (
    <span className="w-9 h-6 px-1 flex items-end gap-[3px] shrink-0" aria-hidden="true">
      {[1, 2, 3, 4].map((bar) => <span key={bar} className="flex-1 rounded-[3px]" style={{ height: `${35 + bar * 16}%`, background: score >= bar * 2.5 - 1.5 ? m.color : 'rgba(128,128,140,0.28)' }} />)}
    </span>
  );
}

function EffortTag({ score }) {
  const m = getEffortMeta(score);
  const ink = useInk(m.color);
  return <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: ink }}><EffortDot score={score} size={20} />{m.label}</span>;
}

const EFFORT_FROM = { rated: 'Effort is your own rating in Health', estimated: "Effort is Apple's estimate", metadata: 'Effort comes from the workout', derived: 'Effort is estimated from your heart rate' };

function WatchDetail({ w, focus }) {
  const cells = [
    ['Workout time', clock(secondsOf(w)), 'text-amber-300'],
    ['Active calories', w.active_kcal ? `${Math.round(w.active_kcal)} KCAL` : null, 'text-rose-400'], ['Total calories', w.total_kcal ? `${Math.round(w.total_kcal)} KCAL` : null, 'text-rose-400'],
    ['Average heart rate', w.avg_hr ? `${w.avg_hr} BPM` : null, 'text-orange-400'], ['Distance', w.distance_km > 0 ? `${w.distance_km} KM` : null, 'text-cyan-400'],
  ].filter(([, v]) => v);
  const series = w.hr_series || [];
  const [min, max] = [Math.min(...series), Math.max(...series)];
  return (
    <div className="mx-5 pb-5 pt-1 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[12px] text-zinc-400"><WatchIcon weight="fill" size={14} className="text-lime-400 shrink-0" /><span className="truncate">{w.source || 'Your watch'}</span></p>
          {w.active_kcal > 0 && <p className="mt-1.5 font-display text-[28px] leading-none font-semibold text-lime-400 tabular-nums">{Math.round(w.active_kcal)} KCAL</p>}
        </div>
        {w.effort_score > 0 && <span className="h-9 px-3 rounded-full bg-white/[0.06] flex items-center text-[13px] shrink-0"><EffortTag score={w.effort_score} /></span>}
      </div>
      {(focus || (w.effort_score > 0 && EFFORT_FROM[w.effort_source])) && <p className="text-[11.5px] leading-relaxed text-zinc-500">{[focus && `Logged as ${focus}`, w.effort_score > 0 && EFFORT_FROM[w.effort_source]].filter(Boolean).join('. ')}.</p>}
      <div className="grid grid-cols-2 gap-x-3 gap-y-3.5 pt-4 border-t border-white/[0.07]">
        {cells.map(([k, v, tone]) => <div key={k}><p className="text-[11.5px] text-zinc-400">{k}</p><p className={`mt-0.5 font-display text-[19px] font-semibold tabular-nums ${tone}`}>{v}</p></div>)}
      </div>
      {series.length > 0 && (
        <div className="pt-4 border-t border-white/[0.07]">
          <p className="flex items-center justify-between text-[11.5px]"><span className="flex items-center gap-1.5 text-zinc-400"><HeartbeatIcon weight="fill" size={14} className="text-rose-400" />Heart rate curve</span><span className="font-semibold text-zinc-200 tabular-nums">Peak {w.peak_hr || max} BPM</span></p>
          <div className="mt-3 h-16 flex items-end gap-[3px]" aria-hidden="true">
            {series.map((bpm, i) => <span key={i} className={`flex-1 rounded-full ${bpm >= 150 ? 'bg-rose-400' : bpm >= 130 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ height: `${Math.max(18, ((bpm - min) / Math.max(15, max - min)) * 100)}%` }} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function Form({ editing, source, watch, nextKey, startedAt, minutes, canCancel, onSave, onCancel }) {
  const [keys, setKeys] = useState(() => sessionKeys(editing));
  const [effort, setEffort] = useState(editing ? sessionEffort(editing, source) : watch?.effort_score || 7);
  const [pr, setPr] = useState(editing?.prText || '');
  const typed = (v) => (v ? String(v) : '');
  const [min, setMin] = useState(typed(editing ? editing.durationMin : minutes));
  const [kcal, setKcal] = useState(typed(editing && !editing.kcalEstimated ? editing.kcal : ''));
  const [hr, setHr] = useState(typed(editing?.avgHr));
  const meta = getEffortMeta(effort);
  const manual = !watch && !editing?.fromWatch;
  // the split whose turn it is comes first
  const options = [...GYM_SPLIT_OPTIONS].sort((a, b) => Number(b.key === nextKey) - Number(a.key === nextKey));
  const toggle = (k) => { triggerHaptic('light'); setKeys((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k])); };
  const save = () => { triggerHaptic('success'); onSave(buildGymSession({ keys, effort, pr, minutes: min, kcal, hr, watch, watchEffort: (watch || source)?.effort_score, editing, startedAt })); };
  return (
    <Panel id="gym-log" aria-label="Log a workout" className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-[18px] font-semibold text-white leading-tight">{editing ? 'Edit workout' : 'What did you train?'}</h3>
          <p className="mt-1 text-[12.5px] text-zinc-500">{watch ? `${watch.label} · ${Math.round(secondsOf(watch) / 60)} min · ${Math.round(watch.active_kcal || 0)} kcal` : 'Pick everything you did.'}</p>
        </div>
        {canCancel && <button type="button" aria-label="Close" onClick={onCancel} className="w-9 h-9 -mt-1 -mr-1 rounded-full bg-white/[0.06] flex items-center justify-center text-zinc-400 cursor-pointer shrink-0"><XIcon weight="bold" size={15} /></button>}
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {options.map((s) => {
          const on = keys.includes(s.key);
          return (
            <button key={s.key} type="button" aria-pressed={on} onClick={() => toggle(s.key)}
              className={`h-9 px-3.5 rounded-full text-[12.5px] font-medium border inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all ${on ? 'bg-white text-black border-white' : s.key === nextKey ? 'bg-white/[0.04] border-orange-400/60 text-white' : 'bg-white/[0.04] border-white/[0.08] text-zinc-300'}`}>
              {on && <CheckIcon size={12} weight="bold" />}{s.label}{s.key === nextKey && !on && <span className="text-orange-400">next</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-[13px]"><span className="text-zinc-300">How hard was it?</span><span className="font-semibold" style={{ color: meta.color }}>{meta.score} · {meta.label}</span></div>
        <div className="mt-2 grid grid-cols-10 gap-1.5 items-end h-12" role="group" aria-label="Effort, 1 to 10">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
            <button key={v} type="button" aria-label={`Effort ${v}`} aria-pressed={v === effort} onClick={() => { triggerHaptic('light'); setEffort(v); }} className="h-full flex items-end cursor-pointer">
              <span className="w-full rounded-md transition-all duration-200" style={{ height: `${28 + v * 7}%`, background: v <= effort ? meta.color : 'rgba(128,128,140,0.28)' }} />
            </button>
          ))}
        </div>
      </div>

      {manual && (
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[['Minutes', min, setMin], ['Calories', kcal, setKcal], ['Avg heart rate', hr, setHr]].map(([label, val, set]) => (
            <label key={label} className="block rounded-2xl bg-white/[0.04] border border-white/[0.08] px-3 py-2.5">
              <span className="block text-[11px] text-zinc-500 whitespace-nowrap">{label}</span>
              <input type="number" inputMode="numeric" min="0" value={val} onChange={(e) => set(e.target.value)} placeholder="Skip"
                className="mt-0.5 w-full bg-transparent text-[15px] font-semibold text-white placeholder-zinc-600 focus:outline-none tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
            </label>
          ))}
        </div>
      )}
      <input type="text" value={pr} onChange={(e) => setPr(e.target.value)} placeholder="Best lift today, e.g. Bench 70 kg × 6" aria-label="Best lift today"
        className="mt-3 w-full h-12 bg-white/[0.05] border border-white/[0.1] rounded-2xl px-4 text-[14px] text-white placeholder-zinc-500 focus:outline-none focus:border-orange-400/60" />
      <Primary className="mt-3 w-full" disabled={!keys.length} onClick={save}>{keys.length ? <><CheckIcon size={15} weight="bold" />Save workout</> : 'Pick what you trained'}</Primary>
    </Panel>
  );
}

/** Everything about the day's workouts: what the watch saw, what was logged, and logging more. */
export default function GymLog({ log, nextKey, live, open, setOpen, onSave, onDelete, onSync, syncing }) {
  const [editId, setEditId] = useState(null);
  const [shown, setShown] = useState(null);
  const editing = log.sessions.find((s) => s.id === editId) || null;
  const finished = live?.endedAt ? live : null;
  const watch = editing ? null : log.untagged[0] || null;
  const formOpen = Boolean(editing || watch || finished || open);
  const close = () => { setEditId(null); setOpen(false); };
  const linked = (w) => log.sessions.find((s) => watchWorkoutOf(s, log.workouts) === w);
  const rows = log.sessions.length + log.workouts.length;

  return (
    <div className="space-y-4">
      {formOpen && (
        <Form key={editing?.id || workoutId(watch) || `new_${log.sessions.length}`} editing={editing} source={editing && watchWorkoutOf(editing, log.workouts)} watch={watch} nextKey={nextKey} minutes={finished?.minutes} startedAt={finished?.startedAt}
          canCancel={Boolean(editing || (open && !watch && !finished))} onCancel={close} onSave={(s) => { onSave(s); close(); }} />
      )}
      {rows > 0 && (
        <Panel aria-label="Workouts" className="py-2">
          <div className="px-5 pt-3 pb-1 flex items-center justify-between"><Label>Workouts</Label><button type="button" onClick={onSync} disabled={syncing} className="text-[12px] font-medium text-zinc-300 cursor-pointer">{syncing ? 'Checking' : 'Check watch'}</button></div>
          <div className="divide-y divide-white/[0.06]">
            {log.sessions.map((s) => (
              <div key={s.id} className="px-5 py-3 flex items-center gap-3">
                <EffortDot score={sessionEffort(s, watchWorkoutOf(s, log.workouts))} />
                <button type="button" onClick={() => { triggerHaptic('light'); setEditId(s.id); }} className="flex-1 min-w-0 text-left cursor-pointer" aria-label={`Edit ${s.focus}`}>
                  <span className="block text-[14.5px] font-semibold text-white leading-snug">{s.focus}</span>
                  <span className="block mt-0.5 text-[12px] text-zinc-500">{[s.durationMin ? `${s.durationMin} min` : '', s.kcal ? `${s.kcalEstimated ? 'about ' : ''}${s.kcal} kcal` : '', s.prText].filter(Boolean).join(' · ') || 'Tap to add details'}</span>
                </button>
                <button type="button" aria-label={`Delete ${s.focus}`} onClick={() => { triggerHaptic('medium'); if (editId === s.id) setEditId(null); onDelete(s.id); }} className="w-9 h-9 -mr-2 flex items-center justify-center text-zinc-500 cursor-pointer"><TrashIcon size={15} /></button>
              </div>
            ))}
            {log.workouts.map((w, i) => {
              const id = workoutId(w) || i;
              const on = shown === id;
              return (
                <div key={`${id}_${i}`}>
                  <button type="button" aria-expanded={on} onClick={() => { triggerHaptic('light'); setShown(on ? null : id); }} className="w-full px-5 py-3 flex items-center gap-3 text-left cursor-pointer">
                    {w.effort_score > 0 ? <EffortBars score={w.effort_score} /> : <span className="w-9 flex justify-center shrink-0"><WatchIcon weight="fill" size={20} className="text-lime-400" /></span>}
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14px] leading-snug font-semibold text-white">{w.label}</span>
                      <span className="mt-1 flex items-center gap-2 text-[12px] text-zinc-500 whitespace-nowrap">{w.effort_score > 0 ? <EffortTag score={w.effort_score} /> : w.source || 'Your watch'}{w.distance_km > 0 && <span className="font-semibold text-cyan-300 tabular-nums">{w.distance_km} KM</span>}</span>
                    </span>
                    <span className="text-right font-semibold tabular-nums shrink-0"><span className="block font-display text-[14px] text-amber-300">{clock(secondsOf(w))}</span><span className="block mt-1 text-[11.5px] text-lime-400">{Math.round(w.active_kcal || 0)} KCAL</span></span>
                    <CaretDownIcon size={14} className={`text-zinc-500 transition-transform ${on ? 'rotate-180' : ''}`} />
                  </button>
                  <AnimatePresence initial={false}>{on && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden"><WatchDetail w={w} focus={linked(w)?.focus} /></motion.div>}</AnimatePresence>
                </div>
              );
            })}
          </div>
        </Panel>
      )}
      {!formOpen && (
        <Pill className="w-full h-12 rounded-2xl text-[13.5px]" onClick={() => { triggerHaptic('light'); setOpen(true); }}>
          {rows ? <PlusIcon weight="bold" size={15} /> : <BarbellIcon weight="fill" size={15} />}{log.sessions.length ? 'Add another workout' : 'Log a workout'}
        </Pill>
      )}
    </div>
  );
}
