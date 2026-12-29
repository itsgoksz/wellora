/**
 * Drinks made at home: how much powder, how much milk, how much sugar.
 * Two kinds:
 *  - built from parts (hot chocolate, Horlicks, instant coffee): powder + milk + sugar add up to the drink
 *  - listed as made (masala chai, filter coffee): the listed cup, with its sugar taken out and yours put in
 */
import DATA from '../data/drinkMixes.json';

export const MILKS = DATA.milks;
const BRANDS = DATA.brands;
const SUGAR = DATA.sugar;
/** "nandini toned milk", "regular milk": the milk as it reads in the diary. */
const milkName = (key) => { const m = MILKS[key] || MILKS.toned; return m.full ? m.full.replace(/ Milk$/, ' milk') : `${m.label.toLowerCase()} milk`; };
/** The same kind of milk from another brand (toned stays toned), or that brand's usual one. */
function milkFrom(brand, key) {
  const like = MILKS[key]?.brand ? MILKS[key].like : key;
  if (!brand) return MILKS[like] ? like : 'regular';
  const own = Object.keys(MILKS).filter((k) => MILKS[k].brand === brand);
  return own.find((k) => MILKS[k].like === like) || own[0];
}
const KEYS = ['cal', 'p', 'c', 'f', 'fb'];
const BY_NAME = new Map(DATA.drinks.map((d) => [d.n.toLowerCase(), d]));
const half = (n) => Math.round(n * 2) / 2;
const r1 = (n) => Math.round(n * 10) / 10;
const MLS = [100, 150, 200, 250, 300, 400];
const SPLASH = [0, 25, 50, 100, 150];

const DRINK = /\b(?:tea|chai|coffee|latte|cappuccino|mocha|macchiato|espresso|espreso|americano|cold brew|hot chocolate|hot cocoa|milk|doodh|kehwa)\b/i;
const NOT_DRINK = /\b(?:cakes?|biscuits?|cookies?|cand(?:y|ies)|chocolate bar|milk chocolate|bread|drops|barfi|burfi|peda|powder|rusk|toast|ice cream|souffle|pudding|oats|muesli|cornflakes|cereal|porridge|dalia|curry|fish|chicken|kheer|payasam|condensed|evaporated|cookies|walnut|masala powder|mask|bar|roll|rice|halwa|shake|milkshake|pear|jelly|mousse|poached|pancake|dosa|tres leches|with milk\b.*(?:oats|corn))\b/i;
const CUP = /\b(?:cup|glass|mug|ml|tall|kulhad|flask)\b/i;

const num = (food, a, b) => Number(food?.[a] ?? food?.[b]) || 0;

const listedCalories = (d) => (d.per100 ? d.per100.cal * d.spoons * d.tsp / 100 : 0) + MILKS.toned.per100.cal * d.ml / 100 + d.sugar * SUGAR.tsp * SUGAR.cal;

