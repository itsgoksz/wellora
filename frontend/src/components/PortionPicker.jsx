import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import DrinkMix from './DrinkMix';
import { triggerHaptic } from '../utils/haptics';

const round1 = (n) => Math.round(n * 10) / 10;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const field = 'mt-1 w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white text-base tabular-nums focus:outline-none focus:border-cyan-400';
const chip = (on) => `py-2 px-1 rounded-xl text-center border transition-all cursor-pointer select-none ${on ? 'bg-white text-zinc-950 border-white font-semibold shadow-sm' : 'bg-white/[0.03] border-white/[0.07] text-zinc-300'}`;
const round = 'w-10 h-10 rounded-full bg-white/[0.08] active:scale-95 text-white flex items-center justify-center cursor-pointer';

function Stepper({ label, value, onMinus, onPlus }) {
  return (
    <div className="flex items-center justify-between px-0.5">
      <span className="text-xs text-zinc-400">{label}</span>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Fewer" onClick={() => { triggerHaptic('light'); onMinus(); }} className={round}><Minus size={15} /></button>
        <span className="font-semibold text-sm text-white tabular-nums min-w-[90px] text-center">{value}</span>
        <button type="button" aria-label="More" onClick={() => { triggerHaptic('light'); onPlus(); }} className={round}><Plus size={15} /></button>
      </div>
    </div>
  );
}

