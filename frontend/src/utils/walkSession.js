import { useCallback, useEffect, useRef, useState } from 'react';
import { estimateFromSteps } from './phonePedometer';

/**
 * Walk tracking: the numbers behind the Walk tab and the live link to the treat card.
 * Pure helpers (summarise, projectUnlock, fitToPlan, weekMarks, usualWalkHour) take plain data so they can be tested;
 * useWalkSession is the small state machine around the phone's step counter (and watch steps when there are any).
 */

const ACTIVE_KEY = 'wellora_walk_active';
const IDLE_AFTER_MS = 20000;

// ── Pure helpers ──

/** Distance, burn, pace and cadence for a walk. Everything is derived from steps and moving time. */
export function summarise({ steps = 0, movingSec = 0 }) {
  const est = estimateFromSteps(steps, movingSec);
  const km = est.distanceKm;
  const paceMinPerKm = km > 0.05 ? movingSec / 60 / km : 0;
  const cadence = movingSec > 5 ? Math.round((steps / movingSec) * 60) : 0;
  return { steps, distanceKm: km, kcal: est.activeKcal, paceMinPerKm, cadence, movingSec };
}

export function formatPace(minPerKm) {
  if (!minPerKm || !Number.isFinite(minPerKm) || minPerKm > 40) return '--';
  const m = Math.floor(minPerKm);
  const s = Math.round((minPerKm - m) * 60);
  return `${m}:${String(s === 60 ? 0 : s).padStart(2, '0')}`;
}

export function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

/** A coarse label for how hard the walk is, from cadence (steps per minute). */
export function intensityOf(cadence) {
  if (cadence >= 130) return { label: 'Brisk', note: 'Moderate to vigorous' };
  if (cadence >= 100) return { label: 'Purposeful', note: 'Moderate: good for your heart' };
  if (cadence >= 60) return { label: 'Easy', note: 'Light activity' };
  return { label: 'Slow', note: 'Light activity' };
}

/**
 * What the remaining kcal means in real walking terms: steps, kilometres and minutes. Uses the same rate the treat bank
 * earns at (your watch's burn per step when there is one, otherwise 0.04 kcal per step), your own stride length, and
 * the cadence you actually walk at (median of recent walks, else 100 steps a minute).
 */
export function walkEquivalent({ remainingKcal, activeBurn = 0, steps = 0, strideM = 0.7, recentCadences = [] }) {
  if (remainingKcal <= 0) return { steps: 0, km: 0, mins: 0, cadence: 100 };
  const measured = activeBurn > 0 && steps >= 300 ? activeBurn / steps : 0.04;
  const kcalPerStep = Math.min(0.08, Math.max(0.02, measured));
  const good = recentCadences.filter((c) => c >= 70 && c <= 180).sort((a, b) => a - b);
  const cadence = good.length >= 2 ? good[Math.floor(good.length / 2)] : 100;
  const needSteps = Math.ceil(remainingKcal / kcalPerStep);
  return { steps: needSteps, km: Math.round(((needSteps * strideM) / 1000) * 10) / 10, mins: Math.max(1, Math.ceil(needSteps / cadence)), cadence };
}

/** The hour you usually start a walk, from past sessions (median of the last 14 days). Null when there is no history. */
export function usualWalkHour(sessionsByDate, todayStr) {
  const hours = [];
  const t = new Date(`${todayStr}T00:00:00`);
  for (let i = 1; i <= 14; i += 1) {
    const d = new Date(t); d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (const s of sessionsByDate?.[key] || []) {
      const st = new Date(s.startedAt);
      if (!Number.isNaN(st.getTime())) hours.push(st.getHours() + st.getMinutes() / 60);
    }
  }
  if (hours.length < 2) return null;
  hours.sort((a, b) => a - b);
  return hours[Math.floor(hours.length / 2)];
}

