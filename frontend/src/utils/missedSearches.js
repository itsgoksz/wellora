// Dishes people look for and do not find. Counted on the phone, and only the dish name is sent (no account details, no history),
// so the most wanted ones can be added first. See supabase/missed_foods.sql for the ranked list.
import { supabase } from './supabase';
import { knowsFood } from './offlineNlu';

const KEY = 'wellora_missed_foods_v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
const write = (v) => {
  try {
    const top = Object.entries(v).sort((a, b) => (b[1].last > a[1].last ? 1 : -1)).slice(0, 150);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(top)));
  } catch { /* storage full */ }
};
const SKIP = new Set(['with', 'and', 'the', 'for', 'some', 'plate', 'bowl', 'cup', 'piece', 'pieces', 'katori', 'glass', 'homemade', 'home', 'made', 'style']);
const words = (t) => String(t || '').toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !SKIP.has(w));
const stem = (w) => w.replace(/(?:es|s)$/, '');

/** A dish name worth recording, or '' for half-typed words, sentences and anything that could be personal. */
export function missedKey(query) {
  const q = String(query || '').toLowerCase().replace(/['’]/g, '').replace(/\s+/g, ' ').trim();
  if (q.length < 4 || q.length > 48 || !/^[a-z][a-z0-9 ,&()/.-]*$/.test(q)) return '';
  if (/\d{4,}|www|\.com/.test(q)) return '';
  const w = words(q);
  if (!w.length || w.length > 6 || /\b(?:i|im|my|me|how|what|why|when|log|add|ate|had|is|are|was)\b/.test(q)) return '';
  return q;
}

/** True when the list has nothing that is really this dish ("white sauce pasta" finding only white sauce and plain pasta). */
export function isWeakMatch(query, results = []) {
  const want = words(query).map(stem);
  if (!want.length || knowsFood(query)) return false;
  return !results.some((r) => {
    const have = words(`${r.food_name || r.name || ''} ${r.brand || ''}`).map(stem);
    return want.every((w) => have.some((h) => h === w || h.startsWith(w)));
  });
}

async function send(name) {
  if (!supabase) return false;
  try {
    const { error } = await supabase.rpc('report_missed_food', { p_name: name });
    return !error;
  } catch {
    return false;
  }
}

/** Call once the person has stopped typing or left the search. Counts a dish at most once a day per phone. */
export async function recordMissedSearch(query, results, today = new Date().toISOString().slice(0, 10)) {
  const key = missedKey(query);
  if (!key || !isWeakMatch(key, results)) return false;
  const all = read();
  const row = all[key] || { count: 0, waiting: 0, last: '' };
  if (row.last === today) return false;
  // "white sauce pas", then "white sauce pasta" a moment later is one search
  for (const k of Object.keys(all)) if (k !== key && all[k].last === today && key.startsWith(k) && all[k].waiting) delete all[k];
  all[key] = { count: row.count + 1, waiting: Math.min(row.waiting + 1, 5), last: today };
  write(all);
  return true;
}

/** Sends what is waiting. Runs when the app opens, so half-typed searches of the same day have already been merged. */
export async function flushMissedSearches() {
  for (const [name, row] of Object.entries(read())) {
    if (!row.waiting) continue;
    if (!(await send(name))) return;
    const now = read();
    if (now[name]) { now[name].waiting = 0; write(now); }
  }
}
