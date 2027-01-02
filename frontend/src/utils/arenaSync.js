import { Capacitor } from '@capacitor/core';
import { nativeWellora } from './api';
import { mergeArena, sameArena } from './arenaState';
import { defaultMovementState, loadMovementState, replaceMovementState } from './movementEngine';
import { addDays } from './levelEngine';
import { getLocalTodayDate } from './offlineStore';
import { estimateFromSteps } from './phonePedometer';
import { fetchArenaState, fetchWearableDaysSince, saveArenaState, supabase, syncWearableDayToSupabase } from './supabase';

const OWNER = 'wellora_arena_owner';
const LAST_READ = 'wellora_health_read_at';
const DEEP_READ = 'wellora_health_history_read';
const DEEP_VERSION = '2'; // raise it to send the last two months once more. 2: whole heart rate curves
const dayKey = (d) => `wellora_wearable_metrics_${d}`;
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch { return false; } };
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

const isPhone = () => Capacitor.isNativePlatform() && Boolean(nativeWellora?.getTodayWatchMetrics);

/** What the phone's Health store returned for a day, in the shape every screen reads. */
export function healthDay(hk, date) {
  const m = {
    user_id: 1, date_str: date,
    device_name: hk.device_name || 'Apple Health', device_model: hk.device_model || 'Apple Health',
    is_apple_watch: Boolean(hk.is_apple_watch), is_watch: Boolean(hk.is_watch), source: hk.source || 'apple_health',
    origin_packages: Array.isArray(hk.origin_packages) ? hk.origin_packages : [],
    steps: hk.steps || 0, active_calories: hk.active_calories || 0,
    resting_heart_rate: hk.resting_heart_rate || null, current_heart_rate: hk.current_heart_rate || null, peak_heart_rate: hk.peak_heart_rate || null,
    sleep_hours: hk.sleep_hours || null, hrv_ms: hk.hrv_ms || null, distance_km: hk.distance_km || 0,
    workouts: Array.isArray(hk.workouts) ? hk.workouts : [], gym_detected: Boolean(hk.gym_detected),
    weight_kg: hk.weight_kg || null, body_fat_pct: hk.body_fat_pct || null, lean_mass_kg: hk.lean_mass_kg || null, weight_source: hk.weight_source || null,
  };
  // the phone's own counter reports steps only: work out distance and burn the same way the on-screen counter does
  if (hk.source === 'phone_pedometer') {
    const est = estimateFromSteps(hk.steps || 0);
    m.distance_km = hk.distance_km || est.distanceKm;
    m.active_calories = hk.active_calories || est.activeKcal;
  }
  return m;
}

export const wrapHealthDay = (m, syncedAt) => ({
  is_connected: true, device_name: m.device_name, device_model: m.device_model, is_apple_watch: m.is_apple_watch, is_watch: m.is_watch,
  source: m.source, last_synced: syncedAt, metrics: m,
});

const withoutCurves = (day) => ({ ...day, metrics: { ...day.metrics, workouts: (day.metrics?.workouts || []).map((w) => ({ ...w, hr_series: [] })) } });

/**
 * Phone only. Health is read a day at a time, and a day opened at noon knows nothing of the workout that evening.
 * So the last week is read again regularly, and the last two months once.
 */
async function readHealthHistory(today, force) {
  if (!isPhone()) return 0;
  // before the user has allowed Health there is nothing to read, and this must never be what asks
  if (!read(dayKey(today)) && !get(DEEP_READ)) return 0;
  const age = Date.now() - Number(get(LAST_READ) || 0);
  if (!force && age < 30 * 60 * 1000) return 0;
  const deep = get(DEEP_READ) !== DEEP_VERSION;
  let changed = 0;
  let failed = false;
  for (let i = 1; i <= (deep ? 60 : 7); i += 1) {
    const date = addDays(today, -i);
    try {
      const m = healthDay(await nativeWellora.getTodayWatchMetrics({ date }), date);
      const before = read(dayKey(date))?.metrics;
      const facts = (x) => JSON.stringify([Math.round(x?.steps || 0), Math.round(x?.active_calories || 0), (x?.workouts || []).map((w) => [w.start_time, w.duration_sec, Math.round(w.active_kcal || 0), w.effort_score, w.effort_source])]);
      if ((m.steps || m.active_calories || m.workouts.length) && (deep || facts(before) !== facts(m))) {
        const day = wrapHealthDay(m, new Date().toISOString());
        write(dayKey(date), i > 14 ? withoutCurves(day) : day);
        changed += 1;
        const up = await syncWearableDayToSupabase(date, day);
        if (!up.ok && up.error !== 'not_signed_in') failed = true;
      }
    } catch { failed = true; break; }
  }
  if (!failed) { write(LAST_READ, String(Date.now())); if (deep) write(DEEP_READ, DEEP_VERSION); }
  return changed;
}