const clock = (hoursFloat) => {
  const h = Math.floor(hoursFloat) % 24;
  const m = Math.round((hoursFloat - Math.floor(hoursFloat)) * 60) % 60;
  const ap = h >= 12 ? 'pm' : 'am';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`;
};

/** "On pace" hint: when would the treat unlock if you walk now, or at your usual time? */
export function projectUnlock({ remainingKcal, walkMins, nowHour, usualHour }) {
  if (remainingKcal <= 0) return { tone: 'ready', text: 'Unlocked. Claim it whenever you like.' };
  if (nowHour >= 22 || nowHour < 4) return { tone: 'later', text: 'Late for a walk. It will keep for tomorrow.' };
  const useUsual = usualHour != null && usualHour > nowHour + 0.25 && usualHour < 22;
  const startAt = useUsual ? usualHour : nowHour;
  const endAt = startAt + walkMins / 60;
  if (endAt >= 23.5) return { tone: 'later', text: `${walkMins} min is a lot this late. Aim for a shorter walk now and finish tomorrow.` };
  return useUsual
    ? { tone: 'pace', text: `You usually walk around ${clock(usualHour)}. A ${walkMins}-min walk then unlocks it by ${clock(endAt)}.` }
    : { tone: 'pace', text: `Walk now and you will unlock it by ${clock(endAt)}.` };
}

/** Does the treat fit today's food budget? Suggests a half portion when it does not. */
export function fitToPlan({ treatKcal, goal, eaten }) {
  if (!goal || goal <= 0) return null;
  const left = Math.round(goal - eaten);
  const after = left - treatKcal;
  if (after >= 0) return { fits: true, text: `Fits today: ${treatKcal} kcal leaves ${after} kcal for the rest of your day.` };
  const half = Math.round(treatKcal / 2);
  if (left - half >= 0) return { fits: false, text: `${treatKcal} kcal is ${-after} kcal over today's budget. A half portion (${half} kcal) fits.` };
  return { fits: false, text: left > 0 ? `You have ${left} kcal left today, so this would put you ${-after} kcal over.` : `You have already reached today's budget, so this would add ${treatKcal} kcal on top.` };
}

/** Seven small marks for the week: walked (a session or steps goal) and treat claimed. */
export function weekMarks({ state, todayStr, stepsByDate = {} }) {
  const t = new Date(`${todayStr}T00:00:00`);
  const out = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(t); d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const sessions = state?.walkSessionsByDate?.[key] || [];
    const minutes = Math.round(sessions.reduce((a, s) => a + (s.movingSec || 0), 0) / 60);
    const walked = minutes >= 5 || (stepsByDate[key] || 0) >= 6000 || Boolean(state?.shatapavaliByDate?.[key]?.lunch?.done || state?.shatapavaliByDate?.[key]?.dinner?.done);
    const claimed = (state?.claimedByDate?.[key] || []).length > 0;
    out.push({ date: key, label: ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()], walked, claimed, minutes, isToday: i === 0 });
  }
  return out;
}

export function readPhoneSteps(dateStr) {
  try { return JSON.parse(localStorage.getItem(`wellora_phone_steps_${dateStr}`))?.steps || 0; } catch { return 0; }
}

// ── The live session ──

const idleState = { status: 'idle', goalSec: 600, accMs: 0, segStartMs: 0, stepsAcc: 0, segStartSteps: 0, watchBase: 0, idleMs: 0, startedAt: null };

function loadActive() {
  try {
    const s = JSON.parse(localStorage.getItem(ACTIVE_KEY));
    if (s && (s.status === 'running' || s.status === 'paused')) return { ...idleState, ...s };
  } catch { /* none */ }
  return idleState;
}

/**
 * @param pedSteps  today's steps from the phone's counter
 * @param watchSteps today's steps from a watch / Health sync (0 when there is none)
 * @param sensor    true when the phone's step sensor is on (so "no steps for 20 s" means you stopped)
 */
