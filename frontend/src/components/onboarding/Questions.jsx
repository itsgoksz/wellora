import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ACTIVITY_LEVELS, CLIMATES, GOAL_TYPES, LIFE_STAGES, lowestHealthyWeight, getPacesForGoal, defaultPaceForGoal, calculateWeightLossPlan } from '../../utils/weightLossEngine';
import { triggerHaptic } from '../../utils/haptics';
import { useBackClose } from '../../utils/backStack';
import PaceStepper from '../PaceStepper';
import Shell, { primaryBtn } from './Shell';
import OptionList from './OptionList';
import { AgeWheel, HeightTape, WeightDial, TargetTrack } from './Controls';
import { GoalChart, Glasses, Plate, Pulse, PaceCurve } from './Visuals';

const GOAL_MORE = {
  lose_fat: 'You eat a little under what you burn.',
  maintain: 'You eat about what you burn.',
  build_muscle: 'Best alongside strength training.',
  gain_weight: 'You eat clearly over what you burn.',
};
const DIETS = [
  { key: 'veg', label: 'Vegetarian', desc: 'Dal, paneer, dairy and plants', more: 'Meal ideas lean on paneer, curd and pulses for protein.' },
  { key: 'eggetarian', label: 'Eggetarian', desc: 'Vegetarian, plus eggs', more: 'Egg dishes join your protein ideas.' },
  { key: 'non_veg', label: 'Non-vegetarian', desc: 'Chicken, fish and meat too', more: 'Lean chicken and fish show up in meal ideas.' },
  { key: 'vegan', label: 'Vegan', desc: 'Only plants, no dairy', more: 'No dairy or eggs in your meal ideas.' },
  { key: 'jain', label: 'Jain', desc: 'No root vegetables', more: 'Meal ideas leave out onion, garlic and potato.' },
];

const slide = {
  enter: (d) => ({ opacity: 0, x: d * 46, filter: 'blur(6px)' }),
  center: { opacity: 1, x: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } },
  exit: (d) => ({ opacity: 0, x: d * -46, filter: 'blur(6px)' }),
};

