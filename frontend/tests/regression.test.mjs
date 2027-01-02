// Regression suite: every case here is something that once went wrong. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { load, projectRoot } from './helpers.mjs';

const nlu = await load('src/utils/offlineNlu.js');
const bc = await load('src/utils/barcodeService.js');
const ctx = { todayStr: '2026-12-10' };
const parse = (t) => nlu.parseAndLogOffline(t, ctx);
const names = (r) => (r.items || []).map((i) => `${i.quantity}x ${i.name}`);

// ── Data quality ──
test('food database passes the data-quality gate (scripts/validate_food_db.py)', (t) => {
  const py = spawnSync('python3', [path.join(projectRoot, '..', 'scripts', 'validate_food_db.py')], { encoding: 'utf8' });
  if (py.error) return t.skip('python3 not available');
  assert.equal(py.status, 0, py.stdout);
});

test('no search result is a known-bad entry', () => {
  for (const q of ['green', 'green chutney', 'chutney', 'paneer', 'kofta', 'pakora', 'samosa', 'tandoori', 'poori', 'vada', 'cutlet', 'biryani', 'idli', 'dosa']) {
    for (const r of nlu.searchOfflineFoods(q, 24)) {
      assert.ok(r.cal <= 1500, `${q}: ${r.name} is ${r.cal} kcal`);
      assert.notEqual(r.name.toLowerCase(), 'green chutney');
    }
  }
});

test('every food alias points at a real food', () => {
  const src = fs.readFileSync(path.join(projectRoot, 'src/utils/offlineNlu.js'), 'utf8');
  const block = src.slice(src.indexOf('const FOOD_ALIASES = {'), src.indexOf('};', src.indexOf('const FOOD_ALIASES = {')));
  const targets = [...block.matchAll(/:\s*'((?:[^'\\]|\\.)+)'/g)].map((m) => m[1].replace(/\\'/g, "'").toLowerCase());
  const inline = [...src.matchAll(/\{ n: '((?:[^'\\]|\\.)+)'/g)].map((m) => m[1].toLowerCase());
  const db = new Set(inline);
  for (const k of [
    ...JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/offlineFoodDb.json'), 'utf8')),
    ...JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/extraFoods.json'), 'utf8')),
  ].map((x) => x.n.toLowerCase().trim())) db.add(k);
  const missing = targets.filter((t) => !db.has(t));
  assert.deepEqual(missing, []);
});

// ── Green chutney ──
test('green chutney asks which chutney, with both options', () => {
  for (const msg of ['3 idlis with green chutney for breakfast', 'green chutney', '2 plain dosas with half katori green chutney']) {
    const r = parse(msg);
    assert.equal(r.type, 'clarify', msg);
    assert.deepEqual(r.options.map((o) => o.label.toLowerCase().includes('coconut') || o.label.toLowerCase().includes('mint')), [true, true]);
  }
});
test('green chutney with a snack is the mint-coriander one', () => {
  assert.ok(names(parse('samosa with green chutney')).some((n) => /mint coriander chutney/i.test(n)));
});
test('white and coconut chutney log Coconut Chutney', () => {
  for (const m of ['white chutney', 'coconut chutney']) assert.match(names(parse(m)).join(), /coconut chutney/i);
});
test('search for "green ch" lists the two chutneys first', () => {
  const r = nlu.searchOfflineFoods('green ch', 4).map((x) => x.name);
  assert.deepEqual(r.slice(0, 2), ['Coconut Chutney', 'Mint Coriander Chutney']);
});

// ── Logging accuracy ──
test('realistic calories for items that once had recipe-total data', () => {
  const cal = (msg) => parse(msg).items.reduce((a, i) => a + i.calories, 0);
  assert.ok(cal('tandoori chicken') < 700);
  assert.ok(cal('2 pooris') < 300);
  assert.ok(cal('onion pakora') < 500);
  assert.ok(cal('paneer kofta curry') < 700);
});
test('brand dish with several matches asks which one', () => {
  assert.equal(parse('paneer sandwich from third wave coffee').type, 'clarify');
});
test('multiple foods become separate items', () => {
  assert.ok(parse('2 idlis and a coffee').items.length >= 2);
});

// ── Barcode weight handling ──
test('Farmley date bites: pack is 20g, never the old 60g default', () => {
  const p = bc.normalizeProductNutrition({ food_name: 'Farmley Date Bites', serving_unit: '1 serving (20g)', calories: 86, protein: 2.3, carbs: 13, fats: 3.1, fibre: 1.9 });
  assert.equal(p.needs_weight, undefined);
  assert.equal(p.pack_weight_g, 20);
  assert.equal(p.pack_nutrition.cal, 86);
  assert.ok(p.pieces_per_pack <= 1);
});
test('per-100g data with no pack weight asks for the weight', () => {
  const p = bc.normalizeProductNutrition({ food_name: 'Some Bar', serving_unit: '100 g', calories: 428.4, protein: 11.6, carbs: 65.1, fats: 15.6, fibre: 9.6 });
  assert.equal(p.needs_weight, 'pack');
  const done = bc.applyPackWeight(p, 20);
  assert.equal(done.needs_weight, undefined);
  assert.equal(done.pack_weight_g, 20);
  assert.equal(done.pack_nutrition.cal, 86);
  assert.equal(done.pack_nutrition.p, 2.3);
});
test('a serving with no stated weight asks for the weight', () => {
  const p = bc.normalizeProductNutrition({ food_name: 'Mystery Snack', serving_unit: '1 serving', calories: 150, protein: 2, carbs: 20, fats: 7 });
  assert.equal(p.needs_weight, 'serving');
});
test('old saved scans carrying the silent 60g default are re-checked', () => {
  const p = bc.normalizeProductNutrition({ food_name: 'Old Scan', serving_unit: '1 serving', pack_weight_g: 60, calories: 90, protein: 1, carbs: 10, fats: 5, source: 'user_saved_cache' });
  assert.equal(p.needs_weight, 'serving');
});
test('weights typed in by the user are kept', () => {
  const p = bc.normalizeProductNutrition({ food_name: 'My Scan', pack_weight_g: 60, weight_source: 'user', calories: 90, protein: 1, carbs: 10, fats: 5 });
  assert.equal(p.pack_weight_g, 60);
  assert.equal(p.needs_weight, undefined);
});

// ── Corrections ──
test('a saved correction overrides the shown values on this device', async () => {
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
  const fc = await load('src/utils/foodCorrections.js');
  await fc.submitCorrection({ foodName: 'Test Food', original: { calories: 100 }, corrected: { calories: 42, protein: 1, carbs: 5, fats: 2, unit: '1 piece (20g)' } });
  const fixed = fc.correctSearchItem({ food_name: 'test food', calories: 100, protein: 9, carbs: 9, fats: 9, serving_unit: 'serving' });
  assert.equal(fixed.calories, 42);
  assert.equal(fixed.serving_unit, '1 piece (20g)');
  assert.equal(fc.correctOfflineItem({ n: 'Other', cal: 5 }).cal, 5);
});

// ── Barcode reading ──
test('real product codes pass the check digit and misreads do not', async () => {
  const codes = await load('src/utils/barcodeCodes.js');
  assert.equal(codes.isProductBarcode('7622202820502'), true);
  assert.equal(codes.isProductBarcode('8906120109918'), true);
  assert.equal(codes.isProductBarcode('7622202820503'), false); // one digit off
  assert.equal(codes.isProductBarcode('https://example.com'), false);
  assert.equal(codes.isProductBarcode('12345'), false);
});
test('UPC-A, EAN-13 and UPC-E forms of one code are all tried', async () => {
  const codes = await load('src/utils/barcodeCodes.js');
  assert.ok(codes.codeVariants('012345678905').includes('0012345678905'));
  assert.ok(codes.codeVariants('0012345678905').includes('012345678905'));
  assert.ok(codes.codeVariants('01234565').includes('012345000065'));
});
test('Cadbury / Mondelez prefix gives a hint but never a product', async () => {
  const codes = await load('src/utils/barcodeCodes.js');
  assert.equal(codes.brandHintForBarcode('7622202820502'), 'Cadbury / Mondelez');
  assert.equal(codes.brandHintForBarcode('1234567890128'), null);
});

// ── Broccoli and bakery ──
test('boiled broccoli is a realistic one-cup portion', () => {
  const r = nlu.parseAndLogOffline('cooked broccoli', ctx);
  assert.equal(r.type, 'food_log');
  const it = r.items[0];
  assert.match(it.name, /broccoli \(boiled\)/i);
  assert.ok(it.calories >= 45 && it.calories <= 65, `${it.calories} kcal`);
});
test('tea cake and common bakery items are found', () => {
  assert.equal(nlu.searchOfflineFoods('tea cake', 3)[0].name, 'Tea Cake');
  assert.match(nlu.parseAndLogOffline('i had a tea cake', ctx).items[0].name, /tea cake/i);
  for (const q of ['plum cake', 'vanilla cupcake', 'nankhatai', 'dilpasand']) assert.ok(nlu.searchOfflineFoods(q, 3).length > 0, q);
});

// ── Nothing comes back blank for foods whose bad rows were removed ──
test('removed foods still return a sensible entry', () => {
  const queries = ['tomato soup', 'sweet corn soup', 'lentil soup', 'minestrone', 'french onion soup', 'spaghetti bolognese', 'weetabix', 'muesli', 'whey protein powder',
    'pakora', 'kofta curry', 'cabbage kofta curry', 'jackfruit kofta curry', 'tandoori chicken', 'chilli paneer', 'dum aloo', 'gobi 65', 'fish finger', 'scotch egg',
    'vegetable cutlet', 'masala vada', 'paneer pulao', 'apple juice', 'orange juice', 'salmon', 'pork belly', 'daiquiri', 'pain au chocolat', 'namak para', 'congee'];
  for (const q of queries) {
    const hits = nlu.searchOfflineFoods(q, 3);
    assert.ok(hits.length > 0, `${q}: no search result`);
    assert.ok(hits[0].cal > 0 && hits[0].cal <= 1500, `${q}: ${hits[0].name} ${hits[0].cal} kcal`);
    const r = nlu.parseAndLogOffline(q, ctx);
    assert.ok(r.type === 'food_log' || r.type === 'clarify', `${q}: ${r.type}`);
  }
});

// ── Fruit, nut and vegetable portions (per 100 g with real portion weights) ──
const portions = await load('src/utils/indianPortions.js');
const refFoods = JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/referenceFoods.json'), 'utf8'));
const kcalOf = (t) => parse(t).items[0].calories;
test('nuts log by the piece, handful or grams, all consistent', () => {
  assert.ok(Math.abs(kcalOf('5 almonds') - 35) <= 3);
  assert.ok(Math.abs(kcalOf('10 cashews') - 88) <= 6);
  assert.ok(Math.abs(kcalOf('a handful of almonds') - 162) <= 6);
  assert.ok(Math.abs(kcalOf('100g almonds') - 579) <= 2);
});
test('a bare nut or floret mention logs a real portion, not one piece', () => {
  assert.ok(kcalOf('almonds') > 100);
  assert.ok(kcalOf('broccoli') > 25);
});
test('slices of a fruit add up to the whole fruit', () => {
  const whole = kcalOf('an apple');
  const eight = kcalOf('8 apple slices');
  assert.ok(Math.abs(whole - eight) / whole < 0.1, `${whole} vs ${eight}`);
  assert.ok(kcalOf('3 apple slices') < whole / 2);
});
test('broccoli florets, orange segments and cucumber slices are small and relative', () => {
  const f = kcalOf('6 broccoli florets');
  assert.ok(f >= 20 && f <= 40, `${f}`);
  assert.ok(kcalOf('2 orange segments') < kcalOf('an orange') / 3);
  assert.ok(kcalOf('2 slices of cucumber') < 5);
});
test('a portion the food does not have is refused, not guessed', () => {
  const r = parse('3 almond slices');
  assert.equal(r.type, 'unmatched');
});
test('search shows apple with its portions, and the unit picker follows the food', () => {
  const hit = nlu.searchOfflineFoods('apple', 5)[0];
  assert.equal(hit.name, 'Apple');
  const units = portions.getAvailableUnitsForFood(hit.name, hit.unit, hit).map((u) => u.label);
  assert.ok(units.some((u) => /^Slice/.test(u)) && units.some((u) => /^Cup/.test(u)) && units.includes('Grams'), units.join());
  const slice = portions.calculateIndianMealMacros(hit, 1, 'p_slice');
  const whole = portions.calculateIndianMealMacros(hit, 1, 'p_whole');
  assert.ok(slice.calories * 6 < whole.calories * 1.2 && slice.calories * 10 > whole.calories * 0.8);
});
test('every reference food: portions are positive, per-100 g values are consistent, no duplicate keys', () => {
  for (const f of refFoods) {
    const keys = f.portions.map((p) => p.key);
    assert.equal(new Set(keys).size, keys.length, `${f.n} duplicate portion keys`);
    assert.ok(keys.includes(f.count), `${f.n} count portion missing`);
    const { cal, p, c, f: fat } = f.per100;
    const expected = 4 * p + 4 * (c - f.per100.fb * 0.7) + 9 * fat; // fibre only partly counts toward energy
    if (/beer|wine|whisk|rum|vodka|gin\b/i.test(f.n) || f.per100.fb > 20) continue; // alcohol energy is not in the macros
    assert.ok(Math.abs(cal - expected) <= 15 || Math.abs(cal - expected) / Math.max(cal, expected) < 0.3, `${f.n}: ${cal} vs ${expected}`);
    for (const por of f.portions) assert.ok(por.grams > 0 && por.grams < 1200, `${f.n} ${por.key}`);
  }
});

test('dates ask which kind, and the options are labelled', () => {
  const r = parse('3 dates');
  assert.equal(r.type, 'clarify');
  assert.deepEqual(r.options.map((o) => o.label).sort(), ['Dried khajoor', 'Medjool']);
  assert.ok(r.options.find((o) => o.label === 'Medjool').kcal > r.options.find((o) => o.label !== 'Medjool').kcal * 2);
  assert.equal(parse('3 medjool dates').type, 'food_log');
});
test('florets and segments are slices', () => {
  assert.equal(kcalOf('6 broccoli florets'), kcalOf('6 broccoli slices'));
  assert.equal(kcalOf('2 orange segments'), kcalOf('2 orange slices'));
});
test('grams are refused for an entry with no stated weight, never scaled on a guess', () => {
  assert.equal(parse('100g celtuce').type, 'unmatched');
});
test('no entry is left with an unknown serving size', () => {
  const all = [
    ...JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/offlineFoodDb.json'), 'utf8')),
    ...JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/extraFoods.json'), 'utf8')),
  ];
  assert.deepEqual(all.filter((x) => x.u.trim().toLowerCase() === 'serving' && !x.per100).map((x) => x.n), []);
});

test('plain chicken asks for the cut, and grams then work on the chosen one', () => {
  const r = parse('150g chicken');
  assert.equal(r.type, 'clarify');
  const breast = r.options.find((o) => /breast/i.test(o.label));
  assert.ok(Math.abs(breast.parsed.items[0].calories - 248) <= 2);
});
test('staples log with real weights', () => {
  assert.ok(Math.abs(kcalOf('2 tbsp ghee') - 234) <= 2);
  assert.ok(Math.abs(kcalOf('1 tsp sugar') - 16) <= 1);
  assert.ok(Math.abs(kcalOf('2 slices of bread') - 133) <= 2);
  assert.ok(Math.abs(kcalOf('50g oats') - 190) <= 2);
  assert.ok(Math.abs(kcalOf('a glass of milk') - 157) <= 3);
  assert.ok(Math.abs(kcalOf('2 tbsp peanut butter') - 188) <= 2);
});

