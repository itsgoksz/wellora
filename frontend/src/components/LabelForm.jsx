import { useRef, useState } from 'react';
import { AlertCircle, Camera, Check, RefreshCw } from 'lucide-react';
import { nativeWellora } from '../utils/api';
import { scanNutritionLabelPhoto } from '../utils/nutritionOcr';
import { checkLabel, buildLabelProduct } from '../utils/labelEntry';
import { triggerHaptic } from '../utils/haptics';

const INPUT = 'w-full h-11 px-3 rounded-xl bg-black/50 border text-white text-[15px] tabular-nums focus:outline-none focus:border-emerald-400 placeholder:text-zinc-600';
const VALUES = [['cal', 'Calories (kcal)'], ['p', 'Protein (g)'], ['c', 'Carbohydrate (g)'], ['f', 'Fat (g)'], ['fb', 'Fibre (g), if listed']];
const show = (n) => (n === null || n === undefined || n === '' ? '' : String(n));

/**
 * A barcode nobody has added yet: photograph the nutrition table (or type it), check the values, save.
 * `start` prefills what is already known: { name, brand, packG }. onSave(product) gets a confirmed product.
 */
export default function LabelForm({ barcode, start = {}, onSave }) {
  const [v, setV] = useState({ name: '', brand: '', packG: '', basis: 'per100', servingG: '', cal: '', p: '', c: '', f: '', fb: '', ...start });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { ok, text }
  const [tried, setTried] = useState(false);
  const [sure, setSure] = useState(false); // tapped save once with a mismatch showing
  const [read, setRead] = useState(false);
  const fileRef = useRef(null);
  const canRead = Boolean(nativeWellora?.recognizeText);

  const set = (k, x) => { setV((o) => ({ ...o, [k]: x })); setSure(false); };
  const check = checkLabel(v);
  const err = (k) => (tried ? check.errors[k] : '');

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true); setNote(null); setSure(false);
    try {
      const r = await scanNutritionLabelPhoto(file);
      if (!r.ok) { setNote({ ok: false, text: r.message }); return; }
      const got = r.per100
        ? { basis: 'per100', ...r.per100 }
        : { basis: r.basis === 'serving' ? 'serving' : 'per100', cal: r.derivedCalories ? '' : r.calories, p: r.protein, c: r.carbs, f: r.fats, fb: r.fibre };
      for (const [k, name] of [['p', 'protein'], ['c', 'carbs'], ['f', 'fats']]) if (r.missing?.includes(name)) got[k] = '';
      setV((o) => ({
        ...o, basis: got.basis, cal: show(got.cal), p: show(got.p), c: show(got.c), f: show(got.f), fb: got.fb ? show(got.fb) : '',
        servingG: r.servingWeightG ? show(r.servingWeightG) : o.servingG, packG: o.packG || show(r.packG),
      }));
      setRead(true);
      const gaps = [got.cal === '' && 'calories', got.p === '' && 'protein', got.c === '' && 'carbohydrate', got.f === '' && 'fat'].filter(Boolean);
      setNote({
        ok: !gaps.length && r.basis !== 'unknown',
        text: gaps.length ? `Could not read ${gaps.join(', ')}. Type the rest from the label.`
          : r.basis === 'unknown' ? 'Numbers read. Choose below whether they are per 100 g or per serving.'
            : 'Numbers read. Compare them with the label before saving.',
      });
      triggerHaptic('success');
    } catch {
      setNote({ ok: false, text: 'Could not read that photo. Try again closer and flatter, or type the numbers.' });
    } finally {
      setBusy(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    setTried(true);
    if (!check.ok) { triggerHaptic('warning'); return; }
    if (check.warning && !sure) { setSure(true); triggerHaptic('warning'); return; }
    onSave({ ...buildLabelProduct(v, barcode), ocr_verified: read && !check.warning });
  };

  const input = (k, label, props = {}) => (
    <label className="block">
      <span className="text-[12px] text-zinc-400 block mb-1">{label}</span>
      <input
        type="number" inputMode="decimal" step="any" min="0" value={v[k]} onChange={(e) => set(k, e.target.value)}
        aria-invalid={Boolean(err(k))} className={`${INPUT} ${err(k) ? 'border-amber-400/70' : 'border-white/10'}`} {...props}
      />
      {err(k) && <span className="text-[11.5px] text-amber-300 block mt-1">{err(k)}</span>}
    </label>
  );

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <input type="file" ref={fileRef} accept="image/*" capture="environment" className="hidden" onChange={onPhoto} />

      {canRead && (
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy}
          className="w-full h-12 rounded-2xl bg-white/[0.08] border border-white/12 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-60">
          {busy ? <RefreshCw size={16} className="animate-spin" /> : <Camera size={16} />}
          {busy ? 'Reading the label…' : read ? 'Take the photo again' : 'Photograph the nutrition table'}
        </button>
      )}
      {note && (
        <p role="status" className={`flex items-start gap-2 text-[12.5px] leading-snug ${note.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
          {note.ok ? <Check size={15} className="shrink-0 mt-px" /> : <AlertCircle size={15} className="shrink-0 mt-px" />}{note.text}
        </p>
      )}

      <label className="block">
        <span className="text-[12px] text-zinc-400 block mb-1">Product name</span>
        <input type="text" value={v.name} maxLength={200} onChange={(e) => set('name', e.target.value)} placeholder="Brand and name, as on the pack"
          aria-invalid={Boolean(err('name'))} className={`${INPUT} ${err('name') ? 'border-amber-400/70' : 'border-white/10'}`} />
        {err('name') && <span className="text-[11.5px] text-amber-300 block mt-1">{err('name')}</span>}
      </label>

      <div>
        <span className="text-[12px] text-zinc-400 block mb-1">The numbers are for</span>
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.05]" role="group" aria-label="The numbers are for">
          {[['per100', '100 g or 100 ml'], ['serving', 'One serving']].map(([k, label]) => (
            <button key={k} type="button" aria-pressed={v.basis === k} onClick={() => { set('basis', k); triggerHaptic('light'); }}
              className={`h-10 rounded-lg text-[13px] font-medium cursor-pointer ${v.basis === k ? 'bg-white text-black' : 'text-zinc-300'}`}>{label}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {v.basis === 'serving' && input('servingG', 'One serving weighs (g)', { placeholder: 'e.g. 30' })}
        {VALUES.map(([k, label]) => <div key={k}>{input(k, label)}</div>)}
        {input('packG', 'Whole pack weighs (g)', { placeholder: 'Net weight' })}
      </div>

      {tried && check.ok && check.warning && (
        <p role="alert" className="flex items-start gap-2 text-[12.5px] leading-snug text-amber-300"><AlertCircle size={15} className="shrink-0 mt-px" />{check.warning}</p>
      )}

      <button type="submit" disabled={busy}
        className="w-full h-12 rounded-2xl bg-emerald-500 text-zinc-950 text-sm font-semibold active:scale-[0.98] transition-transform cursor-pointer disabled:opacity-50">
        {sure && check.warning ? 'It matches the label, save' : 'Save product'}
      </button>
      <p className="text-[11.5px] text-zinc-500 leading-snug text-center">Shared without your name, so the next person who scans this pack finds it.</p>
    </form>
  );
}
