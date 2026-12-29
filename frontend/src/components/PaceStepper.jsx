import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

const RANGE = { lose_fat: [0.1, 1.5], build_muscle: [0.05, 0.4], gain_weight: [0.1, 1.0] };

/** Custom weekly pace in 0.05 kg steps, so people aren't limited to the preset paces. */
export default function PaceStepper({ goalType, value, onChange, presets = [], tone = 'dark' }) {
  const [min, max] = RANGE[goalType] || [0.1, 1.0];
  const v = Math.round((Number(value) || 0) * 100) / 100;
  const isCustom = !presets.some((p) => Math.abs(p.rateKg - v) < 0.001);
  const step = (d) => {
    triggerHaptic('light');
    const next = Math.round(Math.min(max, Math.max(min, v + d)) * 100) / 100;
    onChange(next);
  };
  return (
    <div className={`mt-2 flex items-center justify-between gap-3 px-3 py-2 rounded-xl border ${isCustom ? 'bg-white text-zinc-950 border-white' : 'bg-white/[0.03] border-white/[0.07] text-zinc-300'}`}>
      <div className="min-w-0">
        <p className="text-xs font-bold">Custom pace</p>
        <p className={`text-[10px] leading-tight ${isCustom ? 'text-zinc-600' : 'text-zinc-500'}`}>Fine-tune in 0.05 kg steps</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button type="button" aria-label="Slower" onClick={() => step(-0.05)} className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer active:scale-90 ${isCustom ? 'bg-zinc-900/10' : 'bg-white/[0.08]'}`}><Minus size={14} /></button>
        <span className="w-[72px] text-center text-sm font-bold tabular-nums">{v.toFixed(2)} <span className="text-[10px] font-medium opacity-70">kg/wk</span></span>
        <button type="button" aria-label="Faster" onClick={() => step(0.05)} className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer active:scale-90 ${isCustom ? 'bg-zinc-900/10' : 'bg-white/[0.08]'}`}><Plus size={14} /></button>
      </div>
    </div>
  );
}
