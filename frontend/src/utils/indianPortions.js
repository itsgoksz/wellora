/**
 * indianPortions.js
 * 
 * Standardized Pan-Indian Volumetric Portion Units, Smart Food Classification,
 * and Dynamic Cooking Modifiers.
 */

export const INDIAN_UNITS = [
  // ── 1. COOKED INDIAN CURRIES, DALS & STAPLES ──
  {
    key: 'katori_std',
    label: 'Medium Katori',
    sublabel: 'Standard bowl (200 ml)',
    multiplier: 1.0,
  },
  {
    key: 'katori_small',
    label: 'Small Katori',
    sublabel: 'Small bowl (150 ml)',
    multiplier: 0.75,
  },
  {
    key: 'katori_large',
    label: 'Large Katori / Bowl',
    sublabel: 'Deep bowl (250 ml)',
    multiplier: 1.35,
  },
  {
    key: 'plate',
    label: 'Full Plate / Thali',
    sublabel: 'Full meal plate',
    multiplier: 2.2,
  },

  // ── 2. INDIAN BREADS ──
  {
    key: 'roti_dry',
    label: 'Roti / Phulka',
    sublabel: 'Tawa roti (No ghee)',
    multiplier: 1.0,
    fatOffset: 0,
    calOffset: 0,
  },
  {
    key: 'roti_ghee',
    label: 'Roti with Ghee',
    sublabel: 'Desi ghee smear (+40 kcal)',
    multiplier: 1.0,
    fatOffset: 4.5,
    calOffset: 40,
  },
  {
    key: 'paratha_plain',
    label: 'Plain Paratha',
    sublabel: 'Pan-fried (1 piece)',
    multiplier: 1.5,
    fatOffset: 6,
    calOffset: 75,
  },

  // ── 3. SPREADS, BUTTERS & DIPS (Nutella, Peanut Butter, Jam, Mayo) ──
  {
    key: 'spread_tbsp',
    label: '1 Tablespoon',
    sublabel: '15 ml (~15g)',
    multiplier: 1.0,
  },
  {
    key: 'spread_tsp',
    label: '1 Teaspoon',
    sublabel: '5 ml (~5g)',
    multiplier: 0.33,
  },
  {
    key: 'spread_2tbsp',
    label: '2 Tablespoons',
    sublabel: '30 ml (~30g)',
    multiplier: 2.0,
  },

  // ── 4. SUSHI & ASIAN SPECIALTIES ──
  {
    key: 'sushi_roll_6',
    label: 'Roll (6 pcs)',
    sublabel: 'Standard sushi roll (6 pieces)',
    multiplier: 1.0,
  },
  {
    key: 'sushi_roll_8',
    label: 'Roll (8 pcs)',
    sublabel: 'Large sushi roll (8 pieces)',
    multiplier: 1.33,
  },
  {
    key: 'sushi_half_roll',
    label: 'Half Roll (3-4 pcs)',
    sublabel: '3 to 4 pieces',
    multiplier: 0.5,
  },
  {
    key: 'sushi_pc',
    label: '1 Piece',
    sublabel: 'Single sushi piece',
    multiplier: 0.17,
  },
  {
    key: 'sushi_two_pc',
    label: '2 Pieces (Pair)',
    sublabel: 'Standard 2 pcs nigiri',
    multiplier: 1.0,
  },

  // ── 5. PACKAGED SNACKS & CHIPS (Cornitos, Lays, Biscuits) ──
  {
    key: 'pack_quarter',
    label: '0.25 Pack',
    sublabel: 'Quarter pack (25%)',
    multiplier: 0.25,
  },
  {
    key: 'pack_half',
    label: '0.5 Pack',
    sublabel: 'Half pack (50%)',
    multiplier: 0.5,
  },
  {
    key: 'pack_three_quarters',
    label: '0.75 Pack',
    sublabel: 'Three quarter pack (75%)',
    multiplier: 0.75,
  },
  {
    key: 'pack_full',
    label: '1 Full Pack',
    sublabel: 'Standard full pack',
    multiplier: 1.0,
  },

  // ── 6. BEVERAGES ──
  {
    key: 'standard_cup',
    label: 'Cup / Glass',
    sublabel: 'Standard mug (200 ml)',
    multiplier: 1.0,
  },
  {
    key: 'cutting_glass',
    label: 'Cutting Glass',
    sublabel: 'Tea glass (100 ml)',
    multiplier: 0.55,
  },
  {
    key: 'tall_glass',
    label: 'Tall Glass',
    sublabel: 'Large glass (300 ml)',
    multiplier: 1.5,
  },

  // ── 7. CONDIMENTS (Ghee, Oil, Chutney, Podi) ──
  {
    key: 'tablespoon',
    label: 'Tablespoon',
    sublabel: '15 ml / 1 tbsp',
    multiplier: 0.15,
  },
  {
    key: 'teaspoon',
    label: 'Teaspoon',
    sublabel: '5 ml / 1 tsp',
    multiplier: 0.05,
  },

  // ── 7b. WEIGHT / VOLUME UNITS for items whose base is "100 g" / "100 ml" (packaged foods)
  { key: 'g_25', label: '25 g', sublabel: 'Small handful', multiplier: 0.25 },
  { key: 'g_50', label: '50 g', sublabel: 'Half of 100 g', multiplier: 0.5 },
  { key: 'g_100', label: '100 g', sublabel: 'Base amount', multiplier: 1.0 },
  { key: 'g_200', label: '200 g', sublabel: 'Double', multiplier: 2.0 },
  { key: 'ml_150', label: '150 ml', sublabel: 'Small cup', multiplier: 1.5 },
  { key: 'ml_250', label: '250 ml', sublabel: 'Glass', multiplier: 2.5 },
  { key: 'ml_330', label: '330 ml', sublabel: 'Can', multiplier: 3.3 },
  { key: 'ml_500', label: '500 ml', sublabel: 'Bottle', multiplier: 5.0 },

  // ── 8. UNIVERSAL GENERAL UNITS
  {
    key: 'half_serving',
    label: 'Half Serving',
    sublabel: '0.5 portion',
    multiplier: 0.5,
  },
  {
    key: 'piece',
    label: 'Piece',
    sublabel: '1 item',
    multiplier: 1.0,
  },
  {
    key: 'serving',
    label: 'Standard Serving',
    sublabel: '1 portion',
    multiplier: 1.0,
  }
];

