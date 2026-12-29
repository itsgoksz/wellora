// The five daily eating slots, in order. Legacy "snack" logs are placed by the hour they were logged.
export const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Breakfast', hint: 'Morning' },
  { key: 'morning_snack', label: 'Morning snack', hint: 'Mid-morning' },
  { key: 'lunch', label: 'Lunch', hint: 'Afternoon' },
  { key: 'evening_snack', label: 'Evening snack', hint: 'Tea time' },
  { key: 'dinner', label: 'Dinner', hint: 'Night' },
];

export const slotLabel = (key) => MEAL_SLOTS.find((s) => s.key === key)?.label || 'Meal';

/** Slot to pre-select when logging right now. */
export function defaultSlotForNow(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h < 10.5) return 'breakfast';
  if (h < 12.5) return 'morning_snack';
  if (h < 16) return 'lunch';
  if (h < 19) return 'evening_snack';
  return 'dinner';
}

/** Resolve a stored meal to one of the five slots. */
export function slotOf(meal) {
  const t = meal?.meal_type;
  if (MEAL_SLOTS.some((s) => s.key === t)) return t;
  if (t === 'snack' || t === 'meal' || !t) {
    const d = meal?.created_at ? new Date(meal.created_at) : null;
    const h = d && !Number.isNaN(d.getTime()) ? d.getHours() : null;
    if (t === 'snack' || h !== null) {
      if (h === null) return 'evening_snack';
      if (h < 11) return 'breakfast';
      if (h < 12.5) return 'morning_snack';
      if (h < 16) return t === 'snack' ? 'evening_snack' : 'lunch';
      if (h < 19) return 'evening_snack';
      return 'dinner';
    }
  }
  return 'evening_snack';
}

export function groupMealsBySlot(meals = []) {
  const groups = MEAL_SLOTS.map((s) => ({ ...s, meals: [], kcal: 0 }));
  for (const m of meals) {
    const g = groups.find((x) => x.key === slotOf(m));
    g.meals.push(m);
    g.kcal += Number(m.calories) || 0;
  }
  return groups;
}
