// User corrections for wrong food data.
//  - A correction takes effect immediately on this device, so the user is never shown the wrong value again.
//  - It is also queued as a report for review. Nothing here changes data for anyone else.
import { supabase } from './supabase';

const KEY = 'wellora_food_corrections_v1';
const norm = (n) => String(n || '').trim().toLowerCase();

function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage full or unavailable */ }
}

export function getCorrection(name) {
  return read()[norm(name)] || null;
}

/** Applies a saved correction to an NLU/offline item ({n,cal,p,c,f,fb,u}). Returns the item unchanged when none exists. */
export function correctOfflineItem(item) {
  const c = item && getCorrection(item.n || item.name);
  if (!c) return item;
  return { ...item, cal: c.calories, p: c.protein, c: c.carbs, f: c.fats, fb: c.fibre ?? item.fb, ...(c.unit && c.unit !== item.u ? { u: c.unit, unit: c.unit, g: undefined } : {}), per100: undefined, portions: undefined, corrected: true };
}

/** Applies a saved correction to a search result ({food_name,calories,protein,carbs,fats,...}). */
export function correctSearchItem(item) {
  const c = item && getCorrection(item.food_name);
  if (!c) return item;
  return { ...item, calories: c.calories, protein: c.protein, carbs: c.carbs, fats: c.fats, fibre: c.fibre ?? item.fibre, ...(c.unit && c.unit !== item.serving_unit ? { serving_unit: c.unit, servingG: undefined } : {}), per100: undefined, portions: undefined, est: false, corrected: true };
}

/**
 * Saves a correction locally and queues it for review.
 * original/corrected: { calories, protein, carbs, fats, fibre?, unit? }
 */
export async function submitCorrection({ foodName, barcode = null, original, corrected, note = '' }) {
  const all = read();
  all[norm(foodName)] = { ...corrected, savedAt: Date.now() };
  write(all);
  const report = { food_name: foodName, barcode, original, corrected, note, reported_at: new Date().toISOString() };
  try {
    if (supabase) await supabase.from('food_reports').insert(report);
  } catch { /* offline or table not created yet: the local correction still applies */ }
  return report;
}

export function clearCorrection(name) {
  const all = read();
  delete all[norm(name)];
  write(all);
}