export const COOKING_STYLES = [
  {
    key: 'light',
    label: 'Light Oil',
    sub: 'Diet style (-25% fat)',
    fatMultiplier: 0.75,
  },
  {
    key: 'home',
    label: 'Home Style',
    sub: 'Standard home cooking',
    fatMultiplier: 1.0,
  },
  {
    key: 'rich',
    label: 'Rich / Restaurant',
    sub: 'Extra ghee/butter (+35% fat)',
    fatMultiplier: 1.35,
  }
];

// Words that say "this is a discrete, countable product", which must win over an
// ingredient word in the same name (e.g. "Nutella ROLL", "Paneer PUFF", "Chocolate CAKE").
const DISCRETE_FORM_RE = /\b(rolls?|croissants?|puffs?|sandwich(?:es)?|burgers?|pizzas?|wraps?|frankie|cakes?|cupcakes?|pastr(?:y|ies)|donuts?|doughnuts?|brownies?|cookies?|muffins?|waffles?|pancakes?|buns?|bars?|bites?|balls?|sticks?|tarts?|pies?|toasts?|samosas?|momos?|gimbaps?|kimbaps?|gunkan|onigiri|sushi|maki|nigiri|sundaes?|patty|patties|tikki|cutlets?|kebabs?|nuggets?|wings?|slices?|dosas?|idlis?|vadas?|uttapams?|eggs?)\b/i;

// A pure spread/condiment: ingredient word present and NO countable-product word.
function isSpreadLike(lower) {
  return /\bnutella\b|peanut butter|almond butter|\bspread\b|\bjam\b|marmalade|mayonnaise|\bmayo\b|^(?:pure |raw |organic )?honey(?:\s*\(.*\))?$/i.test(lower)
    && !DISCRETE_FORM_RE.test(lower);
}

/** Number of pieces the base serving represents ("2 pieces", "Roll (2 pcs)"), else 1. */
function piecesInBase(foodName = '', baseUnitStr = '') {
  const m = (baseUnitStr + ' ' + foodName).match(/(\d+)\s*(?:pieces?|pcs?|nos?|slices?)\b/i);
  const n = m ? parseInt(m[1], 10) : 1;
  return n >= 1 && n <= 24 ? n : 1;
}

/**
 * Determines whether cooking style (Light Oil / Home Style / Restaurant)
 * makes culinary sense for the given dish.
 * 
 * ONLY applies to cooked Indian gravies, curries, dals, sabzis, bhurjis, biryanis, and sautéed dishes.
 * Strictly NEVER shown on spreads (Nutella), sushi, snacks, biscuits, desserts, drinks, fruits, or bakery.
 */
export function isCookingStyleApplicable(foodName = '', food = null) {
  if (!foodName) return false;
  const lower = foodName.toLowerCase();

  // 0. Restaurant, chain and packaged foods have the numbers the kitchen or the label published: a home oil switch would only distort them
  if (food && (food.official || food.brand || food.barcode || food.is_packaged || food.packaged || ['chain_qsr', 'bakery'].includes(food.cat))) return false;
  if (/\((?:restaurant|restaurant style|swiggy|zomato|packaged|packet|ready[- ]to[- ]eat)\b|\b(?:restaurant|packaged|ready[- ]to[- ]eat)\)/i.test(foodName)) return false;

  // 1. Spreads, nut butters, jams, condiments, dips
  if (isSpreadLike(lower) || /ketchup|\bdip\b|sauce/i.test(lower)) {
    return false;
  }

  // 2. Sushi, sashimi, Japanese, raw dishes
  if (/sushi|nigiri|maki|sashimi|edamame|ramen|dimsum|momo|dumpling|tempura roll/i.test(lower)) {
    return false;
  }

  // 3. Packaged snacks, chips, crisps, nachos, biscuits, cookies, chocolates
  if (/nacho|crisp|chip|biscuit|cookie|namkeen|bhujia|wafer|snack|popcorn|chocolate|candy|snickers|kitkat|cadbury|lays|cornitos|kurkure/i.test(lower)) {
    return false;
  }

  // 4. Desserts, sweets, ice creams, cakes, fudge, bakery items
  if (/ice cream|fudge|sundae|cake|pastry|pie|brownie|dessert|gulab jamun|rasgulla|jalebi|halwa|kheer|payasam|pudding|waffle|pancake|death by chocolate/i.test(lower)) {
    return false;
  }

  // 5. Raw fruits, vegetables, salads, nuts, seeds
  if (/fruit|apple|banana|orange|mango|grape|papaya|guava|salad|sprouts|almond|cashew|walnut|peanut(?! butter)/i.test(lower)) {
    return false;
  }

  // 6. Beverages (hot & cold)
  if (/chai|tea|coffee|latte|cappuccino|juice|smoothie|shake|soda|coke|pepsi|water|lassi|buttermilk|chaas|beer|wine/i.test(lower)) {
    return false;
  }

  // 7. Breads / bakery (have specific ghee smear units or baked)
  if (/roti|chapati|phulka|naan|kulcha|poori|puri|bhatura|toast|bread|croissant|bagel|bun|pav/i.test(lower)) {
    return false;
  }

  // 8. Western fast food with fixed kitchen formulas
  if (/burger|pizza|sandwich|wrap|taco|burrito|french fry|fries|pasta/i.test(lower)) {
    return false;
  }

  // 9. Plain eggs
  if (/boiled egg|poached egg/i.test(lower)) {
    return false;
  }

  // ── POSITIVE MATCH: Indian cooked curries, dals, sabzis, gravies, bhurjis, biryanis
  if (/paratha|parantha|chicken|mutton|sukka|kurma|keema|dal|curry|sabzi|gravy|sambar|rasam|chole|rajma|korma|kadhi|paneer|masala|kofta|bhurji|bhindi|aloo|gobi|palak|baingan|jeera|tadka|biryani|pulao|khichdi|saag/i.test(lower)) {
    return true;
  }

  return false;
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** "1 medium paratha (about 105 g)" -> "Medium paratha", "1 glass, 250 ml (258 g)" -> "Glass, 250 ml" */
const chipLabel = (label) => {
  const oz = String(label).match(/^1 oz \((\d+(?:\.\d+)? g)\)$/i);
  if (oz) return oz[1];
  return cap(String(label).replace(/\s*\((?:about\s*|~\s*)?[\d.]+\s*(?:g|ml)(?:,[^)]*)?\)$/i, '').replace(/,\s*[\d.]+\s*oz$/i, '').replace(/^1\s+(?=[a-z])/i, '').trim())
    .replace(/\btbsp\b/i, 'Tablespoon').replace(/\btsp\b/i, 'Teaspoon').replace(/^Heaped Teaspoon/, 'Heaped teaspoon');
};

