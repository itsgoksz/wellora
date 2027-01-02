import { drinkOfPowder } from './drinks';
import { searchOfflineFoods, isReplacedFoodName, currentOfflineFood, withoutWeight } from './offlineNlu';
import { correctSearchItem } from './foodCorrections';
import { searchFoodItemsInSupabase } from './supabase';
import { localFetch } from './api';

/**
 * Food search = small offline core (instant) + user's recent-foods cache (instant)
 * + server catalog (Supabase food_items, tens of thousands of packaged/restaurant items).
 * Foods the user picks are cached locally, so repeat logging works offline.
 */

const CACHE_KEY = 'wellora_food_cache_v2';
const CACHE_MAX = 400;

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Remember a food the user selected (most recent first, capped). Call from the "select food" handlers. */
export function rememberFood(item) {
  if (!item?.food_name) return;
  try {
    const key = item.food_name.trim().toLowerCase();
    const slim = {
      food_name: item.food_name,
      brand: item.brand,
      serving_unit: item.serving_unit,
      calories: item.calories,
      protein: item.protein,
      carbs: item.carbs,
      fats: item.fats,
      fibre: item.fibre,
      is_verified: item.is_verified,
      official: item.official ? true : undefined,
      est: item.est ? true : undefined,
      source: item.source,
      barcode: item.barcode,
      per100: item.per100,
      portions: item.portions,
      baseKey: item.baseKey,
      bareKey: item.bareKey,
      baseGrams: item.baseGrams,
      servingG: item.servingG,
    };
    const next = [slim, ...readCache().filter((f) => (f.food_name || '').trim().toLowerCase() !== key)].slice(0, CACHE_MAX);
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    // storage unavailable/full: caching is only an optimisation
  }
}

