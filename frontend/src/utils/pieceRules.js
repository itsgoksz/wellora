// How a packaged food is counted out (truffles, mini bars, squares, marshmallows) and label figures we have checked.

import { powderKind } from './drinks';

/** A bar or box of chocolate (not a chocolate biscuit, drink, ice cream and so on). */
export function isChocolateBar(name = '') {
  return /chocolate|dairy milk|bournville|lindt/i.test(name)
    && !/biscuit|cookie|cake|ice.?cream|drink|shake|spread|syrup|sauce|powder|cereal|muesli|granola|protein|wafer|croissant|muffin|brownie|hot choc/i.test(name);
}

/** The first helping to show for a big pack: a handful of snacks, a bowl of cereal, otherwise 100 g. 0 = the whole pack is a normal portion. */
export function helpingGrams(name = '', packGrams = 0, servingGrams = 0) {
  if (!(packGrams >= 250)) return 0;
  if (/\bdrink|juice|water|soda|cola|\bml\b|shake|lassi|buttermilk|beverage|\bmilk\b(?!.*(?:powder|biscuit|chocolate|rusk))/i.test(name)) return packGrams > 500 ? 250 : 0;
  if (servingGrams >= 5 && servingGrams <= packGrams / 2) return servingGrams;
  if (/chips|crisps|bhujia|namkeen|mixture|sev\b|nuts?\b|almond|cashew|pista|raisin|makhana|popcorn|biscuit|cookie|rusk|khakhra|chocolate|candy|toffee/i.test(name)) return 30;
  if (/muesli|granola|oats|flakes|cereal|chocos/i.test(name)) return 40;
  return 100;
}

/** What one piece of this food is called and typically weighs. weight 0 = not known, the user tells us. */
export function pieceKind(name = '') {
  if (/marshmallow/i.test(name) && !/hot choc|drink|biscuit|cake|spread/i.test(name)) {
    return { one: 'marshmallow', many: 'marshmallows', weight: /mini/i.test(name) ? 2 : 7, start: /mini/i.test(name) ? 5 : 1 };
  }
  // things taken by the spoon, scoop or slice, never a whole jar or loaf at a time. serving: true = the pack's own serving size wins
  if (/\b(?:whey|protein powder|mass gainer|casein|plant protein|isolate)\b/i.test(name) && !/\bbars?\b|cookie|shake|drink|oats|\d ?ml\b/i.test(name)) return { one: 'scoop', many: 'scoops', weight: 33, start: 1, serving: true };
  if (/\bsugar\b|jaggery powder/i.test(name) && !/free|biscuit|cookie|no added|no sugar|zero|less|candy|drink|cola|juice/i.test(name)) return { one: 'teaspoon', many: 'teaspoons', weight: 4.2, start: 1 };
  if (powderKind(name)) return { one: 'tablespoon', many: 'tablespoons', weight: powderKind(name).tbsp, start: 1 };
  if (/\b(?:honey|ghee|nutella|jam|marmalade|preserve|mayonnaise|mayo|ketchup|pickle|achaar|tahini|hummus|chutney|(?:peanut|almond|cashew|nut) butter|(?:hazelnut|chocolate|cocoa|sandwich|cheese) spread|(?:chilli|soya?|schezwan|pasta|hot|mustard) sauce|(?:olive|sunflower|mustard|groundnut|coconut|cooking|vegetable|sesame|gingelly|rice bran) oil)\b/i.test(name)
    && !/biscuit|cookie|cake|\bbars?\b|chips|crisps|nuts?\b(?! butter)|almonds|cereal|flakes|oats|granola|noodle|snack|popcorn|bhujia|roll|sandwich(?! spread)|bread|rusk|toffee|candy|lozenge|yogh?urt|drink|juice|tea\b|paneer|chicken|ice.?cream|wafer|mustard fish/i.test(name)) {
    return { one: 'tablespoon', many: 'tablespoons', weight: /honey|jam|marmalade|preserve/i.test(name) ? 21 : /ghee|oil/i.test(name) ? 14 : 15, start: 1 };
  }
  if (/\b(?:bread|sandwich loaf)\b/i.test(name) && !/bread ?(?:sticks?|crumbs?)|garlic|pita|rusk|banana|stuffed|pizza|naan|\brolls?\b/i.test(name)) return { one: 'slice', many: 'slices', weight: 28, start: 2 };
  if (!isChocolateBar(name)) return /ferrero|rocher|raffaello/i.test(name) ? { one: 'piece', many: 'pieces', weight: /raffaello/i.test(name) ? 10 : 12.5, start: 1 } : null;
  if (/lindor|truffle/i.test(name)) return { one: 'truffle', many: 'truffles', weight: 12.5, start: 1 };
  if (/rocher/i.test(name)) return { one: 'piece', many: 'pieces', weight: 12.5, start: 1 };
  if (/napolitain|lindt.*(assorted|swiss premium|mini)|(assorted|mini).*lindt/i.test(name)) return { one: 'mini bar', many: 'mini bars', weight: 6.2, start: 1 };
  return { one: 'square', many: 'squares', weight: 0, start: 1 };
}

/** Products checked against a photo of their own label. */
export const LABELLED_BARCODES = {
  '5022032147213': {
    // Whittard's own page: 3 heaped teaspoons (20 g) in 200 ml of milk
    food_name: 'Whittard Luxury Hot Chocolate', brand: 'Whittard of Chelsea', pack_weight_g: 350, serving_g: 20, pack_unit: 'tin', weight_source: 'label',
    official_100g: { cal: 409, p: 9.5, c: 67, f: 8.7, fb: 0 },
  },
  '5022032150886': {
    food_name: 'Whittard Mini Marshmallows', brand: 'Whittard of Chelsea', pack_weight_g: 90, weight_source: 'label',
    official_100g: { cal: 324, p: 4.7, c: 76.3, f: 0, fb: 0 },
  },
  '5022032152361': {
    // label: per 100 g figures. The 80 g pack weight is from a retailer listing for Whittard code 362129.
    food_name: 'Whittard Dark Chocolate 70%', brand: 'Whittard of Chelsea', pack_weight_g: 80, weight_source: 'label',
    official_100g: { cal: 583, p: 7.4, c: 44, f: 42, fb: 0 },
  },
};

/** Lindt's UK Lindor milk label. Online entries for it carry other figures and a single truffle as the "pack". */
export function correctFromLabel(product) {
  const name = `${product?.brand || ''} ${product?.food_name || ''}`;
  // the assorted mini bars box: 5 pieces (31 g) = 173 kcal, 11 g fat, 16 g carbs, 2 g protein
  if (/lindt/i.test(name) && /napolitain|assorted|swiss premium/i.test(name) && !/lindor|truffle/i.test(name) && product.weight_source !== 'user') {
    const next = { ...product, official_100g: { cal: 558, p: 6.5, c: 51.6, f: 35.5, fb: 2.9 } };
    if (!(next.pack_weight_g > 40)) delete next.pack_weight_g;
    delete next.pack_nutrition;
    delete next.piece_nutrition;
    return next;
  }
  if (!(/lindt|lindor/i.test(name) && /lindor|truffle/i.test(name) && /milk/i.test(name)) || product.weight_source === 'user') return product;
  const next = { ...product, official_100g: { cal: 623, p: 5, c: 44, f: 47, fb: 0 } };
  if (!(next.pack_weight_g > 20)) delete next.pack_weight_g;
  delete next.pack_nutrition;
  delete next.piece_nutrition;
  return next;
}