/** The "type the exact weight" chip: quantity is then grams (or ml for a drink), not a count. */
const weighChip = (mult, liquid, grams) => ({ key: 'weigh', label: liquid ? 'ml' : 'Grams', sublabel: liquid ? 'Exact amount in ml' : 'Exact weight in grams', multiplier: mult, step: 10, perGram: true, suffix: liquid ? ' ml' : ' g', grams });

/**
 * Whole foods and curated dishes carry per-100 g values and real portion weights, so any portion
 * (slice, piece, floret, cup, handful, grams) is exact and consistent with every other portion of that food.
 */
export function getPortionUnits(food) {
  if (!food?.portions?.length || !food.per100) return null;
  const baseGrams = food.baseGrams || food.portions[0].grams;
  const main = [food.baseKey, food.bareKey];
  // "100 g" is a portion only for foods that are listed that way; for a paratha or a cup of tea the exact weight chip covers it
  const list = food.portions.filter((p, i, all) => p.key !== 'g100' || main.includes('g100') || all.length === 1);
  const labels = list.map((p) => chipLabel(p.label));
  const units = list.map((p, i) => ({
    key: `p_${p.key}`,
    label: labels.filter((l) => l.toLowerCase() === labels[i].toLowerCase()).length > 1 ? cap(p.label) : labels[i],
    sublabel: p.label + (p.approx ? ', approximate' : ''),
    multiplier: p.grams / baseGrams,
    grams: p.grams,
    step: p.step,
  }));
  // drinks are measured in ml. "1 glass, 250 ml (258 g)" also says how heavy one ml is
  const wet = food.portions.map((p) => [p, String(p.label).match(/([\d.]+)\s*ml\b/i)]).find(([, m]) => m);
  const perMl = wet ? wet[0].grams / parseFloat(wet[1][1]) : 1;
  units.push(weighChip(perMl / baseGrams, Boolean(wet), perMl));
  return units;
}

// ── Foods without weighed portions: the chips come from the way the food is listed ("1 bowl (250g)", "2 pieces", "tall glass") ──
const NOUNS = {
  vessel: /^(?:(?:small|medium|large|full|standard|curry|soup|rice|salad|shallow|deep|small casserole|casserole|souffle|gratin) )?(?:bowl|plate|dish|katori|thali|meal|platter|portion|serving|basket|bucket|joint|order|pot|combo|casserole|souffle)s?\b/,
  drink: /^(?:(?:small|medium|large|tall|tea|juice|sundae|standard|stemmed|tall stemmed|regular|espresso|soup|souffle|dip) )*(?:cup|glass|mug|kulhad|bottle|can|shot|flask|cocktail)(?:es|s)?\b/,
  pack: /^(?:(?:small|medium|large|standard full|full|standard) )?(?:pack|packet|box|bag|sachet|tub|jar)(?:s|es)?\b/,
  spoon: /^(?:tbsp|tablespoon|tsp|teaspoon)s?\b/,
};
const POUR = /\b(?:tea|chai|coffee|latte|cappuccino|espress?o|mocha|americano|juice|milk|milkshakes?|doodh|lassi|chaas|buttermilk|shake|smoothie|soda|water|cola|coke|pepsi|lemonade|sharbat|sherbet|sarbat|panna|kanji|cocoa|chocolate|drink|punch|beer|wine|whisk(?:e)?y|vodka|rum|gin|kehwa|cooler|mojito|nimbu pani|thandai|aamras|jaljeera|rasam|cocktail|squash|frappe|brew)\b/i;
const SMALL_SPLIT = /^(?:piece|slice|pc|cookie|biscuit|wing|skewer|nugget|momo|idli|vada|cube|ball|strip|roll|hotcake|kebab|poori|puri|roti|sandwich|egg|cutlet|samosa|appam|dosa|chop|scoop|bhatura|kachori|dumpling|paratha|chapati|ladoo|tikki|uttapam)s?$/;
const halfOf = (t) => `Half ${singular(t.replace(/^(?:(?:small|medium|large|big|full|standard|tall|regular)\s+)+(?=\S)/, ''))}`;
const singular = (t) => t.replace(/(?:pcs?|pieces?)$/, 'piece').replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
const listedCache = new Map();

