import { localMealsAlreadyOnServer } from './mealMatch';
import { track } from './telemetry';
import { localFetch } from './api';
import { saveMealToHealthKit, saveWaterToHealthKit } from './useAppleHealth';
import { 
  syncMealToSupabase, 
  deleteMealFromSupabase, 
  syncWaterToSupabase, 
  deleteWaterFromSupabase 
} from './supabase';
import { markDeleted, isDeleted } from './tombstones';
import { scaleMealQuantity } from './mealEdit';

const STORAGE_KEY_MEALS = 'wellora_offline_meals';
const STORAGE_KEY_WATER = 'wellora_offline_water';
const STORAGE_KEY_QUEUE = 'wellora_sync_queue';

function notifyDataUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
  }
}

export function getLocalTodayDate() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getActiveSelectedDate() {
  if (typeof window !== 'undefined' && window.__WELLORA_SELECTED_DATE__) {
    return window.__WELLORA_SELECTED_DATE__;
  }
  return getLocalTodayDate();
}

/**
 * Get offline meals for a specific date
 */
export function getOfflineMeals(dateStr = getLocalTodayDate()) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MEALS);
    const all = raw ? JSON.parse(raw) : [];
    return all.filter(m => m.date === dateStr);
  } catch {
    return [];
  }
}

/**
 * Merge remote meals from Supabase/Backend into local storage so calendar
 * and history indicators for all days are always immediately available offline.
 */
/** Calendar date (in the user's own timezone) of an ISO timestamp. Splitting the string would give the UTC date, a day off for evenings and early mornings. */
function localDateOfIso(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export { localMealsAlreadyOnServer };

/**
 * `forDate`: the day these meals were fetched for. Some sources (the dev backend) return meals without any date, and
 * without it a meal fetched for another day would be stamped as today's.
 */
export function mergeRemoteMeals(remoteMeals, forDate = null) {
  if (!Array.isArray(remoteMeals) || remoteMeals.length === 0) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MEALS);
    const local = raw ? JSON.parse(raw) : [];
    const localMap = new Map(local.map(m => [String(m.id), m]));
    let modified = false;
    const sameAsLocal = localMealsAlreadyOnServer(local, remoteMeals, (r) => forDate || (r.created_at ? localDateOfIso(r.created_at) : null));

    for (const rm of remoteMeals) {
      const id = String(rm.id);
      if (isDeleted(id)) continue; // user deleted it: don't let a cloud pull bring it back
      if (!localMap.has(id) && sameAsLocal.has(id)) continue; // already here under its on-device id
      const existing = localMap.get(id);
      const formattedDate = existing?.date || rm.date || forDate || (rm.created_at ? localDateOfIso(rm.created_at) : null) || getLocalTodayDate();

      if (!existing || existing.date !== formattedDate || existing.meal_type !== rm.meal_type) {
        localMap.set(id, {
          ...(existing || {}),
          id,
          meal_name: rm.meal_name || rm.description || rm.original_text || (Array.isArray(rm.items) && rm.items.length ? rm.items.map((i) => i.name || i.food_name).filter(Boolean).join(', ') : '') || 'Meal',
          calories: Math.round(rm.calories || 0),
          protein: Math.round((rm.protein || 0) * 10) / 10,
          carbs: Math.round((rm.carbs || 0) * 10) / 10,
          fats: Math.round((rm.fats || 0) * 10) / 10,
          fibre: Math.round((rm.fibre || 0) * 10) / 10,
          meal_type: rm.meal_type || 'snack',
          items: rm.items || [],
          date: formattedDate,
          created_at: rm.created_at || existing?.created_at || new Date().toISOString(),
          is_offline: false
        });
        modified = true;
      }
    }

    if (modified) {
      localStorage.setItem(STORAGE_KEY_MEALS, JSON.stringify(Array.from(localMap.values())));
      notifyDataUpdated();
    }
  } catch (err) {
    console.warn('[OfflineStore] mergeRemoteMeals error:', err);
  }
}

/**
 * Merge remote water entries into local storage so hydration history is preserved.
 */
