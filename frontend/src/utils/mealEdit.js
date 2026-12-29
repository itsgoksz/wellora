// Pure helpers for editing how much of a logged meal was eaten.

/** The quantity at the front of a meal name ("2× Idli" is 2, "Idli" is 1). */
export function mealQuantity(name) {
  const m = String(name || '').trim().match(/^(\d+(?:\.\d+)?)\s*[×x]\s*/i);
  return m ? parseFloat(m[1]) : 1;
}

const round1 = (n) => Math.round(n * 10) / 10;
const fmtQty = (q) => String(Math.round(q * 100) / 100).replace(/\.0+$/, '');

/** The same meal at a new quantity: the name, calories and every macro scale together. */
export function scaleMealQuantity(meal, newQty) {
  const oldQty = mealQuantity(meal.meal_name);
  const q = Math.min(50, Math.max(0.25, Number(newQty) || oldQty));
  const f = q / oldQty;
  const base = String(meal.meal_name || '').trim().replace(/^(\d+(?:\.\d+)?)\s*[×x]\s*/i, '');
  const next = { ...meal };
  next.meal_name = q === 1 ? base : `${fmtQty(q)}× ${base}`;
  next.calories = Math.max(0, Math.round((meal.calories || 0) * f));
  for (const k of ['protein', 'carbs', 'fats', 'fibre']) next[k] = Math.max(0, round1((meal[k] || 0) * f));
  if (Array.isArray(meal.items)) {
    next.items = meal.items.map((it) => ({
      ...it,
      ...(it.quantity != null ? { quantity: round1(it.quantity * f) } : {}),
      ...(it.calories != null ? { calories: Math.round(it.calories * f) } : {}),
      ...(it.protein != null ? { protein: round1(it.protein * f) } : {}),
      ...(it.carbs != null ? { carbs: round1(it.carbs * f) } : {}),
      ...(it.fat != null ? { fat: round1(it.fat * f) } : {}),
      ...(it.fibre != null ? { fibre: round1(it.fibre * f) } : {}),
    }));
  }
  return next;
}