/** Chips worked out from the listed serving, or null when the serving says too little. The first chip is the listed serving itself. */
export function listedUnits(food) {
  if (!food || (food.portions?.length && food.per100)) return null;
  const name = String(food.food_name || food.n || food.name || '');
  const raw = String(food.serving_unit || food.u || food.unit || '').toLowerCase().trim();
  const cal = Number(food.calories ?? food.cal) || 0;
  if (!raw || /^\d+\s?(?:g|ml|gm)$/.test(raw) || raw === 'serving' || raw === 'ml' || raw === 'gm') return null;
  const id = `${name}|${raw}|${cal}|${food.servingG ?? food.g ?? ''}`;
  if (listedCache.has(id)) return listedCache.get(id);
  const m = raw.match(/^(\d+(?:\.\d+)?|)\s*(.*)$/);
  const paren = (raw.match(/\(([^)]*)\)/) || [])[1] || '';
  const noun = m[2].replace(/\s*\(.*$/, '').replace(/,.*$/, '').trim();
  const n = parseFloat(m[1]) || 1;
  const w = raw.match(/([\d.]+)\s*(g|gm|ml)\b/);
  const size = w ? parseFloat(w[1]) : 0;
  const ml = Boolean(w && w[2] === 'ml');
  const wt = size ? ` (${size} ${ml ? 'ml' : 'g'})` : '';
  const out = [];
  const add = (key, label, multiplier, sublabel) => out.push({ key: `l_${key}`, label, sublabel: sublabel || label, multiplier });
  let ok = Boolean(noun) && !/^[\d/]/.test(noun);
  const pour = NOUNS.drink.test(noun) && (ml || POUR.test(name)) && !/cake|sundae|pudding|souffle|\bdip\b|yogh?urt|soup/i.test(name);
  if (ok) {
    if (/^oz$/.test(noun) && size && !ml) add('base', `${size} g`, 1, raw);
    else if (NOUNS.spoon.test(noun)) {
      const table = /^(?:tbsp|table)/.test(noun);
      add('base', n === 1 ? (table ? 'Tablespoon' : 'Teaspoon') : `${n} ${table ? 'tablespoons' : 'teaspoons'}`, 1, raw);
      if (n > 1) add('one', table ? 'Tablespoon' : 'Teaspoon', 1 / n);
      if (table) add('tsp', 'Teaspoon', 1 / (3 * n)); else add('tbsp', 'Tablespoon', 3 / n);
    } else if (pour) {
      const each = /bottle|can|flask|shot|cocktail/.test(noun) || /\b(?:beer|wine|whisk(?:e)?y|vodka|rum|gin|cocktail|punch)\b/i.test(name);
      const per = size || (/tea cup|kulhad/.test(noun) ? 150 : /tall/.test(noun) ? 300 : /glass/.test(noun) ? 250 : 200);
      add('base', `${cap(noun)} (${per} ml)`, 1, size ? raw : `${cap(noun)}, about ${per} ml`);
      if (each) add('half', halfOf(noun), 0.5, `${Math.round(per / 2)} ml`);
      else {
        const hot = /tea|chai|coffee|latte|cappuccino|espress?o|cocoa|kehwa|hot/i.test(name) && !/iced|cold|shake|frappe/i.test(name);
        for (const [k, label, v] of hot ? [['cutting', 'Cutting glass', 100], ['small', 'Cup', 150], ['mug', 'Mug', 250], ['tall', 'Large mug', 350]] : [['small', 'Small glass', 150], ['mid', 'Glass', 250], ['tall', 'Tall glass', 350]]) {
          if (Math.abs(v - per) / per > 0.15) add(k, `${label} (${v} ml)`, v / per, `${label}, about ${v} ml`);
        }
      }
      out.push(weighChip(1 / per, true));
    } else if (NOUNS.pack.test(noun)) {
      if (/jar/.test(noun)) ok = false;
      else {
        add('base', `${cap(noun.replace(/^standard /, ''))}${wt}`, 1, raw);
        const pcs = piecesInBase('', paren);
        if (pcs > 1) add('one', '1 piece', 1 / pcs);
        add('half', 'Half pack', 0.5);
        if (!pcs || pcs === 1) add('quarter', 'Quarter pack', 0.25);
      }
    } else if (NOUNS.vessel.test(noun)) {
      const pcs = piecesInBase('', paren || m[2]);
      add('base', `${n === 1 ? cap(noun) : `${n} ${noun}`}${pcs > 1 ? ` (${pcs} pieces)` : wt}`, 1, raw);
      if (pcs > 1) add('one', '1 piece', 1 / pcs);
      add('half', halfOf(noun), 0.5);
      if (size >= 200 && !ml && /bowl|plate|serving|portion/.test(noun) && /rice|biryani|pulao|curry|dal|sabzi|masala|gravy|korma|khichdi|poha|upma|pongal|halwa|kheer|chole|rajma|raita|curd|stew|makhani|kadai|paneer|sambar/i.test(name)) add('katori', 'Katori (150 g)', 150 / size, 'Small bowl, about 150 g');
    } else {
      const words = noun.split(/\s+/);
      const last = words[words.length - 1];
      if (words.length > 5) ok = false;
      else {
        const pcs = n === 1 ? piecesInBase('', paren) : 1;
        add('base', `${n === 1 ? cap(noun) : `${n} ${noun}`}${pcs > 1 ? ` (${pcs} pieces)` : ''}`, 1, raw);
        if (n > 1 && Number.isInteger(n) && (SMALL_SPLIT.test(last) || /s$/.test(last))) add('one', `1 ${singular(noun)}`, 1 / n);
        else if (pcs > 1) add('one', '1 piece', 1 / pcs);
        else if (n === 1 && cal >= 150) add('half', halfOf(noun), 0.5);
      }
    }
    // the unit says the weight, or it is known for this food
    const weighs = size > 0 ? (ml ? 0 : size) : Number(food.servingG ?? food.g) || 0;
    if (weighs > 0 && ok && !out.some((u) => u.perGram)) out.push(weighChip(1 / weighs, false));
  }
  // a chip that rounds to the same numbers as another only looks like a choice
  const res = ok && out.length ? out : null;
  if (listedCache.size > 400) listedCache.clear();
  listedCache.set(id, res);
  return res;
}

