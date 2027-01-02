import { useEffect, useState } from 'react';
import { motion, animate } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { ChevronRight, Droplets, CalendarCheck, Flame, Watch, Loader2, Check, Footprints } from 'lucide-react';
import { useAppleHealth } from '../../utils/useAppleHealth';
import { resolveDevice } from '../../utils/wearableBrands';
import { triggerHaptic } from '../../utils/haptics';
import Shell, { primaryBtn } from './Shell';

const platform = Capacitor.getPlatform?.() || 'web';
const HEALTH_STORE = platform === 'android' ? 'Health Connect' : 'Apple Health';

function CountUp({ to }) {
  const [n, setN] = useState(0);
  useEffect(() => animate(0, to, { duration: 1.1, ease: 'easeOut', onUpdate: (x) => setN(Math.round(x)) }).stop, [to]);
  return <>{n.toLocaleString()}</>;
}

const card = 'rounded-[24px] bg-white/[0.04] border border-white/[0.08]';

/** Mounted only after "Connect" is tapped: the health permission prompt must never appear unasked. */
function ConnectedDevice() {
  const { wearable, isSyncing, syncError, syncNow } = useAppleHealth();
  const dev = resolveDevice(wearable, platform);
  const metrics = wearable?.metrics || {};
  const hasWatch = Boolean(wearable?.is_apple_watch || wearable?.is_watch);

  useEffect(() => {
    if (wearable?.last_synced) window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
  }, [wearable?.last_synced]);

  if (isSyncing) {
    return <div className={`${card} p-4 flex items-center gap-3 text-[13px] text-zinc-300`}><Loader2 size={18} className="animate-spin text-violet-300" /> Looking for your watch...</div>;
  }
  // the name people gave the watch ("Asha's Apple Watch") and its model, without saying the same thing twice
  const model = wearable?.device_model || dev.label;
  const nickname = wearable?.device_name && wearable.device_name !== model ? wearable.device_name : null;
  return (
    <div className={`${card} p-4`}>
      <div className="flex items-center gap-3">
        <span className={`w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center ${hasWatch ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/[0.06] text-zinc-300'}`}>
          {hasWatch ? <Check size={20} strokeWidth={3} /> : <Watch size={20} />}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-semibold text-white leading-tight">{hasWatch ? model : 'No watch seen yet'}</p>
          <p className="text-[12px] text-zinc-400 mt-0.5 leading-snug">
            {hasWatch ? `${nickname ? `${nickname} · ` : ''}synced through ${HEALTH_STORE}` : `It appears here on its own once it records data. Check that Wellora is allowed in ${HEALTH_STORE}.`}
          </p>
        </div>
        {!hasWatch && <button type="button" onClick={() => syncNow(false)} className="shrink-0 px-3 py-1.5 rounded-full bg-white/10 text-[12px] font-semibold text-white cursor-pointer">Retry</button>}
      </div>
      {(metrics.steps > 0 || metrics.active_calories > 0) && (
        <div className="mt-3 pt-3 border-t border-white/[0.07] flex gap-5 text-[12.5px] text-zinc-300">
          <span className="flex items-center gap-1.5"><Footprints size={14} className="text-emerald-300" /> {Number(metrics.steps || 0).toLocaleString()} steps today</span>
          <span className="flex items-center gap-1.5"><Flame size={14} className="text-amber-300" /> {Math.round(metrics.active_calories || 0)} kcal burned</span>
        </div>
      )}
      {syncError && <p className="mt-2 text-[11.5px] text-amber-300">{syncError}</p>}
    </div>
  );
}

function DeviceCard() {
  const [connect, setConnect] = useState(false);
  if (connect) return <ConnectedDevice />;
  const native = Capacitor.isNativePlatform?.();
  return (
    <div className={`${card} p-4 flex items-center gap-3`}>
      <span className="w-11 h-11 shrink-0 rounded-2xl bg-white/[0.06] flex items-center justify-center text-violet-300"><Watch size={20} /></span>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-semibold text-white leading-tight">Watch or fitness band</p>
        <p className="text-[12px] text-zinc-400 mt-0.5 leading-snug">{native ? 'Bring in steps, burn, sleep and weight automatically' : 'Connect it in the Wellora phone app'}</p>
      </div>
      {native && (
        <button type="button" onClick={() => { triggerHaptic('medium'); setConnect(true); }} className="shrink-0 px-4 py-2 rounded-full bg-white text-zinc-950 text-[12.5px] font-semibold cursor-pointer">Connect</button>
      )}
    </div>
  );
}

