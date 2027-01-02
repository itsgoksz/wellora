/**
 * orderMatcher.js
 *
 * Matches parsed order items (orderParser.js) to foods in the Wellora database, and falls back to a
 * clearly-labelled dish-type estimate when nothing matches well. Estimates are never presented as verified.
 */
import { searchFoodsUnified } from './foodSearch';

const STOP = new Set(['the', 'a', 'an', 'with', 'and', 'of', 'in', 'style', 'special', 'combo', 'meal', 'french', 'pizza', 'pan']);

const norm = (s) => (s || '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const tokens = (s) => norm(s).split(' ').filter((t) => t && !STOP.has(t)).map((t) => (t.length > 3 ? t.replace(/(es|s)$/, '') : t));

export const isOfficial = (c) => Boolean(c?.official) || c?.source === 'official_chain';

function isPer100(c) {
  return /^\s*100\s*(g|ml)\s*$/i.test(c.serving_unit || '');
}

export function baseScore(itemName, c, restaurant = '') {
  const ct0 = tokens(`${c.food_name || ''} ${c.brand || ''}`);
  // "McVeggie Burger" should match "McVeggie": a generic noun missing from the candidate isn't a mismatch
  const it = tokens(itemName).filter((t, _, all) => !(['burger', 'sandwich'].includes(t) && all.length > 1 && !ct0.includes(t)));
  const ct = tokens(`${c.food_name || ''} ${c.brand || ''}`);
  if (!it.length || !ct.length) return 0;
  const cset = new Set(ct);
  const hit = it.filter((t) => cset.has(t)).length;
  const coverage = hit / it.length;
  const rset = new Set(tokens(restaurant));
  const nameTokens = new Set(tokens(c.food_name).filter((t) => !rset.has(t))); // the chain's own name isn't part of the dish
  const precision = it.filter((t) => nameTokens.has(t)).length / Math.max(nameTokens.size, 1);
  return 0.7 * coverage + 0.3 * Math.min(precision, 1);
}

export function scoreCandidate(itemName, restaurant, c) {
  let score = baseScore(itemName, c, restaurant);
  if (!score) return 0;
  const cset = new Set(tokens(`${c.food_name || ''} ${c.brand || ''}`));
  const rt = tokens(restaurant).filter((t) => t.length > 2);
  if (rt.length && rt.some((t) => cset.has(t))) score += 0.25;
  if (isOfficial(c)) score += 0.15; // official chain data beats estimates and community entries
  if (isPer100(c)) score -= 0.3; // generic per-100 g rows are a poor stand-in for a restaurant portion
  return score;
}

// Typical restaurant/delivery portions. [pattern, kcal, protein, carbs, fat, fibre, label]
const ARCHETYPES = [
  [/biryani|pulao|fried rice|rice bowl|burrito bowl/, 650, 22, 85, 24, 3, 'Rice dish'],
  [/burrito|wrap|roll|frankie|shawarma|kathi/, 520, 22, 58, 23, 4, 'Wrap / roll'],
  [/double.*burger|smash|zinger|whopper|big mac|maharaja/, 650, 32, 48, 36, 3, 'Large burger'],
  [/hot ?dog|atomic dog|corn dog/, 430, 15, 38, 24, 2, 'Hot dog'],
  [/burger|slider|mcaloo|mcveggie|tikki/, 420, 17, 45, 19, 3, 'Burger'],
  [/pizza/, 290, 12, 35, 11, 2, 'Pizza (per slice-pair serving)'],
  [/fries|wedges|nuggets|popcorn|onion rings/, 380, 5, 48, 19, 4, 'Fried side'],
  [/momo/, 300, 12, 38, 10, 2, 'Momos (6 pcs)'],
  [/noodle|hakka|chowmein|pasta|ramen|spaghetti/, 520, 15, 80, 15, 4, 'Noodles / pasta'],
  [/shake|milkshake|thick|smoothie|frappe|frappuccino/, 420, 9, 62, 15, 1, 'Shake'],
  [/coke|pepsi|sprite|thums|fanta|limca|soda|cola|soft drink/, 140, 0, 35, 0, 0, 'Soft drink'],
  [/coffee|latte|cappuccino|mocha|tea|chai/, 150, 5, 18, 6, 0, 'Hot beverage'],
  [/ice cream|churro|sundae|brownie|cake|pastry|dessert|gulab|rasmalai|cookie|donut/, 380, 6, 52, 17, 1, 'Dessert'],
  [/salad|bowl/, 320, 18, 28, 14, 6, 'Salad / bowl'],
  [/paneer|dal|curry|masala|butter chicken|gravy|kadai|korma/, 430, 18, 20, 30, 4, 'Curry'],
  [/chicken|tikka|kebab|tandoori|grill|wings|fish|prawn/, 360, 32, 10, 20, 1, 'Non-veg starter'],
  [/naan|roti|paratha|kulcha|bread|garlic bread|toast/, 260, 7, 40, 8, 2, 'Bread'],
  [/sandwich|sub\b|panini|toastie/, 400, 18, 48, 14, 4, 'Sandwich'],
  [/dosa|idli|vada|uttapam|upma|pongal/, 330, 8, 52, 10, 4, 'South Indian'],
];
// Match at word starts only: "chocolate" contains "cola", "steak" contains "tea".
ARCHETYPES.forEach((a) => { a[0] = new RegExp(`\\b(?:${a[0].source})`); });
const FALLBACK = [450, 15, 52, 20, 3, 'Restaurant dish'];

export function estimateItem(name, restaurant = '') {
  const n = norm(name);
  const hit = ARCHETYPES.find((a) => a[0].test(n)) || [null, ...FALLBACK];
  const [, cal, p, c, f, fb, label] = hit;
  return { food_name: restaurant ? `${name} · ${restaurant}` : name, brand: restaurant || undefined, calories: cal, protein: p, carbs: c, fats: f, fibre: fb, serving_unit: '1 serving', source: 'estimate', est: true, is_verified: false, basis: label };
}

// Pizza Hut India's sheet gives values per "2 slices". An order is a whole pizza, so scale it up.
// Slices per size in India: Personal 4, Medium 6 (8 in some markets), Large 8.
const SLICES = { personal: 4, medium: 6, large: 8 };

export function toWholePizza(c) {
  if (!c || !/^\s*2 slices/i.test(c.serving_unit || '')) return c;
  const size = /\((personal|medium|large)\)/i.exec(c.food_name || '')?.[1]?.toLowerCase();
  const n = SLICES[size];
  if (!n) return c;
  const k = n / 2;
  const r1 = (v) => Math.round((v || 0) * k * 10) / 10;
  return {
    ...c,
    food_name: c.food_name.replace(/\((personal|medium|large)\)/i, `($1, whole pizza)`),
    serving_unit: `whole pizza (${n} slices)`,
    calories: Math.round((c.calories || 0) * k),
    protein: r1(c.protein), carbs: r1(c.carbs), fats: r1(c.fats), fibre: r1(c.fibre),
  };
}

/** One ordered plate of momos is 6 pieces, though the food is listed by the piece. */
export function toOrderedPlate(c) {
  const plate = c?.bareKey && c.bareKey !== c.baseKey && c.baseGrams ? c.portions?.find((p) => p.key === c.bareKey) : null;
  if (!plate) return c;
  const k = plate.grams / c.baseGrams;
  const r1 = (v) => Math.round((v || 0) * k * 10) / 10;
  return { ...c, serving_unit: plate.label, baseKey: plate.key, baseGrams: plate.grams, calories: Math.round(c.per100 ? (c.per100.cal * plate.grams) / 100 : (c.calories || 0) * k), protein: r1(c.protein), carbs: r1(c.carbs), fats: r1(c.fats), fibre: r1(c.fibre) };
}
const asServed = (c) => toOrderedPlate(toWholePizza(c));
// "[Full Portion]" is not part of the dish, and menus have their own spellings
const dishName = (n) => (n || '').replace(/\[[^\]]*\]/g, ' ').replace(/\btennesee\b/i, 'Tennessee').replace(/\s+/g, ' ').trim();