/** What can be changed about this drink, or null when the food is not a drink made with milk, powder or sugar. */
export function drinkSpec(food) {
  const name = String(food?.food_name || food?.n || food?.name || '');
  const unit = String(food?.serving_unit || food?.u || food?.unit || '');
  if (!name || !unit) return null;
  const d = BY_NAME.get(name.toLowerCase());
  if (d) {
    const usual = listedCalories(d);
    // someone corrected this drink's calories: their figure is used as it is
    const cal = num(food, 'calories', 'cal');
    if (cal && Math.abs(cal - usual) > Math.max(6, usual * 0.05)) return null;
    return {
      kind: 'parts', powder: d.per100 ? { name: d.powder, per100: d.per100, tsp: d.tsp, tbsp: d.tbsp } : null, mls: d.mls || MLS,
      start: { spoons: d.spoons || 0, spoonUnit: 'tsp', milk: 'toned', ml: d.ml, sugar: d.sugar, sugarUnit: 'tsp' },
    };
  }
  // chains publish the finished drink and fixed recipes: only the sugar you add yourself is yours to change
  if (food.barcode || !DRINK.test(name) || NOT_DRINK.test(name) || !CUP.test(unit)) return null;
  const chain = Boolean(food.official || food.brand || food.b || food.off);
  const p = num(food, 'protein', 'p');
  const c = num(food, 'carbs', 'c');
  // milk brings about 1.5 g of its own sugar per g of protein; what is left was spooned in
  const added = Math.max(0, c - 1.5 * p) / SUGAR.tsp;
  const said = name.match(/(\d+(?:\.\d+)?)\s*tsp sugar/i);
  const included = said ? Number(said[1]) : /no sugar|unsweetened|sugar.free|black/i.test(name) || /\b(?:soy|oat|almond|rice) milk\b/i.test(name) ? 0 : half(added);
  const black = p < 1.2 && !/\bmilk|doodh|latte|cappuccino|iced|ice tea\b/i.test(name);
  return { kind: 'made', chain, included, mls: black && !chain ? SPLASH : null, start: { spoons: 0, spoonUnit: 'tsp', milk: 'toned', ml: 0, sugar: null, sugarUnit: 'tsp' } };
}

/** The same controls for a scanned tin of powder: the label's own values and its serving, in milk. */
export function powderSpec(name, per100, servingG) {
  const kind = powderKind(name);
  if (!kind || !per100) return null;
  const g = servingG >= 5 && servingG <= 60 ? servingG : 0;
  const spoons = g ? Math.max(1, Math.round(g / kind.tsp)) : kind.spoons;
  const tsp = g ? Math.round((g / spoons) * 10) / 10 : kind.tsp;
  return {
    kind: 'parts', powder: { name: kind.name, per100, tsp, tbsp: Math.max(kind.tbsp, tsp) }, mls: kind.mls || MLS,
    start: { spoons, spoonUnit: 'tsp', milk: 'toned', ml: kind.ml ?? 200, sugar: 0, sugarUnit: 'tsp' },
  };
}

/** The drink without the part of its name that the amounts replace: "Masala Chai (with milk & 1 tsp sugar)" -> "Masala Chai". */
export const drinkName = (name = '') => String(name).replace(/\s*\([^)]*\b(?:with milk|no sugar|unsweetened)\b[^)]*\)$/i, '');

/** The "with milk" drink a tin of powder makes: Horlicks Powder -> Horlicks with Milk. */
export function drinkOfPowder(name = '') {
  const base = String(name).toLowerCase().replace(/\s*powder$/, '');
  return base === String(name).toLowerCase() ? '' : [`${base} (with milk)`, `${base} with milk`].find((n) => BY_NAME.has(n)) || '';
}
/** ...and the other way round. */
export const powderOfDrink = (name = '') => (BY_NAME.get(String(name).toLowerCase())?.per100 ? String(name).toLowerCase().replace(/\s*\(?with milk\)?$/, ' powder') : '');

export function powderKind(name = '') {
  if (/marshmallow|biscuit|cookie|cake|\bbars?\b|ice.?cream|spread|syrup|ready to drink|\bcans?\b|stirrer|milkshake|\(\d+ ?ml\)|\d+ ?ml\b/i.test(name)) return null;
  if (/horlicks|boost|bournvita|complan|pediasure|protinex|malted|ensure/i.test(name)) return { name: 'Powder', tsp: 10, tbsp: 15, spoons: 2 };
  if (/hot choc|drinking choc|hot cocoa|cocoa (?:mix|drink)|chocolate (?:drink )?powder|\bmilo\b|nesquik|ovaltine/i.test(name)) return { name: 'Powder', tsp: 6.5, tbsp: 15, spoons: 3 };
  if (/instant coffee|nescaf|\bbru\b|coffee powder|filter coffee powder/i.test(name)) return { name: 'Coffee', tsp: 1.8, tbsp: 5, spoons: 1, ml: 150 };
  return null;
}

