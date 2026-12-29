// Hevy Pro sync. The user's own API key stays on this device and is only ever sent to api.hevyapp.com.
const API = 'https://api.hevyapp.com';
const KEY = 'wellora_hevy_key';
const DATA = 'wellora_hevy_data';
const EVENT = 'wellora-hevy-updated';
const MAX_KEPT = 300;
const STALE_MS = 10 * 60 * 1000;

const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const announce = () => {
  if (typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new Event(EVENT));
};

export const HEVY_EVENT = EVENT;
export const isHevyConnected = () => Boolean(read(KEY, null));
export const getHevyData = () => read(DATA, { user: null, workouts: [], templates: {}, lastSync: null });

async function call(path, key) {
  let res;
  try {
    res = await fetch(`${API}${path}`, { headers: { 'api-key': key, accept: 'application/json' } });
  } catch {
    throw new Error('Could not reach Hevy. Check your internet connection.');
  }
  if (res.status === 401 || res.status === 403) throw new Error('Hevy rejected this API key. Copy it again from hevy.com → Settings → Developer.');
  if (res.status === 429) throw new Error('Hevy is busy. Try again in a few minutes.');
  if (!res.ok) throw new Error(`Hevy returned an error (${res.status}). Try again later.`);
  return res.json();
}

/** Keeps only what Wellora shows, so hundreds of workouts stay small in local storage. */
export function compactWorkout(w) {
  return {
    id: w.id,
    title: w.title || 'Workout',
    start: w.start_time,
    end: w.end_time,
    exercises: (w.exercises || []).map((e) => ({
      title: e.title,
      tid: e.exercise_template_id,
      sets: (e.sets || []).map((s) => ({
        type: s.type || 'normal',
        kg: s.weight_kg ?? null,
        reps: s.reps ?? null,
        sec: s.duration_seconds ?? null,
        m: s.distance_meters ?? null,
        rpe: s.rpe ?? null,
      })),
    })),
  };
}

/** Applies Hevy's change feed (newest first) to the stored workouts. */
export function applyEvents(workouts, events) {
  const byId = new Map(workouts.map((w) => [w.id, w]));
  [...events].reverse().forEach((ev) => {
    if (ev.type === 'deleted') byId.delete(ev.id);
    else if (ev.workout) byId.set(ev.workout.id, compactWorkout(ev.workout));
  });
  return sortNewest([...byId.values()]);
}

const sortNewest = (list) => list.sort((a, b) => new Date(b.start) - new Date(a.start)).slice(0, MAX_KEPT);

async function pages(path, key, field, pageSize, maxPages) {
  const out = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const sep = path.includes('?') ? '&' : '?';
    let data;
    try {
      data = await call(`${path}${sep}page=${page}&pageSize=${pageSize}`, key);
    } catch (e) {
      if (page > 1 && /\(404\)/.test(e.message)) break;
      throw e;
    }
    out.push(...(data[field] || []));
    if (page >= (data.page_count || 1)) break;
  }
  return out;
}

let inFlight = null;

export function syncHevy({ force = false } = {}) {
  if (inFlight) return inFlight;
  const key = read(KEY, null);
  if (!key) return Promise.resolve(getHevyData());
  const data = getHevyData();
  if (!force && data.lastSync && Date.now() - new Date(data.lastSync) < STALE_MS) return Promise.resolve(data);

  inFlight = (async () => {
    const startedAt = new Date(Date.now() - 60 * 1000).toISOString();
    let workouts;
    if (!data.lastSync) {
      workouts = sortNewest((await pages('/v1/workouts', key, 'workouts', 10, MAX_KEPT / 10)).map(compactWorkout));
    } else {
      const events = await pages(`/v1/workouts/events?since=${encodeURIComponent(data.lastSync)}`, key, 'events', 10, MAX_KEPT / 10);
      workouts = applyEvents(data.workouts, events);
    }

    // Muscle groups come from the exercise library; fetch it only when a new exercise shows up
    let templates = data.templates || {};
    if (workouts.some((w) => w.exercises.some((e) => e.tid && !templates[e.tid]))) {
      try {
        const list = await pages('/v1/exercise_templates', key, 'exercise_templates', 100, 20);
        templates = Object.fromEntries(list.map((t) => [t.id, t.primary_muscle_group]));
      } catch { /* muscle groups are a bonus; the workouts still sync */ }
    }

    // The user may have disconnected while this was running
    if (read(KEY, null) !== key) return getHevyData();
    const next = { user: data.user, workouts, templates, lastSync: startedAt };
    localStorage.setItem(DATA, JSON.stringify(next));
    announce();
    return next;
  })().finally(() => { inFlight = null; });
  return inFlight;
}