/** Matches one parsed item. Returns { item, status: 'matched'|'estimated', pick, alternatives }. */
export async function matchOrderItem(item, restaurant) {
  const name = dishName(item.name);
  let results;
  try {
    results = await searchFoodsUnified(name, 16, null, { isolated: true });
    if (restaurant) {
      const more = await searchFoodsUnified(`${restaurant} ${name}`, 16, null, { isolated: true });
      results = [...results, ...more];
    }
  } catch {
    results = [];
  }
  const seen = new Set();
  // a size in the order ("Medium", "Personal") must be matched too, or we'd pick the wrong pizza
  const query = /personal|medium|large|mini|small|regular/i.test(item.variant || '') ? `${name} ${item.variant}` : name;
  const scored = results
    .filter((c) => c?.food_name && !seen.has(c.food_name.toLowerCase()) && seen.add(c.food_name.toLowerCase()))
    .map((c) => ({ c, s: scoreCandidate(query, restaurant, c), b: baseScore(query, c, restaurant) }))
    .sort((a, b) => b.s - a.s);
  const alternatives = scored.filter((x) => x.s >= 0.3).slice(0, 5).map((x) => asServed(x.c));
  if (scored[0] && scored[0].s >= 0.7 && scored[0].b >= 0.88) {
    return { item, status: 'matched', pick: asServed(scored[0].c), alternatives };
  }
  return { item, status: 'estimated', pick: estimateItem(item.name, restaurant), alternatives };
}

export async function matchOrder(parsed) {
  return Promise.all(parsed.items.map((it) => matchOrderItem(it, parsed.restaurant)));
}