const spoonG = (mix) => (n, tsp, tbsp) => n * (mix === 'tbsp' ? tbsp : tsp);

/** Nutrition of one cup of the added parts. */
export function partsOf(spec, mix) {
  const t = { cal: 0, p: 0, c: 0, f: 0, fb: 0 };
  if (spec.powder && mix.spoons > 0) {
    const g = spoonG(mix.spoonUnit)(mix.spoons, spec.powder.tsp, spec.powder.tbsp);
    KEYS.forEach((k) => { t[k] += (spec.powder.per100[k] || 0) * g / 100; });
  }
  if (mix.ml > 0) KEYS.forEach((k) => { t[k] += (MILKS[mix.milk] || MILKS.toned).per100[k] * mix.ml / 100; });
  if (mix.sugar > 0) {
    const g = spoonG(mix.sugarUnit)(mix.sugar, SUGAR.tsp, SUGAR.tbsp);
    t.cal += g * SUGAR.cal; t.c += g;
  }
  return t;
}

/**
 * Totals for `servings` cups. `listed` is what the cup sizes alone give ({calories, protein, ...}); `ratio` is how big the
 * chosen cup is next to the listed one, so a small cup also carries less of the sugar that was already in it.
 */
export function applyMix(spec, mix, listed, servings = 1, ratio = 1) {
  if (!spec || !mix) return listed;
  const t = partsOf(spec, mix);
  let out;
  if (spec.kind === 'parts') out = { cal: t.cal * servings, p: t.p * servings, c: t.c * servings, f: t.f * servings, fb: t.fb * servings };
  else {
    const gone = mix.sugar === null || mix.sugar === undefined ? 0 : spec.included * ratio * SUGAR.tsp;
    out = {
      cal: listed.calories + (t.cal - gone * SUGAR.cal) * servings, p: listed.protein + t.p * servings,
      c: listed.carbs + (t.c - gone) * servings, f: listed.fats + t.f * servings, fb: listed.fibre + t.fb * servings,
    };
  }
  const pos = (n) => Math.max(0, r1(n));
  return { ...listed, calories: Math.max(0, Math.round(out.cal)), protein: pos(out.p), carbs: pos(out.c), fats: pos(out.f), fibre: pos(out.fb) };
}

const spoonText = (n, u, what) => `${n} ${u} ${what}`;
/** "3 tsp powder, 250 ml toned milk, 1 tsp sugar". For a drink listed as made, only what was changed. */
export function mixText(spec, mix) {
  if (!spec || !mix) return '';
  const out = [];
  if (spec.powder && mix.spoons > 0) out.push(spoonText(mix.spoons, mix.spoonUnit, 'powder'));
  if (mix.ml > 0) out.push(mix.milk === 'water' ? `${mix.ml} ml water` : `${mix.ml} ml ${milkName(mix.milk)}`);
  if (mix.sugar > 0) out.push(spoonText(mix.sugar, mix.sugarUnit, 'sugar'));
  else if (mix.sugar === 0 && spec.kind === 'made' && spec.included > 0) out.push('no sugar');
  return out.join(', ');
}