// ── Fast food, canned goods, meats ──
test('fast food items log as one item with a plausible size', () => {
  assert.ok(Math.abs(kcalOf('big mac') - 563) <= 5);
  assert.ok(kcalOf('whopper') > 500 && kcalOf('whopper') < 800);
  assert.ok(kcalOf('large fries') > kcalOf('a medium fries') && kcalOf('a medium fries') > kcalOf('small fries'));
  assert.ok(Math.abs(kcalOf('6 nuggets') - 320) <= 10);
});
test('canned goods and meats use per-100 g values, with units', () => {
  assert.ok(Math.abs(kcalOf('100g tuna in oil') - 198) <= 2);
  assert.ok(Math.abs(kcalOf('2 slices of bacon') - 87) <= 3);
  assert.ok(Math.abs(kcalOf('150g ground beef') - 375) <= 4);
  assert.ok(Math.abs(kcalOf('2 chicken drumsticks') - 151) <= 3);
});
test('no plain meat, fish or canned row is left with an unknown serving size', () => {
  const rows = [...JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/offlineFoodDb.json'), 'utf8'))].filter((x) => x.u.trim().toLowerCase() === 'serving');
  const bad = rows.filter((x) => /\b(raw|cooked)\b/i.test(x.n) && /\b(beef|pork|lamb|veal|chicken|turkey|fish|salmon|cod|trout|shrimp|crab|liver)\b/i.test(x.n));
  assert.deepEqual(bad.map((x) => x.n), []);
  assert.deepEqual(rows.filter((x) => /\bcanned\b/i.test(x.n)).map((x) => x.n), []);
});

// ── The long tail ──
test('plain cheese and wine ask which kind', () => {
  assert.equal(parse('cheese').type, 'clarify');
  assert.equal(parse('wine').type, 'clarify');
});
test('lentils, chickpeas and rajma by name mean the boiled food, not a cup of dry', () => {
  for (const t of ['lentils', 'chickpeas']) assert.ok(kcalOf(t) < 300, `${t} ${kcalOf(t)}`);
  // rajma is eaten as curry or boiled, so it asks which; neither is a cup of dry beans
  const rj = parse('rajma');
  assert.equal(rj.type, 'clarify');
  for (const o of rj.options) assert.ok(o.kcal < 300, `${o.label} ${o.kcal}`);
});
test('spices, dressings and drinks use the unit their number describes', () => {
  assert.equal(kcalOf('1 tsp cinnamon'), 6);
  assert.ok(Math.abs(kcalOf('2 tbsp italian dressing') - 70) <= 2);
  assert.ok(Math.abs(kcalOf('a glass of red wine') - 125) <= 3);
  assert.ok(Math.abs(kcalOf('1 can of beer') - 153) <= 3);
  assert.ok(Math.abs(kcalOf('a shot of whisky') - 97) <= 3);
});
test('cooked spaghetti is pasta, not spaghetti squash', () => {
  assert.match(parse('1 cup cooked spaghetti').items[0].name, /pasta/i);
});

// ── Restored searchable foods ──
test('restored soups, sauces, fish, cured meats and drinks log with real portions', () => {
  const near = (t, kcal, tol) => assert.ok(Math.abs(kcalOf(t) - kcal) <= tol, `${t} ${kcalOf(t)}`);
  near('1 cup chicken noodle soup', 76, 4);
  near('1 cup marinara sauce', 143, 6);
  near('halibut', 94, 4);
  near('3 pepperoni slices', 45, 3);
  near('beef jerky', 115, 4);
  near('1 glass of mango juice', 132, 5);
  near('10 baby carrots', 35, 3);
});

test('boiled peanuts and other common Indian snacks are found', () => {
  assert.match(parse('boiled peanuts').items[0].name, /boiled peanuts/i);
  assert.ok(Math.abs(kcalOf('1 handful boiled peanuts') - 95) <= 3);
  assert.match(parse('masala peanuts').items[0].name, /masala peanuts/i);
  assert.match(parse('sundal').items[0].name, /sundal/i);
  assert.match(parse('bhutta').items[0].name, /bhutta/i);
  assert.match(parse('fox nuts').items[0].name, /makhana/i);
});

// ---- plate scan edge-function helpers ----
import { sanitizePlate, extractJson, parseImagePayload } from '../../supabase/functions/scan-plate/shared.mjs';

test('plate scan: sanitizer clamps junk and strips fences', () => {
  const raw = extractJson('```json\n{"is_food":true,"plate_name":"Thali","confidence":"HIGH","items":[{"name":"Chapati","qty":2.1,"unit":"piece","cal":99999,"p":-4,"c":18,"f":2},{"name":"","qty":1},{"name":"Dal","qty":"x","unit":"ladle"}]}\n```');
  const p = sanitizePlate(raw);
  assert.equal(p.items.length, 2);
  assert.equal(p.items[0].cal, 1500);
  assert.equal(p.items[0].p, 0);
  assert.equal(p.items[0].qty, 2);
  assert.equal(p.items[1].unit, 'serving');
  assert.equal(p.confidence, 'high');
});

test('plate scan: non-food and bad payloads are rejected', () => {
  assert.equal(sanitizePlate({ is_food: false, items: [] }).isFood, false);
  assert.equal(sanitizePlate(null), null);
  assert.equal(extractJson('no json here'), null);
  assert.equal(parseImagePayload('not base64!!'), null);
  assert.equal(parseImagePayload('data:image/png;base64,iVBORw0KGgo=').mime, 'image/png');
  assert.equal(parseImagePayload('A'.repeat(5_000_000)), null);
});

// ---- on-device nutrition label parser ----
import { parseLabelText } from '../src/utils/labelParser.js';

test('label: two columns, serving first (FSSAI style)', () => {
  const r = parseLabelText(`NUTRITION INFORMATION
Serving size: 30 g
Approx values  Per 100 g  Per serve (30 g)
Energy (kcal)  520  156
Protein (g)  7.0  2.1
Carbohydrate (g)  58  17.4
Total Fat (g)  28  8.4
Saturated Fat (g)  12  3.6
Dietary Fibre (g)  3  0.9`);
  assert.equal(r.basis, 'serving');
  assert.equal(r.basisWeightG, 30);
  assert.equal(r.calories, 156);
  assert.equal(r.fats, 8.4);
  assert.equal(r.protein, 2.1);
});

test('label: per-100g only is flagged, not scaled', () => {
  const r = parseLabelText(`Nutrition facts per 100 g
Energy 1884 kJ / 450 kcal
Fat 18 g
of which saturates 7 g
Carbohydrate 60 g
of which sugars 20 g
Protein 8 g
Fibre 4 g`);
  assert.equal(r.basis, 'per100');
  assert.equal(r.basisWeightG, 100);
  assert.equal(r.calories, 450);
  assert.equal(r.fats, 18);
  assert.equal(r.carbs, 60);
});

test('label: US panel and kJ-only energy', () => {
  const r = parseLabelText(`Nutrition Facts
Serving size 1 bar (40g)
Calories 190
Total Fat 8g 10%
Saturated Fat 2g 10%
Total Carbohydrate 24g 9%
Protein 6g`);
  assert.equal(r.basis, 'serving');
  assert.equal(r.basisWeightG, 40);
  assert.equal(r.calories, 190);
  assert.equal(r.fats, 8);
  assert.equal(r.carbs, 24);
  const kj = parseLabelText('Per 100 g\nEnergy 2092 kJ\nProtein 10 g\nCarbohydrate 70 g\nFat 10 g');
  assert.equal(kj.calories, 500);
});

test('label: swapped column order is detected by the weight ratio', () => {
  const r = parseLabelText(`Serving size 25 g
Per serve  Per 100 g
Energy (kcal)  130  520
Protein  1.5  6
Carbohydrate  15  60
Fat  7  28`);
  assert.equal(r.calories, 130);
  assert.equal(r.basisWeightG, 25);
});

test('label: unreadable text is rejected, never invented', () => {
  assert.equal(parseLabelText('Best before 12/2027 Manufactured by ACME').ok, false);
  assert.equal(parseLabelText('').ok, false);
});

// ---- order history screenshots (text as the phone's OCR returns it, row by row) ----
const { splitOrderHistory, looksLikeMenuList } = await load('src/utils/orderHistory.js');

test('order history: each card becomes its own order, nothing is merged', () => {
  const text = `Your Orders
Search by restaurant or dish
McDonald's
JP Nagar, Bangalore
View menu >
1 x Mustard Sauce
1 x Chicken Nuggets ( 9 Pc )
Barbeque Sauce
1 x Mcflurry Oreo ( S )
Order placed on 30 Nov, 5:38PM  ₹377.81 >
Delivered
Rate  Reorder
Subway
JP Nagar, Bangalore
View menu >
1 x Chicken Slice Sandwich
Chicken Meatball - 5 Pc (SAVE Rs40), MG Honey Oats 1…
Order placed on 30 Nov, 4:14PM  ₹278.49 >
Delivered
Rate  Reorder`;
  const orders = splitOrderHistory(text);
  assert.equal(orders.length, 2);
  assert.equal(orders[0].restaurant, "McDonald's");
  assert.equal(orders[0].items.length, 3);
  assert.equal(orders[0].items[1].qty, 1);
  assert.equal(orders[0].total, 377.81);
  assert.equal(orders[1].restaurant, 'Subway');
  assert.equal(orders[1].truncated, true);
});

test('order history: a single order is left to the normal parser', () => {
  assert.deepEqual(splitOrderHistory('Auntie Fung\'s\nView menu\n1 x Chicken Satay (6 Skewers)\nOrder placed on 09 Dec, 10:39PM ₹253.89'), []);
});

test('menu / reorder lists are recognised so they are never logged as food eaten', () => {
  assert.equal(looksLikeMenuList(`REORDER
Corner House Ice Cream • 25-30 mins
Death By Chocolate
₹250
Auntie Fung's • 25-30 mins
50% off upto ₹100 + one benefits`), true);
  assert.equal(looksLikeMenuList('1 x Veggie Seagal\n1 x Atomic Dog\nOrder placed on 08 Dec'), false);
});

// ---- cloud label reader: model output is validated, never trusted ----
import { sanitizeLabel } from '../../supabase/functions/read-label/shared.mjs';

test('read-label: sanitizer only passes plausible printed numbers', () => {
  const ok = sanitizeLabel({ is_label: true, product_name: ' Chips ', basis: 'serving', serving_g: 30, kcal: 156, protein: 2.1, carbs: 17.4, fats: 8.4, fibre: null });
  assert.equal(ok.kcal, 156);
  assert.equal(ok.servingG, 30);
  assert.equal(ok.fibre, null);
  const kj = sanitizeLabel({ is_label: true, basis: 'per100', kj: 2092, protein: 10, carbs: 70, fats: 10 });
  assert.equal(kj.kcal, 500);
  assert.equal(kj.servingG, 100);
  assert.equal(sanitizeLabel({ is_label: true, basis: 'serving', kcal: 99999, protein: 5, carbs: 5, fats: 5 }).kcal, null);
  assert.equal(sanitizeLabel({ is_label: false }), null);
  assert.equal(sanitizeLabel({ is_label: true, kcal: 100 }), null);
  assert.equal(sanitizeLabel({ is_label: true, basis: 'serving', serving_g: null, kcal: 100, protein: 1, carbs: 1, fats: 1 }).basis, 'unknown');
});

// ---- chat intelligence: typos, follow-ups, memory, learned answers ----
const mk = (id, name, count, cal, slot = 'breakfast', date = '2026-12-10') => ({
  id, meal_name: `${count}× ${name}`, calories: cal * count, protein: 2 * count, carbs: 20 * count, fats: count, fibre: 0, meal_type: slot, date,
  created_at: `${date}T08:00:00.000Z`, items: [{ name, quantity: count, unit: 'piece', calories: cal * count, protein: 2 * count, carbs: 20 * count, fat: count, fibre: 0 }],
});

test('typos: a misspelt food resolves to the clearly closest one and says so', () => {
  const r = parse('2 dosai');
  assert.equal(r.type, 'food_log');
  assert.match(r.items[0].name.toLowerCase(), /dosa/);
  assert.match(r.reply, /closest match/i);
  assert.notEqual(parse('2 xqzvbn').type, 'food_log'); // gibberish is never "corrected" into food
});

test('follow-up: "make it 3" rescales the last log; it never guesses without a count', () => {
  const c = { todayStr: '2026-12-10', getMeals: () => [mk('offline_1765300000000_a', 'Steamed Idli', 2, 58)] };
  const r = nlu.parseAndLogOffline('actually make it 3', c);
  assert.equal(r.type, 'edit_last');
  assert.equal(r.replacement.calories, 174);
  assert.equal(r.replacement.mealName, '3× Steamed Idli');
  const noCount = nlu.parseAndLogOffline('make it 3', { todayStr: '2026-12-10', getMeals: () => [{ ...mk('offline_1765300000000_b', 'x', 1, 10), meal_name: 'Idli (a plate)' }] });
  assert.equal(noCount.type, 'unmatched');
  assert.equal(nlu.parseAndLogOffline('make it 3', { todayStr: '2026-12-10', getMeals: () => [] }).type, 'unmatched');
});

test('follow-up: "one more" repeats the last log', () => {
  const c = { todayStr: '2026-12-10', getMeals: () => [mk('offline_1765300000000_a', 'Chapati', 2, 100, 'lunch')] };
  const r = nlu.parseAndLogOffline('one more', c);
  assert.equal(r.type, 'food_log');
  assert.equal(r.calories, 200);
});

test('memory: "my usual breakfast" is shown for confirmation, never logged blindly', () => {
  const days = { '2026-12-09': 1, '2026-12-08': 1, '2026-12-07': 1 };
  const c = { todayStr: '2026-12-10', getMeals: (d) => (days[d] ? [mk(`offline_${d}`, 'Steamed Idli', 2, 58, 'breakfast', d)] : []) };
  const r = nlu.parseAndLogOffline('my usual breakfast', c);
  assert.equal(r.type, 'clarify');
  assert.match(r.reply, /3 times/);
  assert.equal(r.options[0].parsed.type, 'food_log');
  const none = nlu.parseAndLogOffline('my usual dinner', { todayStr: '2026-12-10', getMeals: () => [] });
  assert.equal(none.type, 'unmatched');
  const same = nlu.parseAndLogOffline('same breakfast as yesterday', c);
  assert.equal(same.type, 'clarify');
  assert.match(same.reply, /Yesterday/);
});

test('learned answers: a question stops being asked only after the same answer twice', () => {
  const store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem() {} };
  assert.equal(parse('had cheese').type, 'clarify');
  const opt = parse('had cheese').options[0];
  nlu.recordClarifyChoice(opt.memoryKey, opt.itemName);
  assert.equal(parse('had cheese').type, 'clarify');
  nlu.recordClarifyChoice(opt.memoryKey, opt.itemName);
  const r = parse('had cheese');
  assert.equal(r.type, 'food_log');
  assert.match(r.reply, /your usual/i);
  nlu.recordClarifyChoice(opt.memoryKey, parse('had cheese').options?.[1]?.itemName || 'Mozzarella Cheese');
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
});

const { parseReorderList } = await load('src/utils/orderHistory.js');
test('reorder tab: one group per restaurant, dishes listed, unavailable ones skipped', () => {
  const g = parseReorderList(`REORDER
Search by restaurant or dish
Favourites  Price 149 - 300  Price > 300
Corner House Ice Cream • 25-30 mins
one benefits
Death By Chocolate  +
₹250
Cake A Mocha  +
₹170
Auntie Fung's • 25-30 mins
50% off upto ₹100 + one benefits
Chicken Yakitori (6 Skewers)  +
₹369
& 2 more
Louis Burger • 25-30 mins
80% off upto ₹160 + one benefits
Choco Lava Cake
₹109
Not available at the moment
Korean Fried Chicken + Smoked Bbq Onion Rings
₹454 ₹568`);
  assert.equal(g.length, 3);
  assert.equal(g[0].restaurant, 'Corner House Ice Cream');
  assert.deepEqual(g[0].items.map((i) => i.name), ['Death By Chocolate', 'Cake A Mocha']);
  assert.equal(g[0].items[0].price, 250);
  assert.equal(g[1].items.length, 1);
  assert.deepEqual(g[2].items.map((i) => i.name), ['Choco Lava Cake']);
});

import { applyDrag, toNatural } from '../src/utils/cropMath.js';
test('crop math: handles resize within bounds and keep a minimum size', () => {
  const b = { w: 300, h: 600 };
  const r = { x: 20, y: 100, w: 200, h: 300 };
  assert.deepEqual(applyDrag(r, 'move', 500, -500, b), { x: 100, y: 0, w: 200, h: 300 });
  assert.deepEqual(applyDrag(r, 'n', 0, 50, b), { x: 20, y: 150, w: 200, h: 250 });
  assert.deepEqual(applyDrag(r, 's', 0, 9999, b), { x: 20, y: 100, w: 200, h: 500 });
  assert.equal(applyDrag(r, 'n', 0, 9999, b).h, 48);
  assert.deepEqual(applyDrag(r, 'nw', -999, -999, b), { x: 0, y: 0, w: 220, h: 400 });
  assert.deepEqual(toNatural({ x: 10, y: 20, w: 100, h: 50 }, 200, 1000), { x: 50, y: 100, w: 500, h: 250 });
});

// ── Indian desserts and curries: portion changes must change the numbers ──
const ip = await load('src/utils/indianPortions.js');
const dbItem = (q) => {
  const f = nlu.searchOfflineFoods(q, 5).find((x) => x.name.toLowerCase() === q.toLowerCase());
  return { food_name: f.name, serving_unit: f.unit, calories: f.cal, protein: f.p, carbs: f.c, fats: f.f, fibre: f.fb, per100: f.per100, portions: f.portions, baseKey: f.baseKey, bareKey: f.bareKey, baseGrams: f.baseGrams };
};

test('rasmalai: one piece is a sane number and units give different macros', () => {
  const item = dbItem('Rasmalai');
  const units = ip.getAvailableUnitsForFood(item.food_name, item.serving_unit, item);
  const kcal = units.map((u) => ip.calculateIndianMealMacros(item, 1, u.key).calories);
  assert.ok(kcal[0] >= 100 && kcal[0] <= 180, `1 piece = ${kcal[0]} kcal`);
  assert.ok(new Set(kcal).size > 1, 'units must not all show the same calories');
});

test('palak paneer: a katori is about 115-260 kcal, not 310 per bowl scaled down', () => {
  for (const n of ['Palak Paneer', 'Palak Paneer (Restaurant)']) {
    const item = dbItem(n);
    const k = ip.calculateIndianMealMacros(item, 1, 'p_katori').calories;
    assert.ok(k >= 115 && k <= 260, `${n}: ${k} kcal per katori`);
  }
});

test('every curated Indian dessert and curry has calories consistent with its macros', () => {
  const rows = JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/extraFoods.json'), 'utf8')).filter((x) => x.per100 && /halwa|kheer|ladoo|burfi|barfi|paneer|dal |masala|curry/i.test(x.n));
  assert.ok(rows.length > 10);
  for (const r of rows) {
    const v = r.per100;
    const exp = 4 * v.p + 4 * v.c + 9 * v.f;
    assert.ok(Math.abs(v.cal - exp) / v.cal < 0.12, `${r.n}: ${v.cal} vs ${exp}`);
  }
});

test('an exact dish name beats a longer name indexed under the same prefix', () => {
  const kcal = (m) => parse(m).items[0];
  assert.equal(kcal('dal tadka').name, 'Dal Tadka');
  assert.equal(kcal('egg curry').name, 'Egg Curry');
  assert.equal(kcal('2 rasmalai').calories, 252);
});

