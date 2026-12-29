/**
 * Dynamic meal suggestions, built on the device from the food database.
 *
 * A curated library of everyday foods (looked up in the database for real numbers) is combined
 * into meals, scored against what the user has left today, the meal they asked about and the style
 * they asked for ("healthy", "high protein", "vegetarian", "under 400 calories"...), and the best
 * few different meals are returned. No AI, no hardcoded meals: only building blocks.
 *
 * Pure module: the food lookup is passed in, so it can be tested without the app.
 */

// role: protein | carb | dish | side | fruit | drink. diet: veg | egg | vegan | nonveg. qty: portions to try.
// tags: healthy light highprotein fibre quick south north indulgent sweet
const LIB = [
  // proteins
  { q: 'Boiled Egg', pairs: ['bread'], say: 'boiled egg', role: 'protein', slots: ['breakfast', 'snack', 'lunch', 'dinner'], diet: 'egg', tags: ['healthy', 'highprotein', 'quick'], qty: [2, 3] },
  { q: 'omelet', pairs: ['bread'], say: 'omelet', role: 'protein', slots: ['breakfast', 'lunch', 'dinner'], diet: 'egg', tags: ['highprotein', 'quick'], qty: [2, 3] },
  { q: 'scrambled eggs', pairs: ['bread'], say: 'scrambled eggs', role: 'protein', slots: ['breakfast', 'dinner'], diet: 'egg', tags: ['highprotein', 'quick'], qty: [2, 3] },
  { q: 'Paneer Tikka (Tandoori, 6 cubes)', pairs: ['roti', 'rice'], say: 'paneer tikka', role: 'protein', slots: ['lunch', 'dinner', 'snack'], diet: 'veg', tags: ['highprotein', 'north'], qty: [1] },
  { q: 'Palak Paneer (Home style)', pairs: ['roti', 'rice'], say: 'palak paneer home style', role: 'protein', slots: ['lunch', 'dinner'], diet: 'veg', tags: ['highprotein', 'healthy', 'north'], qty: [1, 2] },
  { q: 'Matar Paneer', pairs: ['roti', 'rice'], say: 'matar paneer', role: 'protein', slots: ['lunch', 'dinner'], diet: 'veg', tags: ['highprotein', 'north'], qty: [1] },
  { q: 'Kadai Paneer', pairs: ['roti', 'rice'], say: 'kadai paneer', role: 'protein', slots: ['lunch', 'dinner'], diet: 'veg', tags: ['highprotein', 'north'], qty: [1] },
  { q: 'Chicken Breast (Grilled, 100g)', pairs: ['roti', 'rice'], say: 'grilled chicken breast', role: 'protein', slots: ['lunch', 'dinner'], diet: 'nonveg', tags: ['healthy', 'highprotein', 'light'], qty: [1, 1.5, 2] },
  { q: 'Chicken Tikka (Tandoori, 6 pcs)', pairs: ['roti', 'rice'], say: 'chicken tikka', role: 'protein', slots: ['lunch', 'dinner', 'snack'], diet: 'nonveg', tags: ['highprotein', 'north'], qty: [1] },
  { q: 'Tandoori Chicken (Half)', pairs: ['roti', 'rice'], say: 'tandoori chicken half', role: 'protein', slots: ['lunch', 'dinner'], diet: 'nonveg', tags: ['highprotein', 'north'], qty: [1] },
  { q: 'Fish curry (Machli curry)', pairs: ['roti', 'rice'], say: 'fish curry', role: 'protein', slots: ['lunch', 'dinner'], diet: 'nonveg', tags: ['healthy', 'highprotein'], qty: [1] },
  { q: 'Egg Curry (2 eggs with gravy)', pairs: ['roti', 'rice'], say: 'egg curry', role: 'protein', slots: ['lunch', 'dinner'], diet: 'egg', tags: ['highprotein'], qty: [1] },
  { q: 'Chicken curry', pairs: ['roti', 'rice'], say: 'chicken curry', role: 'protein', slots: ['lunch', 'dinner'], diet: 'nonveg', tags: ['highprotein'], qty: [1] },
  { q: 'Dal Tadka (Restaurant)', pairs: ['roti', 'rice'], say: 'dal tadka', role: 'protein', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'fibre'], qty: [1] },
  { q: 'Rajma Masala', pairs: ['roti', 'rice'], say: 'rajma masala', role: 'protein', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'fibre', 'north'], qty: [1, 2] },
  { q: 'Chole Masala', pairs: ['roti', 'rice'], say: 'chole masala', role: 'protein', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['fibre', 'north'], qty: [1, 2] },
  { q: 'Sambar', pairs: ['rice', 'tiffin'], say: 'sambar', role: 'protein', slots: ['breakfast', 'lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'south', 'fibre'], qty: [1, 2] },
  { q: 'greek yogurt', say: 'greek yogurt', role: 'protein', slots: ['breakfast', 'snack', 'lunch'], diet: 'veg', tags: ['healthy', 'highprotein', 'light', 'quick'], qty: [1, 2] },
  { q: 'yogurt', say: 'yogurt', role: 'protein', slots: ['breakfast', 'snack', 'lunch', 'dinner'], diet: 'veg', tags: ['healthy', 'light', 'quick'], qty: [1, 2] },
  { q: 'Sprouts Salad', say: 'sprouts salad', role: 'protein', slots: ['breakfast', 'snack', 'lunch'], diet: 'vegan', tags: ['healthy', 'light', 'fibre', 'highprotein'], qty: [1] },
  { q: 'Tofu Stir Fry', pairs: ['roti', 'rice'], say: 'tofu stir fry', role: 'protein', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'highprotein', 'light'], qty: [1] },
  { q: 'Protein Shake (1 Scoop Whey in Water)', say: 'protein shake', role: 'protein', slots: ['breakfast', 'snack'], diet: 'veg', tags: ['highprotein', 'quick'], qty: [1] },
  // carbs
  { q: 'Chapati/Roti', grp: 'roti', say: 'chapati', role: 'carb', slots: ['breakfast', 'lunch', 'dinner'], diet: 'vegan', tags: ['healthy'], qty: [2, 3] },
  { q: 'brown rice cooked', grp: 'rice', say: 'brown rice cooked', role: 'carb', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'fibre'], qty: [1] },
  { q: 'Cooked White Rice', grp: 'rice', say: 'white rice', role: 'carb', slots: ['lunch', 'dinner'], diet: 'vegan', tags: [], qty: [1] },
  { q: 'Steamed Idli', grp: 'tiffin', say: 'idli', role: 'carb', slots: ['breakfast', 'dinner'], diet: 'vegan', tags: ['healthy', 'light', 'south'], qty: [2, 3, 4] },
  { q: 'Plain Dosa', grp: 'tiffin', say: 'plain dosa', role: 'carb', slots: ['breakfast', 'dinner'], diet: 'vegan', tags: ['south'], qty: [1, 2] },
  { q: 'whole wheat bread', say: 'whole wheat bread', grp: 'bread', role: 'carb', slots: ['breakfast', 'snack'], diet: 'vegan', tags: ['healthy', 'quick'], qty: [1, 2] },
  { q: 'Ragi Roti', grp: 'roti', say: 'ragi roti', role: 'carb', slots: ['breakfast', 'lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'fibre'], qty: [1, 2] },
  // dishes
  { q: 'Poha (with peanuts & onions)', say: 'poha', role: 'dish', slots: ['breakfast', 'snack'], diet: 'vegan', tags: ['light', 'quick'], qty: [1] },
  { q: 'Upma', say: 'upma', role: 'dish', slots: ['breakfast'], diet: 'vegan', tags: ['light', 'south'], qty: [1] },
  { q: 'Idli Sambar (2 idli)', say: 'idli sambar', role: 'dish', slots: ['breakfast', 'dinner'], diet: 'vegan', tags: ['healthy', 'light', 'south'], qty: [1, 1.5] },
  { q: 'Masala Dosa', say: 'masala dosa', role: 'dish', slots: ['breakfast', 'dinner'], diet: 'vegan', tags: ['south'], qty: [1] },
  { q: 'Moong Dal Chilla', say: 'moong dal chilla', role: 'dish', slots: ['breakfast', 'dinner', 'snack'], diet: 'vegan', tags: ['healthy', 'highprotein', 'fibre'], qty: [1, 1.5] },
  { q: 'Besan Chilla', say: 'besan chilla', role: 'dish', slots: ['breakfast', 'dinner', 'snack'], diet: 'vegan', tags: ['healthy', 'highprotein'], qty: [1, 1.5] },
  { q: 'Paneer Bhurji', say: 'paneer bhurji', role: 'dish', slots: ['breakfast', 'lunch', 'dinner'], diet: 'veg', tags: ['highprotein'], qty: [1] },
  { q: 'Egg Bhurji (2 eggs)', say: 'egg bhurji', role: 'dish', slots: ['breakfast', 'lunch', 'dinner'], diet: 'egg', tags: ['highprotein'], qty: [1] },
  { q: 'Veg Grilled Sandwich', say: 'veg grilled sandwich', role: 'dish', slots: ['breakfast', 'snack'], diet: 'veg', tags: ['quick'], qty: [1] },
  { q: 'Masala Oats', say: 'masala oats', role: 'dish', slots: ['breakfast', 'snack'], diet: 'vegan', tags: ['healthy', 'fibre', 'quick'], qty: [1] },
  { q: 'Overnight Oats', say: 'overnight oats', role: 'dish', slots: ['breakfast', 'snack'], diet: 'veg', tags: ['healthy', 'fibre', 'quick'], qty: [1] },
  { q: 'Vegetable Daliya', say: 'vegetable daliya', role: 'dish', slots: ['breakfast', 'lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'light', 'fibre'], qty: [1] },
  { q: 'Khichdi (Dal Khichdi)', say: 'dal khichdi', role: 'dish', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'light', 'fibre'], qty: [1] },
  { q: 'Curd rice', say: 'curd rice', role: 'dish', slots: ['lunch', 'dinner'], diet: 'veg', tags: ['light', 'south'], qty: [1] },
  { q: 'Rajma Chawal', say: 'rajma chawal', role: 'dish', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['fibre', 'north'], qty: [1] },
  { q: 'Chicken Salad (Grilled)', say: 'grilled chicken salad', role: 'dish', slots: ['lunch', 'dinner'], diet: 'nonveg', tags: ['healthy', 'light', 'highprotein'], qty: [1] },
  { q: 'Grilled Chicken Bowl (Rice & Veggies)', say: 'grilled chicken bowl', role: 'dish', slots: ['lunch', 'dinner'], diet: 'nonveg', tags: ['healthy', 'highprotein', 'fibre'], qty: [1] },
  { q: 'Quinoa Veg Bowl', say: 'quinoa veg bowl', role: 'dish', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'fibre'], qty: [1] },
  { q: 'Veg Pulao', say: 'veg pulao', role: 'dish', slots: ['lunch', 'dinner'], diet: 'vegan', tags: [], qty: [1] },
  { q: 'Chicken Biryani (Hyderabadi style)', say: 'chicken biryani', role: 'dish', slots: ['lunch', 'dinner'], diet: 'nonveg', tags: ['indulgent'], qty: [1] },
  { q: 'Vegetable soup', say: 'vegetable soup', role: 'dish', slots: ['dinner', 'snack', 'lunch'], diet: 'vegan', tags: ['healthy', 'light'], qty: [1] },
  // sides, fruit
  { q: 'cucumber', say: 'cucumber', role: 'side', slots: ['breakfast', 'lunch', 'dinner', 'snack'], diet: 'vegan', tags: ['healthy', 'light', 'fibre'], qty: [1] },
  { q: 'mixed vegetables cooked', say: 'mixed vegetables cooked', role: 'side', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'fibre'], qty: [1] },
  { q: 'Green Salad', say: 'green salad', role: 'side', slots: ['lunch', 'dinner'], diet: 'vegan', tags: ['healthy', 'light', 'fibre'], qty: [1] },
  { q: 'Mint raita', say: 'mint raita', role: 'side', slots: ['lunch', 'dinner'], diet: 'veg', tags: ['light'], qty: [1] },
  { q: 'Banana', say: 'banana', role: 'fruit', slots: ['breakfast', 'snack'], diet: 'vegan', tags: ['healthy', 'quick'], qty: [1] },
  { q: 'Apple', say: 'apple', role: 'fruit', slots: ['breakfast', 'snack'], diet: 'vegan', tags: ['healthy', 'light', 'fibre', 'quick'], qty: [1] },
  { q: 'papaya', say: 'papaya', role: 'fruit', slots: ['breakfast', 'snack'], diet: 'vegan', tags: ['healthy', 'light', 'fibre'], qty: [1] },
  { q: 'Mixed Nuts', say: 'mixed nuts', role: 'fruit', slots: ['breakfast', 'snack'], diet: 'vegan', tags: ['healthy', 'quick'], qty: [1] },
  // drinks
  { q: 'Green Tea (No Sugar)', say: 'green tea', role: 'drink', slots: ['breakfast', 'snack'], diet: 'vegan', tags: ['light'], qty: [1] },
  { q: 'Masala Chaas', say: 'masala chaas', role: 'drink', slots: ['lunch', 'snack'], diet: 'veg', tags: ['light', 'healthy'], qty: [1] },
  { q: 'Filter Coffee (South Indian, with milk & sugar)', say: 'filter coffee', role: 'drink', slots: ['breakfast', 'snack'], diet: 'veg', tags: ['south'], qty: [1] },
];

