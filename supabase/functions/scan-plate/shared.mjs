// Pure helpers shared by the edge function, the comparison script and the unit tests.
// No Deno- or Node-specific APIs here.

export const PLATE_PROMPT = `You are an expert nutritionist who knows Indian home cooking, South Indian tiffin, North Indian thalis, street food and restaurant food, as well as international food.

Look at this photo and list every distinct food or drink you can actually SEE. Do not add items that are not visible. If the photo is not food, set "is_food" to false and return an empty "items" list.

For each item give:
- "name": a plain English food name a food database would contain (e.g. "Chapati", "Plain Dosa", "Sambar", "Coconut Chutney", "Dal Tadka", "Jeera Rice", "Paneer Butter Masala", "Boiled Egg").
- "qty": how many units are on the plate, in steps of 0.5 (e.g. 2 chapatis = 2, a half-full katori = 0.5).
- "unit": the unit you counted in, one of: piece, katori, bowl, cup, glass, slice, tbsp, plate, serving.
- "cal", "p", "c", "f": calories (kcal) and protein/carbs/fat in grams for ONE unit of that item, as a cautious estimate.

A katori is a small steel bowl of about 150 ml. Judge portions from the plate and bowl sizes. If you are unsure of a dish, give the closest common name rather than guessing something exotic.

Respond with ONLY a JSON object, no markdown, in this exact shape:
{"is_food": true, "plate_name": "short descriptive name", "confidence": "high" | "medium" | "low", "items": [{"name": "Chapati", "qty": 2, "unit": "piece", "cal": 100, "p": 3, "c": 18, "f": 2}]}`;

const UNITS = new Set(['piece', 'katori', 'bowl', 'cup', 'glass', 'slice', 'tbsp', 'plate', 'serving']);
const num = (v, lo, hi, dflt = 0) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(hi, Math.max(lo, n));
};

/** Pulls the JSON object out of a model reply, tolerating markdown fences. */
export function extractJson(text) {
  if (typeof text !== 'string') return null;
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; }
}

/** Never trust model output: clamp numbers, cap the list, drop junk. */
export function sanitizePlate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const items = (Array.isArray(raw.items) ? raw.items : [])
    .slice(0, 12)
    .map((it, i) => {
      const name = String(it?.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!name) return null;
      const unit = UNITS.has(String(it?.unit || '').toLowerCase()) ? String(it.unit).toLowerCase() : 'serving';
      const qty = Math.round(num(it?.qty, 0.25, 20, 1) * 4) / 4;
      return {
        id: i + 1,
        name,
        qty,
        unit,
        cal: Math.round(num(it?.cal, 0, 1500)),
        p: Math.round(num(it?.p, 0, 150) * 10) / 10,
        c: Math.round(num(it?.c, 0, 300) * 10) / 10,
        f: Math.round(num(it?.f, 0, 150) * 10) / 10,
      };
    })
    .filter(Boolean);
  const conf = String(raw.confidence || '').toLowerCase();
  return {
    isFood: raw.is_food !== false && items.length > 0,
    plateName: String(raw.plate_name || 'Meal').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Meal',
    confidence: ['high', 'medium', 'low'].includes(conf) ? conf : 'medium',
    items,
  };
}

/** Accepts a data URL or bare base64. Returns { mime, data } or null. */
export function parseImagePayload(input, maxBytes = 3_000_000) {
  if (typeof input !== 'string' || !input) return null;
  let mime = 'image/jpeg';
  let data = input.trim();
  const m = data.match(/^data:(image\/(?:jpeg|png|webp));base64,/i);
  if (m) { mime = m[1].toLowerCase(); data = data.slice(m[0].length); }
  data = data.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+=*$/.test(data)) return null;
  if (data.length * 0.75 > maxBytes) return null;
  return { mime, data };
}