/** How much was eaten: by the piece (truffle, square, marshmallow) or as a share of the pack. */
export default function PortionPicker({ product, mode, setMode, count, setCount, fraction, setFraction, grams: eaten, setGrams, cups, setCups, mixRows, onMix, onSave }) {
  const many = product.piece_name;
  const one = product.piece_singular;
  const weight = product.piece_weight_g;
  const grams = product.pack_weight_g;
  const packKnown = !product.pack_unknown;
  const byPiece = Boolean(many) && (mode === 'pieces' || (!packKnown && mode === 'pack'));
  const tabs = [mixRows && ['drink', 'Drink'], many && ['pieces', cap(many)], ['grams', 'Grams'], packKnown && ['pack', cap(product.pack_unit || 'pack')]].filter(Boolean);
  const [weighing, setWeighing] = useState(false);
  const [oneGrams, setOneGrams] = useState('');
  const [inPack, setInPack] = useState('');
  // A tap on a count, or leaving a filled box (the keyboard's tick does that), applies it at once
  const apply = (pieceGrams) => {
    if (!(pieceGrams > 0)) return;
    triggerHaptic('light');
    onSave({ pieceGrams });
    setWeighing(false); setOneGrams(''); setInPack('');
  };
  const applyCount = (n) => apply(packKnown && n > 0 ? grams / n : 0);
  const onEnter = (e) => { if (e.key === 'Enter') e.currentTarget.blur(); };

  return (
    <div className="space-y-3 pt-1">
      <div className={tabs.length > 2 ? 'space-y-2' : 'flex items-center justify-between gap-2'}>
        <span className="text-xs font-semibold text-zinc-300">How much?</span>
        {tabs.length > 1 && (
          <div className="flex p-0.5 rounded-xl bg-white/[0.06] border border-white/[0.08]">
            {tabs.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={mode === id} onClick={() => { triggerHaptic('light'); setMode(id); }}
                className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${mode === id ? 'bg-white text-zinc-950 font-semibold' : 'text-zinc-400'}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {mode === 'drink' && mixRows && (
        <>
          <DrinkMix rows={mixRows} onChange={onMix} />
          <Stepper label="Cups" value={`${cups} ${cups === 1 ? 'cup' : 'cups'}`} onMinus={() => setCups(Math.max(0.5, cups - 0.5))} onPlus={() => setCups(cups + 0.5)} />
        </>
      )}

      {mode === 'grams' && (
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs text-zinc-400">Weight</span>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Less" onClick={() => { triggerHaptic('light'); setGrams(Math.max(1, (parseFloat(eaten) || 0) - 5)); }} className={round}><Minus size={15} /></button>
            <label className="flex items-center gap-1 text-xs text-zinc-400">
              <input type="number" inputMode="decimal" min="0" enterKeyHint="done" aria-label="Weight in grams" value={eaten} onChange={(e) => setGrams(e.target.value)} onKeyDown={onEnter}
                className="w-16 px-2 py-2 rounded-xl bg-black/50 border border-white/10 text-white text-base text-center tabular-nums focus:outline-none focus:border-cyan-400" />g
            </label>
            <button type="button" aria-label="More" onClick={() => { triggerHaptic('light'); setGrams((parseFloat(eaten) || 0) + 5); }} className={round}><Plus size={15} /></button>
          </div>
        </div>
      )}

      {byPiece && weight > 0 && (
        <>
          <div className="grid grid-cols-5 gap-1.5">
            {(many === 'marshmallows' ? [1, 3, 5, 10, 15] : [1, 2, 3, 4, 5]).map((n) => (
              <button key={n} type="button" aria-pressed={count === n} onClick={() => { triggerHaptic('light'); setCount(n); }} className={chip(count === n)}>
                <span className="text-sm font-semibold tabular-nums">{n}</span>
              </button>
            ))}
          </div>
          <Stepper label="Count" value={`${count} ${count === 1 ? one : many}`} onMinus={() => setCount(Math.max(1, count - 1))} onPlus={() => setCount(count + 1)} />
          <p className="text-[11px] text-zinc-500 px-0.5">
            1 {one} {product.piece_estimated ? 'is taken as about' : '='} {round1(weight)} g.{' '}
            <button type="button" onClick={() => setWeighing((v) => !v)} className="underline underline-offset-2 text-zinc-300 cursor-pointer">Change</button>
          </p>
        </>
      )}

      {byPiece && (weighing || !(weight > 0)) && (
        <div className="space-y-2.5 p-3 rounded-2xl bg-white/[0.03] border border-white/10">
          {packKnown && (
            <>
              <p className="text-xs text-zinc-300">How many {many} are in the whole pack?</p>
              {many === 'squares' && (
                <div className="grid grid-cols-5 gap-1.5">
                  {[6, 8, 10, 12, 15, 16, 18, 20, 24, 32].map((n) => (
                    <button key={n} type="button" aria-pressed={product.pieces_per_pack === n} onClick={() => applyCount(n)} className={chip(product.pieces_per_pack === n)}>
                      <span className="text-sm font-semibold tabular-nums">{n}</span>
                    </button>
                  ))}
                </div>
              )}
              <input type="number" inputMode="numeric" min="1" enterKeyHint="done" aria-label={`Number of ${many} in the pack`}
                placeholder={many === 'squares' ? 'Another number' : `Number of ${many}`} value={inPack}
                onChange={(e) => setInPack(e.target.value)} onBlur={() => applyCount(parseInt(inPack, 10))} onKeyDown={onEnter} className={field} />
            </>
          )}
          <label className="block text-[11px] text-zinc-400">{packKnown ? `Or the weight of one ${one} (g)` : `How much does one ${one} weigh? (g)`}
            <input type="number" inputMode="decimal" min="0" enterKeyHint="done" value={oneGrams}
              onChange={(e) => setOneGrams(e.target.value)} onBlur={() => apply(parseFloat(oneGrams))} onKeyDown={onEnter} className={field} />
          </label>
          {(inPack || oneGrams) && (
            <button type="button" onClick={() => (inPack ? applyCount(parseInt(inPack, 10)) : apply(parseFloat(oneGrams)))}
              className="w-full h-10 rounded-xl bg-emerald-500 text-black text-xs font-semibold cursor-pointer">Done</button>
          )}
        </div>
      )}

      {!byPiece && mode === 'pack' && packKnown && (
        <>
          <div className="grid grid-cols-4 gap-1.5">
            {[[0.25, '¼'], [0.5, 'Half'], [0.75, '¾'], [1, 'Whole']].map(([f, label]) => (
              <button key={f} type="button" aria-pressed={fraction === f} onClick={() => { triggerHaptic('light'); setFraction(f); }} className={chip(fraction === f)}>
                <span className="text-xs font-semibold block">{label}</span>
                <span className="text-[10px] block opacity-70">{round1(grams * f)} g</span>
              </button>
            ))}
          </div>
          <Stepper label="Packs" value={`${fraction} ${product.pack_unit}`} onMinus={() => setFraction(Math.max(0.25, fraction - 0.25))} onPlus={() => setFraction(fraction + 0.25)} />
        </>
      )}
    </div>
  );
}

/** The figures behind the sum, so they can be held up against the label and corrected. */
export function LabelFacts({ product, per100, onSave }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({});
  if (!per100) return null;
  const now = {
    grams: product.pack_unknown ? '' : String(product.pack_weight_g),
    cal: String(Math.round(per100.cal)), p: String(round1(per100.p)), c: String(round1(per100.c)), f: String(round1(per100.f)),
  };
  const val = (k) => v[k] ?? now[k];
  const rows = [['grams', 'Whole pack (g)'], ['cal', 'kcal per 100 g'], ['p', 'Protein per 100 g'], ['c', 'Carbs per 100 g'], ['f', 'Fat per 100 g']];
  const save = () => {
    const n = (k) => parseFloat(val(k)) || 0;
    onSave({ grams: n('grams'), per100: { cal: n('cal'), p: n('p'), c: n('c'), f: n('f'), fb: per100.fb || 0 } });
    setOpen(false); setV({});
  };
  return (
    <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] px-3 py-2.5">
      <button type="button" onClick={() => { setOpen((o) => !o); setV({}); }} className="w-full flex items-center justify-between gap-2 text-left cursor-pointer">
        <span className="text-[11.5px] text-zinc-300">
          {now.cal} kcal per 100 g &bull; {product.pack_unknown ? 'pack weight not known' : `pack ${now.grams} g`}
        </span>
        <span className="text-[11.5px] underline underline-offset-2 text-zinc-400 shrink-0">{open ? 'Close' : 'Check or edit'}</span>
      </button>
      {open && (
        <div className="pt-2 space-y-2">
          <p className="text-[11px] text-zinc-500">Compare with the label on your pack and change anything that differs.</p>
          <div className="grid grid-cols-2 gap-2">
            {rows.map(([k, label]) => (
              <label key={k} className="text-[11px] text-zinc-400">{label}
                <input type="number" inputMode="decimal" min="0" value={val(k)} onChange={(e) => setV({ ...v, [k]: e.target.value })} className={field} />
              </label>
            ))}
            <button type="button" disabled={!(parseFloat(val('cal')) > 0)} onClick={save} className="self-end h-10 rounded-xl bg-emerald-500 text-black text-xs font-semibold cursor-pointer disabled:opacity-40">Save</button>
          </div>
        </div>
      )}
    </div>
  );
}