export default function PlanReveal({ plan, goalType, currentWeightKg, targetWeightKg, climate, onEdit, onNext }) {
  const { proteinG, carbsG, fatsG } = plan.macros;
  const parts = [
    { l: 'Protein', g: proteinG, color: '#9b6bff' },
    { l: 'Carbs', g: carbsG, color: '#f08a4b' },
    { l: 'Fats', g: fatsG, color: '#e0567a' },
  ];
  // sized by grams, the same numbers as the cards below. By calories fat would look bigger than protein (9 kcal a gram against 4).
  const total = parts.reduce((s, p) => s + p.g, 0) || 1;
  const waterWhy = plan.waterTargetMl === plan.waterSuggestedMl
    ? `Worked out from your weight, age, sex, activity and ${{ cool: 'cool', hot: 'hot' }[climate] || 'warm'} days`
    : 'The goal you set yourself';
  const R = 92;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <Shell
      glow="teal"
      footer={(
        <div className="flex gap-2.5">
          <button type="button" onClick={onEdit} className="px-5 h-14 rounded-2xl bg-white/[0.07] text-zinc-300 text-[13px] font-semibold cursor-pointer">Edit</button>
          <button type="button" onClick={onNext} className={primaryBtn}>Continue <ChevronRight size={18} /></button>
        </div>
      )}
    >
      <div className="text-center">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-teal-300 uppercase">Your plan is ready</p>
        <h2 className="mt-1.5 font-display text-[27px] font-bold tracking-tight text-white">Your daily rhythm</h2>
      </div>

      <div className="relative mx-auto mt-4 w-[216px] h-[216px] shrink-0">
        <svg viewBox="0 0 216 216" className="w-full h-full -rotate-90">
          <circle cx="108" cy="108" r={R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="14" />
          {parts.map((p, i) => {
            const len = (p.g / total) * C;
            const start = offset;
            offset += len;
            return (
              <motion.circle key={p.l} cx="108" cy="108" r={R} fill="none" stroke={p.color} strokeWidth="14" strokeLinecap="round"
                strokeDashoffset={-start - 7} initial={{ strokeDasharray: `0 ${C}` }} animate={{ strokeDasharray: `${Math.max(0, len - 18)} ${C}` }}
                transition={{ delay: 0.25 + i * 0.18, duration: 0.7, ease: 'easeOut' }} />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[44px] leading-none font-extrabold text-white tabular-nums"><CountUp to={plan.dailyCalorieTarget} /></span>
          <span className="mt-1.5 text-[12px] text-zinc-400">kcal a day</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {parts.map((p) => (
          <div key={p.l} className={`${card} !rounded-2xl px-2 py-2.5 text-center`}>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-400"><span className="w-1.5 h-1.5 rounded-full" style={{ background: p.color }} />{p.l}</p>
            <p className="mt-0.5 font-display text-[18px] font-bold text-white tabular-nums">{p.g}g</p>
          </div>
        ))}
      </div>

      <div className={`${card} mt-3 divide-y divide-white/[0.07]`}>
        {[
          { icon: Flame, tone: 'text-amber-300', l: 'Your body uses about', v: `${plan.tdee.toLocaleString()} kcal` },
          { icon: Droplets, tone: 'text-cyan-300', l: 'Water to drink each day', sub: waterWhy, v: `${plan.waterTargetMl.toLocaleString()} ml` },
          ...(goalType === 'maintain' ? [] : [{ icon: CalendarCheck, tone: 'text-emerald-300', l: `${currentWeightKg} → ${targetWeightKg} kg by about`, v: plan.progress.targetDateFormatted }]),
        ].map(({ icon: Icon, tone, l, sub, v }) => (
          <div key={l} className="flex items-center gap-3 px-4 py-3">
            <Icon size={17} className={`${tone} shrink-0`} />
            <span className="flex-1 min-w-0 text-[13px] text-zinc-400">{l}{sub && <span className="block mt-0.5 text-[11px] leading-snug text-zinc-500">{sub}</span>}</span>
            <span className="text-[13.5px] font-semibold text-white tabular-nums">{v}</span>
          </div>
        ))}
      </div>
      {plan.warnings.map((w) => <p key={w} className="mt-2 text-[12px] text-amber-300">{w}</p>)}

      <div className="mt-3"><DeviceCard /></div>
      <p className="mt-3 text-center text-[11.5px] leading-snug text-zinc-500">A general guide, not medical advice. Change any of this later in Settings.</p>
    </Shell>
  );
}
