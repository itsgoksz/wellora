// Levels, body-part growth, the Full Thali bonus and the daily quest.
//
// XP is always worked out from what is logged, never stored as a running total: past logs count from day one,
// deleting a meal takes its XP back, and each slot pays once however many entries it holds.
// It rewards logging, variety and reaching goals. Nothing here may ever reward eating less.
import { MEAL_SLOTS, slotOf } from './mealSlots';
import { hevyWorkoutsOn } from './hevy.js';
import { gymSessionsOn } from './arenaState.js';

export const THALI_SLOTS = ['breakfast', 'lunch', 'dinner'];
export const XP = { meal: 20, snack: 5, thali: 40, quest: 30 };

// dayMax: the most XP a body part can earn in one day (quests aside); its level grows with "full days" of care
export const PARTS = {
  brain: { label: 'Brain', color: '#e8a13a', dayMax: 110, from: 'Regular meals: breakfast, lunch and dinner' },
  gut: { label: 'Gut', color: '#34c28a', dayMax: 25, from: 'Fibre and a variety of foods' },
  muscles: { label: 'Muscles', color: '#8f63f5', dayMax: 30, from: 'Protein and gym sessions' },
  heart: { label: 'Heart', color: '#ef4f74', dayMax: 25, from: 'Steps, walks and workouts' },
  kidneys: { label: 'Kidneys', color: '#38b6e8', dayMax: 20, from: 'Water through the day' },
};
export const PART_KEYS = Object.keys(PARTS);

// Your light grows from a spark in the kitchen to a whole universe. Each stage recolours the Arena's level scene.
export const STAGES = [
  { name: 'Spark', from: 1, color: '#ff9d5c' },
  { name: 'Diya', from: 3, color: '#ffb547' },
  { name: 'Flame', from: 6, color: '#ff7a45' },
  { name: 'Dawn', from: 10, color: '#ff6f91' },
  { name: 'Sun', from: 15, color: '#ffd04a' },
  { name: 'Nova', from: 22, color: '#5cc8ff' },
  { name: 'Galaxy', from: 30, color: '#a07bff' },
  { name: 'Universe', from: 40, color: '#e6c8ff' },
];

const num = (v) => Number(v) || 0;
const emptyXp = () => Object.fromEntries(PART_KEYS.map((k) => [k, 0]));
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Slots a stored meal fills. Older logs can hold several, e.g. "breakfast, lunch". */
export function slotsOf(meal) {
  const parts = String(meal?.meal_type || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  const known = parts.filter((p) => MEAL_SLOTS.some((s) => s.key === p));
  return known.length ? known : [slotOf({ ...meal, meal_type: parts[0] })];
}

/** What happened on one day, reduced to the few numbers XP and quests look at. */
export function dayFacts({ meals = [], water = [], movement = {}, steps = 0, workouts = 0 } = {}) {
  const slots = new Set(meals.flatMap(slotsOf));
  const foods = new Set();
  for (const m of meals) {
    const names = (m.items || []).map((i) => i?.name || i?.food_name).filter(Boolean);
    for (const n of names.length ? names : [m.meal_name]) if (n) foods.add(String(n).toLowerCase().trim());
  }
  const sum = (list, k) => list.reduce((a, x) => a + num(x[k]), 0);
  return {
    slots,
    foods: foods.size,
    protein: sum(meals, 'protein'),
    fibre: sum(meals, 'fibre'),
    waterMl: sum(water, 'volume_ml'),
    steps: num(steps),
    walked: Boolean(movement.walks?.lunch?.done || movement.walks?.dinner?.done || (movement.sessions || []).some((s) => num(s.movingSec) >= 540)),
    gym: Boolean(movement.gym) || workouts > 0,
  };
}

export const thaliDone = (facts) => THALI_SLOTS.every((s) => facts.slots.has(s));

/** XP earned by each body part on one day, without the quest. */
export function dayXp(facts, goals) {
  const xp = emptyXp();
  for (const s of facts.slots) xp.brain += THALI_SLOTS.includes(s) ? XP.meal : XP.snack;
  if (thaliDone(facts)) xp.brain += XP.thali;
  const share = (v, g) => (g > 0 ? v / g : 0);
  const fib = share(facts.fibre, goals.fibre);
  xp.gut = (fib >= 0.9 ? 15 : fib >= 0.5 ? 8 : 0) + (facts.foods >= 5 ? 10 : 0);
  const pro = share(facts.protein, goals.protein);
  xp.muscles = (pro >= 0.9 ? 15 : pro >= 0.6 ? 8 : 0) + (facts.gym ? 15 : 0);
  xp.heart = Math.min(PARTS.heart.dayMax, (facts.steps >= 8000 ? 15 : facts.steps >= 4000 ? 10 : 0) + (facts.walked ? 10 : 0) + (facts.gym ? 10 : 0));
  xp.kidneys = Math.floor(Math.min(1, share(facts.waterMl, goals.water)) * 4) * 5;
  return xp;
}

export const sumXp = (xp) => PART_KEYS.reduce((a, k) => a + xp[k], 0);

/** Total XP needed to reach a level: 0, 100, 300, 600, 1000... */
export const xpForLevel = (level) => 50 * level * (level - 1);

export function levelFromXp(xp) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level += 1;
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, xp, into: xp - base, span: next - base, toNext: next - xp, pct: ((xp - base) / (next - base)) * 100 };
}

