import { ChevronRight } from 'lucide-react';
import { Label, Panel } from '../arena/kit';

const GOAL = { lose_fat: 'Losing fat', maintain: 'Holding steady', build_muscle: 'Building muscle', gain_weight: 'Gaining weight' };
const kg = (n) => Math.round(Number(n) * 10) / 10;

/** The plan at a glance: where the weight is between start and goal, and the three numbers that matter each day. */
export default function PlanCard({ profile, onEdit }) {
  if (!profile.isInitialized) {
    return (
      <Panel as="button" type="button" onClick={onEdit} className="w-full p-5 flex items-center gap-4 text-left cursor-pointer active:scale-[0.99] transition-transform">
        <span className="flex-1">
          <span className="block text-[17px] font-semibold text-white">Set up your plan</span>
          <span className="block mt-1 text-[13.5px] leading-snug text-zinc-400">Add your details to get calories, protein and water worked out for you.</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-violet-300" />
      </Panel>
    );
  }
  const plan = profile.plan;
  const now = kg(profile.currentWeightKg);
  const target = kg(profile.targetWeightKg);
  const start = kg(profile.startingWeightKg || now);
  const holding = plan.goalType === 'maintain';
  const span = target - start;
  const done = span ? Math.max(0, Math.min(1, (now - start) / span)) : 0;
  const left = kg(Math.abs(target - now));
  const date = new Date(plan.progress.targetDateIso);
  const when = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
  const reached = !holding && (span > 0 ? now >= target : now <= target);
  const facts = [
    { label: 'Calories', value: plan.dailyCalorieTarget.toLocaleString('en-US'), unit: 'kcal', color: '#f59e0b' },
    { label: 'Protein', value: plan.macros.proteinG, unit: 'g', color: '#9b6bff' },
    { label: 'Water', value: (plan.waterTargetMl / 1000).toFixed(2).replace(/0$/, ''), unit: 'L', color: '#22b8d6' },
  ];
  return (
    <Panel as="button" type="button" onClick={onEdit} className="block w-full text-left cursor-pointer active:scale-[0.99] transition-transform">
      <span aria-hidden="true" className="absolute -top-28 -right-16 w-72 h-72 rounded-full pointer-events-none" style={{ background: 'radial-gradient(closest-side, rgba(139,92,246,0.3), transparent)' }} />
      <span className="relative block p-5">
        <span className="flex items-center justify-between">
          <Label>Your plan</Label>
          <span className="inline-flex items-center gap-0.5 text-[13px] font-medium text-violet-300">Edit <ChevronRight size={15} /></span>
        </span>
        <span className="mt-2.5 flex items-end justify-between gap-3">
          <span className="font-display text-[38px] leading-none font-semibold tracking-tight text-white tabular-nums">{now}<span className="ml-1 text-[15px] font-medium text-zinc-500">kg</span></span>
          <span className="pb-0.5 text-right text-[13px] leading-snug text-zinc-400">
            <span className="block font-medium text-white">{GOAL[plan.goalType]}</span>
            {holding ? 'Around this weight' : reached ? 'You reached your goal' : `${left} kg to go`}
          </span>
        </span>
        {!holding && (
          <span className="mt-5 block">
            <span className="relative block h-1.5 rounded-full bg-white/[0.1]">
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${done * 100}%`, background: 'linear-gradient(90deg, #7c3aed, #d946ef)' }} />
              <span className="absolute top-1/2 w-4 h-4 rounded-full border-[3px] border-white shadow-[0_2px_10px_rgba(139,92,246,0.8)]" style={{ left: `clamp(0px, calc(${done * 100}% - 8px), calc(100% - 16px))`, transform: 'translateY(-50%)', background: '#8b5cf6' }} />
            </span>
            <span className="mt-2.5 flex justify-between text-[12px] text-zinc-500 tabular-nums">
              <span>From {start} kg</span>
              <span>{target} kg{!reached && plan.progress.weeksToGoal > 0 ? ` around ${when}` : ''}</span>
            </span>
          </span>
        )}
        <span className="mt-5 pt-4 grid grid-cols-3 border-t border-white/[0.07]">
          {facts.map((f) => (
            <span key={f.label} className="block">
              <span className="flex items-center gap-1.5 text-[12px] text-zinc-500"><span className="w-1.5 h-1.5 rounded-full" style={{ background: f.color }} />{f.label}</span>
              <span className="mt-1 block font-display text-[19px] font-semibold text-white tabular-nums">{f.value}<span className="ml-1 text-[12px] font-medium text-zinc-500">{f.unit}</span></span>
            </span>
          ))}
        </span>
      </span>
    </Panel>
  );
}