/** Looks up a unit by key: the food's own portions first, then the listed serving, then the shared list. */
export function findUnit(food, key) {
  return getPortionUnits(food)?.find((u) => u.key === key) || listedUnits(food)?.find((u) => u.key === key) || INDIAN_UNITS.find((u) => u.key === key);
}

/** Moving between "Piece" and "Grams" keeps the amount: one 105 g paratha becomes 105 g, not 1 g. */
export function servingsForUnit(food, fromKey, toKey, servings) {
  const to = findUnit(food, toKey);
  const from = findUnit(food, fromKey);
  if (Boolean(to?.perGram) === Boolean(from?.perGram)) return servings;
  if (to?.perGram) return Math.max(1, Math.round((servings * (from?.multiplier || 1)) / to.multiplier));
  return 1;
}

/**
 * Returns dynamic, dish-appropriate portion units based on food type and base serving definition.
 */
/**
 * The portion chips for a food. Chips that would log exactly the same numbers as an earlier chip are dropped:
 * "1 Full Pack", "Piece" and "Standard Serving" of a single 30 g bag are one thing, and offering three of them
 * only looks like a choice.
 */
export function getAvailableUnitsForFood(foodName = '', defaultUnit = '', food = null) {
  let units = rawUnitsForFood(foodName, defaultUnit, food);
  if (!units || units.length < 1 || getPortionUnits(food)) return units;
  const known = Boolean(food && (food.cal || food.calories));
  const base = known ? food : { food_name: foodName, serving_unit: defaultUnit, calories: 200, protein: 8, carbs: 25, fats: 8, fibre: 2 };
  const kcal = (u) => calculateIndianMealMacros(base, 1, u.key, 'home').calories;

  // The first chip is what gets logged by default, so it must be the portion the entry is listed for. A 9-piece box
  // must not default to one nugget, nor a 2 tbsp jar entry to one tablespoon.
  // (a whole jar is not a serving: keep a spoonful as the default for those)
  if (known && !/\bjar\b/i.test(defaultUnit || '')) {
    const listed = Number(food.cal || food.calories) || 0;
    const near = (u) => listed > 0 && Math.abs(kcal(u) - listed) / listed <= 0.1;
    if (listed > 0 && !near(units[0])) {
      const match = units.find(near);
      if (match) units = [match, ...units.filter((u) => u !== match)];
      else {
        const serving = INDIAN_UNITS.find((u) => u.key === 'serving');
        if (serving && near(serving)) units = [serving, ...units.filter((u) => u.key !== 'serving')];
      }
    }
  }

  // Chips that would log exactly the same numbers as an earlier chip are dropped ("1 Full Pack", "Piece" and
  // "Standard Serving" of one 30 g bag are the same thing; offering three only looks like a choice).
  const seen = new Set();
  return units.filter((u) => {
    const r = calculateIndianMealMacros(base, 1, u.key, 'home');
    const sig = `${r.calories}|${r.protein}|${r.carbs}|${r.fats}`;
    if (r.calories === 0) return true; // water, salt, herbs: every size rounds to zero
    if (seen.has(sig)) return false;
    seen.add(sig);
    return true;
  });
}

