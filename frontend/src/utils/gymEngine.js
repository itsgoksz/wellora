// The gym side of Arena: training days, muscles, the weekly plan, and whether tonight is a treat night.
// Everything is worked out from logged sessions, watch workouts and Hevy. Nothing here ever nags about a missed day.
import { addDays } from './levelEngine';
import { hevyWorkoutsOn, getHevyData, localDateKey, newRecords } from './hevy.js';
import { sessionList } from './arenaState.js';

const num = (v) => Number(v) || 0;
const pad = (n) => String(n).padStart(2, '0');
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };

export const MUSCLES = {
  chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', core: 'Core', legs: 'Legs',
};
export const MUSCLE_KEYS = Object.keys(MUSCLES);
/** Everything that turns to better metal: the muscles, and stamina from cardio. */
export const LEVEL_PARTS = { ...MUSCLES, stamina: 'Stamina' };
export const LEVEL_KEYS = Object.keys(LEVEL_PARTS);

const SPLIT_MUSCLES = {
  chest_bicep: ['chest', 'biceps'], back_tricep: ['back', 'triceps'], chest_tricep: ['chest', 'triceps'], back_bicep: ['back', 'biceps'],
  legs_shoulders: ['legs', 'shoulders'], push: ['chest', 'shoulders', 'triceps'], pull: ['back', 'biceps'], legs: ['legs'], shoulders: ['shoulders'],
  arms: ['biceps', 'triceps'], core: ['core'], full_body: MUSCLE_KEYS, cardio_hiit: ['stamina'],
};
const HEVY_MUSCLE = {
  chest: 'chest', biceps: 'biceps', triceps: 'triceps', shoulders: 'shoulders', lats: 'back', upper_back: 'back', lower_back: 'back', traps: 'back',
  abdominals: 'core', quadriceps: 'legs', hamstrings: 'legs', glutes: 'legs', calves: 'legs', adductors: 'legs', abductors: 'legs',
};

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekdayOf = (d) => { const [y, m, x] = d.split('-').map(Number); return (new Date(y, m - 1, x).getDay() + 6) % 7; }; // Monday = 0
export const mondayOf = (d) => addDays(d, -weekdayOf(d));
export const daysBetween = (a, b) => { const t = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((t(b) - t(a)) / 86400000); };

/** "7:30 PM", "19:30" or an ISO time as hours since midnight, null when it is none of these. */
export function hourOf(at) {
  if (!at) return null;
  const m = /^(\d{1,2})[:.](\d{2})\s*([ap])?/i.exec(String(at).trim());
  if (m) {
    let h = Number(m[1]);
    if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
    return h + Number(m[2]) / 60;
  }
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? null : d.getHours() + d.getMinutes() / 60;
}

// Movement that is good for you but is not a trip to the gym. A logged session always counts, whatever the watch called it.
const NOT_GYM = /walk|hik|outdoor|cricket|badminton|swim/i;
const CARDIO = /run|cycl|elliptical|rowing|stairs|hiit|interval/i;
const minutesOf = (w) => num(w.duration_min) || num(w.duration_sec) / 60;

export const sessionKeys = (s) => s?.keys || (s?.focusKey ? [s.focusKey] : []);

/** What Hevy knows about a day, small enough to share with the user's other devices. */
export function hevyDay(workouts, templates = {}, all = workouts) {
  if (!workouts.length) return null;
  const muscles = new Set();
  for (const w of workouts) for (const e of w.exercises || []) { const k = HEVY_MUSCLE[templates[e.tid]]; if (k) muscles.add(k); }
  return {
    title: workouts[0].title || 'Workout',
    minutes: Math.round(workouts.reduce((a, w) => a + (w.end ? Math.max(0, (new Date(w.end) - new Date(w.start)) / 60000) : 0), 0)),
    muscles: [...muscles], start: workouts[0].start, pr: workouts.flatMap((w) => newRecords(w, all))[0]?.title || null,
  };
}