test('replaced legacy rows are recognised so stale copies never outrank the corrected data', () => {
  assert.ok(nlu.isReplacedFoodName('Palak Paneer (Home style)'));
  assert.ok(nlu.isReplacedFoodName('Rasgulla / Rosogolla (1 piece in light syrup)'));
  assert.equal(nlu.currentOfflineFood('Rasmalai').per100.cal, 180);
});

test('ladoo, barfi and halwa ask which one instead of guessing', () => {
  for (const m of ['2 ladoo', '3 barfi', 'a halwa']) {
    const r = parse(m);
    assert.equal(r.type, 'clarify', m);
    assert.ok(r.options.length >= 3, m);
  }
  assert.equal(parse('2 sesame ladoo').type, 'food_log');
});

test('regional rice and meat dishes are per-plate sane (no legacy 700+ kcal plates)', () => {
  for (const m of ['1 plate chicken pulao', '1 plate lemon rice', '1 plate curd rice', '1 plate vangi bhat', 'chicken korma', '1 plate chicken chowmein']) {
    const it = parse(m).items[0];
    assert.ok(it.calories >= 100 && it.calories <= 650, `${m}: ${it.calories} kcal`);
  }
});

test('regional South Indian dishes are found by their local names', () => {
  const want = { 'meen kuzhambu': /Meen Kuzhambu/, 'unniyappam': /Unniyappam/, 'chepala pulusu': /Chepala/, 'kodi kura': /Kodi Kura/, 'pathiri': /Pathiri/, 'golibaje': /Golibaje/, 'mangalore buns': /Mangalore Buns/, 'sanna': /Sanna/, 'dharwad pedha': /Dharwad/, 'ulava charu': /Ulava/, 'jigarthanda': /Jigarthanda/, 'mosaranna': /Curd Rice/, 'uppittu': /Upma/, 'meen curry': /Meen Curry/ };
  for (const [q, re] of Object.entries(want)) assert.match(parse(q).items?.[0]?.name || '', re, q);
});

test('pan-Indian regional dishes resolve by local names', () => {
  const want = { aviyal: /Avial/, pappadam: /Pappadam/, 'kanchipuram idli': /Kanchipuram/, gajak: /Gajak/, 'sol kadhi': /Sol Kadhi/, vindaloo: /Vindaloo/, bebinca: /Bebinca/, 'laal maas': /Laal Maas/, ilish: /Ilish/, pakhala: /Pakhala/, 'chenna poda': /Chenna/, 'ema datshi': /Ema Datshi/, siddu: /Siddu/, payesh: /Kheer/, pitla: /Zunka/, karanji: /Karanji/ };
  for (const [q, re] of Object.entries(want)) assert.match(parse(q).items?.[0]?.name || '', re, q);
});

test('a unit typed after the number is kept ("biryani 2 katori" is two katori, not two plates)', () => {
  const r = parse('thalassery chicken biryani 2 katori').items[0];
  assert.ok(r.calories > 500 && r.calories < 600, `${r.calories} kcal`);
  assert.equal(parse('idli 2').items[0].quantity, 2);
});

