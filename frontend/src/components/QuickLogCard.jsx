import { useState, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { BellRing, Flame, RotateCcw, Check, Plus } from 'lucide-react';
import { defaultSlotForNow, slotLabel, slotOf } from '../utils/mealSlots';
import { readyForReminders, suggestTimes, usualMeal } from '../utils/dailyLoop';
import { allMeals, getLoggingStreak, getRecentDistinctMeals, getReminderSettings, logUsual, saveReminderSettings } from '../utils/retention';
import { getLocalTodayDate } from '../utils/offlineStore';
import { triggerHaptic } from '../utils/haptics';
import { track } from '../utils/telemetry';

const SLOTS = ['breakfast', 'morning_snack', 'lunch', 'evening_snack', 'dinner'];
const ASKED_KEY = 'wellora_reminders_asked';
const clock = (t) => { const [h, m] = t.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };

/** Asked once, after two days of logging, so that the reminders are not hidden away in Settings. */
function ReminderOffer({ meals }) {
  const [state, setState] = useState(() => {
    try { return Capacitor.isNativePlatform() && !localStorage.getItem(ASKED_KEY) && !getReminderSettings().enabled && readyForReminders(meals) ? 'ask' : 'hidden'; } catch { return 'hidden'; }
  });
  if (state === 'hidden') return null;
  const answer = async (yes) => {
    triggerHaptic('light');
    try { localStorage.setItem(ASKED_KEY, '1'); } catch { /* ignore */ }
    if (!yes) { setState('hidden'); return; }
    const { breakfast, lunch, dinner } = getReminderSettings();
    const res = await saveReminderSettings({ ...suggestTimes(meals, { breakfast, lunch, dinner }), enabled: true });
    if (!res.ok) await saveReminderSettings({ enabled: false });
    setState(res.ok ? 'on' : 'blocked');
  };
  const s = getReminderSettings();
  return (
    <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
      <BellRing size={16} className="mt-0.5 shrink-0 text-violet-300" />
      <div className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-zinc-300">
        {state === 'ask' && <>Want a nudge when you miss a meal? We stay quiet about meals you have logged.</>}
        {state === 'on' && <>Reminders are on for {clock(s.breakfast)}, {clock(s.lunch)} and {clock(s.dinner)}. You can change this in Settings.</>}
        {state === 'blocked' && <>Notifications are blocked. Allow them for Wellora in your phone settings, then turn reminders on in Settings.</>}
        {state === 'ask' && (
          <div className="flex gap-2 mt-2.5">
            <button type="button" onClick={() => answer(true)} className="px-3.5 py-2 rounded-full bg-violet-600 text-white text-xs font-semibold cursor-pointer active:scale-95 transition">Remind me</button>
            <button type="button" onClick={() => answer(false)} className="px-3.5 py-2 rounded-full bg-white/10 text-white text-xs font-semibold cursor-pointer active:scale-95 transition">Not now</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Streak badge, the usual meal for this time of day, and one-tap "log again" chips for foods the user already eats. */
export default function QuickLogCard({ activeDate, onLogged }) {
  const [tick, setTick] = useState(0);
  const [doneId, setDoneId] = useState(null);
  // tick forces a re-read after logging; the reads are cheap localStorage lookups
  const streak = getLoggingStreak(); void tick;
  const recents = getRecentDistinctMeals(6);
  const meals = allMeals();
  const today = getLocalTodayDate();
  const day = activeDate || today;
  const slot = defaultSlotForNow();
  const usual = day === today && !meals.some((m) => m.date === day && slotOf(m) === slot) ? usualMeal(meals, slot) : null;

  const save = useCallback(async (entries, mealType, event) => {
    triggerHaptic('success');
    await logUsual(entries, mealType, day);
    track(event);
    setTick((t) => t + 1);
    onLogged?.();
  }, [day, onLogged]);

  const logAgain = async (m) => {
    if (doneId === m.id) return; // a double tap, not a second helping
    setDoneId(m.id);
    setTimeout(() => setDoneId(null), 1500);
    await save([m], SLOTS.includes(m.meal_type) ? m.meal_type : slot, 'log_again_used');
  };

  if (!streak && recents.length === 0) return null;

  return (
    <div className="px-1 space-y-2.5">
      <ReminderOffer meals={meals} />
      {usual && (
        <button type="button" onClick={() => save(usual.entries, slot, 'usual_logged')}
          className="w-full flex items-center gap-3 p-3.5 rounded-2xl text-left bg-white/[0.03] border border-white/[0.07] active:scale-[0.98] transition cursor-pointer">
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-zinc-500">Your usual {slotLabel(slot).toLowerCase()}</span>
            <span className="block truncate text-[13.5px] font-medium text-zinc-200">{usual.name}</span>
          </span>
          <span className="text-[12px] text-zinc-400 tabular-nums shrink-0">{usual.calories} kcal</span>
          <span className="shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-full bg-violet-600 text-white text-xs font-semibold"><Plus size={13} strokeWidth={2.5} />Log</span>
        </button>
      )}
      <div className="flex items-center gap-2 text-[12px] text-zinc-400">
        <Flame size={13} className={streak ? 'text-amber-400/80' : 'text-zinc-600'} />
        <span className="font-medium text-zinc-300">{streak ? `${streak}-day streak` : 'Start a streak'}</span>
        <span className="text-zinc-600">·</span>
        <span className="text-zinc-500">{meals.some((m) => m.date === today) ? 'today is logged' : streak ? 'log a meal today to keep it going' : 'log a meal today to begin'}</span>
      </div>
      {recents.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <span className="shrink-0 text-[11px] text-zinc-600">Log again</span>
          {recents.map((m) => (
            <button key={m.id} type="button" onClick={() => logAgain(m)}
              className="shrink-0 max-w-[190px] flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-white/[0.08] text-[11px] text-zinc-400 hover:text-zinc-200 active:scale-95 transition cursor-pointer">
              {doneId === m.id ? <Check size={11} className="text-emerald-400 shrink-0" /> : <RotateCcw size={11} className="shrink-0 opacity-60" />}
              <span className="truncate">{m.meal_name}</span>
              <span className="text-zinc-600 tabular-nums">{Math.round(m.calories)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