export function stageForLevel(level) {
  const i = STAGES.findLastIndex((x) => level >= x.from);
  return { ...STAGES[i], index: i, next: STAGES[i + 1] || null };
}

/** A body part's own level, in "full days" of care: 1 day for level 2, 3 for level 3, 6 for level 4... */
export function partLevel(key, xp) {
  const days = xp / PARTS[key].dayMax;
  let level = 1;
  while (days >= (level * (level + 1)) / 2) level += 1;
  const base = (level * (level - 1)) / 2;
  return { level, pct: ((days - base) / level) * 100, toNext: ((level * (level + 1)) / 2 - days) * PARTS[key].dayMax };
}

const PROTEIN_HINT = {
  vegan: 'Dal, soya chunks, tofu or sprouts.',
  jain: 'Paneer, curd, moong dal or besan chilla.',
  veg: 'Dal, paneer, soya chunks or curd.',
  eggetarian: 'Eggs, dal, paneer or curd.',
  non_veg: 'Eggs, chicken, fish or dal.',
};

// A step up from the user's own recent average, never beyond their goal: easy to win, slowly harder
const stepUp = (avg, goal, floor, unit) => Math.min(goal, Math.max(floor, Math.ceil((avg * 1.2) / unit) * unit));

/** Chooses today's quest from the body part that has had the least care over the last 7 days. */
export function pickQuest({ history, goals, lastPart = null }) {
  // history: [{ facts, xp }] for the previous 7 days that have anything logged
  if (!history.length) return { part: 'brain' };
  const care = (k) => history.reduce((a, h) => a + h.xp[k], 0) / (PARTS[k].dayMax * history.length);
  const part = PART_KEYS.filter((k) => k !== lastPart).sort((a, b) => care(a) - care(b))[0];
  const avg = (k) => history.reduce((a, h) => a + h.facts[k], 0) / history.length;
  if (part === 'gut') return { part, target: stepUp(avg('fibre'), goals.fibre, 10, 5) };
  if (part === 'muscles') return { part, target: stepUp(avg('protein'), goals.protein, 30, 5) };
  if (part === 'kidneys') return { part, target: stepUp(avg('waterMl'), goals.water, 1000, 250) };
  return { part };
}