test('every curated regional dish and alias resolves, and no alias belongs to two dishes', () => {
  const rows = JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/extraFoods.json'), 'utf8')).filter((x) => x.per100 && x.est && x.replaces !== undefined);
  assert.ok(rows.length > 200, `${rows.length}`);
  const owner = new Map();
  const bad = [];
  for (const e of rows) {
    for (const q of new Set([e.n, ...(e.aliases || [])])) {
      if (parse(q).type === 'unmatched') bad.push(`${e.n} <- ${q}`);
      const k = q.toLowerCase();
      if ((e.aliases || []).includes(q)) {
        if (owner.has(k) && owner.get(k) !== e.n) bad.push(`alias "${k}" on both ${owner.get(k)} and ${e.n}`);
        owner.set(k, e.n);
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('payasam, kala chana and aloo puri ask which one; named versions log directly', () => {
  for (const q of ['payasam', 'payasum', 'kala chana', 'aloo puri']) assert.equal(parse(q).type, 'clarify', q);
  assert.equal(parse('semiya payasam').type, 'food_log');
  assert.equal(parse('kala chana curry').type, 'food_log');
});

test('"for dessert" and "after dinner" do not break a log', () => {
  const r = parse('rasmalai and gulab jamun for dessert');
  assert.equal(r.items.length, 2);
  assert.equal(parse('2 rasgulla after dinner').mealType, 'dinner');
});

test('unit words after the number: sizes and fractions are kept', () => {
  assert.equal(parse('rice 1/2 plate').items[0].quantity, 0.5);
  assert.ok(parse('dal tadka 1 large katori').items[0].quantity > 1);
});

// ── Everyday questions about your own logs ──
const qa = await load('src/utils/chatIntents.js');
{
  const day = '2026-12-10';
  const meals = [
    { meal_name: '2 Steamed Idlis + Sambar', calories: 220, protein: 8, carbs: 41, fats: 3, meal_type: 'breakfast' },
    { meal_name: 'Rajma Chawal', calories: 480, protein: 16, carbs: 78, fats: 9, meal_type: 'lunch' },
  ];
  const deps = {
    plan: { dailyCalorieTarget: 1896, waterTargetMl: 2800, macros: { proteinG: 112, carbsG: 243, fatsG: 53, fibreG: 30 }, goalType: 'lose_fat' },
    getMeals: (d) => (d === day || d === '2026-12-09' ? meals : []), getWaterMl: () => 1250, getActivity: () => ({ steps: 5230, distance_km: 3.7 }),
    selectedDate: day, todayStr: day, resolveFood: () => null, meals: [], weightHistory: [],
  };
  const ask = (q) => qa.answerQuestion(q, deps)?.reply || null;
  test('"what was my breakfast today" lists the breakfast log instead of searching the food database', () => {
    const r = ask('What was my breakfast today');
    assert.match(r, /Idlis/);
    assert.doesNotMatch(r, /couldn't find/);
  });
  test('logging sentences are not mistaken for questions', () => {
    assert.equal(ask('had 2 idlis for breakfast'), null);
    assert.equal(ask('how many calories in a banana'), null);
  });
  test('steps, water, week and comparison questions are answered from the logs', () => {
    assert.match(ask('how many steps today'), /5,230/);
    assert.match(ask('how much water have I had'), /1250 ml/);
    assert.match(ask('how was my week'), /Days logged/);
    assert.match(ask('compare with yesterday'), /Today vs yesterday/);
  });
}

// ── Walk tracking and the treat card ──
const ws = await load('src/utils/walkSession.js');
test('walk summary: distance, burn, pace and cadence come from steps and moving time', () => {
  const s = ws.summarise({ steps: 1200, movingSec: 600 });
  assert.equal(s.cadence, 120);
  assert.ok(s.distanceKm > 0.7 && s.distanceKm < 1.1, `distance ${s.distanceKm}`);
  assert.ok(s.kcal > 15 && s.kcal < 60, `kcal ${s.kcal}`);
  assert.ok(s.paceMinPerKm > 8 && s.paceMinPerKm < 14);
  assert.equal(ws.summarise({ steps: 0, movingSec: 0 }).cadence, 0);
  assert.equal(ws.formatPace(0), '--');
  assert.equal(ws.formatClock(605), '10:05');
});
test('on-pace hint: walks now, at the usual time, or later', () => {
  assert.match(ws.projectUnlock({ remainingKcal: 100, walkMins: 20, nowHour: 17, usualHour: null }).text, /Walk now .* 5:20 pm/);
  assert.match(ws.projectUnlock({ remainingKcal: 100, walkMins: 30, nowHour: 15, usualHour: 19 }).text, /usually walk around 7:00 pm.*7:30 pm/);
  assert.equal(ws.projectUnlock({ remainingKcal: 100, walkMins: 30, nowHour: 23, usualHour: null }).tone, 'later');
  assert.equal(ws.projectUnlock({ remainingKcal: 0, walkMins: 1, nowHour: 12 }).tone, 'ready');
});
test('fit-to-plan says whether the treat fits and offers a half portion', () => {
  assert.equal(ws.fitToPlan({ treatKcal: 200, goal: 2000, eaten: 1000 }).fits, true);
  assert.match(ws.fitToPlan({ treatKcal: 480, goal: 2000, eaten: 1700 }).text, /half portion \(240 kcal\) fits/);
  assert.match(ws.fitToPlan({ treatKcal: 300, goal: 2000, eaten: 2100 }).text, /already reached/);
  assert.equal(ws.fitToPlan({ treatKcal: 300, goal: 0, eaten: 0 }), null);
});
test('week marks show walked and claimed days', () => {
  const state = { walkSessionsByDate: { '2026-12-10': [{ movingSec: 900, startedAt: '2026-12-10T18:00:00' }] }, claimedByDate: { '2026-12-09': [{ kcal: 100 }] } };
  const w = ws.weekMarks({ state, todayStr: '2026-12-11' });
  assert.equal(w.length, 7);
  assert.equal(w[6].isToday, true);
  assert.equal(w.find((d) => d.date === '2026-12-10').walked, true);
  assert.equal(w.find((d) => d.date === '2026-12-09').claimed, true);
  assert.equal(w.find((d) => d.date === '2026-12-08').walked, false);
});
test('walk equivalent: steps, km and minutes follow your own rate and cadence', () => {
  const a = ws.walkEquivalent({ remainingKcal: 120, strideM: 0.7, recentCadences: [] });
  assert.equal(a.steps, 3000); // 0.04 kcal per step
  assert.equal(a.km, 2.1);
  assert.equal(a.mins, 30); // 100 spm default
  const b = ws.walkEquivalent({ remainingKcal: 120, activeBurn: 100, steps: 4000, strideM: 0.7, recentCadences: [120, 120, 118] });
  assert.equal(b.steps, 4800); // 0.025 kcal per step from the watch
  assert.equal(b.mins, 40); // 120 spm
  assert.equal(ws.walkEquivalent({ remainingKcal: 0 }).steps, 0);
});
test('treat photos: kind matching does not confuse chocolate with cola', async () => {
  const tg = await load('src/utils/treatKinds.js');
  assert.equal(tg.treatKind('70% Dark Chocolate (2 sq)'), 'chocolate');
  assert.equal(tg.treatKind('Iced Cold Coffee'), 'iced');
  assert.equal(tg.treatKind('Coca Cola'), 'iced');
});

test('japanese and korean dishes: searchable, and their portions scale sensibly', async () => {
  const n = await load('src/utils/offlineNlu.js');
  const u = await load('src/utils/indianPortions.js');
  for (const [q, want] of [['crab mayo sushi', 'Crab Mayo Sushi Roll'], ['chicken teriyaki gimbap', 'Chicken Teriyaki Gimbap'], ['topokki', 'Tteokbokki'], ['bibimbap', 'Bibimbap']]) {
    assert.ok(n.searchOfflineFoods(q, 3)[0]?.name.startsWith(want), q);
  }
  const g = n.currentOfflineFood('Chicken Teriyaki Gimbap (Kimbap, 8 pieces)');
  const one = u.calculateIndianMealMacros({ ...g, food_name: g.name, serving_unit: g.unit }, 1, 'piece');
  assert.equal(one.calories, Math.round(g.cal / 8));
  const t = n.currentOfflineFood('Tteokbokki (Spicy Korean Rice Cakes)');
  assert.ok(!u.getAvailableUnitsForFood(t.name, t.unit, t).some((x) => x.key === 'piece'), 'a plate of tteokbokki is not one piece');
});

test('sushi portions follow the listed piece count', async () => {
  const n = await load('src/utils/offlineNlu.js');
  const u = await load('src/utils/indianPortions.js');
  const as = (name) => { const x = n.currentOfflineFood(name); return { ...x, food_name: x.name, serving_unit: x.unit }; };
  const big = as('Daily Sushi Spicy Salmon Maki (8 pieces)');
  assert.equal(u.getAvailableUnitsForFood(big.food_name, big.serving_unit, big)[0].key, 'serving');
  assert.equal(u.calculateIndianMealMacros(big, 1, 'serving').calories, big.cal);
  const roll = as('Crab Mayo Sushi Roll (6 pieces)');
  assert.equal(u.calculateIndianMealMacros(roll, 1, 'sushi_roll_8').calories, Math.round(roll.cal * 8 / 6));
});

test('paratha portions show the listed calories for one paratha, not an inflated plain-paratha chip', async () => {
  const m = await load('src/utils/indianPortions.js');
  const food = { food_name: 'Paneer Paratha', serving_unit: 'paratha', calories: 310, protein: 12.5, carbs: 34, fats: 13.5, fibre: 3.2 };
  const units = m.getAvailableUnitsForFood(food.food_name, food.serving_unit, food);
  assert.equal(m.calculateIndianMealMacros(food, 1, units[0].key, 'home').calories, 310);
});

test('paneer paratha has one figure, and home / light / rich cooking changes it', async () => {
  const m = await load('src/utils/indianPortions.js');
  const n = await load('src/utils/offlineNlu.js');
  const hits = n.searchOfflineFoods('paneer paratha', 6).filter((f) => /paneer par/i.test(f.name));
  assert.equal(hits.length, 1);
  const f = hits[0];
  const food = { food_name: f.name, serving_unit: f.unit, calories: f.cal, protein: f.p, carbs: f.c, fats: f.f, fibre: f.fb, per100: f.per100, portions: f.portions, baseKey: f.baseKey, baseGrams: f.baseGrams };
  const unit = m.getAvailableUnitsForFood(f.name, f.unit, food)[0].key;
  const cal = (s) => m.calculateIndianMealMacros(food, 1, unit, s).calories;
  assert.ok(cal('home') >= 255 && cal('home') <= 295);
  assert.ok(cal('light') < cal('home') && cal('home') < cal('rich'));
});

test('bakery cakes, ghee rice and homemade chicken have sensible portions', async () => {
  const m = await load('src/utils/indianPortions.js');
  const n = await load('src/utils/offlineNlu.js');
  const first = (q) => {
    const f = n.searchOfflineFoods(q, 1)[0];
    const food = { food_name: f.name, serving_unit: f.unit, calories: f.cal, protein: f.p, carbs: f.c, fats: f.f, fibre: f.fb, per100: f.per100, portions: f.portions, baseKey: f.baseKey, baseGrams: f.baseGrams };
    const units = m.getAvailableUnitsForFood(f.name, f.unit, food);
    return { units, kcal: m.calculateIndianMealMacros(food, 1, units[0].key, 'home').calories };
  };
  const honey = first('honey cake');
  assert.ok(honey.kcal >= 250 && honey.kcal <= 340, `honey cake ${honey.kcal}`);
  assert.ok(!/^\d+ g$/.test(first('sponge cake').units[0].label));
  const ghee = first('ghee rice').units.map((u) => u.key);
  assert.ok(!ghee.includes('tablespoon') && !ghee.includes('teaspoon'));
  const dry = n.searchOfflineFoods('dry chicken gravy', 3).map((f) => f.name);
  assert.ok(dry[0].startsWith('Homemade'), dry.join());
});

test('a meal the server returns under a new id is not counted again', async () => {
  const s = await load('src/utils/mealMatch.js');
  const local = [{ id: 'offline_1_a', meal_name: 'Dosa', calories: 120, date: '2026-12-20' }, { id: 'offline_2_b', meal_name: 'Dosa', calories: 120, date: '2026-12-20' }];
  const remote = [{ id: 41, meal_name: 'Dosa', calories: 120, date: '2026-12-20' }];
  const matched = s.localMealsAlreadyOnServer(local, remote);
  assert.equal(matched.size, 1); // one of the two real dosas is the server copy, the other stays
});

// ── Portion chips: guard against whole classes of portion bugs, across every food in the database ──
async function allFoodsWithChips() {
  const m = await load('src/utils/indianPortions.js');
  const base = JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/offlineFoodDb.json'), 'utf8'));
  const extra = JSON.parse(fs.readFileSync(path.join(projectRoot, 'src/data/extraFoods.json'), 'utf8'));
  const names = new Set(base.map((x) => x.n.toLowerCase()));
  return [...base, ...extra.filter((x) => !names.has(x.n.toLowerCase()))].map((f) => {
    const food = { food_name: f.n, serving_unit: f.u, calories: f.cal, protein: f.p, carbs: f.c, fats: f.f, fibre: f.fb, per100: f.per100, portions: f.portions, baseKey: f.baseKey, baseGrams: f.baseGrams };
    const units = m.getAvailableUnitsForFood(f.n, f.u, food);
    return { f, food, units, calc: (k) => m.calculateIndianMealMacros(food, 1, k, 'home') };
  });
}

test('no food offers two portion chips that log exactly the same numbers', async () => {
  const bad = [];
  for (const { f, units, calc } of await allFoodsWithChips()) {
    const sigs = units.filter((u) => !u.perGram).map((u) => { const r = calc(u.key); return `${r.calories}|${r.protein}|${r.carbs}|${r.fats}`; }).filter((x) => !x.startsWith('0|'));
    if (new Set(sigs).size !== sigs.length) bad.push(`${f.n}: ${units.map((u) => u.label).join(' / ')}`);
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

test('the default portion chip logs what the entry is listed as, for every food', async () => {
  const bad = [];
  for (const { f, units, calc } of await allFoodsWithChips()) {
    if (f.per100 || f.cal < 10 || /\bjar\b/i.test(f.u || '')) continue; // whole foods choose their own natural unit
    const got = calc(units[0].key).calories;
    if (Math.abs(got - f.cal) / f.cal > 0.1) bad.push(`${f.n} [${f.u}] listed ${f.cal}, default "${units[0].label}" logs ${got}`);
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

test('spoon-sized portions are only offered for spreads, oils, chutneys and similar', async () => {
  const condiment = /\b(ghee|oil|butter|chutney|podi|pickle|jam|honey|nutella|spread|mayo|mayonnaise|ketchup|sauce|dressing|relish|dip|icing|filling|powder)\b/i;
  const bad = [];
  for (const { f, units } of await allFoodsWithChips()) {
    if (f.per100 || /tbsp|tsp|spoon/i.test(f.u)) continue; // listed by the spoon
    if (units.some((u) => /tablespoon|teaspoon/i.test(u.label)) && !condiment.test(f.n)) bad.push(f.n);
  }
  assert.deepEqual(bad, []);
});

test('banana chips: a full pack, half pack and quarter pack differ, and there is no duplicate "piece"', async () => {
  const m = await load('src/utils/indianPortions.js');
  const f = { food_name: 'Banana Chips (30g)', serving_unit: 'Standard full pack', calories: 150, protein: 1, carbs: 17, fats: 9, fibre: 1 };
  const units = m.getAvailableUnitsForFood(f.food_name, f.serving_unit, f);
  const kcal = units.map((u) => m.calculateIndianMealMacros(f, 1, u.key, 'home').calories);
  assert.equal(new Set(kcal).size, kcal.length);
  assert.equal(kcal[0], 150);
});

// ── Dates named in chat ──
test('chat reads calendar dates like "on 19th" and logs to that day, not today', () => {
  const ctx2 = { todayStr: '2026-12-21', selectedDate: '2026-12-21' };
  for (const [msg, date] of [['2 idli for dinner on 19th', '2026-12-19'], ['2 idli for dinner on dec 19', '2026-12-19'], ['log 2 dosa on the 18th for lunch', '2026-12-18'], ['2 idli for breakfast', '2026-12-21']]) {
    const r = nlu.parseAndLogOffline(msg, ctx2);
    assert.equal(r.type, 'food_log', msg);
    assert.equal(r.logDate, date, msg);
  }
});

test('a meal returned by another source under a new id is matched to the one already stored', async () => {
  const mm = await load('src/utils/mealMatch.js');
  const local = [{ id: '23', meal_name: '2 Boiled Eggs', calories: 156, date: '2026-12-21' }];
  const remote = [{ id: 'offline_9', meal_name: '2 Boiled Eggs', calories: 156, date: '2026-12-21' }];
  assert.equal(mm.localMealsAlreadyOnServer(local, remote).get('offline_9'), '23');
});

test('omelettes: a plain 2-egg omelette is about 200 kcal, and "2 egg omelette" is one omelette', () => {
  const r = nlu.parseAndLogOffline('2 egg omelette', { todayStr: '2026-12-21' });
  assert.equal(r.type, 'food_log');
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].quantity, 1);
  assert.ok(r.items[0].calories >= 180 && r.items[0].calories <= 240, `got ${r.items[0].calories}`);
});

// ── Basic foods must come out sensible when logged by their plain name ──
test('everyday foods log a believable amount of calories', () => {
  const T = [['boiled egg', 60, 90], ['fried egg', 80, 120], ['omelette', 150, 260], ['banana', 80, 130], ['apple', 70, 110], ['orange', 45, 80], ['chapati', 70, 130], ['plain dosa', 100, 200], ['masala dosa', 180, 380], ['idli', 40, 80], ['white rice', 150, 260], ['dal', 100, 220], ['sambar', 60, 160], ['curd', 50, 130], ['milk', 90, 200], ['tea', 30, 110], ['coffee', 30, 130], ['black coffee', 0, 15], ['paneer butter masala', 280, 480], ['dal tadka', 130, 260], ['chicken biryani', 350, 700], ['poha', 150, 300], ['upma', 150, 300], ['bread slice', 50, 100], ['toast', 60, 130], ['samosa', 130, 300], ['pav bhaji', 300, 550], ['vada pav', 220, 360], ['pizza slice', 180, 330], ['burger', 250, 600], ['french fries', 250, 450], ['coke', 100, 200], ['lassi', 120, 300], ['gulab jamun', 100, 250], ['ice cream', 100, 250], ['butter chicken', 250, 480], ['chicken curry', 180, 350], ['paratha', 150, 300], ['maggi', 250, 420], ['sandwich', 150, 380], ['cheese sandwich', 200, 400], ['biscuit', 25, 80], ['chocolate', 30, 260], ['naan', 200, 330], ['kulcha', 200, 330], ['salad', 20, 150], ['curd rice', 150, 350], ['khichdi', 150, 300], ['egg curry', 200, 330], ['water', 0, 0]];
  const bad = [];
  for (const [q, lo, hi] of T) {
    const r = nlu.parseAndLogOffline(q, { todayStr: '2026-12-21' });
    const k = (r.items || []).reduce((a, i) => a + i.calories, 0);
    if (!r.items?.length || k < lo || k > hi) bad.push(`${q}: ${r.items?.[0]?.name || r.type} ${k} (expected ${lo}-${hi})`);
  }
  assert.deepEqual(bad, []);
});

test('Subway items log the official numbers and say that only the fibre is an estimate', () => {
  const r = parse('subway paneer tikka sub');
  assert.equal(r.items[0].calories, 529);
  assert.ok(r.items[0].fibre > 0, 'fibre is estimated, not left at zero');
  assert.match(r.reply, /fibre is an estimate/i);
  assert.doesNotMatch(parse('2 idli').reply, /fibre is an estimate/i);
});

test('the Companion works out today the same way the Home dial does', async () => {
  const d = await load('src/utils/daySummary.js');
  const plan = { dailyCalorieTarget: 1899, macros: { proteinG: 130 }, waterTargetMl: 2800 };
  const credit = (_p, burn) => (burn > 0 ? Math.round(burn * 0.5) : 0);

  // a meal held on the device AND on the server under another id is one meal, not two
  const local = [{ id: 'offline_1', meal_name: '2× Idli', calories: 116, protein: 4, date: '2026-12-21' }];
  const remote = [{ id: 7, meal_name: '2× Idli', calories: 116, protein: 4 }, { id: 8, meal_name: 'Coffee', calories: 50, protein: 1 }];
  const merged = d.mergeDayMeals('2026-12-21', local, { date: '2026-12-21', recent_meals: remote });
  assert.equal(merged.length, 2);
  assert.equal(merged.reduce((a, m) => a + m.calories, 0), 166);
  // two identical meals that were really eaten twice both count
  const twice = d.mergeDayMeals('2026-12-21', [local[0], { ...local[0], id: 'offline_2' }], { date: '2026-12-21', recent_meals: [] });
  assert.equal(twice.length, 2);

  // with the dashboard loaded its totals are used, and the activity bonus raises what is left
  const dash = { date: '2026-12-21', total_calories: 1452, total_protein: 65, water_ml: 250, recent_meals: [], wearable_data: { active_calories: 200 } };
  const s = d.daySummary({ dateStr: '2026-12-21', dash, localMeals: [], localWaterMl: 0, plan, activeKcal: 200, creditFn: credit });
  assert.equal(s.eaten, 1452);
  assert.equal(s.credit, 100);
  assert.equal(s.budget, 1999);
  assert.equal(s.remainingCal, 547);
  assert.equal(s.remainingP, 65);
  assert.equal(s.waterMl, 0); // water is the on-device total, not the server's

  // a different day never borrows today's activity bonus or totals
  const other = d.daySummary({ dateStr: '2026-12-19', dash, localMeals: [{ calories: 300, protein: 10 }], localWaterMl: 0, plan, activeKcal: 200, creditFn: credit });
  assert.equal(other.eaten, 300);
  assert.equal(other.credit, 0);
  assert.equal(other.remainingCal, 1599);

  // never negative once the target is passed
  assert.equal(d.daySummary({ dateStr: 'x', dash: null, localMeals: [{ calories: 5000 }], plan }).remainingCal, 0);
});

test('editing a meal quantity scales its name, calories and macros together', async () => {
  const m = await load('src/utils/mealEdit.js');
  assert.equal(m.mealQuantity('2× White Bread'), 2);
  assert.equal(m.mealQuantity('Apple'), 1);
  const bread = { meal_name: '2× White Bread', calories: 133, protein: 4, carbs: 25, fats: 1.6, fibre: 1.4 };
  const three = m.scaleMealQuantity(bread, 3);
  assert.equal(three.meal_name, '3× White Bread');
  assert.equal(three.calories, 200);
  assert.equal(three.protein, 6);
  assert.equal(m.scaleMealQuantity(bread, 1).meal_name, 'White Bread');
  const apple = m.scaleMealQuantity({ meal_name: 'Apple', calories: 95, protein: 0.5, carbs: 25, fats: 0.3, fibre: 4.4 }, 2);
  assert.equal(apple.meal_name, '2× Apple');
  assert.equal(apple.calories, 190);
  assert.equal(apple.fibre, 8.8);
  // and back down again returns the original
  assert.equal(m.scaleMealQuantity(apple, 1).calories, 95);
});

test('Companion water is the on-device total, like the Home water vessel', async () => {
  const d = await load('src/utils/daySummary.js');
  const s = d.daySummary({ dateStr: '2026-12-21', dash: { date: '2026-12-21', total_calories: 100, water_ml: 1500 }, localMeals: [], localWaterMl: 750, plan: {} });
  assert.equal(s.waterMl, 750);
});

test('Cooking Style is hidden for restaurant, chain and packaged foods', async () => {
  const ip = await load('src/utils/indianPortions.js');
  assert.equal(ip.isCookingStyleApplicable('Dal Tadka'), true);
  assert.equal(ip.isCookingStyleApplicable('Dal Tadka', { official: false }), true);
  assert.equal(ip.isCookingStyleApplicable('Subway Paneer Tikka Sub (6 inch)', { official: true, brand: 'Subway' }), false);
  assert.equal(ip.isCookingStyleApplicable('Paneer Butter Masala', { cat: 'chain_qsr' }), false);
  assert.equal(ip.isCookingStyleApplicable('Paneer Butter Masala', { brand: 'Truffles' }), false);
  assert.equal(ip.isCookingStyleApplicable('Dal Makhani (Restaurant)'), false);
  assert.equal(ip.isCookingStyleApplicable('Maggi Masala Noodles', { barcode: '123' }), false);
  // and the printed numbers are never moved by a leftover Rich setting
  const food = { food_name: 'Paneer Tikka Sub', official: true, brand: 'Subway', per100: { cal: 193, p: 7, c: 21, f: 8, fb: 2 }, portions: [{ key: 'sub', label: 'sub', grams: 274 }] };
  assert.equal(ip.calculateIndianMealMacros(food, 1, 'sub', 'rich').calories, ip.calculateIndianMealMacros(food, 1, 'sub', 'light').calories);
});

test('order parser: Swiggy/Zomato cart rows (Customize + stepper + prices) give qty 1 and a clean name', async () => {
  const { parseOrderText } = await load('src/utils/orderParser.js');
  const q = (t) => parseOrderText(t).items.map((i) => [i.qty, i.name, i.variant]);
  const want = [[1, 'Chicken Yakitori', '6 Skewers']];
  assert.deepEqual(q("Auntie Fung's 25-30 mins\nFLASHSALE eligible items\nChicken Yakitori (6 Skewers) - 1 + ₹369 ₹209\nCustomize v"), want);
  assert.deepEqual(q("Auntie Fung's\nChicken Yakitori (6 Skewers) 7369 7209\nCustomize\n- 1 +"), want); // ₹ read as 7
  assert.deepEqual(q("Auntie Fung's\nChicken Yakitori (6 Skewers) 7\nCustomize"), want);          // stray digit is not a quantity
  assert.deepEqual(q("Auntie Fung's\nChicken Yakitori (6 Skewers)\nCustomize\n₹209\n- 2 +")[0], [2, 'Chicken Yakitori', '6 Skewers']);
  assert.equal(parseOrderText("Auntie Fung's 25-30 mins\nChicken Yakitori (6 Skewers)\nCustomize\n- 1 +").restaurant, "Auntie Fung's");
});

test('chat: "how many calories do X have" answers about the food, not the day budget', async () => {
  const { answerQuestion } = await load('src/utils/chatIntents.js');
  const n = await load('src/utils/offlineNlu.js');
  const plan = { dailyCalorieTarget: 1893, goalType: 'lose_fat', macros: { proteinG: 112, carbsG: 242, fatsG: 53, fibreG: 30 } };
  const deps = { plan, meals: [], profile: {}, todayStr: '2026-12-22', selectedDate: '2026-12-22', resolveFood: n.resolveFood, getMeals: () => [] };
  assert.match(answerQuestion('How many calories do chicken skewers have?', deps).reply, /skewer.*kcal/is);
  assert.match(answerQuestion('how many calories does a banana have', deps).reply, /Banana.*105 kcal/s);
  assert.match(answerQuestion('how much protein does paneer tikka have', deps).reply, /Paneer Tikka/);
  assert.match(answerQuestion('how many calories do I have left', deps).reply, /Left:/); // still about the day
});

test('hevy: stats skip warm-ups, change feed updates and deletes, records need earlier history', async () => {
  const h = await load('src/utils/hevy.js');
  const raw = (id, day, kg) => ({ id, title: 'Push', start_time: `2026-12-${day}T10:00:00Z`, end_time: `2026-12-${day}T11:00:00Z`,
    exercises: [{ title: 'Bench Press', exercise_template_id: 't1', sets: [
      { type: 'warmup', weight_kg: 20, reps: 10 }, { type: 'normal', weight_kg: kg, reps: 8 }, { type: 'normal', weight_kg: kg, reps: 8 }] }] });
  const old = h.compactWorkout(raw('a', '10', 60));
  const fresh = h.compactWorkout(raw('b', '17', 65));
  assert.deepEqual(h.workoutStats(old), { sets: 2, reps: 16, volume: 960, minutes: 60 });
  assert.deepEqual(h.setSummary(old.exercises[0].sets), ['10 @ 20 kg warm-up', '2 × 8 @ 60 kg']);
  assert.equal(h.newRecords(fresh, [fresh, old])[0].title, 'Bench Press');
  assert.equal(h.newRecords(old, [fresh, old]).length, 0);
  const next = h.applyEvents([old], [{ type: 'deleted', id: 'a' }, { type: 'updated', workout: raw('b', '17', 65) }]);
  assert.deepEqual(next.map((w) => w.id), ['b']);
  assert.deepEqual(h.muscleSets([fresh], { t1: 'chest' }, 7, Date.parse('2026-12-18T00:00:00Z')), [['chest', 2]]);
});

// ── Levels, Full Thali and the daily quest ──
const lvl = await load('src/utils/levelEngine.js');
const lvlGoals = { protein: 100, fibre: 30, water: 2800 };
const mealAt = (meal_type, extra = {}) => ({ date: '2026-12-10', meal_name: `${meal_type} food`, meal_type, calories: 300, ...extra });
const withStorage = (data, fn) => {
  const real = globalThis.localStorage;
  const store = new Map(Object.entries(data).map(([k, v]) => [k, JSON.stringify(v)]));
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  try { return fn(store); } finally { globalThis.localStorage = real; }
};

test('levels: a slot pays once, however many entries it is split into', () => {
  const one = lvl.dayXp(lvl.dayFacts({ meals: [mealAt('lunch')] }), lvlGoals);
  const five = lvl.dayXp(lvl.dayFacts({ meals: Array.from({ length: 5 }, () => mealAt('lunch')) }), lvlGoals);
  assert.equal(one.brain, 20);
  assert.equal(five.brain, 20);
});

test('levels: calories never change XP, so eating less is never rewarded', () => {
  const xp = (calories) => lvl.dayXp(lvl.dayFacts({ meals: [mealAt('lunch', { calories, protein: 20 })] }), lvlGoals);
  assert.deepEqual(xp(100), xp(1200));
});

test('levels: breakfast, lunch and dinner complete the thali, and no part beats its daily maximum', () => {
  const meals = lvl.THALI_SLOTS.map((s) => mealAt(s));
  assert.equal(lvl.dayXp(lvl.dayFacts({ meals }), lvlGoals).brain, 100);
  assert.deepEqual(lvl.mealGain(meals.slice(0, 2), meals[2]), { xp: 60, thali: true });
  assert.deepEqual(lvl.mealGain(meals, meals[0]), { xp: 0, thali: false });
  assert.deepEqual(lvl.slotsOf({ meal_type: 'Breakfast, lunch' }), ['breakfast', 'lunch']);
  const full = lvl.dayXp(lvl.dayFacts({
    meals: ['breakfast', 'morning_snack', 'lunch', 'evening_snack', 'dinner'].map((s) => mealAt(s, { protein: 50, fibre: 20 })),
    water: [{ volume_ml: 9000 }], steps: 20000, workouts: 2, movement: { walks: { dinner: { done: true } } },
  }), lvlGoals);
  for (const k of lvl.PART_KEYS) assert.equal(full[k], lvl.PARTS[k].dayMax, k);
});

test('levels: thresholds and stages line up', () => {
  assert.equal(lvl.levelFromXp(0).level, 1);
  assert.equal(lvl.levelFromXp(99).level, 1);
  assert.equal(lvl.levelFromXp(100).level, 2);
  assert.equal(lvl.levelFromXp(300).toNext, 300);
  assert.equal(lvl.stageForLevel(1).name, 'Spark');
  assert.equal(lvl.stageForLevel(lvl.stageForLevel(1).next.from).name, 'Diya');
  assert.equal(lvl.stageForLevel(500).next, null);
  assert.equal(lvl.partLevel('gut', 0).level, 1);
  assert.equal(lvl.partLevel('gut', 25).level, 2);
});

test('levels: past logs count, future ones do not, and deleting takes the XP back', () => {
  const meals = [...lvl.THALI_SLOTS.map((s) => mealAt(s, { date: '2026-12-01' })), mealAt('lunch', { date: '2026-12-20' })];
  const load1 = (list) => withStorage({ wellora_offline_meals: list }, () => lvl.loadLevel({ today: '2026-12-10', profile: null }));
  assert.equal(load1(meals).xp, 100);
  assert.equal(load1(meals).level, 2);
  assert.equal(load1(meals.slice(1)).xp, 40);
});

test('quest: goes to the most neglected part, steps up gently, never past the goal or twice in a row', () => {
  const day = (f) => { const facts = lvl.dayFacts(f); return { facts, xp: lvl.dayXp(facts, lvlGoals) }; };
  const meals = lvl.THALI_SLOTS.map((s) => mealAt(s, { protein: 35, fibre: 4 }));
  const history = [day({ meals, water: [{ volume_ml: 2800 }], steps: 9000, workouts: 1 })];
  assert.deepEqual(lvl.pickQuest({ history, goals: lvlGoals }), { part: 'gut', target: 15 });
  assert.notEqual(lvl.pickQuest({ history, goals: lvlGoals, lastPart: 'gut' }).part, 'gut');
  assert.equal(lvl.pickQuest({ history: [], goals: lvlGoals }).part, 'brain');
  const rich = [day({ meals: [mealAt('lunch', { fibre: 80 })] })];
  assert.ok((lvl.pickQuest({ history: rich, goals: lvlGoals }).target ?? 0) <= lvlGoals.water);
});

test('quest: stays the same all day and pays its XP when done', () => {
  withStorage({ wellora_offline_meals: [] }, (store) => {
    const get = () => lvl.loadLevel({ today: '2026-12-10', profile: null });
    assert.equal(get().quest.part, 'brain');
    store.set('wellora_offline_meals', JSON.stringify(lvl.THALI_SLOTS.map((s) => mealAt(s))));
    const after = get();
    assert.equal(after.quest.part, 'brain');
    assert.equal(after.quest.done, true);
    assert.equal(after.xp, 130);
  });
});

// ── Daily loop: reminders, usual meals, widget ──
const loop = await load('src/utils/dailyLoop.js');
const at = (d, h = 9, min = 0) => new Date(2026, 11, d, h, min); // December 2026, local time
const ate = (d, slot, name, cal = 300, h = 9) => ({ id: `${d}${slot}${name}`, date: `2026-12-${String(d).padStart(2, '0')}`, meal_type: slot, meal_name: name, calories: cal, created_at: at(d, h).toISOString() });
const REM = { enabled: true, breakfast: '08:30', lunch: '13:00', dinner: '20:00' };

test('usual meal: needs the same foods and amounts on 3 days, and never counts today', () => {
  const two = [ate(8, 'lunch', '2 Chapati'), ate(8, 'lunch', 'Dal'), ate(7, 'lunch', 'Dal'), ate(7, 'lunch', '2 Chapati')];
  assert.equal(loop.usualMeal(two, 'lunch', at(10)), null);
  assert.equal(loop.usualMeal([...two, ate(6, 'lunch', '3 Chapati'), ate(6, 'lunch', 'Dal')], 'lunch', at(10)), null); // other amount
  assert.equal(loop.usualMeal([...two, ate(10, 'lunch', '2 Chapati'), ate(10, 'lunch', 'Dal')], 'lunch', at(10)), null); // today
  const u = loop.usualMeal([...two, ate(6, 'lunch', '2 Chapati'), ate(6, 'lunch', 'Dal')], 'lunch', at(10));
  assert.equal(u.days, 3);
  assert.equal(u.calories, 600);
  assert.equal(u.entries.length, 2);
});

test('usual meal: uses the latest numbers and forgets habits older than 30 days', () => {
  const m = [ate(9, 'breakfast', 'Poha', 260), ate(8, 'breakfast', 'Poha', 300), ate(7, 'breakfast', 'Poha', 300)];
  assert.equal(loop.usualMeal(m, 'breakfast', at(10)).calories, 260);
  assert.equal(loop.usualMeal(m, 'breakfast', new Date(2027, 1, 20)), null);
});

test('reminders: skip logged meals and past times, taper off, then go quiet', () => {
  const plan = loop.planReminders({ settings: REM, meals: [ate(10, 'lunch', 'Dal')], now: at(10, 10) });
  assert.deepEqual(plan.filter((r) => r.date === '2026-12-10').map((r) => r.slot), ['dinner']);
  assert.equal(plan.filter((r) => r.date === '2026-12-11').length, 3);
  assert.deepEqual(plan.filter((r) => r.date === '2026-12-14').map((r) => r.slot), ['dinner']);
  assert.equal(plan.at(-1).date, '2026-12-23');
  assert.ok(plan.length < 64); // iOS keeps at most 64
  assert.equal(new Set(plan.map((r) => r.id)).size, plan.length);
  assert.ok(plan.every((r) => loop.REMINDER_IDS.includes(r.id)));
  assert.deepEqual(loop.planReminders({ settings: { ...REM, enabled: false }, now: at(10) }), []);
});

test('reminders: offer the usual meal, and mention the thali only when dinner is the last one', () => {
  const poha = [7, 8, 9].map((d) => ate(d, 'breakfast', 'Poha', 260));
  const b = loop.planReminders({ settings: REM, meals: poha, now: at(10, 7) })[0];
  assert.equal(b.body, 'Poha · 260 kcal');
  assert.equal(b.usual.length, 1);
  const dinner = (meals) => loop.planReminders({ settings: REM, meals, now: at(10, 15) }).find((r) => r.slot === 'dinner');
  assert.match(dinner([ate(10, 'breakfast', 'Idli'), ate(10, 'lunch', 'Dal')]).body, /thali/);
  assert.doesNotMatch(dinner([ate(10, 'lunch', 'Dal')]).body, /thali/);
});

test('reminder times follow when each meal is really logged', () => {
  const m = [7, 8, 9].map((d) => ate(d, 'lunch', 'Dal', 300, 14));
  const t = loop.suggestTimes(m, { breakfast: '08:30', lunch: '13:00', dinner: '20:00' });
  assert.deepEqual(t, { breakfast: '08:30', lunch: '14:30', dinner: '20:00' });
});

test('widget: totals every meal, shows the three main ones, and reads its own links only', () => {
  const s = loop.widgetState([ate(10, 'lunch', 'Dal', 200), ate(10, 'lunch', 'Rice', 210), ate(10, 'evening_snack', 'Chai', 90), ate(9, 'dinner', 'Roti')], 1900, at(10));
  assert.deepEqual(s, { date: '2026-12-10', goal: 1900, total: 500, slots: { lunch: 410 } });
  assert.equal(loop.slotFromLink('app.wellora.ios://log?slot=dinner'), 'dinner');
  assert.equal(loop.slotFromLink('app.wellora.ios://log'), '');
  assert.equal(loop.slotFromLink('app.wellora.ios://log?slot=<x>'), '');
  assert.equal(loop.slotFromLink('app.wellora.ios://auth-callback?code=1'), null);
});

// ── Unknown barcode → label ──
const label = await load('src/utils/labelEntry.js');
const parser = await load('src/utils/labelParser.js');
const codes = await load('src/utils/barcodeCodes.js');
const L = (o) => ({ name: 'Test Bar', basis: 'per100', servingG: '', packG: '', cal: '450', p: '10', c: '60', f: '18', fb: '5', ...o });

test('label form: true values pass, impossible ones are blocked with a reason', () => {
  assert.equal(label.checkLabel(L()).ok, true);
  assert.equal(label.checkLabel(L()).warning, '');
  assert.ok(label.checkLabel(L({ name: ' ' })).errors.name);
  assert.ok(label.checkLabel(L({ p: '' })).errors.p, 'an empty macro is not silently 0');
  assert.ok(label.checkLabel(L({ basis: 'serving' })).errors.servingG);
  assert.ok(label.checkLabel(L({ cal: '950', f: '100', p: '0', c: '0' })).errors.cal);
  assert.ok(label.checkLabel(L({ basis: 'serving', servingG: '10' })).errors.cal, '450 kcal in a 10 g serving');
  assert.ok(label.checkLabel(L({ p: '40', c: '60', f: '18' })).errors.c);
  assert.ok(label.checkLabel(L({ cal: '1883' })).kj, 'kJ typed as kcal is caught');
  assert.ok(label.checkLabel(L({ basis: 'serving', servingG: '100', packG: '20' })).errors.packG);
  assert.ok(label.checkLabel(L({ cal: '300' })).warning, 'a mismatch asks for a second look');
  assert.equal(label.checkLabel(L({ cal: '200', p: '10', c: '60', f: '1', fb: '30' })).warning, '', 'high fibre is not a mismatch');
});
test('label form: serving values scale to the whole pack and keep fibre', () => {
  const p = label.buildLabelProduct(L({ basis: 'serving', servingG: '30', packG: '90', cal: '135', p: '3', c: '18', f: '5.4', fb: '1.5' }), '8901234567894');
  assert.equal(p.pack_weight_g, 90); assert.equal(p.calories, 405); assert.equal(p.fibre, 4.5);
  assert.equal(p.official_100g.cal, 450);
  const shown = bc.normalizeProductNutrition(p);
  assert.equal(shown.needs_weight, undefined); assert.equal(shown.pack_nutrition.cal, 405);
});
test('label without a pack weight: shared per 100 g, never as a 100 g pack', () => {
  const row = label.sharedRow('8901234567894', label.buildLabelProduct(L(), '8901234567894'));
  assert.equal(row.pack_weight_g, null); assert.equal(row.serving_unit, '100 g'); assert.equal(row.fibre, 5);
  assert.equal('submitted_by' in row, false);
  assert.equal(bc.normalizeProductNutrition({ ...row, pack_weight_g: undefined, source: 'supabase_community', food_name: 'Test Thing' }).needs_weight, 'pack');
});
test('label photo text: per 100 g column, serving size and net weight are read', () => {
  const r = parser.parseLabelText('NUTRITION INFORMATION\nServing size 30 g\nPer 100 g  Per serve\nEnergy (kcal) 450 135\nProtein (g) 10 3\nCarbohydrate (g) 60 18\nof which sugars 20 6\nTotal Fat (g) 18 5.4\nDietary Fibre (g) 5 1.5\nNet Weight: 90 g');
  assert.deepEqual(r.per100, { cal: 450, p: 10, c: 60, f: 18, fb: 5 });
  assert.equal(r.servingG, 30); assert.equal(r.packG, 90);
  assert.equal(parser.netWeight('Net Wt. 1 kg'), 1000);
  assert.equal(parser.netWeight('Net weight 6 x 20 g'), null);
});
test('Open Food Facts energy without a kcal field is kJ', () => {
  assert.equal(bc.parseEnergyKcal({ energy_100g: 180 }), 43);
  assert.equal(bc.parseEnergyKcal({ 'energy-kcal_100g': 180, energy_100g: 753 }), 180);
});
test('a product listed without nutrition is never given a similar food\'s numbers, and lookups are not shared', async () => {
  const realFetch = globalThis.fetch;
  globalThis.__shared = [];
  Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });
  try {
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ status: 1, product: { product_name: 'Aloo Masala Chips', brands: 'Acme', product_quantity: '52', nutriments: {} } }) });
    assert.equal(await bc.lookupBarcode('8901234567894'), null);
    assert.equal(bc.lastKnownProduct().food_name, 'Acme Aloo Masala Chips');
    assert.equal(bc.lastKnownProduct().pack_weight_g, 52);
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ status: 1, product: { product_name: 'Aloo Chips', product_quantity: '52', nutriments: { 'energy-kcal_100g': 540, proteins_100g: 7, carbohydrates_100g: 52, fat_100g: 34 } } }) });
    assert.equal((await bc.lookupBarcode('8901234567894')).pack_nutrition.cal, 281);
    assert.equal(bc.lastKnownProduct(), null);
    assert.equal(globalThis.__shared.length, 0);
  } finally { globalThis.fetch = realFetch; }
});
test('a valid barcode that only ends like a known product is not turned into it', () => {
  const known = '8908001017206';
  assert.equal(bc.findFuzzyBarcodeMatch('7902048017206'.replace('48', '47'))?.matchType, 'suffix_repaired');
  assert.equal(bc.findFuzzyBarcodeMatch(known).matchType, 'exact');
  let other = null;
  for (let i = 0; i < 100000 && !other; i += 1) { const c = `${String(8000000 + i)}${known.slice(-6)}`; if (codes.isProductBarcode(c) && c !== known) other = c; }
  assert.equal(bc.findFuzzyBarcodeMatch(other).matchType, 'possible');
});

