import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Pause, Square, Footprints, Check, Smartphone, Watch, Timer, Pencil } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound } from '../utils/audio';
import { useStore } from '../store/useStore';
import { Capacitor } from '@capacitor/core';
import { nativeWellora } from '../utils/api';
import { formatClock, formatPace, intensityOf, weekMarks } from '../utils/walkSession';

const ACCENT_DARK = '#c8d97a';
const ACCENT_LIGHT = '#6f8f12'; // the pale lime is unreadable on white
const GOALS = [
  { sec: 600, label: '10 min' },
  { sec: 1200, label: '20 min' },
  { sec: 1800, label: '30 min' },
  { sec: 0, label: 'Open' },
];
const STEP_GOAL = 8000;

function Stat({ label, value, unit }) {
  return (
    <div className="px-3.5 py-3">
      <div className="text-[10px] uppercase tracking-[0.14em] text-zinc-500 font-medium">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="font-display text-[22px] font-semibold text-white tabular-nums leading-none">{value}</span>
        {unit && <span className="text-[11.5px] text-zinc-500">{unit}</span>}
      </div>
    </div>
  );
}

/**
 * The Walk tab: a real tracker. Live steps, distance, pace and cadence from the phone's step sensor (or a watch),
 * auto-pause when you stop, saved sessions, and the link to your treat.
 */