export function useWalkSession({ pedSteps, watchSteps = 0, sensor = false }) {
  const [s, setS] = useState(loadActive);
  const [now, setNow] = useState(() => Date.now());
  const [cadence, setCadence] = useState(0);
  const lastStep = useRef({ steps: pedSteps, at: 0 });
  const [idle, setIdle] = useState(false);
  const samples = useRef([]);
  const latest = useRef({ pedSteps, watchSteps });

  useEffect(() => { latest.current = { pedSteps, watchSteps }; if (pedSteps !== lastStep.current.steps) lastStep.current = { steps: pedSteps, at: Date.now() }; }, [pedSteps, watchSteps]);
  useEffect(() => {
    try {
      if (s.status === 'idle') localStorage.removeItem(ACTIVE_KEY); else localStorage.setItem(ACTIVE_KEY, JSON.stringify(s));
    } catch { /* ignore */ }
  }, [s]);

  const running = s.status === 'running';
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const { pedSteps: ps } = latest.current;
      samples.current = [...samples.current.filter((x) => t - x.t < 30000), { t, steps: ps }];
      const first = samples.current[0];
      const span = (t - first.t) / 1000;
      setCadence(span >= 8 ? Math.round(((ps - first.steps) / span) * 60) : 0);
      const isIdle = sensor && t - lastStep.current.at > IDLE_AFTER_MS;
      setIdle(isIdle);
      if (isIdle) setS((p) => ({ ...p, idleMs: p.idleMs + 1000 }));
    }, 1000);
    return () => clearInterval(id);
  }, [running, sensor]);

  // Keep the screen on while walking, like any tracker
  useEffect(() => {
    if (!running || !navigator.wakeLock) return undefined;
    let lock = null;
    navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch(() => {});
    return () => { try { lock?.release(); } catch { /* ignore */ } };
  }, [running]);

  const start = useCallback((goalSec = 600) => {
    const t = Date.now();
    samples.current = [];
    lastStep.current = { steps: latest.current.pedSteps, at: t };
    setNow(t); setCadence(0); setIdle(false);
    setS({ ...idleState, status: 'running', goalSec, segStartMs: t, segStartSteps: latest.current.pedSteps, watchBase: latest.current.watchSteps, startedAt: new Date(t).toISOString() });
  }, []);

  const pause = useCallback(() => setS((p) => {
    if (p.status !== 'running') return p;
    const t = Date.now();
    return { ...p, status: 'paused', accMs: p.accMs + (t - p.segStartMs), stepsAcc: p.stepsAcc + Math.max(0, latest.current.pedSteps - p.segStartSteps), segStartMs: 0 };
  }), []);

  const resume = useCallback(() => setS((p) => {
    if (p.status !== 'paused') return p;
    const t = Date.now();
    lastStep.current = { steps: latest.current.pedSteps, at: t };
    setIdle(false);
    return { ...p, status: 'running', segStartMs: t, segStartSteps: latest.current.pedSteps };
  }), []);

  const reset = useCallback(() => { samples.current = []; setCadence(0); setS(idleState); }, []);

  // Derived live numbers
  const elapsedMs = s.accMs + (running ? Math.max(0, now - s.segStartMs) : 0);
  const movingMs = Math.max(0, elapsedMs - s.idleMs);
  const phoneSteps = s.stepsAcc + (running ? Math.max(0, pedSteps - s.segStartSteps) : 0);
  const watchDelta = watchSteps > 0 && s.status !== 'idle' ? Math.max(0, watchSteps - s.watchBase) : 0;
  const steps = Math.max(phoneSteps, watchDelta);
  const sum = summarise({ steps, movingSec: movingMs / 1000 });

  /** Snapshot for saving. Call before reset(). */
  const snapshot = () => ({
    id: `walk_${s.startedAt || Date.now()}`,
    startedAt: s.startedAt,
    goalSec: s.goalSec,
    elapsedSec: Math.round(elapsedMs / 1000),
    ...sum,
    movingSec: Math.round(movingMs / 1000),
    source: watchDelta > phoneSteps ? 'watch' : sensor ? 'phone' : 'timer',
  });

  return { status: s.status, goalSec: s.goalSec, idle: running && idle, elapsedSec: elapsedMs / 1000, movingSec: movingMs / 1000, steps, cadence, ...sum, start, pause, resume, reset, snapshot };
}