/** One gym day from everything that recorded it, or null. Several workouts in a day add up to one gym day. */
export function trainingDay({ date, sessions = [], watch = [], hevy = null, mood = null }) {
  // Health lists a workout that ran past midnight under both days: it belongs to the day it started
  const gymWork = watch.filter((w) => !NOT_GYM.test(w.label || '') && !(minutesOf(w) > 0 && minutesOf(w) < 5) && !(w.start_time && !Number.isNaN(Date.parse(w.start_time)) && localDateKey(w.start_time) !== date));
  if (!sessions.length && !gymWork.length && !hevy) return null;
  const keys = [...new Set(sessions.flatMap(sessionKeys))];
  const muscles = new Set([...keys.flatMap((k) => SPLIT_MUSCLES[k] || []), ...(hevy?.muscles || [])]);
  for (const w of gymWork) { if (CARDIO.test(w.label || '')) muscles.add('stamina'); if (/core/i.test(w.label || '')) muscles.add('core'); }
  // the same hour can be recorded two or three times over: take the fullest record, never the sum
  const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
  return {
    date,
    kcal: Math.round(sum(gymWork, (w) => num(w.active_kcal)) || sum(sessions, (s) => num(s.kcal))),
    minutes: Math.round(Math.max(sum(gymWork, minutesOf), num(hevy?.minutes), sum(sessions, (s) => num(s.durationMin)))),
    focus: [...new Set(sessions.map((s) => s.focus).filter(Boolean))].join(' + ') || hevy?.title || gymWork[0]?.label || 'Workout',
    focusKeys: keys,
    muscles: [...muscles],
    pr: sessions.map((s) => s.prText).filter(Boolean).join(', ') || hevy?.pr || null,
    startHour: hourOf(gymWork[0]?.start_time || hevy?.start || sessions[0]?.startAt),
    lazy: mood === 'lazy',
  };
}

export const DEFAULT_PLAN = { days: [], time: '19:00', remind: false };

/** Full weeks in a row (Monday to Sunday) that reached the goal. The week in progress adds to the run but never breaks it. */
export function weekRun(dates, goal, today) {
  const perWeek = new Map();
  for (const d of dates) { const k = mondayOf(d); perWeek.set(k, (perWeek.get(k) || 0) + 1); }
  let run = 0;
  let week = mondayOf(today);
  if ((perWeek.get(week) || 0) >= goal) run += 1;
  for (week = addDays(week, -7); (perWeek.get(week) || 0) >= goal; week = addDays(week, -7)) run += 1;
  return run;
}

/**
 * What a muscle is made of, by the days it was trained this season. `tones` are its light, body and shade.
 * Diamond is a muscle trained twice a week for a whole season, so the top never asks for more than is good for anyone.
 */
