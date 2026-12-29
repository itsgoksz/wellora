import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight, MapPin, Sparkles } from 'lucide-react';
import { useStore } from '../store/useStore';
import { getLocalTodayDate, mergeRemoteMeals, mergeRemoteWater } from '../utils/offlineStore';
import { fetchRecentMealsFromSupabase, fetchRecentWaterFromSupabase } from '../utils/supabase';
import { getSavedWeightProfile } from '../utils/weightLossEngine';
import { HEVY_EVENT } from '../utils/hevy';
import { triggerHaptic } from '../utils/haptics';
import { playCelebrationChime } from '../utils/audio';
import { ARM, HEAD, LEG, MIRROR, TORSO, mirrorD } from '../utils/bodyShapes';
import { PARTS, PART_KEYS, THALI_SLOTS, XP, loadLevel } from '../utils/levelEngine';

const SEEN_KEY = 'wellora_level_seen';
const REFRESH_ON = ['wellora:dataUpdated', 'wellora:mealDeleted', 'wellora:movement-updated', HEVY_EVENT];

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
    <svg viewBox="8 -2 84 218" className="w-[112px] h-[290px] shrink-0 overflow-visible" role="img" aria-label="Your body, lit up by what you log">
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

function Bar({ pct, color, className = 'h-[3px]' }) {
  return (
    <div className={`${className} rounded-full bg-white/[0.08] overflow-hidden`}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color, transition: 'width .8s cubic-bezier(.16,1,.3,1)' }} />
    </div>
  );
}

/** Arena: the user's level as a living body, today's Full Thali and one daily quest. */
export default function LevelCard({ selectedDate, steps }) {
  const navigate = useNavigate();
  const light = useStore((s) => s.theme) === 'light';
  const today = getLocalTodayDate();
  const date = selectedDate && selectedDate <= today ? selectedDate : today;
  const isToday = date === today;

  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    REFRESH_ON.forEach((e) => window.addEventListener(e, bump));
    return () => REFRESH_ON.forEach((e) => window.removeEventListener(e, bump));
  }, []);

  // Home only keeps the last 14 days in sync. Levels need the whole history, so a signed-in user on a new phone
  // gets it pulled once; the merge announces itself and the card recounts.
  const userId = useStore((s) => s.authSession)?.user?.id;
  useEffect(() => {
    if (!userId) return;
    const key = `wellora_history_pulled_${userId}`;
    try { if (localStorage.getItem(key)) return; } catch { return; }
    Promise.all([fetchRecentMealsFromSupabase(400), fetchRecentWaterFromSupabase(400)]).then(([meals, water]) => {
      mergeRemoteMeals(meals);
      mergeRemoteWater(water);
      if (meals.length || water.length) try { localStorage.setItem(key, '1'); } catch { /* tried again next time */ }
    });
  }, [userId]);

  const data = useMemo(
    () => loadLevel({ today, date, profile: getSavedWeightProfile() }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, date, version, steps]
  );

  const [selected, setSelected] = useState(null);
  const pick = (k) => { triggerHaptic('light'); setSelected((cur) => (cur === k ? null : k)); };

  // The level last shown to the user. The first visit counts everything already logged, so it gets its own line.
  const [seen] = useState(() => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { return data.level; } });
  const news = data.level > seen
    ? (seen === 0 ? (data.level > 1 ? 'Everything you already logged counts towards your level.' : null) : `You reached level ${data.level}.`)
    : null;
  useEffect(() => {
    let last = 0;
    try { last = Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { /* ignore */ }
    if (data.level === last) return;
    if (last > 0 && data.level > last) { triggerHaptic('success'); playCelebrationChime(); }
    try { localStorage.setItem(SEEN_KEY, String(data.level)); } catch { /* ignore */ }
  }, [data.level]);

  const { day, quest, stop } = data;
  const missing = THALI_SLOTS.filter((s) => !day.slots.has(s));
  const panel = light
    ? { background: 'linear-gradient(180deg,#ffffff,#f6f3fc)', borderColor: 'rgba(100,80,160,0.14)', boxShadow: '0 18px 36px -22px rgba(70,50,130,0.4), 0 1px 3px rgba(70,50,130,0.06)' }
    : { background: 'radial-gradient(80% 60% at 18% 30%, rgba(126,92,210,0.16), transparent 70%), linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.015) 40%), #0c0d0d' };

  return (
    <section aria-label="Your level" className="relative overflow-hidden rounded-[28px] border border-white/[0.08] select-none" style={panel}>
      <div className="flex items-center gap-4 px-5 pt-5">
        <LivingBody parts={data.parts} selected={selected} onSelect={pick} light={light} />

        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Level</p>
          <div className="flex items-end justify-between gap-2">
            <span className="font-display text-[52px] leading-none font-semibold text-white tabular-nums">{data.level}</span>
            {day.xp > 0 && <span className="mb-1.5 text-[12px] font-semibold tabular-nums text-emerald-400">+{day.xp} XP{isToday ? ' today' : ''}</span>}
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-zinc-300"><MapPin size={12} className="text-zinc-500 shrink-0" />{stop.name}</p>
          <Bar className="mt-3 h-1.5" pct={data.pct} color="linear-gradient(90deg,#8f63f5,#c08bff)" />
          <p className="mt-1.5 text-[11.5px] text-zinc-500 tabular-nums">
            {data.toNext.toLocaleString('en-IN')} XP to level {data.level + 1}{stop.nextLevel === data.level + 1 ? ` and ${stop.next}` : ''}
          </p>

          <div className="mt-3 -mx-1.5">
            {PART_KEYS.map((k) => (
              <button key={k} type="button" onClick={() => pick(k)} aria-pressed={selected === k}
                className={`w-full grid grid-cols-[58px_1fr_auto] items-center gap-2 px-1.5 py-[7px] rounded-lg text-left cursor-pointer transition-colors ${selected === k ? 'bg-white/[0.07]' : ''}`}>
                <span className="text-[12px] text-zinc-300">{PARTS[k].label}</span>
                <Bar pct={data.parts[k].pct} color={PARTS[k].color} />
                <span className="text-[11px] text-zinc-500 tabular-nums w-7 text-right">Lv {data.parts[k].level}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="px-5 pt-2 pb-4 text-[11.5px] text-zinc-500 min-h-[40px]" aria-live="polite">
        {selected
          ? <><b className="font-semibold text-zinc-300">{PARTS[selected].label}</b> grows from {PARTS[selected].from[0].toLowerCase() + PARTS[selected].from.slice(1)}.{data.parts[selected].today > 0 ? ` +${data.parts[selected].today} XP ${isToday ? 'today' : 'that day'}.` : ''}</>
          : news || 'Tap a body part to see what feeds it. These are game levels, not health readings.'}
      </p>

      {/* Full Thali */}
      <div className="flex items-center gap-4 px-5 py-4 border-t border-white/[0.07]">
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
    </section>
  );
}
