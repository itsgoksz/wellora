// A treat is earned by burning calories, but burned calories first pay off anything eaten over today's budget.

const n = (v) => Math.max(0, Math.round(Number(v) || 0));

/**
 * @param earned  kcal burned today
 * @param claimed kcal of treats already claimed today (those meals are paid for, so they don't count as overeating)
 * @param eaten   all kcal logged today, claimed treats included
 * @param goal    the day's food budget
 */
export function treatBalance({ earned, claimed, eaten, goal }) {
  const owed = n(goal) > 0 ? Math.max(0, n(eaten) - n(claimed) - n(goal)) : 0;
  const unspent = Math.max(0, n(earned) - n(claimed));
  return { owedKcal: owed, unspentKcal: unspent, availableKcal: Math.max(0, unspent - owed) };
}

/** How far one treat is: what has to be burned in all, how much of that is done, and what is left. */
export function treatProgress(bank, treatKcal) {
  const needed = n(treatKcal) + bank.owedKcal;
  const done = Math.min(needed, bank.unspentKcal);
  return { needed, done, remaining: needed - done, pct: needed ? Math.floor((done / needed) * 100) : 0 };
}
