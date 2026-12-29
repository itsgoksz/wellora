// Turns what is printed on a nutrition label (read from a photo or typed) into a product, after checking that it can be true.
import { scale100 } from './packMath';

const num = (v) => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Math.round(x * 100) / 100;

/** The label's figures per 100 g, or null while something needed is missing. */
export function labelPer100(v) {
  const cal = num(v.cal);
  if (!(cal > 0)) return null;
  const serving = num(v.servingG);
  if (v.basis === 'serving' && !(serving > 0)) return null;
  const k = v.basis === 'serving' ? 100 / serving : 1;
  return { cal: r1(cal * k), p: r2((num(v.p) || 0) * k), c: r2((num(v.c) || 0) * k), f: r2((num(v.f) || 0) * k), fb: r2((num(v.fb) || 0) * k) };
}

/**
 * Checks a filled-in label. `errors` block saving (the numbers cannot be true or something is missing);
 * `warning` only asks the person to look again.
 */
export function checkLabel(v) {
  const errors = {};
  if (!String(v.name || '').trim()) errors.name = 'Enter the product name.';
  const cal = num(v.cal);
  if (cal === null) errors.cal = 'Enter the calories from the label.';
  else if (cal <= 0) errors.cal = 'Zero-calorie products do not need to be logged.';
  for (const k of ['p', 'c', 'f']) if (num(v[k]) === null) errors[k] = 'Enter 0 if the label says 0.';
  for (const k of ['p', 'c', 'f', 'fb']) if (num(v[k]) < 0) errors[k] = 'This cannot be below 0.';
  if (v.basis === 'serving' && !(num(v.servingG) > 0)) errors.servingG = 'Enter how much one serving weighs.';
  const pack = num(v.packG);
  if (String(v.packG ?? '').trim() && !(pack >= 1 && pack <= 20000)) errors.packG = 'Enter the net weight in grams.';
  if (Object.keys(errors).length) return { ok: false, errors, warning: '', kj: false };

  const h = labelPer100(v);
  const basisHint = v.basis === 'serving' ? ' Check the serving weight, or whether these are the per 100 g numbers.' : ' Check whether these are the per serving numbers.';
  const atwater = 4 * h.p + 4 * h.c + 9 * h.f;
  // labels print kJ next to kcal; taking the wrong one makes the food look four times as heavy
  const kj = atwater > 20 && Math.abs(h.cal / 4.184 - atwater) / atwater < 0.15;
  if (kj) return { ok: false, errors: { cal: 'This looks like the kJ number, not kcal.' }, warning: '', kj: true };
  if (h.cal > 905) errors.cal = `That is ${Math.round(h.cal)} kcal per 100 g, more than pure oil.${basisHint}`;
  else if (h.p + h.c + h.f > 105) errors.c = `Protein, carbs and fat add up to ${Math.round(h.p + h.c + h.f)} g in 100 g.${basisHint}`;
  else if (pack && v.basis === 'serving' && num(v.servingG) > pack * 1.05) errors.packG = 'The whole pack cannot weigh less than one serving.';
  if (Object.keys(errors).length) return { ok: false, errors, warning: '', kj: false };

  // fibre and sugar alcohols carry fewer calories than other carbs, so allow the range between both ways of counting
  const low = atwater - 4 * Math.min(h.c, Math.max(h.fb, 0)) ;
  const off = h.cal > atwater ? h.cal - atwater : h.cal < low ? low - h.cal : 0;
  const warning = off > Math.max(20, h.cal * 0.15)
    ? `Protein, carbs and fat come to about ${Math.round(v.basis === 'serving' ? atwater * num(v.servingG) / 100 : atwater)} kcal, but the calories say ${Math.round(cal)}. Look at the label once more.`
    : '';
  return { ok: true, errors: {}, warning, kj: false };
}

/** A product in the shape the scanner uses. Without a net weight it stays per 100 g and the scanner asks how much was eaten. */
export function buildLabelProduct(v, barcode) {
  const h = labelPer100(v);
  const pack = num(v.packG) || 0;
  const serving = v.basis === 'serving' ? num(v.servingG) : 0;
  const base = {
    barcode, food_name: String(v.name).trim().slice(0, 200), brand: String(v.brand || '').trim() || 'Packaged Food',
    pack_unit: 'pack', official_100g: h, v: 2, source: 'user_label', label_confirmed: true,
  };
  if (pack > 0) {
    const w = scale100(h, pack);
    return { ...base, basis: 'pack', pack_weight_g: pack, weight_source: 'user', serving_unit: `1 pack (${pack}g)`, calories: w.cal, protein: w.p, carbs: w.c, fats: w.f, fibre: w.fb };
  }
  return { ...base, basis: '100g', serving_unit: serving ? `1 serving (${serving}g)` : '100 g', weight_source: undefined, calories: Math.round(h.cal), protein: h.p, carbs: h.c, fats: h.f, fibre: h.fb };
}

/** What goes to the shared catalogue: only the product, always with a stated weight (100 g when the pack weight is unknown). */
export function sharedRow(barcode, p) {
  const h = p.official_100g;
  const packed = p.pack_weight_g > 0 && !p.pack_unknown;
  const w = packed ? { cal: p.calories, p: p.protein, c: p.carbs, f: p.fats, fb: p.fibre } : h;
  if (!w || !(w.cal > 0)) return null;
  return {
    barcode: String(barcode).trim(), food_name: p.food_name, brand: p.brand || 'Packaged Food', pack_unit: 'pack',
    serving_unit: packed ? `1 pack (${p.pack_weight_g}g)` : '100 g', pack_weight_g: packed ? p.pack_weight_g : null,
    pieces_per_pack: 1, piece_name: 'servings', piece_singular: 'serving',
    calories: Math.round(w.cal), protein: r1(w.p || 0), carbs: r1(w.c || 0), fats: r1(w.f || 0), fibre: r1(w.fb || 0), ocr_verified: Boolean(p.ocr_verified),
  };
}