/** The quest in words, with live progress. */
export function questStatus(quest, facts, diet = 'veg') {
  const upTo = (v, t, fmt) => ({ pct: Math.min(100, (v / t) * 100), done: v >= t, progress: `${fmt(v)} of ${fmt(t)}` });
  const litres = (ml) => `${+(ml / 1000).toFixed(2)} L`;
  const grams = (g) => `${Math.round(g)} g`;
  switch (quest.part) {
    case 'gut': return { title: `Reach ${quest.target} g of fibre`, hint: 'Dal, rajma, guava or an extra katori of sabzi.', ...upTo(facts.fibre, quest.target, grams) };
    case 'muscles': return { title: `Reach ${quest.target} g of protein`, hint: PROTEIN_HINT[diet] || PROTEIN_HINT.veg, ...upTo(facts.protein, quest.target, grams) };
    case 'kidneys': return { title: `Drink ${litres(quest.target)} of water`, hint: 'Log each glass as you go.', ...upTo(facts.waterMl, quest.target, litres) };
    case 'heart': {
      const done = facts.walked || facts.gym || facts.steps >= 6000;
      return { title: 'Take a walk after a meal', hint: 'A 10-minute shatapavali counts. So do 6,000 steps or a gym session.', done, pct: done ? 100 : Math.min(99, (facts.steps / 6000) * 100), progress: done ? 'Done' : `${Math.round(facts.steps).toLocaleString('en-IN')} steps` };
    }
    default: {
      const n = THALI_SLOTS.filter((s) => facts.slots.has(s)).length;
      return { title: 'Fill your whole thali', hint: 'Log breakfast, lunch and dinner today.', done: n === 3, pct: (n / 3) * 100, progress: `${n} of 3 meals` };
    }
  }
}

/** What a body part earns from on one day, with live progress. The points match dayXp above. */
export function partTasks(part, facts, goals) {
  const task = (label, v, goal, text, xp, extra) => ({ label, pct: Math.min(100, (v / goal) * 100), done: v >= goal, text, xp, ...extra });
  const grams = (v, g) => `${Math.round(v)} of ${Math.round(g)} g`;
  const count = (v) => Math.round(v).toLocaleString('en-IN');
  switch (part) {
    case 'gut': return [
      task('Fibre', facts.fibre, goals.fibre * 0.9, grams(facts.fibre, goals.fibre * 0.9), 15),
      task('Different foods', facts.foods, 5, `${Math.min(facts.foods, 5)} of 5`, 10),
    ];
    case 'muscles': return [
      task('Protein', facts.protein, goals.protein * 0.9, grams(facts.protein, goals.protein * 0.9), 15),
      task('Gym session', facts.gym ? 1 : 0, 1, facts.gym ? 'Done' : 'Not yet', 15, { action: 'gym' }),
    ];
    case 'heart': return [
      task('Steps', facts.steps, 8000, `${count(facts.steps)} of 8,000`, 15),
      task('A 10-minute walk', facts.walked ? 1 : 0, 1, facts.walked ? 'Done' : 'Not yet', 10, { action: 'walk' }),
    ];
    case 'kidneys': return [
      task('Water', facts.waterMl, goals.water, `${+(facts.waterMl / 1000).toFixed(2)} of ${+(goals.water / 1000).toFixed(2)} L`, 20, { action: 'water' }),
    ];
    default: {
      const n = THALI_SLOTS.filter((s) => facts.slots.has(s)).length;
      return [task('Main meals', n, 3, `${n} of 3`, 3 * XP.meal + XP.thali, { action: 'meal' })];
    }
  }
}

/** XP a meal is about to add by filling its slot, given what the day already holds. */
export function mealGain(existingMeals, meal) {
  const before = dayFacts({ meals: existingMeals });
  const after = dayFacts({ meals: [...existingMeals, meal] });
  let xp = 0;
  for (const s of after.slots) if (!before.slots.has(s)) xp += THALI_SLOTS.includes(s) ? XP.meal : XP.snack;
  const thali = thaliDone(after) && !thaliDone(before);
  return { xp: xp + (thali ? XP.thali : 0), thali };
}

// ── Reading the device's logs ──

const QUESTS_KEY = 'wellora_quests_v1';