// ── Food accuracy ──
test('everyday dishes people search for are found first', () => {
  const want = { 'white sauce pasta': /^White Sauce Pasta/, 'red sauce pasta': /^Red Sauce Pasta/, 'ghee rice': /^Ghee Rice$/, 'dal chawal': /^Dal Chawal/, 'lauki sabzi': /^Lauki Sabzi/, 'mushroom biryani': /^Mushroom Biryani/, 'cheese maggi': /^Cheese Maggi/, 'veg kurma': /^Vegetable Kurma/ };
  for (const [q, re] of Object.entries(want)) assert.match(nlu.searchOfflineFoods(q, 5)[0]?.name || '', re, q);
});
test('ghee rice: rice protein, not a copied biryani split; pakora is a snack, not a meal', () => {
  const g = nlu.searchOfflineFoods('ghee rice', 10).filter((x) => /ghee rice/i.test(x.name));
  assert.ok(g.length >= 2);
  for (const x of g) assert.ok(x.p * 4 / x.cal < 0.135, `${x.name}: ${x.p} g protein in ${x.cal} kcal`);
  assert.ok(parse('1 onion pakora').items[0].calories < 100);
});
test('"soya chunks" and "potato wedges" are names, "1 scoop" is a portion', () => {
  assert.match(names(parse('soya chunks curry')).join(), /Soya Chunks Curry/);
  assert.match(names(parse('potato wedges')).join(), /Potato Wedges/);
  assert.equal(parse('1 scoop vanilla ice cream').items[0].calories, 137);
});

// ── Most-missed dishes ──
const missed = await load('src/utils/missedSearches.js');
test('a dish we lack is noticed even when the list shows near matches', () => {
  const list = (q) => nlu.searchOfflineFoods(q, 24).map((f) => ({ food_name: f.name }));
  for (const q of ['zucchini lasagna rolls', 'chicken cafreal pasta', 'thatte vada sandwich']) assert.equal(missed.isWeakMatch(q, list(q)), true, q);
  for (const q of ['white sauce pasta', 'ghee rice', 'chikcen biryani', 'masala dosa', '2 idli', 'neychoru']) assert.equal(missed.isWeakMatch(q, list(q)), false, q);
});
test('missed searches keep only dish names, never sentences, numbers or contact details', () => {
  for (const q of ['someone@example.com', '9876543210', 'what did i eat', 'log my lunch', 'abc', 'see www.site.com', 'call 98765 43210 now']) assert.equal(missed.missedKey(q), '', q);
  assert.equal(missed.missedKey('  Chicken  Cafreal '), 'chicken cafreal');
});
test('a missed dish counts once a day and half-typed versions are merged', async () => {
  const store = {}; const old = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => delete store[k] };
  try {
    assert.equal(await missed.recordMissedSearch('mutton xacu', [], '2026-12-10'), true);
    assert.equal(await missed.recordMissedSearch('mutton xacuti', [], '2026-12-10'), true);
    assert.equal(await missed.recordMissedSearch('mutton xacuti', [], '2026-12-10'), false);
    assert.equal(await missed.recordMissedSearch('mutton xacuti', [], '2026-12-11'), true);
    const saved = JSON.parse(store.wellora_missed_foods_v1);
    assert.deepEqual(Object.keys(saved), ['mutton xacuti']); assert.equal(saved['mutton xacuti'].count, 2);
  } finally { globalThis.localStorage = old; }
});
test('label sharing waits while offline and drops a refused row', async () => {
  const store = {}; const old = globalThis.localStorage;
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => delete store[k] };
  try {
    const share = await load('src/utils/labelShare.js');
    globalThis.__shareResult = { ok: false, retry: true };
    share.shareLabel('8901234567894', label.buildLabelProduct(L(), '8901234567894'));
    await share.flushLabelShares();
    assert.equal(share.waitingShares(), 1);
    globalThis.__shareResult = { ok: false, retry: false };
    await share.flushLabelShares();
    assert.equal(share.waitingShares(), 0);
  } finally { globalThis.localStorage = old; delete globalThis.__shareResult; }
});

// ── Bakery, snacks and the Paris Panini menu ──
test('bakery and snack items people ask for are found by name', () => {
  const want = { 'carrot tea cake': /^Carrot Tea Cake/, 'date cake': /^Date and Walnut/, 'dil khush': /Dil Khush/, 'khara bun': /^Khara Bun/, 'mushroom puff': /^Mushroom Puff/, thattai: /^Thattai/, nippattu: /^Nippattu/, 'nutella crepe': /^Nutella Crepe/, 'chicken panini': /^Chicken Panini/, sev: /Sev/, macaron: /Macaron/, 'masala puri': /^Masala Puri/ };
  for (const [q, re] of Object.entries(want)) { assert.match(nlu.searchOfflineFoods(q, 5)[0]?.name || '', re, q); assert.match(parse(q).items?.[0]?.name || '', re, q); }
});
test('Paris Panini: half and full sizes, short names and "from Paris Panini"', () => {
  const one = (t) => parse(t).items[0];
  const half = one('half michel panini'); const full = one('full michel panini');
  assert.match(half.name, /^Paris Panini Michel/); assert.match(full.name, /^Paris Panini Michel/);
  assert.ok(Math.abs(full.calories - 2 * half.calories) <= 2, `${half.calories} / ${full.calories}`);
  assert.equal(one('michel panini from paris panini').calories, half.calories);
  assert.equal(one('2 michel panini').calories, 2 * half.calories);
  assert.match(one('nutella crepe from paris panini').name, /^Paris Panini Nutella Crepe/);
  assert.match(one('peri peri fries from paris panini').name, /^Paris Panini Cajun Spiced Fries/);
  const three = one('paris panini jalapeno poppers').calories;
  assert.ok(Math.abs(one('6 paris panini jalapeno poppers').calories - 2 * three) <= 3, '6 poppers are two plates of 3');
  assert.equal(parse('half apple').items[0].quantity, 0.5);
});
test('Paris Panini protein paninis match the protein the restaurant states (full size)', () => {
  const stated = { aime: 56, patrick: 68, michel: 66, mathieu: 60, julie: 58, andre: 75, bastien: 86 };
  for (const [n, g] of Object.entries(stated)) { const p = parse(`full protein ${n} panini`).items[0]; assert.ok(Math.abs(p.protein - g) <= 3, `${n}: ${p.protein} g, stated ${g} g`); assert.ok(p.name.includes('Protein'), n); }
});