export const METALS = [
  { label: 'Stone', from: 0, tones: ['#6d7078', '#4b4e56', '#2f3138'] },
  { label: 'Iron', from: 1, tones: ['#b3bccb', '#76819a', '#3b4356'] },
  { label: 'Bronze', from: 3, tones: ['#f7c79a', '#c47a41', '#6d3813'] },
  { label: 'Silver', from: 6, tones: ['#ffffff', '#cdd4e0', '#7f889b'] },
  { label: 'Gold', from: 10, tones: ['#fff0b0', '#efb92f', '#94630a'] },
  { label: 'Platinum', from: 16, tones: ['#d8fff6', '#5fcfc0', '#1c6f6d'] },
  { label: 'Diamond', from: 24, tones: ['#f3f6ff', '#8fb2ff', '#5b4fd6'] },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The three months a date falls in. Everyone shares the same seasons, and metals start again with each one. */
export function seasonOf(date) {
  const [y, m] = date.split('-').map(Number);
  const q = Math.floor((m - 1) / 3);
  const start = `${y}-${pad(q * 3 + 1)}-01`;
  const end = addDays(q === 3 ? `${y + 1}-01-01` : `${y}-${pad(q * 3 + 4)}-01`, -1);
  const length = daysBetween(start, end) + 1;
  const day = daysBetween(start, date) + 1;
  return { key: `${y}-${q + 1}`, start, end, length, day, left: length - day, label: `${MONTHS[q * 3]} to ${MONTHS[q * 3 + 2]}`, year: y };
}

/** Each season with training in it, oldest first. Worked out from the days themselves, so every device agrees. */
export function seasonHistory(days, today) {
  const by = new Map();
  for (const d of days) if (d.date <= today) { const s = seasonOf(d.date); if (!by.has(s.key)) by.set(s.key, { ...s, days: [] }); by.get(s.key).days.push(d); }
  const now = seasonOf(today).key;
  return [...by.values()].map((s) => ({
    ...s, now: s.key === now, total: s.days.length, minutes: s.days.reduce((a, d) => a + d.minutes, 0), tier: bodyMetal(metalsOf(s.days)).tier,
  }));
}

export const metalsOf = (days) => Object.fromEntries(LEVEL_KEYS.map((k) => [k, metalFromDays(days.filter((d) => d.muscles.includes(k)).length)]));

/** The season played back: the body before the first gym day, then after each one, with what changed. */
export function seasonReplay(season) {
  let muscles = metalsOf([]);
  const frames = [{ date: season.start, count: 0, muscles, tier: 0, lines: [] }];
  season.days.forEach((d, i) => {
    const next = metalsOf(season.days.slice(0, i + 1));
    frames.push({ date: d.date, count: i + 1, muscles: next, tier: bodyMetal(next).tier, lines: upgradeLines(muscles, next) });
    muscles = next;
  });
  return frames;
}

/** Stone is the plain start: dark on the dark theme and pale on the light one, so every metal stands out from it. */
export const metalTones = (tier, light) => (tier === 0 && light ? ['#e4e0ec', '#c6c0d3', '#a39cb5'] : METALS[tier].tones);

export function metalFromDays(days) {
  let tier = METALS.length - 1;
  while (days < METALS[tier].from) tier -= 1;
  const next = METALS[tier + 1];
  return { days, tier, toNext: next ? next.from - days : 0, pct: next ? ((days - METALS[tier].from) / (next.from - METALS[tier].from)) * 100 : 100 };
}

/** The whole body is the metal that every muscle has reached, so the one that gets skipped is the one that counts. */
export function bodyMetal(muscles) {
  const tier = Math.min(...MUSCLE_KEYS.map((k) => muscles[k].tier));
  const next = tier + 1 < METALS.length ? tier + 1 : null;
  if (next == null) return { tier, next, missing: [], pct: 100 };
  const [from, to] = [METALS[tier].from, METALS[next].from];
  return {
    tier, next, missing: MUSCLE_KEYS.filter((k) => muscles[k].tier < next),
    pct: (MUSCLE_KEYS.reduce((a, k) => a + Math.min(to, muscles[k].days) - from, 0) / ((to - from) * MUSCLE_KEYS.length)) * 100,
  };
}

/** How each muscle stands today, with its metal from this season only: worked in the last 2 days = resting, up to 7 = ready, longer = due, never = new. */
export function muscleMap(days, today) {
  return Object.fromEntries(LEVEL_KEYS.map((k) => {
    const hits = days.filter((d) => d.date <= today && d.muscles.includes(k));
    const last = hits.length ? hits[hits.length - 1].date : null;
    const ago = last ? daysBetween(last, today) : null;
    const { start } = seasonOf(today);
    return [k, { ...metalFromDays(hits.filter((d) => d.date >= start).length), allDays: hits.length, last, ago, state: ago == null ? 'new' : ago <= 1 ? 'resting' : ago <= 7 ? 'ready' : 'due' }];
  }));
}

/** What today's training turned, one line per metal: "Chest and biceps are now silver". A whole-body rise speaks for its muscles. */
export function upgradeLines(before, after) {
  const body = bodyMetal(after).tier > bodyMetal(before).tier ? bodyMetal(after).tier : null;
  const lines = body == null ? [] : [{ tier: body, text: `Your whole body is now ${METALS[body].label.toLowerCase()}` }];
  for (let tier = METALS.length - 1; tier > 0; tier -= 1) {
    const names = LEVEL_KEYS.filter((k) => after[k].tier === tier && before[k].tier < tier && !(tier === body && k !== 'stamina')).map((k) => LEVEL_PARTS[k].toLowerCase());
    if (!names.length) continue;
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    lines.push({ tier, text: `${list[0].toUpperCase()}${list.slice(1)} ${names.length === 1 && !['biceps', 'triceps', 'shoulders', 'legs'].includes(names[0]) ? 'is' : 'are'} now ${METALS[tier].label.toLowerCase()}` });
  }
  return lines;
}

/** The split to offer next: of the ones this person really does, the one done longest ago. */
export function nextSplit(days, today) {
  const last = new Map();
  for (const d of days) if (daysBetween(d.date, today) <= 30) for (const k of d.focusKeys) if (k !== 'cardio_hiit') last.set(k, d.date);
  return [...last.entries()].sort((a, b) => a[1].localeCompare(b[1]))[0]?.[0] || null;
}

export const MILESTONES = [1, 5, 10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000];

/** Everything the gym cards show. `days` must be oldest first. */
export function gymSummary({ days, plan = DEFAULT_PLAN, today }) {
  const past = days.filter((d) => d.date <= today);
  const dates = new Set(past.map((d) => d.date));
  const goal = plan.days.length || 3;
  const monday = mondayOf(today);
  const week = WEEKDAYS.map((label, i) => { const date = addDays(monday, i); return { date, label, done: dates.has(date), planned: plan.days.includes(i), isToday: date === today, future: date > today }; });
  const thisWeek = week.filter((d) => d.done).length;
  const total = past.length;
  const next = MILESTONES.find((m) => m > total) || (Math.floor(total / 500) + 1) * 500;
  const prev = [...MILESTONES].reverse().find((m) => m <= total) || 0;
  const in28 = (from, to) => past.filter((d) => { const a = daysBetween(d.date, today); return a >= from && a < to; });
  const sum = (list, k) => list.reduce((a, d) => a + d[k], 0);
  let rowDays = 0; // days in a row, today included when trained
  for (let d = dates.has(today) ? today : addDays(today, -1); dates.has(d); d = addDays(d, -1)) rowDays += 1;
  const hours = past.slice(-20).map((d) => d.startHour).filter((h) => h != null).sort((a, b) => a - b);
  const lazy = past.filter((d) => d.lazy);
  const muscles = muscleMap(past, today);
  const before = muscleMap(past.filter((d) => d.date < today), today); // same season, so a reset is never an upgrade or a loss
  const body = bodyMetal(muscles);
  const nextKey = nextSplit(past, today);
  const seasons = seasonHistory(past, today);
  const season = { ...seasonOf(today), days: [], total: 0, minutes: 0, tier: 0, now: true, ...seasons.find((s) => s.now) };
  Object.assign(season, seasonOf(today)); // the day counter is today's, not the first gym day's
  const lastSeason = seasons.find((s) => s.key === seasonOf(addDays(season.start, -1)).key) || null;
  // only compared when Wellora saw last season from its beginning
  const ahead = lastSeason && past[0].date <= addDays(lastSeason.start, 7) ? season.total - lastSeason.days.filter((d) => daysBetween(lastSeason.start, d.date) < season.day).length : 0;
  return {
    days: past, body, season, seasons, lastSeason, ahead, since: past[0]?.date || null,
    upgrades: upgradeLines(before, muscles),
    nextWins: (SPLIT_MUSCLES[nextKey] || []).filter((k) => muscles[k].toNext === 1), // what the next session would turn
    // the muscle to train next for the whole body's sake
    closest: [...body.missing].sort((a, b) => muscles[a].toNext - muscles[b].toNext || (muscles[a].last || '').localeCompare(muscles[b].last || ''))[0] || null,
    today: past.find((d) => d.date === today) || null,
    last: past.filter((d) => d.date < today).pop() || null,
    goal, thisWeek, week, weekDone: thisWeek >= goal, left: Math.max(0, goal - thisWeek),
    run: weekRun(dates, goal, today),
    total, next, milestonePct: ((total - prev) / (next - prev)) * 100,
    justReached: dates.has(today) && MILESTONES.includes(total) ? total : null,
    month: { sessions: in28(0, 28).length, // only compared once there is a full earlier stretch to compare with
      before: past.length && daysBetween(past[0].date, today) >= 55 ? in28(28, 56).length : 0, minutes: sum(in28(0, 28), 'minutes'), kcal: sum(in28(0, 28), 'kcal') },
    totalKcal: sum(past, 'kcal'), totalMinutes: sum(past, 'minutes'),
    rowDays, wentAnyway: lazy.length,
    lazyMinutes: lazy.filter((d) => d.minutes).length ? Math.round(sum(lazy, 'minutes') / lazy.filter((d) => d.minutes).length) : 0,
    muscles, nextKey,
    usualHour: hours.length >= 3 ? hours[Math.floor(hours.length / 2)] : null,
    grid: Array.from({ length: 35 }, (_, i) => { const date = addDays(addDays(monday, -28), i); return { date, done: dates.has(date), future: date > today, isToday: date === today }; }),
  };
}

/** Reads every training day on this device, oldest first. */
export function loadTrainingDays(today, mov = read('wellora_movement_arena_v1', {})) {
  const sessions = mov.gymSessionsByDate || {};
  const { workouts, templates } = getHevyData();
  const shared = mov.hevyDaysByDate || {}; // Hevy is connected on one device; the others see its days through the cloud
  const dates = new Set([...Object.keys(sessions), ...Object.keys(shared), ...workouts.map((w) => localDateKey(w.start))]);
  const PREFIX = 'wellora_wearable_metrics_';
  try { for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); if (k?.startsWith(PREFIX)) dates.add(k.slice(PREFIX.length)); } } catch { /* storage blocked */ }
  return [...dates].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today).sort().map((date) => trainingDay({
    date, sessions: sessionList(sessions[date], date), watch: read(PREFIX + date, null)?.metrics?.workouts || [],
    hevy: hevyDay(hevyWorkoutsOn(date, workouts), templates, workouts) || shared[date] || null, mood: mov.gymIntentByDate?.[date]?.mood,
  })).filter(Boolean);
}

