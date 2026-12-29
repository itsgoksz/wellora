export { extractJson, parseImagePayload } from '../scan-plate/shared.mjs';

export const LABEL_PROMPT = `You are reading the nutrition facts table on a packaged-food label in a photo. Copy ONLY numbers that are printed on the label. Never estimate, never use your own knowledge of the product, and never fill a gap: if a number is not visible or not legible, use null.

Many labels have two columns: "per 100 g" (or 100 ml) and "per serve" / "per serving". Report ONE column:
- If a per-serving column exists and its weight in grams/ml is printed, report the per-serving column and set "basis" to "serving" and "serving_g" to that weight.
- Otherwise report the per-100 g column, set "basis" to "per100" and "serving_g" to 100.
- If you cannot tell which column is which, set "basis" to "unknown", "serving_g" to null and report the first column.

Calories must be in kcal. If only kJ is printed, set "kcal" to null and put the kJ number in "kj".

Respond with ONLY this JSON, no markdown:
{"is_label": true, "product_name": "name printed on the pack, or null", "basis": "serving" | "per100" | "unknown", "serving_g": number | null, "kcal": number | null, "kj": number | null, "protein": number | null, "carbs": number | null, "fats": number | null, "fibre": number | null}
If the photo does not show a nutrition table, return {"is_label": false}.`;

const n = (v, lo, hi) => {
  if (v === null || v === undefined || v === '') return null;
  const x = Number(v);
  return Number.isFinite(x) && x >= lo && x <= hi ? x : null;
};

/** Validates the model's reading. Anything implausible becomes null, never a guess. */
export function sanitizeLabel(raw) {
  if (!raw || typeof raw !== 'object' || raw.is_label === false) return null;
  let kcal = n(raw.kcal, 0, 1000);
  const kj = n(raw.kj, 0, 4200);
  if (kcal === null && kj !== null) kcal = Math.round(kj / 4.184);
  const out = {
    productName: typeof raw.product_name === 'string' ? raw.product_name.replace(/\s+/g, ' ').trim().slice(0, 80) : '',
    basis: ['serving', 'per100', 'unknown'].includes(raw.basis) ? raw.basis : 'unknown',
    servingG: n(raw.serving_g, 1, 2000),
    kcal,
    protein: n(raw.protein, 0, 100),
    carbs: n(raw.carbs, 0, 100),
    fats: n(raw.fats, 0, 100),
    fibre: n(raw.fibre, 0, 100),
  };
  if (out.basis === 'serving' && !out.servingG) out.basis = 'unknown';
  if (out.basis === 'per100') out.servingG = 100;
  const present = [out.kcal, out.protein, out.carbs, out.fats].filter((v) => v !== null).length;
  return present >= 2 ? out : null;
}
