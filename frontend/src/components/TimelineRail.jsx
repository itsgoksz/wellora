import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { defaultSlotForNow } from '../utils/mealSlots';
import { useStore } from '../store/useStore';
import { MACRO_COLORS } from '../utils/macroColors';

// One clear tone per part of the day: dark teal green, teal, orchid, rose, ice blue.
export const SLOT_THEME = {
  breakfast: ['#7fdcc4', '#0f9a80'],
  morning_snack: ['#86e6d6', '#2fb8a8'],
  lunch: ['#d6b8ff', '#9a6bf0'],
  evening_snack: ['#ffb3cc', '#ee6c9c'],
  dinner: ['#adc8ff', '#5f88ea'],
};

// How a balanced day spreads the budget across the five slots.
const SHARE = { breakfast: 0.25, morning_snack: 0.10, lunch: 0.30, evening_snack: 0.10, dinner: 0.25 };
const KEYS = ['breakfast', 'morning_snack', 'lunch', 'evening_snack', 'dinner'];

/** Minute-resolution clock (one timer, only while today is on screen). */
function useClock(active) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => { if (!document.hidden) setNow(new Date()); }, 60000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** One card per meal slot, joined by a rail. Slots are the user's own choice, so late logging still lands in the right place. */
export default function TimelineRail({ groups, onAdd, renderMeal, isToday = true, goal = 2000 }) {
  const reduce = useReducedMotion();
  const light = useStore((st) => st.theme) === 'light';
  const ink = light ? '52,40,98' : '255,255,255'; // the colour hairlines and fills are drawn in
  const now = useClock(isToday);
  const curIdx = isToday ? KEYS.indexOf(defaultSlotForNow(now)) : 4;
  const total = groups.reduce((s, g) => s + g.kcal, 0);
  const heaviest = groups.reduce((a, g) => (g.kcal > (a?.kcal || 0) ? g : a), null);
  const missing = groups.map((g, i) => g.meals.length === 0 && i < curIdx);
  const fade = reduce ? {} : { initial: { opacity: 0, y: 10 } };

  return (
    <div>
      {/* ── Meals by time of day ───────────────────────────── */}
      {groups.map((g, idx) => {
        const empty = g.meals.length === 0;
        const nextEmpty = groups[idx + 1] ? groups[idx + 1].meals.length === 0 : false;
        const aim = Math.round(SHARE[g.key] * goal) || 1;
        const frac = g.kcal / aim;
        const hot = frac > 1.15;
        const isNow = isToday && idx === curIdx;
        const grams = g.meals.reduce((a, m) => ({ p: a.p + (m.protein || 0), c: a.c + (m.carbs || 0), f: a.f + (m.fats || 0) }), { p: 0, c: 0, f: 0 });
        const tone = SLOT_THEME[g.key] || SLOT_THEME.breakfast;
        const liquid = hot ? 'linear-gradient(to top,rgba(226,110,124,0.55),rgba(226,110,124,0.12))' : 'linear-gradient(to top,rgba(240,196,160,0.5),rgba(240,196,160,0.1))';
        return (
          <motion.div key={g.key} className="flex gap-3" {...fade} whileInView={reduce ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true, margin: '-8% 0px' }} transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: Math.min(idx, 2) * 0.05 }}>
            <div className="flex flex-col items-center w-10 shrink-0">
              {/* a small glass tube that fills toward this meal's aim */}
              <div className="relative w-[32px] h-[48px] shrink-0 rounded-full overflow-hidden" role="img" aria-label={`${g.label}${empty ? ', nothing logged' : `, ${Math.round(frac * 100)}% of aim`}`}
                style={empty
                  ? { border: `1px dashed rgba(${ink},0.26)`, background: `rgba(${ink},0.02)` }
                  : { background: `rgba(${ink},0.035)`, boxShadow: light ? 'inset 0 1px 3px rgba(60,40,110,0.18), 0 0 0 1px rgba(60,40,110,0.12)' : 'inset 0 1px 4px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.09)' }}>
                {!empty && (
                  <motion.div className="absolute inset-x-0 bottom-0" style={{ background: liquid }}
                    initial={reduce ? false : { height: '0%' }} whileInView={{ height: `${Math.min(100, frac * 100)}%` }} viewport={{ once: true }} transition={{ duration: reduce ? 0 : 1.1, ease: [0.16, 1, 0.3, 1] }}>
                    <span className="absolute inset-x-1.5 top-0 h-px rounded-full" style={{ background: hot ? 'rgba(255,170,170,0.8)' : 'rgba(255,226,200,0.8)' }} />
                  </motion.div>
                )}
                {!empty && <span className="absolute inset-y-2 left-[5px] w-[2px] rounded-full" style={{ background: `rgba(${ink},0.14)` }} />}
              </div>
              {isNow && <span className="absolute mt-[-3px] ml-7 w-2 h-2 rounded-full border-2" style={{ background: light ? '#6d46d8' : '#f6ece4', borderColor: light ? '#fff' : '#12060b' }} title="Now" />}
              {!empty && <span className="mt-1 font-mono text-[9px] tabular-nums" style={{ color: hot ? (light ? '#b4374f' : '#e59a9f') : `rgba(${light ? '52,40,98' : '246,236,228'},0.55)` }}>{Math.round(frac * 100)}%</span>}
              {groups[idx + 1] && (
                <div className="flex-1 my-1 min-h-[18px] w-px"
                  style={empty || nextEmpty
                    ? { backgroundImage: `repeating-linear-gradient(180deg, rgba(${ink},0.3) 0 3px, transparent 3px 7px)` }
                    : { background: `rgba(${ink},0.18)` }} />
              )}
            </div>

            <div className="flex-1 min-w-0 pb-6">
              {empty ? (
                <button type="button" onClick={() => onAdd(g.key)} className="w-full min-h-[50px] flex items-center justify-between text-left cursor-pointer group">
                  <span className="leading-tight">
                    {missing[idx] && <span className="block text-[10px] text-zinc-500">Not logged yet</span>}
                    <span className="block text-[15px] font-medium mt-0.5 text-zinc-200">{g.label} <span className="text-[11px] font-normal text-zinc-500">· aim ~{aim} kcal</span></span>
                  </span>
                  <span className="text-[11px] px-3 py-1.5 rounded-full border border-white/15 text-zinc-300 group-active:scale-95 transition-transform">+ Add</span>
                </button>
              ) : (
                <section className="relative rounded-[28px] overflow-hidden isolate"
                  style={{
                    background: light
                      ? `linear-gradient(160deg, ${tone[1]}38, transparent 60%), linear-gradient(155deg, rgba(255,255,255,0.78), rgba(255,255,255,0.40) 55%, rgba(255,255,255,0.62))`
                      : `linear-gradient(160deg, ${tone[1]}22, transparent 60%), linear-gradient(155deg, rgba(0,0,0,0.30), rgba(0,0,0,0.38) 50%, rgba(0,0,0,0.30)), linear-gradient(155deg, rgba(255,255,255,0.05), rgba(255,255,255,0.008) 50%, rgba(255,255,255,0.02))`,
                    boxShadow: light
                      ? `inset 0 0 0 1px rgba(255,255,255,0.45), inset 0 1.5px 0 rgba(255,255,255,0.9), inset 0 -1px 0 ${tone[1]}44, 0 20px 30px -26px ${tone[1]}99, 0 6px 14px -12px rgba(60,40,110,0.22)`
                      : `inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 1.5px 0 rgba(255,255,255,0.38), inset 0 -1.5px 0 ${tone[1]}55, 0 24px 34px -26px rgba(0,0,0,0.95), 0 8px 16px -12px rgba(0,0,0,0.7)`,
                  }}>
                  {/* a faint, dark tint of this meal's colour deep in the glass */}
                  <span aria-hidden className="pointer-events-none absolute -z-10 -top-20 -left-14 w-60 h-48 rounded-full blur-3xl" style={{ background: tone[1], opacity: light ? 0.2 : 0.14 }} />
                  <span aria-hidden className="pointer-events-none absolute -z-10 -bottom-24 -right-16 w-56 h-44 rounded-full blur-3xl" style={{ background: tone[1], opacity: light ? 0.14 : 0.07 }} />
                  {/* a soft reflection across the top */}
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[38%] rounded-t-[28px]" style={{ background: `linear-gradient(180deg, rgba(255,255,255,${light ? 0.4 : 0.07}), transparent)` }} />
                  <div className="px-5 pt-5 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1 leading-tight">
                        <p className="text-[17px] font-semibold tracking-tight text-white">{g.label}</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">{g.meals.length} {g.meals.length === 1 ? 'item' : 'items'} · {Math.round(frac * 100)}% of aim</p>
                      </div>
                      <div className="text-right leading-none tabular-nums shrink-0">
                        <p><span className="font-display text-[29px] font-light tracking-tight text-white">{Math.round(g.kcal)}</span><span className="ml-1 text-[10px] uppercase tracking-wider text-zinc-500">kcal</span></p>
                        <p className="mt-1.5 text-[10px] text-zinc-500">of ~{aim}</p>
                      </div>
                    </div>
                    {/* the grams that made up this meal */}
                    <div className="mt-3.5 flex items-center gap-4 text-[11px] tabular-nums text-zinc-500">
                      {[['Protein', 'protein', grams.p], ['Carbs', 'carbs', grams.c], ['Fat', 'fat', grams.f]].map(([n, m, v]) => (
                        <span key={n} className="inline-flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: MACRO_COLORS[m][light ? 1 : 0] }} />
                          {n} <span className="font-medium text-zinc-300">{Math.round(v)}g</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="mx-2 divide-y divide-white/[0.05]" style={{ borderTop: `1px solid rgba(${ink},0.06)` }}>
                    {g.meals.map((m, i) => renderMeal(m, i))}
                  </div>
                  <button type="button" onClick={() => onAdd(g.key)} className="group w-full py-3.5 flex items-center justify-center gap-2 text-[12.5px] font-medium text-zinc-400 hover:text-zinc-200 cursor-pointer transition-colors" style={{ borderTop: `1px solid rgba(${ink},0.06)` }}>
                    <span className="flex items-center justify-center w-[17px] h-[17px] rounded-full group-active:scale-90 transition-transform" style={{ boxShadow: `inset 0 0 0 1px ${tone[1]}${light ? '66' : '88'}`, color: light ? tone[1] : tone[0] }}><svg viewBox="0 0 10 10" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><path d="M5 1.5v7M1.5 5h7" /></svg></span>
                    Add to {g.label.toLowerCase()}
                  </button>
                </section>
              )}
            </div>
          </motion.div>
        );
      })}

      {total > 0 && heaviest && (
        <div className="mt-2 flex justify-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11.5px] text-zinc-400" style={{ boxShadow: `inset 0 0 0 1px rgba(${ink},0.09)`, background: `linear-gradient(180deg, rgba(${ink},0.05), rgba(${ink},0.015))` }}>
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400" style={{ boxShadow: '0 0 8px rgba(167,139,250,0.9)' }} />
            <span>Biggest meal <span className="text-white font-semibold">{heaviest.label}</span></span>
            <span className="text-violet-300 font-semibold tabular-nums">{Math.round((heaviest.kcal / total) * 100)}%</span>
          </div>
        </div>
      )}
    </div>
  );
}
