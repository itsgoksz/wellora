import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  ACTIVITY_LEVELS, CLIMATES, LIFE_STAGES, PACE_RANGE, calculateWeightLossPlan, defaultPaceForGoal, getPacesForGoal,
  getSavedWeightProfile, lowestHealthyWeight, saveWeightProfile,
} from '../utils/weightLossEngine';
import { triggerHaptic } from '../utils/haptics';
import { saveBodyWeightToHealthKit } from '../utils/useAppleHealth';
import { localFetch } from '../utils/api';
import { useStore } from '../store/useStore';
import Sheet from './Sheet';
import { Label, Primary } from './arena/kit';
import { Card, Choices, Fold, NumberRow, Step } from './settings/fields';

const GOALS = [
  { key: 'lose_fat', label: 'Lose fat', desc: 'Eat a little less' },
  { key: 'maintain', label: 'Maintain', desc: 'Stay as you are' },
  { key: 'build_muscle', label: 'Build muscle', desc: 'Eat a little more' },
  { key: 'gain_weight', label: 'Gain weight', desc: 'Eat a lot more' },
];

const fromProfile = (p) => ({
  goalType: p.goalType || 'lose_fat', gender: p.gender || 'male', age: p.age || 28, heightCm: p.heightCm || 175,
  currentWeightKg: p.currentWeightKg || 80, targetWeightKg: p.targetWeightKg || 72, activityLevel: p.activityLevel || 'moderate',
  weeklyPaceKg: p.weeklyPaceKg || defaultPaceForGoal(p.goalType), climate: p.climate || 'warm', lifeStage: p.lifeStage || 'none',
  waterGoalMl: p.waterGoalMl || null, bodyFatPct: p.bodyFatPct || null, targetBodyFatPct: p.targetBodyFatPct || null,
});

const Section = ({ title, children }) => <section><h3 className="px-1 mb-2.5 leading-none"><Label>{title}</Label></h3>{children}</section>;
const Note = ({ children }) => <p className="mt-2.5 px-1 text-[13px] leading-snug text-amber-400">{children}</p>;
const Fact = ({ label, value }) => <div className="flex justify-between gap-3 text-[13.5px]"><span className="text-zinc-400">{label}</span><span className="text-white tabular-nums">{value}</span></div>;

