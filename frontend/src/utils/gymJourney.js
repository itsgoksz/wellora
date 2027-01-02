// The longer view of the gym: a season's three 30-day parts with a goal in each, and what never resets.
import { addDays } from './levelEngine';
import { LEVEL_KEYS, LEVEL_PARTS, METALS, MILESTONES, MUSCLE_KEYS, bodyMetal, daysBetween, metalsOf, mondayOf, upgradeLines } from './gymEngine';

const sum = (list, k) => list.reduce((a, d) => a + (d[k] || 0), 0);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const lower = (k) => LEVEL_PARTS[k].toLowerCase();
const DAY_NAMES = { chest: 'chest', back: 'back', shoulders: 'shoulder', biceps: 'biceps', triceps: 'triceps', core: 'core', legs: 'leg', stamina: 'cardio' };

function part(gym, index) {
  const { season, days } = gym;
  const start = addDays(season.start, index * 30);
  const end = index === 2 ? season.end : addDays(start, 29); // the last part takes the extra day or two
  const inSeason = days.filter((d) => d.date >= season.start && d.date <= end);
  const own = inSeason.filter((d) => d.date >= start);
  return { index, key: start, start, end, days: own, before: metalsOf(inSeason.filter((d) => d.date < start)), after: metalsOf(inSeason) };
}

/** The 30 days in progress, and what the 30 before them built. */
export function chapterNow(gym, today) {
  const index = Math.min(2, Math.floor((gym.season.day - 1) / 30));
  const now = part(gym, index);
  const prev = index ? part(gym, index - 1) : null;
  return {
    ...now, day: daysBetween(now.start, today) + 1, left: daysBetween(today, now.end), length: daysBetween(now.start, now.end) + 1,
    last: prev && { ...prev, total: prev.days.length, minutes: sum(prev.days, 'minutes'), lines: upgradeLines(prev.before, prev.after) },
  };
}

/** Two or three goals that can still be reached in the days that are left. Never more than five gym days a week. */
export function goalOptions(gym, chapter, plan) {
  const weeks = (chapter.left + 1) / 7;
  const usual = chapter.last?.total ? Math.round(chapter.last.total / 4.3) : 3;
  const perWeek = Math.min(5, plan?.days?.length || Math.max(2, usual));
  const hits = (k) => chapter.days.filter((d) => d.muscles.includes(k)).length;
  const weakest = [...MUSCLE_KEYS].sort((a, b) => gym.muscles[a].days - gym.muscles[b].days || gym.muscles[a].allDays - gym.muscles[b].allDays)[0];
  const options = [
    { type: 'days', target: chapter.days.length + Math.max(1, Math.round(perWeek * weeks)) },
    { type: 'muscle', muscle: weakest, target: hits(weakest) + Math.max(1, Math.round(weeks)) },
  ];
  const { body, muscles } = gym;
  if (body.next && Math.max(...body.missing.map((k) => METALS[body.next].from - muscles[k].days)) <= weeks * 2) options.push({ type: 'body', tier: body.next, target: 7 });
  return options;
}

export function goalText(goal) {
  if (goal.type === 'days') return `Reach ${plural(goal.target, 'gym day')}`;
  if (goal.type === 'muscle') return `Train ${lower(goal.muscle)} ${goal.target === 1 ? 'once' : `${goal.target} times`}`;
  return `Turn your whole body ${METALS[goal.tier].label.toLowerCase()}`;
}

export function goalProgress(goal, chapter) {
  const value = goal.type === 'days' ? chapter.days.length
    : goal.type === 'muscle' ? chapter.days.filter((d) => d.muscles.includes(goal.muscle)).length
      : MUSCLE_KEYS.filter((k) => chapter.after[k].tier >= goal.tier).length;
  const unit = goal.type === 'body' ? 'muscles' : 'days';
  return { value: Math.min(value, goal.target), target: goal.target, unit, done: value >= goal.target, pct: Math.min(100, (value / goal.target) * 100) };
}

/** Days worth remembering, newest first. Each is a real day in the person's own history. */
export function moments(gym) {
  const { days, seasons } = gym;
  if (!days.length) return [];
  const out = [];
  const add = (key, date, title, text, tier = null) => out.push({ key, date, title, text, tier });
  add('first', days[0].date, 'Where it started', `Your first gym day: ${days[0].focus}.`);
  for (const m of MILESTONES) if (m > 1 && days[m - 1]) add(`day${m}`, days[m - 1].date, `Gym day ${m}`, days[m - 1].focus);
  // the first time the whole body reached each metal
  let best = 1;
  for (const s of seasons) {
    if (s.tier <= best) continue;
    s.days.forEach((d, i) => {
      if (best >= s.tier) return;
      const { tier } = bodyMetal(metalsOf(s.days.slice(0, i + 1)));
      if (tier > best) { best = tier; add(`metal${tier}`, d.date, `First ${METALS[tier].label.toLowerCase()} body`, `Every muscle reached ${METALS[tier].label.toLowerCase()}, in ${s.label}.`, tier); }
    });
  }
  const longest = days.reduce((a, d) => (d.minutes > a.minutes ? d : a), days[0]);
  if (days.length >= 5 && longest.minutes) add('longest', longest.date, 'Longest session', `${longest.minutes} minutes of ${longest.focus}.`);
  const weeks = new Map();
  for (const d of days) { const k = mondayOf(d.date); weeks.set(k, [...(weeks.get(k) || []), d.date]); }
  const top = [...weeks.values()].reduce((a, w) => (w.length > a.length ? w : a));
  if (top.length >= 3 && weeks.size >= 3) add('week', top[top.length - 1], 'Fullest week', `${top.length} gym days in one week.`);
  let run = 0; let prev = null; let record = { n: 0, date: null };
  for (const [k, dates] of [...weeks.entries()].sort()) { run = prev && addDays(prev, 7) === k ? run + 1 : 1; prev = k; if (run > record.n) record = { n: run, date: dates[dates.length - 1] }; }
  if (record.n >= 4) add('run', record.date, 'Longest run', `${record.n} weeks in a row with a gym day.`);
  const pr = [...days].reverse().find((d) => d.pr);
  if (pr) add('pr', pr.date, 'Latest best lift', pr.pr);
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

const HOURS = [10, 25, 50, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000];
const MUSCLE_MARKS = [10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000];
const nextMark = (marks, have) => marks.find((m) => m > have) || (Math.floor(have / 1000) + 1) * 1000;

/** The lifetime marks ahead, closest first, so there is always one within reach and none of them ever resets. */
export function nextUp(gym) {
  if (!gym.total) return [];
  const mark = (key, have, need, label) => ({ key, have, need, label, left: need - have, pct: (have / need) * 100 });
  const hours = Math.floor(gym.totalMinutes / 60);
  const list = [mark('days', gym.total, gym.next, `${gym.next} gym days`)];
  if (hours) { const h = nextMark(HOURS, hours); list.push(mark('hours', hours, h, `${h} hours trained`)); }
  const parts = LEVEL_KEYS.filter((k) => gym.muscles[k].allDays).map((k) => { const have = gym.muscles[k].allDays; const m = nextMark(MUSCLE_MARKS, have); return mark(k, have, m, `${m} ${DAY_NAMES[k]} days`); });
  parts.sort((a, b) => a.left - b.left || b.pct - a.pct);
  return [...list, ...parts.slice(0, 2)].sort((a, b) => b.pct - a.pct);
}