export function mergeRemoteWater(remoteWater) {
  if (!Array.isArray(remoteWater) || remoteWater.length === 0) return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WATER);
    const local = raw ? JSON.parse(raw) : [];
    const localMap = new Map(local.map(w => [String(w.id), w]));
    let modified = false;

    for (const rw of remoteWater) {
      const id = String(rw.id);
      if (isDeleted(id)) continue;
      const formattedDate = rw.date || localDateOfIso(rw.created_at || rw.timestamp) || getLocalTodayDate();
      const existing = localMap.get(id);

      if (!existing || existing.date !== formattedDate) {
        localMap.set(id, {
          ...(existing || {}),
          id,
          volume_ml: Math.round(rw.volume_ml || 0),
          beverage_type: rw.beverage_type || 'water',
          date: formattedDate,
          timestamp: rw.created_at || rw.timestamp || existing?.timestamp || new Date().toISOString(),
          is_offline: false
        });
        modified = true;
      }
    }

    if (modified) {
      localStorage.setItem(STORAGE_KEY_WATER, JSON.stringify(Array.from(localMap.values())));
      notifyDataUpdated();
    }
  } catch (err) {
    console.warn('[OfflineStore] mergeRemoteWater error:', err);
  }
}

/**
 * Get offline water entries for a specific date
 */
export function getOfflineWater(dateStr = getLocalTodayDate()) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WATER);
    const all = raw ? JSON.parse(raw) : [];
    return all.filter(w => w.date === dateStr);
  } catch {
    return [];
  }
}

/**
 * Log a meal offline
 */
// A second identical save landing within this window is a double tap or a double-fired handler, not a real second meal
const DUPLICATE_WINDOW_MS = 2500;
let lastMealSave = { sig: '', at: 0, meal: null };

export async function logMealOffline({
  mealName,
  calories,
  protein = 0,
  carbs = 0,
  fats = 0,
  fibre = 0,
  mealType = 'snack',
  items = [],
  dateStr = getActiveSelectedDate(),
  batch = false // part of a one-tap meal: two equal entries are intended, and the caller announces the whole meal
}) {
  const safeDateStr = dateStr || getActiveSelectedDate();
  const sig = [mealName, Math.round(calories), mealType, safeDateStr, Math.round(protein), Math.round(carbs), Math.round(fats)].join('|');
  const nowMs = Date.now();
  if (!batch && lastMealSave.meal && lastMealSave.sig === sig && nowMs - lastMealSave.at < DUPLICATE_WINDOW_MS) {
    return lastMealSave.meal;
  }
  track('meal_logged');
  const newMeal = {
    id: 'offline_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
    meal_name: mealName,
    calories: Math.round(calories),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fats: Math.round(fats * 10) / 10,
    fibre: Math.round(fibre * 10) / 10,
    meal_type: mealType,
    items,
    date: safeDateStr,
    created_at: safeDateStr === getLocalTodayDate() ? new Date().toISOString() : `${safeDateStr}T12:00:00.000Z`,
    is_offline: true
  };

  lastMealSave = { sig, at: nowMs, meal: newMeal };
  if (!batch && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wellora:mealLogged', { detail: { name: mealName, calories: newMeal.calories, mealType, meal: newMeal } }));

  // 1. Save to local storage
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MEALS);
    const all = raw ? JSON.parse(raw) : [];
    all.unshift(newMeal);
    localStorage.setItem(STORAGE_KEY_MEALS, JSON.stringify(all));

    // Add to sync queue for when backend is online
    const rawQueue = localStorage.getItem(STORAGE_KEY_QUEUE);
    const queue = rawQueue ? JSON.parse(rawQueue) : [];
    queue.push({ type: 'meal', data: newMeal });
    localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(queue));
    notifyDataUpdated();
  } catch (err) {
    console.warn('[OfflineStore] Storage error:', err);
  }

  // 2. Continuous HealthKit write-back (Native on-device HealthKit works 100% offline!)
  // Never wait on it: the first write shows the Health permission sheet, and a new user who hasn't answered it
  // (or whose sheet never appears) would otherwise leave the log screen hanging after the meal is already saved.
  Promise.resolve()
    .then(() => saveMealToHealthKit({
      calories: newMeal.calories,
      protein: newMeal.protein,
      carbs: newMeal.carbs,
      fat: newMeal.fats,
      mealName: newMeal.meal_name
    }))
    .catch((hkErr) => console.warn('[OfflineStore] HealthKit write-back error:', hkErr));

  // 3. Cloud sync to Supabase (immediate background attempt)
  syncMealToSupabase(newMeal).catch(() => {});

  // 4. Attempt silent flush if online
  flushSyncQueue();

  return newMeal;
}

/**
 * Log water offline
 */
