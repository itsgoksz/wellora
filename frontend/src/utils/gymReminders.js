import { Capacitor } from '@capacitor/core';
import { getLocalTodayDate } from './offlineStore';
import { loadMovementState } from './movementEngine';
import { DEFAULT_PLAN, GYM_REMINDER_IDS, gymSummary, loadTrainingDays, planGymReminders } from './gymEngine';

let last = null;
let queue = Promise.resolve();

/** Plans the coming week's gym reminders again. Asks for permission only when `ask` is set, on a tap. */
export function refreshGymReminders({ ask = false } = {}) {
  if (!Capacitor.isNativePlatform()) return Promise.resolve({ ok: true, reason: 'web' });
  // one at a time: overlapping cancel-then-schedule runs could leave a stale reminder behind
  queue = queue.catch(() => {}).then(async () => {
    const today = getLocalTodayDate();
    const state = loadMovementState();
    const plan = { ...DEFAULT_PLAN, ...state.gymPlan };
    const list = planGymReminders({ plan, intents: state.gymIntentByDate, gym: gymSummary({ days: loadTrainingDays(today), plan, today }) });
    const sig = JSON.stringify(list);
    if (sig === last) return { ok: true };
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: GYM_REMINDER_IDS.map((id) => ({ id })) }).catch(() => {});
    if (list.length) {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted' && ask) perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') return { ok: false, reason: 'denied' };
      await LocalNotifications.schedule({ notifications: list.map((r) => ({ id: r.id, title: r.title, body: r.body, schedule: { at: r.at, allowWhileIdle: true }, extra: { open: 'gym' } })) });
    }
    last = sig;
    return { ok: true };
  });
  return queue;
}
