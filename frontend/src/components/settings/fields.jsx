// Form rows for sheets: a number that can be typed or stepped, and a choice that opens in place.
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Minus, Plus } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';

export const Card = ({ className = '', children }) => <div className={`sheet-card rounded-[22px] bg-white/[0.05] divide-y divide-white/[0.07] overflow-hidden ${className}`}>{children}</div>;
export const Step = ({ label, onClick, children }) => (
  <button type="button" aria-label={label} onClick={() => { triggerHaptic('light'); onClick(); }} className="w-9 h-9 shrink-0 rounded-full bg-white/[0.08] text-white flex items-center justify-center cursor-pointer active:scale-90 transition-transform">{children}</button>
);

/** `value` is a number, or null when `optional` and left empty. Typing is checked against the limits when it ends. */
export function NumberRow({ label, unit, value, min, max, step = 1, optional, placeholder = 'Not set', onChange }) {
  const [draft, setDraft] = useState(null);
  const tidy = (n) => Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
  const commit = () => {
    const n = parseFloat(draft);
    if (Number.isFinite(n)) onChange(tidy(n));
    else if (optional && draft === '') onChange(null);
    setDraft(null);
  };
  // numbers inside the limits count while typing, so tapping Save with the keyboard open keeps them
  const type = (text) => {
    setDraft(text);
    const n = parseFloat(text);
    if (n >= min && n <= max) onChange(tidy(n));
    else if (optional && text === '') onChange(null);
  };
  const empty = value == null;
  return (
    <div className="h-[58px] pl-4 pr-3 flex items-center gap-2 max-[359px]:gap-0.5 max-[359px]:pr-2">
      <span className="flex-1 min-w-0 text-[15px] max-[359px]:text-[14px] text-white whitespace-nowrap">{label}</span>
      {!optional && <Step label={`Lower ${label.toLowerCase()}`} onClick={() => onChange(tidy(Number(value) - step))}><Minus size={15} /></Step>}
      <label className="flex items-baseline justify-center gap-1 cursor-text">
        <input inputMode="decimal" aria-label={label} value={draft ?? (empty ? '' : value)} placeholder={placeholder}
          onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value.replace(',', '.').replace(/[^\d.]/g, ''))} onBlur={() => draft != null && commit()} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
          className={`h-10 bg-transparent font-display text-[18px] font-semibold text-white tabular-nums placeholder:text-[14px] placeholder:font-normal placeholder:text-zinc-500 focus:outline-none ${optional ? 'w-[92px] text-right' : 'w-[52px] text-right'}`} />
        <span className="w-[22px] text-[12px] text-zinc-500">{unit}</span>
      </label>
      {!optional && <Step label={`Raise ${label.toLowerCase()}`} onClick={() => onChange(tidy(Number(value) + step))}><Plus size={15} /></Step>}
    </div>
  );
}

/** Opens downwards, inside a Card. */
export function Fold({ label, value, open, onToggle, children }) {
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => { triggerHaptic('light'); onToggle(); }} className="w-full min-h-[58px] px-4 flex items-center gap-3 text-left cursor-pointer">
        <span className="shrink-0 text-[15px] text-white">{label}</span>
        <span className="flex-1 min-w-0 truncate text-right text-[14px] text-zinc-400">{value}</span>
        <ChevronDown size={17} className={`shrink-0 text-zinc-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">{children}</motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Choices({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="px-2 pb-2">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button key={o.key} type="button" role="radio" aria-checked={on} onClick={() => { triggerHaptic('light'); onChange(o.key); }}
            className={`w-full px-3 py-2.5 rounded-2xl flex items-center gap-3 text-left cursor-pointer ${on ? 'bg-violet-500/15' : ''}`}>
            <span className="flex-1 min-w-0"><span className="block text-[14.5px] font-medium text-white">{o.label}</span><span className="block mt-0.5 text-[12.5px] leading-snug text-zinc-400">{o.desc}</span></span>
            {on && <Check size={17} strokeWidth={2.6} className="shrink-0 text-violet-300" />}
          </button>
        );
      })}
    </div>
  );
}
