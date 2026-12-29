import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Target, TrendingDown, Scale, Calendar, ChevronRight, 
  Plus, Check, Sparkles, ArrowRight, ShieldCheck 
} from 'lucide-react';
import { 
  getSavedWeightProfile, 
  logWeightEntry 
} from '../utils/weightLossEngine';
import { triggerHaptic } from '../utils/haptics';
import { useStore } from '../store/useStore';
import { playClickSound, playCelebrationChime } from '../utils/audio';
import { saveBodyWeightToHealthKit } from '../utils/useAppleHealth';
import { localFetch } from '../utils/api';
const confetti = () => {}; // confetti disabled

const GLASS_W = { '--glass-tint': '61, 158, 160', background: `linear-gradient(160deg, rgba(61,158,160,0.16), transparent 55%), linear-gradient(155deg, rgba(255,255,255,0.075), rgba(255,255,255,0.012) 50%, rgba(255,255,255,0.03))`, border: 'none', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.10), inset 0 1.5px 0 rgba(255,255,255,0.32), inset 0 -1.5px 0 rgba(61,158,160,0.33), 0 24px 34px -26px rgba(0,0,0,0.95), 0 8px 16px -12px rgba(0,0,0,0.7)' };

export default function WeightLossJourneyCard({ onOpenPlanModal }) {
  const light = useStore((st) => st.theme) === 'light';
  const [profile, setProfile] = useState(() => getSavedWeightProfile());
  const [showLogInput, setShowLogInput] = useState(false);
  const [quickWeight, setQuickWeight] = useState(profile.currentWeightKg || 80.0);
  const [isLogging, setIsLogging] = useState(false);

  // Re-read profile whenever updated
  React.useEffect(() => {
    const handleUpdate = () => {
      const p = getSavedWeightProfile();
      setProfile(p);
      setQuickWeight(p.currentWeightKg || 80.0);
    };
    window.addEventListener('wellora:profileUpdated', handleUpdate);
    return () => window.removeEventListener('wellora:profileUpdated', handleUpdate);
  }, []);

  const plan = profile.plan;
  const currentWeight = profile.currentWeightKg || 80.0;
  const targetWeight = profile.targetWeightKg || 72.0;
  const startingWeight = profile.startingWeightKg || currentWeight;

  // Calculate progress percentage
  const totalToLose = Math.max(0.1, startingWeight - targetWeight);
  const lostSoFar = Math.max(0, startingWeight - currentWeight);
  const progressPct = Math.min(100, Math.max(0, Math.round((lostSoFar / totalToLose) * 100)));
  const kgRemaining = Math.max(0, Math.round((currentWeight - targetWeight) * 10) / 10);

  const handleQuickWeightSubmit = async (e) => {
    e.preventDefault();
    const w = parseFloat(quickWeight);
    if (!w || isNaN(w) || w < 30 || w > 300) return;

    setIsLogging(true);
    triggerHaptic('medium');
    playClickSound();

    // 1. Log locally (offline-first)
    logWeightEntry(w);

    // 2. Continuous HealthKit write
    try {
      await saveBodyWeightToHealthKit(w);
    } catch {}

    // 3. Post to backend if online
    try {
      await localFetch(`/api/users/1/weight`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weight_kg: w }),
        signal: AbortSignal.timeout(2500)
      });
    } catch {}

    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 30,
      spread: 50,
      origin: { y: 0.8 },
      colors: ['#a78bfa', '#34d399', '#38bdf8']
    });

    setIsLogging(false);
    setShowLogInput(false);
  };

  const lost = Math.round(lostSoFar * 10) / 10;
  const frac = progressPct / 100;
  const TICKS = 41;
  const litTicks = Math.round(frac * (TICKS - 1));
  const weeks = plan?.progress?.weeksToGoal;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="hero-card relative rounded-[28px] border border-white/[0.08] p-5 md:p-6 shadow-2xl overflow-hidden"
      style={light ? { '--glass-tint': '61, 158, 160', background: 'radial-gradient(90% 70% at 100% 0%, rgba(61,158,160,0.12), transparent 62%), linear-gradient(180deg,#ffffff,#f6f9f9)' } : GLASS_W}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: 'linear-gradient(145deg,#86d6d0,#3d9ea0)', color: '#0b1514', boxShadow: '0 4px 14px rgba(61,158,160,.35)' }}>
            <Scale size={18} strokeWidth={2} />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-white tracking-tight leading-tight">Weight goal</h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">{profile.weeklyPaceKg || 0.5} kg per week</p>
          </div>
        </div>
        <button type="button" onClick={() => { triggerHaptic('light'); onOpenPlanModal(); }}
          className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 flex items-center gap-1 transition-all cursor-pointer active:scale-95">
          <span>Adjust</span><ChevronRight size={13} />
        </button>
      </div>

      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">Current</p>
          <p className="mt-1 leading-none tabular-nums"><span className="font-display text-[44px] font-semibold text-white">{currentWeight}</span><span className="ml-1 text-sm text-zinc-500">kg</span></p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">Target</p>
          <p className="mt-1 leading-none tabular-nums"><span className="font-display text-[26px] font-semibold" style={{ color: '#86d6d0' }}>{targetWeight}</span><span className="ml-1 text-xs text-zinc-500">kg</span></p>
        </div>
      </div>

      {/* Tape-measure journey: ticks light up from your start weight toward the target */}
      <div className="relative mt-5 pt-6 px-3">
        <motion.div initial={{ left: '0%' }} animate={{ left: `${frac * 100}%` }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }} className="absolute top-0 -translate-x-1/2 flex flex-col items-center">
          <span className="text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md text-[#0b1514]" style={{ background: 'linear-gradient(145deg,#a6e3dd,#6fc3bf)' }}>{lost > 0 ? `-${lost}` : 'Start'}</span>
          <span className="w-0 h-0 border-x-[4px] border-x-transparent border-t-[5px]" style={{ borderTopColor: '#6fc3bf' }} />
        </motion.div>
        <div className="flex items-end justify-between h-7">
          {Array.from({ length: TICKS }).map((_, i) => {
            const big = i % 10 === 0;
            const isLit = i <= litTicks;
            return <span key={i} className="w-[2px] rounded-full transition-colors duration-500" style={{ height: big ? 28 : i % 5 === 0 ? 20 : 13, background: isLit ? `hsl(${176 - (i / (TICKS - 1)) * 30} ${light ? 52 : 48}% ${(light ? 40 : 64) - (i / (TICKS - 1)) * 6}%)` : (light ? 'rgba(52,40,98,0.2)' : 'rgba(255,255,255,0.14)'), transitionDelay: `${i * 12}ms` }} />;
          })}
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] text-zinc-500 tabular-nums"><span>Start {startingWeight} kg</span><span>Goal {targetWeight} kg</span></div>
      </div>

      <div className="mt-4 grid grid-cols-3 rounded-2xl border border-white/[0.07] divide-x divide-white/[0.07]" style={{ background: light ? 'rgba(61,158,160,0.05)' : 'rgba(0,0,0,0.25)' }}>
        {[
          ['To go', kgRemaining > 0 ? `${kgRemaining} kg` : 'Done'],
          ['Pace', weeks ? `~${weeks} wks` : 'Active'],
          ['BMI', `${plan?.progress?.bmi || 25.0}`],
        ].map(([k, v]) => (
          <div key={k} className="py-2.5 text-center">
            <p className="text-[10px] uppercase tracking-[0.16em] text-zinc-500">{k}</p>
            <p className="mt-0.5 font-display text-[16px] font-semibold text-white tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-center text-[11px] text-zinc-500">
        {plan?.progress?.targetDateFormatted ? `On track for ${plan.progress.targetDateFormatted}` : ''}
        {plan?.progress?.bmiCategory ? `${plan?.progress?.targetDateFormatted ? ' · ' : ''}BMI ${plan.progress.bmiCategory.toLowerCase()}` : ''}
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5">
          {profile.bodyFatPct && <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-300 border border-white/[0.08] tabular-nums">{profile.bodyFatPct}% body fat</span>}
          {profile.leanMassKg && <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.05] text-zinc-300 border border-white/[0.08] tabular-nums">{profile.leanMassKg} kg lean</span>}
        </div>
        {!showLogInput ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowLogInput(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
          >
            <Scale size={13} />
            <span>Log Weight</span>
          </button>
        ) : (
          <form onSubmit={handleQuickWeightSubmit} className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              value={quickWeight}
              onChange={(e) => setQuickWeight(e.target.value)}
              className="w-20 px-2.5 py-1 text-xs rounded-lg bg-black/60 border border-white/20 text-white font-bold tabular-nums focus:outline-none focus:border-emerald-400"
              placeholder="kg"
              autoFocus
            />
            <button
              type="submit"
              disabled={isLogging}
              className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold rounded-lg flex items-center gap-1 transition-all cursor-pointer active:scale-95 shadow-md disabled:opacity-50"
            >
              <Check size={12} strokeWidth={2.5} />
              <span>Save</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLogInput(false)}
              className="text-xs text-zinc-400 hover:text-white px-1.5"
            >
              Cancel
            </button>
          </form>
        )}
      </div>
    </motion.div>
  );
}

