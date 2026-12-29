// Pure parser for text read off a packaged-food nutrition label (FSSAI / EU / US styles).
// Input is the OCR text, one table row per line. It never guesses: anything it cannot read is null.

const NUM = '(\\d+(?:[.,]\\d+)?)';
const toNum = (s) => parseFloat(String(s).replace(',', '.'));

/** Numbers on a line after the label, ignoring %DV / %RDA values. */
function numbersAfter(line, labelEnd) {
  const rest = line.slice(labelEnd);
  const out = [];
  const re = new RegExp(`${NUM}\\s*(kcal|kj|cal|mg|mcg|µg|g|gm|%)?`, 'gi');
  let m;
  while ((m = re.exec(rest))) {
    const unit = (m[2] || '').toLowerCase();
    if (unit === '%') continue;
    out.push({ v: toNum(m[1]), unit });
  }
  return out;
}

function findRow(lines, labelRe, excludeRe) {
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    const m = l.match(labelRe);
    if (!m || (excludeRe && excludeRe.test(l))) continue;
    let nums = numbersAfter(l, m.index + m[0].length);
    if (!nums.length && lines[i + 1] && !/[a-z]{4,}/i.test(lines[i + 1].replace(/kcal|kj/gi, ''))) {
      nums = numbersAfter(lines[i + 1], 0); // value wrapped onto the next line
    }
    if (nums.length) return nums;
  }
  return null;
}

function energyKcal(lines) {
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    if (!/energy|calori|kcal/i.test(l)) continue;
    const next = lines[i + 1] || '';
    const joined = /\d/.test(l) ? l : `${l} ${next}`;
    const kcal = [];
    const kj = [];
    const re = new RegExp(`${NUM}\\s*(kcal|kj|cal)\\b`, 'gi');
    let m;
    while ((m = re.exec(joined))) (m[2].toLowerCase() === 'kj' ? kj : kcal).push(toNum(m[1]));
    if (kcal.length) return kcal;
    if (kj.length) return kj.map((k) => Math.round(k / 4.184));
    // "Energy (kcal)  345  103" — unit in the label, bare numbers after it
    if (/\(\s*kcal\s*\)|kcal|calori/i.test(l)) {
      const nums = numbersAfter(joined, joined.search(/energy|calori/i) + 6).map((n) => n.v).filter((v) => v > 0);
      if (nums.length) return nums;
    }
  }
  return null;
}

function servingWeight(text) {
  const pats = [
    new RegExp(`(?:serving|serve|portion)\\s*size[^\\d\\n]{0,20}(?:\\d+\\s*[a-z]+\\s*)?\\(?\\s*${NUM}\\s*(?:g|gm|ml)\\b`, 'i'),
    new RegExp(`per\\s*${NUM}\\s*(?:g|gm|ml)\\s*(?:serve|serving|portion|pack)`, 'i'),
    new RegExp(`(?:serve|serving|portion)[^\\n]{0,12}\\(\\s*${NUM}\\s*(?:g|gm|ml)\\s*\\)`, 'i'),
  ];
  for (const p of pats) {
    const m = text.match(p);
    if (m) { const w = toNum(m[1]); if (w > 0 && w <= 2000) return w; }
  }
  return null;
}

/** Net weight of the whole pack, when the photo shows it. Multipacks ("6 x 20 g") are left for the person to type. */
export function netWeight(text) {
  const m = String(text).match(new RegExp(`net\\s*(?:wt|weight|qty|quantity|contents?|vol(?:ume)?)?\\.?[^\\d\\n]{0,14}${NUM}\\s*(kg|gm|g|ml|l|ltr)\\b(?!\\s*[x×*])`, 'i'));
  if (!m) return null;
  const g = toNum(m[1]) * (/^(kg|l|ltr)$/i.test(m[2]) ? 1000 : 1);
  return g >= 1 && g <= 20000 ? g : null;
}

