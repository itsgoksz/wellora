// Plain helpers (no app imports) so they can be tested on their own.

const mealSig = (m, date) => `${date || ''}|${String(m.meal_name || m.description || '').trim().toLowerCase()}|${Math.round(m.calories || 0)}`;

/**
 * Local on-device meals whose server copy has come back under a different id (the dev backend and the cloud both
 * give a saved meal a new id). They are the same meal, so counting both showed every meal twice. Matching is
 * one-to-one, so two identical meals the user really logged twice both survive.
 */
export function localMealsAlreadyOnServer(localMeals, remoteMeals, dateOf = () => null) {
  const remoteIds = new Set((remoteMeals || []).map((m) => String(m.id)));
  const pool = new Map();
  for (const l of localMeals || []) {
    if (remoteIds.has(String(l.id))) continue; // (a local copy under any id: the device's own, or one pulled from another source)
    const k = mealSig(l, l.date);
    if (!pool.has(k)) pool.set(k, []);
    pool.get(k).push(String(l.id));
  }
  const matched = new Map(); // remote id -> local id
  for (const r of remoteMeals || []) {
    const arr = pool.get(mealSig(r, r.date || dateOf(r)));
    if (arr && arr.length) matched.set(String(r.id), arr.shift());
  }
  return matched;
}


/**
 * One day's meals from the device and from the server, each shown once. Meals the user deleted are left out even when
 * the server still returns them (a refresh often overtakes the delete request, which made a deleted row come back).
 * `twins`: shown server id -> the hidden on-device copy of the same meal. Deleting the shown one must take both.
 */
export function combineDay(localMeals, remoteMeals, date, isDeleted = () => false) {
  const remote = (remoteMeals || []).filter((m) => !isDeleted(m.id));
  const local = (localMeals || []).filter((m) => !isDeleted(m.id));
  const twins = localMealsAlreadyOnServer(local, remote, () => date);
  const remoteIds = new Set(remote.map((m) => String(m.id)));
  const hidden = new Set(twins.values());
  const unmerged = local.filter((m) => !remoteIds.has(String(m.id)) && !hidden.has(String(m.id)));
  return { meals: [...unmerged, ...remote], unmerged, twins };
}