export function goalsFrom(profile) {
  const plan = profile?.plan;
  const ownWater = num(read('wellora_water_goal_ml', 0));
  return {
    protein: num(plan?.macros?.proteinG) || 100,
    fibre: num(plan?.macros?.fibreG) || 30,
    water: ownWater >= 500 ? ownWater : num(plan?.waterTargetMl) || 2800,
  };
}

/** The device's logs, ready to be read one day at a time. Entries dated after `today` are left out. */
export function openLogs(today) {
  const byDate = (list) => {
    const map = new Map();
    for (const x of Array.isArray(list) ? list : []) {
      if (!x?.date || x.date > today) continue;
      if (!map.has(x.date)) map.set(x.date, []);
      map.get(x.date).push(x);
    }
    return map;
  };
  const meals = byDate(read('wellora_offline_meals', []));
  const water = byDate(read('wellora_offline_water', []));
  const mov = read('wellora_movement_arena_v1', {});

  const factsOn = (d) => {
    const metrics = read(`wellora_wearable_metrics_${d}`, null)?.metrics || {};
    return dayFacts({
      meals: meals.get(d), water: water.get(d),
      movement: { walks: mov.shatapavaliByDate?.[d], sessions: mov.walkSessionsByDate?.[d], gym: gymSessionsOn(mov, d).length },
      steps: Math.max(num(metrics.steps), num(read(`wellora_phone_steps_${d}`, null)?.steps)),
      workouts: (metrics.workouts || []).length + hevyWorkoutsOn(d).length,
    });
  };

  const loggedDays = new Set([...meals.keys(), ...water.keys(), ...[mov.shatapavaliByDate, mov.walkSessionsByDate, mov.gymSessionsByDate].flatMap((o) => Object.keys(o || {}))]);
  return { factsOn, loggedDays };
}

/** Everything the level card shows. `today` caps the count, so entries for future dates earn nothing yet. */
export function loadLevel({ today, date = today, profile }) {
  const goals = goalsFrom(profile);
  const { factsOn, loggedDays: active } = openLogs(today);
  active.add(today);
  active.add(date);
  const days = new Map();
  for (const d of active) {
    if (d > today) continue;
    const facts = factsOn(d);
    days.set(d, { facts, xp: dayXp(facts, goals) });
  }

  // Today's quest is chosen once and kept, so it cannot change under the user as they log
  const quests = read(QUESTS_KEY, {});
  if (!quests[today]) {
    const history = [];
    for (let i = 1; i <= 7; i += 1) {
      const h = days.get(addDays(today, -i));
      if (h && (h.facts.slots.size || h.facts.waterMl)) history.push(h);
    }
    quests[today] = pickQuest({ history, goals, lastPart: quests[addDays(today, -1)]?.part });
    try { localStorage.setItem(QUESTS_KEY, JSON.stringify(quests)); } catch { /* storage full: the same quest is picked again next time */ }
  }

  const parts = emptyXp();
  let total = 0;
  for (const [d, day] of days) {
    if (quests[d] && questStatus(quests[d], day.facts).done) day.xp[quests[d].part] += XP.quest;
    for (const k of PART_KEYS) parts[k] += day.xp[k];
    day.total = sumXp(day.xp);
    total += day.total;
  }

  const shown = days.get(date) || { facts: dayFacts(), xp: emptyXp(), total: 0 };
  const quest = quests[date] ? { ...quests[date], ...questStatus(quests[date], shown.facts, profile?.dietPreference) } : null;
  const lvl = levelFromXp(total);
  return {
    ...lvl,
    stage: stageForLevel(lvl.level),
    parts: Object.fromEntries(PART_KEYS.map((k) => [k, { ...partLevel(k, parts[k]), xp: parts[k], today: shown.xp[k], tasks: partTasks(k, shown.facts, goals) }])),
    day: { xp: shown.total, slots: shown.facts.slots, thali: thaliDone(shown.facts) },
    quest,
  };
}