const SLOT_FRACTION = { breakfast: 0.25, lunch: 0.33, dinner: 0.32, snack: 0.12 };
const DIET_RANK = { vegan: 0, veg: 1, egg: 2, nonveg: 3 };
const SLOT_LABEL = { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'a snack' };

// Items already suggested recently, so asking again gives different meals
let recentlyShown = [];

/** Is this message asking for meal ideas? (shared by the chat router and the question layer) */
export function isSuggestionRequest(raw) {
  const t = raw.toLowerCase();
  return /\b(?:suggest(?:ion)?s?|recommend(?:ation)?s?|ideas?|options)\b/.test(t)
    || /\b(?:what|which|any)\b.{0,45}\b(?:can|could|should|shall|do|to)\s+(?:i\s+)?(?:eat|have|cook|make|order|try)\b/.test(t)
    || /\b(?:what|which)\b.{0,30}\b(?:breakfast|lunch|dinner|snack|meal|food)s?\b.{0,25}\b(?:can|should|could|shall)\b/.test(t)
    || /\b(?:i\s+am|i'?m|feeling)\s+(?:so\s+|really\s+|very\s+)?(?:hungry|starving|peckish)\b/.test(t)
    || /\bsomething\s+(?:healthy|light|quick|sweet|to\s+eat|filling)\b/.test(t)
    || /\b(?:good|best|healthy|light|quick|easy|high[\s-]?protein|low[\s-]?cal(?:orie)?|veg(?:etarian)?|vegan)\s+(?:breakfast|lunch|dinner|snack|meal)s?\b.{0,30}\?/.test(t)
    || /\b(?:meal|food|snack)\s+(?:plan|for\s+(?:today|tonight))\b/.test(t);
}

export function slotFromText(text, hour) {
  if (/\b(?:breakfast|brunch|morning)\b/.test(text)) return 'breakfast';
  if (/\blunch\b/.test(text)) return 'lunch';
  if (/\b(?:dinner|supper|night|tonight)\b/.test(text)) return 'dinner';
  if (/\b(?:snack|snacks|munch|nibble|evening)\b/.test(text)) return 'snack';
  return hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 18 ? 'snack' : 'dinner';
}

/** What the user asked for, beyond the meal itself. */
export function parseSuggestionRequest(text, profile) {
  const t = text.toLowerCase();
  const req = { tags: [], diet: null, maxKcal: null, minProtein: null, labels: [] };
  const add = (tag, label) => { if (!req.tags.includes(tag)) { req.tags.push(tag); req.labels.push(label); } };
  if (/\bhealth(?:y|ier)\b|\bnutritious\b|\bclean\b/.test(t)) add('healthy', 'healthy');
  if (/\blight\b|\blow[\s-]?cal(?:orie)?s?\b|\bfewer calories\b|\bdiet\b/.test(t)) add('light', 'light');
  if (/\bhigh[\s-]?protein\b|\bprotein[\s-]?(?:rich|heavy|packed)\b|\bmore protein\b|\bprotein\b.*\b(?:meal|food|ideas|options)\b/.test(t)) add('highprotein', 'high protein');
  if (/\bhigh[\s-]?fib(?:re|er)\b|\bfib(?:re|er)\b/.test(t)) add('fibre', 'high fibre');
  if (/\bquick\b|\beasy\b|\bfast\b|\bsimple\b|\bno[\s-]?cook\b/.test(t)) add('quick', 'quick');
  if (/\bsouth\s+indian\b/.test(t)) add('south', 'South Indian');
  if (/\bnorth\s+indian\b/.test(t)) add('north', 'North Indian');
  if (/\bvegan\b/.test(t)) req.diet = 'vegan';
  else if (/\bnon[\s-]?veg\b|\bchicken\b|\bmeat\b|\bfish\b/.test(t)) req.diet = 'nonveg-ok';
  else if (/\bveg(?:etarian)?\b|\bveggie\b/.test(t)) req.diet = 'veg';
  else if (/\begg(?:s|etarian)?\b/.test(t)) req.diet = 'egg';
  if (!req.diet) {
    const pref = String(profile?.dietPreference || '').toLowerCase();
    if (/vegan/.test(pref)) req.diet = 'vegan';
    else if (/^veg|vegetarian/.test(pref) && !/non/.test(pref)) req.diet = 'veg';
    else if (/egg/.test(pref)) req.diet = 'egg';
  }
  if (req.diet) req.labels.push(req.diet === 'nonveg-ok' ? 'non-veg' : req.diet === 'veg' ? 'vegetarian' : req.diet);
  const cap = t.match(/\b(?:under|below|less\s+than|within|max(?:imum)?|upto|up\s+to|around|about)\s+(\d{2,4})\s*(?:kcal|cal(?:orie)?s?)?\b/);
  if (cap && parseInt(cap[1], 10) >= 80 && parseInt(cap[1], 10) <= 1500 && /kcal|cal|under|below|less|within|max|upto|up\s+to/.test(cap[0])) { req.maxKcal = parseInt(cap[1], 10); req.labels.push(`under ${req.maxKcal} kcal`); }
  const kc = t.match(/\b(\d{2,4})\s*(?:kcal|calories?)\b/);
  if (!req.maxKcal && kc) { const v = parseInt(kc[1], 10); if (v >= 80 && v <= 1500) { req.maxKcal = v; req.labels.push(`about ${v} kcal`); } }
  const pr = t.match(/\b(?:at\s+least|over|above|min(?:imum)?|more\s+than)\s+(\d{1,3})\s*g?\s*(?:of\s+)?protein\b|\b(\d{1,3})\s*g\s+(?:of\s+)?protein\b/);
  if (pr) { const v = parseInt(pr[1] || pr[2], 10); if (v >= 5 && v <= 120) { req.minProtein = v; req.labels.push(`${v} g+ protein`); } }
  return req;
}

function dietAllowed(itemDiet, reqDiet) {
  if (!reqDiet || reqDiet === 'nonveg-ok') return true;
  return DIET_RANK[itemDiet] <= DIET_RANK[reqDiet];
}

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

const titleOf = (name) => name.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().replace(/\b([a-z])/g, (c) => c.toUpperCase());

/**
 * Suggest up to `count` meals.
 * input: { text, hour, remaining: { kcal, protein, fibre }, dailyTarget, eatenNames, profile, getFood, seed, count }
 */
export function suggestMeals(input) {
  const { text = '', hour = 12, remaining, dailyTarget = 2000, eatenNames = [], profile, getFood, seed = '', count = 3 } = input;
  const slot = slotFromText(text.toLowerCase(), hour);
  const req = parseSuggestionRequest(text, profile);
  const remK = Math.max(0, remaining.kcal);
  const remP = Math.max(0, remaining.protein);

  let budget = Math.min(remK, SLOT_FRACTION[slot] * dailyTarget);
  if (slot === 'dinner') budget = Math.min(remK, 0.4 * dailyTarget);
  if (req.tags.includes('light')) budget *= 0.75;
  if (req.maxKcal) budget = Math.min(budget || req.maxKcal, req.maxKcal);
  const dayIsFull = remK < 120;
  if (dayIsFull) budget = Math.max(60, remK);
  const proteinGoal = req.minProtein ?? Math.max(8, remK > 0 ? remP * Math.min(1, budget / remK) : 10);

  // Resolve the library against the database once
  const pool = [];
  for (const it of LIB) {
    if (!it.slots.includes(slot) && !(slot === 'snack' && it.role === 'drink')) continue;
    if (!dietAllowed(it.diet, req.diet)) continue;
    const f = getFood(it.q);
    if (!f) continue;
    for (const qty of it.qty) {
      pool.push({
        lib: it, qty, name: f.n || f.name,
        kcal: (f.cal || 0) * qty, p: (f.p || 0) * qty, c: (f.c || 0) * qty, fat: (f.f || 0) * qty, fb: (f.fb || 0) * qty,
        unit: f.u || f.unit || 'serving',
      });
    }
  }
  const by = (role) => pool.filter((x) => x.lib.role === role);
  const mains = [...by('protein'), ...by('dish')];
  const carbs = by('carb');
  const extras = [...by('side'), ...by('fruit')];
  const drinks = by('drink');

  const combos = [];
  const push = (items) => combos.push(items);
  for (const m of mains) {
    push([m]);
    if (m.lib.role === 'dish') {
      for (const e of extras) if (e.lib.role !== 'side' || slot !== 'breakfast') push([m, e]);
      for (const d of drinks) push([m, d]);
      continue;
    }
    for (const c of carbs) {
      if (!(m.lib.pairs || []).includes(c.lib.grp)) continue;
      push([m, c]);
      for (const e of extras) push([m, c, e]);
    }
    for (const e of extras) push([m, e]);
    for (const d of drinks) push([m, d]);
  }
  // Snack-sized fruit / drink-only ideas
  for (const e of extras) push([e]);

  const eatenSet = new Set(eatenNames.map((n) => String(n).toLowerCase()));
  const wantsLight = req.tags.includes('light');
  const scored = [];
  for (const items of combos) {
    const kcal = items.reduce((a, i) => a + i.kcal, 0);
    const p = items.reduce((a, i) => a + i.p, 0);
    const fb = items.reduce((a, i) => a + i.fb, 0);
    if (kcal < Math.min(60, budget * 0.4)) continue;
    if (kcal > budget * 1.2 + 20) continue;
    if (req.maxKcal && kcal > req.maxKcal * 1.05) continue;
    if (req.minProtein && p < req.minProtein * 0.9) continue;
    // a main-less combo (fruit only) is only for snacks
    if (!items.some((i) => ['protein', 'dish'].includes(i.lib.role)) && slot !== 'snack') continue;

    let score = 0;
    score -= Math.abs(kcal - budget) / Math.max(1, budget);
    const pRatio = p / Math.max(1, proteinGoal);
    score += pRatio >= 1 ? 0.55 + Math.min(0.2, (pRatio - 1) * 0.2) : pRatio * 0.55 - 0.1;
    score += Math.min(fb / 8, 1) * 0.15;
    const tagSet = new Set(items.flatMap((i) => i.lib.tags));
    for (const tg of req.tags) {
      if (tg === 'light') continue;
      const share = items.filter((i) => i.lib.tags.includes(tg)).length / items.length;
      score += share * 0.45;
    }
    if (wantsLight) score += (tagSet.has('light') ? 0.2 : 0) - Math.max(0, (kcal - budget) / budget);
    if (req.tags.includes('healthy') && items.some((i) => i.lib.tags.includes('indulgent'))) score -= 0.5;
    if (profile?.goalType === 'lose_fat') score += (p / Math.max(1, kcal)) * 2; // protein per calorie
    if (items.some((i) => eatenSet.has(i.name.toLowerCase()))) score -= 0.3;
    const key = items.map((i) => i.lib.q).join('+');
    if (recentlyShown.includes(key) || items.some((i) => recentlyShown.includes(i.lib.q))) score -= 0.25;
    score += hash(seed + key) * 0.12; // gentle variety
    scored.push({ items, kcal, p, fb, score });
  }
  scored.sort((a, b) => b.score - a.score);

  // Different meals: no shared main
  const chosen = [];
  const usedMains = new Set();
  for (const s of scored) {
    const main = s.items[0].lib.q;
    if (usedMains.has(main)) continue;
    usedMains.add(main);
    chosen.push(s);
    if (chosen.length >= count) break;
  }
  if (!dayIsFull) {
    recentlyShown = [...chosen.map((c) => c.items.map((i) => i.lib.q).join('+')), ...chosen.flatMap((c) => c.items.map((i) => i.lib.q)), ...recentlyShown].slice(0, 24);
  }

  const suggestions = chosen.map((s) => {
    const parts = s.items.map((i) => `${i.qty} ${i.lib.say}`);
    const label = (i) => `${i.qty !== 1 ? i.qty + ' × ' : ''}${titleOf(i.name)}${/\d\s*g\b|katori|bowl|plate|piece|cup|glass/i.test(i.unit) && !/\(/.test(i.name) ? ' (' + i.unit.replace(/^1\s+/, '') + ')' : ''}`;
    const nm = (i) => `${Number.isInteger(i.qty) && i.qty > 1 ? i.qty + ' ' : ''}${titleOf(i.lib.say).replace(/ Cooked$/, '')}`;
    const title = s.items.map(nm).join(' + ');
    const protPct = Math.round((s.p / Math.max(1, remP)) * 100);
    return {
      title,
      description: s.items.map(label).join(', '),
      calories: Math.round(s.kcal),
      protein: Math.round(s.p),
      carbs: Math.round(s.items.reduce((a, i) => a + i.c, 0)),
      fats: Math.round(s.items.reduce((a, i) => a + i.fat, 0)),
      fibre: Math.round(s.fb * 10) / 10,
      query: parts.join(', '),
      reason: remP > 0 ? `${Math.round(s.p)} g protein, about ${protPct}% of what you have left today` : `${Math.round(s.p)} g protein`,
    };
  });

  return { slot, slotLabel: SLOT_LABEL[slot], budget: Math.round(budget), proteinGoal: Math.round(proteinGoal), request: req, dayIsFull, suggestions };
}
