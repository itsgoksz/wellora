import { Capacitor } from '@capacitor/core';
import { triggerHaptic } from '../../utils/haptics';
import { WEEKDAYS } from '../../utils/gymEngine';
import { Bar, Label, Panel } from './kit';

/** What all those sessions add up to. */
export function NumbersCard({ gym, treat }) {
  const { month } = gym;
  const diff = month.sessions - month.before;
  const plates = treat?.kcal ? Math.floor(gym.totalKcal / treat.kcal) : 0;
  const hours = month.minutes / 60;
  return (
    <Panel aria-label="Gym progress" className="select-none">
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-end justify-between gap-3">
          <div><span className="font-display text-[44px] leading-none font-semibold text-white tabular-nums">{gym.total}</span><span className="ml-2 text-[14px] text-zinc-400">gym {gym.total === 1 ? 'day' : 'days'}</span></div>
          <span className="text-[12px] text-zinc-500 tabular-nums">{gym.next - gym.total} to {gym.next}</span>
        </div>
        <Bar className="mt-3 h-1.5" pct={gym.milestonePct} color="linear-gradient(90deg,#fb923c,#f2c14e)" />
      </div>
      <div className="grid grid-cols-3 divide-x divide-white/[0.07] border-y border-white/[0.07]">
        {[
          [month.sessions, 'in 4 weeks', month.before ? (diff > 0 ? `${diff} more than before` : diff < 0 ? `${-diff} fewer than before` : 'same as before') : ''],
          [hours >= 10 ? Math.round(hours) : hours.toFixed(1), 'hours', 'last 4 weeks'],
          [gym.wentAnyway, 'went anyway', 'on lazy days'],
        ].map(([v, l, s]) => (
          <div key={l} className="px-2 py-3.5 text-center">
            <p className="font-display text-[20px] leading-none font-semibold text-white tabular-nums">{v}</p>
            <p className="mt-1.5 text-[11.5px] text-zinc-400">{l}</p>
            {s && <p className="mt-0.5 text-[10.5px] text-zinc-500">{s}</p>}
          </div>
        ))}
      </div>
      <div className="px-5 py-4">
        <div className="grid grid-cols-7 gap-1.5 max-w-[250px] mx-auto" role="img" aria-label={`${month.sessions} gym days in the last 4 weeks`}>
          {gym.grid.map((d) => <span key={d.date} className={`h-6 rounded-md ${d.done ? 'bg-orange-400' : d.future ? 'bg-transparent border border-white/[0.05]' : 'bg-white/[0.06]'} ${d.isToday ? 'ring-1 ring-white/50' : ''}`} />)}
        </div>
        <p className="mt-2 text-center text-[11px] text-zinc-500">The last five weeks, Monday to Sunday</p>
        {plates > 0 && <p className="mt-3 text-center text-[12.5px] text-zinc-400">You have burned <b className="font-semibold text-white tabular-nums">{gym.totalKcal.toLocaleString('en-IN')} kcal</b> training. That is {plates.toLocaleString('en-IN')} × {treat.name}.</p>}
      </div>
    </Panel>
  );
}

/** Gym days, time and reminders. */
export function PlanCard({ plan, onChange, denied }) {
  const toggle = (i) => { triggerHaptic('light'); onChange({ days: plan.days.includes(i) ? plan.days.filter((d) => d !== i) : [...plan.days, i].sort() }); };
  const native = Capacitor.isNativePlatform();
  return (
    <Panel aria-label="My gym plan" className="select-none px-5 py-5" id="gym-plan">
      <div className="flex items-baseline justify-between"><Label>My gym days</Label><span className="text-[12px] text-zinc-500">{plan.days.length ? `${plan.days.length} a week` : 'Pick a few'}</span></div>
      <div className="mt-3 grid grid-cols-7 gap-1.5">
        {WEEKDAYS.map((d, i) => {
          const on = plan.days.includes(i);
          return <button key={d} type="button" aria-pressed={on} onClick={() => toggle(i)} className={`h-11 rounded-xl border text-[12px] font-medium cursor-pointer active:scale-95 transition-all ${on ? 'bg-orange-400 border-orange-400' : 'bg-white/[0.04] border-white/[0.08] text-zinc-400'}`} style={on ? { color: '#2b1403' } : undefined}>{d}</button>;
        })}
      </div>
      <label className="mt-4 flex items-center justify-between gap-3 text-[13.5px] text-zinc-300">Time I usually go
        <input type="time" value={plan.time} onChange={(e) => e.target.value && onChange({ time: e.target.value })} className="h-10 px-3 rounded-xl bg-white/[0.06] border border-white/[0.1] text-white text-[14px] tabular-nums focus:outline-none focus:border-orange-400/60" />
      </label>
      <button type="button" role="switch" aria-checked={plan.remind} disabled={!native} onClick={() => { triggerHaptic('light'); onChange({ remind: !plan.remind }); }} className="mt-3 w-full flex items-center justify-between gap-3 text-left cursor-pointer disabled:cursor-default">
        <span><span className="block text-[13.5px] text-zinc-300">Remind me on gym days</span><span className="block mt-0.5 text-[11.5px] text-zinc-500">{!native ? 'Reminders work in the phone app.' : denied ? 'Notifications are off for Wellora in your phone settings.' : 'One message at your gym time, never when you marked a rest day.'}</span></span>
        <span className={`relative w-11 h-[26px] rounded-full shrink-0 transition-colors ${plan.remind && native ? 'bg-orange-400' : 'bg-white/[0.14]'} ${native ? '' : 'opacity-40'}`}><span className="absolute top-[3px] left-[3px] w-5 h-5 rounded-full transition-transform" style={{ background: '#fff', transform: plan.remind && native ? 'translateX(18px)' : 'none' }} /></span>
      </button>
    </Panel>
  );
}
