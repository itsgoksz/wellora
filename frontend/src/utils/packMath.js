// Turns whatever is known about a packaged food into pack and piece figures.
import { helpingGrams, pieceKind } from './pieceRules';

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;

export const scale100 = (o, grams) => ({
  cal: Math.round((o.cal || 0) * grams / 100), p: r1((o.p || 0) * grams / 100), c: r1((o.c || 0) * grams / 100),
  f: r1((o.f || 0) * grams / 100), fb: r1((o.fb || 0) * grams / 100),
});

/** Per-100 g figures: the label's, or worked back from what was stored for a known weight. */
export function per100Of(product) {
  if (product?.official_100g?.cal > 0) return product.official_100g;
  const whole = product?.pack_nutrition || { cal: product?.calories, p: product?.protein, c: product?.carbs, f: product?.fats, fb: product?.fibre };
  if (!(product?.pack_weight_g > 0)) return null;
  const k = 100 / product.pack_weight_g;
  return { cal: (whole.cal || 0) * k, p: (whole.p || 0) * k, c: (whole.c || 0) * k, f: (whole.f || 0) * k, fb: (whole.fb || 0) * k };
}

/** Adds piece figures to a product whose pack weight and pack nutrition are settled. */
export function withPieces(p) {
  const kind = pieceKind(p.food_name);
  const knownCount = p.pieces_per_pack > 1 ? p.pieces_per_pack : 0;
  const userPiece = p.piece_source === 'user' && p.piece_weight_g > 0;
  const serving = !kind && p.pack_unknown ? p.serving_g || 0 : 0;
  const many = kind?.many || (serving ? 'servings' : knownCount || userPiece ? (p.piece_name && p.piece_name !== 'piece' ? p.piece_name : 'pieces') : '');
  const some = p.pack_unknown ? 0 : helpingGrams(p.food_name, p.pack_weight_g, p.serving_g);
  const helping = { default_mode: some ? 'grams' : 'pack', default_grams: some || Math.min(p.pack_weight_g || 100, 100) };
  if (!many) return { ...p, piece_name: '', piece_singular: '', piece_weight_g: 0, pieces_per_pack: 0, piece_nutrition: null, ...helping, default_pieces: 1 };

  let weight = 0;
  let estimated = false;
  if (userPiece) weight = p.piece_weight_g;
  else if (knownCount && !p.pack_unknown) weight = p.pack_weight_g / knownCount;
  else if (serving) weight = serving;
  else if (kind?.serving && p.serving_g >= 10 && p.serving_g <= 100) weight = p.serving_g;
  else if (kind?.weight) { weight = kind.weight; estimated = true; }

  const share = weight && p.pack_weight_g ? weight / p.pack_weight_g : 0;
  const whole = p.pack_nutrition;
  return {
    ...p,
    piece_name: many,
    piece_singular: kind?.one || p.piece_singular || many.replace(/s$/, ''),
    piece_weight_g: r2(weight),
    piece_estimated: estimated,
    pieces_per_pack: weight && !p.pack_unknown ? Math.max(1, Math.round(p.pack_weight_g / weight)) : 0,
    piece_nutrition: share ? { cal: r1(whole.cal * share), p: r2(whole.p * share), c: r2(whole.c * share), f: r2(whole.f * share), fb: r2(whole.fb * share) } : null,
    // open on the pieces only when we know how big one is; otherwise the pack can be logged straight away
    default_mode: weight && (kind || p.pack_unknown || p.default_mode === 'pieces') ? 'pieces' : helping.default_mode,
    default_grams: helping.default_grams,
    default_pieces: kind?.start || p.default_pieces || 1,
  };
}