/** Decide which of two numbers is per-100g and which is per-serving. Returns { per100, serve } indexes. */
function columnOrder(text, w, a, b) {
  if (w && a > 0 && b > 0) {
    const asPer100First = Math.abs(b - (a * w) / 100) / Math.max(b, 1) <= 0.15;
    const asServeFirst = Math.abs(a - (b * w) / 100) / Math.max(a, 1) <= 0.15;
    if (asPer100First && !asServeFirst) return { per100: 0, serve: 1 };
    if (asServeFirst && !asPer100First) return { per100: 1, serve: 0 };
  }
  const iHundred = text.search(/per\s*100\s*(?:g|gm|ml)/i);
  const iServe = text.search(/per\s*(?:serve|serving|portion|pack)|per\s*\d+\s*(?:g|gm|ml)\s*(?:serve|serving)/i);
  if (iHundred >= 0 && iServe >= 0) return iHundred < iServe ? { per100: 0, serve: 1 } : { per100: 1, serve: 0 };
  return { per100: 0, serve: 1 };
}

export function parseLabelText(rawText = '') {
  const text = String(rawText).replace(/[ \t]+/g, ' ').replace(/\r/g, '');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const w = servingWeight(text);

  const rows = {
    kcal: energyKcal(lines),
    protein: findRow(lines, /\bprotein[s]?\b/i)?.map((n) => n.v) || null,
    carbs: findRow(lines, /\b(?:total\s+)?carbohydrate[s]?\b|\bcarbs\b/i, /\bsugar|of which/i)?.map((n) => n.v) || null,
    fats: findRow(lines, /\b(?:total\s+)?fat[s]?\b|\blipid/i, /saturat|trans|mono|poly|omega|sat\./i)?.map((n) => n.v) || null,
    fibre: findRow(lines, /\b(?:dietary\s+)?fib(?:re|er)\b/i)?.map((n) => n.v) || null,
  };

  const core = [rows.kcal, rows.protein, rows.carbs, rows.fats].filter(Boolean);
  if (!core.length) return { ok: false };

  const twoCol = core.filter((r) => r.length >= 2).length >= 2;
  let pick = (r) => r[0];
  let basis = 'unknown';
  let basisWeightG = null;
  let per100 = null; // the per 100 g column, when the label prints both: it is rounded less than the serving column

  if (twoCol) {
    const ref = (rows.kcal && rows.kcal.length >= 2 ? rows.kcal : core.find((r) => r.length >= 2));
    const order = columnOrder(text, w, ref[0], ref[1]);
    const full = [rows.kcal, rows.protein, rows.carbs, rows.fats];
    if (full.every((r) => r && r.length >= 2)) {
      const col = (r) => (r && r.length >= 2 ? r[order.per100] : 0);
      per100 = { cal: col(rows.kcal), p: col(rows.protein), c: col(rows.carbs), f: col(rows.fats), fb: col(rows.fibre) };
    }
    if (w) { pick = (r) => r[order.serve]; basis = 'serving'; basisWeightG = w; }
    else { pick = (r) => r[order.per100]; basis = 'per100'; basisWeightG = 100; }
  } else if (/per\s*100\s*(?:g|gm|ml)/i.test(text) && !w) {
    basis = 'per100'; basisWeightG = 100;
  } else if (w) {
    basis = 'serving'; basisWeightG = w;
  }

  const at = (r) => (r && r.length ? pick(r) ?? r[0] : null);
  const protein = at(rows.protein) ?? 0;
  const carbs = at(rows.carbs) ?? 0;
  const fats = at(rows.fats) ?? 0;
  const fibre = at(rows.fibre) ?? 0;
  let calories = at(rows.kcal);
  const atwater = Math.round(protein * 4 + carbs * 4 + fats * 9);
  const derived = calories == null;
  if (derived && atwater > 0) calories = atwater;
  if (calories == null) return { ok: false };

  const deltaPct = calories > 0 && atwater > 0 ? Math.round((Math.abs(calories - atwater) / calories) * 100) : 0;
  return { ok: true, calories: Math.round(calories), protein, carbs, fats, fibre, basis, basisWeightG, derivedCalories: derived, atwaterDeltaPct: deltaPct, per100, servingG: w, packG: netWeight(text), missing: ['protein', 'carbs', 'fats'].filter((k) => !rows[k]) };
}