/** Hevy's days in the shared state, or null when they are already there. */
export function hevyDaysToShare(mov) {
  const { workouts, templates } = getHevyData();
  const next = {};
  for (const d of new Set(workouts.map((w) => localDateKey(w.start)))) next[d] = hevyDay(hevyWorkoutsOn(d, workouts), templates, workouts);
  const old = mov.hevyDaysByDate || {};
  const same = Object.keys(next).every((d) => JSON.stringify(hevyFacts(next[d])) === JSON.stringify(hevyFacts(old[d])));
  return same ? null : { ...old, ...next };
}
const hevyFacts = (h) => h && [h.title, h.minutes, [...h.muscles].sort(), h.pr];

const HARD_DAY = 400;

/**
 * Is a treat fine tonight? An honest yes, with the reason, or null when there is nothing worth saying.
 * `available` is the Treats tab's own balance and `left` is what Home shows, so the three places never disagree.
 */
export function treatVerdict({ burned, available, left, treats = [], goalType = 'lose_fat', weekDone = false, claimed = '' }) {
  if (claimed) return { pick: null, enjoyed: true, title: `Enjoy the ${claimed}`, text: 'It is logged. One treat does not undo your work.' };
  if (burned < HARD_DAY || available <= 0) return null;
  const fits = treats.filter((t) => t.kcal <= available).sort((a, b) => b.kcal - a.kcal);
  const pick = fits[0] || null;
  if (!pick) return { pick: null, title: 'A small treat is fine', text: `You have ${available} kcal of room from today's burn. Pick something small and enjoy it.` };
  const over = Math.max(0, pick.kcal - Math.max(0, left));
  const text = over === 0
    ? `You burned ${burned} kcal today and still have ${Math.round(left)} kcal left. ${pick.name} (${pick.kcal} kcal) fits inside today's budget.`
    : goalType === 'lose_fat'
      ? `You burned ${burned} kcal today. ${pick.name} would take you ${over} kcal past your budget, and one evening like that does not undo ${weekDone ? 'a full training week' : 'your work'}.`
      : `You burned ${burned} kcal today. ${pick.name} is good fuel after a session like that.`;
  return { pick, others: fits.slice(1, 3), title: burned >= 600 ? 'Yes, have the treat tonight' : 'You have room for a treat', text };
}