/** What the sheet draws. The web sheet and the native iPhone sheet use the same rows. */
export function mixRows(spec, mix, ratio = 1) {
  if (!spec || !mix) return [];
  const rows = [];
  const units = [{ key: 'tsp', label: 'tsp' }, { key: 'tbsp', label: 'tbsp' }];
  if (spec.powder) {
    const g = r1(spoonG(mix.spoonUnit)(mix.spoons, spec.powder.tsp, spec.powder.tbsp));
    rows.push({ id: 'spoons', type: 'stepper', title: spec.powder.name, note: `${g} g`, value: String(mix.spoons), units, unit: mix.spoonUnit });
  }
  if (spec.mls) {
    const mls = spec.mls.includes(mix.ml) ? spec.mls : [...spec.mls, mix.ml].sort((a, b) => a - b);
    rows.push({ id: 'ml', type: 'chips', title: mix.milk === 'water' ? 'Water' : 'Milk', note: '', options: mls.map((m) => ({ key: String(m), label: m ? `${m} ml` : 'None' })), active: String(mix.ml) });
    const brand = MILKS[mix.milk]?.brand || '';
    if (mix.ml > 0 && mix.milk !== 'water') rows.push({ id: 'brand', type: 'chips', title: 'Milk brand', note: '', options: [{ key: 'any', label: 'Any' }, ...Object.entries(BRANDS).map(([key, label]) => ({ key, label }))], active: brand || 'any' });
    if (mix.ml > 0) rows.push({ id: 'milk', type: 'chips', title: 'Type of milk', note: '', options: Object.entries(MILKS).filter(([k, m]) => (m.brand || '') === brand && (k !== 'water' || spec.powder)).map(([key, m]) => ({ key, label: m.label })), active: mix.milk });
  }
  const listed = half((spec.included || 0) * ratio);
  const shown = mix.sugar === null || mix.sugar === undefined ? listed : mix.sugar;
  rows.push({
    id: 'sugar', type: 'stepper', title: spec.chain ? 'Sugar in it' : 'Sugar', value: String(shown), units, unit: mix.sugarUnit,
    note: mix.sugar === null && listed > 0 ? 'already counted' : `${Math.round(spoonG(mix.sugarUnit)(shown, SUGAR.tsp, SUGAR.tbsp) * SUGAR.cal)} kcal`,
  });
  return rows;
}

/** One tap on a row: { row, dir } for plus and minus, { row, key } for a chip or a tsp / tbsp switch. */
export function changeMix(spec, mix, { row, dir, key }, ratio = 1) {
  const listed = half((spec.included || 0) * ratio);
  const sugar = mix.sugar === null || mix.sugar === undefined ? listed : mix.sugar;
  const swap = (n, from, to, tsp, tbsp) => (from === to || !n ? n : Math.max(0.5, half(to === 'tbsp' ? (n * tsp) / tbsp : (n * tbsp) / tsp)));
  if (row === 'spoons') {
    if (dir) return { ...mix, spoons: Math.min(20, Math.max(0.5, mix.spoons + dir * 0.5)) };
    return { ...mix, spoonUnit: key, spoons: swap(mix.spoons, mix.spoonUnit, key, spec.powder.tsp, spec.powder.tbsp) };
  }
  if (row === 'sugar') {
    if (dir) return { ...mix, sugar: Math.min(20, Math.max(0, sugar + dir * 0.5)) };
    return { ...mix, sugarUnit: key, sugar: swap(sugar, mix.sugarUnit, key, SUGAR.tsp, SUGAR.tbsp) };
  }
  if (row === 'ml') return { ...mix, ml: Number(key) };
  if (row === 'milk') return { ...mix, milk: key };
  if (row === 'brand') return { ...mix, milk: milkFrom(key === 'any' ? '' : key, mix.milk) };
  return mix;
}

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, half: 0.5, 'half a': 0.5 };
const N = '(\\d+(?:\\.\\d+)?|half a|half|an?|one|two|three|four|five)';
const SPOON = '(tsps?|teaspoons?|tbsps?|tablespoons?|spoons?|spoonfuls?|cubes?)';
const SUGAR_RE = new RegExp(`^(no|zero|without)?\\s*(?:${N}\\s+)?(?:(?:heaped\\s+)?${SPOON}\\s+(?:of\\s+)?)?(?:white\\s+|added\\s+)?sugars?$`);
const MILK_RE = new RegExp('^(?:(\\d+)\\s*ml\\s+(?:of\\s+)?)?(?:(regular|normal|plain|whole|cow|organic|full cream|double toned|toned|skimmed|skim|soya|soy|oat|almond)\\s+)?(milk|water)$');
const BRAND_RE = /^(?:(\d+)\s*ml\s+(?:of\s+)?)?(nandini|aavin|akshaya ?kalpa)(?:\s+([a-z0-9 ]+?))?(?:\s+milk)?$/;
// words on the packets, looked for inside that brand's own milks
const PACKET = { nandini: [[/double/, 'double'], [/shubh?am/, 'shubham'], [/full|samrudhi/, 'full'], [/standard|regular|cow/, 'std']], aavin: [[/double|diet/, 'double'], [/green|standard/, 'green'], [/full|premium|orange/, 'full'], [/cow|delite|regular/, 'cow']], akshayakalpa: [[/a2|amrutha/, 'a2'], [/slim|skim/, 'slim']] };
const PACKET_WORDS = /^(?:double toned|toned|blue|nice|shubh?am|full cream|samrudhi|standard(?:i[sz]ed)?|regular|cow|green(?: magic)?|premium|orange|diet|delite|organic(?: cow| a2| slim)?|a2|amrutha(?: a2)?|slim|skimmed)$/;
const POWDER_RE = new RegExp(`^${N}\\s+(?:heaped\\s+)?${SPOON}(?:\\s+(?:of\\s+)?(?:[a-z ]*?(?:powder|chocolate|cocoa|horlicks|boost|bournvita|complan|milo|coffee)))?$`);
const MILK_KEY = { regular: 'regular', normal: 'regular', plain: 'regular', whole: 'regular', cow: 'regular', organic: 'organic', 'full cream': 'full', 'double toned': 'double', toned: 'toned', skimmed: 'skim', skim: 'skim', soya: 'soy', soy: 'soy', oat: 'oat', almond: 'almond' };
const count = (t) => (t === undefined ? undefined : NUM[t] ?? parseFloat(t));
const unitOf = (t) => (/^(?:tbsp|table)/.test(t || '') ? 'tbsp' : 'tsp');

