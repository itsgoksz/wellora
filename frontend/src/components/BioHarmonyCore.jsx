import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Activity, Zap, Flame, Shield, Award } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound } from '../utils/audio';
import { IconVitalityFlame } from './Icons';

/**
 * Wellora Bio-Harmony Organism (Gamified Living Centerpiece)
 * Inspired by Namma Hood's ProgressionTree & GoldenSeed.
 * Renders an evolving, living bio-cellular flora that blooms in real time
 * as the user logs water, meets macro targets, and maintains streaks.
 */
export default function BioHarmonyCore({ 
  hydrationData, 
  dashboardData,
  className = "" 
}) {
  // 1. Calculate composite wellness score (0 - 100)
  const waterMl = hydrationData?.net_total_ml ?? dashboardData?.water_ml ?? 0;
  const waterGoal = hydrationData?.goal_ml || 2500;
  const waterPct = hydrationData?.percentage ?? Math.min(100, Math.round((waterMl / waterGoal) * 100));
  
  const calTotal = dashboardData?.total_calories || 0;
  const calGoal = dashboardData?.caloric_goal || 2000;
  const calPct = Math.min(100, Math.round((calTotal / calGoal) * 100));
  
  // Composite score: 50% hydration + 50% nutrition balance
  const compositeScore = Math.min(100, Math.round((waterPct * 0.5) + (calPct * 0.5)));
  
  // Total XP accrued today (Water net ml / 25 + Meal logs * 45)
  const mealsCount = dashboardData?.recent_meals?.length || 0;
  const streakDays = hydrationData?.streak_days || dashboardData?.streaks?.hydration || 1;
  const streakMultiplier = 1 + Math.min(0.5, (streakDays - 1) * 0.1); // Up to 1.5x

  const baseXP = Math.round((waterMl / 25) + (mealsCount * 45));
  const totalXP = Math.round(baseXP * streakMultiplier);

  // 2. Stages with Logarithmic Pacing (Fast early momentum)
  const currentStage = useMemo(() => {
    if (compositeScore < 20) {
      return {
        stage: 1,
        title: "The Golden Seed",
        sub: "Dormant cellular potential",
        accent: "#d4af37",
        glow: "rgba(212, 175, 55, 0.35)",
        nextTargetXP: 150,
        badgeBg: "bg-amber-500/15 border-amber-500/30 text-amber-300",
      };
    } else if (compositeScore < 50) {
      return {
        stage: 2,
        title: "Germination",
        sub: "Cellular awakening & fluid absorption",
        accent: "#10b981",
        glow: "rgba(16, 185, 129, 0.4)",
        nextTargetXP: 350,
        badgeBg: "bg-emerald-500/15 border-emerald-500/30 text-emerald-300",
      };
    } else if (compositeScore < 85) {
      return {
        stage: 3,
        title: "Bio-Luminescent Sprout",
        sub: "Sustained hydration & balanced metabolic burn",
        accent: "#06b6d4",
        glow: "rgba(6, 182, 212, 0.45)",
        nextTargetXP: 600,
        badgeBg: "bg-cyan-500/15 border-cyan-500/30 text-cyan-300",
      };
    } else {
      return {
        stage: 4,
        title: "Peak Vitality Blossom",
        sub: "Optimal biological equilibrium achieved",
        accent: "#8b5cf6",
        glow: "rgba(139, 92, 246, 0.5)",
        nextTargetXP: 1000,
        badgeBg: "bg-purple-500/15 border-purple-500/30 text-purple-300",
      };
    }
  }, [compositeScore]);

  // Stage progress 0.0 to 1.0 for SVG interpolation
  const stageT = compositeScore / 100;

  const handleCardTap = () => {
    triggerHaptic('light');
    playClickSound();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      onClick={handleCardTap}
      className={`relative rounded-[32px] p-6 md:p-8 overflow-hidden cursor-pointer select-none transition-all duration-300 active:scale-[0.99] border ${className}`}
      style={{
        background: 'radial-gradient(ellipse at 50% 0%, rgba(30, 27, 75, 0.4) 0%, rgba(9, 9, 11, 0.95) 70%)',
        borderColor: 'rgba(255, 255, 255, 0.08)',
        boxShadow: `0 20px 50px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.1)`,
      }}
    >
      {/* Dynamic Ambient Corona Glow */}
      <div 
        className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full blur-[80px] pointer-events-none transition-colors duration-1000"
        style={{ background: currentStage.glow }}
      />

      {/* Top Deck: Stage Badge & Streak Multiplier */}
      <div className="flex items-center justify-between relative z-10 mb-4 pb-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <span className={`px-3 py-1 rounded-full text-[11px] font-mono font-semibold border ${currentStage.badgeBg} flex items-center gap-1.5`}>
            <Activity size={12} />
            <span>Tier {currentStage.stage} • {currentStage.title}</span>
          </span>
          <span className="text-[11px] text-zinc-400 font-mono hidden sm:inline">
            {compositeScore}% Bio-Score
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-mono font-bold">
            <IconVitalityFlame className="w-3.5 h-3.5" />
            <span>{streakDays}D Flow</span>
            {streakMultiplier > 1 && (
              <span className="text-[9px] text-amber-400 font-normal opacity-80">
                ({streakMultiplier.toFixed(1)}x XP)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Centerpiece: Living Botanical Organism & HUD */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10">
        
        {/* Dynamic Vector Organism Graphic */}
        <div className="md:col-span-5 flex flex-col items-center justify-center relative">
          <div className="relative w-44 h-44 flex items-center justify-center">
            
            {/* Pulsing Concentric Energy Rings */}
            <motion.div 
              animate={{ scale: [1, 1.08, 1], opacity: [0.3, 0.6, 0.3] }}
              transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
              className="absolute inset-2 rounded-full border border-dashed pointer-events-none"
              style={{ borderColor: currentStage.accent }}
            />
            <motion.div 
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 32, ease: "linear" }}
              className="absolute inset-5 rounded-full border border-white/5 border-t-white/20 pointer-events-none"
            />

            {/* Procedural Living Organism SVG */}
            <svg viewBox="0 0 200 200" className="w-40 h-40 filter drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]">
              <defs>
                <radialGradient id="seedCoreGrad" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="40%" stopColor={currentStage.accent} />
                  <stop offset="100%" stopColor="#0f172a" />
                </radialGradient>
                <linearGradient id="stemGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor="#047857" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>

              {/* Fertile Bio Soil Mound */}
              <ellipse cx="100" cy="165" rx="50" ry="12" fill="#18181b" stroke="#27272a" strokeWidth="1.5" />
              <ellipse cx="100" cy="164" rx="35" ry="7" fill="#09090b" opacity="0.8" />

              {/* Roots System */}
              {stageT >= 0.2 && (
                <g stroke="#3f3f46" strokeWidth="1.2" strokeLinecap="round" opacity="0.6">
                  <path d="M100 165 Q92 175 80 180" />
                  <path d="M100 165 Q108 176 122 182" />
                  <path d="M100 168 Q98 178 96 188" />
                </g>
              )}

              {/* STAGE 1: Central Golden Nucleus (Always present, grows and elevates) */}
              <circle 
                cx="100" 
                cy={150 - stageT * 40} 
                r={12 + stageT * 6} 
                fill="url(#seedCoreGrad)" 
                stroke="#ffffff" 
                strokeWidth="1.5" 
                strokeOpacity="0.8"
              />

              {/* STAGE 2+: Cellular Tendrils / Sprouting Stem */}
              {stageT >= 0.2 && (
                <path 
                  d={`M 100 160 Q ${100 - stageT * 10} ${130 - stageT * 20} 100 ${150 - stageT * 40}`} 
                  stroke="url(#stemGrad)" 
                  strokeWidth="3.5" 
                  strokeLinecap="round" 
                  fill="none" 
                />
              )}

              {/* STAGE 3+: Foliage Leaves with Dew Drops */}
              {stageT >= 0.5 && (
                <g>
                  {/* Left Bio Leaf */}
                  <path 
                    d={`M 100 ${135 - stageT * 25} C 70 ${120 - stageT * 25} 65 ${90 - stageT * 25} 95 ${115 - stageT * 25} Z`} 
                    fill="#10b981" 
                    fillOpacity="0.75" 
                    stroke="#6ee7b7" 
                    strokeWidth="1.2" 
                  />
                  {/* Dew Drop */}
                  <circle cx="78" cy={110 - stageT * 25} r="2.2" fill="#67e8f9" opacity="0.9" />

                  {/* Right Bio Leaf */}
                  <path 
                    d={`M 100 ${130 - stageT * 25} C 130 ${115 - stageT * 25} 135 ${85 - stageT * 25} 105 ${110 - stageT * 25} Z`} 
                    fill="#06b6d4" 
                    fillOpacity="0.75" 
                    stroke="#67e8f9" 
                    strokeWidth="1.2" 
                  />
                  {/* Dew Drop */}
                  <circle cx="122" cy={105 - stageT * 25} r="2.2" fill="#67e8f9" opacity="0.9" />
                </g>
              )}

              {/* STAGE 4: Radiant Lotus Petal Crown */}
              {stageT >= 0.8 && (
                <g opacity="0.95">
                  <path d="M 100 85 C 85 60 115 60 100 85 Z" fill="#c084fc" stroke="#f3e8ff" strokeWidth="1" />
                  <path d="M 90 92 C 70 80 85 55 95 88 Z" fill="#a855f7" stroke="#f3e8ff" strokeWidth="1" />
                  <path d="M 110 92 C 130 80 115 55 105 88 Z" fill="#a855f7" stroke="#f3e8ff" strokeWidth="1" />
                  {/* Halo Spores */}
                  <circle cx="100" cy="55" r="2.5" fill="#fef08a" />
                  <circle cx="75" cy="65" r="1.8" fill="#fef08a" opacity="0.8" />
                  <circle cx="125" cy="65" r="1.8" fill="#fef08a" opacity="0.8" />
                </g>
              )}
            </svg>
          </div>

          <span className="text-[11px] font-mono text-zinc-400 mt-1">
            Tap to resonate • Living Bio-Core
          </span>
        </div>

        {/* Narrative & XP Progress HUD */}
        <div className="md:col-span-7 flex flex-col justify-center space-y-4">
          <div>
            <span className="text-[10px] font-mono tracking-widest uppercase text-zinc-400 font-semibold block mb-1">
              Active Ecosystem Status
            </span>
            <h2 className="font-display font-medium text-xl md:text-2xl text-white tracking-tight">
              {currentStage.title}
            </h2>
            <p className="text-xs md:text-sm text-zinc-400 mt-1 leading-relaxed">
              {currentStage.sub}. Your hydration and nutrient intake are sustaining cellular renewal.
            </p>
          </div>

          {/* XP Progress Bar Deck */}
          <div className="p-4 rounded-2xl bg-black/40 border border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-zinc-400 flex items-center gap-1.5 font-semibold">
                <Zap size={13} className="text-amber-400" />
                <span>Today's Vitality XP</span>
              </span>
              <span className="text-zinc-200 font-bold">
                {totalXP} <span className="text-zinc-500 font-normal">/ {currentStage.nextTargetXP} XP</span>
              </span>
            </div>

            {/* Grooved XP Rail */}
            <div className="h-2.5 w-full rounded-full bg-zinc-900 border border-white/5 overflow-hidden relative">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.round((totalXP / currentStage.nextTargetXP) * 100))}%` }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full relative"
                style={{
                  background: `linear-gradient(90deg, #10b981 0%, #06b6d4 50%, #8b5cf6 100%)`,
                  boxShadow: `0 0 10px ${currentStage.accent}80`
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono pt-1">
              <span>{Math.round(waterMl)}ml Net Fluid</span>
              <span>{mealsCount} Meals Synced</span>
              <span>{compositeScore}% Daily Target</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