/** What Wellora says before the gym: one line built from the person's own history, never guilt. */
export function pepTalk({ gym, mood = null, splitLabel = '' }) {
  if (mood === 'lazy') {
    if (gym.wentAnyway >= 2) return `You have felt like this before and gone anyway ${gym.wentAnyway} times${gym.lazyMinutes ? `. Those sessions lasted ${gym.lazyMinutes} minutes on average` : ''}.`;
    return 'Go for 10 minutes. If you still want to leave after that, leave. It counts either way.';
  }
  if (gym.rowDays >= 6) return `${gym.rowDays} days in a row. Muscle is built while you rest, so a day off today is part of the plan.`;
  if (gym.left === 1) return gym.run > 0 ? `One more session finishes this week and makes it ${gym.run + 1} weeks in a row.` : 'One more session finishes your week.';
  if (gym.weekDone) return 'Your week is already done. Anything today is extra.';
  if (gym.next - gym.total <= 2) return `${gym.next - gym.total === 1 ? 'Today would be' : 'You are 2 away from'} gym day number ${gym.next}.`;
  if (splitLabel) return `${splitLabel} is next in your rotation.`;
  return gym.total ? `${gym.left} more this week. Start with today.` : 'Your first session starts the count.';
}

const REMIND_BASE = 9300;
export const GYM_REMINDER_IDS = Array.from({ length: 8 }, (_, i) => REMIND_BASE + i);

