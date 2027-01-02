import baseFoods from '../data/offlineFoodDb.json';
import extraFoods from '../data/extraFoods.json';

// Hand-curated additions (dosa varieties, cafe chains) live in extraFoods.json so rebuilding the base database never drops them.
const baseNames = new Set(baseFoods.map((f) => f.n.toLowerCase()));
const foodsData = [...baseFoods, ...extraFoods.filter((f) => !baseNames.has(f.n.toLowerCase()))];
import { getSavedWeightProfile, logWeightEntry, getWeightHistory, calculateWeightLossPlan, ACTIVITY_LEVELS, activeBurnCredit } from './weightLossEngine';
import { forecastFood } from './foodForecast';
import { answerQuestion, resolveDateRef, stripDatePhrases } from './chatIntents';
import { looksLikeQuestion, helpReply } from './chatInsights';
import { suggestMeals, isSuggestionRequest } from './mealSuggester';
import { getOfflineMeals, getOfflineWater, getLocalTodayDate } from './offlineStore';
import { saveBodyWeightToHealthKit } from './useAppleHealth';
import { correctOfflineItem } from './foodCorrections';
import { hasEstimatedFibre, FIBRE_ESTIMATE_TEXT } from './fibreNote';
import { slotOf, defaultSlotForNow } from './mealSlots';
import { applyMix, drinkName, drinkOfPowder, drinkSpec, mixText, powderOfDrink, readMixWords } from './drinks';

// Build search index in memory
const nameIndex = new Map();
const foodsList = [];
const prefixIndexed = new Set(); // names indexed only as the clean prefix of a longer name

// Entries that would mislead: recipe totals listed as one serving (over 1,500 kcal), calories that do not
// match the macros (alcohol aside), and a few names we map to better items ourselves.
const ALCOHOL_RE = /\b(?:wine|beer|sake|whisk(?:e)?y|vodka|rum|gin|brandy|liqueur|cocktail|martini|champagne|margarita|sour)\b/i;
const HIDDEN_NAMES = new Set(['green chutney']);
function isBadEntry(it) {
  const cal = it.cal || 0;
  if (HIDDEN_NAMES.has(it.n.toLowerCase().trim())) return true;
  if (cal > 1500) return true;
  const expected = 4 * (it.p || 0) + 4 * (it.c || 0) + 9 * (it.f || 0);
  return cal > 60 && Math.abs(cal - expected) / Math.max(cal, expected) > 0.4 && Math.abs(cal - expected) > 60 && !ALCOHOL_RE.test(it.n);
}

for (const item of foodsData) {
  if (isBadEntry(item)) continue;
  const lowerName = item.n.toLowerCase().trim();
  foodsList.push({
    curated: Boolean(item.cat || item.off),
    name: item.n,
    lowerName,
    cal: item.cal,
    p: item.p,
    c: item.c,
    f: item.f,
    fb: item.fb,
    unit: item.u || 'serving',
    est: Boolean(item.est),
    official: Boolean(item.off),
    brand: item.b,
    cat: item.cat,
    // whole foods carry per-100 g values and real portion weights (slice, piece, floret, cup...)
    per100: item.per100,
    portions: item.portions,
    baseKey: item.baseKey,
    bareKey: item.bareKey,
    baseGrams: item.baseGrams,
    servingG: item.g, // what one listed serving weighs, when its unit does not say
  });
  // an exact name always beats a shorter name that another entry was indexed under ("Dal Tadka" vs "Dal Tadka (Restaurant)")
  if (!nameIndex.has(lowerName) || prefixIndexed.has(lowerName)) {
    nameIndex.set(lowerName, item);
    prefixIndexed.delete(lowerName);
  }
  // If item has parentheses, index the clean prefix too (e.g. "Chapati/Roti (Wheat)" -> "chapati/roti")
  if (lowerName.includes('(')) {
    const cleanPrefix = lowerName.split('(')[0].trim();
    if (!nameIndex.has(cleanPrefix)) {
      nameIndex.set(cleanPrefix, item);
      prefixIndexed.add(cleanPrefix);
    }
  }
}

/** Names of old rows that a curated entry replaced. Stale copies (recents cache, server catalog) must not outrank the corrected data. */
const replacedNames = new Set(foodsData.flatMap((x) => x.replaces || []).map((n) => n.toLowerCase().trim()));
export const isReplacedFoodName = (n) => replacedNames.has(String(n || '').toLowerCase().trim());
/** The current offline entry with exactly this name, if any (used to refresh stale recents). */
export function currentOfflineFood(name) {
  const key = String(name || '').toLowerCase().trim();
  return foodsList.find((f) => f.lowerName === key) || null;
}

// Plain staples the database only has as dishes (e.g. "Paneer" exists only as paratha, curry, tikka...)
for (const x of [
  { n: 'Paneer', cal: 265, p: 18.3, c: 1.2, f: 20.8, fb: 0, u: '100 g' },
]) {
  const item = { name: x.n, lowerName: x.n.toLowerCase(), cal: x.cal, p: x.p, c: x.c, f: x.f, fb: x.fb, unit: x.u, est: false, official: false };
  foodsList.push(item);
  nameIndex.set(item.lowerName, { n: x.n, cal: x.cal, p: x.p, c: x.c, f: x.f, fb: x.fb, u: x.u });
}

const NUMBER_WORDS = {
  a: 1.0,
  an: 1.0,
  one: 1.0,
  two: 2.0,
  three: 3.0,
  four: 4.0,
  five: 5.0,
  six: 6.0,
  seven: 7.0,
  eight: 8.0,
  nine: 9.0,
  ten: 10.0,
  half: 0.5,
  quarter: 0.25,
  couple: 2.0,
  few: 3.0,
  several: 3.0
};

const FOOD_ALIASES = {
  'cabbage kofta': 'Vegetable Kofta Curry',
  'jackfruit kofta curry': 'Vegetable Kofta Curry',
  'spinach kofta curry': 'Vegetable Kofta Curry',
  'spinach kofta': 'Vegetable Kofta Curry',
  'yam kofta curry': 'Vegetable Kofta Curry',
  'raw banana kofta curry': 'Vegetable Kofta Curry',
  'potato kofta': 'Vegetable Kofta Curry',
  'tomato soup': 'Clear Tomato Soup',
  'sweet corn soup': 'Veg Sweet Corn Soup',
  'dal soup': 'Lentil Soup (Dal Soup)',
  'lentil soup': 'Lentil Soup (Dal Soup)',
  'consomme': 'Clear Chicken Soup (Consomme)',
  'chicken soup': 'Clear Chicken Soup (Consomme)',
  'onion soup': 'French Onion Soup',
  'pasta': 'Cooked Pasta',
  'bolognese': 'Spaghetti Bolognese',
  'namak para': 'Namak Para (30 g)',
  'namak pare': 'Namak Para (30 g)',
  'muesli': 'Muesli (50 g)',
  'weetabix': 'Weetabix (2 biscuits)',
  'bran flakes': 'Bran Flakes (30 g)',
  'whey protein': 'Whey Protein Powder (1 scoop, 30 g)',
  'whey': 'Whey Protein Powder (1 scoop, 30 g)',
  'pain au chocolat': 'Pain au Chocolat',
  'congee': 'Rice Congee',
  'apple juice': 'Apple Juice (250 ml)',
  'orange juice': 'Orange Juice (250 ml)',
  'general tsos chicken': "General Tso's Chicken",
  'daiquiri': 'Daiquiri Cocktail',
  'tequila sunrise': 'Tequila Sunrise Cocktail',
  'salmon': 'Salmon (cooked, 100 g)',
  'pork belly': 'Pork Belly (cooked, 100 g)',
  'gazpacho': 'Gazpacho',
  'cooked broccoli': 'Broccoli (boiled)',
  'boiled broccoli': 'Broccoli (boiled)',
  'steamed broccoli': 'Broccoli (boiled)',
  'raw broccoli': 'Broccoli (raw)',
  'tea cake': 'Tea Cake',
  'teacake': 'Tea Cake',
  'plum cake': 'Plum Cake',
  'sponge cake': 'Sponge Cake',
  'doughnut': 'Glazed Doughnut',
  'doughnuts': 'Glazed Doughnut',
  'nankhatai': 'Nankhatai',
  'dil pasand': 'Dilpasand',
  'potato samosa': 'Samosa (Potato & peas, 1 pc)',
  'samosa': 'Samosa (Potato & peas, 1 pc)',
  'onion tomato uttapam': 'Uttapam (Tomato Onion)',
  'besan kadhi': 'Kadhi Pakora (Yogurt Besan Curry with Fritters)',
  'kadhi pakora': 'Kadhi Pakora (Yogurt Besan Curry with Fritters)',
  'dum aloo': 'Dum Aloo (Kashmiri)',
  'chilli paneer': 'Chilli Paneer (Dry)',
  'chilli chicken': 'Chilli Chicken (Dry)',
  'veg manchurian': 'Veg Manchurian (Dry)',
  'vegetable manchurian': 'Veg Manchurian (Dry)',
  'tandoori chicken': 'Tandoori Chicken (Half)',
  'chicken kebab': 'Chicken Seekh Kebab',
  'spring roll': 'Spring Rolls (Veg, 4 pcs)',
  'spring rolls': 'Spring Rolls (Veg, 4 pcs)',
  'sabudana vada': 'Sabudana Vada',
  'chicken salad': 'Chicken Salad (Grilled)',
  'urad dal vada': 'Medu Vada',
  'masala urad dal vada': 'Medu Vada',
  'rice moong dal cheela': 'Moong Dal Chilla',
  'moong dal cheela': 'Moong Dal Chilla',
  'besan cheela': 'Besan Chilla',
  'gram flour chilla': 'Besan Chilla',
  'sushi': 'Sushi Platter / Combo (8 pieces mixed)',
  'papad': 'Roasted Papad',
  'papads': 'Roasted Papad',
  'vegetable pakora': 'Mixed Vegetable Pakora',
  'veg pakora': 'Mixed Vegetable Pakora',
  'pakora': 'Mixed Vegetable Pakora',
  'pakoda': 'Mixed Vegetable Pakora',
  'kofta curry': 'Vegetable Kofta Curry',
  'veg kofta': 'Vegetable Kofta Curry',
  'pea kofta curry': 'Vegetable Kofta Curry',
  'potato kofta curry': 'Vegetable Kofta Curry',
  'cauliflower kofta curry': 'Vegetable Kofta Curry',
  'lauki kofta': 'Vegetable Kofta Curry',
  'puri': 'Poori',
  'puris': 'Poori',
  'aloo poori': 'Potato Stuffed Poori',
  'aloo puri': 'Potato Stuffed Poori',
  'palak puri': 'Spinach Poori (Palak Poori)',
  'methi puri': 'Methi Poori',
  'dahi bhalla': 'Dahi Vada',
  'dahi vada': 'Dahi Vada',
  'dahi vadas': 'Dahi Vada',
  'bonda': 'Potato Bonda',
  'aloo bonda': 'Potato Bonda',
  'batata vada': 'Potato Bonda',
  'seekh kebab': 'Chicken Seekh Kebab',
  'veg seekh kebab': 'Vegetable Seekh Kebab',
  'veg cutlet': 'Vegetable Cutlet',
  'veg burger': 'Vegetable Burger',
  'gobi manchurian': 'Gobi Manchurian (Dry)',
  'gobi 65': 'Gobi 65',
  'cabbage manchurian': 'Cabbage Manchurian',
  'fish and chips': 'Fish and Chips (English Style)',
  'fish fingers': 'Fish Finger',
  'scotch egg': 'Scotch Egg',
  'lasagne': 'Lasagne with Meat Sauce',
  'lasagna': 'Lasagne with Meat Sauce',
  'mayonnaise': 'Mayonnaise (1 tbsp)',
  'mayo': 'Mayonnaise (1 tbsp)',
  'banana chips': 'Kerala Banana Chips (Plain, Coconut Oil)',
  'kachori': 'Khasta Kachori',
  'mathri': 'Mathri',
  'gulab jamun': 'Gulab Jamun',
  'malpua': 'Malpua',
  'tutti frutti cake': 'Tutti Frutti Cake',
  egg: 'Boiled Egg',
  eggs: 'Boiled Egg',
  'boiled egg': 'Boiled Egg',
  'boiled eggs': 'Boiled Egg',
  'fried egg': 'Fried Egg',
  'fried eggs': 'Fried Egg',
  omlet: 'Masala Omelette',
  pizza: 'Margherita Pizza (Regular)',
  'pizza slice': 'Margherita Pizza (Regular)',
  'slice of pizza': 'Margherita Pizza (Regular)',
  burger: 'Veg Burger',
  'chicken burger': 'Chicken Burger',
  'pani puri': 'Pani Puri',
  'pani poori': 'Pani Puri',
  lassi: 'Sweet Lassi (250 ml)',
  toast: 'white bread toasted',
  sandwich: 'Veg Grilled Sandwich',
  chocolate: 'Milk Chocolate',
  naan: 'Plain Naan',
  kulcha: 'Amritsari Kulcha (Stuffed)',
  salad: 'Green Salad',
  omelette: 'Masala Omelette',
  dosa: 'Plain Dosa',
  dosas: 'Plain Dosa',
  'zinger chicken burger': 'KFC Zinger Burger',
  'chicken zinger burger': 'KFC Zinger Burger',
  'chicken zinger': 'KFC Zinger Burger',
  latte: 'Café Latte (Regular)',
  'cafe latte': 'Café Latte (Regular)',
  'iced latte': 'Iced Latte',
  'gunpowder dosa': 'Podi Dosa (Gunpowder Dosa)',
  'podi dosa': 'Podi Dosa (Gunpowder Dosa)',
  'butter dosa': 'Benne Dosa (Butter Dosa)',
  'benne dosa': 'Benne Dosa (Butter Dosa)',
  'godhi dosa': 'Wheat Dosa (Godhi Dosa)',
  'wheat dosa': 'Wheat Dosa (Godhi Dosa)',
  'whole wheat dosa': 'Wheat Dosa (Godhi Dosa)',
  'adai': 'Adai Dosa (Mixed Dal)',
  'adai dosa': 'Adai Dosa (Mixed Dal)',
  'millet dosa': 'Millet Dosa (Foxtail / Kodo)',
  'palak dosa': 'Palak (Spinach) Dosa',
  'spinach dosa': 'Palak (Spinach) Dosa',
  'curd dosa': 'Curd Dosa (Mosaru Dosa)',
  'bella dosa': 'Jaggery Dosa (Bella Dosa, sweet)',
  'jaggery dosa': 'Jaggery Dosa (Bella Dosa, sweet)',
  'ragi dosai': 'Ragi Dosa',
  'keema dosa': 'Chicken Keema Dosa',
  'plain dosa': 'Plain Dosa',
  idli: 'Steamed Idli',
  idlis: 'Steamed Idli',
  vada: 'Medu Vada',
  vadas: 'Medu Vada',
  'medu vada': 'Medu Vada',
  'coconut chutney': 'Coconut Chutney',
  'white chutney': 'Coconut Chutney',
  'hari chutney': 'Mint Coriander Chutney',
  'pudina chutney': 'Mint Coriander Chutney',
  'coriander mint chutney': 'Mint Coriander Chutney',
  chutney: 'Coconut Chutney',
  sambar: 'Sambar',
  sambhar: 'Sambar',
  chapati: 'Chapati/Roti',
  chapatis: 'Chapati/Roti',
  roti: 'Chapati/Roti',
  rotis: 'Chapati/Roti',
  'curd rice': 'Curd rice',
  coffee: 'Filter Coffee (South Indian, with milk & sugar)',
  'filter coffee': 'Filter Coffee (South Indian, with milk & sugar)',
  tea: 'Tea (with Milk)',
  chai: 'Masala Chai (with milk & 1 tsp sugar)',
  apple: 'Apple',
  apples: 'Apple',
  banana: 'Banana',
  bananas: 'Banana',
  rice: 'Cooked White Rice',
  'white rice': 'Cooked White Rice',
  dal: 'Dal Tadka',
  'chicken curry': 'Chicken curry',
  biryani: 'Chicken Biryani (Hyderabadi style)',
  paneer: 'Paneer',
  'paneer butter masala': 'Paneer Butter Masala',

  // Corner House Ice Creams & Desserts (Bangalore's iconic dessert parlour)
  'death by chocolate': 'Death By Chocolate (DBC), Corner House Ice Creams',
  'dbc': 'Death By Chocolate (DBC), Corner House Ice Creams',
  'death by chocolate in corner house': 'Death By Chocolate (DBC), Corner House Ice Creams',
  'death by chocolate corner house': 'Death By Chocolate (DBC), Corner House Ice Creams',
  'cake fudge': 'Cake Fudge, Corner House Ice Creams',
  'cake fudge in corner house': 'Cake Fudge, Corner House Ice Creams',
  'corner house cake fudge': 'Cake Fudge, Corner House Ice Creams',
  'trilogy': 'Trilogy, Corner House Ice Creams',
  'corner house trilogy': 'Trilogy, Corner House Ice Creams',

  // Packaged FMCG & Indian Fast Food
  'corn': 'Sweet Corn (Kernels)',
  'pepper': 'black pepper',
  'chips': 'Potato Chips',
  'lentils': 'Lentils (Cooked)',
  'chickpeas': 'Chickpeas (Boiled)',
  'rajma': 'Rajma (Boiled Kidney Beans)',
  'kidney beans': 'Rajma (Boiled Kidney Beans)',
  'black beans': 'Black Beans (Boiled)',
  'fox nuts': 'Makhana Roasted',
  'phool makhana': 'Makhana Roasted',
  'foxnuts': 'Makhana Roasted',
  'spaghetti': 'Cooked Pasta',
  'cooked spaghetti': 'Cooked Pasta',
  'spaghetti cooked': 'Cooked Pasta',
  'boiled spaghetti': 'Cooked Pasta',
  'macaroni': 'Cooked Pasta',
  'cooked macaroni': 'Cooked Pasta',
  'macaroni cooked': 'Cooked Pasta',
  'boiled pasta': 'Cooked Pasta',
  'big mac': 'big mac mcdonalds',
  'mcdonalds big mac': 'big mac mcdonalds',
  'quarter pounder': 'quarter pounder mcdonalds',
  'mcchicken': 'mcchicken mcdonalds',
  'filet o fish': 'filet o fish mcdonalds',
  'egg mcmuffin': 'egg mcmuffin mcdonalds',
  'nutella roll': 'Nutella Roll / Croissant',
  'nutella': 'Nutella Hazelnut Spread (2 tbsp / 30g)',
  'cornitos': 'Cornitos Nacho Crisps, Sizzlin Jalapeno (Full Pack, 60g)',
  'cornitos nachos': 'Cornitos Nacho Crisps, Sizzlin Jalapeno (Full Pack, 60g)',
  'cornitos nacho crisps': 'Cornitos Nacho Crisps, Sizzlin Jalapeno (Full Pack, 60g)',
  'opera chips': 'Opera Potato Crisps (Sea Salt & Black Pepper, 55g)',
  'lays': "Lay's India's Magic Masala Chips (50g)",
  'lays chips': "Lay's India's Magic Masala Chips (50g)",
  'kurkure': 'Kurkure Masala Munch (35g pack)',
  'maggi': 'Maggi 2-Minute Noodles (Single pack, prepared)',
  'aloo': 'Aloo Sabzi (Dry)',
  'alu': 'Aloo Sabzi (Dry)',
  'pootharekulu': 'Putharekulu',
  'paper sweet': 'Putharekulu',
  'jaljeera': 'Jal jeera',
  'jaljira': 'Jal jeera',
  'chocolate barfi': 'Chocolate burfi',
  'choco barfi': 'Chocolate burfi',
  'welcome drink': 'Fruit Punch (with fresh juices)',
  'mirapakaya bajji': 'Mirchi Bajji',
  'kollu dal': 'Horsegram dal (Kulthi dal)',
  'kulthi dal': 'Horsegram dal (Kulthi dal)',
  'gahat dal': 'Horsegram dal (Kulthi dal)',
  'gahat ki dal': 'Horsegram dal (Kulthi dal)',
  'daal dhokli': 'Dal dhokli',
  'varanfal': 'Dal dhokli',
  'machher jhol': 'Macher Jhol (Bengali Rohu Fish Curry)',
  'kolkata biryani': 'Kolkata Chicken Biryani (with Potato & Egg)',
  'calcutta biryani': 'Kolkata Chicken Biryani (with Potato & Egg)',
  'kolkata biriyani': 'Kolkata Chicken Biryani (with Potato & Egg)'
};

