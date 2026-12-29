import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Check, Flame, Target, Scale, Calendar, 
  ShieldCheck, AlertCircle, Sparkles, ChevronRight,
  TrendingDown, Activity, Info
} from 'lucide-react';
import { 
  ACTIVITY_LEVELS, 
  GOAL_TYPES,
  getPacesForGoal,
  defaultPaceForGoal,
  DEFAULT_WEIGHT_PROFILE,
  calculateWeightLossPlan,
  getSavedWeightProfile,
  saveWeightProfile
} from '../utils/weightLossEngine';
import PaceStepper from './PaceStepper';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound, playCelebrationChime } from '../utils/audio';
import { saveBodyWeightToHealthKit } from '../utils/useAppleHealth';
import { localFetch } from '../utils/api';
import { useStore } from '../store/useStore';
import { useBackClose } from '../utils/backStack';
const confetti = () => {}; // confetti disabled

const modalBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.24, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.22, ease: 'easeIn' } }
};

const modalSheetVariants = {
  hidden: { y: '100%' },
  visible: { y: 0, transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] } },
  exit: { y: '100%', transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } }
};

export default function WeightLossModal({ isOpen, onClose, onProfileSaved }) {
  useBackClose(isOpen, onClose);
  const setModalOpen = useStore((s) => s.setModalOpen);

  useEffect(() => {
    setModalOpen('weight', isOpen);
    return () => {
      setModalOpen('weight', false);
    };
  }, [isOpen, setModalOpen]);

  const [profile, setProfile] = useState(() => getSavedWeightProfile());

  const [gender, setGender] = useState('male');
  const [age, setAge] = useState(28);
  const [heightCm, setHeightCm] = useState(175);
  const [currentWeightKg, setCurrentWeightKg] = useState(80.0);
  const [targetWeightKg, setTargetWeightKg] = useState(72.0);
  const [activityLevel, setActivityLevel] = useState('moderate');
  const [weeklyPaceKg, setWeeklyPaceKg] = useState(0.5);
  const [goalType, setGoalType] = useState('lose_fat');
  const [bodyFat, setBodyFat] = useState('');
  const [targetBodyFat, setTargetBodyFat] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Sync state whenever modal opens
  useEffect(() => {
    if (isOpen) {
      const saved = getSavedWeightProfile();
      setProfile(saved);
      setGender(saved.gender || 'male');
      setAge(saved.age || 28);
      setHeightCm(saved.heightCm || 175);
      setCurrentWeightKg(saved.currentWeightKg || 80.0);
      setTargetWeightKg(saved.targetWeightKg || 72.0);
      setActivityLevel(saved.activityLevel || 'moderate');
      setWeeklyPaceKg(saved.weeklyPaceKg || 0.5);
      setGoalType(saved.goalType || 'lose_fat');
      setBodyFat(saved.bodyFatPct ? String(saved.bodyFatPct) : '');
      setTargetBodyFat(saved.targetBodyFatPct ? String(saved.targetBodyFatPct) : '');
    }
  }, [isOpen]);

  const bodyFatEdited = (bodyFat ? Number(bodyFat) : null) !== (profile.bodyFatPct ?? null);

  // Live calculation preview as user tweaks inputs (100% offline, 0ms latency)
  const livePlan = useMemo(() => {
    return calculateWeightLossPlan({
      gender,
      age: Number(age),
      heightCm: Number(heightCm),
      currentWeightKg: Number(currentWeightKg),
      targetWeightKg: Number(targetWeightKg),
      activityLevel,
      weeklyPaceKg: Number(weeklyPaceKg),
      goalType,
      dietPreference: profile.dietPreference,
      bodyFatPct: bodyFat ? Number(bodyFat) : null,
      leanMassKg: bodyFatEdited ? null : profile.leanMassKg,
      maintenanceOffsetKcal: profile.maintenanceOffsetKcal,
      targetBodyFatPct: targetBodyFat ? Number(targetBodyFat) : null,
    });
  }, [gender, age, heightCm, currentWeightKg, targetWeightKg, activityLevel, weeklyPaceKg, goalType, profile, bodyFat, bodyFatEdited, targetBodyFat]);

  const handleSave = async () => {
    setIsSaving(true);
    triggerHaptic('medium');
    playClickSound();

    const updates = {
      gender,
      age: Number(age),
      heightCm: Number(heightCm),
      currentWeightKg: Number(currentWeightKg),
      targetWeightKg: Number(targetWeightKg),
      activityLevel,
      weeklyPaceKg: Number(weeklyPaceKg),
      goalType,
      bodyFatPct: bodyFat ? Number(bodyFat) : null,
      targetBodyFatPct: targetBodyFat ? Number(targetBodyFat) : null,
      ...(bodyFatEdited ? { leanMassKg: null } : {}),
    };

    // 1. Save locally (100% offline guaranteed)
    const saved = saveWeightProfile(updates);

    // 2. Write current weight to native Apple HealthKit
    try {
      await saveBodyWeightToHealthKit(Number(currentWeightKg));
    } catch (hkErr) {
      console.warn('[WeightLossModal] HealthKit weight write error:', hkErr);
    }

    // 3. Sync to backend if online
    try {
      await localFetch(`/api/users/1/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gender,
          age: Number(age),
          height_cm: Number(heightCm),
          current_weight_kg: Number(currentWeightKg),
          target_weight_kg: Number(targetWeightKg),
          activity_level: activityLevel,
          weekly_pace_kg: Number(weeklyPaceKg),
          goal_type: goalType
        }),
        signal: AbortSignal.timeout(2500)
      });
    } catch {
      // Offline: changes safely stored locally in localStorage and sync queue
    }

    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 40,
      spread: 60,
      origin: { y: 0.7 },
      colors: ['#a78bfa', '#34d399', '#38bdf8']
    });

    if (onProfileSaved) onProfileSaved(saved);
    setIsSaving(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          key="weight-loss-overlay"
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 overscroll-contain select-none"
          style={{ touchAction: 'none' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              triggerHaptic('light');
              onClose();
            }
          }}
        >
          {/* iOS Bottom Sheet with hardware-accelerated pure translate3d */}
          <motion.div
            key="weight-loss-sheet"
            variants={modalSheetVariants}
            style={{ willChange: 'transform', transform: 'translateZ(0)' }}
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet glass-sheet-neutral relative w-full max-w-lg rounded-t-[32px] sm:rounded-[28px] p-5 md:p-6 border-t sm:border border-white/12 shadow-[0_-12px_40px_rgba(0,0,0,0.85)] text-white h-[90dvh] sm:h-auto sm:max-h-[90vh] flex flex-col z-10 overflow-hidden bg-zinc-950"
          >
            {/* Mobile Grab Handle */}
            <div className="w-10 h-1 rounded-full bg-white/25 mx-auto -mt-2 mb-3 sm:hidden shrink-0" />

          {/* Header */}
          <div className="flex items-center justify-between pb-3.5 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-zinc-300">
                <Target size={17} />
              </div>
              <div>
                <h2 className="font-display font-semibold text-base leading-tight">Weight Loss & Metabolic Plan</h2>
                <p className="text-[11px] text-zinc-400">Personalised to your body & goal • 100% On-Device</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/15 text-zinc-300 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-90"
            >
              <X size={14} strokeWidth={2.4} />
            </button>
          </div>

          {/* Scrollable Content */}
          <div 
            data-modal-scroll="true"
            className="overflow-y-auto py-3.5 space-y-4 pr-1 scrollbar-thin flex-1"
            style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorY: 'contain' }}
          >

            {/* 1. Biological Gender */}
            <div>
              <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1.5">
                Biological Sex (for metabolic BMR formula)
              </label>
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-white/[0.04] border border-white/[0.06] gap-1">
                {['male', 'female'].map((g) => {
                  const isSel = gender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setGender(g);
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold capitalize transition-all cursor-pointer ${
                        isSel
                          ? 'bg-white text-zinc-950 font-semibold shadow-sm'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {g === 'male' ? 'Male' : 'Female'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Age & Height Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                  Age (years)
                </label>
                <input
                  type="number"
                  min="16"
                  max="95"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-semibold tabular-nums text-white focus:outline-none focus:border-white/20 focus:bg-white/[0.07]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                  Height (cm)
                </label>
                <input
                  type="number"
                  min="120"
                  max="230"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-semibold tabular-nums text-white focus:outline-none focus:border-white/20 focus:bg-white/[0.07]"
                />
              </div>
            </div>

            {/* 3. Current Weight & Target Weight */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                  Current Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="35"
                  max="250"
                  value={currentWeightKg}
                  onChange={(e) => setCurrentWeightKg(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-semibold tabular-nums text-white focus:outline-none focus:border-white/20 focus:bg-white/[0.07]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1">
                  Target Goal (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="35"
                  max="250"
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-semibold tabular-nums text-white focus:outline-none focus:border-white/20 focus:bg-white/[0.07]"
                />
              </div>
            </div>

            {/* 3a. Body fat (optional) */}
            <div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1">Body fat %</label>
                  <input type="number" step="0.1" min="4" max="60" placeholder="Optional" value={bodyFat} onChange={(e) => setBodyFat(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-semibold tabular-nums text-white placeholder:text-zinc-600 placeholder:font-normal focus:outline-none focus:border-white/20 focus:bg-white/[0.07]" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1">Target body fat %</label>
                  <input type="number" step="0.1" min="4" max="60" placeholder="Optional" value={targetBodyFat} onChange={(e) => setTargetBodyFat(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-semibold tabular-nums text-white placeholder:text-zinc-600 placeholder:font-normal focus:outline-none focus:border-white/20 focus:bg-white/[0.07]" />
                </div>
              </div>
              {profile.bodyFatPct && profile.weightSource && !bodyFatEdited && (
                <p className="mt-1 text-[10px] text-emerald-300/90">Body fat synced from {profile.weightSource}</p>
              )}
              {livePlan.bodyComp?.targetWeightFromBf ? (
                <div className="mt-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                  <p className="text-[10.5px] leading-snug text-zinc-400">
                    Lean mass <span className="text-zinc-200 font-semibold">{livePlan.bodyComp.leanMassKg} kg</span>. At {livePlan.bodyComp.targetBodyFatPct}% you'd weigh about <span className="text-white font-semibold">{livePlan.bodyComp.targetWeightFromBf} kg</span>, about {livePlan.bodyComp.fatToLoseKg} kg of fat to lose if you keep your muscle.
                  </p>
                  {Math.abs(Number(targetWeightKg) - livePlan.bodyComp.targetWeightFromBf) >= 0.1 && (
                    <button type="button" onClick={() => { triggerHaptic('light'); setTargetWeightKg(livePlan.bodyComp.targetWeightFromBf); }}
                      className="shrink-0 px-2.5 py-1 rounded-lg bg-white/[0.08] border border-white/[0.12] text-[10.5px] font-semibold text-white cursor-pointer active:scale-95">Use</button>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[10px] leading-snug text-zinc-500">Both are optional. A smart scale synced to Apple Health fills in body fat automatically. Without it we calculate from your age, sex, height and weight.</p>
              )}
            </div>

            {/* 3b. Goal */}
            <div>
              <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1.5">Your goal</label>
              <div className="grid grid-cols-2 gap-2">
                {GOAL_TYPES.map((g) => {
                  const isSel = goalType === g.key;
                  return (
                    <button key={g.key} type="button"
                      onClick={() => { triggerHaptic('light'); setGoalType(g.key); setWeeklyPaceKg(defaultPaceForGoal(g.key)); }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${isSel ? 'bg-white text-zinc-950 border-white' : 'bg-white/[0.03] border-white/[0.07] text-zinc-300 hover:bg-white/[0.06]'}`}>
                      <div className="font-bold text-xs">{g.label}</div>
                      <p className={`text-[9px] leading-tight mt-0.5 ${isSel ? 'text-zinc-600' : 'text-zinc-400'}`}>{g.sub}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Pace Picker (hidden when maintaining) */}
            {goalType !== 'maintain' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                  {goalType === 'lose_fat' ? 'Weight Loss Pace' : goalType === 'build_muscle' ? 'Muscle Gain Pace' : 'Weight Gain Pace'}
                </label>
                <span className="text-[10px] text-zinc-300 font-semibold bg-white/[0.06] border border-white/[0.08] px-2 py-0.5 rounded-full">
                  {goalType === 'lose_fat' ? `-${livePlan.dailyDeficit} kcal/day deficit` : `+${livePlan.dailySurplus} kcal/day surplus`}
                </span>
              </div>
              {goalType === 'lose_fat' && livePlan.safeMaxPaceKg != null && Math.abs(Number(weeklyPaceKg) - livePlan.safeMaxPaceKg) > 0.001 && (
                <button type="button" onClick={() => { triggerHaptic('light'); setWeeklyPaceKg(livePlan.safeMaxPaceKg); }}
                  className="w-full mb-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-left cursor-pointer active:scale-[0.99]">
                  <span className="text-[11px] font-semibold text-emerald-300">Best for keeping muscle: {livePlan.safeMaxPaceKg} kg/week</span>
                  <span className="block text-[10px] text-zinc-400 leading-snug">The fastest pace that should still take mostly fat at your body fat level. Tap to use it.</span>
                </button>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {getPacesForGoal(goalType).map((p) => {
                  const isSel = Number(weeklyPaceKg) === p.rateKg;
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setWeeklyPaceKg(p.rateKg);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isSel
                          ? 'bg-white text-zinc-950 border-white font-semibold shadow-sm'
                          : 'bg-white/[0.03] border-white/[0.07] text-zinc-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-bold text-xs">{p.label}</span>
                        {goalType === 'lose_fat' && livePlan.safeMaxPaceKg != null ? (
                          p.rateKg <= livePlan.safeMaxPaceKg + 0.001 ? (
                            <span className={`text-[7px] font-bold px-1 py-0.5 rounded ${isSel ? 'bg-emerald-600 text-white' : 'bg-emerald-500/20 text-emerald-300'}`}>Keeps muscle</span>
                          ) : (
                            <span className={`text-[7px] font-bold px-1 py-0.5 rounded ${isSel ? 'bg-amber-500 text-zinc-950' : 'bg-amber-500/20 text-amber-300'}`}>May cost muscle</span>
                          )
                        ) : p.tag === 'Recommended' && (
                          <span className={`text-[7px] font-bold px-1 py-0.5 rounded ${
                            isSel ? 'bg-zinc-800 text-zinc-200' : 'bg-emerald-500/20 text-emerald-300'
                          }`}>
                            Gold
                          </span>
                        )}
                      </div>
                      <p className={`text-[9px] leading-tight ${isSel ? 'text-zinc-600' : 'text-zinc-400'}`}>{p.desc}</p>
                    </button>
                  );
                })}
              </div>
              <PaceStepper goalType={goalType} value={weeklyPaceKg} onChange={setWeeklyPaceKg} presets={getPacesForGoal(goalType)} />
            </div>
            )}

            {/* 5. Physical Activity Level */}
            <div>
              <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-1.5">
                Physical Activity Level
              </label>
              <div className="space-y-1.5">
                {ACTIVITY_LEVELS.map((act) => {
                  const isSel = activityLevel === act.key;
                  return (
                    <button
                      key={act.key}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setActivityLevel(act.key);
                      }}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                        isSel
                          ? 'bg-white text-zinc-950 border-white font-semibold shadow-sm'
                          : 'bg-white/[0.03] border-white/[0.06] text-zinc-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold text-xs ${isSel ? 'text-zinc-950 font-bold' : 'text-white'}`}>{act.label}</span>
                          <span className={`text-[10px] font-normal ${isSel ? 'text-zinc-600' : 'text-zinc-400'}`}>×{act.multiplier} TDEE</span>
                        </div>
                        <p className={`text-[10px] mt-0.5 ${isSel ? 'text-zinc-600' : 'text-zinc-400'}`}>{act.desc}</p>
                      </div>
                      {isSel && <Check size={14} strokeWidth={2.6} className="text-zinc-950 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ═══ LIVE METABOLIC CALCULATION PREVIEW ═══ */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold tracking-widest text-zinc-300 flex items-center gap-1.5">
                  <Sparkles size={11} className="text-amber-400" /> Recommended Caloric Budget
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-200 border border-white/[0.08]">
                  {livePlan.dailyCalorieTarget} kcal / day
                </span>
              </div>

              {/* Hero Numbers */}
              <div className="grid grid-cols-3 gap-2 text-center pt-1 border-t border-white/[0.06]">
                <div className="p-2 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <p className="text-[9px] uppercase tracking-wider text-zinc-400">BMR</p>
                  <p className="font-display font-bold text-base tabular-nums text-white mt-0.5">
                    {livePlan.bmr}
                  </p>
                  <span className="text-[8px] text-zinc-500">at rest</span>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <p className="text-[9px] uppercase tracking-wider text-zinc-400">TDEE</p>
                  <p className="font-display font-bold text-base tabular-nums text-amber-300 mt-0.5">
                    {livePlan.tdee}
                  </p>
                  <span className="text-[8px] text-zinc-500">burn rate</span>
                </div>
                <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                  <p className="text-[9px] uppercase tracking-wider text-zinc-300 font-semibold">Budget</p>
                  <p className="font-display font-bold text-base tabular-nums text-emerald-400 mt-0.5">
                    {livePlan.dailyCalorieTarget}
                  </p>
                  <span className="text-[8px] text-emerald-300 font-medium">{goalType === 'lose_fat' ? `-${livePlan.dailyDeficit} deficit` : goalType === 'maintain' ? 'maintenance' : `+${livePlan.dailySurplus} surplus`}</span>
                </div>
              </div>

              {/* Projected Timeline */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs">
                <div className="flex items-center gap-2">
                  <Calendar size={13} className="text-zinc-400" />
                  <span className="text-zinc-300 text-[11px]">
                    {goalType === 'maintain'
                      ? <>Hold steady at <strong className="text-white">{livePlan.progress.currentWeightKg} kg</strong></>
                      : <>{goalType === 'lose_fat' ? 'Lose' : 'Gain'} <strong className="text-white">{goalType === 'lose_fat' ? livePlan.progress.kgToLose : livePlan.progress.kgToGain} kg</strong> in ~<strong className="text-white">{livePlan.progress.weeksToGoal} weeks</strong></>}
                  </span>
                </div>
                <span className="text-[10px] text-zinc-400 font-medium">
                  by {livePlan.progress.targetDateFormatted}
                </span>
              </div>

              {/* Muscle Sparing Macros */}
              <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <p className="text-[#8750f2] font-bold">{livePlan.macros.proteinG}g</p>
                  <span className="text-[8px] text-zinc-400">Protein ({livePlan.rationale.proteinPerKg} g/kg)</span>
                </div>
                <div className="p-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20">
                  <p className="text-[#e8783a] font-bold">{livePlan.macros.carbsG}g</p>
                  <span className="text-[8px] text-zinc-400">Carbs</span>
                </div>
                <div className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20">
                  <p className="text-[#b41f45] font-bold">{livePlan.macros.fatsG}g</p>
                  <span className="text-[8px] text-zinc-400">Fats ({livePlan.rationale.fatsPct}%)</span>
                </div>
                <div className="p-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                  <p className="text-cyan-400 font-bold">{livePlan.waterTargetMl}ml</p>
                  <span className="text-[8px] text-zinc-400">Water</span>
                </div>
              </div>

              {livePlan.warnings.map((w) => (
                <div key={w} className="flex items-start gap-1.5 p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[10px] leading-relaxed">
                  <Info size={12} className="shrink-0 mt-0.5" /><span>{w}</span>
                </div>
              ))}
              <p className="text-[9px] leading-relaxed text-zinc-500">
                Protein is set from your {livePlan.rationale.proteinBasis} ({livePlan.rationale.proteinBasisKg} kg). {livePlan.rationale.calibrationKcal ? `Calories include a ${livePlan.rationale.calibrationKcal > 0 ? '+' : ''}${livePlan.rationale.calibrationKcal} kcal adjustment learned from your own weight and food logs. ` : ''}General guidance, not medical advice.
              </p>

              {livePlan.isFloorEnforced && (
                <div className="flex items-start gap-1.5 p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[10px] leading-relaxed">
                  <Info size={12} className="shrink-0 mt-0.5" />
                  <span>
                    Clinical safety floor clamped at {livePlan.safetyFloor} kcal to prevent metabolic slowdown.
                  </span>
                </div>
              )}
            </div>

          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3.5 border-t border-white/10 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/10 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Check size={14} strokeWidth={2.5} />
              <span>{isSaving ? 'Saving...' : 'Save & Apply Plan'}</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );
}