/** One question per screen. `v` holds the answers and `set(patch)` changes them. */
export default function Questions({ v, set, onBack, onDone, seen, markSeen, startAt = null, onStep }) {
  const plan = calculateWeightLossPlan(v);
  // also true when the plan holds the weight for someone: pregnant, breastfeeding, or already underweight
  const maintain = plan.goalType === 'maintain';
  const ids = ['goal', 'diet', 'you', ...(v.gender === 'female' ? ['stage'] : []), 'activity', 'water', ...(maintain ? [] : ['pace'])];
  const [index, setIndex] = useState(() => (startAt === 'last' ? ids.length - 1 : Math.max(0, ids.indexOf(startAt))));
  const [direction, setDirection] = useState(1);
  const [measure, setMeasure] = useState('age');
  const i = Math.min(index, ids.length - 1);
  const id = ids[i];

  const back = () => {
    if (i === 0) { onBack?.(); return; }
    setDirection(-1);
    setIndex(i - 1);
  };
  useEffect(() => { onStep?.(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => {
    triggerHaptic('light');
    // every measure gets looked at once, so nobody ends up with a plan for a made-up height or weight
    if (id === 'you' && unseen) { openMeasure(unseen.key); return; }
    if (i >= ids.length - 1) { onDone(); return; }
    if (ids[i + 1] === 'pace' && !seen.pace) {
      markSeen('pace');
      if (plan.paceExceedsSafe) set({ weeklyPaceKg: plan.safeMaxPaceKg });
    }
    setDirection(1);
    setIndex(i + 1);
  };
  useBackClose(i > 0, back);

  const pick = (patch) => { triggerHaptic('light'); set(patch); };

  const current = Number(v.currentWeightKg);
  const target = Number(v.targetWeightKg);
  const difference = Math.round(Math.abs(current - target) * 10) / 10;
  const losing = v.goalType === 'lose_fat';
  const wrongWay = !maintain && (losing ? target >= current : target <= current);
  const lowest = lowestHealthyWeight(v.heightCm);
  const tooLow = !maintain && losing && target < lowest;

  const measures = [
    { key: 'age', label: 'Age', unit: 'yrs', value: v.age },
    { key: 'height', label: 'Height', unit: 'cm', value: v.heightCm },
    { key: 'current', label: 'Current weight', unit: 'kg', value: v.currentWeightKg },
    ...(maintain ? [] : [{ key: 'target', label: 'Target weight', unit: 'kg', value: v.targetWeightKg }]),
  ];
  const control = {
    age: <AgeWheel value={v.age} onChange={(age) => set({ age })} />,
    height: <HeightTape value={v.heightCm} onChange={(heightCm) => set({ heightCm })} />,
    current: <WeightDial value={v.currentWeightKg} onChange={(currentWeightKg) => set({ currentWeightKg })} />,
    target: <TargetTrack value={v.targetWeightKg} current={current} heightCm={v.heightCm} onChange={(targetWeightKg) => set({ targetWeightKg })} />,
  };
  const shown = measures.some((m) => m.key === measure) ? measure : 'age';
  const openMeasure = (key) => {
    // the target starts on the side the goal asks for, a few kilos away
    if (key === 'target' && !seen.target) set({ targetWeightKg: losing ? Math.max(Math.min(lowest, current - 0.5), current - 5) : current + 5 });
    setMeasure(key);
    markSeen(key);
  };
  const unseen = measures.find((m) => !seen[m.key] && m.key !== shown);
  useEffect(() => { if (id === 'you') markSeen(shown); }, [id, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  // what still needs an answer before moving on, in words the button can show
  const missing = {
    goal: !v.goalType && 'Choose one to continue',
    diet: !v.dietPreference && 'Choose one to continue',
    you: !v.gender ? 'Choose male or female' : !unseen && (wrongWay || tooLow) && 'Check your target weight',
    stage: !v.lifeStage && 'Choose one to continue',
    activity: !v.activityLevel && 'Choose one to continue',
    water: !v.climate && 'Choose one to continue',
  }[id];

  const paces = getPacesForGoal(v.goalType);
  const weeksAt = (rate) => Math.max(1, Math.round(difference / (rate || 0.5)));
  // the engine's own figures, so this matches the plan screen (it can cap a pace that is too fast for someone)
  const weeks = plan.progress.weeksToGoal || weeksAt(Number(v.weeklyPaceKg));
  const date = plan.progress.targetDateFormatted;
  const chosen = paces.find((p) => p.rateKg === Number(v.weeklyPaceKg));

  const SCREENS = {
    goal: ['What brings you here?', 'Your daily targets are built around this.', (
      <>
        <GoalChart goal={v.goalType} />
        <OptionList selected={v.goalType} onSelect={(key) => pick({ goalType: key, weeklyPaceKg: defaultPaceForGoal(key) })}
          options={GOAL_TYPES.map((g) => ({ key: g.key, label: g.label, desc: g.sub, more: GOAL_MORE[g.key] }))} />
      </>
    )],
    diet: ['How do you eat?', 'So suggestions fit your plate.', (
      <>
        <Plate diet={v.dietPreference} />
        <OptionList compact selected={v.dietPreference} onSelect={(key) => pick({ dietPreference: key })} options={DIETS} />
      </>
    )],
    you: ['A little about you', 'Tap a card to set it.', (
      <>
        <div className="grid grid-cols-2 p-1 rounded-full bg-white/[0.05] border border-white/[0.08]">
          {[['male', 'Male'], ['female', 'Female']].map(([key, label]) => (
            <button key={key} type="button" aria-pressed={v.gender === key} onClick={() => pick({ gender: key })}
              className={`relative h-9 rounded-full text-[13.5px] font-semibold cursor-pointer ${v.gender === key ? 'text-zinc-950' : 'text-zinc-400'}`}>
              {v.gender === key && <motion.span layoutId="gender-on" transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-full bg-white" />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {measures.map((m) => {
            const on = m.key === shown;
            return (
              <button key={m.key} type="button" aria-pressed={on} onClick={() => { openMeasure(m.key); triggerHaptic('light'); }}
                className={`relative rounded-[18px] px-3.5 py-2.5 text-left cursor-pointer border ${on ? 'border-transparent' : 'border-white/[0.08] bg-white/[0.03]'}`}>
                {on && <motion.span layoutId="measure-on" transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-[18px] border border-violet-400/70 bg-violet-500/15" />}
                <span className="relative block text-[10px] font-semibold uppercase tracking-[0.13em] text-zinc-500">{m.label}</span>
                <span className="relative block mt-0.5 font-display text-[21px] leading-tight font-bold text-white tabular-nums">{seen[m.key] || on ? <>{m.value}<span className="ml-1 text-[11px] font-medium text-zinc-500">{m.unit}</span></> : <span className="text-[14px] font-semibold text-violet-300">Set</span>}</span>
              </button>
            );
          })}
        </div>
        <div className="rounded-[24px] border border-white/[0.08] bg-white/[0.04] p-3.5 min-h-[206px] flex items-center overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={shown} className="w-full" initial={{ opacity: 0, scale: 0.94, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: -8 }} transition={{ duration: 0.17 }}>
              {control[shown]}
            </motion.div>
          </AnimatePresence>
        </div>
        <p className={`min-h-[19px] text-center text-[12.5px] font-medium ${!unseen && (wrongWay || tooLow) ? 'text-amber-300' : 'text-zinc-400'}`}>
          {unseen ? '' : wrongWay
            ? `Set a target ${losing ? 'below' : 'above'} your current weight`
            : tooLow ? `The healthy range for your height starts at ${lowest} kg`
            : maintain && losing ? 'You are already light for your height, so your plan will hold your weight.'
            : <>BMI now {plan.progress.bmi}{!maintain && <> · <span className="text-white font-semibold tabular-nums">{difference} kg</span> to {v.goalType === 'lose_fat' ? 'lose' : 'gain'}</>}</>}
        </p>
      </>
    )],
    stage: ['Are you pregnant or breastfeeding?', 'It changes how much food and water you need.', (
      <OptionList selected={v.lifeStage} onSelect={(key) => pick({ lifeStage: key })} options={LIFE_STAGES} />
    )],
    water: ['How warm are your days?', 'Heat changes how much you need to drink.', (
      <>
        <Glasses ml={v.climate ? plan.waterSuggestedMl : null} />
        <OptionList selected={v.climate} onSelect={(key) => pick({ climate: key })} options={CLIMATES} />
        <p className="text-center text-[12px] leading-snug text-zinc-400">This is for drinking, on top of the water in your food. If a doctor has limited your fluids, set your own goal in Settings.</p>
      </>
    )],
    activity: ['How active is a normal week?', 'An honest guess is best. A connected watch adds detail later.', (
      <>
        <Pulse level={Math.max(0, ACTIVITY_LEVELS.findIndex((a) => a.key === v.activityLevel))} maintenance={v.activityLevel ? plan.tdee : null} />
        <OptionList compact selected={v.activityLevel} onSelect={(key) => pick({ activityLevel: key })}
          options={ACTIVITY_LEVELS.map((a) => ({ key: a.key, label: a.label, desc: a.desc }))} />
      </>
    )],
    pace: ['How fast do you want to go?', 'Gentle paces are easier to keep.', (
      <>
        <PaceCurve current={current} target={target} weeks={weeks} date={date} calories={plan.dailyCalorieTarget} longest={weeksAt(paces[0]?.rateKg)} />
        <div className={`grid gap-2 ${paces.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {paces.map((p) => {
            const on = p.rateKg === Number(v.weeklyPaceKg);
            return (
              <button key={p.key} type="button" aria-pressed={on} onClick={() => pick({ weeklyPaceKg: p.rateKg })}
                className={`relative rounded-[18px] px-3 py-2.5 text-left cursor-pointer border active:scale-[0.97] transition-transform ${on ? 'border-transparent' : 'border-white/[0.09] bg-white/[0.03]'}`}>
                {on && <motion.span layoutId="pace-on" transition={{ type: 'spring', stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-[18px] border border-violet-400/70 bg-violet-500/15" />}
                <span className="relative block font-display text-[19px] font-bold text-white leading-tight">{p.rateKg}<span className="text-[11px] font-medium text-zinc-500"> kg/wk</span></span>
                <span className={`relative block text-[11px] ${p.tag === 'Recommended' ? 'text-violet-300 font-semibold' : 'text-zinc-500'}`}>{p.tag}</span>
              </button>
            );
          })}
        </div>
        {plan.paceExceedsSafe ? (
          <button type="button" onClick={() => pick({ weeklyPaceKg: plan.safeMaxPaceKg })} className="w-full text-center text-[12px] leading-snug text-amber-300 cursor-pointer">
            This may cost you some muscle. <span className="font-semibold underline underline-offset-2">Use {plan.safeMaxPaceKg} kg a week</span>
          </button>
        ) : <p className="min-h-[18px] text-center text-[12px] text-zinc-400">{chosen?.desc || 'Your own pace'}</p>}
        <PaceStepper goalType={v.goalType} value={v.weeklyPaceKg} onChange={(weeklyPaceKg) => set({ weeklyPaceKg })} presets={paces} />
      </>
    )],
  };
  const [title, sub, body] = SCREENS[id];

  return (
    <Shell
      header={(
        <div className="flex items-center gap-3 h-11">
          <button type="button" onClick={back} aria-label="Back" className={`w-9 h-9 -ml-2 rounded-full flex items-center justify-center text-zinc-300 cursor-pointer ${i === 0 && !onBack ? 'invisible' : ''}`}>
            <ChevronLeft size={20} />
          </button>
          <div className="flex-1 h-1 rounded-full bg-white/10 overflow-hidden">
            <motion.div className="h-full rounded-full" style={{ background: 'linear-gradient(90deg, #7c3aed, #d946ef)' }}
              initial={false} animate={{ width: `${((i + 1) / ids.length) * 100}%` }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} />
          </div>
          <span className="text-[12px] text-zinc-500 tabular-nums w-8 text-right">{i + 1}/{ids.length}</span>
        </div>
      )}
      footer={(
        <button type="button" className={primaryBtn} onClick={next} disabled={Boolean(missing)}>
          {missing || (id === 'you' && unseen ? `Next: ${unseen.label.toLowerCase()}` : i === ids.length - 1 ? 'Reveal my plan' : 'Continue')}
          {!missing && <ChevronRight size={18} />}
        </button>
      )}
    >
      <AnimatePresence mode="wait" custom={direction} initial={false}>
        <motion.div key={id} custom={direction} variants={slide} initial="enter" animate="center" exit="exit" transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }} className="my-auto">
          <h2 className="font-display text-[27px] leading-[1.12] font-bold tracking-tight text-white">{title}</h2>
          <p className="mt-1.5 text-[13.5px] text-zinc-400">{sub}</p>
          <div className="mt-4 space-y-2.5">{body}</div>
        </motion.div>
      </AnimatePresence>
    </Shell>
  );
}