function rawUnitsForFood(foodName = '', defaultUnit = '', food = null) {
  const own = getPortionUnits(food);
  if (own) {
    const baseKey = `p_${food.bareKey || food.baseKey}`;
    const ordered = [own.find((u) => u.key === baseKey), ...own.filter((u) => u.key !== baseKey)].filter(Boolean);
    // "1 cup" that weighs 100 g and "100 g" are one chip, not two
    return ordered.filter((u, i) => u.perGram || ordered.findIndex((x) => x.grams === u.grams) === i);
  }
  const lower = (foodName || '').toLowerCase();
  const unitLower = (defaultUnit || '').toLowerCase();
  // Sushi, spreads and rotis have their own chips below (a roll of 6, a spoon, with ghee); everything else follows its listed serving
  const special = isSpreadLike(lower) || /tteokbokki|rabokki/.test(lower)
    || (/sushi|nigiri|maki|sashimi|gimbap|california roll|tempura roll|philadelphia roll/.test(lower) && /piece|pcs?\b|roll/.test(unitLower) && !/plate/.test(unitLower))
    || (/roti|chapati|phulka/.test(lower) && !/roll|canai|sabzi|curry/.test(lower));
  const listed = special ? null : listedUnits({ ...(food || {}), food_name: foodName, serving_unit: defaultUnit });
  if (listed) return listed;

  // Packaged items stored per 100 g / 100 ml: offer real weights/volumes, not a vague "serving"
  // (otherwise logging one biscuit would record the calories of 100 g).
  if (/^100\s?g$/.test(unitLower.trim())) {
    return ['g_25', 'g_50', 'g_100', 'g_200'].map(k => INDIAN_UNITS.find(u => u.key === k));
  }
  if (/^100\s?ml$/.test(unitLower.trim())) {
    return ['ml_150', 'ml_250', 'ml_330', 'ml_500'].map(k => INDIAN_UNITS.find(u => u.key === k));
  }

  // ── SPREADS & NUT BUTTERS (Nutella, Peanut Butter, Jam, Mayo, Honey)
  if (isSpreadLike(lower)) {
    return [
      INDIAN_UNITS.find(u => u.key === 'spread_tbsp'),
      INDIAN_UNITS.find(u => u.key === 'spread_tsp'),
      INDIAN_UNITS.find(u => u.key === 'spread_2tbsp'),
      INDIAN_UNITS.find(u => u.key === 'serving'),
    ].filter(Boolean);
  }

  // ── SUSHI & SASHIMI
  if (/sushi|nigiri|maki|sashimi|california roll|tempura roll|philadelphia roll/i.test(lower)) {
    // A listed portion that isn't the usual 6-piece roll or pair (an 8-piece uramaki, a 6-piece nigiri plate)
    // leads with "Standard Serving", so logging it by default records the whole listed portion.
    const pcs = piecesInBase(foodName, unitLower);
    const usual = /nigiri|sashimi/i.test(lower) ? 2 : 6;
    if (pcs > 1 && pcs !== usual) {
      return ['serving', 'piece'].map(k => INDIAN_UNITS.find(u => u.key === k)).filter(Boolean);
    }

    // If it's a nigiri or sashimi portion (typically 1-2 pcs)
    if (/nigiri|sashimi/i.test(lower) || unitLower.includes('pair') || unitLower.includes('2 pc')) {
      return [
        INDIAN_UNITS.find(u => u.key === 'sushi_two_pc'),
        INDIAN_UNITS.find(u => u.key === 'piece'),
        INDIAN_UNITS.find(u => u.key === 'serving'),
      ].filter(Boolean);
    }
    // Standard rolls (6 pcs / 8 pcs)
    return [
      INDIAN_UNITS.find(u => u.key === 'sushi_roll_6'),
      INDIAN_UNITS.find(u => u.key === 'sushi_roll_8'),
      INDIAN_UNITS.find(u => u.key === 'sushi_half_roll'),
      INDIAN_UNITS.find(u => u.key === 'sushi_pc'),
      INDIAN_UNITS.find(u => u.key === 'serving'),
    ].filter(Boolean);
  }

  // Plated Korean rice cakes: the entry is a whole plate, so it is neither one "cake" nor a katori.
  if (/tteokbokki|rabokki/i.test(lower)) {
    return ['serving', 'half_serving'].map(k => INDIAN_UNITS.find(u => u.key === k)).filter(Boolean);
  }

  // ── COUNTABLE PRODUCTS (rolls, croissants, puffs, cakes, burgers, patties, bars...)
  // Must come before ingredient-based rules so "Nutella Roll" is a piece, not a tablespoon.
  if (DISCRETE_FORM_RE.test(lower) && !/\b(thali|bowl|combo|platter|meal)\b/i.test(lower)) {
    return [
      INDIAN_UNITS.find(u => u.key === 'piece'),
      INDIAN_UNITS.find(u => u.key === 'serving'),
    ].filter(Boolean);
  }

  // ── PACKAGED SNACKS, CHIPS, NACHOS & BISCUITS
  if (/nacho|crisp|chip|biscuit|cookie|namkeen|bhujia|wafer|snack|popcorn|lays|cornitos|kurkure|opera/i.test(lower)) {
    return [
      INDIAN_UNITS.find(u => u.key === 'pack_full'),
      INDIAN_UNITS.find(u => u.key === 'pack_half'),
      INDIAN_UNITS.find(u => u.key === 'pack_quarter'),
      INDIAN_UNITS.find(u => u.key === 'piece'),
      INDIAN_UNITS.find(u => u.key === 'serving'),
    ].filter(Boolean);
  }

  // ── INDIAN BREADS (Roti, Chapati, Phulka, Bhakri, Thepla)
  if (/roti|chapati|phulka|bhakri|thepla|parotta|kulcha/i.test(lower)) {
    return [
      INDIAN_UNITS.find(u => u.key === 'roti_dry'),
      INDIAN_UNITS.find(u => u.key === 'roti_ghee'),
      INDIAN_UNITS.find(u => u.key === 'piece'),
    ].filter(Boolean);
  }

  // ── PARATHA
  if (lower.includes('paratha')) {
    // The listed figure is already one whole paratha, so a piece is 1x (the old 1.5x + 75 kcal "plain paratha" chip inflated it)
    return [
      INDIAN_UNITS.find(u => u.key === 'piece'),
      INDIAN_UNITS.find(u => u.key === 'half_serving'),
    ].filter(Boolean);
  }

  // ── HOT BEVERAGES (Chai, Tea, Coffee)
  if (lower.includes('chai') || lower.includes('tea') || lower.includes('coffee') || lower.includes('latte') || lower.includes('cappuccino') || lower.includes('americano') || lower.includes('cold brew')) {
    return [
      INDIAN_UNITS.find(u => u.key === 'standard_cup'),
      INDIAN_UNITS.find(u => u.key === 'cutting_glass'),
      INDIAN_UNITS.find(u => u.key === 'tall_glass'),
    ].filter(Boolean);
  }

  // ── COLD BEVERAGES & JUICES
  if (/juice|smoothie|shake|lassi|buttermilk|chaas|soda|coconut water|milk|aamras/i.test(lower)) {
    return [
      INDIAN_UNITS.find(u => u.key === 'standard_cup'),
      INDIAN_UNITS.find(u => u.key === 'tall_glass'),
      INDIAN_UNITS.find(u => u.key === 'cutting_glass'),
    ].filter(Boolean);
  }

  // ── CONDIMENTS, OILS & LIQUIDS (Ghee, Oil, Chutney, Podi, Pickle)
  // (a dish that merely contains ghee or oil, like ghee rice or ghee roast, is a dish and gets its own portions below)
  // Whole words only ("boiled" is not oil, "unbuttered" is not butter), and never a dish that merely has one of them in the name.
  if (!/rice|pulao|biryani|pongal|khichdi|dosa|idli|roast|halwa|laddu|ladoo|sweet|paratha|roti|naan|toast|curry|chicken|mutton|fish|prawn|egg|fry|pudding|scotch|cream|sorbet|sundae|fudge|\bcob\b|potato|bhaji|\bpav\b|chana|fafda|bread|cake|icing|biscuit|cookie|gimbap|sushi|gunkan|onigiri|plate/i.test(lower) && (/\b(ghee|oil)\b/.test(lower) || (/\bbutter\b/.test(lower) && !lower.includes('peanut') && !lower.includes('paneer')) || /\b(chutney|podi|pickle)\b/.test(lower))) {
    return [
      INDIAN_UNITS.find(u => u.key === 'tablespoon'),
      INDIAN_UNITS.find(u => u.key === 'teaspoon'),
      INDIAN_UNITS.find(u => u.key === 'katori_small'),
    ].filter(Boolean);
  }

  // ── RICE, BIRYANI, POHA, UPMA, PONGAL & KHICHDI
  if (/rice|biryani|pulao|khichdi|poha|upma|pongal|bisi bele|bath|puttu/i.test(lower)) {
    return [
      INDIAN_UNITS.find(u => u.key === 'katori_std'),
      INDIAN_UNITS.find(u => u.key === 'katori_large'),
      INDIAN_UNITS.find(u => u.key === 'plate'),
    ].filter(Boolean);
  }

  // ── INDIAN CURRIES, DALS, YOGURT & GRAVIES
  if (/dal|sabzi|curry|sambar|rasam|chole|rajma|curd|dahi|yogurt|raita|kadhi|avial|undhiyu|jhol|mangsho|molee|stew/i.test(lower) || (lower.includes('paneer') && !/burger|pizza|wrap|tikka|sandwich|bar/i.test(lower))) {
    return [
      INDIAN_UNITS.find(u => u.key === 'katori_std'),
      INDIAN_UNITS.find(u => u.key === 'katori_small'),
      INDIAN_UNITS.find(u => u.key === 'katori_large'),
    ].filter(Boolean);
  }

  // ── DESSERTS, SWEETS & ICE CREAMS
  if (/cake|fudge|ice cream|chocolate|pastry|pie|sweet|dessert|gulab jamun|rasgulla|rasmalai|ras malai|rosogolla|halwa|kheer|payasam|phirni|rabri|basundi|shrikhand|kulfi|falooda|burfi|barfi|ladoo|laddu|jalebi|peda|sandesh|modak|soan papdi|mishti doi|puran poli/i.test(lower)) {
    const semiLiquid = /halwa|kheer|payasam|pudding|ice cream|mishti doi|rabri|phirni|custard/i.test(lower);
    return [
      INDIAN_UNITS.find(u => u.key === 'piece'),
      INDIAN_UNITS.find(u => u.key === 'serving'),
      semiLiquid ? INDIAN_UNITS.find(u => u.key === 'katori_small') : null,
    ].filter(Boolean);
  }

  // ── DISCRETE ITEMS (Dosa, Idli, Eggs, Momos, Burger, Pizza, Protein Bars, Whey)
  if (/dosa|idli|vada|egg|samosa|banana|apple|momo|pav|bhatura|poori|puri|burger|pizza|sandwich|wrap|dhokla|appam|pesarattu|thalipeeth|kachori|bar|whey|slice|khakhra/i.test(lower)) {
    return [
      INDIAN_UNITS.find(u => u.key === 'piece'),
      INDIAN_UNITS.find(u => u.key === 'serving'),
    ].filter(Boolean);
  }

  // ── PACKAGED / GRAM-BASED ITEMS with no better category (e.g. "1 serving (30g)", "100 g")
  if (/\d\s?(g|ml)\)?$/i.test(unitLower)) {
    return [
      INDIAN_UNITS.find(u => u.key === 'serving'),
      INDIAN_UNITS.find(u => u.key === 'half_serving'),
    ].filter(Boolean);
  }

  // ── FALLBACK FOR UNCLASSIFIED ITEMS: units that change the numbers.
  // "Standard Serving", "Piece" and "Medium Katori" all multiply by 1, so offering all three only shows the same macros
  // three times. Offer one base unit, plus a bowl size only when the food really is a bowl.
  const bowl = /bowl|katori|plate|thali|glass|cup/.test(unitLower) || /curry|masala|gravy|soup|stew/.test(lower);
  return [
    INDIAN_UNITS.find(u => u.key === (bowl ? 'serving' : 'piece')),
    INDIAN_UNITS.find(u => u.key === 'half_serving'),
  ].filter(Boolean);
}

