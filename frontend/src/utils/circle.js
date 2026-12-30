// Family Circle: small invite-only groups that see each other's meals logged, water and steps, as far as each person
// allows. Every rule is enforced in supabase/family_circle.sql; this file only talks to its functions.
import { supabase } from './supabase';
import { getLocalTodayDate } from './offlineStore';
import { getSavedWeightProfile } from './weightLossEngine';
import { THALI_SLOTS, addDays, goalsFrom, openLogs } from './levelEngine';

const CACHE_KEY = 'wellora_circles_v1';
export const CIRCLE_EVENT = 'wellora-circles-updated';
export const MAX_MEMBERS = 8;

export const CHEERS = {
  clap: { label: 'Well done', got: 'says well done' },
  water: { label: 'Drink some water', got: 'reminds you to drink some water' },
  walk: { label: 'Fancy a walk?', got: 'asks if you fancy a walk' },
  meal: { label: 'Have you eaten?', got: 'asks if you have eaten' },
};

export const STEP_GOAL = 6000;
export const GOALS = {
  meals: { label: 'Log food', met: (d) => d.meals >= 1 },
  water: { label: 'Reach your water goal', met: (d) => d.waterGoal > 0 && d.waterMl >= d.waterGoal },
  steps: { label: 'Walk 6,000 steps', met: (d) => d.steps >= STEP_GOAL },
};

const MESSAGES = {
  sign_in: 'Sign in to use Family Circle.',
  bad_code: 'That code does not match any circle. Check it, or ask for a new one.',
  circle_full: `This circle already has ${MAX_MEMBERS} people.`,
  too_many_circles: 'You can be in up to 5 circles. Leave one first.',
  name_needed: 'Enter a name first.',
  owner_only: 'Only the person who runs the circle can do that.',
  not_a_member: 'You are no longer in this circle.',
};

/** The error in plain words. 'off' means the database functions are not installed. */
export function circleError(error) {
  if (!error) return null;
  if (error.code === 'PGRST202') return { off: true, text: 'Family Circle is not switched on yet.' };
  const known = Object.keys(MESSAGES).find((k) => String(error.message || '').includes(k));
  if (known) return { key: known, text: MESSAGES[known] };
  return { text: 'Could not reach the server. Check your connection and try again.' };
}

async function call(name, args) {
  if (!supabase) return { error: circleError({ code: 'PGRST202' }) };
  try {
    const { data, error } = await supabase.rpc(name, args);
    return error ? { error: circleError(error) } : { data };
  } catch (e) {
    return { error: circleError(e || {}) };
  }
}

// ── Pure helpers ──

/** Monday of the week a date is in. */
export function weekStart(date) {
  const [y, m, d] = date.split('-').map(Number);
  return addDays(date, -((new Date(y, m - 1, d).getDay() + 6) % 7));
}

/** How far a circle is with its shared weekly goal. People who do not share that number are left out, not marked as failing. */
export function circleWeek(circle, today) {
  const from = weekStart(today);
  const goal = GOALS[circle.goalKind] || GOALS.meals;
  const people = circle.members.filter((m) => m.shares[circle.goalKind]).map((m) => {
    const days = m.days.filter((d) => d.day >= from && d.day <= today && goal.met(d)).length;
    return { id: m.id, days, done: days >= circle.goalDays };
  });
  const got = people.reduce((a, p) => a + Math.min(p.days, circle.goalDays), 0);
  const need = people.length * circle.goalDays;
  return { people, got, need, pct: need ? (got / need) * 100 : 0, done: need > 0 && got >= need };
}

export const showCode = (code) => `${code.slice(0, 5)}-${code.slice(5)}`;

export function inviteText(circle, link = '') {
  return `Join "${circle.name}" on Wellora, so we can keep each other going with meals, water and walks.\n\n`
    + `In Wellora, open Arena, then Circle, then Join, and enter this code: ${showCode(circle.code)}${link ? `\n\n${link}` : ''}`;
}

/** This phone's last 7 days, as counts only. Never food names, calories or weight. */
export function myDays(today = getLocalTodayDate(), profile = getSavedWeightProfile()) {
  const { factsOn } = openLogs(today);
  const goal = Math.round(goalsFrom(profile).water);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, -i);
    const f = factsOn(day);
    return { day, meals: THALI_SLOTS.filter((s) => f.slots.has(s)).length, water_ml: Math.round(f.waterMl), water_goal: goal, steps: Math.round(f.steps) };
  });
}

// ── The copy kept on the phone, so the screen opens at once ──

export function cachedCircles(userId) {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY));
    return c && c.userId === userId && Array.isArray(c.circles) ? c.circles : null;
  } catch { return null; }
}

function remember(userId, circles) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, circles })); } catch { /* storage full: loaded again next time */ }
  window.dispatchEvent(new Event(CIRCLE_EVENT));
}

// ── Server calls ──

export async function loadCircles(userId) {
  const today = getLocalTodayDate();
  const res = await call('circle_overview', { p_from: weekStart(today), p_to: today });
  if (res.data) remember(userId, res.data);
  return res;
}

export const shareMyDays = () => call('share_my_days', { p_days: myDays() });
const sharing = (s) => ({ p_meals: s.meals, p_water: s.water, p_steps: s.steps });
export const createCircle = (name, me, s) => call('create_circle', { p_name: name, p_me: me, ...sharing(s) });
export const previewCircle = (code) => call('preview_circle', { p_code: code });
export const joinCircle = (code, me, s) => call('join_circle', { p_code: code, p_me: me, ...sharing(s) });
export const updateMembership = (id, me, s) => call('update_my_membership', { p_circle: id, p_me: me, ...sharing(s) });
export const leaveCircle = (id) => call('leave_circle', { p_circle: id });
export const editCircle = (id, name, kind, days) => call('edit_circle', { p_circle: id, p_name: name, p_goal_kind: kind, p_goal_days: days });
export const removeMember = (id, user) => call('remove_circle_member', { p_circle: id, p_user: user });
export const renewCode = (id) => call('renew_circle_code', { p_circle: id });
export const sendCheer = (id, to, kind) => call('send_cheer', { p_circle: id, p_to: to, p_kind: kind });

/** Keeps the circles up to date while the app is used: a few seconds after the last change, and only for people in one. */
export function startCircleSync(getUserId) {
  let timer = null;
  let last = '';
  const run = async () => {
    const userId = getUserId();
    if (!userId || !cachedCircles(userId)?.length) return;
    const now = userId + JSON.stringify(myDays());
    if (now === last) return;
    const { error } = await shareMyDays();
    if (!error) last = now;
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(run, 4000); };
  const events = ['wellora:dataUpdated', 'wellora:mealDeleted', 'wellora:movement-updated', 'online'];
  events.forEach((e) => window.addEventListener(e, soon));
  soon();
  return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, soon)); };
}