export async function logWaterOffline(volumeMl, beverageKey = 'water', dateStr = getActiveSelectedDate()) {
  track('water_logged');
  const safeDateStr = dateStr || getActiveSelectedDate();
  const newEntry = {
    id: 'offline_' + Date.now(),
    volume_ml: volumeMl,
    beverage_type: beverageKey,
    date: safeDateStr,
    timestamp: safeDateStr === getLocalTodayDate() ? new Date().toISOString() : `${safeDateStr}T12:00:00.000Z`,
    is_offline: true
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY_WATER);
    const all = raw ? JSON.parse(raw) : [];
    all.unshift(newEntry);
    localStorage.setItem(STORAGE_KEY_WATER, JSON.stringify(all));

    const rawQueue = localStorage.getItem(STORAGE_KEY_QUEUE);
    const queue = rawQueue ? JSON.parse(rawQueue) : [];
    queue.push({ type: 'water', data: newEntry });
    localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(queue));
    notifyDataUpdated();
  } catch (err) {
    console.warn('[OfflineStore] Water storage error:', err);
  }

  // Write-back to HealthKit
  try {
    Promise.resolve(saveWaterToHealthKit(volumeMl)).catch((hkErr) => console.warn('[OfflineStore] HealthKit water write-back error:', hkErr));
  } catch (hkErr) {
    console.warn('[OfflineStore] HealthKit water write error:', hkErr);
  }

  // Cloud sync to Supabase
  syncWaterToSupabase(newEntry).catch(() => {});

  flushSyncQueue();
  return newEntry;
}

/**
 * Delete a meal locally
 */
// The dev backend keeps its own copy of a meal under its own id. Deleting only the on-device copy let that copy come
// back on the next refresh, so remove the matching one there too (best effort: the backend is usually not running).
async function deleteMatchingBackendMeal(meal) {
  try {
    const res = await localFetch(`/api/dashboard/1?date=${meal.date}`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) return;
    const data = await res.json();
    const hit = (data.recent_meals || []).find((r) => String(r.id) !== String(meal.id) && !isDeleted(r.id)
      && String(r.meal_name || r.description || '').trim().toLowerCase() === String(meal.meal_name || '').trim().toLowerCase()
      && Math.round(r.calories || 0) === Math.round(meal.calories || 0));
    if (hit) {
      markDeleted(String(hit.id));
      await localFetch(`/api/dashboard/meal/${hit.id}`, { method: 'DELETE', signal: AbortSignal.timeout(3000) });
    }
  } catch { /* backend offline: nothing to remove */ }
}

// Returns a promise that settles once the matching backend copy is gone too, so callers can wait before refreshing.
// `backendCopy: false` when the caller deletes that copy itself: looking for it by name could pick another equal meal.
export function deleteOfflineMeal(mealId, { backendCopy = true } = {}) {
  markDeleted(mealId);
  let backendCleanup = Promise.resolve();
  try {
    const gone = (JSON.parse(localStorage.getItem(STORAGE_KEY_MEALS) || '[]')).find((m) => String(m.id) === String(mealId));
    if (backendCopy && gone && String(mealId).startsWith('offline_')) backendCleanup = deleteMatchingBackendMeal(gone);
  } catch { /* ignore */ }
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MEALS);
    const all = (raw ? JSON.parse(raw) : []).filter(m => String(m.id) !== String(mealId));
    localStorage.setItem(STORAGE_KEY_MEALS, JSON.stringify(all));

    const rawQueue = localStorage.getItem(STORAGE_KEY_QUEUE);
    if (rawQueue) {
      const queue = JSON.parse(rawQueue).filter(item => !(item.type === 'meal' && item.data.id === mealId));
      localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(queue));
    }
    notifyDataUpdated();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('wellora:mealDeleted', { detail: { mealId } }));
    }
  } catch (err) {
    console.warn('[OfflineStore] Delete error:', err);
  }

  deleteMealFromSupabase(mealId).catch(() => {});
  return backendCleanup;
}

/**
 * Delete a water entry locally
 */
export function deleteOfflineWater(waterId) {
  markDeleted(waterId);
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WATER);
    const all = (raw ? JSON.parse(raw) : []).filter(w => String(w.id) !== String(waterId));
    localStorage.setItem(STORAGE_KEY_WATER, JSON.stringify(all));

    const rawQueue = localStorage.getItem(STORAGE_KEY_QUEUE);
    if (rawQueue) {
      const queue = JSON.parse(rawQueue).filter(item => !(item.type === 'water' && item.data.id === waterId));
      localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(queue));
    }
    notifyDataUpdated();
  } catch (err) {
    console.warn('[OfflineStore] Delete water error:', err);
  }

  deleteWaterFromSupabase(waterId).catch(() => {});
}