/** Reads "2 tsp sugar", "no sugar", "250 ml oat milk", "2 tbsp powder" said after a drink. Null when it is something else. */
export function readMixWords(spec, mix, text) {
  const t = String(text || '').toLowerCase().trim();
  if (/^(?:less|half|little|a little|light) sugar$/.test(t)) return { ...mix, sugar: Math.max(0.5, half((mix.sugar ?? spec.included ?? 0) / 2)) };
  let m = t.match(SUGAR_RE);
  if (m) {
    if (m[1]) return { ...mix, sugar: 0 };
    const n = count(m[2]);
    if (n === undefined && !m[3]) return spec.included > 0 || mix.sugar > 0 ? mix : { ...mix, sugar: 1 };
    return { ...mix, sugar: n ?? 1, sugarUnit: unitOf(m[3]) };
  }
  m = t.match(BRAND_RE);
  if (m && (!m[3] || m[3] === 'milk' || PACKET_WORDS.test(m[3]))) {
    const brand = m[2].replace(' ', '');
    const kind = PACKET[brand].find(([re]) => re.test(m[3] || ''))?.[1];
    if (!spec.mls) return m[1] ? null : mix; // the listed cup already has its milk in it
    return { ...mix, milk: kind ? `${brand}_${kind}` : Object.keys(MILKS).find((k) => MILKS[k].brand === brand), ml: m[1] ? Math.min(1000, Number(m[1])) : mix.ml || 50 };
  }
  m = t.match(MILK_RE);
  if (m && !spec.mls && m[2] && !m[1]) return mix; // "coffee with regular milk": the listed cup already has its milk in it
  if (m && spec.mls) {
    if (m[3] === 'water' && !m[1]) return spec.powder ? { ...mix, milk: 'water' } : mix;
    const milk = m[3] === 'water' ? 'water' : MILK_KEY[m[2]] || (mix.milk === 'water' ? 'toned' : mix.milk);
    return { ...mix, milk, ml: m[1] ? Math.min(1000, Number(m[1])) : mix.ml || 50 };
  }
  if (spec.powder && (m = t.match(POWDER_RE))) return { ...mix, spoons: count(m[1]), spoonUnit: unitOf(m[2]) };
  return null;
}