/** Days another device uploaded. The first time brings the whole history, later only what is new. */
async function pullDays(userId, today) {
  const key = `wellora_days_pulled_${userId}`;
  const since = get(key);
  // a few minutes are asked for again, in case two uploads crossed; days already here are skipped below
  const res = await fetchWearableDaysSince(since && new Date(Date.parse(since) - 5 * 60 * 1000).toISOString(), userId);
  if (!res.ok) return 0;
  const phone = isPhone();
  let changed = 0;
  let latest = since;
  let stored = true;
  for (const { date, payload, updated_at: at } of res.rows) {
    latest = at;
    // the phone's own Health reading is the original; the cloud only fills its gaps
    if (!payload?.metrics || (phone && read(dayKey(date)))) continue;
    const day = JSON.stringify(date < addDays(today, -14) ? withoutCurves(payload) : payload);
    if (get(dayKey(date)) === day) continue;
    if (write(dayKey(date), day)) changed += 1; else stored = false;
  }
  if (latest && stored) write(key, latest);
  return changed;
}

async function mergeState(user) {
  const remote = await fetchArenaState(user.id);
  if (!remote.ok) return { ok: false, error: remote.error };
  // another account used this device before: its workouts must not flow into this one
  const owner = get(OWNER);
  const own = !owner || owner === user.id;
  const defaults = defaultMovementState();
  const legacy = user.user_metadata?.wellora_movement; // where older versions kept it
  // read at the last moment, so nothing logged while the request was running is lost
  const local = own ? loadMovementState() : defaults;
  let merged = mergeArena(local, remote.state || {}, defaults);
  if (legacy && typeof legacy === 'object') merged = mergeArena(merged, legacy, defaults);
  if (!own || !sameArena(merged, local)) replaceMovementState(merged);
  if (!own && !isPhone()) {
    // these days came from the other account's phone
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) if (localStorage.key(i)?.startsWith(dayKey(''))) keys.push(localStorage.key(i));
    keys.forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem(`wellora_days_pulled_${user.id}`);
  }
  write(OWNER, user.id);
  if (!remote.state || !sameArena(merged, remote.state)) {
    const saved = await saveArenaState(merged, user.id);
    if (!saved.ok) return saved;
  }
  if (legacy) await supabase.auth.updateUser({ data: { wellora_movement: null } }).catch(() => {});
  return { ok: true };
}

let running = null;
let again = false;

/** Brings workouts, plan, treats and watch history level on this device and the cloud. Safe to call at any time. */
export function syncArena({ force = false } = {}) {
  if (running) { again = true; return running; }
  running = (async () => {
    let result;
    do {
      again = false;
      result = await run(force);
    } while (again && result.ok);
    return result;
  })().catch((e) => ({ ok: false, error: e?.message || 'Sync failed' })).finally(() => { running = null; });
  return running;
}

async function run(force) {
  const today = getLocalTodayDate();
  let user = null;
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    user = data?.session?.user || null;
  }
  const signedIn = user && !user.is_anonymous;
  const state = signedIn ? await mergeState(user) : { ok: false, error: 'not_signed_in' };
  let days = signedIn ? await pullDays(user.id, today) : 0;
  days += await readHealthHistory(today, force);
  if (days) window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
  return { ...state, days };
}

/** Keeps syncing while the app is open: at start, on return to the app, shortly after each change, and each minute on the web. */
export function startArenaSync() {
  let timer = null;
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => syncArena(), 800); };
  const onShow = () => { if (document.visibilityState === 'visible') syncArena(); };
  const EVENTS = ['wellora:syncMovementCloud', 'wellora:healthRead'];
  EVENTS.forEach((e) => window.addEventListener(e, soon));
  document.addEventListener('visibilitychange', onShow);
  const poll = isPhone() ? null : setInterval(onShow, 60000);
  return () => { clearTimeout(timer); clearInterval(poll); EVENTS.forEach((e) => window.removeEventListener(e, soon)); document.removeEventListener('visibilitychange', onShow); };
}