function searchCache(query, limit) {
  const q = query.toLowerCase().replace(/['’]/g, '').trim();
  // empty query shows recents: they must be refreshed below like typed matches
  const tokens = q.split(/\s+/).filter(Boolean);
  return readCache()
    .filter((f) => {
      const name = (f.food_name || '').toLowerCase().replace(/['’]/g, '');
      return !q || tokens.every((t) => name.includes(t));
    })
    .map((f) => {
      // a recent saved before the data was corrected must not keep showing the old numbers
      const cur = currentOfflineFood(f.food_name);
      if (!cur) return f;
      return { ...f, serving_unit: cur.unit, calories: cur.cal, protein: cur.p, carbs: cur.c, fats: cur.f, fibre: cur.fb, est: Boolean(cur.est), is_verified: !cur.est, official: Boolean(cur.official), per100: cur.per100, portions: cur.portions, baseKey: cur.baseKey, bareKey: cur.bareKey, baseGrams: cur.baseGrams, servingG: cur.servingG };
    })
    .filter((f) => f.per100 || !isReplacedFoodName(f.food_name) || currentOfflineFood(f.food_name))
    .slice(0, limit)
    .map((f) => ({ ...f, source: f.source || 'recent' }));
}

// Server catalog, backend CSV and recents can still carry bad rows: filter them wherever they come from
const JUNK_NAMES = new Set(['green chutney']);
const ALCOHOL = /\b(?:wine|beer|sake|whisk(?:e)?y|vodka|rum|gin|brandy|liqueur|cocktail|martini|champagne|margarita|sour)\b/i;
function isJunkFood(it) {
  const name = (it?.food_name || '').trim().toLowerCase();
  if (JUNK_NAMES.has(name)) return true;
  const cal = Number(it.calories) || 0;
  if (cal > 1500) return true;
  // nearly all fat and not a fat, nut or seed: a broken catalogue row ("Chicken kebab", 904 kcal, 98 g fat)
  if (cal > 250 && 9 * (Number(it.fats) || 0) > cal * 0.85 && !/oil|ghee|butter|margarine|lard|fat|mayo|dressing|cream|nut|almond|cashew|pecan|macadamia|seed|coconut|tahini|avocado|bacon/.test(name)) return true;
  const exp = 4 * (Number(it.protein) || 0) + 4 * (Number(it.carbs) || 0) + 9 * (Number(it.fats) || 0);
  return cal > 60 && Math.abs(cal - exp) / Math.max(cal, exp) > 0.4 && Math.abs(cal - exp) > 60 && !ALCOHOL.test(name);
}

function mergeFoodLists(primary = [], secondary = [], limit = 24) {
  const seen = new Set();
  const merged = [];

  for (const item of [...primary, ...secondary]) {
    const key = (item?.food_name || '').trim().toLowerCase();
    if (!key || seen.has(key) || isJunkFood(item)) continue;
    // an old row that a curated entry replaced (server catalog or backend still carry it)
    if (!item.per100 && isReplacedFoodName(item.food_name) && !currentOfflineFood(item.food_name)) continue;
    seen.add(key);
    merged.push(correctSearchItem(item));
    if (merged.length >= limit) break;
  }

  return merged;
}

/** "hot chocolate" is a mug of it: the drink comes before its powder unless the search says powder. */
export function drinksFirst(list, query = '') {
  if (/powder|spoon/i.test(query)) return list;
  const out = [...list];
  for (const f of list) {
    const mug = drinkOfPowder(f.name);
    const at = out.indexOf(f);
    const to = mug ? out.findIndex((x) => x.name.toLowerCase() === mug) : -1;
    if (to > at) out.splice(at, 0, out.splice(to, 1)[0]);
  }
  return out;
}

let latestSearchId = 0;

/**
 * Runs instant offline + recent lookup first, then enriches with the server catalog and
 * local FastAPI results if online. Results from superseded (older) searches are discarded
 * so a slow earlier query can never overwrite a newer one.
 */
export async function searchFoodsUnified(query = '', limit = 24, onResults, { isolated = false } = {}) {
  // isolated: for batch lookups (e.g. order matching) that must neither cancel nor be cancelled by the search box
  const searchId = isolated ? latestSearchId : ++latestSearchId;
  const live = () => isolated || searchId === latestSearchId;
  const emit = (results) => {
    if (onResults && live()) onResults(results);
  };

  const typed = query;
  query = withoutWeight(query).food || query; // the other lists match every word, so "100 g" would hide the dish
  const offlineResults = drinksFirst(searchOfflineFoods(typed, limit), query).map((f) => ({
    food_name: f.name,
    serving_unit: f.unit || 'serving',
    calories: f.cal,
    protein: f.p,
    carbs: f.c,
    fats: f.f,
    fibre: f.fb,
    is_verified: !f.est,
    official: Boolean(f.official),
    brand: f.brand,
    cat: f.cat,
    est: Boolean(f.est),
    per100: f.per100,
    portions: f.portions,
    baseKey: f.baseKey,
    bareKey: f.bareKey,
    baseGrams: f.baseGrams,
    servingG: f.servingG,
    source: 'offline'
  }));

  // Recent foods first (what the user actually eats), then the curated core
  let combined = mergeFoodLists(searchCache(query, limit), offlineResults, limit);
  emit(combined);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return combined;
  }

  // 1. Server catalog (Supabase food_items) — ranked server-side, only for real queries
  if (query.trim().length >= 2) {
    try {
      const sbResults = await searchFoodItemsInSupabase(query, limit);
      if (sbResults.length > 0 && live()) {
        combined = mergeFoodLists(combined, sbResults, limit);
        emit(combined);
      }
    } catch {}
  }

  // 2. Local FastAPI backend if reachable (dev / LAN)
  if (live() && !isolated) {
    try {
      const q = encodeURIComponent(query.trim());
      const res = await localFetch(`/api/meals/search?q=${q}&limit=${limit}`, {
        signal: AbortSignal.timeout(1500)
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.results) && data.results.length > 0) {
          combined = mergeFoodLists(combined, data.results, limit);
          emit(combined);
        }
      }
    } catch {}
  }

  return combined;
}