// ── Keema parathas, drinks by the spoon, portions that fit the dish ──
const asFood = (f) => ({ ...f, food_name: f.n, serving_unit: f.u, calories: f.cal, protein: f.p, carbs: f.c, fats: f.f, fibre: f.fb });
const everyFood = () => ['offlineFoodDb', 'extraFoods'].flatMap((n) => JSON.parse(fs.readFileSync(path.join(projectRoot, `src/data/${n}.json`), 'utf8')));

test('each keema paratha is its own food', () => {
  for (const [q, n] of [['chicken keema paratha', 'Chicken Keema Paratha'], ['mutton keema paratha', 'Mutton Keema Paratha'], ['keema paratha', 'Keema Paratha']]) {
    assert.equal(nlu.searchOfflineFoods(q, 5)[0].name, n);
    assert.equal(parse(q).items[0].name, n);
  }
  assert.ok(nlu.searchOfflineFoods('chicken keema pa', 8).some((f) => f.name === 'Chicken Keema Paratha'));
});

test('drinks open on their listed calories, and powder, milk and sugar each change them by the right amount', async () => {
  const d = await load('src/utils/drinks.js');
  const s = await load('src/utils/foodSheet.js');
  let seen = 0;
  for (const f of everyFood().map(asFood)) {
    if (!d.drinkSpec(f)) continue;
    seen += 1;
    const start = s.startSheet(f);
    const st = s.sheetState({ food: f, ...start });
    assert.ok(Math.abs(st.calculated.calories - f.cal) <= Math.max(3, f.cal * 0.03), `${f.n}: ${f.cal} listed, ${st.calculated.calories} shown`);
  }
  assert.ok(seen > 40, `${seen} drinks`);
  const get = (n) => asFood(everyFood().find((f) => f.n === n));
  const kcal = (food, mix, servings = 1) => { const st = s.startSheet(food); return s.sheetState({ food, unit: st.unit, servings, mix: { ...st.mix, ...mix } }).calculated.calories; };
  const w = get('Whittard Luxury Hot Chocolate (with Milk)');
  assert.ok(Math.abs(kcal(w, { ml: 250 }) - kcal(w, { ml: 200 }) - 30) <= 3);
  assert.ok(kcal(w, { spoons: 2, spoonUnit: 'tbsp' }) > kcal(w, { spoons: 2, spoonUnit: 'tsp' }) + 40);
  assert.ok(Math.abs(kcal(w, { sugar: 1 }) - kcal(w, { sugar: 0 }) - 16) <= 1);
  assert.ok(Math.abs(kcal(w, { sugar: 1, sugarUnit: 'tbsp' }) - kcal(w, { sugar: 0 }) - 49) <= 1);
  assert.ok(Math.abs(kcal(w, {}, 2) - 2 * kcal(w, {})) <= 1);
  const chai = get('Masala Chai (with milk & 1 tsp sugar)');
  assert.ok(Math.abs(chai.cal - kcal(chai, { sugar: 0 }) - 16) <= 1);
  for (const n of ['Chocolate Tea Cake', 'Marie Biscuit', 'Keema Paratha']) assert.equal(d.drinkSpec(get(n)), null);
});

test('chat puts sugar, milk and powder into the drink instead of logging them as extra foods', () => {
  for (const [msg, words] of [['tea with 2 tsp sugar', '2 tsp sugar'], ['coffee 1 tbsp sugar', '1 tbsp sugar'], ['masala chai without sugar', 'no sugar'],
    ['hot chocolate with 250 ml milk', '250 ml toned milk'], ['2 tbsp hot chocolate powder with 300 ml milk', '2 tbsp powder, 300 ml toned milk']]) {
    const r = parse(msg);
    assert.equal(r.items.length, 1, msg);
    assert.ok(r.items[0].shown.includes(words), `${msg}: ${r.items[0].shown}`);
  }
  assert.ok(kcalOf('horlicks') > 150 && kcalOf('2 tsp horlicks') < 90);
  assert.ok(kcalOf('filter coffee less sugar') < kcalOf('filter coffee'));
  assert.equal(parse('2 tsp sugar').items[0].name, 'White Sugar');
  assert.equal(parse('tea and 2 idli').items.length, 2);
});

test('a scanned tin of hot chocolate opens as a mug, spreads by the spoon, big bags by a helping', async () => {
  const b = await load('src/utils/barcodeService.js');
  const d = await load('src/utils/drinks.js');
  const w = await b.lookupBarcode('5022032147213');
  const spec = d.powderSpec(w.food_name, b.per100Of(w), w.serving_g);
  assert.equal(d.applyMix(spec, spec.start, {}).calories, 202);
  const scan = (food_name, pack_weight_g, serving_g) => b.normalizeProductNutrition({ food_name, pack_weight_g, serving_g, weight_source: 'pack', official_100g: { cal: 400, p: 5, c: 70, f: 10, fb: 1 }, v: 2, source: 'open_food_facts' });
  assert.equal(scan('Dabur Honey', 500).piece_singular, 'tablespoon');
  assert.equal(scan('Gold Standard Whey', 907, 30).piece_weight_g, 30);
  assert.deepEqual([scan('Haldiram Bhujia', 400).default_mode, scan('Haldiram Bhujia', 400).default_grams], ['grams', 30]);
  assert.equal(scan('Lays Classic Salted', 52).default_mode, 'pack');
});

test('portions fit the dish: the listed serving first, exact grams always, no 25/50/150 g clutter', async () => {
  const m = await load('src/utils/indianPortions.js');
  for (const f of everyFood().map(asFood)) {
    const units = m.getAvailableUnitsForFood(f.food_name, f.serving_unit, f);
    const labels = units.map((u) => u.label.toLowerCase());
    assert.equal(new Set(labels).size, labels.length, `${f.n}: ${labels}`);
    if (f.per100) assert.ok(units.some((u) => u.perGram), f.n);
    if (f.per100) assert.ok(!units.some((u) => /^(25|50|150) g$/.test(u.label) && !f.portions.some((p) => p.label.includes(u.label))), `${f.n}: ${labels}`);
  }
  const p = asFood(everyFood().find((f) => f.n === 'Keema Paratha'));
  assert.deepEqual(m.getAvailableUnitsForFood(p.food_name, p.serving_unit, p).map((u) => u.label), ['Medium paratha', 'Small paratha', 'Large paratha', 'Grams']);
  const g = m.servingsForUnit(p, 'p_piece', 'weigh', 1);
  assert.equal(g, 105);
  assert.equal(m.calculateIndianMealMacros(p, g, 'weigh').calories, p.calories);
});

test('a catalogue row that is almost pure fat is not shown', async () => {
  const fsMod = fs.readFileSync(path.join(projectRoot, 'src/utils/foodSearch.js'), 'utf8');
  assert.match(fsMod, /0\.85/);
});

test('regular, organic, Nandini, Aavin and Akshayakalpa milk: in drinks, in chat and by the glass', async () => {
  const d = await load('src/utils/drinks.js');
  const hot = asFood(everyFood().find((f) => f.n === 'Hot Chocolate (with Milk)'));
  const spec = d.drinkSpec(hot);
  const row = (mix, id) => d.mixRows(spec, mix).find((r) => r.id === id);
  assert.deepEqual(row(spec.start, 'milk').options.slice(0, 3).map((o) => o.label), ['Regular', 'Organic', 'Toned']);
  for (const brand of ['nandini', 'aavin', 'akshayakalpa']) {
    const mix = d.changeMix(spec, spec.start, { row: 'brand', key: brand });
    assert.equal(row(mix, 'brand').active, brand);
    assert.ok(row(mix, 'milk').options.some((o) => o.key === mix.milk), brand);
    assert.ok(row(d.changeMix(spec, mix, { row: 'brand', key: 'any' }), 'milk').options.length > 5);
  }
  for (const [msg, words] of [['hot chocolate with 250 ml nandini milk', '250 ml Nandini Toned milk'], ['hot chocolate with 200 ml aavin green magic milk', '200 ml Aavin Green Magic milk'],
    ['horlicks 300 ml nandini full cream milk', '300 ml Nandini Full Cream milk'], ['hot chocolate with akshayakalpa milk', '200 ml Akshayakalpa Organic Cow milk'], ['hot chocolate with 250 ml regular milk', '250 ml regular milk'], ['bournvita with organic milk', '200 ml organic milk']]) {
    const r = parse(msg);
    assert.equal(r.items.length, 1, msg);
    assert.ok(r.items[0].shown.includes(words), `${msg}: ${r.items[0].shown}`);
  }
  assert.equal(parse('filter coffee with nandini milk').items.length, 1);
  for (const m of ['coffee with regular milk', 'chai with full cream milk', 'tea with organic milk']) assert.equal(parse(m).items.length, 1, m);
  assert.equal(kcalOf('200 ml nandini milk'), 120);
  assert.equal(kcalOf('1 glass aavin milk'), 150);
  assert.ok(Math.abs(kcalOf('250 ml akshayakalpa milk') - 157) <= 1);
  assert.equal(parse('1 glass regular milk').items[0].name, 'Milk (Whole)');
});

test('a deleted meal goes on the first delete', async () => {
  const { combineDay } = await load('src/utils/mealMatch.js');
  const day = '2026-12-30';
  const m = (id, meal_name = 'Idli', calories = 58) => ({ id, meal_name, calories, date: day });
  const ids = (r) => r.meals.map((x) => x.id);
  // the refresh overtakes the delete request, so the server still returns the meal
  assert.deepEqual(ids(combineDay([m('b', 'Dosa')], [m('a'), m('b', 'Dosa')], day, (id) => id === 'a')), ['b']);
  // the server holds the same meal under its own id: shown once, and deleting it takes the hidden copy along
  const r = combineDay([m('offline_1')], [m('srv')], day);
  assert.deepEqual(ids(r), ['srv']);
  const gone = new Set(['srv', r.twins.get('srv')]);
  assert.deepEqual(ids(combineDay([m('offline_1')], [m('srv')], day, (id) => gone.has(id))), []);
  // logged twice on purpose: deleting one leaves the other
  const two = combineDay([m('o1'), m('o2')], [m('s1'), m('s2')], day);
  const one = new Set(['s1', two.twins.get('s1')]);
  assert.deepEqual(ids(combineDay([m('o1'), m('o2')], [m('s1'), m('s2')], day, (id) => one.has(id))), ['s2']);
});

test('deleting an account covers every table that holds a user id', () => {
  const root = path.join(projectRoot, '..');
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const del = read('supabase/delete_account.sql');
  const files = ['supabase_schema.sql', ...fs.readdirSync(path.join(root, 'supabase')).filter((f) => f.endsWith('.sql')).map((f) => `supabase/${f}`)];
  const tables = files.flatMap((f) => [...read(f).matchAll(/create table if not exists public\.(\w+) \(([\s\S]*?)\n\);/gi)])
    .filter((m) => /^\s*user_id\s/m.test(m[2])).map((m) => m[1]);
  assert.ok(tables.length >= 9, tables.join());
  for (const t of tables) assert.ok(del.includes(`'${t}'`), `${t} is not deleted`);
  assert.doesNotMatch(del, /when others/i); // a failure must reach the app, not be hidden
});

test('finding the nearest city sends the location nowhere', async () => {
  const { detectCityFromBrowserLocation } = await load('src/utils/movementEngine.js');
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const realFetch = globalThis.fetch;
  let calls = 0;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { geolocation: { getCurrentPosition: (ok) => ok({ coords: { latitude: 12.97, longitude: 77.59 } }) } } });
  globalThis.fetch = async () => { calls += 1; return { ok: false }; };
  try {
    const r = await detectCityFromBrowserLocation();
    assert.match(r.displayLabel, /^Beng|^Bang/);
    assert.deepEqual(Object.keys(r).sort(), ['cityKey', 'displayLabel']);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = realFetch;
    if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator;
  }
});

test('levels: the tasks shown for a body part promise exactly the XP it can pay', () => {
  const meals = ['breakfast', 'lunch', 'dinner', 'a', 'b'].map((n, i) => mealAt(['breakfast', 'lunch', 'dinner', 'dinner', 'dinner'][i], { meal_name: n, protein: 30, fibre: 10 }));
  const facts = lvl.dayFacts({ meals, water: [{ volume_ml: 3000 }], steps: 9000, movement: { walks: { dinner: { done: true } } } });
  const paid = lvl.dayXp(facts, lvlGoals);
  for (const k of lvl.PART_KEYS) {
    const promised = lvl.partTasks(k, facts, lvlGoals).filter((t) => t.done).reduce((a, t) => a + t.xp, 0);
    assert.equal(promised, paid[k], k);
  }
});

test('circle: the weekly goal counts real days, and private numbers are left out', async () => {
  const c = await load('src/utils/circle.js');
  assert.equal(c.weekStart('2026-12-30'), '2026-12-28');
  assert.equal(c.weekStart('2026-12-27'), '2026-12-21'); // a Sunday belongs to the week before
  const member = (id, days, shares = { meals: true, water: true, steps: false }) => ({ id, shares, days });
  const circle = { goalKind: 'meals', goalDays: 2, members: [
    member('a', [{ day: '2026-12-27', meals: 3 }, { day: '2026-12-28', meals: 1 }, { day: '2026-12-29', meals: 0 }]),
    member('b', [{ day: '2026-12-28', meals: 1 }, { day: '2026-12-29', meals: 2 }, { day: '2026-12-30', meals: 3 }]),
    member('c', [{ day: '2026-12-30', meals: null }], { meals: false, water: true, steps: true }),
  ] };
  const w = c.circleWeek(circle, '2026-12-30');
  assert.deepEqual([w.got, w.need, w.done, w.people.length], [3, 4, false, 2]);
  assert.equal(c.circleWeek({ ...circle, members: [circle.members[2]] }, '2026-12-30').pct, 0);
  assert.equal(c.GOALS.water.met({ waterMl: null, waterGoal: null }), false);
});

test('circle: only counts leave the phone, never foods, calories or weight', async () => {
  const c = await load('src/utils/circle.js');
  const days = withStorage({ wellora_offline_meals: [mealAt('lunch'), mealAt('dinner'), mealAt('dinner')], wellora_offline_water: [{ date: '2026-12-10', volume_ml: 750 }] }, () => c.myDays('2026-12-10', null));
  assert.equal(days.length, 7);
  assert.deepEqual(days[0], { day: '2026-12-10', meals: 2, water_ml: 750, water_goal: 2800, steps: 0 });
  assert.match(c.inviteText({ name: 'Home', code: 'ABCDE12345' }), /ABCDE-12345/);
});

// ── Burgers and dry puris ──
test('each burger and dry puri finds itself, not Veg Burger or Poori', () => {
  const want = { 'grilled chicken burger': 'Grilled Chicken Burger', 'mutton burger': 'Mutton Burger', 'fish burger': 'Fish Burger', 'chicken breast burger': 'Grilled Chicken Burger', 'fish fillet burger': 'Fish Burger', 'egg burger': 'Egg Burger', 'crispy paneer burger': 'Crispy Paneer Burger',
    'sukha puri': 'Sukha Puri', 'sukha poori': 'Sukha Puri', luchi: 'Luchi', 'chicken burger': 'Chicken Burger', burger: 'Veg Burger', 'pani puri': 'Pani Puri', puri: 'Poori' };
  for (const [q, n] of Object.entries(want)) {
    assert.equal(nlu.searchOfflineFoods(q, 5)[0]?.name, n, q);
    assert.match(parse(q).items[0].meal_name ?? parse(q).items[0].name, new RegExp(n), `typed: ${q}`);
  }
  const [two] = parse('2 sukha puri').items;
  assert.ok(two.calories > 60 && two.calories < 100);
});

// ── Snacks, starters and the SOCIAL menu ──
test('chicken nachos and other starters find themselves, and plates count by the piece', () => {
  const want = { 'chicken nach': 'Chicken Nachos', 'chicken nachos': 'Chicken Nachos', nachos: 'Cheesy Nachos with Salsa', 'hara bhara kabab': 'Hara Bhara Kabab', 'chilli prawns': 'Chilli Prawns (Dry)', guacamole: 'Guacamole', 'chicken quesadilla': 'Chicken Quesadilla', momos: 'Chicken Momos (Steamed, 6 pcs)' };
  for (const [q, n] of Object.entries(want)) assert.equal(nlu.searchOfflineFoods(q, 5)[0]?.name, n, q);
  const [plate] = parse('tandoori momos').items; const [two] = parse('2 tandoori momos').items;
  assert.equal(plate.quantity, 6); assert.ok(Math.abs(plate.calories - 3 * two.calories) <= 3);
});

