import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { getSavedWeightProfile } from './weightLossEngine';
import { nativeWellora } from './api';

// A step counter that uses only the phone's motion sensor, for people without a watch.
// It counts while Wellora is open. All-day counting comes from Apple Health / Health Connect, which already include the
// phone's own steps, so this is the fallback for the browser and for phones where those stores are not connected.

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const storeKey = (day) => `wellora_phone_steps_${day}`;

function load(day) {
  try { return JSON.parse(localStorage.getItem(storeKey(day))) || { steps: 0, activeSec: 0 }; } catch { return { steps: 0, activeSec: 0 }; }
}

/** Distance, burn and active minutes estimated from a step count and the saved height and weight. */
export function estimateFromSteps(steps, activeSec = 0) {
  let heightCm = 170; let weightKg = 70;
  try { const p = getSavedWeightProfile(); heightCm = Number(p.heightCm) || 170; weightKg = Number(p.currentWeightKg) || 70; } catch { /* defaults */ }
  const strideM = (heightCm * 0.415) / 100;
  const distanceKm = (steps * strideM) / 1000;
  const activeKcal = distanceKm * weightKg * 0.5; // walking burns about 0.5 kcal per kg per km above resting
  return { distanceKm: Math.round(distanceKm * 100) / 100, activeKcal: Math.round(activeKcal), activeMin: Math.round(activeSec / 60) };
}

/** On an Android phone the app uses the hardware step counter: it works on every Android version and counts with the app closed. */
const nativeSteps = () => (typeof Capacitor !== 'undefined' && Capacitor.getPlatform?.() === 'android' && nativeWellora?.getPhoneSteps ? nativeWellora : null);

export function pedometerSupported() {
  if (nativeSteps()) return true;
  // Laptops and desktops expose DeviceMotionEvent too but have nothing to walk with: require a touch device
  return typeof window !== 'undefined' && 'DeviceMotionEvent' in window && window.isSecureContext !== false && (navigator.maxTouchPoints || 0) > 0;
}

/**
 * permission: 'unsupported' | 'prompt' | 'granted' | 'denied'. On iOS the prompt has to come from a tap, so call start()
 * from a button. Elsewhere it starts by itself when `enabled`.
 */
export function usePhonePedometer({ enabled = true, day } = {}) {
  const today = day || dayKey();
  const isToday = today === dayKey();
  const [permission, setPermission] = useState(() => {
    if (!pedometerSupported()) return 'unsupported';
    if (nativeSteps()) return 'prompt'; // settled by the first check of the native permission below
    return typeof window.DeviceMotionEvent.requestPermission === 'function' ? (localStorage.getItem('wellora_motion_ok') === '1' ? 'granted' : 'prompt') : 'granted';
  });
  const [store, setStore] = useState(() => ({ day: today, ...load(today) }));
  const data = store.day === today ? store : { ...load(today) };
  const [live, setLive] = useState(false);
  const stateRef = useRef({ steps: 0, activeSec: 0 });

  const start = useCallback(async () => {
    if (!pedometerSupported()) return 'unsupported';
    const native = nativeSteps();
    if (native) {
      try {
        const res = await native.requestActivityPermission();
        if (res?.supported === false) { setPermission('unsupported'); return 'unsupported'; }
        setPermission(res?.granted ? 'granted' : 'denied');
        return res?.granted ? 'granted' : 'denied';
      } catch { setPermission('denied'); return 'denied'; }
    }
    const DM = window.DeviceMotionEvent;
    if (typeof DM.requestPermission === 'function') {
      try {
        const res = await DM.requestPermission();
        if (res !== 'granted') { setPermission('denied'); return 'denied'; }
        localStorage.setItem('wellora_motion_ok', '1');
      } catch { setPermission('denied'); return 'denied'; }
    }
    setPermission('granted');
    return 'granted';
  }, []);

  // Android: ask the phone's step counter. The total is for the whole day, even the hours Wellora was closed.
  useEffect(() => {
    const native = nativeSteps();
    if (!native || !enabled || !isToday) return undefined;
    let alive = true; let prev = -1;
    const poll = async () => {
      try {
        const r = await native.getPhoneSteps({ date: today });
        if (!alive) return;
        if (r.supported === false) { setPermission('unsupported'); return; }
        if (!r.granted) { setPermission((p) => (p === 'denied' ? p : 'prompt')); return; }
        setPermission('granted');
        const steps = Math.max(0, Math.round(r.steps || 0));
        const moving = prev >= 0 && steps > prev;
        prev = steps;
        setLive(moving);
        const snap = { steps, activeSec: Math.round(steps * 0.6) }; // about 100 steps a minute of walking
        try { localStorage.setItem(storeKey(today), JSON.stringify(snap)); } catch { /* ignore */ }
        setStore({ day: today, ...snap });
        window.dispatchEvent(new Event('wellora:phone-steps'));
      } catch { /* sensor unavailable: leave the last count */ }
    };
    poll();
    const t = setInterval(poll, 2000);
    const onVis = () => { if (document.visibilityState === 'visible') poll(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [enabled, isToday, today]);

  useEffect(() => {
    if (nativeSteps()) return undefined;
    if (!enabled || !isToday || permission !== 'granted') return undefined;
    // Peak detection on the smoothed acceleration magnitude. A step needs a clear peak, 280 ms to 1.2 s after the last
    // one; the first few steps of a walk are held back so a stray shake does not count.
    stateRef.current = { ...load(today) };
    let gEst = 9.81; let smooth = 0; let last = 0; let streak = 0; let lastTick = performance.now(); let saveT = 0; let dirty = false;
    const persist = () => {
      dirty = false;
      const snap = { steps: stateRef.current.steps, activeSec: Math.round(stateRef.current.activeSec) };
      try { localStorage.setItem(storeKey(today), JSON.stringify(snap)); } catch { /* ignore */ }
      setStore({ day: today, ...snap });
      window.dispatchEvent(new Event('wellora:phone-steps'));
    };
    const onMotion = (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      const now = performance.now();
      const mag = Math.hypot(a.x, a.y, a.z);
      gEst += (mag - gEst) * 0.02;
      smooth += ((mag - gEst) - smooth) * 0.35;
      const gap = now - last;
      if (smooth > 1.0 && gap > 280) {
        if (gap > 1200) streak = 0;
        last = now; streak += 1;
        const add = streak === 4 ? 4 : streak > 4 ? 1 : 0;
        if (add > 0) {
          stateRef.current.steps += add;
          stateRef.current.activeSec += Math.min(2, (now - lastTick) / 1000);
          lastTick = now;
          setLive(true);
          dirty = true;
          if (now - saveT > 700) { saveT = now; persist(); }
        }
      } else if (gap > 1200) {
        // Stopped: write out the last few steps right away so a walk that ends is never short
        if (dirty) persist();
        if (gap > 2500) { setLive(false); lastTick = now; }
      }
    };
    window.addEventListener('devicemotion', onMotion, true);
    const flush = () => {
      const snap = { steps: stateRef.current.steps, activeSec: Math.round(stateRef.current.activeSec) };
      try { localStorage.setItem(storeKey(today), JSON.stringify(snap)); } catch { /* ignore */ }
      setStore({ day: today, ...snap });
    };
    const t = setInterval(flush, 15000);
    document.addEventListener('visibilitychange', flush);
    return () => { window.removeEventListener('devicemotion', onMotion, true); clearInterval(t); document.removeEventListener('visibilitychange', flush); flush(); };
  }, [enabled, isToday, permission, today]);

  const est = estimateFromSteps(data.steps, data.activeSec);
  return { permission, start, steps: data.steps, live, ...est };
}
