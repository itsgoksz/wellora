// One definition of "how is today going", shared by the Companion so its numbers always match the Home dial.
// Plain helpers (no app imports besides mealMatch) so they can be tested on their own.
import { localMealsAlreadyOnServer } from './mealMatch';

/** A day's meals from the device plus whatever the server returned, counting a meal that exists in both only once. */
export function mergeDayMeals(dateStr, localMeals, dash) {
  const local = localMeals || [];
  const remote = dash?.date === dateStr ? (dash.recent_meals || []) : [];
  const localIds = new Set(local.map((m) => String(m.id)));
  const sameMeal = new Set(localMealsAlreadyOnServer(local, remote, () => dateStr).keys());
  return [...local, ...remote.filter((m) => !localIds.has(String(m.id)) && !sameMeal.has(String(m.id)))];
}

/**
 * Calories left = budget - eaten + activity bonus, exactly as the Home dial works it out.
 * When the dashboard has loaded this day its totals are used as they are (they are already merged and de-duplicated).
 */
export function daySummary({ dateStr, dash, localMeals = [], localWaterMl = 0, plan, activeKcal = 0, creditFn = () => 0 }) {
  const loaded = dash?.date === dateStr && Number.isFinite(dash.total_calories);
  const meals = mergeDayMeals(dateStr, localMeals, dash);
  const sum = (k) => meals.reduce((a, m) => a + (Number(m[k]) || 0), 0);
  const eaten = Math.round(loaded ? dash.total_calories : sum('calories'));
  const protein = Math.round(loaded ? (dash.total_protein || 0) : sum('protein'));
  // Water is whatever is logged on the device, exactly what the Home water vessel counts (a server total can be stale after a delete)
  const waterMl = localWaterMl;
  const goal = plan?.dailyCalorieTarget || 2176;
  const credit = loaded || dash?.date === dateStr ? Math.max(0, Math.round(creditFn(plan, activeKcal) || 0)) : 0;
  const proteinGoal = plan?.macros?.proteinG || 144;
  const waterGoal = plan?.waterTargetMl || 2800;
  return {
    eaten, protein, waterMl, goal, credit,
    budget: goal + credit,
    remainingCal: Math.max(0, goal + credit - eaten),
    proteinGoal, remainingP: Math.max(0, proteinGoal - protein),
    waterGoal, waterPct: Math.min(100, Math.round((waterMl / waterGoal) * 100)),
  };
}