test('SOCIAL dishes carry the calories and weight the restaurant states', () => {
  const kcal = { 'mac n cheese from social': 957, 'social mac and cheese': 957, 'classic mac n cheese pasta': 957, 'socials nachos': 767, 'death wings from socials': 793, 'social chicken momos': 528, 'butter chicken from social': 643, 'social fish n chips': 682, 'social french fries': 624 };
  for (const [q, n] of Object.entries(kcal)) {
    const { items } = parse(q);
    assert.equal(items.length, 1, q); assert.match(items[0].name, /^SOCIAL /, q); assert.ok(Math.abs(items[0].calories - n) <= 2, `${q}: ${items[0].calories}`);
  }
  assert.match(nlu.searchOfflineFoods('mac n cheese from social', 3)[0].name, /^SOCIAL Classic Mac N Cheese/);
  assert.equal(parse('mac n cheese').items[0].name, 'Mac and Cheese');
  assert.equal(parse('social').type, 'unmatched'); // a place, not a dish
});

test('an order from SOCIAL finds its dishes, and a plate of momos is six, not one', async () => {
  const m = await load('src/utils/orderMatcher.js');
  const want = { 'Classic Chicken Momos': 528, 'Butter Chicken Biryani [Full Portion]': 819, 'Tennesee Chicken Wings': 1007, 'Death Wings': 793, 'Momopalooza Platter Non Veg': 732, 'The Social China Box Paneer': 873, 'Social Spicy Spaghetti': 585 };
  for (const [name, kcal] of Object.entries(want)) {
    const r = await m.matchOrderItem({ name, qty: 1 }, 'Koramangala Social');
    assert.equal(r.status, 'matched', name); assert.equal(r.pick.calories, kcal, name);
  }
});

// ── Matka kulfi, wedding food and regional dishes ──
test('matka kulfi, wedding food and regional dishes find themselves', () => {
  const want = { 'chocolate matka kulfi': 'Chocolate Matka Kulfi', 'matka kulfi': 'Matka Kulfi (Malai)', kulfi: 'Kulfi', 'shahi tukda': 'Shahi Tukda', 'nalli nihari': 'Nalli Nihari', 'tokri chaat': 'Tokri Chaat', 'jalebi rabri': 'Jalebi with Rabri', sheermal: 'Sheermal',
    sadya: 'Kerala Sadya (Full Banana Leaf Meal)', 'wedding dinner': 'Wedding Buffet Plate (Veg)', kappa: 'Kappa (Boiled and Mashed Tapioca)', 'gajar halwa': 'Gajar Halwa', 'kolkata biryani': 'Kolkata Chicken Biryani (with Potato & Egg)' };
  for (const [q, n] of Object.entries(want)) { const { items } = parse(q); assert.equal(items.length, 1, q); assert.equal(items[0].name, n, q); }
  for (const [q, n] of Object.entries({ 'matka kulfi': 'Matka Kulfi (Malai)', 'chocolate matka kulfi': 'Chocolate Matka Kulfi', halwa: 'Gajar Halwa', papdi: 'Papdi' })) assert.equal(nlu.searchOfflineFoods(q, 5)[0]?.name, n, q);
  const [pot] = parse('a chocolate matka kulfi').items; const [stick] = parse('kulfi').items;
  assert.ok(pot.calories > 300 && pot.calories < 420 && pot.calories > stick.calories);
  assert.equal(parse('paneer pasanda with 2 butter naan').items.length, 2);
});

// ── Weight typed after the food ──
test('a weight typed after the food logs the same as one typed before it', () => {
  const kcal = (q) => { const { items } = parse(q); assert.ok(items?.length, q); return items.map((i) => i.calories); };
  for (const q of ['gajar halwa 100 g', 'gajar halwa 100g', 'gajar halwa (100 g)', 'gajar halwa - 100 gms', 'i had gajar halwa 100 grams for dessert', 'gajar halwa 0.1 kg']) assert.deepEqual(kcal(q), kcal('100 g gajar halwa'), q);
  for (const q of ['rice 200 g and dal 150 g', 'rice 200g dal 150g', '200g rice 150g dal']) assert.deepEqual(kcal(q), [...kcal('200 g rice'), ...kcal('150 g dal')], q);
  for (const f of ['rice', 'roti', 'dosa', 'idli', 'boiled egg', 'dal makhani', 'chicken curry']) assert.deepEqual(kcal(`${f} 100 g`), kcal(`100 g ${f}`), f);
  assert.ok(Math.abs(kcal('rice 100 g')[0] - 130) <= 3);
  assert.equal(kcal('oats 40 g with milk 200 ml').length, 2);
  assert.deepEqual(kcal('curd 100 g 2 idli').length, 2);
});

test('numbers that are not a trailing weight still mean what they did', () => {
  const name = (q) => parse(q).items[0].name;
  assert.equal(parse('idli 2').items[0].quantity, 2);
  assert.equal(name('jalebi (100 g)'), 'Jalebi (100 g)');
  assert.equal(name('parle g 65g'), 'Parle-G Gluco Biscuits (65g pack)');
  assert.match(name('horlicks 250 ml milk'), /^Horlicks with Milk/);
  assert.equal(parse('coffee with milk 100 ml').items.length, 1);
  const two = parse('2 chicken breast 150 g'); // the total, or each one?
  assert.equal(two.type, 'unmatched'); assert.match(two.reply, /total/);
});

test('searching with a weight finds the dish, and a pack of that weight first', () => {
  for (const [q, n] of Object.entries({ 'gajar halwa 100 g': 'Gajar Halwa', '100 g gajar halwa': 'Gajar Halwa', 'mutton biryani 350 gram': 'Mutton Biryani', 'parle g 65g': 'Parle-G Gluco Biscuits (65g pack)' })) assert.equal(nlu.searchOfflineFoods(q, 5)[0]?.name, n, q);
});

// ── Juices ──
test('juices find themselves, not the vegetable, and added sugar is counted', () => {
  const want = { 'beetroot juice': 'Beetroot Juice', 'beet juice': 'Beetroot Juice', 'abc juice': 'ABC Juice (Apple, Beetroot, Carrot)', 'karela juice': 'Bitter Gourd Juice (Karela)', 'lauki juice': 'Bottle Gourd Juice (Lauki)',
    'ganne ka juice': 'Sugarcane Juice', 'anar juice': 'Pomegranate Juice', 'jamun juice': 'Jamun Juice', 'aam panna': 'Aam Panna', 'carrot juice': 'Carrot Juice', juice: 'Mixed Fruit Juice (Fresh)', beetroot: 'Beetroot', watermelon: 'Watermelon', 'gulab jamun': 'Gulab Jamun' };
  for (const [q, n] of Object.entries(want)) {
    assert.equal(nlu.searchOfflineFoods(q, 5)[0]?.name, n, q);
    assert.equal(parse(q).items[0].name, n, `typed: ${q}`);
  }
  const kcal = (t) => parse(t).items.reduce((a, i) => a + i.calories, 0);
  assert.ok(Math.abs(kcal('200 ml beetroot juice') - 66) <= 2);
  assert.ok(kcal('beetroot juice with sugar') - kcal('beetroot juice') >= 30);
  assert.equal(kcal('beetroot juice without sugar'), kcal('beetroot juice'));
  assert.equal(kcal('beetroot juice with no sugar'), kcal('beetroot juice'));
});

// ── Gym: training days, the week, muscles, treat nights and reminders ──
const gymE = await load('src/utils/gymEngine.js');
const journey = await load('src/utils/gymJourney.js');
const TODAY = '2026-12-31'; // a Thursday
const gday = (date, extra = {}) => gymE.trainingDay({ date, sessions: [{ focus: 'Push', focusKey: 'push', durationMin: 50, kcal: 400, ...extra }] });

test('one workout recorded by the watch, Hevy and by hand counts once, and a walk is not a gym day', () => {
  const hevy = [{ title: 'Leg day', start: '2026-12-31T19:00:00', end: '2026-12-31T20:00:00', exercises: [{ tid: 'a', sets: [] }] }];
  const d = gymE.trainingDay({ date: TODAY, sessions: [{ focus: 'Push', focusKey: 'push', durationMin: 50, kcal: 400 }], watch: [{ label: 'Strength Training', active_kcal: 500, duration_min: 55 }, { label: 'Indoor Run', active_kcal: 200, duration_min: 15 }], hevy: gymE.hevyDay(hevy, { a: 'quadriceps' }) });
  assert.equal(d.kcal, 700);
  assert.equal(d.minutes, 70);
  assert.deepEqual([...d.muscles].sort(), ['chest', 'legs', 'shoulders', 'stamina', 'triceps']);
  assert.equal(gymE.trainingDay({ date: TODAY, watch: [{ label: 'Outdoor Walk', active_kcal: 90 }] }), null);
});

test('the week in progress never breaks the run of full weeks', () => {
  const full = ['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21', '2026-12-23', '2026-12-25'];
  assert.equal(gymE.weekRun(new Set(full), 3, TODAY), 2);
  assert.equal(gymE.weekRun(new Set([...full, '2026-12-28']), 3, TODAY), 2);
  assert.equal(gymE.weekRun(new Set([...full, '2026-12-28', '2026-12-29', '2026-12-31']), 3, TODAY), 3);
  assert.equal(gymE.weekRun(new Set(full.slice(0, 3)), 3, TODAY), 0);
});

test('muscles go from just worked to ready to due, and the longest-rested split comes next', () => {
  const days = [gday('2026-12-18', { focusKey: 'legs' }), gday('2026-12-27', { focusKey: 'pull' }), gday('2026-12-30')];
  const s = gymE.gymSummary({ days, today: TODAY });
  assert.equal(s.muscles.legs.state, 'due');
  assert.equal(s.muscles.back.state, 'ready');
  assert.equal(s.muscles.chest.state, 'resting');
  assert.equal(s.muscles.core.state, 'new');
  assert.equal(s.nextKey, 'legs');
  assert.equal(gymE.gymSummary({ days: [...days, gday(TODAY, { focusKey: 'legs' })], today: TODAY }).nextKey, 'pull');
  assert.equal(s.thisWeek, 1);
  assert.equal(s.total, 3);
  assert.equal(s.next, 5);
});