// Names for whole foods (fruit, nuts, vegetables) come from referenceFoods.json. A reference name beats an older
// alias only when that alias pointed at an entry we replaced.
for (const ref of extraFoods) {
  if (!ref.per100) continue;
  for (const a of ref.aliases || []) {
    const key = a.toLowerCase();
    const old = FOOD_ALIASES[key];
    if (!old || !nameIndex.has(old.toLowerCase())) FOOD_ALIASES[key] = ref.n;
  }
}

/**
 * Fast search helper for typeahead chips and modal search
 */
const SEARCH_BOOST = {
  momos: ['Chicken Momos (Steamed, 6 pcs)', 'Veg Momos (Steamed, 6 pcs)', 'Chicken Momos (Fried, 6 pcs)', 'Veg Momos (Fried, 6 pcs)'],
  topokki: ['Tteokbokki (Spicy Korean Rice Cakes)', 'Cheese Tteokbokki'],
  'korean rice cake': ['Tteokbokki (Spicy Korean Rice Cakes)', 'Cheese Tteokbokki'],
  sushi: ['Chicken Katsu Sushi Roll', 'Crab Mayo Sushi Roll', 'Chicken Teriyaki Sushi Roll', 'Salmon Avocado Sushi Roll'],
  'green chutney': ['Coconut Chutney', 'Mint Coriander Chutney'],
  'white chutney': ['Coconut Chutney'],
  'hari chutney': ['Mint Coriander Chutney'],
  'dry chicken': ['Homemade Dry Chicken Curry (Chicken Sukka)', 'Homemade Pepper Chicken (Dry)', 'Homemade Chicken Masala (Semi-Dry)', 'Homemade Chicken Fry (Tawa Fry)'],
  'chicken dry': ['Homemade Dry Chicken Curry (Chicken Sukka)', 'Homemade Pepper Chicken (Dry)', 'Homemade Chicken Masala (Semi-Dry)', 'Homemade Chicken Fry (Tawa Fry)'],
  'homemade chicken': ['Homemade Chicken Gravy (Chicken Curry)', 'Homemade Dry Chicken Curry (Chicken Sukka)', 'Homemade Chicken Masala (Semi-Dry)', 'Homemade Pepper Chicken (Dry)', 'Homemade Chicken Fry (Tawa Fry)', 'Homemade Chicken Kurma'],
  'home chicken': ['Homemade Chicken Gravy (Chicken Curry)', 'Homemade Dry Chicken Curry (Chicken Sukka)', 'Homemade Chicken Masala (Semi-Dry)'],
  'chicken gravy': ['Homemade Chicken Gravy (Chicken Curry)', 'Homemade Chicken Kurma'],
  'grilled chicken': ['Chicken Breast (Cooked)', 'Lemon Herb Grilled Chicken', 'Peri Peri Grilled Chicken (Home Style)', 'Chicken Tikka (Home, Oven or Air-Fried)'],
  'chicken breast': ['Chicken Breast (Cooked)', 'Pan Seared Chicken Breast', 'Garlic Butter Chicken (Pan Seared)', 'Lemon Herb Grilled Chicken'],
  'pan seared': ['Pan Seared Chicken Breast', 'Pan Seared Chicken Thigh (Boneless)', 'Teriyaki Chicken (Pan Seared)', 'Garlic Butter Chicken (Pan Seared)'],
  paratha: ['Aloo Paratha', 'Paneer Paratha', 'Plain Paratha', 'Gobi Paratha', 'Methi Paratha'],
  laddu: ['Besan Ladoo', 'Motichoor Ladoo'],
  ladoo: ['Besan Ladoo', 'Motichoor Ladoo'],
  'pudina chutney': ['Mint Coriander Chutney'],
  aloo: ['Aloo Sabzi (Dry)', 'Aloo Sabzi (Gravy)'],
  alu: ['Aloo Sabzi (Dry)', 'Aloo Sabzi (Gravy)'],
  potato: ['Aloo Sabzi (Dry)', 'Aloo Sabzi (Gravy)'],
};

