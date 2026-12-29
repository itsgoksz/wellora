import React, { useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

const CFG = {
  protein: { label: 'Protein', system: 'Muscles', color: '#8750f2', rgb: '149,102,238', of: (m) => m.protein, fn: 'Builds and repairs muscle and keeps you full.' },
  carbs: { label: 'Carbs', system: 'Brain and gut', color: '#e8783a', rgb: '232,120,58', of: (m) => m.carbs, fn: 'Your main fuel for the brain and body.' },
  fat: { label: 'Fat', system: 'Heart and liver', color: '#b41f45', rgb: '168,42,72', of: (m) => m.fats, fn: 'Supports the heart, liver and nerves.' },
};
const ORDER = ['protein', 'carbs', 'fat'];

/** "1.25× Adai Dosa (Mixed Lentil Crepe (about 140 g))" -> { qty: '1.25×', name: 'Adai Dosa' } */
function cleanName(raw) {
  let t = String(raw || 'Meal').trim();
  let qty = '';
  const q = t.match(/^([\d.\/]+)\s*[×x]\s*(.+)$/i);
  if (q) { qty = `${q[1]}×`; t = q[2]; }
  const i = t.indexOf('(');
  if (i > 1) t = t.slice(0, i);
  return { qty, name: t.trim() };
}

/** Detail panel that opens below the figure, so the glowing organs stay visible while you read it. */
export default function MacroPopover({ kind, onKind, onClose, totals, meals }) {
  const cfg = kind ? CFG[kind] : null;
  useEffect(() => {
    if (!kind) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [kind, onClose]);

  const t = kind ? totals[kind] : { v: 0, g: 0 };
  const over = t.g > 0 && t.v > t.g;
  const diff = Math.round(Math.abs(t.g - t.v));
  const pct = t.g > 0 ? Math.min(1, t.v / t.g) : 0;
  const rows = useMemo(() => {
    if (!cfg) return [];
    return meals.map((m) => ({ ...cleanName(m.meal_name || m.description), v: Number(cfg.of(m)) || 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 4);
  }, [cfg, meals]);
  const top = rows[0]?.v || 1;

  return (
    <AnimatePresence>
      {cfg && (
        <motion.div key="pop" role="dialog" aria-label={`${cfg.label} details`}
          initial={{ opacity: 0, height: 0, marginTop: 0 }} animate={{ opacity: 1, height: 'auto', marginTop: 16 }} exit={{ opacity: 0, height: 0, marginTop: 0 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="hero-card hero-card--pop relative mt-4 rounded-[22px] p-4 flex flex-col border overflow-hidden"
          style={{ background: 'linear-gradient(165deg,#1b1428,#0d0914)', borderColor: `rgba(${cfg.rgb},0.4)`, boxShadow: `0 14px 40px -12px rgba(0,0,0,0.9), 0 0 26px -8px rgba(${cfg.rgb},0.6)` }}>
          <div className="flex items-center gap-1.5">
            <div className="flex flex-1 p-0.5 rounded-full bg-white/[0.06]">
              {ORDER.map((k) => {
                const on = k === kind;
                return (
                  <button key={k} type="button" onClick={() => { if (!on) { triggerHaptic('light'); onKind(k); } }}
                    className="relative flex-1 py-1 text-[11px] font-semibold rounded-full cursor-pointer" style={{ color: on ? '#0b0712' : 'var(--color-white-soft, rgba(255,255,255,0.6))' }}>
                    {on && <motion.span layoutId="mp-pill" className="absolute inset-0 rounded-full" style={{ background: CFG[k].color }} transition={{ type: 'spring', stiffness: 440, damping: 34 }} />}
                    <span className="relative">{CFG[k].label}</span>
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="w-7 h-7 shrink-0 rounded-full bg-white/[0.07] flex items-center justify-center text-zinc-300 cursor-pointer active:scale-90 transition"><X size={14} /></button>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={kind} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="flex flex-col min-h-0">
              <div className="mt-2.5 flex items-end justify-between gap-2">
                <p className="font-display text-[34px] leading-none font-semibold tabular-nums text-white">{Math.round(t.v)}<span className="text-[14px] font-normal text-zinc-400"> g</span></p>
                <p className="text-[13px] text-zinc-400 tabular-nums pb-0.5">of {Math.round(t.g) || '-'} g</p>
              </div>
              <div className="mt-2 h-[5px] rounded-full bg-white/[0.09] overflow-hidden">
                <motion.div initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="h-full rounded-full" style={{ background: over ? '#ff8a8a' : cfg.color, boxShadow: `0 0 10px ${over ? '#ff8a8a' : cfg.color}` }} />
              </div>
              <p className="mt-1.5 text-[13px] font-semibold" style={{ color: over ? '#ffa8a0' : cfg.color }}>
                {t.g <= 0 ? 'No goal set' : over ? `${diff} g over your goal` : t.v >= t.g ? 'Goal reached' : `${diff} g to go`}
                <span className="font-normal text-zinc-500"> · {cfg.system}</span>
              </p>

              <p className="mt-2 text-[12px] leading-snug text-zinc-400">{cfg.fn}</p>
              <p className="mt-5 text-[10.5px] uppercase tracking-[0.16em] text-zinc-500">Top sources today</p>
              <div className="mt-2 space-y-3">
                {rows.length === 0 && <p className="text-[12.5px] text-zinc-500">Nothing logged yet.</p>}
                {rows.map((x, i) => (
                  <div key={`${x.name}${i}`}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 text-[13.5px] leading-tight text-zinc-100 font-medium truncate">
                        {x.qty && <span className="mr-1 text-[11px] font-semibold" style={{ color: cfg.color }}>{x.qty}</span>}{x.name}
                      </p>
                      <p className="shrink-0 text-[13.5px] font-semibold tabular-nums" style={{ color: cfg.color }}>{Math.round(x.v)} g</p>
                    </div>
                    <div className="mt-1 h-[3px] rounded-full bg-white/[0.08] overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(6, (x.v / top) * 100)}%` }} transition={{ delay: 0.1 + i * 0.07, duration: 0.7, ease: [0.16, 1, 0.3, 1] }} className="h-full rounded-full" style={{ background: cfg.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