export default function WalkTracker({ walk, sensorState, onStartSensor, today, treat, mealNudge, sessionsToday, state, todayStr, summary, onDismissSummary, onFinish, onDiscard }) {
  const light = useStore((st) => st.theme) === 'light';
  const ACCENT = light ? ACCENT_LIGHT : ACCENT_DARK;
  const ink = light ? '52,40,98' : '255,255,255';
  const [goalSec, setGoalSec] = useState(600);
  const [starting, setStarting] = useState(false);
  // Android only: phones like Xiaomi stop apps in the background, which is when steps stop being recorded
  const [bgHintGone, setBgHintGone] = useState(() => { try { return localStorage.getItem('wellora_bg_hint') === '1'; } catch { return false; } });
  const showBgHint = Capacitor.getPlatform?.() === 'android' && today.source !== 'watch' && !bgHintGone && typeof nativeWellora?.openBackgroundSettings === 'function';
  const running = walk.status === 'running';
  const paused = walk.status === 'paused';
  const active = running || paused;
  const progress = goalSec > 0 && active ? Math.min(1, walk.movingSec / (walk.goalSec || goalSec)) : active ? 0 : 0;
  const goalForRing = active ? walk.goalSec : goalSec;
  const C = 2 * Math.PI * 84;
  const inten = intensityOf(walk.cadence);

  const begin = async () => {
    triggerHaptic('medium'); playClickSound();
    setStarting(true);
    if (sensorState === 'prompt') {
      const res = await onStartSensor();
      if (res !== 'granted') { setStarting(false); return; }
    }
    setStarting(false);
    walk.start(goalSec);
  };

  const week = weekMarks({ state, todayStr });
  const maxMin = Math.max(30, ...week.map((d) => d.minutes));
  const stepPct = Math.min(100, Math.round((today.steps / STEP_GOAL) * 100));

  return (
    <div className="space-y-4">
      {/* Today */}
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025]">
        <div className="flex items-center justify-between px-4 pt-3">
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Today</span>
          <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            {today.source === 'watch' ? <Watch size={12} /> : <Smartphone size={12} />}
            {today.source === 'watch' ? 'Watch' : 'This phone'}
          </span>
        </div>
        <div className="grid grid-cols-3 divide-x divide-white/[0.07]">
          <Stat label="Steps" value={today.steps.toLocaleString('en-US')} />
          <Stat label="Distance" value={today.distanceKm.toFixed(2)} unit="km" />
          <Stat label="Active" value={today.kcal} unit="kcal" />
        </div>
        <div className="px-4 pb-3.5">
          <div className="h-[3px] rounded-full bg-white/[0.08] overflow-hidden">
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${stepPct}%`, background: ACCENT }} />
          </div>
          <p className="mt-2 text-[11px] text-zinc-500 tabular-nums">{today.steps >= STEP_GOAL ? 'Daily goal reached' : `${(STEP_GOAL - today.steps).toLocaleString('en-US')} steps to ${STEP_GOAL.toLocaleString('en-US')}`}</p>
        </div>
      </div>

      {showBgHint && (
        <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
          <p className="flex-1 text-[12px] leading-snug text-zinc-400">To count steps while Wellora is closed, allow it to run in the background.</p>
          <button onClick={() => { triggerHaptic('light'); nativeWellora.openBackgroundSettings().catch(() => {}); try { localStorage.setItem('wellora_bg_hint', '1'); } catch { /* ignore */ } setBgHintGone(true); }} className="shrink-0 rounded-full bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white">Open settings</button>
        </div>
      )}

      {/* Session */}
      <div className="rounded-[28px] border border-white/[0.08] px-5 pt-4 pb-5" style={light ? { background: 'linear-gradient(180deg,#ffffff,#f6f3fc)', borderColor: 'rgba(100,80,160,0.14)', boxShadow: '0 18px 36px -22px rgba(70,50,130,0.4), 0 1px 3px rgba(70,50,130,0.06)' } : { background: 'linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.015) 40%), #0c0d0d' }}>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">
            {running && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
            {active ? (paused ? 'Paused' : walk.idle ? 'Waiting for movement' : 'Walking') : 'Start a walk'}
          </span>
          {active && <span className="text-[11px] text-zinc-500 tabular-nums">{inten.label}</span>}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {summary ? (
            <motion.div key="summary" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4">
              <div className="flex items-center gap-2 text-[13px] font-medium" style={{ color: ACCENT }}><Check size={15} strokeWidth={3} />Walk saved</div>
              <div className="mt-3 grid grid-cols-2 gap-px rounded-2xl overflow-hidden bg-white/[0.07]">
                {[
                  ['Time', formatClock(summary.movingSec)],
                  ['Steps', summary.steps.toLocaleString('en-US')],
                  ['Distance', `${summary.distanceKm.toFixed(2)} km`],
                  ['Burn', `${summary.kcal} kcal`],
                  ['Avg pace', `${formatPace(summary.paceMinPerKm)} /km`],
                  ['Cadence', `${summary.cadence} spm`],
                ].map(([l, v]) => (
                  <div key={l} className="px-4 py-3" style={{ background: light ? '#f4f1fa' : '#0f1010' }}>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-zinc-500 font-medium">{l}</div>
                    <div className="mt-1 font-display text-[19px] font-semibold text-white tabular-nums">{v}</div>
                  </div>
                ))}
              </div>
              {treat && <p className="mt-3 text-[12.5px] text-zinc-400">That is about <b className="text-white">{summary.kcal} kcal</b> toward your {treat.name} ({treat.pct}% unlocked).</p>}
              {summary.note && <p className="mt-1.5 text-[12px] text-zinc-500">{summary.note}</p>}
              <button type="button" onClick={onDismissSummary} className="mt-4 w-full h-12 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] text-white text-[13.5px] font-medium cursor-pointer active:scale-[0.98] transition-all">Done</button>
            </motion.div>
          ) : (
            <motion.div key="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="relative w-[196px] h-[196px] mx-auto mt-3">
                <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full">
                  {Array.from({ length: 60 }, (_, i) => {
                    const a = (i / 60) * Math.PI * 2; const major = i % 5 === 0; const r1 = major ? 91.5 : 94;
                    return <line key={i} x1={100 + Math.sin(a) * r1} y1={100 - Math.cos(a) * r1} x2={100 + Math.sin(a) * 98} y2={100 - Math.cos(a) * 98} stroke={`rgba(${ink},${major ? 0.3 : 0.12})`} strokeWidth={major ? 1.2 : 0.8} strokeLinecap="round" />;
                  })}
                  <circle cx="100" cy="100" r="84" fill="none" stroke={`rgba(${ink},0.09)`} strokeWidth="3" />
                  <circle cx="100" cy="100" r="84" fill="none" stroke={ACCENT} strokeWidth="3" strokeLinecap="round" strokeDasharray={C}
                    style={{ transform: 'rotate(-90deg)', transformOrigin: '100px 100px', transition: 'stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1)' }}
                    strokeDashoffset={C - C * (goalForRing > 0 ? progress : active ? (walk.movingSec % 60) / 60 : 0)} />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-[38px] font-semibold text-white tabular-nums leading-none tracking-tight">{formatClock(active ? walk.movingSec : goalSec || 0)}</span>
                  <span className="mt-2 text-[10.5px] uppercase tracking-[0.18em] text-zinc-500 font-medium">
                    {active ? (goalForRing > 0 ? `of ${formatClock(goalForRing)}` : 'moving time') : goalSec > 0 ? 'goal' : 'no goal'}
                  </span>
                </div>
              </div>

              {!active && (
                <>
                  <div className="mt-4 grid grid-cols-4 gap-1 p-[3px] rounded-full bg-white/[0.03] border border-white/[0.07]">
                    {GOALS.map((g) => (
                      <button key={g.label} type="button" onClick={() => { triggerHaptic('light'); setGoalSec(g.sec); }}
                        className={`relative py-[7px] rounded-full text-[12px] font-medium cursor-pointer transition-colors ${goalSec === g.sec ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'}`}>
                        {goalSec === g.sec && <motion.span layoutId="walk-goal-pill" className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/[0.1]" transition={{ type: 'spring', stiffness: 460, damping: 34 }} />}
                        <span className="relative">{g.label}</span>
                      </button>
                    ))}
                  </div>
                  {mealNudge && <p className="mt-3 text-[12.5px] text-zinc-400 text-center leading-snug">{mealNudge}</p>}
                  {sensorState === 'unsupported' && <p className="mt-3 text-[11.5px] text-amber-300/80 text-center">This device has no step sensor available here. Time will be recorded, but steps need a phone or watch.</p>}
                  {sensorState === 'denied' && <p className="mt-3 text-[11.5px] text-amber-300/80 text-center">Motion access is off. Allow it in Settings to count steps.</p>}
                  <button type="button" onClick={begin} disabled={starting}
                    className="mt-4 w-full h-12 rounded-2xl bg-white text-black text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60">
                    <Play size={15} fill="currentColor" />
                    {sensorState === 'prompt' ? 'Allow motion and start' : 'Start walk'}
                  </button>
                </>
              )}

              {active && (
                <>
                  <div className="mt-4 grid grid-cols-3 divide-x divide-white/[0.07] rounded-2xl border border-white/[0.07] bg-white/[0.02]">
                    <Stat label="Steps" value={walk.steps.toLocaleString('en-US')} />
                    <Stat label="Distance" value={walk.distanceKm.toFixed(2)} unit="km" />
                    <Stat label="Burn" value={walk.kcal} unit="kcal" />
                  </div>
                  <div className="mt-2 grid grid-cols-2 divide-x divide-white/[0.07] rounded-2xl border border-white/[0.07] bg-white/[0.02]">
                    <Stat label="Pace" value={formatPace(walk.paceMinPerKm)} unit="/km" />
                    <Stat label="Cadence" value={walk.cadence || '--'} unit="spm" />
                  </div>
                  {walk.idle && running && <p className="mt-3 text-[12px] text-zinc-500 text-center">No steps for a bit. The clock pauses until you move.</p>}
                  {treat && <p className="mt-3 text-[12.5px] text-zinc-400 text-center"><b className="text-white">+{walk.kcal} kcal</b> toward {treat.name} · {treat.pct}% unlocked</p>}
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <button type="button" onClick={() => { triggerHaptic('medium'); paused ? walk.resume() : walk.pause(); }}
                      className="h-12 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] text-white text-[13.5px] font-medium flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all">
                      {paused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}{paused ? 'Resume' : 'Pause'}
                    </button>
                    <button type="button" onClick={() => { triggerHaptic('success'); onFinish(); }}
                      className="h-12 rounded-2xl bg-white text-black text-[13.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform">
                      <Square size={13} fill="currentColor" />Finish
                    </button>
                  </div>
                  <button type="button" onClick={onDiscard} className="mt-3 w-full text-center text-[12px] text-zinc-600 hover:text-rose-300 cursor-pointer transition-colors">Discard this walk</button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* History */}
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">This week</span>
          <span className="text-[11px] text-zinc-500 tabular-nums">{week.reduce((a, d) => a + d.minutes, 0)} min walked</span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-2 h-16">
          {week.map((d) => (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5">
              <div className="w-full flex-1 flex items-end">
                <div className="w-full rounded-[5px] transition-[height] duration-700" style={{ height: `${Math.max(d.minutes ? (d.minutes / maxMin) * 100 : 0, d.minutes ? 8 : 4)}%`, background: d.minutes ? (d.isToday ? ACCENT : 'rgba(200,217,122,0.45)') : 'rgba(255,255,255,0.07)' }} />
              </div>
              <span className={`text-[10px] ${d.isToday ? 'text-white font-semibold' : 'text-zinc-600'}`}>{d.label}</span>
            </div>
          ))}
        </div>

        {sessionsToday.length > 0 && (
          <div className="mt-4 pt-3 border-t border-white/[0.07] divide-y divide-white/[0.06]">
            {[...sessionsToday].reverse().map((s) => (
              <div key={s.id} className="py-2.5 flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-white/[0.05] flex items-center justify-center text-zinc-300">
                  {s.source === 'watch' ? <Watch size={14} /> : s.source === 'phone' ? <Footprints size={14} /> : <Timer size={14} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-white font-medium tabular-nums">{s.movingSec >= 120 ? `${Math.round(s.movingSec / 60)} min` : formatClock(s.movingSec)} · {s.steps.toLocaleString('en-US')} steps</p>
                  <p className="text-[11.5px] text-zinc-500 tabular-nums">{new Date(s.startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · {s.distanceKm.toFixed(2)} km · {s.kcal} kcal</p>
                </div>
              </div>
            ))}
          </div>
        )}
        {sessionsToday.length === 0 && <p className="mt-3 text-[12px] text-zinc-600 flex items-center gap-1.5"><Pencil size={11} />Walks you finish appear here.</p>}
      </div>
    </div>
  );
}
