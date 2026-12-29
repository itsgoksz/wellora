import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Check } from 'lucide-react';
import { submitCorrection } from '../utils/foodCorrections';
import { triggerHaptic } from '../utils/haptics';
import { useBackClose } from '../utils/backStack';

const FIELDS = [
  ['calories', 'Calories (kcal)'],
  ['protein', 'Protein (g)'],
  ['carbs', 'Carbs (g)'],
  ['fats', 'Fat (g)'],
];

/**
 * "Wrong info?" sheet. `food` = { name, calories, protein, carbs, fats, unit, barcode? }, values for the shown portion.
 * Saves the correction on this device straight away and sends it for review.
 */
export default function FoodCorrectionSheet({ food, onClose, onSaved }) {
  useBackClose(!!food, onClose);
  const [vals, setVals] = useState({
    calories: String(food.calories ?? ''), protein: String(food.protein ?? ''),
    carbs: String(food.carbs ?? ''), fats: String(food.fats ?? ''),
  });
  const [unit, setUnit] = useState(food.unit || '');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const valid = parseFloat(vals.calories) >= 0 && vals.calories !== '' && unit.trim();

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    const corrected = {
      calories: Math.round(parseFloat(vals.calories)), protein: parseFloat(vals.protein) || 0,
      carbs: parseFloat(vals.carbs) || 0, fats: parseFloat(vals.fats) || 0, fibre: food.fibre, unit: unit.trim(),
    };
    const original = { calories: food.calories, protein: food.protein, carbs: food.carbs, fats: food.fats, unit: food.unit };
    await submitCorrection({ foodName: food.name, barcode: food.barcode, original, corrected, note });
    triggerHaptic('success');
    onSaved?.(corrected);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4" onClick={onClose}>
      <div className="glass-sheet glass-sheet-neutral w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-zinc-900 border border-white/10 p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold text-white text-base">Fix this entry</h3>
            <p className="text-xs text-zinc-400 mt-0.5">{food.name}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full bg-white/5 text-zinc-300"><X size={16} /></button>
        </div>
        <p className="text-[11px] text-zinc-500">Enter the values for the portion below. This takes effect on your device now and is sent for review.</p>
        <div>
          <label className="text-xs font-semibold text-zinc-300 block mb-1">Portion these values are for *</label>
          <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. 1 serving (20g)"
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          {FIELDS.map(([k, label]) => (
            <div key={k}>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">{label}</label>
              <input type="number" inputMode="decimal" min="0" value={vals[k]} onChange={(e) => setVals((v) => ({ ...v, [k]: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400" />
            </div>
          ))}
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was wrong? (optional)"
          className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/10 text-white text-xs focus:outline-none focus:border-cyan-400" />
        <button type="button" disabled={!valid || saving} onClick={save}
          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 text-black text-sm font-semibold disabled:opacity-40">
          <Check size={16} /> Save correction
        </button>
      </div>
    </div>,
    document.body
  );
}
