import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { MACRO_COLORS } from '../utils/macroColors';
import { useStore } from '../store/useStore';
import { triggerHaptic } from '../utils/haptics';

const MC = { protein: MACRO_COLORS.protein, carbs: MACRO_COLORS.carbs, fats: MACRO_COLORS.fat, fibre: MACRO_COLORS.fibre };
const ROWS = [
  { key: 'protein', label: 'Protein', kcalPer: 4, good: true },
  { key: 'carbs', label: 'Carbs', kcalPer: 4, good: false },
  { key: 'fats', label: 'Fats', kcalPer: 9, good: false },
];
const R = 62, W = 13, RF = 46, WF = 4.5;
const CIRC = 2 * Math.PI * R;
const CAP = (W / 2 / CIRC) * 100; // a round cap's reach along the arc, in percent of the ring
const fmt = (n) => Math.round(n).toLocaleString('en-US');

/**
 * Where today's calories came from, built like a gauge: engraved ticks, lit inlay arcs, a glass face, and a centre
 * you can swipe through (eaten, left, burned, net). Fibre sits in the inner ring.
 */
export default function MacroRings({ values, targets, totalKcal, goalKcal, burnKcal = 0 }) {
  const reduce = useReducedMotion();
  const light = useStore((st) => st.theme) === 'light';
  const tk = light ? '70,52,130' : '255,255,255';
  const [page, setPage] = useState(0);
  const kcals = ROWS.map((r) => (values[r.key] || 0) * r.kcalPer);
  const kcal = Math.round(Number.isFinite(totalKcal) ? totalKcal : kcals.reduce((a, b) => a + b, 0));
  const tKcal = Math.round(Number.isFinite(goalKcal) && goalKcal > 0 ? goalKcal : ROWS.reduce((a, r) => a + (targets[r.key] || 0) * r.kcalPer, 0));
  const total = kcals.reduce((a, b) => a + b, 0) || 1;
  const GAP = 0.6; // visible gap between neighbouring arcs, in percent of the ring
  let acc = 0;
  const segs = ROWS.map((r, i) => {
    const share = (kcals[i] / total) * 100;
    const start = acc;
    acc += share;
    const len = share > 0 ? Math.max(0.01, share - GAP - 2 * CAP) : 0;
    return { ...r, share, start: start + GAP / 2 + CAP, len };
  });
  const tr = (d = 0) => (reduce ? { duration: 0 } : { duration: 1.1, delay: d, ease: [0.16, 1, 0.3, 1] });
  const fibre = Math.round(values.fibre || 0), fibreT = Math.round(targets.fibre || 0);
  const fibrePct = Math.round((fibre / (fibreT || 1)) * 100);
  const burn = Math.round(burnKcal || 0);

  // What the middle of the gauge can say. Swipe or tap to move through them.
  const left = tKcal - kcal;
  const net = kcal - burn;
  const pages = [
    { big: fmt(kcal), small: `of ${fmt(tKcal)}`, label: 'Calories eaten' },
    { big: fmt(Math.abs(left)), small: left >= 0 ? 'left today' : 'over today', label: left >= 0 ? 'Calories left' : 'Calories over' },
    { big: fmt(burn), small: 'burned', label: 'Active calories burned' },
    { big: fmt(Math.abs(net)), small: net <= 0 ? 'net deficit' : 'net surplus', label: 'Net calories' },
  ];
  const go = (d) => { setPage((p) => (p + d + pages.length) % pages.length); triggerHaptic('light'); };
  const cur = pages[page];
  const wd = (len) => `${len} ${100 - len}`;

  return (
    <div className="relative p-2 md:p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-200/70">Macros</h3>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="relative w-[176px] h-[176px] shrink-0 -ml-1">
          <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90 overflow-visible" role="img" aria-label="Share of today's calories from protein, carbs and fats">
            <defs>
              {ROWS.map((r) => (
                <linearGradient key={r.key} id={`dn-${r.key}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={MC[r.key][0]} stopOpacity="1" /><stop offset="1" stopColor={MC[r.key][1]} stopOpacity="0.85" /></linearGradient>
              ))}
              <linearGradient id="dn-fibre" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={MC.fibre[0]} stopOpacity="1" /><stop offset="1" stopColor={MC.fibre[1]} stopOpacity="0.85" /></linearGradient>
              <filter id="dn-glow" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="4" /></filter>
            </defs>

            {/* a quiet track, then the macro arcs on it */}
            <circle cx="80" cy="80" r={R} fill="none" stroke={`rgba(${tk},0.07)`} strokeWidth={W} />
            {kcal > 0 && segs.filter((s) => s.len > 0).map((s, i) => {
              const dash = { strokeDashoffset: -s.start, initial: { strokeDasharray: wd(0) }, animate: { strokeDasharray: wd(s.len) }, transition: tr(i * 0.1) };
              return (
                <g key={s.key}>
                  {/* soft colour bleeding into the dial behind the glass */}
                  <motion.circle cx="80" cy="80" r={R} fill="none" stroke={MC[s.key][1]} strokeOpacity={light ? 0.3 : 0.42} strokeWidth={W} strokeLinecap="round" pathLength="100" filter="url(#dn-glow)" {...dash} />
                  {/* the glass body: tinted, see-through */}
                  <motion.circle cx="80" cy="80" r={R} fill="none" stroke={`url(#dn-${s.key})`} strokeWidth={W} strokeLinecap="round" pathLength="100" {...dash} />
                  {/* bright rim all around the pill */}
                  <motion.circle cx="80" cy="80" r={R} fill="none" stroke="#fff" strokeOpacity={light ? 0.4 : 0.12} strokeWidth={W} strokeLinecap="round" pathLength="100" style={{ mixBlendMode: 'overlay' }} {...dash} />
                  <motion.circle cx="80" cy="80" r={R + W / 2 - 0.8} fill="none" stroke="#fff" strokeOpacity={light ? 0.75 : 0.42} strokeWidth="1.1" pathLength="100"
                    strokeDashoffset={-(s.start + 0.7)} initial={{ strokeDasharray: wd(0) }} animate={{ strokeDasharray: wd(Math.max(0, s.len - 1.4)) }} transition={tr(i * 0.1)} />
                  <motion.circle cx="80" cy="80" r={R - W / 2 + 0.8} fill="none" stroke="#000" strokeOpacity={light ? 0.12 : 0.3} strokeWidth="1" pathLength="100"
                    strokeDashoffset={-(s.start + 0.7)} initial={{ strokeDasharray: wd(0) }} animate={{ strokeDasharray: wd(Math.max(0, s.len - 1.4)) }} transition={tr(i * 0.1)} />
                </g>
              );
            })}

            {/* fibre: a slim ring inside the macros */}
            <circle cx="80" cy="80" r={RF} fill="none" stroke={`rgba(${tk},0.07)`} strokeWidth={WF} />
            {fibrePct > 0 && (
              <>
                <motion.circle cx="80" cy="80" r={RF} fill="none" stroke={MC.fibre[1]} strokeOpacity="0.4" strokeWidth={WF} strokeLinecap="round" pathLength="100" strokeDasharray="100" filter="url(#dn-glow)"
                  initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - Math.min(100, fibrePct) }} transition={tr(0.35)} />
                <motion.circle cx="80" cy="80" r={RF} fill="none" stroke="url(#dn-fibre)" strokeWidth={WF} strokeLinecap="round" pathLength="100" strokeDasharray="100"
                  initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - Math.min(100, fibrePct) }} transition={tr(0.35)} />
                <motion.circle cx="80" cy="80" r={RF + WF / 2 - 0.5} fill="none" stroke="#fff" strokeOpacity={light ? 0.7 : 0.36} strokeWidth="0.8" strokeLinecap="round" pathLength="100" strokeDasharray="100"
                  initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - Math.min(100, fibrePct) }} transition={tr(0.35)} />
              </>
            )}
          </svg>

          {/* swipeable centre */}
          <motion.div
            className="absolute inset-0 flex items-center justify-center cursor-grab active:cursor-grabbing touch-pan-y select-none"
            drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.25} dragSnapToOrigin
            onDragEnd={(_, info) => { if (info.offset.x < -24) go(1); else if (info.offset.x > 24) go(-1); }}
            onTap={() => go(1)}
            role="button" tabIndex={0} aria-label={`${cur.label}: ${cur.big} ${cur.small}. Tap or swipe for more.`}
            onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={page} className="flex flex-col items-center pointer-events-none"
                initial={reduce ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: -5 }} transition={{ duration: 0.16 }}>
                <span className="font-display text-[32px] font-semibold text-white tabular-nums leading-none tracking-tight">{cur.big}</span>
                <span className="mt-2 text-[10px] tracking-[0.04em] text-zinc-500 whitespace-nowrap">{cur.small}</span>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>

        <ul className="flex-1 min-w-0 space-y-3.5">
          {[...segs.map((s) => ({ key: s.key, label: s.label, v: Math.round(values[s.key] || 0), t: Math.round(targets[s.key] || 0), good: s.good })), { key: 'fibre', label: 'Fibre', v: fibre, t: fibreT, good: true }].map((r) => {
            const pct = Math.round((r.v / (r.t || 1)) * 100);
            const warn = pct > 100 && !r.good;
            return (
              <li key={r.key} className="flex items-center gap-3">
                <span className="w-2 h-2 shrink-0 rounded-full" style={{ background: MC[r.key][0] }} />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="text-[11.5px] text-zinc-400">{r.label}</p>
                  <p className="mt-0.5 tabular-nums whitespace-nowrap"><span className="font-display text-[18px] font-semibold text-white">{r.v}</span><span className="text-[11.5px] text-zinc-500"> / {r.t}g</span></p>
                </div>
                <span className="text-[12px] font-medium tabular-nums" style={{ color: warn ? '#ffa27a' : undefined }}>{warn ? `${pct}%` : <span className="text-zinc-500">{pct}%</span>}</span>
              </li>
            );
          })}
        </ul>
      </div>

    </div>
  );
}