/**
 * Calculates scaled macros with intelligent category adjustments.
 */
export function calculateIndianMealMacros(baseFood, quantity, unitKey, cookingStyleKey = 'home') {
  if (!baseFood) return { calories: 0, protein: 0, carbs: 0, fats: 0, fibre: 0 };
  
  const own = getPortionUnits(baseFood);
  if (own) {
    const pu = own.find((u) => u.key === unitKey) || own[0];
    const k = (pu.grams * quantity) / 100;
    const v = baseFood.per100;
    const r1 = (n) => Math.round(n * 10) / 10;
    // Home / light / rich cooking changes the oil or ghee, so it moves fat (and the calories that fat carries) for dishes where it applies
    const cs = COOKING_STYLES.find(s => s.key === cookingStyleKey) || COOKING_STYLES[1];
    const fatMult = isCookingStyleApplicable(baseFood.food_name || baseFood.n || '', baseFood) ? cs.fatMultiplier : 1;
    const fat = v.f * k * fatMult;
    const cal = v.cal * k + (fat - v.f * k) * 9;
    return { calories: Math.max(0, Math.round(cal)), protein: r1(v.p * k), carbs: r1(v.c * k), fats: r1(fat), fibre: r1(v.fb * k), unitLabel: pu.label, styleLabel: fatMult === 1 ? '' : cs.label, grams: Math.round(pu.grams * quantity) };
  }

  const unit = listedUnits(baseFood)?.find((u) => u.key === unitKey) || INDIAN_UNITS.find(u => u.key === unitKey) || INDIAN_UNITS.find(u => u.key === 'serving') || INDIAN_UNITS[0];
  const style = COOKING_STYLES.find(s => s.key === cookingStyleKey) || COOKING_STYLES[1];

  const baseCal = baseFood.cal || baseFood.calories || 0;
  const baseP = baseFood.p || baseFood.protein || 0;
  const baseC = baseFood.c || baseFood.carbs || 0;
  const baseF = baseFood.f || baseFood.fats || 0;
  const baseFb = baseFood.fb || baseFood.fibre || 0;

  const foodName = (baseFood.food_name || baseFood.n || '').toLowerCase();
  const baseUnitStr = (baseFood.serving_unit || baseFood.u || '').toLowerCase();

  // Determine multiplier based on unit and base food definition
  let unitMult = unit.multiplier || 1.0;

  // SPREAD NORMALIZATION:
  // If base food was entered as "2 tbsp / 37g" (~200 kcal):
  if (isSpreadLike(foodName)) {
    const isBase2Tbsp = baseUnitStr.includes('2 tbsp') || baseUnitStr.includes('37g') || baseUnitStr.includes('30g') || baseCal >= 150;
    if (isBase2Tbsp) {
      if (unit.key === 'spread_tbsp' || unit.key === 'tablespoon') unitMult = 0.5;
      else if (unit.key === 'spread_tsp' || unit.key === 'teaspoon') unitMult = 0.17;
      else if (unit.key === 'spread_2tbsp') unitMult = 1.0;
      else if (unit.key === 'serving') unitMult = 1.0;
    } else {
      // Base is 1 tbsp (15g, ~80 kcal)
      if (unit.key === 'spread_tbsp' || unit.key === 'tablespoon') unitMult = 1.0;
      else if (unit.key === 'spread_tsp' || unit.key === 'teaspoon') unitMult = 0.35;
      else if (unit.key === 'spread_2tbsp') unitMult = 2.0;
      else if (unit.key === 'serving') unitMult = 1.0;
    }
  }

  // SUSHI NORMALIZATION: the sushi chips are piece counts, so scale them by how many pieces the listed portion has.
  if (/sushi|roll|maki|nigiri|sashimi|california/i.test(foodName)) {
    const pcs = piecesInBase(foodName, baseUnitStr);
    const inChip = { sushi_roll_6: 6, sushi_roll_8: 8, sushi_two_pc: 2, sushi_pc: 1 }[unit.key];
    // an entry with no piece count at all is assumed to be a 6-piece roll
    const base = pcs > 1 || /\b1 (?:pc|piece)\b/.test(`${baseUnitStr} ${foodName}`) ? pcs : 6;
    if (inChip) unitMult = inChip / base;
    else if (unit.key === 'sushi_half_roll') unitMult = 0.5;
    else if (unit.key === 'serving') unitMult = 1.0;
  }

  // If the base serving is N pieces (e.g. "2 pieces"), one "Piece" is 1/N of it.
  if (unit.key === 'piece') {
    unitMult = 1 / piecesInBase(foodName, baseUnitStr);
  }

  const mult = unitMult * quantity;
  const fatOffset = (unit.fatOffset || 0) * quantity;
  const calOffset = (unit.calOffset || 0) * quantity;

  // Apply cooking style fat modifier ONLY if cooking style is applicable to this dish
  const applicable = isCookingStyleApplicable(foodName, baseFood);
  const isOilModifiable = applicable && !unit.fatOffset;
  const fatMult = isOilModifiable ? (style?.fatMultiplier || 1.0) : 1.0;

  const rawFat = (baseF * mult * fatMult) + fatOffset;
  const totalFats = Math.max(0, Math.round(rawFat * 10) / 10);
  const totalProtein = Math.max(0, Math.round(baseP * mult * 10) / 10);
  const totalCarbs = Math.max(0, Math.round(baseC * mult * 10) / 10);
  const totalFibre = Math.max(0, Math.round(baseFb * mult * 10) / 10);

  // Recalculate calories based on adjusted fats (1g fat = 9 kcal)
  const fatCalDiff = isOilModifiable ? (totalFats - (baseF * mult)) * 9 : 0;
  const totalCalories = Math.max(0, Math.round((baseCal * mult) + calOffset + fatCalDiff));

  return {
    calories: totalCalories,
    protein: totalProtein,
    carbs: totalCarbs,
    fats: totalFats,
    fibre: totalFibre,
    unitLabel: unit.label,
    styleLabel: style.label
  };
}
