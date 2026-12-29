import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

const round = 'w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/15 active:scale-95 text-white flex items-center justify-center cursor-pointer shrink-0';
const chip = (on) => `px-3 py-1.5 rounded-full text-xs font-medium border cursor-pointer select-none active:scale-95 ${on ? 'bg-white text-zinc-950 border-white font-semibold' : 'bg-white/[0.04] border-white/[0.08] text-zinc-300'}`;

/** Powder, milk and sugar for one cup. Draws the rows from drinks.js and reports taps; it does no sums itself. */
export default function DrinkMix({ rows, onChange }) {
  if (!rows?.length) return null;
  const tap = (e) => { triggerHaptic('light'); onChange(e); };
  return (
    <div className="space-y-3">
      {rows.map((r) => (r.type === 'chips' ? (
        <div key={r.id} className="space-y-2">
          <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider block px-0.5">{r.title}</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={r.title}>
            {r.options.map((o) => (
              <button key={o.key} type="button" aria-pressed={o.key === r.active} onClick={() => tap({ row: r.id, key: o.key })} className={chip(o.key === r.active)}>{o.label}</button>
            ))}
          </div>
        </div>
      ) : (
        <div key={r.id} className="rounded-2xl bg-white/[0.03] border border-white/[0.07] pl-4 pr-2 py-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[13px] text-zinc-300 font-medium block truncate">{r.title}</span>
            <span className="text-[11px] text-zinc-500 block tabular-nums">{r.note}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex p-0.5 rounded-full bg-white/[0.06]" role="group" aria-label={`${r.title} spoon`}>
              {r.units.map((u) => (
                <button key={u.key} type="button" aria-pressed={u.key === r.unit} onClick={() => tap({ row: r.id, key: u.key })}
                  className={`px-2.5 h-8 rounded-full text-[11px] font-medium cursor-pointer ${u.key === r.unit ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-400'}`}>{u.label}</button>
              ))}
            </div>
            <button type="button" aria-label={`Less ${r.title}`} onClick={() => tap({ row: r.id, dir: -1 })} className={round}><Minus size={14} /></button>
            <span className="font-semibold text-sm text-white tabular-nums min-w-[26px] text-center">{r.value}</span>
            <button type="button" aria-label={`More ${r.title}`} onClick={() => tap({ row: r.id, dir: 1 })} className={round}><Plus size={14} /></button>
          </div>
        </div>
      )))}
    </div>
  );
}
