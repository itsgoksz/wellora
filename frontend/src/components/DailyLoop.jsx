import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { useStore } from '../store/useStore';
import { getLocalTodayDate, getOfflineMeals } from '../utils/offlineStore';
import { slotFromLink } from '../utils/dailyLoop';
import { slotOf } from '../utils/mealSlots';
import { logUsual, refreshMealsWidget, refreshReminders } from '../utils/retention';
import { refreshGymReminders } from '../utils/gymReminders';
import { track } from '../utils/telemetry';

/** Keeps reminders and the widget in step with the log, and opens the right place when one of them is tapped. */
export default function DailyLoop() {
  // The router hands out a new navigate on every page change. The listeners below must not follow it: a tap that launched
  // the app is delivered exactly once, and is lost if they are being swapped at that moment.
  const routerNavigate = useNavigate();
  const nav = useRef(routerNavigate);
  useEffect(() => { nav.current = routerNavigate; }, [routerNavigate]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let timer;
    const refresh = () => { clearTimeout(timer); refreshReminders().catch(() => {}); refreshMealsWidget().catch(() => {}); refreshGymReminders().catch(() => {}); };
    const later = () => { clearTimeout(timer); timer = setTimeout(refresh, 400); }; // a sync fires many updates in a row
    const onVisibility = () => refresh(); // leaving: plan before the app is suspended. Coming back: it may be a new day.
    refresh();
    window.addEventListener('wellora:dataUpdated', later);
    document.addEventListener('visibilitychange', onVisibility);
    return () => { clearTimeout(timer); window.removeEventListener('wellora:dataUpdated', later); document.removeEventListener('visibilitychange', onVisibility); };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let alive = true;
    const navigate = (...args) => nav.current(...args);
    const handles = [];
    const keep = (p) => p.then((h) => { if (alive) handles.push(h); else h.remove(); }).catch(() => {});

    // Search keeps the slot it was opened with, so a new key makes it start again on the asked-for meal
    const openLog = (slot) => navigate('/search', { state: { slot: slot || undefined, at: Date.now() } });

    const onLink = (url) => {
      const slot = slotFromLink(url);
      if (slot === null) return;
      track('widget_opened');
      useStore.getState().setSelectedDate(getLocalTodayDate());
      openLog(slot);
    };
    keep(CapApp.addListener('appUrlOpen', ({ url }) => onLink(url)));
    // only the first load is a launch from the link; a page reload must not jump to Search again
    if (!sessionStorage.getItem('wellora_launch_link')) {
      sessionStorage.setItem('wellora_launch_link', '1');
      CapApp.getLaunchUrl().then((r) => { if (alive && r?.url) onLink(r.url); }).catch(() => {});
    }

    keep(import('@capacitor/local-notifications').then(({ LocalNotifications }) =>
      LocalNotifications.addListener('localNotificationActionPerformed', async ({ actionId, notification }) => {
        const { slot, date, usual, open } = notification?.extra || {};
        if (open === 'gym') { navigate('/arena'); return; }
        if (!slot || !date) { navigate('/dashboard'); return; }
        track('reminder_opened', { action: actionId });
        useStore.getState().setSelectedDate(date); // last night's reminder tapped this morning still belongs to last night
        const already = getOfflineMeals(date).some((m) => slotOf(m) === slot);
        if (already) { navigate('/dashboard'); return; }
        if (actionId === 'log' && usual?.length) {
          navigate('/dashboard');
          await logUsual(usual, slot, date);
          return;
        }
        openLog(slot);
      })));

    return () => { alive = false; handles.forEach((h) => h.remove()); };
  }, []);

  return null;
}