export async function connectHevy(rawKey) {
  const key = String(rawKey || '').trim();
  if (!key) throw new Error('Paste your Hevy API key first.');
  const info = await call('/v1/user/info', key);
  const user = info.data || info;
  if (user.is_pro === false) throw new Error('This Hevy account is not on Hevy Pro. Hevy only shares data with Pro accounts.');
  localStorage.setItem(KEY, JSON.stringify(key));
  localStorage.setItem(DATA, JSON.stringify({ user: { name: user.name || user.username || '' }, workouts: [], templates: {}, lastSync: null }));
  const data = await syncHevy({ force: true });
  announce();
  return data;
}

export function disconnectHevy() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(DATA);
  announce();
}

export function localDateKey(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const hevyWorkoutsOn = (dateKey, workouts = getHevyData().workouts) =>
  workouts.filter((w) => localDateKey(w.start) === dateKey);

const working = (sets) => sets.filter((s) => s.type !== 'warmup');

/** Sets, reps and lifted volume (weight × reps), warm-ups left out. */
export function workoutStats(w) {
  let sets = 0; let reps = 0; let volume = 0;
  w.exercises.forEach((e) => working(e.sets).forEach((s) => {
    sets += 1;
    reps += s.reps || 0;
    volume += (s.kg || 0) * (s.reps || 0);
  }));
  const minutes = w.end ? Math.max(0, Math.round((new Date(w.end) - new Date(w.start)) / 60000)) : 0;
  return { sets, reps, volume: Math.round(volume), minutes };
}

/** Working sets per muscle group over the last `days` days. */
export function muscleSets(workouts, templates, days = 7, now = Date.now()) {
  const totals = {};
  workouts.filter((w) => now - new Date(w.start) < days * 86400000).forEach((w) => w.exercises.forEach((e) => {
    const muscle = templates[e.tid] || 'other';
    const n = working(e.sets).length;
    if (n) totals[muscle] = (totals[muscle] || 0) + n;
  }));
  return Object.entries(totals).sort((a, b) => b[1] - a[1]);
}

// Epley estimate; only meaningful for sets of about 12 reps or fewer
const oneRm = (s) => (s.kg > 0 && s.reps > 0 && s.reps <= 12 ? s.kg * (1 + (s.reps === 1 ? 0 : s.reps / 30)) : 0);
const bestOf = (w, tid) => Math.max(0, ...w.exercises.filter((e) => e.tid === tid).flatMap((e) => working(e.sets).map(oneRm)));

/** Exercises in this workout that beat every earlier synced session (by estimated one-rep max). */
export function newRecords(workout, workouts) {
  const earlier = workouts.filter((w) => new Date(w.start) < new Date(workout.start));
  const seen = new Set();
  return workout.exercises.reduce((out, e) => {
    if (seen.has(e.tid)) return out;
    seen.add(e.tid);
    const now = bestOf(workout, e.tid);
    const before = Math.max(0, ...earlier.map((w) => bestOf(w, e.tid)));
    if (before > 0 && now > before + 0.05) out.push({ title: e.title, oneRm: now });
    return out;
  }, []);
}

/** "3 × 8 @ 60 kg" style lines; identical neighbouring sets are merged. */
export function setSummary(sets, unit = 'kg') {
  const label = (s) => {
    const w = s.kg ? `${unit === 'lbs' ? Math.round(s.kg * 2.20462 * 10) / 10 : s.kg} ${unit}` : '';
    let core = s.reps ? (w ? `${s.reps} @ ${w}` : `${s.reps} reps`)
      : s.m ? `${s.m} m` : s.sec ? `${Math.floor(s.sec / 60)}:${String(s.sec % 60).padStart(2, '0')}` : w || '—';
    if (s.type === 'warmup') core += ' warm-up';
    if (s.type === 'dropset') core += ' drop';
    if (s.type === 'failure') core += ' to failure';
    return core;
  };
  const out = [];
  sets.forEach((s) => {
    const text = label(s);
    const last = out[out.length - 1];
    if (last && last.text === text) last.n += 1;
    else out.push({ text, n: 1 });
  });
  return out.map((g) => (g.n > 1 ? `${g.n} × ${g.text}` : g.text));
}