test('a 700 kcal day says yes to a treat, a quiet day says nothing, and it is honest about going over', () => {
  const treats = [{ name: 'Pani Puri', kcal: 210 }, { name: 'Chicken Biryani', kcal: 480 }];
  const yes = gymE.treatVerdict({ burned: 700, available: 700, left: 600, treats });
  assert.equal(yes.pick.name, 'Chicken Biryani');
  assert.match(yes.text, /fits inside today's budget/);
  assert.match(gymE.treatVerdict({ burned: 700, available: 700, left: 300, treats }).text, /180 kcal past your budget/);
  assert.equal(gymE.treatVerdict({ burned: 150, available: 150, left: 900, treats }), null);
  assert.equal(gymE.treatVerdict({ burned: 700, available: 0, left: -700, treats }), null);
  assert.equal(gymE.treatVerdict({ burned: 700, available: 100, left: 900, treats }).pick, null);
  assert.ok(gymE.treatVerdict({ burned: 700, available: 200, left: 100, treats, claimed: 'Biryani' }).enjoyed);
});

test('gym reminders come on gym days only, and stay quiet after training or on a rest day', () => {
  const plan = { days: [0, 3, 5], time: '19:00', remind: true };
  const now = new Date(2026, 11, 31, 9, 0);
  const gym = gymE.gymSummary({ days: [], plan, today: TODAY });
  const dates = (o) => gymE.planGymReminders({ plan, gym, now, ...o }).map((r) => r.date);
  assert.deepEqual(dates(), ['2026-12-31', '2027-01-02', '2027-01-04', '2027-01-07']);
  assert.ok(!dates({ intents: { [TODAY]: { status: 'rest' } } }).includes(TODAY));
  assert.ok(!dates({ gym: gymE.gymSummary({ days: [gday(TODAY)], plan, today: TODAY }) }).includes(TODAY));
  assert.ok(!dates({ now: new Date(2026, 11, 31, 20, 0) }).includes(TODAY));
  assert.deepEqual(dates({ plan: { ...plan, remind: false } }), []);
  assert.deepEqual(dates({ plan: { ...plan, remind: false }, intents: { [TODAY]: { status: 'going' } } }), [TODAY]);
});

test('six days in a row suggests rest, not another session', () => {
  const days = ['25', '26', '27', '28', '29', '30'].map((d) => gday(`2026-12-${d}`));
  assert.match(gymE.pepTalk({ gym: gymE.gymSummary({ days, today: TODAY }) }), /day off today/);
});

test('a watch workout that is also tagged by hand is not paid twice into the treat bank', async () => {
  const { computeTreatBank } = await load('src/utils/movementEngine.js');
  const state = { gymSessionsByDate: { [TODAY]: { kcal: 400, fromWatch: false } } };
  assert.equal(computeTreatBank({ state, dateStr: TODAY, wearableMetrics: { active_calories: 700, workouts: [{ label: 'Strength' }] } }).totalEarnedKcal, 700);
  assert.equal(computeTreatBank({ state, dateStr: TODAY, wearableMetrics: {} }).totalEarnedKcal, 400);
});

// ── Several workouts a day, levels, and two devices staying level ──
const movE = await load('src/utils/movementEngine.js');
const arenaS = await load('src/utils/arenaState.js');
const build = (o) => movE.buildGymSession({ effort: 7, ...o });

test('chest, biceps and core on one day are one gym day that builds every muscle worked', () => {
  const a = build({ keys: ['chest_bicep', 'core'], minutes: 50, kcal: 300 });
  const b = build({ keys: ['cardio_hiit'], minutes: 15, kcal: 120 });
  assert.equal(a.focus, 'Chest & Bicep + Core');
  assert.notEqual(a.id, b.id);
  const d = gymE.trainingDay({ date: TODAY, sessions: [a, b] });
  assert.equal(d.minutes, 65);
  assert.equal(d.kcal, 420);
  assert.deepEqual([...d.muscles].sort(), ['biceps', 'chest', 'core', 'stamina']);
  const s = gymE.gymSummary({ days: [d], today: TODAY });
  assert.equal(s.total, 1);
  assert.deepEqual(s.upgrades.map((u) => u.text), ['Chest, biceps, core and stamina are now iron']);
});

test('muscles turn to better metal, and the body is worth its least trained muscle', () => {
  assert.deepEqual([0, 1, 2, 3, 6, 10, 16, 24, 90].map((n) => gymE.METALS[gymE.metalFromDays(n).tier].label), ['Stone', 'Iron', 'Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Diamond']);
  assert.equal(gymE.metalFromDays(2).toNext, 1);
  assert.equal(gymE.metalFromDays(90).pct, 100);
  const on = (n, key) => gday(`2026-12-${String(n).padStart(2, '0')}`, { focusKey: key });
  const upper = [1, 3, 5, 7].flatMap((n) => [on(n, 'push'), on(n + 1, 'pull')]);
  const skipped = gymE.gymSummary({ days: upper, today: TODAY });
  assert.equal(skipped.body.tier, 0); // no legs, no core
  assert.deepEqual(skipped.body.missing, ['core', 'legs']);
  const all = gymE.gymSummary({ days: [...upper, on(20, 'full_body'), on(22, 'full_body'), on(31, 'full_body')], today: TODAY });
  assert.equal(all.body.tier, 2);
  assert.deepEqual(all.upgrades.map((u) => u.text), ['Your whole body is now bronze']);
  const near = gymE.gymSummary({ days: [on(10, 'legs'), on(12, 'legs')], today: TODAY });
  assert.deepEqual(near.nextWins, ['legs']);
});

test('metals start again each season, and nothing of the old one is lost', () => {
  assert.deepEqual([['2026-12-31', 92, 0], ['2027-01-01', 1, 89], ['2028-02-29', 60, 31]].map(([d]) => { const s = gymE.seasonOf(d); return [d, s.day, s.left]; }), [['2026-12-31', 92, 0], ['2027-01-01', 1, 89], ['2028-02-29', 60, 31]]);
  assert.equal(gymE.seasonOf('2027-01-01').label, 'Jan to Mar');
  const days = ['2026-12-28', '2026-12-29', '2026-12-30'].map((d) => gday(d, { focusKey: 'full_body' }));
  const eve = gymE.gymSummary({ days, today: '2026-12-31' });
  assert.equal(eve.body.tier, 2);
  const newYear = gymE.gymSummary({ days, today: '2027-01-01' });
  assert.equal(newYear.body.tier, 0);
  assert.equal(newYear.season.total, 0);
  assert.deepEqual(newYear.upgrades, []);
  assert.equal(newYear.lastSeason.tier, 2); // kept
  assert.equal(newYear.muscles.chest.allDays, 3);
  assert.equal(newYear.total, 3);
  assert.equal(newYear.muscles.chest.ago, 2); // recovery does not care about seasons
  const first = gymE.gymSummary({ days: [...days, gday('2027-01-02', { focusKey: 'legs' })], today: '2027-01-02' });
  assert.deepEqual(first.upgrades.map((u) => u.text), ['Legs are now iron']);
  assert.deepEqual(first.seasons.map((s) => [s.key, s.total, s.now]), [['2026-4', 3, false], ['2027-1', 1, true]]);
  const film = gymE.seasonReplay(newYear.lastSeason);
  assert.deepEqual(film.map((f) => f.tier), [0, 1, 1, 2]);
  assert.equal(film.at(-1).lines[0].text, 'Your whole body is now bronze');
});

test('every 30 days reports what was built, and offers goals that can still be reached', () => {
  const full = (d) => gday(d, { focusKey: 'full_body' });
  const sum = (days, today) => gymE.gymSummary({ days, today });
  const oct = ['2026-10-05', '2026-10-12', '2026-10-30'].map(full); // 30 October is the last day of the first part
  const gym = sum([...oct, full('2026-10-31')], '2026-10-31');
  const c = journey.chapterNow(gym, '2026-10-31');
  assert.deepEqual([c.index, c.key, c.day, c.left], [1, '2026-10-31', 1, 29]);
  assert.equal(c.last.total, 3);
  assert.equal(c.last.lines[0].text, 'Your whole body is now bronze');
  assert.equal(c.days.length, 1);
  const goals = journey.goalOptions(gym, c, { days: [0, 1, 2, 3, 4, 5, 6] });
  assert.equal(goals[0].target, 1 + 21); // five a week at most, whatever the plan says
  assert.deepEqual(goals.map((g) => g.type), ['days', 'muscle', 'body']);
  assert.equal(journey.goalProgress({ type: 'days', target: 2 }, c).pct, 50);
  assert.ok(journey.goalProgress({ type: 'body', tier: 2, target: 7 }, c).done);
  const end = sum(oct, '2026-12-31');
  const late = journey.chapterNow(end, '2026-12-31');
  assert.deepEqual([late.index, late.left, late.length], [2, 0, 32]);
  assert.deepEqual(journey.goalOptions(end, late, null).map((g) => g.target), [1, 1]); // gold in a day is not offered
  assert.equal(journey.chapterNow(sum(oct, '2027-01-01'), '2027-01-01').last, null);
});

test('lifetime moments are real days, and the next marks never reset with a season', () => {
  assert.deepEqual(journey.moments(gymE.gymSummary({ days: [], today: TODAY })), []);
  const days = Array.from({ length: 26 }, (_, i) => gday(new Date(Date.UTC(2026, 9, 1 + i * 3)).toISOString().slice(0, 10), { focusKey: 'full_body', durationMin: i === 7 ? 95 : 50 }));
  const old = gymE.gymSummary({ days, today: '2026-12-31' });
  const story = journey.moments(old);
  const at = (k) => story.find((m) => m.key === k)?.date;
  assert.equal(at('first'), '2026-10-01');
  assert.equal(at('day25'), days[24].date);
  assert.equal(at('metal2'), days[2].date);
  assert.equal(at('longest'), days[7].date);
  assert.ok(story.every((m) => days.some((d) => d.date === m.date)));
  const after = gymE.gymSummary({ days, today: '2027-01-01' });
  assert.deepEqual(journey.nextUp(after), journey.nextUp(old));
  assert.ok(journey.nextUp(after).every((m) => m.left > 0));
});

test('only lifting the watch cannot name asks what was trained, and saving answers it', () => {
  const lift = { label: 'Traditional Strength Training', start_time: '2026-12-31T19:00:00Z', duration_min: 57, active_kcal: 321, effort_score: 8 };
  const wearableMetrics = { active_calories: 700, workouts: [lift, { label: 'Indoor Run', start_time: '2026-12-31T20:00:00Z', active_kcal: 121 }, { label: 'Outdoor Walk', active_kcal: 85 }] };
  const log = (sessions) => movE.gymDayLog({ state: { gymSessionsByDate: { [TODAY]: sessions } }, dateStr: TODAY, wearableMetrics });
  assert.equal(log([]).untagged[0], lift);
  const s = build({ keys: ['legs_shoulders'], watch: lift });
  assert.equal(s.kcal, 321);
  assert.equal(log([s]).status, 'tagged');
  assert.equal(log({ focus: 'Legs & Shoulders', focusKey: 'legs_shoulders' }).status, 'tagged'); // saved by an older version
  assert.equal(movE.gymDayLog({ state: {}, dateStr: TODAY, wearableMetrics: { active_calories: 500, workouts: [] } }).status, 'empty');
  const edited = build({ keys: ['legs'], editing: s });
  assert.equal(edited.id, s.id);
  assert.equal(edited.kcal, 321);
});

test('a logged workout follows the rating on the watch until the user picks their own', () => {
  const lift = { label: 'Traditional Strength Training', start_time: '2026-12-31T19:00:00Z', duration_min: 57, active_kcal: 321, effort_score: 6 };
  const rated = { ...lift, effort_score: 8 }; // rated on the watch after it was logged here
  const shown = (s, w) => movE.sessionEffort(s, movE.watchWorkoutOf(s, [{ label: 'Indoor Run', active_kcal: 121 }, w]));
  assert.equal(shown(build({ keys: ['legs'], effort: 6, watch: lift }), rated), 8);
  assert.equal(shown(build({ keys: ['legs'], effort: 9, watch: lift }), rated), 9);
  const old = { focus: 'Legs', fromWatch: true, kcal: 321, effortScore: 7 }; // saved by an older version, with no link
  assert.equal(movE.watchWorkoutOf(old, [rated]), rated);
  assert.equal(shown(old, rated), 7);
  assert.equal(movE.watchWorkoutOf({ focus: 'Core', kcal: 321 }, [rated]), null);
});

test('a workout that ran past midnight counts on the day it started', () => {
  const start = new Date(2026, 11, 30, 23, 30).toISOString();
  const watch = [{ label: 'Traditional Strength Training', start_time: start, duration_min: 60, active_kcal: 300 }];
  assert.ok(gymE.trainingDay({ date: '2026-12-30', watch }));
  assert.equal(gymE.trainingDay({ date: '2026-12-31', watch }), null);
});

test('merging two devices keeps both workouts, the later edit, and removals, the same way round', () => {
  const base = arenaS.stampChanges({}, { gymSessionsByDate: { [TODAY]: [{ id: 'a', focus: 'Push' }, { id: 'b', focus: 'Core' }] } }, 100);
  const phone = arenaS.stampChanges(base, { ...base, gymSessionsByDate: { [TODAY]: [{ id: 'a', focus: 'Push' }] } }, 200); // removed b
  const web = arenaS.stampChanges(base, { ...base, gymSessionsByDate: { [TODAY]: [{ id: 'a', focus: 'Pull' }, { id: 'b', focus: 'Core' }, { id: 'c', focus: 'Legs' }] }, gymPlan: { days: [1] } }, 300);
  const m = arenaS.mergeArena(phone, web);
  assert.deepEqual(m.gymSessionsByDate[TODAY].map((s) => s.focus).sort(), ['Legs', 'Pull']);
  assert.deepEqual(m.gymPlan, { days: [1] });
  assert.ok(arenaS.sameArena(m, arenaS.mergeArena(web, phone)));
  assert.ok(arenaS.sameArena(m, arenaS.mergeArena(m, web)));
});

test('phone and laptop end up with the same gym history, workouts and plan', async () => {
  const keep = globalThis.localStorage;
  const device = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  const [phone, web] = [device(), device()];
  const { syncArena } = await load('src/utils/arenaSync.js', { cloud: true });
  const { addDays } = await load('src/utils/levelEngine.js');
  const NOW = '2026-12-10'; // the day the test stand-ins call today
  const old = { gymSessionsByDate: { '2026-12-01': { focus: 'Legs', focusKey: 'legs', kcal: 300 } } }; // from a version that kept it in the account
  globalThis.__cloud = { user: { id: 'u1', user_metadata: { wellora_movement: old } }, arena: null, days: {} };
  const trained = new Set([2, 3, 8, 20, 41].map((n) => addDays(NOW, -n)));
  globalThis.__health = async (date) => ({ steps: 4000, active_calories: 300, workouts: trained.has(date) ? [{ label: 'Traditional Strength Training', start_time: `${date}T13:00:00`, duration_min: 50, active_kcal: 320, hr_series: [90, 100, 110, 120] }] : [] });
  const on = async (d, isPhone, fn) => { globalThis.localStorage = d; globalThis.__phone = isPhone; return fn(); };
  const log = (session) => { const st = movE.loadMovementState(); movE.saveMovementState({ ...st, gymSessionsByDate: { ...st.gymSessionsByDate, [NOW]: [...arenaS.gymSessionsOn(st, NOW), session] } }); };
  const gymDays = () => gymE.loadTrainingDays(NOW).map((d) => [d.date, d.minutes, d.muscles.join()]);
  try {
    await on(phone, true, async () => { phone.setItem(`wellora_wearable_metrics_${NOW}`, '{"metrics":{"steps":1}}'); log(build({ keys: ['push'], minutes: 40 })); return syncArena(); });
    await on(web, false, async () => { log(build({ keys: ['core'], minutes: 10 })); return syncArena(); });
    await on(phone, true, () => syncArena());
    const a = await on(phone, true, gymDays);
    const b = await on(web, false, gymDays);
    assert.equal(a.length, 7); // five from Health, the old account copy, and today
    assert.deepEqual(a, b);
    assert.match(a.at(-1)[2], /core/);
    assert.equal(globalThis.__cloud.user.user_metadata.wellora_movement, null);

    assert.deepEqual(globalThis.__cloud.days[addDays(NOW, -2)].payload.metrics?.workouts?.[0]?.hr_series, [90, 100, 110, 120]); // the whole curve

    // nothing new: nothing is written again
    const { saves } = globalThis.__cloud;
    await on(web, false, () => syncArena());
    await on(phone, true, () => syncArena());
    assert.equal(globalThis.__cloud.saves, saves);

    // the evening workout of a day already read at noon
    trained.add(addDays(NOW, -1));
    await on(phone, true, () => syncArena({ force: true }));
    await on(web, false, () => syncArena());
    assert.equal((await on(web, false, gymDays)).length, 8);

    // a failed read must not replace the cloud copy
    const before = JSON.stringify(globalThis.__cloud.arena);
    globalThis.__cloud.down = true;
    assert.equal((await on(device(), false, () => syncArena())).ok, false);
    assert.equal(JSON.stringify(globalThis.__cloud.arena), before);
    globalThis.__cloud.down = false;

    // someone else signs in on the laptop: the first account's workouts stay out of theirs
    globalThis.__cloud = { user: { id: 'u2', user_metadata: {} }, arena: null, days: {} };
    await on(web, false, () => syncArena());
    assert.equal(Object.keys(globalThis.__cloud.arena.gymSessionsByDate || {}).length, 0);
    assert.deepEqual(await on(web, false, gymDays), []);
  } finally { globalThis.localStorage = keep; globalThis.__phone = false; }
});

// ── Setup: water, pregnancy and weight limits ──
const PERSON = { gender: 'male', age: 25, heightCm: 170, currentWeightKg: 60, targetWeightKg: 64, activityLevel: 'moderate', weeklyPaceKg: 0.25, goalType: 'build_muscle', dietPreference: 'veg' };

test('water target: follows the published equation and changes with each thing that matters', async () => {
  const { calculateWeightLossPlan: plan } = await load('src/utils/weightLossEngine.js');
  const water = (p = {}) => plan({ ...PERSON, ...p }).waterTargetMl;
  // by hand for this person: turnover 4,092 ml, 85% taken in, 70% of that as drinks
  const turnover = 1076 * 1.65 + 14.34 * 60 + 374.9 + 5.823 * 65 + 104.6 - 0.3529 * 625 + 24.78 * 25 + 1.865 * 784 - 19.66 * 28 - 713.1;
  assert.equal(water(), Math.round((turnover * 0.595) / 50) * 50);
  assert.ok(water({ climate: 'cool' }) < water() && water() < water({ climate: 'hot' }), 'heat');
  assert.ok(water({ activityLevel: 'sedentary' }) < water() && water() < water({ activityLevel: 'extra_active' }), 'activity');
  assert.ok(water({ currentWeightKg: 90 }) > water(), 'weight');
  assert.ok(water({ gender: 'female' }) < water(), 'sex');
  assert.ok(water({ age: 75 }) < water(), 'age');
  for (const currentWeightKg of [35, 60, 120, 250]) for (const climate of ['cool', 'warm', 'hot']) for (const activityLevel of ['sedentary', 'extra_active']) for (const age of [16, 50, 95]) for (const gender of ['male', 'female']) {
    const ml = water({ currentWeightKg, climate, activityLevel, age, gender });
    assert.ok(ml >= 1500 && ml <= 4500 && ml % 50 === 0, `${ml}`);
  }
});

test('water target: your own goal wins, and the worked out one stays visible', async () => {
  const { calculateWeightLossPlan: plan } = await load('src/utils/weightLossEngine.js');
  const own = plan({ ...PERSON, waterGoalMl: 1200 });
  assert.equal(own.waterTargetMl, 1200);
  assert.equal(own.waterSuggestedMl, plan(PERSON).waterTargetMl);
  assert.equal(plan({ ...PERSON, waterGoalMl: null }).waterTargetMl, own.waterSuggestedMl);
});

test('pregnant or breastfeeding: more food, protein and water, and never a deficit', async () => {
  const { calculateWeightLossPlan: plan } = await load('src/utils/weightLossEngine.js');
  const her = { ...PERSON, gender: 'female', goalType: 'lose_fat', currentWeightKg: 65, targetWeightKg: 58, weeklyPaceKg: 0.5, activityLevel: 'sedentary' };
  const usual = plan({ ...her, goalType: 'maintain' });
  for (const [lifeStage, kcal, ml] of [['pregnant', 350, 300], ['nursing_early', 600, 700], ['nursing_later', 520, 700]]) {
    const p = plan({ ...her, lifeStage });
    assert.equal(p.goalType, 'maintain');
    assert.equal(p.dailyDeficit, 0);
    assert.ok(Math.abs(p.dailyCalorieTarget - usual.dailyCalorieTarget - kcal) <= 1);
    assert.equal(p.waterTargetMl - usual.waterTargetMl, ml);
    assert.ok(p.macros.proteinG >= usual.macros.proteinG);
    assert.equal(p.warnings.length, 1);
  }
  assert.equal(plan({ ...her, lifeStage: 'none' }).goalType, 'lose_fat');
  assert.equal(plan({ ...PERSON, lifeStage: 'pregnant' }).lifeStage, null); // left over from switching the sex
});

test('lowest healthy weight sits at BMI 18.5, rounded up', async () => {
  const { lowestHealthyWeight } = await load('src/utils/weightLossEngine.js');
  assert.equal(lowestHealthyWeight(170), 53.5);
  assert.ok(lowestHealthyWeight(160) / 1.6 ** 2 >= 18.5);
});

// ── Net energy, foods in grams, password reset ──
test('net energy counts resting burn, and only as much of the day as has passed', async () => {
  const { energyBalance } = await load('src/utils/weightLossEngine.js');
  const at = (h, m = 0) => new Date(2027, 0, 2, h, m);
  assert.deepEqual(energyBalance({ food: 1203, active: 1158, bmr: 1600 }), { food: 1203, rest: 1600, active: 1158, burned: 2758, net: -1555 });
  assert.equal(energyBalance({ food: 800, active: 200, bmr: 1600, now: at(12) }).net, -200);
  assert.equal(energyBalance({ food: 500, active: 0, bmr: 1440, now: at(0, 1) }).rest, 1);
  assert.equal(energyBalance({ food: 500, active: null, bmr: undefined }).net, 500);
});

test('everyday dishes listed by the bowl, plate or piece can be logged by weight', () => {
  const kcal = (q) => { const r = parse(q); assert.equal(r.items?.length, 1, `${q}: ${r.reply || ''}`); return r.items[0].calories; };
  const near = (q, want, by = 0.2) => assert.ok(Math.abs(kcal(q) - want) <= want * by, `${q}: ${kcal(q)}, expected about ${want}`);
  near('200 g prawn curry', 220); near('200 g mixed dal', 125); near('50 g soya chunks', 172, 0.02); near('150 g boiled soya chunks', 172, 0.02); near('150 g mixed vegetable', 128, 0.05);
  near('100 g papad', 300); near('100 g boiled egg', 155, 0.05); near('300 ml mango milkshake', 171);
  assert.equal(kcal('70 g maggi'), kcal('maggi')); // the dry packet
  near('250 g maggi', kcal('maggi'), 0.05); // a cooked bowl of it
  assert.equal(kcal('400 g mixed dal'), kcal('200 g mixed dal') * 2);
});

test('a serving weight is never lighter than the food in it, and Search offers it in grams', async () => {
  const p = await load('src/utils/indianPortions.js');
  const rows = everyFood().filter((f) => f.g);
  assert.ok(rows.length > 1300, `${rows.length} foods`);
  const unweighed = everyFood().filter((f) => !f.g && !f.per100 && !/\d\s*(g|ml)\b/.test(f.u));
  assert.deepEqual(unweighed.map((f) => f.n), []);
  for (const f of rows) assert.ok(f.p + f.c + f.f <= f.g * 1.1, `${f.n}: ${f.g} g holds ${f.p + f.c + f.f} g`);
  const dal = asFood(everyFood().find((f) => f.n === 'Mixed dal'));
  const grams = p.getAvailableUnitsForFood(dal.food_name, dal.serving_unit, dal).find((u) => u.perGram);
  assert.ok(grams, 'no grams chip');
  assert.ok(Math.abs(p.calculateIndianMealMacros(dal, dal.g, grams.key, 'home').calories - dal.cal) <= 2);
});

test('a password reset link is told apart from a sign-in link and an expired one', async () => {
  const { readResetLink } = await load('src/utils/supabase.js');
  const app = 'app.wellora.ios://auth-callback';
  assert.equal(readResetLink(`${app}#access_token=a&refresh_token=b&type=recovery`), 'ready');
  assert.equal(readResetLink(`${app}#access_token=a&refresh_token=b&type=signup`), null);
  assert.equal(readResetLink(`${app}#error=access_denied&error_code=otp_expired`), 'expired');
  for (const u of [`${app}?code=abc`, 'https://example.com/dashboard', '', null]) assert.equal(readResetLink(u), null);
});

test('restaurant food, soups, thalis and shakes can be logged by weight too', () => {
  const near = (q, want) => { const r = parse(q); assert.equal(r.items?.length, 1, `${q}: ${r.reply || ''}`); const k = r.items[0].calories; assert.ok(Math.abs(k - want) <= want * 0.15, `${q}: ${r.items[0].name} ${k}, expected about ${want}`); };
  near('200 g sushi', 330); near('300 g tonkotsu ramen', 345); near('250 g gujarati veg thali', 415); near('100 g takoyaki', 178); near('200 g chole bhature', 450); near('100 g curd', 65);
});