export function searchOfflineFoods(query, limit = 8) {
  if (!query || !query.trim()) {
    // Return curated popular staples by exact / priority match
    const popularKeys = [
      'plain dosa',
      'steamed idli',
      'coconut chutney',
      'sambar',
      'chapati/roti',
      'boiled egg',
      'steeped hot coffee',
      'cooked white rice',
      'apple',
      'banana'
    ];
    const results = [];
    for (const key of popularKeys) {
      const match = foodsList.find(f => f.lowerName === key) || foodsList.find(f => f.lowerName.startsWith(key));
      if (match) results.push(match);
    }
    return results.slice(0, limit);
  }

  const qRaw = query.toLowerCase().trim();
  // "gajar halwa 100 g": look for the dish; a pack of exactly that weight comes first
  const { food, weight } = withoutWeight(qRaw);
  if (weight && food && !nameIndex.has(qRaw)) {
    const found = searchOfflineFoods(food, Math.max(limit, 30));
    const pack = new RegExp(`(?<![\\d.])${weight.replace('.', '\\.')}\\b`);
    const same = found.filter((f) => pack.test(f.lowerName.replace(/(\d)\s+(?=(?:g|ml)\b)/g, '$1')));
    return [...same, ...found.filter((f) => !same.includes(f))].slice(0, limit);
  }
  // "death wings from social": the restaurant's own dishes come first
  const from = qRaw.match(/^(.+?)\s+(?:from|at)\s+(.+)$/);
  const place = from && BRAND_ITEMS.has(from[2].replace(/['’]/g, '').replace(/^socials$/, 'social')) ? from[2].replace(/['’]/g, '').replace(/^socials$/, 'social') : null;
  if (place) return searchOfflineFoods(`${place} ${from[1]}`, limit);
  const qClean = qRaw.replace(/['’]/g, '');
  const tokens = qClean.split(/\s+/).filter(Boolean);

  // Names we know people use for a specific food come first ("green ch" -> coconut and mint-coriander chutney)
  const boosted = [];
  const lateBoost = [];
  const boostMap = { ...FOOD_ALIASES, ...SEARCH_BOOST };
  if (qClean.length >= 3) {
for (const [key, target] of Object.entries(boostMap).sort((x, y) => (y[0] === qClean) - (x[0] === qClean))) {
      const lead = key === qClean || key.startsWith(qClean);
      // a longer query that contains a known name ("cabbage kofta curry" -> "cabbage kofta") still finds that food, after the direct matches
      const contained = !lead && key.length >= 5 && qClean.includes(key);
      if (lead || contained) {
        for (const t of [].concat(target)) {
          const f = foodsList.find((x) => x.lowerName === t.toLowerCase());
          if (f && !boosted.includes(f) && !lateBoost.includes(f)) (lead ? boosted : lateBoost).push(f);
        }
      }
    }
  }

  const exactMatches = [];
  const startsWithMatches = [];
  const tokenMatches = [];
  const secondaryMatches = [];

  for (const item of foodsList) {
    const itemClean = item.lowerName.replace(/['’]/g, '');
    
    if (itemClean === qClean || item.lowerName === qRaw) {
      exactMatches.push(item);
      if (exactMatches.length >= limit) break;
    } else if (itemClean.startsWith(qClean) || item.lowerName.startsWith(qRaw)) {
      startsWithMatches.push(item);
    } else if (tokens.length > 1 && tokens.every(tok => itemClean.includes(tok))) {
      tokenMatches.push(item);
    } else if (itemClean.includes(qClean) || item.lowerName.includes(qRaw)) {
      secondaryMatches.push(item);
    }
  }

  // Deduplicate results while maintaining priority order
  const seen = new Set();
  const combined = [];
  // Hand-checked entries before bulk data, then shorter (more general) names
  const byQuality = (a, b) => (b.curated - a.curated) || (a.lowerName.length - b.lowerName.length);
  startsWithMatches.sort(byQuality);
  tokenMatches.sort(byQuality);
  secondaryMatches.sort(byQuality);
  for (const item of [...boosted, ...exactMatches, ...startsWithMatches, ...tokenMatches, ...secondaryMatches, ...lateBoost]) {
    if (!seen.has(item.lowerName)) {
      seen.add(item.lowerName);
      combined.push(item);
      if (combined.length >= limit) break;
    }
  }

  return combined;
}

/**
 * Curated suggestions based on current energy and protein budget
 */
export function getSmartMealSuggestions(remainingCal, remainingP) {
  const suggestions = [];

  if (remainingP > 20) {
    suggestions.push({
      title: 'Boiled Eggs & Paneer',
      description: '2 boiled eggs with 50g fresh paneer',
      calories: 276,
      protein: 23,
      carbs: 4,
      fats: 18,
      query: '2 boiled eggs and 50g paneer'
    });
  }

  if (remainingCal >= 350) {
    suggestions.push({
      title: 'Dal Tadka with 2 Rotis',
      description: '1 bowl yellow dal with 2 whole wheat rotis',
      calories: 340,
      protein: 14,
      carbs: 56,
      fats: 6,
      query: '1 bowl dal and 2 chapatis'
    });
  }

  suggestions.push({
    title: 'Greek Yogurt / Curd Bowl',
    description: '1 cup fresh curd or yogurt',
    calories: 145,
    protein: 9,
    carbs: 11,
    fats: 7,
    query: '1 cup curd'
  });

  return suggestions;
}


function stemWord(word) {
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1);
  return word;
}

const FILLER = new Set([
  'the', 'a', 'an', 'some', 'of', 'my', 'at', 'in', 'from', 'little', 'more', 'plate', 'plates', 'bowl', 'bowls', 'cup', 'cups', 'piece', 'pieces', 'pcs', 'pc',
  'slice', 'slices', 'floret', 'florets', 'segment', 'segments', 'handful', 'handfuls', 'wedge', 'wedges', 'stalk', 'stalks', 'chunk', 'chunks', 'cube', 'cubes', 'serving', 'servings', 'katori', 'glass', 'glasses', 'small', 'medium', 'large', 'big', 'one', 'portion',
]);
const PACKAGED_RE = /\(\s*\d+\s*g(?:\s*pack)?\s*\)|\bpack\b|subway|kurkure|lay'?s|cornitos|britannia|maggi|corner house|domino|kfc|mcdonald|starbucks|haldiram|cadbury|nutella/i;

const tokensOf = (t) => t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9\s/-]/g, ' ').split(/[\s/-]+/).filter(Boolean);
const tokenHit = (qt, nt) => nt === qt || stemWord(nt) === stemWord(qt) || (qt.length >= 4 && nt.startsWith(qt));

// Every query word must appear in the name; fewer leftover words in the name = a closer, more generic match.
function strictCandidate(qTokens, rawQuery) {
  const brandWanted = PACKAGED_RE.test(rawQuery);
  let best = null;
  let bestScore = -Infinity;
  for (const item of foodsList) {
    const nameTokens = tokensOf(item.lowerName);
    if (!qTokens.every((qt) => nameTokens.some((nt) => tokenHit(qt, nt)))) continue;
    const extra = nameTokens.length - qTokens.length;
    let score = 100 - extra * 8;
    if (nameTokens[0] && tokenHit(qTokens[0], nameTokens[0])) score += 10;
    if (!brandWanted && PACKAGED_RE.test(item.name)) score -= 40;
    if (!item.est) score += 3;
    if (score > bestScore) { bestScore = score; best = item; }
  }
  return best;
}

/**
 * Resolve free text ("plain dosa", "green chutney", "2 boiled eggs") to a food.
 * Order: alias -> exact name -> every-word match -> head-noun fallback (flagged as approximate).
 */
export function resolveFood(text) {
  if (!text) return null;
  const raw = text.toLowerCase().replace(/['’]/g, '').replace(/\s+/g, ' ').trim();
  const words = tokensOf(raw).filter((w) => !FILLER.has(w));
  if (!words.length) return null;
  const clean = words.join(' ');

  for (const key of [raw, clean]) {
    if (FOOD_ALIASES[key]) {
      const f = nameIndex.get(FOOD_ALIASES[key].toLowerCase());
      if (f) return { item: f, approx: false };
    }
    if (nameIndex.has(key)) return { item: nameIndex.get(key), approx: false };
  }
  // plural of an alias ("two plain dosas")
  const singular = words.map(stemWord).join(' ');
  if (FOOD_ALIASES[singular]) {
    const f = nameIndex.get(FOOD_ALIASES[singular].toLowerCase());
    if (f) return { item: f, approx: false };
  }
  if (nameIndex.has(singular)) return { item: nameIndex.get(singular), approx: false };

  const full = strictCandidate(words, raw);
  if (full) return { item: full, approx: false };

  // Unknown variant ("ragi dosa"): fall back to the dish itself and say so, never to a different food.
  if (words.length > 1) {
    for (let i = 1; i < words.length; i += 1) {
      const rest = words.slice(i).join(' ');
      const key = rest;
      let f = null;
      if (FOOD_ALIASES[key] || FOOD_ALIASES[words.slice(i).map(stemWord).join(' ')]) {
        f = nameIndex.get((FOOD_ALIASES[key] || FOOD_ALIASES[words.slice(i).map(stemWord).join(' ')]).toLowerCase());
      }
      if (!f) f = nameIndex.get(rest) || nameIndex.get(words.slice(i).map(stemWord).join(' ')) || null;
      if (f) return { item: f, approx: true, asked: clean };
    }
  }
  return null;
}


// ── Typos: a word that is not in any food name is corrected only when exactly one known word is clearly closest ──
function editDistance(a, b) {
  const al = a.length; const bl = b.length;
  const d = Array.from({ length: al + 1 }, (_, i) => [i, ...Array(bl).fill(0)]);
  for (let j = 0; j <= bl; j += 1) d[0][j] = j;
  for (let i = 1; i <= al; i += 1) {
    for (let j = 1; j <= bl; j += 1) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); // swapped letters
    }
  }
  return d[al][bl];
}
let VOCAB = null;
const vocab = () => {
  if (VOCAB) return VOCAB;
  VOCAB = new Map(); // word -> how many food names use it (a tie between two near words goes to the far more common one)
  const add = (t) => tokensOf(t.replace(/\(.*?\)/g, ' ')).forEach((w) => { if (w.length >= 4 && !/\d/.test(w)) VOCAB.set(w, (VOCAB.get(w) || 0) + 1); });
  for (const k of nameIndex.keys()) add(k);
  for (const k of Object.keys(FOOD_ALIASES)) add(k);
  return VOCAB;
};
const SAFE_WORDS = new Set(['with', 'from', 'that', 'this', 'than', 'then', 'some', 'have', 'ordered', 'extra', 'cooked', 'plain', 'half', 'full', 'type', 'kind', 'into', 'just', 'also', 'more', 'less', 'only']);
export function correctWord(w) {
  if (w.length < 4 || /\d/.test(w) || SAFE_WORDS.has(w)) return null;
  const V = vocab();
  // a word that appears in some food name may still be a typo of another ("dosai" is only an alias): allow one edit for it
  const known = V.has(w) || V.has(stemWord(w));
  const maxD = known || w.length <= 5 ? 1 : 2;
  let best = null; let bestD = 99; let tie = false;
  for (const cand of V.keys()) {
    if (cand === w || cand[0] !== w[0] || Math.abs(cand.length - w.length) > maxD) continue;
    const dist = editDistance(w, cand);
    if (dist > maxD) continue;
    if (dist < bestD) { best = cand; bestD = dist; tie = false; }
    else if (dist === bestD && cand !== best) {
      const a = V.get(best); const b = V.get(cand);
      if (b >= a * 3) best = cand; else if (a < b * 3) tie = true; // clearly more common wins; otherwise it is a real tie
    }
  }
  return best && !tie ? best : null;
}
/** Resolve text containing typos ("chikcen biryani", "dosai"). Null if nothing is clearly meant. */
function fuzzyResolve(text) {
  const words = text.toLowerCase().replace(/['’]/g, '').split(/\s+/).filter(Boolean);
  let changed = false;
  const fixed = words.map((w) => { const c = correctWord(w); if (c) { changed = true; return c; } return w; });
  if (!changed) return null;
  const hit = resolveFood(fixed.join(' '));
  return hit ? { item: hit.item, approx: true, asked: text } : null;
}

/** True when this text names a food we have, spelling mistakes included (a near miss like "xyz pasta" -> pasta is not enough). */
export function knowsFood(text) {
  const hit = resolveFood(text);
  if (hit && !hit.approx) return true;
  const V = vocab();
  const parts = String(text || '').toLowerCase().split(/\s+/);
  const known = (w) => V.has(w) || V.has(stemWord(w));
  // the words no food name uses, then every word that looks like a slip, then one word at a time
  const fix = (w) => correctWord(w) || w;
  return [parts.map((w) => (known(w) ? w : fix(w))), parts.map(fix), ...parts.map((_, i) => parts.map((w, j) => (i === j ? fix(w) : w)))].some((p) => {
    const again = resolveFood(p.join(' '));
    return Boolean(again && !again.approx);
  });
}

// ── Learned answers to "which one?" questions: after the same answer twice, stop asking (never if answers differ) ──
const CHOICE_KEY = 'wellora_nlu_choices';
const readChoices = () => { try { return JSON.parse(localStorage.getItem(CHOICE_KEY) || '{}'); } catch { return {}; } };
export function recordClarifyChoice(key, itemName) {
  if (!key || !itemName) return;
  try {
    const all = readChoices();
    all[key] = all[key] || {};
    all[key][itemName] = (all[key][itemName] || 0) + 1;
    localStorage.setItem(CHOICE_KEY, JSON.stringify(all));
  } catch { /* storage unavailable: just keep asking */ }
}
function learnedChoice(key, candidates) {
  const seen = readChoices()[key];
  if (!seen) return null;
  const names = Object.keys(seen);
  if (names.length !== 1 || seen[names[0]] < 2) return null;
  return candidates.find((c) => (c.n || c.name) === names[0]) || null;
}

// ── Follow-ups and memory, all computed from the user's own log ──
const WORD_NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5, 'a half': 0.5 };
const NUM_PAT = '(\\d+(?:\\.\\d+)?|a\\s+half|half|one|two|three|four|five|six|seven|eight|nine|ten)';
const toNumber = (t) => (WORD_NUMS[t.replace(/\s+/g, ' ')] ?? parseFloat(t));
const EDIT_RES = [
  new RegExp(`^(?:(?:no|nope|oops|sorry|wait|actually|hmm)[\\s,.!]*)*(?:please\\s+)?(?:make|change|set|update|edit|fix)\\s+(?:it|that|this|the\\s+last\\s+(?:one|entry|meal|log))\\s+(?:to|as|into)?\\s*${NUM_PAT}\\b.*$`),
  new RegExp(`^(?:no|nope|oops|sorry|wait|actually|hmm)[\\s,.!]+(?:it\\s+was|that\\s+was|i\\s+(?:had|ate)|only|just|make\\s+it)?\\s*${NUM_PAT}(?:\\s+(?:of\\s+(?:them|it)|pieces?|pcs?|plates?|cups?|bowls?|servings?|only))?\\s*[.!]*$`),
  new RegExp(`^(?:it\\s+was\\s+|that\\s+was\\s+)?only\\s+${NUM_PAT}\\s*[.!]*$`),
];
const REPEAT_RE = /^(?:and\s+)?(?:please\s+)?(?:one\s+more|another(?:\s+one)?|same\s+again|again|one\s+more\s+of\s+(?:that|those|them|it))\s*[.!]*$/;
const entryTime = (e) => Date.parse(e.created_at || e.timestamp || '') || Number((String(e.id).match(/(\d{12,})/) || [])[1]) || 0;

function scaledLog(meal, factor, newCount) {
  const r1 = (n) => Math.round(n * 10) / 10;
  const items = (meal.items || []).map((it) => ({
    ...it,
    quantity: Math.round((it.quantity || 1) * factor * 100) / 100,
    calories: Math.round((it.calories || 0) * factor),
    protein: r1((it.protein || 0) * factor), carbs: r1((it.carbs || 0) * factor), fat: r1((it.fat || it.fats || 0) * factor), fibre: r1((it.fibre || 0) * factor),
    shown: it.shown ? it.shown.replace(/^\d+(?:\.\d+)?/, String(newCount)) : it.shown,
  }));
  const mealName = String(meal.meal_name || '').replace(/^\d+(?:\.\d+)?/, String(newCount));
  return {
    type: 'food_log', mealType: slotOf(meal), items, mealName,
    calories: Math.round((meal.calories || 0) * factor), protein: r1((meal.protein || 0) * factor),
    carbs: r1((meal.carbs || 0) * factor), fats: r1((meal.fats || 0) * factor), fibre: r1((meal.fibre || 0) * factor),
  };
}

function shiftDate(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(y, m - 1, d + days);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
const SLOT_WORDS = { breakfast: ['breakfast'], lunch: ['lunch'], dinner: ['dinner'], snack: ['morning_snack', 'evening_snack'], snacks: ['morning_snack', 'evening_snack'] };
const mealAsItems = (m) => (m.items && m.items.length ? m.items : [{ name: m.meal_name, quantity: 1, unit: 'serving', calories: m.calories, protein: m.protein, carbs: m.carbs, fat: m.fats, fibre: m.fibre }]);

/** Re-log what the user has eaten before. Always shown for confirmation: it never logs a guess. */
function recallMeal({ slotWord, source, ctx, todayStr, baseDate }) {
  const slots = SLOT_WORDS[slotWord] || [defaultSlotForNow()];
  const slotNice = slotWord || slots[0].replace('_', ' ');
  const fromDay = (dateStr) => (ctx.getMeals || getOfflineMeals)(dateStr).filter((m) => slots.includes(slotOf(m)));
  let meals = [];
  let intro = '';
  if (source === 'usual') {
    const groups = new Map();
    for (let i = 1; i <= 30; i += 1) {
      const day = fromDay(shiftDate(todayStr, -i));
      if (!day.length) continue;
      const sig = day.flatMap((m) => mealAsItems(m).map((it) => `${it.name}|${it.quantity}`)).sort().join(';');
      const g = groups.get(sig) || { n: 0, meals: day };
      g.n += 1;
      groups.set(sig, g);
    }
    const best = [...groups.values()].sort((a, b) => b.n - a.n)[0];
    if (!best) return { type: 'unmatched', reply: `I don't have any past ${slotNice} logs yet, so I can't tell what your usual is. Log a few and I'll learn it.` };
    meals = best.meals;
    intro = best.n >= 2 ? `Your usual ${slotNice} (you've had it ${best.n} times in the last month)` : `Your most recent ${slotNice} (I only have one to go on)`;
  } else {
    meals = fromDay(shiftDate(todayStr, source === 'yesterday' ? -1 : 0));
    if (!meals.length && source !== 'yesterday') {
      for (let i = 1; i <= 7 && !meals.length; i += 1) meals = fromDay(shiftDate(todayStr, -i));
    }
    if (!meals.length) return { type: 'unmatched', reply: `I couldn't find a ${slotNice} log to copy from.` };
    intro = source === 'yesterday' ? `Yesterday's ${slotNice}` : `Your last ${slotNice}`;
  }
  const items = meals.flatMap(mealAsItems).map((it) => ({ ...it }));
  const sum = (k) => Math.round(meals.reduce((a, m) => a + (m[k] || 0), 0) * 10) / 10;
  const parsed = {
    type: 'food_log', mealType: slots.length === 1 ? slots[0] : defaultSlotForNow(), items,
    mealName: meals.map((m) => m.meal_name).join(', '), calories: Math.round(sum('calories')), protein: sum('protein'),
    carbs: sum('carbs'), fats: sum('fats'), fibre: sum('fibre'), logDate: baseDate,
  };
  parsed.reply = `**Logged** ✓\n\n${parsed.mealName}\n\n**${parsed.calories} kcal** · ${parsed.protein} g protein`;
  parsed.extra = '';
  return {
    type: 'clarify',
    reply: `${intro}: ${parsed.mealName}, about **${parsed.calories} kcal**. Log it?`,
    options: [{ label: 'Yes, log it', kcal: parsed.calories, parsed }],
  };
}

function followUp(msgClean, ctx, dayRef, todayStr) {
  const lastOf = () => (ctx.getMeals || getOfflineMeals)(dayRef.date).slice().sort((a, b) => entryTime(b) - entryTime(a))[0];

  for (const re of EDIT_RES) {
    const m = msgClean.match(re);
    if (!m) continue;
    const newCount = toNumber(m[1]);
    if (!(newCount > 0 && newCount <= 50)) return null;
    const last = lastOf();
    if (!last) return { type: 'unmatched', reply: "There's nothing logged yet to change." };
    const oldCount = parseFloat((String(last.meal_name || '').match(/^(\d+(?:\.\d+)?)/) || [])[1]);
    if (!(oldCount > 0) || !last.items?.length) {
      return { type: 'unmatched', reply: `I can't tell how many "${last.meal_name}" was, so I haven't changed it. You can edit it from the day's meal list.` };
    }
    const replacement = scaledLog(last, newCount / oldCount, newCount);
    replacement.logDate = dayRef.date;
    replacement.reply = `**Updated** ✓\n\nNow ${replacement.mealName}: **${replacement.calories} kcal** · ${replacement.protein} g protein`;
    return { type: 'edit_last', mealId: last.id, replacement, reply: replacement.reply };
  }

  if (REPEAT_RE.test(msgClean)) {
    const last = lastOf();
    if (!last) return { type: 'unmatched', reply: "There's nothing logged yet to repeat." };
    const copy = scaledLog(last, 1, parseFloat((String(last.meal_name || '').match(/^(\d+(?:\.\d+)?)/) || [])[1]) || 1);
    copy.mealName = last.meal_name;
    copy.logDate = dayRef.date;
    copy.reply = `**Logged another** ✓\n\n${last.meal_name}\n\n**${copy.calories} kcal** · ${copy.protein} g protein`;
    return copy;
  }

  const usual = msgClean.match(/^(?:i\s+(?:had|ate|have)\s+|log\s+|add\s+)?(?:my\s+|the\s+)?usual(?:\s+(breakfast|lunch|dinner|snacks?))?(?:\s+(?:for|at)\s+(breakfast|lunch|dinner|snacks?))?\s*[.!]*$/);
  if (usual) return recallMeal({ slotWord: usual[1] || usual[2] || null, source: 'usual', ctx, todayStr, baseDate: ctx.selectedDate || todayStr });
  const same = msgClean.match(/^(?:i\s+(?:had|ate)\s+|log\s+|add\s+)?(?:the\s+)?same(?:\s+(breakfast|lunch|dinner|snacks?))?\s+(?:as|like)\s+(yesterday|last\s+night|last\s+time|before|earlier)\s*[.!]*$/);
  if (same) {
    const when = same[2];
    const slotWord = same[1] || (/night/.test(when) ? 'dinner' : null);
    return recallMeal({ slotWord, source: when === 'yesterday' || /night/.test(when) ? 'yesterday' : 'last', ctx, todayStr, baseDate: ctx.selectedDate || todayStr });
  }
  return null;
}

export function findBestFoodMatch(query) {
  return resolveFood(query)?.item || null;
}

/**
 * Deterministic offline NLU parser
 * Runs completely locally on the device in <2ms
 */
/** One-line, goal-aware description of progress toward the target weight. */
function goalProgressLine(plan, profile) {
  const g = plan?.goalType || profile?.goalType || 'lose_fat';
  const pr = plan?.progress || {};
  if (g === 'maintain') return `Holding steady at **${profile.currentWeightKg} kg**`;
  if (g === 'lose_fat') return `**${pr.kgToLose} kg** to lose, about **${plan.effectiveWeeklyLossKg} kg/week**`;
  return `**${pr.kgToGain} kg** to gain, about **${plan.effectiveWeeklyGainKg} kg/week**`;
}

/** Steps, burn, sleep for a day: from the watch / Health sync if there is one, else this phone's own step counter. */
function activityFor(date) {
  let m = {};
  try { m = JSON.parse(localStorage.getItem(`wellora_wearable_metrics_${date}`))?.metrics || {}; } catch { /* none */ }
  let phone = {};
  try { phone = JSON.parse(localStorage.getItem(`wellora_phone_steps_${date}`)) || {}; } catch { /* none */ }
  const steps = Math.max(m.steps || 0, phone.steps || 0);
  return { ...m, steps, distance_km: m.distance_km || (steps ? Math.round(steps * 0.0007 * 100) / 100 : 0) };
}

/** A forecast for "what if I eat this for 4 days", or null. Answered on the phone in every chat mode. */
export function answerWhatIf(message) {
  try {
    const profile = getSavedWeightProfile();
    const out = forecastFood(message, { profile, plan: profile.plan, resolveFood, activeBurnCredit });
    return out ? { type: 'plan_info', reply: out.reply } : null;
  } catch (err) {
    console.warn('[NLU] forecast skipped:', err);
    return null;
  }
}

export function parseAndLogOffline(message, ctx = {}) {
  const msgClean = message.toLowerCase().trim();

  // Which day is being asked about (default: the day open on the dashboard)
  const todayStr = ctx.todayStr || getLocalTodayDate();
  const dayRef = resolveDateRef(msgClean, ctx.selectedDate, todayStr);
  const dayMeals = () => (ctx.getMeals || getOfflineMeals)(dayRef.date);
  const dayWaterMl = () => (ctx.getWaterMl ? ctx.getWaterMl(dayRef.date) : getOfflineWater(dayRef.date).reduce((a, w) => a + (w.volume_ml || 0), 0));
  const dayTag = dayRef.note;
  const withDay = (r) => ({ ...r, reply: dayTag + r.reply });

  // 0. "Remove the last thing" / "undo that": never treat it as food
  if (/^(?:please\s+)?(?:(?:can|could|would)\s+you\s+)?(?:just\s+)?(?:remove|delete|undo|cancel|scratch|take\s+off|clear)\s+(?:the\s+|my\s+)?(?:last|previous|latest|recent|that|it|this)\b/.test(msgClean)
    || /^undo\b/.test(msgClean)
    || /\b(?:remove|delete|undo)\b.*\b(?:previous|last)\s+(?:thing|entry|meal|item|log|one|message)/.test(msgClean)) {
    return { type: 'undo_last' };
  }

  // 0a. "What if I eat this for 4 days?" Before the follow-ups, so a what-if can never change what was logged
  const what = answerWhatIf(message);
  if (what) return what;

  // 0b. Follow-ups on what was just logged ("make it 3"), repeats ("one more"), and memory ("my usual breakfast", "same as yesterday")
  const follow = followUp(msgClean, ctx, dayRef, todayStr);
  if (follow) return follow;

  // 1. Weight Logging (e.g. "weighed 79.5 kg", "weight 80 kg", "logged 78.5kg", "79.2 kg", "scale 80.1")
  const weightExplicitMatch = msgClean.match(/(?:i\s+)?(?:weigh|weighed|weight|logged\s+weight|current\s+weight|scale\s*(?:says|at)?)\s*(?:is|at|to|in\s*at)?\s*(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilos?)?/i);
  const weightBareMatch = msgClean.match(/^(\d{2,3}(?:\.\d+)?)\s*(?:kg|kgs|kilos)$/i);
  const targetWeightMatch = weightExplicitMatch || weightBareMatch;

  const isHypothetical = /\?|\b(?:what\s+if|if\s+i|should\s+i|can\s+i|would\s+i)\b/.test(msgClean);
  if (targetWeightMatch && !isHypothetical && parseFloat(targetWeightMatch[1]) >= 35 && parseFloat(targetWeightMatch[1]) <= 250) {
    const weightVal = parseFloat(targetWeightMatch[1]);
    logWeightEntry(weightVal);
    try { saveBodyWeightToHealthKit(weightVal); } catch {}
    const updatedProfile = getSavedWeightProfile();
    const plan = updatedProfile.plan;
    return {
      type: 'weight_log',
      weightKg: weightVal,
      reply: `Weight logged: **${weightVal} kg**.\n\n• Daily Target: **${plan.dailyCalorieTarget} kcal**\n• Target Goal: **${updatedProfile.targetWeightKg} kg** (${goalProgressLine(plan, updatedProfile)})\n• Target Date: **${plan.progress.targetDateFormatted}**`
    };
  }

  // 2. Water Logging (e.g. "+250ml", "500ml water", "drank 2 glasses of water", "logged 1 liter water")
  // Only a clear water statement: "500ml", "drank 2 glasses of water", "1 litre water". "2 cups of tea" is a meal.
  const waterMsg = msgClean.replace(/\s+(?:yesterday|today|last\s+night|this\s+morning|tonight|\d+\s+days?\s+ago)$/, '').replace(/^((?:i\s+)?(?:drank|had|took|logged)\s+)?(?:a|an|one)\s+(?=glass|cup|bottle)/, '$11 ').replace(/^((?:i\s+)?(?:drank|had|took|logged)\s+)?two\s+(?=glass|cup|bottle)/, '$12 ').replace(/^((?:i\s+)?(?:drank|had|took|logged)\s+)?three\s+(?=glass|cup|bottle)/, '$13 ');
  const waterMatch = waterMsg.match(/^(?:(?:i\s+)?(?:drank|had|logged|took|add(?:ed)?|\+)\s*)?(\d+(?:\.\d+)?)\s*(ml|liters?|litres?|l)\s*(?:of\s+)?(?:water|fluid|aqua)?\s*$/i)
    || waterMsg.match(/^(?:(?:i\s+)?(?:drank|had|logged|took|add(?:ed)?|\+)\s*)?(\d+(?:\.\d+)?)\s*(glass(?:es)?|cups?|bottles?)\s*(?:of\s+)?(?:water|fluid|aqua)\s*$/i)
    || waterMsg.match(/^water\s*(\d+(?:\.\d+)?)\s*(ml|l)?\s*$/i);

  if (waterMatch) {
    let qty = parseFloat(waterMatch[1]);
    const unit = (waterMatch[2] || 'ml').toLowerCase();
    if (unit.startsWith('l') && !unit.startsWith('glass')) {
      qty *= 1000;
    } else if (unit.startsWith('glass') || unit.startsWith('cup')) {
      qty *= 250;
    } else if (unit.startsWith('bottle')) {
      qty *= 500;
    }
    const ml = Math.round(qty);
    if (ml > 0 && ml <= 5000) {
      return {
        type: 'water',
        volumeMl: ml,
        logDate: dayRef.date,
        reply: `**${ml} ml of water added**`
      };
    }
  }

  // 2b. Plan, body and food questions (explain, what-if, can I eat X, on track, follow-ups)
  try {
    const profile = getSavedWeightProfile();
    const qa = answerQuestion(message, {
      profile,
      plan: profile.plan,
      meals: getOfflineMeals(),
      getMeals: ctx.getMeals || ((d) => getOfflineMeals(d)),
      getWaterMl: ctx.getWaterMl || ((d) => getOfflineWater(d).reduce((a, w) => a + (w.volume_ml || 0), 0)),
      getActivity: activityFor,
      selectedDate: ctx.selectedDate,
      todayStr: ctx.todayStr || getLocalTodayDate(),
      weightHistory: getWeightHistory(),
      resolveFood,
      calc: calculateWeightLossPlan,
      activityLabel: ACTIVITY_LEVELS.find((a) => a.key === profile.activityLevel)?.label,
    });
    if (qa) return qa;
  } catch (err) {
    console.warn('[NLU] question handler skipped:', err);
  }

  // 3. Hydration Status / Query
  if (
    msgClean.includes('how much water') || 
    msgClean.includes('hydration status') || 
    msgClean.includes('water goal') || 
    msgClean.includes('water intake') ||
    msgClean.includes('did i drink water')
  ) {
    const profile = getSavedWeightProfile();
    const targetMl = profile?.plan?.waterTargetMl || 2800;
    const currentMl = dayWaterMl();
    const pct = Math.round((currentMl / targetMl) * 100);
    const remainingMl = Math.max(0, targetMl - currentMl);

    return withDay({
      type: 'plan_info',
      reply: `**Hydration**\n\n• Logged: **${currentMl} ml** of ${targetMl} ml (${pct}%)\n• Remaining: **${remainingMl} ml**`
    });
  }

  // 4. Meal ideas: "suggest dinner", "healthy breakfast options", "high protein snack under 200 calories", "I'm hungry"
  if (isSuggestionRequest(msgClean)) {
    const profile = getSavedWeightProfile();
    const plan = profile.plan;
    const meals = dayMeals();
    const consumedCal = meals.reduce((acc, m) => acc + (m.calories || 0), 0);
    const consumedP = Math.round(meals.reduce((acc, m) => acc + (m.protein || 0), 0));
    const remainingCal = Math.max(0, plan.dailyCalorieTarget - consumedCal);
    const remainingP = Math.max(0, plan.macros.proteinG - consumedP);

    const out = suggestMeals({
      text: msgClean,
      hour: new Date().getHours(),
      remaining: { kcal: remainingCal, protein: remainingP },
      dailyTarget: plan.dailyCalorieTarget,
      eatenNames: meals.flatMap((m) => (m.items || []).map((i) => i.name)),
      profile: { ...profile, goalType: plan.goalType },
      getFood: (n) => nameIndex.get(n.toLowerCase()),
      seed: String(Date.now()),
    });
    const suggestions = out.suggestions;
    const asked = out.request.labels.length ? ` (${out.request.labels.join(', ')})` : '';
    let head;
    if (!suggestions.length) {
      head = `I couldn't find a ${out.slotLabel} that fits${asked} within about ${out.budget} kcal. Try loosening the request, for example without a calorie limit.`;
    } else if (out.dayIsFull) {
      head = `You have **${remainingCal} kcal** left ${dayRef.isToday ? 'today' : 'that day'}, so let's keep it light${asked}:`;
    } else {
      head = `**Here's what I'd have for ${out.slotLabel}**${asked}\n\nAiming for about ${out.budget} kcal and ${out.proteinGoal} g protein. You have ${remainingCal.toLocaleString('en-US')} kcal left ${dayRef.isToday ? 'today' : 'that day'}.`;
    }
    return {
      type: 'meal_suggestion',
      suggestions,
      remainingCal,
      remainingP,
      reply: dayTag + head + (suggestions.length ? '\n\n' + suggestions.map((x, i) => `**${i + 1}. ${x.title}**\n\n${x.calories} kcal · ${x.protein} g protein`).join('\n\n') : '')
    };
  }

  // 4b. "calories in a banana": a lookup, never a log
  const lookupM = msgClean.match(/^(?:how\s+many\s+|what(?:'s| is| are)\s+the\s+)?(?:calories|kcal|protein|macros?)\s+(?:are\s+|is\s+)?(?:in|for|of)\s+(?:a\s+|an\s+|one\s+|the\s+)?(.+?)\??$/);
  if (lookupM) {
    const r = resolveFood(lookupM[1].trim());
    if (r?.item) {
      const it = r.item;
      return {
        type: 'plan_info',
        reply: `**${it.n || it.name}**, ${it.u || it.unit || 'per serving'}: **${Math.round(it.cal)} kcal**.\n\n${it.p} g protein · ${it.c} g carbs · ${it.f} g fat\n\nHad it? Say "had ${lookupM[1].trim()}" and I'll log it.`
      };
    }
  }

  // 4c. "how much have I eaten / what's my protein today / calories left"
  if (/\b(?:eaten|ate|consumed|so\s+far|left|remaining|progress|summary)\b/.test(msgClean) && /\b(?:calories?|kcal|protein|carbs?|fats?|macros?|eaten|today|so\s+far)\b/.test(msgClean) && /\?|^(?:how|what|show|tell)/.test(msgClean)
    || /^(?:what(?:'s| is)\s+my|show\s+my|my)\s+(?:protein|carbs?|fats?|calories?|macros?)\b/.test(msgClean)) {
    const plan = getSavedWeightProfile()?.plan;
    const meals = dayMeals();
    const sumOf = (k) => Math.round(meals.reduce((a, m) => a + (m[k] || 0), 0));
    const day = ctx.getDay ? ctx.getDay(dayRef.date) : null;
    const goal = day ? day.budget : (plan?.dailyCalorieTarget || 2000);
    const eaten = day ? day.eaten : sumOf('calories');
    const pT = day ? day.proteinGoal : (plan?.macros?.proteinG || 100);
    const proteinEaten = day ? day.protein : sumOf('protein');
    const bonus = day && day.credit > 0 ? ` (includes a ${day.credit} kcal activity bonus)` : '';
    return withDay({
      type: 'plan_info',
      reply: `**${goal - eaten >= 0 ? `You have ${goal - eaten} kcal left` : `You are ${eaten - goal} kcal over`}**\n\n• Calories: **${eaten}** of ${goal} kcal${bonus}\n• Protein: **${proteinEaten}g** of ${pT}g\n• Carbs: **${sumOf('carbs')}g** • Fat: **${sumOf('fats')}g** • Fibre: **${sumOf('fibre')}g**`
    });
  }

  // 5. Calorie Limit / Budget Query
  if (
    msgClean.includes('calorie limit') || 
    msgClean.includes('how many calories') || 
    msgClean.includes('calorie budget') || 
    msgClean.includes('daily target') ||
    msgClean.includes('how much can i eat') ||
    msgClean.includes('calories left')
  ) {
    const profile = getSavedWeightProfile();
    const plan = profile.plan;
    const meals = dayMeals();
    const day = ctx.getDay ? ctx.getDay(dayRef.date) : null;
    const consumed = day ? day.eaten : meals.reduce((acc, m) => acc + (m.calories || 0), 0);
    const budget = day ? day.budget : plan.dailyCalorieTarget;
    const remaining = Math.max(0, budget - consumed);
    const bonusLine = day && day.credit > 0 ? `\n• Activity bonus: +${day.credit} kcal` : '';
    return withDay({
      type: 'plan_info',
      reply: `**Daily Calorie Target: ${plan.dailyCalorieTarget} kcal**${bonusLine}\n\n• Consumed Today: ${consumed} kcal\n• Remaining: **${remaining} kcal**\n• Protein Target: **${plan.macros.proteinG}g**`
    });
  }

  // 6. Weight Loss Progress / Goal Query
  if (
    msgClean.includes('weight goal') || 
    msgClean.includes('how much weight') || 
    msgClean.includes('weight loss goal') || 
    msgClean.includes('target weight') ||
    msgClean.includes('progress') ||
    msgClean.includes('when will i reach')
  ) {
    const profile = getSavedWeightProfile();
    const plan = profile.plan;
    return {
      type: 'plan_info',
      reply: `**Weight Progress**\n\n• Current: **${profile.currentWeightKg} kg**\n• Target: **${profile.targetWeightKg} kg**\n• ${goalProgressLine(plan, profile)}\n• Projected Date: **${plan.progress.targetDateFormatted}**`
    };
  }

  // 7. Protein Query
  if (
    msgClean.includes('protein target') || 
    msgClean.includes('how much protein') || 
    msgClean.includes('protein goal')
  ) {
    const profile = getSavedWeightProfile();
    const plan = profile.plan;
    const meals = dayMeals();
    const proteinConsumed = Math.round(meals.reduce((acc, m) => acc + (m.protein || 0), 0));
    return withDay({
      type: 'plan_info',
      reply: `**Protein Target: ${plan.macros.proteinG}g**\n\n• Logged Today: ${proteinConsumed}g\n• Remaining: **${Math.max(0, plan.macros.proteinG - proteinConsumed)}g**`
    });
  }

  // 8. Food Item Logging (Natural Language Extraction)
  if (/^(?:i\s+)?(?:had|ate|have)?\s*(?:my\s+)?(?:breakfast|brunch|lunch|dinner|supper|snacks?)$/.test(msgClean)) {
    return { type: 'unmatched', reply: 'What did you have? Try "2 idlis and a coffee for breakfast".' };
  }
  const food = parseFoodMessage(msgClean);
  // Tell the person what the meal leaves them for the rest of the day
  const addRoom = (parsed) => {
    const day = ctx.getDay ? ctx.getDay(dayRef.date) : null;
    const budget = day ? day.budget : getSavedWeightProfile()?.plan?.dailyCalorieTarget;
    if (!budget) return;
    const before = day ? day.eaten : dayMeals().reduce((a, m) => a + (Number(m.calories) || 0), 0);
    const left = Math.round(budget - before - parsed.calories);
    const when = dayRef.isToday ? 'today' : 'that day';
    const room = left >= 0
      ? `You have **${left.toLocaleString('en-US')} kcal** left ${when}.`
      : `That puts you **${(-left).toLocaleString('en-US')} kcal** over ${when}. A lighter next meal will even it out.`;
    parsed.reply += `\n\n${room}`;
    parsed.extra = [room, parsed.extra].filter(Boolean).join('\n\n');
  };
  if (food.type === 'clarify') {
    food.options.forEach((o) => { if (o.parsed.type === 'food_log') { o.parsed.logDate = dayRef.date; addRoom(o.parsed); } });
  }
  if (food.type === 'food_log') {
    food.logDate = dayRef.date;
    addRoom(food);
  }
  return food;
}

const SPLIT_RE = /\s*(?:,|;|\n|\+|&|\bn\b|\baur\b|\band\b|\blater\b|\bafter\s+that\b|\bafterwards\b|\bwith\b|\bplus\b|\balong\s+with\b|\bfollowed\s+by\b|\bthen\b|\balso\b)\s*/i;
// "tea with sugar", "coffee with milk": these describe the drink, not a second food
const MODIFIER_RE = /^(?:no\s+|some\s+|extra\s+|a\s+little\s+|little\s+)?(?:milk|sugar|ice|lemon|honey|salt|cream|water)$/i;

const EGG_COUNT_WORD = { 1: 'one', 2: 'two', 3: 'three' };
// "2 egg omelette" is one omelette made with two eggs, not two omelettes
function omeletteByEggs(msg) {
  return msg.replace(/\b(?:a\s+|an\s+|one\s+)?(\d|one|two|three)[\s-]*eggs?\s+(?:plain\s+)?(?:omelet+e?|omlet)\b/g, (m, n) => `omelette ${EGG_COUNT_WORD[{ one: 1, two: 2, three: 3 }[n] || n] || 'two'}egg`);
}

function cleanFoodMessage(msg) {
  return stripDatePhrases(omeletteByEggs(msg))
    .replace(/\b(mac|macaroni|fish|ham)\s+(?:n|&)\s+(cheese|chips)\b/g, '$1 and $2')
    .replace(/\bjuice\s+(?:without|with\s+no|no|minus)\s+(?:any\s+|added\s+)?sugar\b/g, 'juice')
    .replace(/\bjuice\s+with\s+(?:added\s+|some\s+)?sugar\b/g, 'juice with 2 tsp sugar') // a juice is not sweet by default, so the sugar has to count
    .replace(/\b(?:for|at|during|as|from|in|on|fr|4)\s+(?:my\s+|the\s+)?(?:breakfast|brunch|lunch|dinner|supper|snacks?|tea\s*time|evening\s+snack|morning\s+snack)\b/g, ' ')
    .replace(/\b(?:for|as)\s+(?:my\s+|the\s+|a\s+)?(?:dessert|sweet|sweets|mithai)\b/g, ' ')
    .replace(/\b(?:after|post)\s+(?:my\s+|the\s+)?(?:breakfast|lunch|dinner|supper|meal|food)\b/g, ' ')
    .replace(/\b(?:this\s+morning|this\s+afternoon|this\s+evening|today|tonight|last\s+night|yesterday|just\s+now|earlier|already)\b/g, ' ')
    .replace(/^(?:hey|hi|hello|ok|okay|so|um|well)\b[\s,.!]*/g, '')
    .replace(/\b(?:please|can\s+you|could\s+you|log|add|record|note\s+down|track)\b/g, ' ')
    .replace(/\b(?:i|we)\s*(?:'ve|have)?\s*(?:just\s+|also\s+)?(?:ate|had|have|eaten|consumed|drank|took|finished|ordered|grabbed)\b/g, ' ')
    .replace(/^\s*(?:just\s+)?(?:ate|had|have|eaten|consumed|drank|took|finished|ordered|grabbed)\b/g, ' ')
    .replace(/\b(?:i'?m|am|was|were)\s+(?:eating|having|drinking)\b/g, ' ')
    .replace(/\b(?:eating|having|drinking)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const UNIT_WORDS = 'plates?|bowls?|cups?|glass(?:es)?|pieces?|pcs?|slices?|servings?|katoris?|spoons?|tbsp|tsp|handfuls?|scoops?|nos?|florets?|segments?|wedges?|stalks?|chunks?|cubes?';
const HINDI_NUM = { ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, aadha: 0.5, aadhi: 0.5, dedh: 1.5, dhai: 2.5 };

/** Turns natural quantity wording ("a couple of", "one and a half", "half a bowl of", "idli x2") into "<number> <food>". */
function normaliseQuantityText(raw) {
  let t = raw.trim().replace(/^(?:about|around|roughly|approximately|maybe|like|some|nearly|almost)\s+/, '');
  t = t.replace(/^(?:a\s+)?couple\s+(?:of\s+)?/, '2 ')
    .replace(/^(?:a\s+)?few\s+(?:of\s+)?/, '3 ')
    .replace(/^(?:one|1)\s+and\s+(?:a\s+)?half\s+(?:of\s+)?/, '1.5 ')
    .replace(/^(?:two|2)\s+and\s+(?:a\s+)?half\s+(?:of\s+)?/, '2.5 ')
    .replace(/^(?:half|1\/2)\s+(?:a\s+|an\s+|of\s+(?:a\s+)?)?/, '0.5 ')
    .replace(/^(?:a\s+)?(?:quarter|1\/4)\s+(?:of\s+)?(?:a\s+)?/, '0.25 ');
  const w = t.split(/\s+/);
  if (HINDI_NUM[w[0]] !== undefined && w.length > 1) t = HINDI_NUM[w[0]] + ' ' + w.slice(1).join(' ');
  // "idli x2", "idli x 2", "idli - 2", "idli (2)", "idli 2 pcs", "idli 2"
  const tr = t.match(new RegExp('^([a-z][a-z\\s\'-]*?[a-z])\\s*(?:x|×|\\*|-|:)?\\s*\\(?(\\d+\\/\\d+|\\d+(?:\\.\\d+)?)\\)?\\s*((?:(?:small|medium|large|big|half)\\s+)?(?:' + UNIT_WORDS + '))?$'));
  const trNum = tr ? (tr[2].includes('/') ? tr[2].split('/').reduce((a, b) => parseFloat(a) / parseFloat(b)) : parseFloat(tr[2])) : 0;
  if (tr && trNum > 0 && trNum <= 50 && !/\b\d/.test(tr[1])) t = trNum + (tr[3] ? ' ' + tr[3] : '') + ' ' + tr[1]; // keep the unit typed after the number
  // "bowl of rice" with no number
  t = t.replace(new RegExp('^(?:' + UNIT_WORDS + ')\\s+of\\s+'), '1 ');
  return t;
}

// ── Weights typed after the food: "gajar halwa 100 g", "rice (200g)", "jalebi 1/4 kg" ──
const AMOUNT = '(\\d+\\s*\\/\\s*\\d+|\\d+(?:\\.\\d+)?)\\s*(g|gms?|grams?|ml|kgs?|kilos?)';
const WEIGHT_AFTER_RE = new RegExp(`^(.*?[a-z].*?)[\\s:(=~-]+(?:(?:about|around|approx|approximately|roughly|nearly|almost)\\s+)?${AMOUNT}\\s*\\)?\\.?$`);
const WEIGHT_FIRST_RE = new RegExp(`^${AMOUNT}\\s+(?:of\\s+)?(?=[a-z])`);
const readAmount = (n, unit) => {
  const [a, b] = n.split('/').map(Number);
  return `${Math.round((b ? a / b : a) * (/^k/.test(unit) ? 1000 : 1) * 10) / 10} ${unit === 'ml' ? 'ml' : 'g'}`;
};

/** Puts the weight in front, where the rest of the parser reads it. Names that carry a weight ("Jalebi (100 g)") stay whole. */
function weightFirst(segment) {
  const t = segment.trim();
  if (nameIndex.has(t)) return t;
  const first = t.match(WEIGHT_FIRST_RE);
  if (first) return `${readAmount(first[1], first[2])} ${t.slice(first[0].length)}`;
  const m = t.match(WEIGHT_AFTER_RE);
  if (!m) return t;
  // "1 bowl rice 200 g", "rice 1 bowl 200 g": the weight says more than the bowl
  const one = `(?:1|one|an?)\\s+(?:(?:${UNIT_WORDS})\\s+(?:of\\s+)?)?`;
  const food = m[1].replace(new RegExp(`^${one}`), '').replace(new RegExp(`\\s+(?:1|one|a)\\s+(?:${UNIT_WORDS})$`), '');
  // "parle g 65g", "lays 50g": a pack of exactly that weight beats another product scaled to it
  const packs = [brandLookup(t)?.item, resolveFood(t)?.item, fuzzyResolve(t)?.item].filter(Boolean);
  if (!resolveFood(food)?.item?.per100 && packs.some((x) => (x.n || x.name || '').toLowerCase().replace(/\s/g, '').includes(`${m[2]}${m[3][0]}`))) return t;
  return `${readAmount(m[2], m[3])} ${food}`;
}

/** "rice 200g dal 150g", "200g rice 150g dal", "curd 100 g 2 idli": several foods with no comma between them. */
function splitAtWeights(segment) {
  if (nameIndex.has(segment)) return [segment];
  const cut = /^[a-z]/.test(segment)
    ? segment.replace(new RegExp(`(\\s\\(?${AMOUNT}\\)?)\\s+(?=.*\\d)`, 'g'), '$1\n')
    : WEIGHT_FIRST_RE.test(segment) ? segment.replace(new RegExp(`\\s+(?=${AMOUNT}\\s+[a-z])`, 'g'), '\n') : segment;
  return cut.split('\n');
}

/** What to search for when a weight was typed with the food. */
export function withoutWeight(query) {
  const t = String(query || '').toLowerCase().trim();
  const moved = weightFirst(t);
  const m = moved.match(WEIGHT_FIRST_RE);
  return m ? { food: moved.slice(m[0].length).trim(), weight: `${m[1]}${m[2]}` } : { food: t, weight: null };
}

function parseQuantity(segment) {
  // "5 star" is a chocolate, not five stars
  let text = normaliseQuantityText(segment.replace(/\b(?:5|five)[\s-]*star\b/gi, 'fivestar'));
  // grams: "50g paneer", "100 grams of chicken"
  let m = text.match(/^(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams?)\s+(?:of\s+)?(.+)$/);
  if (m) return { quantity: 1, grams: parseFloat(m[1]), text: m[2] };
  // "2", "2.5", "1/2", "2x", "2 x"
  m = text.match(/^(\d+\s*\/\s*\d+|\d+(?:\.\d+)?)\s*(?:x|×)?\s*(?:(plates?|bowls?|cups?|glass(?:es)?|pieces?|pcs?|slices?|servings?|katoris?|nos?|tbsp|tsp|handfuls?|florets?|segments?|wedges?|stalks?|chunks?|cubes?|scoops?)\s+)?(?:of\s+)?(.*)$/);
  if (m && m[3]) {
    const q = m[1].includes('/') ? m[1].split('/').reduce((a, b) => parseFloat(a) / parseFloat(b)) : parseFloat(m[1]);
    return { quantity: q > 0 && q <= 50 ? q : 1, text: m[3], unit: m[2] || '', counted: true };
  }
  const words = text.split(/\s+/);
  if (NUMBER_WORDS[words[0]] !== undefined) {
    let rest = words.slice(1);
    let unit = '';
    if (/^(?:plates?|bowls?|cups?|glass(?:es)?|pieces?|pcs?|slices?|servings?|katoris?|tbsp|tsp|handfuls?|florets?|segments?|wedges?|stalks?|chunks?|cubes?|scoops?)$/.test(rest[0] || '')) { unit = rest[0]; rest = rest.slice(1); }
    if (rest[0] === 'of') rest = rest.slice(1);
    return { quantity: NUMBER_WORDS[words[0]], text: rest.join(' '), unit, counted: true };
  }
  return { quantity: 1, text };
}

// Whole foods (fruit, nuts, vegetables) are stored per 100 g with real portion weights. Words people use map to those portions.
const PORTION_WORDS = [
  [/\b(?:slices?|florets?|segments?)\b/, ['slice']],
  [/\b(?:handfuls?)\b/, ['handful']],
  [/\b(?:cups?)\b/, ['cup']],
  [/\b(?:tbsp|tablespoons?)\b/, ['tbsp']],
  [/\b(?:wedges?)\b/, ['wedge']],
  [/\b(?:stalks?)\b/, ['stalk']],
  [/\b(?:scoops?)\b/, ['scoop']],
  [/\b(?:katoris?|bowls?)\b/, ['katori', 'bowl', 'cup']],
  [/\b(?:plates?)\b/, ['plate']],
  [/\b(?:fillets?)\b/, ['fillet']],
  [/\b(?:tsp|teaspoons?)\b/, ['tsp']],
  [/\b(?:glass(?:es)?)\b/, ['glass', 'cup']],
  [/\b(?:breasts?)\b/, ['breast']],
  [/\b(?:thighs?)\b/, ['thigh']],
  [/\b(?:cans?)\b/, ['can']],
  [/\b(?:chunks?|cubes?)\b/, ['piece']],
  [/\b(?:pieces?|pcs?|nos?)\b/, ['piece', 'slice', 'floret', 'segment', 'whole', 'half']],
];
const PORTION_NOUN = { slice: 'slice', floret: 'floret', segment: 'segment', handful: 'handful', cup: 'cup', tbsp: 'tbsp', wedge: 'wedge', stalk: 'stalk', clove: 'clove', piece: 'piece', whole: 'medium', half: 'half', full: 'full', baby: 'baby carrot', cherry: 'cherry tomato', katori: 'katori', fillet: 'fillet', serving: 'serving', breast: 'breast', thigh: 'thigh', can: 'can', pat: 'pat', tsp: 'tsp', glass: 'glass' };

/** The portion the user named ("slices", "handful", "cup"), looked up in the food's own portions. Returns null if they named none, false if this food has no such portion. */
function pickPortion(food, unitWord, foodText) {
  // "soya chunks", "potato wedges": a word that belongs to the food's own name is not a portion the user picked
  if (!unitWord && food.aliases?.includes(String(foodText || '').toLowerCase().trim())) return null;
  const own = new Set(tokensOf(`${food.lowerName || food.name || food.n || ''}`).map(stemWord));
  const typed = String(foodText || '').toLowerCase().split(/\s+/).filter((w) => !own.has(stemWord(w))).join(' ');
  const said = `${unitWord || ''} ${typed}`.toLowerCase();
  // a size word only counts when this food has that size (large fries, but "a large apple" is still one apple)
  const size = said.match(/\b(small|medium|large)\b/);
  if (size) { const sp = food.portions.find((x) => x.key === size[1]); if (sp) return sp; }
  // sold as half or full (a 5 or 10 inch panini, a soup)
  if (/\bfull\b/.test(said)) { const fp = food.portions.find((x) => x.key === 'full'); if (fp) return fp; }
  for (const [re, keys] of PORTION_WORDS) {
    if (!re.test(said)) continue;
    for (const k of keys) {
      const p = food.portions.find((x) => x.key === k);
      if (p) return p;
    }
    const worded = food.portions.find((x) => re.test(String(x.label || '').toLowerCase())); // "1 scoop (66 g)" stored under another key
    if (worded) return worded;
    return false;
  }
  return null;
}

function titleCase(t) {
  return t.replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

// ── Brand-qualified requests: "paneer sandwich from third wave coffee" ──
const BRAND_ITEMS = new Map();
for (const it of foodsData) {
  if (!it.b) continue;
  const k = it.b.toLowerCase().replace(/['’]/g, '').trim();
  if (!BRAND_ITEMS.has(k)) BRAND_ITEMS.set(k, []);
  BRAND_ITEMS.get(k).push(it);
}
const nameTokens = (n) => tokensOf(n.replace(/\(.*?\)/g, ' ')).map(stemWord);

/** { brand, item } when one item fits, { brand, candidates } when several do, null when this is not a brand request. */
function brandLookup(foodText) {
  const m = foodText.match(/^(.+?)\s+(?:from|at|by)\s+(?:the\s+)?(.+)$/);
  if (!m) return null;
  const brandKey = m[2].replace(/['’]/g, '').replace(/\b(?:for|as)\s+(?:breakfast|lunch|dinner|brunch|snacks?)$/, '').replace(/^socials$/, 'social').trim();
  let items = BRAND_ITEMS.get(brandKey);
  if (!items) {
    // "thirdwave", "third-wave": ignore spaces and punctuation
    const squash = (t) => t.replace(/[^a-z0-9]/g, '');
    const sq = squash(brandKey);
    const hit = sq.length >= 4 ? [...BRAND_ITEMS.keys()].filter((k) => squash(k) === sq || squash(k).startsWith(sq)) : [];
    if (hit.length === 1) items = BRAND_ITEMS.get(hit[0]);
  }
  if (!items && brandKey.length >= 4) {
    // "third wave" for "Third Wave Coffee": accept a brand that starts with, or contains, every word typed
    const bw = tokensOf(brandKey);
    const hits = [...BRAND_ITEMS.keys()].filter((k) => { const kt = tokensOf(k); return bw.every((w) => kt.includes(w)) && k.startsWith(bw[0]); });
    if (hits.length === 1) items = BRAND_ITEMS.get(hits[0]);
  }
  if (!items) return null;
  const want = tokensOf(m[1]).filter((w) => !FILLER.has(w)).map(stemWord);
  if (!want.length) return null;
  // the menu's own short name for it: "peri peri fries", "michel panini"
  const known = resolveFood(`${items[0].b.toLowerCase().replace(/['’]/g, '')} ${m[1].trim()}`);
  if (known && !known.approx && known.item?.b === items[0].b && known.item.recipe) return { brand: items[0].b, item: known.item };
  const cands = items.filter((it) => { const nt = new Set(nameTokens(it.n)); return want.every((w) => nt.has(w)); });
  if (!cands.length) return null;
  if (cands.length === 1) return { brand: items[0].b, item: cands[0] };
  // An item whose name, minus the brand, is exactly what was asked for
  const brandToks = new Set(tokensOf(items[0].b).map(stemWord));
  const wantSet = new Set(want);
  const exact = cands.filter((it) => {
    const rest = new Set(nameTokens(it.n).filter((w) => !brandToks.has(w)));
    return rest.size === wantSet.size && [...rest].every((w) => wantSet.has(w));
  });
  if (exact.length === 1) return { brand: items[0].b, item: exact[0] };
  return { brand: items[0].b, candidates: cands.slice().sort((a, b) => nameTokens(a.n).length - nameTokens(b.n).length).slice(0, 6) };
}

const ASK_WHICH = [
  { re: /^(?:the\s+)?cheese$/, what: 'cheese', keys: ['cheddar cheese', 'mozzarella cheese', 'cheese slice (processed)'], labels: ['Cheddar (1 slice, 28 g)', 'Mozzarella (28 g)', 'Processed slice (about 20 g)'], question: 'Which cheese did you have?' },
  { re: /^(?:a\s+glass\s+of\s+|the\s+)?wine$/, what: 'wine', keys: ['red wine', 'white wine'], labels: ['Red wine (150 ml)', 'White wine (150 ml)'], question: 'Red or white wine?' },
  { re: /^(?:the\s+)?(?:ladoos?|laddus?|laddoos?)$/, what: 'ladoo', keys: ['besan ladoo', 'motichoor ladoo', 'khoa ladoo', 'sesame ladoo'], labels: ['Besan ladoo (about 40 g)', 'Motichoor ladoo (about 40 g)', 'Khoa ladoo', 'Sesame (til) ladoo'], question: 'Which ladoo did you have? They differ a lot in calories.' },
  { re: /^(?:the\s+)?(?:barfi|burfi|barfis|burfis)$/, what: 'barfi', keys: ['milk barfi / peda', 'kaju katli', 'coconut barfi'], labels: ['Milk barfi (about 25 g)', 'Kaju katli (about 20 g)', 'Coconut barfi (about 30 g)'], question: 'Which barfi did you have?' },
  { re: /^(?:the\s+)?halwa$/, what: 'halwa', keys: ['gajar halwa', 'sooji halwa (sheera)', 'moong dal halwa', 'badam halwa'], labels: ['Gajar (carrot) halwa', 'Sooji halwa / sheera', 'Moong dal halwa', 'Badam halwa'], question: 'Which halwa did you have?' },
  { re: /^(?:the\s+)?(?:payasam|payasa|payasum|paysam|payasham)$/, what: 'payasam', keys: ['paal payasam', 'payasam (semiya)', 'javvarisi payasam (sabudana)', 'paruppu payasam (moong dal)'], labels: ['Paal payasam (milk and rice)', 'Semiya payasam (vermicelli)', 'Javvarisi / sabudana payasam', 'Paruppu payasam (moong dal)'], question: 'Which payasam did you have?' },
  { re: /^(?:the\s+)?kala\s+chana$/, what: 'kala chana', keys: ['black chickpeas (boiled)', 'kala chana curry'], labels: ['Boiled kala chana (plain)', 'Kala chana curry / masala'], question: 'Plain boiled kala chana, or kala chana curry?' },
  { re: /^(?:the\s+)?(?:aloo|alu|potato)\s+(?:puri|poori)$/, what: 'aloo puri', keys: ['poori with aloo sabzi', 'potato stuffed poori'], labels: ['Puri with aloo sabzi (plate)', 'Stuffed aloo puri (1 piece)'], question: 'Puri with aloo sabzi, or a puri stuffed with potato?' },
  { re: /^(?:the\s+)?rajma$/, what: 'rajma', keys: ['rajma masala', 'rajma (boiled kidney beans)'], labels: ['Rajma masala / curry', 'Plain boiled rajma'], question: 'Rajma curry, or plain boiled rajma?' },
  { re: /^(?:the\s+)?dates?$/, what: 'dates', keys: ['dates (dried, khajoor)', 'dates (medjool)'], labels: ['Dried khajoor', 'Medjool'], question: 'Dates can be dried khajoor or Medjool, and they differ a lot in size. Which one did you have?' },
  { re: /^(?:(?:plain|cooked|grilled|boiled)\s+)?chicken$/, what: 'chicken', keys: ['chicken breast (cooked)', 'chicken thigh (cooked)'], labels: ['Breast (1 breast)', 'Thigh (1 thigh)'], question: 'Which cut of chicken did you have? Breast and thigh differ in calories.' },
];

// What went into the cup is part of the drink: "tea without sugar", "coffee 2 tsp sugar", "horlicks 250 ml milk"
const DRINK_WORD = '\\b(?:tea|chai|coffee|latte|cappuccino|espresso|americano|milk|hot chocolate|cocoa|horlicks|boost|bournvita|complan|milo)\\b';
const NO_SUGAR_RE = new RegExp(`(${DRINK_WORD}[^,;]*?)\\s+(?:without|no|with no|minus)\\s+(?:any\\s+|added\\s+)?sugar\\b`, 'g');
const SPOON_AFTER_RE = new RegExp(`(${DRINK_WORD}(?:[^,;]*?[a-z)])?)\\s+(?=(?:\\d+(?:\\.\\d+)?|half|one|two|three|a)\\s*(?:tsps?|teaspoons?|tbsps?|tablespoons?|spoons?)\\s+(?:of\\s+)?(?:sugar|powder)\\b|\\d+\\s*ml\\s+(?:[a-z0-9]+\\s+){0,4}(?:milk|water)\\b)`, 'g');
const LESS_SUGAR_RE = new RegExp(`(${DRINK_WORD}[^,;]*?)\\s+(?:with\\s+)?(?:less|half|light)\\s+sugar\\b`, 'g');
const splitDrinkWords = (t) => (nameIndex.has(t) ? t : t.replace(LESS_SUGAR_RE, '$1, less sugar').replace(NO_SUGAR_RE, '$1, no sugar').replace(SPOON_AFTER_RE, (m, a) => (/\b(?:with|and|of|plus|in)$/.test(a) ? m : `${a}, `)));

function parseFoodMessage(msgClean, forced = {}) {
  const cleaned = splitDrinkWords(cleanFoodMessage(msgClean))
    .replace(/\b(?:one|1)\s+and\s+(?:a\s+)?half\b/g, '1.5')
    .replace(/\b(?:two|2)\s+and\s+(?:a\s+)?half\b/g, '2.5');

  // The whole sentence may be one dish whose name contains "and"/"with" ("dal and rice" style combos in the database)
  const whole = parseQuantity(weightFirst(cleaned));
  const byPlace = () => { const item = brandLookup(whole.text)?.item; return item ? { item, approx: false } : null; };
  const byAlias = () => { const r = resolveFood(whole.text); return r && !r.approx && r.item?.aliases?.includes(whole.text) ? { item: r.item, approx: false } : null; }; // "social mac and cheese"
  const wholeHit = /\b(?:and|with)\b/.test(whole.text) ? (nameIndex.has(whole.text) ? { item: nameIndex.get(whole.text), approx: false } : byPlace() || byAlias()) : null; // "mac and cheese from social" is one dish too

  // only a restaurant's name: ask for the dish instead of guessing one
  const onlyPlace = BRAND_ITEMS.get(whole.text.replace(/['’]/g, '').replace(/^socials$/, 'social').trim());
  if (onlyPlace) return { type: 'unmatched', reply: `What did you have from ${onlyPlace[0].b}? Try "${onlyPlace.find((x) => x.recipe)?.aliases?.[0] || onlyPlace[0].n}".` };

  let drink = null; // the last drink named, which "2 tsp sugar" or "250 ml milk" after it belongs to
  const stir = (mix) => {
    const { spec, listed, cups, ratio, at, label } = drink;
    drink.mix = mix;
    const t = applyMix(spec, mix, listed, cups, ratio);
    const words = mixText(spec, mix);
    Object.assign(matchedItems[at], { calories: t.calories, protein: t.protein, carbs: t.carbs, fat: t.fats, fibre: t.fibre, shown: `${label}${words ? ` (${words})` : ''}` });
  };

  const segments = wholeHit ? [weightFirst(cleaned)] : cleaned.split(SPLIT_RE).map((p) => p.trim()).filter(Boolean).flatMap(splitAtWeights).map(weightFirst);

  let ambiguity = null;
  let portionProblem = null;
  const m0 = (t) => t.replace(/\s+(?:from|at|by)\s+.+$/, '');
  const matchedItems = [];
  const unsized = [];
  const notFound = [];
  const approximations = [];
  const notes = [];

  segments.forEach((segment, idx) => {
    if (idx > 0 && drink && !forced[idx]) {
      const stirred = readMixWords(drink.spec, drink.mix, segment);
      if (stirred) { stir(stirred); return; }
    }
    // "200 ml milk": drinks are poured, so ml is an amount of the drink
    const poured = segment.match(/^(\d+(?:\.\d+)?)\s*ml\s+(?:of\s+)?(.+)$/i);
    const spooned = segment.match(/^(\d+(?:\.\d+)?|an?|one|two|three|four|half)\s*(?:heaped\s+)?(tsps?|teaspoons?|tbsps?|tablespoons?|spoons?)\s+(?:of\s+)?(.+)$/i);
    const { quantity, grams, text, unit: unitWord, counted } = parseQuantity(poured ? poured[2] : segment);
    const foodText = text.trim();
    if (!foodText) return;
    const several = grams && foodText.match(/^(\d+|two|three|four|five|six)\s+([a-z].*)$/);
    if (several && !nameIndex.has(foodText)) { // "2 chicken breast 150 g": 150 g in all, or each? Ask instead of guessing
      portionProblem = `Is ${grams} g the total, or the weight of each one? Type the total, for example "${grams} g ${several[2]}".`;
      return;
    }
    const sweetened = spooned && /\bjuice$/.test(segments[idx - 1] || ''); // "beetroot juice with 2 tsp sugar": plain juice has none in it, so count it
    // "oats 40 g with milk 200 ml": milk that was measured and is not for a drink is food of its own
    const measured = (poured || grams) && /^(?:milk|cream|honey|sugar)$/.test(foodText) && !new RegExp(DRINK_WORD).test(segments[idx - 1] || '');
    if (idx > 0 && MODIFIER_RE.test(foodText) && !sweetened && !measured) return; // "coffee with milk"

    let hit;
    // "full michel panini", "a half laura": the size word is not part of the dish's name
    const sized = foodText.match(/^(?:an?\s+)?(full|half)\s+(?:size\s+)?(.+)$/);
    const sizedItem = sized && !forced[idx] ? (brandLookup(sized[2])?.item || resolveFood(sized[2])?.item) : null;
    if (forced[idx]) hit = { item: forced[idx], approx: false };
    else if (sizedItem?.portions?.some((x) => x.key === 'full')) hit = { item: sizedItem, approx: false };
    else {
      const bl = brandLookup(foodText);
      if (bl?.item) hit = { item: bl.item, approx: false };
      else if (bl?.candidates && !ambiguity) { ambiguity = { idx, foodText: m0(foodText), brand: bl.brand, candidates: bl.candidates }; return; }
      else if (/^(?:the\s+)?green\s+chutney$/.test(foodText) && /\b(?:samosa|pakora|pakoda|bhajiya|sandwich|chaat|kebab|kabab|tikka|puri|roll|wrap|paratha|bhel|pav|cutlet|tikki)\b/.test(cleaned)) {
        // With chaat, snacks and sandwiches, green chutney is the mint-coriander one; with dosa and idli it is coconut
        hit = { item: nameIndex.get('mint coriander chutney'), approx: false };
      }
      else if (/^(?:the\s+)?green\s+chutney$/.test(foodText)) {
        // Green chutney can be coconut or mint-coriander: always ask unless a snack makes it obvious
        const opts = ['coconut chutney', 'mint coriander chutney'].map((k) => nameIndex.get(k)).filter(Boolean);
        const lc = opts.length === 2 ? learnedChoice('green chutney', opts) : null;
        if (lc) { hit = { item: lc, approx: false }; notes.push(`Used your usual green chutney (${lc.n}). Say "coconut chutney" or "mint chutney" to change.`); }
        else if (!ambiguity && opts.length === 2) { ambiguity = { idx, foodText: 'green chutney', brand: '', candidates: opts, generic: true }; return; }
        if (!lc) hit = { item: opts[0], approx: false };
      }
      else if (ASK_WHICH.find((a) => a.re.test(foodText))) {
        // Names that cover very different foods: ask rather than pick one
        const a = ASK_WHICH.find((x) => x.re.test(foodText));
        const opts = a.keys.map((k) => nameIndex.get(k)).filter(Boolean);
        const lc = opts.length === a.keys.length ? learnedChoice(a.what, opts) : null;
        if (lc) { hit = { item: lc, approx: false }; notes.push(`Used your usual ${a.what} (${lc.n}). Name the type to change it.`); }
        else if (!ambiguity && opts.length === a.keys.length) { ambiguity = { idx, foodText: a.what, brand: '', candidates: opts, generic: true, question: a.question, labels: a.labels }; return; }
        if (!lc) hit = { item: opts[0], approx: false };
      }
      else hit = wholeHit && idx === 0 ? wholeHit : (resolveFood(foodText) || fuzzyResolve(foodText));
    }
    if (!hit) {
      if (/[a-z]{3,}/.test(foodText)) notFound.push(foodText);
      return;
    }
    // "2 tbsp horlicks" is the powder, not two mugs of it
    const hitName = hit.item.n || hit.item.name;
    const powder = spooned && (/powder$/i.test(hitName) && drinkOfPowder(hitName) ? hit.item : nameIndex.get(powderOfDrink(hitName)));
    // ...and plain "horlicks" is the mug, not a spoon of powder
    const mugOf = !spooned && !grams && !/powder/.test(foodText) && nameIndex.get(drinkOfPowder(hitName));
    const found = correctOfflineItem(powder || mugOf || hit.item);
    const spoonKey = /^(?:tbsp|table)/i.test(spooned?.[2] || '') ? 'tbsp' : 'tsp';
    const pouredMl = poured ? parseFloat(poured[1]) : 0;
    const mlOf = (t) => parseFloat((String(t || '').match(/([\d.]+)\s*ml\b/i) || [])[1]) || 0;
    drink = null;
    let ratio = 1;
    let cups = null;
    let qty = quantity;
    let shown = null;
    let totalGrams = null; // whole foods: nutrition comes from per-100 g values, never from a rounded single piece
    if (found.per100 && found.portions) {
      const base = found.portions.find((x) => x.key === found.baseKey) || found.portions[0];
      const wet = pouredMl && found.portions.find((x) => mlOf(x.label));
      const spoonPortion = powder && found.portions.find((x) => x.key === spoonKey);
      if (pouredMl) {
        totalGrams = pouredMl * (wet ? wet.grams / mlOf(wet.label) : 1);
        qty = totalGrams / found.baseGrams;
        cups = 1; ratio = qty;
        shown = `${pouredMl} ml ${found.n || found.name}`;
      } else if (spoonPortion) {
        const n = parseQuantity(`${spooned[1]} food`).quantity;
        totalGrams = n * spoonPortion.grams;
        qty = totalGrams / found.baseGrams;
        cups = n;
        shown = `${n} ${spoonKey} ${found.n || found.name}`;
      } else if (grams) {
        qty = grams / found.baseGrams;
        totalGrams = grams;
        shown = `${grams} g ${found.n || found.name}`;
      } else {
        const picked = pickPortion(found, unitWord, foodText);
        if (picked === false) {
          portionProblem = `${found.n || found.name} can be logged as ${found.portions.filter((x) => x.key !== 'g100').map((x) => x.label.replace(/\s*\(.*$/, '').replace(/^1\s+/, '')).join(', ')}, or by grams (for example "100g ${(found.n || found.name).toLowerCase()}").`;
          return;
        }
        // a number counts the food's natural unit (5 almonds); no number logs a normal portion (a handful, a cup)
        const bare = found.portions.find((x) => x.key === found.bareKey);
        let p = picked || (!counted && bare) || base;
        // "half michel panini" means the half size, not half of the half size
        const halfSize = (quantity === 0.5 || /^(?:an?\s+)?half\b/.test(foodText)) && !picked && found.portions.some((x) => x.key === 'full') && found.portions.find((x) => x.key === 'half');
        const count = halfSize ? 1 : quantity;
        if (halfSize) p = halfSize;
        qty = count * p.grams / found.baseGrams;
        totalGrams = count * p.grams;
        cups = count; ratio = p.grams / found.baseGrams;
        shown = `${count} ${found.n || found.name} (${PORTION_NOUN[p.key] || p.label.replace(/\s*\((?:about|\d).*$/, '').replace(/^1\s+/, '')}${count <= 1 || !PORTION_NOUN[p.key] || /^(?:whole|half|full|tbsp|tsp)$/.test(p.key) ? '' : 's'})`;
      }
    } else if (pouredMl && (mlOf(found.u || found.unit) || found.g || found.servingG)) {
      // a drink weighs about as much as the same ml of water
      qty = pouredMl / (mlOf(found.u || found.unit) || found.g || found.servingG);
      cups = 1; ratio = qty;
      shown = `${pouredMl} ml ${found.n || found.name}`;
    } else if (grams) {
      // 70 g of Maggi is the dry packet; any other weight is taken as cooked noodles
      const packets = grams % 70 === 0 && /^maggi 2-minute/i.test(found.n || found.name);
      const w = (found.u || found.unit || '').match(/(\d+(?:\.\d+)?)\s*(?:g|ml)\b/);
      const one = w ? parseFloat(w[1]) : packets ? 70 : (found.g ?? found.servingG);
      if (!one) {
        const nm = found.n || found.name;
        portionProblem = `I don't know how much one serving of ${nm} weighs, so I can't convert ${grams} g. Log it as a number of servings (for example "2 ${nm.toLowerCase()}") or pick it in Search.`;
        return;
      }
      qty = grams / one;
      shown = `${grams} g ${found.n || found.name}`;
    }
    if (hit.approx) approximations.push(`${titleCase(hit.asked)} → ${found.n || found.name}`);

    if (!found.per100 && /^serving$/i.test((found.u || found.unit || '').trim())) unsized.push(found.n || found.name);
    matchedItems.push({
      name: found.n || found.name,
      quantity: Math.round(qty * 100) / 100,
      unit: found.u || found.unit || 'serving',
      calories: totalGrams != null ? Math.round(found.per100.cal * totalGrams / 100) : Math.round((found.cal || 0) * qty),
      protein: totalGrams != null ? Math.round(found.per100.p * totalGrams / 10) / 10 : Math.round((found.p || 0) * qty * 10) / 10,
      carbs: totalGrams != null ? Math.round(found.per100.c * totalGrams / 10) / 10 : Math.round((found.c || 0) * qty * 10) / 10,
      fat: totalGrams != null ? Math.round(found.per100.f * totalGrams / 10) / 10 : Math.round((found.f || 0) * qty * 10) / 10,
      fibre: totalGrams != null ? Math.round(found.per100.fb * totalGrams / 10) / 10 : Math.round((found.fb || 0) * qty * 10) / 10,
      approx: Boolean(hit.approx),
      shown,
    });
    const last = matchedItems[matchedItems.length - 1];
    const name = found.n || found.name;
    // powder then milk ("2 tbsp hot chocolate powder with 250 ml milk") makes the drink
    const mug = powder || /powder$/i.test(name) ? nameIndex.get(drinkOfPowder(name)) : null;
    const asDrink = mug && totalGrams && /\b(?:milk|water)\b/.test(segments[idx + 1] || '') ? correctOfflineItem(mug) : null;
    const spec = drinkSpec(asDrink || found);
    if (spec) {
      const listed = { calories: last.calories, protein: last.protein, carbs: last.carbs, fats: last.fat, fibre: last.fibre };
      const n = cups ?? qty;
      const clean = drinkName(asDrink ? asDrink.n || asDrink.name : name);
      const mix = !asDrink ? spec.start : powder
        ? { ...spec.start, spoons: n, spoonUnit: spoonKey }
        : { ...spec.start, spoons: Math.max(0.5, Math.round(2 * totalGrams / spec.powder.tsp) / 2), spoonUnit: 'tsp' };
      const count = asDrink ? 1 : n;
      drink = { spec, mix, listed, cups: count, ratio, at: matchedItems.length - 1, label: pouredMl ? `${pouredMl} ml ${clean}` : count === 1 ? clean : `${count} ${clean}` };
      if (asDrink) { last.name = asDrink.n || asDrink.name; last.quantity = 1; last.unit = asDrink.u || asDrink.unit; stir(mix); }
    }
  });

  if (ambiguity) {
    const options = ambiguity.candidates.map((it) => {
      const parsed = parseFoodMessage(msgClean, { ...forced, [ambiguity.idx]: it });
      return { memoryKey: ambiguity.generic ? ambiguity.foodText : `brand:${ambiguity.brand}:${ambiguity.foodText}`, itemName: it.n, label: ambiguity.labels ? ambiguity.labels[ambiguity.candidates.indexOf(it)] : ambiguity.brand ? it.n.replace(new RegExp('^' + ambiguity.brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*', 'i'), '') : it.n.replace(/\s*\(.*$/, ''), kcal: Math.round(it.cal || 0), parsed };
    });
    return {
      type: 'clarify',
      reply: ambiguity.brand ? `There are a few ${titleCase(ambiguity.foodText)} options at ${ambiguity.brand}. Which one did you have?` : ambiguity.question || `Green chutney can be coconut or mint-coriander. Which one did you have?`,
      options,
    };
  }

  if (portionProblem) return { type: 'unmatched', reply: portionProblem };

  if (matchedItems.length === 0) {
    // A question we do not know how to answer: say so kindly, instead of blaming the food database
    if (looksLikeQuestion(msgClean) && !/^(?:i\s+)?(?:had|ate|eaten|drank|have)\b/.test(msgClean)) {
      return { type: 'plan_info', reply: `I am not sure about that one yet.\n\n${helpReply()}` };
    }
    return {
      type: 'unmatched',
      notFoundName: notFound[0] || '',
      reply: `I couldn't find "${notFound[0] || msgClean}" in the food database. Try a simpler name like "2 idlis and a coffee", or use Search to pick it.`
    };
  }

  const sum = (k) => matchedItems.reduce((acc, it) => acc + it[k], 0);
  const round1 = (n) => Math.round(n * 10) / 10;
  const totalCalories = Math.round(sum('calories'));
  const totalProtein = round1(sum('protein'));
  const itemNames = matchedItems.map((it) => it.shown || `${it.quantity}× ${it.name}`).join(', ');

  const extra = [];
  if (approximations.length) extra.push(`I used the closest match for ${approximations.join(', ')}; you can swap it from Search if that's off.`);
  extra.push(...notes);
  if (matchedItems.some((it) => hasEstimatedFibre(it.name))) extra.push(FIBRE_ESTIMATE_TEXT);
  if (unsized.length) extra.push(`The database doesn't say how big a serving of ${unsized.join(', ')} is, so check the amount against what you ate.`);
  if (notFound.length) extra.push(`I couldn't find: ${notFound.join(', ')}.`);

  const slotHit = msgClean.match(/\b(breakfast|brunch|lunch|dinner|supper|morning\s+snack|evening\s+snack|tea\s*time|snacks?)\b/);
  const slotWord = slotHit ? slotHit[1].replace(/\s+/g, ' ') : null;
  const mealType = !slotWord ? null
    : /breakfast|brunch/.test(slotWord) ? 'breakfast'
    : /lunch/.test(slotWord) ? 'lunch'
    : /dinner|supper/.test(slotWord) ? 'dinner'
    : /morning/.test(slotWord) ? 'morning_snack'
    : 'evening_snack';

  const slotName = mealType ? mealType.replace('_', ' ') : '';
  const reply = [
    `**${slotName ? `${slotName[0].toUpperCase()}${slotName.slice(1)} logged` : 'Logged'}** ✓`,
    matchedItems.map((it) => it.shown || `${it.quantity === 1 ? '' : `${it.quantity} × `}${it.name.replace(/\s*\([^)]*\)/g, '')}`).join(', '),
    `**${totalCalories} kcal** · ${totalProtein} g protein`,
    ...extra,
  ].filter(Boolean).join('\n\n');

  return {
    type: 'food_log',
    extra: extra.join('\n\n'),
    mealType,
    items: matchedItems,
    mealName: itemNames,
    calories: totalCalories,
    protein: totalProtein,
    carbs: round1(sum('carbs')),
    fats: round1(sum('fat')),
    fibre: round1(sum('fibre')),
    reply
  };
}