/** The plan editor. The daily numbers stay in view at the bottom and change with every answer. */
export default function WeightLossModal({ isOpen, onClose, onProfileSaved }) {
  const setModalOpen = useStore((s) => s.setModalOpen);
  useEffect(() => {
    setModalOpen('weight', isOpen);
    return () => setModalOpen('weight', false);
  }, [isOpen, setModalOpen]);

  const [profile, setProfile] = useState(getSavedWeightProfile);
  const [d, setD] = useState(() => fromProfile(profile));
  const [fold, setFold] = useState(null);
  // start from what is saved each time it opens
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      const saved = getSavedWeightProfile();
      setProfile(saved);
      setD(fromProfile(saved));
      setFold(null);
    }
  }
  const set = (patch) => setD((v) => ({ ...v, ...patch }));
  const toggle = (key) => setFold((f) => (f === key ? null : key));

  // a lean mass reading belongs to the body fat reading it came with
  const bodyFatEdited = d.bodyFatPct !== (profile.bodyFatPct || null);
  const answers = useMemo(() => ({ ...d, lifeStage: d.gender === 'female' ? d.lifeStage : null }), [d]);
  const plan = useMemo(() => calculateWeightLossPlan({
    ...answers, dietPreference: profile.dietPreference, leanMassKg: bodyFatEdited ? null : profile.leanMassKg, maintenanceOffsetKcal: profile.maintenanceOffsetKcal,
  }), [answers, profile, bodyFatEdited]);

  const losing = d.goalType === 'lose_fat';
  const holding = plan.goalType === 'maintain'; // chosen, or kept steady for someone pregnant, breastfeeding or underweight
  const wrongWay = (goal, now, target) => (goal === 'lose_fat' ? target >= now : goal !== 'maintain' && target <= now);
  const lowest = lowestHealthyWeight(d.heightCm);
  // someone who reached a saved target can still log a new weight without picking another one
  const sameTarget = profile.isInitialized && d.goalType === profile.goalType && d.targetWeightKg === profile.targetWeightKg;
  const reached = sameTarget && !holding && wrongWay(d.goalType, d.currentWeightKg, d.targetWeightKg);
  const problem = holding || reached ? '' : wrongWay(d.goalType, d.currentWeightKg, d.targetWeightKg)
    ? `Set a target ${losing ? 'below' : 'above'} your weight now.`
    : losing && d.targetWeightKg < lowest ? `The healthy range for your height starts at ${lowest} kg.` : '';

  const pickGoal = (goalType) => {
    triggerHaptic('light');
    const now = d.currentWeightKg;
    const next = { goalType, weeklyPaceKg: defaultPaceForGoal(goalType) };
    if (wrongWay(goalType, now, d.targetWeightKg)) next.targetWeightKg = goalType === 'lose_fat' ? Math.max(Math.min(lowest, now - 0.5), now - 5) : now + 5;
    set(next);
  };
  const [slowest, fastest] = PACE_RANGE[d.goalType] || [0.1, 1];
  const pace = (by) => set({ weeklyPaceKg: Math.round(Math.min(fastest, Math.max(slowest, d.weeklyPaceKg + by)) * 100) / 100 });
  const date = new Date(plan.progress.targetDateIso);
  const when = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
  const warnings = plan.warnings.filter((w) => !w.startsWith('Heads-up') && !w.startsWith('Your target weight'));
  const body = plan.bodyComp;

  const save = () => {
    const saved = saveWeightProfile({
      ...answers,
      ...(bodyFatEdited ? { leanMassKg: null } : {}),
      // a new goal starts from today's weight, so progress is not measured from an old one
      ...(!profile.isInitialized || profile.goalType !== d.goalType ? { startingWeightKg: d.currentWeightKg } : {}),
    });
    if (d.currentWeightKg !== profile.currentWeightKg) Promise.resolve(saveBodyWeightToHealthKit(d.currentWeightKg)).catch(() => {});
    // developer server, when there is one
    localFetch('/api/users/1/profile', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(2500),
      body: JSON.stringify({ gender: d.gender, age: d.age, height_cm: d.heightCm, current_weight_kg: d.currentWeightKg, target_weight_kg: d.targetWeightKg, activity_level: d.activityLevel, weekly_pace_kg: d.weeklyPaceKg, goal_type: d.goalType }),
    }).catch(() => {});
    triggerHaptic('success');
    onProfileSaved?.(saved);
    onClose();
  };

  const daily = [
    ['Calories', plan.dailyCalorieTarget.toLocaleString('en-US'), '', '#f59e0b'],
    ['Protein', plan.macros.proteinG, 'g', '#9b6bff'],
    ['Carbs', plan.macros.carbsG, 'g', '#f08a4b'],
    ['Fat', plan.macros.fatsG, 'g', '#e0567a'],
    ['Water', (plan.waterTargetMl / 1000).toFixed(2).replace(/0$/, ''), 'L', '#22b8d6'],
  ];
  const footer = (
    <>
      <div className="mb-3.5 flex justify-between" aria-live="polite">
        {daily.map(([label, value, unit, color]) => (
          <div key={label}>
            <p className="flex items-center gap-1 text-[11px] text-zinc-500"><span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />{label}</p>
            <p className="mt-0.5 font-display text-[16px] font-semibold text-white tabular-nums">{value}<span className="ml-0.5 text-[11px] font-medium text-zinc-500">{unit}</span></p>
          </div>
        ))}
      </div>
      <Primary className="w-full" disabled={Boolean(problem) && !sameTarget} onClick={save}>{problem && !sameTarget ? 'Check your target weight' : 'Save plan'}</Primary>
    </>
  );

  return (
    <Sheet open={isOpen} title="Your plan" onClose={onClose} footer={footer}>
      <div className="space-y-6">
        <div role="radiogroup" aria-label="Goal" className="grid grid-cols-2 gap-2">
          {GOALS.map((g) => {
            const on = d.goalType === g.key;
            return (
              <button key={g.key} type="button" role="radio" aria-checked={on} onClick={() => pickGoal(g.key)}
                className={`px-4 py-3 rounded-[20px] text-left cursor-pointer active:scale-[0.98] transition-transform ${on ? 'bg-violet-500/20' : 'sheet-card bg-white/[0.05]'}`} style={on ? { boxShadow: 'inset 0 0 0 1.5px #8b5cf6' } : undefined}>
                <span className="block text-[15px] font-semibold text-white">{g.label}</span>
                <span className="block mt-0.5 text-[12.5px] text-zinc-400">{g.desc}</span>
              </button>
            );
          })}
        </div>
        {warnings.length > 0 && <div className="!mt-3">{warnings.map((w) => <Note key={w}>{w}</Note>)}</div>}

        {!holding && (
          <Section title="Pace">
            <div className="sheet-card rounded-[22px] bg-white/[0.05] p-4">
              <div className="flex items-center justify-between">
                <Step label="Slower" onClick={() => pace(-0.05)}><Minus size={15} /></Step>
                <p className="font-display text-[26px] leading-none font-semibold text-white tabular-nums">{d.weeklyPaceKg}<span className="ml-1 text-[13px] font-medium text-zinc-500">kg a week</span></p>
                <Step label="Faster" onClick={() => pace(0.05)}><Plus size={15} /></Step>
              </div>
              <div className="mt-4 flex gap-1.5">
                {getPacesForGoal(d.goalType).map((p) => {
                  const on = p.rateKg === d.weeklyPaceKg;
                  return <button key={p.key} type="button" aria-pressed={on} onClick={() => { triggerHaptic('light'); set({ weeklyPaceKg: p.rateKg }); }} className={`flex-1 h-9 rounded-full text-[13px] font-medium tabular-nums cursor-pointer active:scale-95 transition-transform ${on ? 'bg-white text-black' : 'bg-white/[0.07] text-zinc-300'}`}>{p.rateKg}</button>;
                })}
              </div>
              {!problem && !reached && <p className="mt-3.5 text-center text-[13px] text-zinc-400">You reach {d.targetWeightKg} kg around {when}</p>}
            </div>
            {plan.paceExceedsSafe && (
              <Note>This may cost you some muscle. <button type="button" onClick={() => { triggerHaptic('light'); set({ weeklyPaceKg: plan.safeMaxPaceKg }); }} className="font-semibold underline underline-offset-2 cursor-pointer">Use {plan.safeMaxPaceKg} kg a week</button></Note>
            )}
            {plan.isFloorEnforced && <Note>Your calories stay at {plan.safetyFloor.toLocaleString('en-US')}, the lowest we go, so this will take a little longer.</Note>}
          </Section>
        )}

        <Section title="About you">
          <Card>
            <NumberRow label="Weight now" unit="kg" value={d.currentWeightKg} min={35} max={250} step={0.5} onChange={(currentWeightKg) => set({ currentWeightKg })} />
            {!holding && <NumberRow label="Target weight" unit="kg" value={d.targetWeightKg} min={35} max={250} step={0.5} onChange={(targetWeightKg) => set({ targetWeightKg })} />}
            <NumberRow label="Height" unit="cm" value={d.heightCm} min={120} max={230} onChange={(heightCm) => set({ heightCm })} />
            <NumberRow label="Age" unit="yrs" value={d.age} min={16} max={95} onChange={(age) => set({ age })} />
            <div className="h-[58px] pl-4 pr-3 flex items-center justify-between">
              <span className="text-[15px] text-white">Sex</span>
              <div role="radiogroup" aria-label="Sex" className="flex p-1 rounded-full bg-white/[0.07]">
                {[['male', 'Male'], ['female', 'Female']].map(([key, label]) => (
                  <button key={key} type="button" role="radio" aria-checked={d.gender === key} onClick={() => { triggerHaptic('light'); set({ gender: key }); }} className={`h-8 px-4 rounded-full text-[13px] font-medium cursor-pointer ${d.gender === key ? 'bg-white text-black' : 'text-zinc-400'}`}>{label}</button>
                ))}
              </div>
            </div>
            {d.gender === 'female' && (
              <Fold label="Pregnant or nursing" value={LIFE_STAGES.find((s) => s.key === d.lifeStage)?.label} open={fold === 'stage'} onToggle={() => toggle('stage')}>
                <Choices label="Pregnant or nursing" options={LIFE_STAGES} value={d.lifeStage} onChange={(lifeStage) => { set({ lifeStage }); setFold(null); }} />
              </Fold>
            )}
          </Card>
          {reached && <p className="mt-2.5 px-1 text-[13px] leading-snug text-emerald-400">You have reached your target. Choose Maintain to hold it, or set a new one.</p>}
          {problem && <Note>{problem}</Note>}
        </Section>

        <Section title="Your days">
          <Card>
            <Fold label="Activity" value={ACTIVITY_LEVELS.find((a) => a.key === d.activityLevel)?.label} open={fold === 'activity'} onToggle={() => toggle('activity')}>
              <Choices label="Activity" options={ACTIVITY_LEVELS} value={d.activityLevel} onChange={(activityLevel) => { set({ activityLevel }); setFold(null); }} />
            </Fold>
            <Fold label="Weather" value={CLIMATES.find((c) => c.key === d.climate)?.label} open={fold === 'climate'} onToggle={() => toggle('climate')}>
              <Choices label="Weather" options={CLIMATES} value={d.climate} onChange={(climate) => { set({ climate }); setFold(null); }} />
            </Fold>
            <NumberRow label="Own water goal" unit="ml" optional value={d.waterGoalMl} placeholder={plan.waterSuggestedMl.toLocaleString('en-US')} min={500} max={6000} onChange={(waterGoalMl) => set({ waterGoalMl })} />
          </Card>
          <p className="mt-2.5 px-1 text-[12.5px] leading-snug text-zinc-500">Leave the water goal empty to use the one worked out for you. Fill it in if a doctor has given you a limit.</p>
        </Section>

        <Section title="More detail">
          <Card>
            <Fold label="Body fat" value={d.bodyFatPct ? `${d.bodyFatPct}%` : 'Optional'} open={fold === 'fat'} onToggle={() => toggle('fat')}>
              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                <NumberRow label="Body fat now" unit="%" optional value={d.bodyFatPct} min={4} max={60} onChange={(bodyFatPct) => set({ bodyFatPct })} />
                <NumberRow label="Target" unit="%" optional value={d.targetBodyFatPct} min={4} max={60} onChange={(targetBodyFatPct) => set({ targetBodyFatPct })} />
              </div>
              <div className="px-4 pb-4 pt-1 text-[12.5px] leading-snug text-zinc-400">
                {body?.targetWeightFromBf ? (
                  <>
                    At {body.targetBodyFatPct}% you would weigh about {body.targetWeightFromBf} kg if you keep your muscle.
                    {losing && body.targetWeightFromBf < d.currentWeightKg && body.targetWeightFromBf >= lowest && body.targetWeightFromBf !== d.targetWeightKg && (
                      <button type="button" onClick={() => { triggerHaptic('light'); set({ targetWeightKg: body.targetWeightFromBf }); }} className="ml-1 font-semibold text-violet-300 cursor-pointer">Make it my target</button>
                    )}
                  </>
                ) : profile.bodyFatPct && profile.weightSource && !bodyFatEdited ? `Read from ${profile.weightSource}.` : 'This makes calories and protein more exact. A smart scale can fill it in through your health app.'}
              </div>
            </Fold>
            <Fold label="How it is worked out" open={fold === 'why'} onToggle={() => toggle('why')}>
              <div className="px-4 pb-4 space-y-2">
                <Fact label="Your body at rest" value={`${plan.bmr.toLocaleString('en-US')} kcal`} />
                <Fact label="With your activity" value={`${plan.tdee.toLocaleString('en-US')} kcal`} />
                {!holding && <Fact label={plan.goalType === 'lose_fat' ? 'Less, to lose' : 'More, to gain'} value={`${(plan.dailyDeficit || plan.dailySurplus).toLocaleString('en-US')} kcal`} />}
                <Fact label={`Protein for each kg of ${plan.rationale.proteinBasis}`} value={`${plan.rationale.proteinPerKg} g`} />
                <Fact label="Fibre" value={`${plan.macros.fibreG} g`} />
                {plan.rationale.calibrationKcal !== 0 && <Fact label="Learned from your own logs" value={`${plan.rationale.calibrationKcal > 0 ? '+' : ''}${plan.rationale.calibrationKcal} kcal`} />}
                <p className="pt-1 text-[12px] leading-snug text-zinc-500">A general guide, not medical advice.</p>
              </div>
            </Fold>
          </Card>
        </Section>
      </div>
    </Sheet>
  );
}
