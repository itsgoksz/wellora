import { Capacitor } from '@capacitor/core';
import { getOfflineMeals, logMealOffline } from './offlineStore';
import { getSavedWeightProfile } from './weightLossEngine';
import { nativeWellora } from './api';
import { slotOf } from './mealSlots';
import { planReminders, widgetState, REMINDER_IDS } from './dailyLoop';
import { track } from './telemetry';

const KEY = 'wellora_reminders_v1';
const DEFAULTS = { enabled: false, breakfast: '08:30', lunch: '13:00', dinner: '20:00' };
const ACTIONS = 'wellora_usual_meal';
export const allMeals = () => { try { return JSON.parse(localStorage.getItem('wellora_offline_meals') || '[]') || []; } catch { return []; } };

export function getReminderSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}

let lastPlan = null;
let queue = Promise.resolve();

/** Plans the coming reminders again from what is logged right now. Never asks for permission by itself. */
export function refreshReminders() {
  if (!Capacitor.isNativePlatform()) return Promise.resolve({ ok: true, reason: 'web' });
  // one at a time: two overlapping cancel-then-schedule runs could leave a stale reminder behind
  queue = queue.catch(() => {}).then(async () => {
    const plan = planReminders({ settings: getReminderSettings(), meals: allMeals() });
    const day = dayKey(new Date());
    const done = new Set(getOfflineMeals(day).map(slotOf));
    const sig = JSON.stringify([day, plan, [...done]]);
    if (sig === lastPlan) return { ok: true };
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) }).catch(() => {});
    // reminders already on screen for a meal that has been logged since are just clutter
    const shown = await LocalNotifications.getDeliveredNotifications().catch(() => ({ notifications: [] }));
    const stale = (shown.notifications || []).filter((n) => REMINDER_IDS.includes(n.id) && done.has((n.extra || n.data)?.slot));
    if (stale.length) await LocalNotifications.removeDeliveredNotifications({ notifications: stale }).catch(() => {});
    if (plan.length) {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return { ok: false, reason: 'denied' };
      await LocalNotifications.registerActionTypes({
        types: [{ id: ACTIONS, actions: [{ id: 'log', title: 'Log it', foreground: true }, { id: 'other', title: 'Something else', foreground: true }] }],
      });
      await LocalNotifications.schedule({
        notifications: plan.map((r) => ({
          id: r.id, title: r.title, body: r.body, schedule: { at: r.at, allowWhileIdle: true },
          extra: { slot: r.slot, date: r.date, usual: r.usual },
          ...(r.usual ? { actionTypeId: ACTIONS } : {}),
        })),
      });
    }
    lastPlan = sig;
    return { ok: true };
  });
  return queue;
}

/** Saves settings and plans the reminders. Returns { ok, reason }. */
export async function saveReminderSettings(next) {
  const settings = { ...getReminderSettings(), ...next };
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  if (!Capacitor.isNativePlatform()) return { ok: true, reason: 'web' };
  if (settings.enabled) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return { ok: false, reason: 'denied' };
    track('reminders_enabled');
  }
  return refreshReminders();
}

/** Hands today's meals to the home-screen widget. Older app builds have no such method: nothing to do then. */
export async function refreshMealsWidget() {
  if (!Capacitor.isNativePlatform()) return;
  const goal = getSavedWeightProfile()?.plan?.dailyCalorieTarget;
  await nativeWellora?.setWidgetMeals?.({ state: JSON.stringify(widgetState(allMeals(), goal)) })?.catch?.(() => {});
}

/** Logs a whole usual meal in one tap: one confirmation, one undo. */
export async function logUsual(entries, mealType, dateStr) {
  const saved = [];
  for (const e of entries) {
    saved.push(await logMealOffline({
      mealName: e.meal_name, calories: e.calories, protein: e.protein, carbs: e.carbs, fats: e.fats, fibre: e.fibre,
      mealType, items: e.items || [], dateStr, batch: true,
    }));
  }
  if (!saved.length) return saved;
  const ids = saved.map((m) => m.id);
  window.dispatchEvent(new CustomEvent('wellora:mealLogged', {
    detail: { name: saved[0].meal_name, calories: saved.reduce((a, m) => a + m.calories, 0), mealType, meal: saved[0], undoIds: ids },
  }));
  return saved;
}

function dayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Consecutive days with at least one logged meal, ending today (today not yet logged doesn't break it). */
export function getLoggingStreak() {
  const d = new Date();
  let streak = 0;
  if (getOfflineMeals(dayKey(d)).length === 0) d.setDate(d.getDate() - 1);
  for (let i = 0; i < 400; i++) {
    if (getOfflineMeals(dayKey(d)).length === 0) break;
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

/** Most recently logged distinct meals (by name) from the last 30 days, newest first. */
export function getRecentDistinctMeals(limit = 6) {
  try {
    const all = JSON.parse(localStorage.getItem('wellora_offline_meals') || '[]');
    const cutoff = Date.now() - 30 * 86400000;
    const seen = new Set();
    const out = [];
    for (const m of all.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))) {
      const key = (m.meal_name || '').trim().toLowerCase();
      if (!key || seen.has(key) || new Date(m.created_at).getTime() < cutoff) continue;
      seen.add(key);
      out.push(m);
      if (out.length >= limit) break;
    }
    return out;
  } catch { return []; }
}

/** Last 7 days (oldest → today) summary, computed from on-device logs. */
export function getWeeklyRecap(calorieTarget = 2000, proteinTarget = 100) {
  let meals = [], water = [];
  try { meals = JSON.parse(localStorage.getItem('wellora_offline_meals') || '[]'); } catch { /* ignore */ }
  try { water = JSON.parse(localStorage.getItem('wellora_offline_water') || '[]'); } catch { /* ignore */ }
  const days = [];
  const d = new Date();
  d.setDate(d.getDate() - 6);
  for (let i = 0; i < 7; i++) {
    const key = dayKey(d);
    const dm = meals.filter((m) => m.date === key);
    days.push({
      key, label: d.toLocaleDateString([], { weekday: 'narrow' }), logged: dm.length > 0,
      cal: dm.reduce((a, m) => a + (m.calories || 0), 0),
      protein: dm.reduce((a, m) => a + (m.protein || 0), 0),
      waterMl: water.filter((w) => w.date === key).reduce((a, w) => a + (w.volume_ml || 0), 0),
    });
    d.setDate(d.getDate() + 1);
  }
  const logged = days.filter((x) => x.logged);
  const avg = (f) => (logged.length ? Math.round(logged.reduce((a, x) => a + f(x), 0) / logged.length) : 0);
  const onTarget = logged.filter((x) => x.cal >= calorieTarget * 0.9 && x.cal <= calorieTarget * 1.1).length;
  const proteinHit = logged.filter((x) => x.protein >= proteinTarget * 0.9).length;
  return {
    days, daysLogged: logged.length, avgCal: avg((x) => x.cal), avgProtein: avg((x) => x.protein),
    avgWaterMl: avg((x) => x.waterMl), onTarget, proteinHit, calorieTarget,
  };
}