/**
 * Update meal servings / calories locally
 */
export function updateOfflineMeal(mealId, deltaFactor) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MEALS);
    if (!raw) return null;
    const all = JSON.parse(raw);
    const target = all.find(m => String(m.id) === String(mealId));
    if (!target) return null;

    target.calories = Math.max(10, Math.round(target.calories * deltaFactor));
    target.protein = Math.max(0, Math.round(target.protein * deltaFactor * 10) / 10);
    target.carbs = Math.max(0, Math.round(target.carbs * deltaFactor * 10) / 10);
    target.fats = Math.max(0, Math.round(target.fats * deltaFactor * 10) / 10);

    localStorage.setItem(STORAGE_KEY_MEALS, JSON.stringify(all));
    syncMealToSupabase(target).catch(() => {}); // the cloud copy must carry the new amount too, or a reinstall brings back the old one
    notifyDataUpdated();
    return target;
  } catch {
    return null;
  }
}

/** Change how much of a logged meal was eaten (quantity), scaling its name, calories and macros. */
export function setOfflineMealQuantity(mealId, newQty) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MEALS);
    if (!raw) return null;
    const all = JSON.parse(raw);
    const i = all.findIndex((m) => String(m.id) === String(mealId));
    if (i < 0) return null;
    all[i] = scaleMealQuantity(all[i], newQty);
    localStorage.setItem(STORAGE_KEY_MEALS, JSON.stringify(all));
    syncMealToSupabase(all[i]).catch(() => {});
    notifyDataUpdated();
    return all[i];
  } catch {
    return null;
  }
}

/** Meals and drinks on this device that have not reached the cloud yet. */
export function waitingToSync() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY_QUEUE) || '[]')
      .filter((i) => ['meal', 'water'].includes(i.type) && !i.cloudDone && !isDeleted(i.data?.id)).length;
  } catch { return 0; }
}

/**
 * Flush sync queue to Supabase Cloud and local backend when network is available
 */
export async function flushSyncQueue() {
  try {
    const rawQueue = localStorage.getItem(STORAGE_KEY_QUEUE);
    if (!rawQueue) return;
    let queue = JSON.parse(rawQueue).filter((item) => !isDeleted(item?.data?.id));
    if (queue.length === 0) {
      localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify([]));
      return;
    }

    // 1. Cloud Sync: Push queued entries to Supabase. An entry that synced, or that the server
    // permanently refuses (row-level security), is marked done so it is never retried again.
    for (const item of queue) {
      if (item.cloudDone) continue;
      try {
        let result = null;
        if (item.type === 'meal') result = await syncMealToSupabase(item.data);
        else if (item.type === 'water') result = await syncWaterToSupabase(item.data);
        if (result) item.cloudDone = true; // array = synced, 'rejected' = permanently refused
      } catch {
        // Continue if single entry fails
      }
    }
    localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(queue));

    // 2. Local Backend Sync: If local FastAPI server is reachable
    try {
      const ping = await localFetch(`/api/dashboard/1`, {
        signal: AbortSignal.timeout(2000)
      });
      if (ping.ok) {
        const remaining = [];
        for (const item of queue) {
          try {
            if (item.type === 'meal') {
              const res = await localFetch(`/api/meals/manual`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  user_id: 1,
                  meal_name: item.data.meal_name,
                  calories: item.data.calories,
                  protein: item.data.protein,
                  carbs: item.data.carbs,
                  fats: item.data.fats,
                  fibre: item.data.fibre || 0,
                  meal_type: item.data.meal_type,
                  date_str: item.data.date
                })
              });
              if (!res.ok) throw new Error(`meal sync ${res.status}`);
            } else if (item.type === 'water') {
              const res = await localFetch(`/api/water/log`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  user_id: 1,
                  volume_ml: item.data.volume_ml,
                  beverage_type: item.data.beverage_type,
                  date_str: item.data.date
                })
              });
              if (!res.ok) throw new Error(`water sync ${res.status}`);
            }
          } catch {
            remaining.push(item);
          }
        }
        localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(remaining));
      } else {
        localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(queue.filter((i) => !i.cloudDone)));
      }
    } catch {
      // Local backend offline (the normal case): drop what the cloud already has
      localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(queue.filter((i) => !i.cloudDone)));
    }
  } catch {
    // Queued items remain safe in storage
  }
}