/** One reminder on each gym day for the coming week. A day already trained or marked as rest stays silent. */
export function planGymReminders({ plan = DEFAULT_PLAN, gym, intents = {}, now = new Date() }) {
  if (!plan.remind && !Object.values(intents).some((x) => x.status === 'going')) return [];
  const out = [];
  const [h, m] = plan.time.split(':').map(Number);
  for (let i = 0; i < 8; i += 1) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m);
    const date = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
    const intent = intents[date]?.status;
    const wanted = intent === 'going' || (plan.remind && plan.days.includes(weekdayOf(date)) && intent !== 'rest');
    if (!wanted || at <= now || (i === 0 && gym?.today)) continue;
    const lines = [
      ['Gym time', 'Ten minutes is enough to start. You can leave after that.'],
      ['Shoes on', 'Getting to the door is the hardest part.'],
      ['Your gym slot is now', 'Go before you sit down.'],
    ];
    let [title, body] = lines[i % lines.length];
    if (i === 0 && gym) body = pepTalk({ gym, mood: intents[date]?.mood });
    out.push({ id: REMIND_BASE + i, title, body, at, date });
  }
  return out;
}

// ── The session being trained right now ──
const LIVE_KEY = 'wellora_gym_live';
const MAX_LIVE_MS = 4 * 3600 * 1000;
/** { startedAt, endedAt } or null. A timer left running for hours keeps the session but drops the made-up length. */
export function getLive(now = Date.now()) {
  const live = read(LIVE_KEY, null);
  if (!live?.startedAt || now - live.startedAt > 24 * 3600 * 1000) return null;
  const ms = (live.endedAt || now) - live.startedAt;
  return { ...live, seconds: Math.floor(ms / 1000), minutes: ms > MAX_LIVE_MS ? null : Math.round(ms / 60000), stale: ms > MAX_LIVE_MS };
}
export function setLive(live) {
  try { if (live) localStorage.setItem(LIVE_KEY, JSON.stringify(live)); else localStorage.removeItem(LIVE_KEY); } catch { /* timer is lost on reload */ }
}
