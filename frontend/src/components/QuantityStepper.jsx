import React, { useState, useRef, useEffect } from 'react';
import { Minus, Plus } from 'lucide-react';

const MAX = 999;
const round = (n) => Math.round(n * 100) / 100;

/**
 * Quantity row used by the food detail sheets. The minus and plus buttons move by `step`, and the number in the
 * middle can be tapped to type any quantity (1, 3, 7, 2.5 ...), so nobody has to tap plus ten times.
 */
export default function QuantityStepper({ value, onChange, step = 0.25, label = 'Quantity', suffix = '×' }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    if (editing && ref.current) { ref.current.focus(); ref.current.select(); }
  }, [editing]);

  const commit = () => {
    const n = parseFloat(String(text).replace(',', '.'));
    if (Number.isFinite(n) && n > 0) onChange(Math.min(MAX, round(n)));
    setEditing(false);
  };

  return (
    <div className="flex items-center justify-between rounded-2xl bg-white/[0.03] border border-white/[0.07] pl-4 pr-2 py-2">
      <span className="text-[13px] text-zinc-300 font-medium">{label}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Decrease quantity"
          onClick={() => onChange(Math.max(step, round(value - step)))}
          className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/15 active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer"
        >
          <Minus size={14} />
        </button>
        {editing ? (
          <input
            ref={ref}
            type="text"
            inputMode="decimal"
            aria-label="Type a quantity"
            value={text}
            onChange={(e) => setText(e.target.value.replace(/[^0-9.,]/g, ''))}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setEditing(false); }}
            className="w-[64px] h-9 rounded-xl bg-white/[0.08] border border-white/20 text-center font-semibold text-sm text-white tabular-nums outline-none focus:border-white/40"
          />
        ) : (
          <button
            type="button"
            aria-label="Type a quantity"
            onClick={() => { setText(String(value)); setEditing(true); }}
            className="font-semibold text-sm text-white tabular-nums min-w-[64px] h-9 rounded-xl text-center hover:bg-white/[0.06] cursor-pointer transition-colors"
          >
            {value}{suffix}
          </button>
        )}
        <button
          type="button"
          aria-label="Increase quantity"
          onClick={() => onChange(Math.min(MAX, round(value + step)))}
          className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/15 active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer"
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}
