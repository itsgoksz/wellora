// The daily loop: what to remind about, when, and what the user usually eats. Pure functions, no storage or native calls.
import { slotOf } from './mealSlots';

export const MAIN_SLOTS = ['breakfast', 'lunch', 'dinner'];
export const LOG_LINK = 'app.wellora.ios://log';

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
export const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

const slim = (m) => ({
  meal_name: m.meal_name, calories: m.calories || 0, protein: m.protein || 0, carbs: m.carbs || 0,
  fats: m.fats || 0, fibre: m.fibre || 0, items: m.items || [],
});

/**
 * The meal this person keeps having in a slot: the same foods in the same amounts on at least 3 of the last 30 days.
 * Anything less regular returns null, because a wrong guess that is one tap from being logged costs accuracy.
 */
export function usualMeal(meals = [], slot, now = new Date()) {
  const today = dateKey(now);
  const from = dateKey(addDays(now, -30));
  const byDay = new Map();
  for (const m of meals) {
    if (!m?.date || m.date >= today || m.date < from || slotOf(m) !== slot || !norm(m.meal_name)) continue;
    if (!byDay.has(m.date)) byDay.set(m.date, []);
    byDay.get(m.date).push(m);
  }
  const groups = new Map();
  for (const [date, list] of byDay) {
    const sig = list.map((m) => norm(m.meal_name)).sort().join('|');
    const g = groups.get(sig) || { days: 0, last: '', entries: [] };
    g.days += 1;
    if (date > g.last) { g.last = date; g.entries = list; } // the latest day carries any correction the user made
    groups.set(sig, g);
  }
  const best = [...groups.values()].filter((g) => g.days >= 3).sort((a, b) => b.days - a.days || b.last.localeCompare(a.last))[0];
  if (!best) return null;
  const entries = best.entries.map(slim).reverse(); // stored newest first
  return {
    slot, days: best.days, entries,
    name: entries.map((e) => e.meal_name).join(', '),
    calories: Math.round(entries.reduce((a, e) => a + e.calories, 0)),
  };
}

const WINDOWS = { breakfast: [6.5, 11], lunch: [12, 16], dinner: [18.5, 22.5] };

/** Half an hour after each meal is normally logged, so the reminder only speaks up when a meal was missed. */
export function suggestTimes(meals = [], defaults) {
  const out = { ...defaults };
  for (const slot of MAIN_SLOTS) {
    const first = new Map();
    for (const m of meals) {
      const at = new Date(m?.created_at);
      if (slotOf(m) !== slot || Number.isNaN(at.getTime()) || dateKey(at) !== m.date) continue; // logged on a later day
      const h = at.getHours() + at.getMinutes() / 60;
      if (!first.has(m.date) || h < first.get(m.date)) first.set(m.date, h);
    }
    const hours = [...first.values()].sort((a, b) => a - b);
    if (hours.length < 3) continue;
    const [lo, hi] = WINDOWS[slot];
    const mins = Math.round((Math.min(hi, Math.max(lo, hours[Math.floor(hours.length / 2)] + 0.5)) * 60) / 5) * 5;
    out[slot] = `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
  }
  return out;
}

// Reminders are one-off and planned ahead, because a repeating one cannot know that the meal is already logged.
// Every open or log plans them again; someone who stays away gets three full days, then dinner only, then silence.
const FULL_DAYS = 3;
export const PLAN_DAYS = 14;
const ID_BASE = 9200;
export const REMINDER_IDS = [9101, 9102, 9103, ...Array.from({ length: PLAN_DAYS * 3 }, (_, i) => ID_BASE + i)]; // 910x: the old repeating ones

const clip = (s, n = 90) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function planReminders({ settings, meals = [], now = new Date() }) {
  if (!settings?.enabled) return [];
  const usual = Object.fromEntries(MAIN_SLOTS.map((s) => [s, usualMeal(meals, s, now)]));
  const today = dateKey(now);
  const logged = new Set(meals.filter((m) => m.date === today).map(slotOf));
  const out = [];
  for (let d = 0; d < PLAN_DAYS; d++) {
    const day = addDays(now, d);
    MAIN_SLOTS.forEach((slot, i) => {
      if (d >= FULL_DAYS && slot !== 'dinner') return;
      if (d === 0 && logged.has(slot)) return;
      const [h, m] = String(settings[slot] || '').split(':').map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(m)) return;
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
      if (at <= now) return;
      const u = usual[slot];
      let title = `What did you have for ${slot}?`;
      let body = 'Tap to say it, search it or scan it.';
      if (u) {
        title = `Your usual ${slot}?`;
        body = `${clip(u.name)} · ${u.calories} kcal`;
      } else if (d >= FULL_DAYS) {
        title = 'Pick it back up with dinner';
        body = 'Your past logs are all here. One meal is enough for today.';
      } else if (d === 0 && slot === 'dinner' && logged.has('breakfast') && logged.has('lunch')) {
        body = "It's the last meal of today's thali.";
      }
      out.push({ id: ID_BASE + d * 3 + i, title, body, at, slot, date: dateKey(day), usual: u ? u.entries : null });
    });
  }
  return out;
}

/** What the home-screen widget shows. It carries its date so that a new day starts empty even if the app stays closed. */
export function widgetState(meals = [], goal = 2000, now = new Date()) {
  const date = dateKey(now);
  const state = { date, goal: Math.round(goal) || 2000, total: 0, slots: {} };
  for (const m of meals) {
    if (m.date !== date) continue;
    const cal = Math.round(Number(m.calories) || 0);
    const slot = slotOf(m);
    state.total += cal;
    if (MAIN_SLOTS.includes(slot)) state.slots[slot] = (state.slots[slot] || 0) + cal;
  }
  return state;
}

/** Slot of a widget link such as app.wellora.ios://log?slot=lunch, '' for a plain log link, null for any other link. */
export function slotFromLink(url) {
  const m = /^app\.wellora\.ios:\/\/log\/?(?:\?(.*))?$/.exec(String(url || ''));
  if (!m) return null;
  const slot = new URLSearchParams(m[1] || '').get('slot');
  return MAIN_SLOTS.includes(slot) ? slot : '';
}

/** Is now a sensible time to offer reminders? Only once logging has become real: 2 different days with a main meal. */
export function readyForReminders(meals = [], now = new Date()) {
  const from = dateKey(new Date(now.getTime() - 14 * DAY));
  return new Set(meals.filter((m) => m.date >= from && MAIN_SLOTS.includes(slotOf(m))).map((m) => m.date)).size >= 2;
}
