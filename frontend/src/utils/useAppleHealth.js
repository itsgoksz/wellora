import { useState, useEffect, useCallback, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { nativeWellora, localFetch } from './api';
import { triggerHaptic } from './haptics';
import { getSavedWeightProfile, saveWeightProfile, recordWeightSample } from './weightLossEngine';
import { healthDay, wrapHealthDay } from './arenaSync';
import { supabase, syncWearableDayToSupabase, fetchWearableDayFromSupabase } from './supabase';

/**
 * Write a logged meal to native Apple HealthKit (100% On-Device & Offline)
 */
export async function saveMealToHealthKit({ calories, protein = 0, carbs = 0, fat = 0, mealName = 'Meal' }) {
  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform && Capacitor.getPlatform() === 'ios') {
    if (nativeWellora?.saveDietaryMeal) {
      console.log(`[HealthKit] Writing meal: ${mealName} (${calories} kcal)`);
      return await nativeWellora.saveDietaryMeal({
        calories: Number(calories) || 0,
        protein: Number(protein) || 0,
        carbs: Number(carbs) || 0,
        fat: Number(fat) || 0,
        mealName: String(mealName)
      });
    }
  }
}

/**
 * Write logged hydration into native Apple HealthKit
 */
export async function saveWaterToHealthKit(volumeMl) {
  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform && Capacitor.getPlatform() === 'ios') {
    if (nativeWellora?.saveDietaryWater) {
      console.log(`[HealthKit] Writing water: ${volumeMl}ml`);
      return await nativeWellora.saveDietaryWater({
        volumeMl: Number(volumeMl) || 0
      });
    }
  }
}

/**
 * Write logged body weight to native Apple HealthKit (100% On-Device & Offline)
 */
export async function saveBodyWeightToHealthKit(weightKg) {
  if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform && Capacitor.getPlatform() === 'ios') {
    if (nativeWellora?.saveBodyWeight) {
      console.log(`[HealthKit] Writing body mass: ${weightKg} kg`);
      return await nativeWellora.saveBodyWeight({
        weightKg: Number(weightKg) || 0
      });
    }
  }
}

/**
 * Connects with Apple HealthKit on iOS Capacitor to pull real Apple Watch metrics,
 * with multi-day historical awareness, local caching, and auto-sync on date switch / foreground.
 */
let androidPermAskedThisLaunch = false;

export function useAppleHealth({ selectedDate, onSyncComplete } = {}) {
  // Local calendar day (toISOString() is UTC and flips the date hours early/late for non-UTC users)
  const _now = new Date();
  const todayStr = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, '0')}-${String(_now.getDate()).padStart(2, '0')}`;
  const effectiveDate = selectedDate || todayStr;
  const isToday = effectiveDate === todayStr;

  const cacheKey = `wellora_wearable_metrics_${effectiveDate}`;

  const [wearable, setWearable] = useState(() => {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch { }
    return null;
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState(null);
  // Cloud (Supabase) upload/download status, so cross-device sync is never silent
  const [cloudStatus, setCloudStatus] = useState(null);
  // Which account this device is actually signed in as (guest vs real) — cross-device sync needs the same one
  const [accountLabel, setAccountLabel] = useState(null);
  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    const label = (session) => {
      const u = session?.user;
      if (!u) return 'Not signed in';
      if (u.is_anonymous) return `Guest session (${u.id.slice(0, 6)})`;
      return `${u.email || u.phone || 'Account'} (${u.id.slice(0, 6)})`;
    };
    supabase.auth.getSession().then(({ data }) => { if (active) setAccountLabel(label(data?.session)); }).catch(() => {});
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { if (active) setAccountLabel(label(session)); });
    return () => { active = false; sub?.subscription?.unsubscribe?.(); };
  }, []);

  // iOS reads HealthKit; Android reads Health Connect. Both return the same metrics shape.
  const isNativeIos = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform && ['ios', 'android'].includes(Capacitor.getPlatform());

  const onSyncCompleteRef = useRef(onSyncComplete);
  useEffect(() => {
    onSyncCompleteRef.current = onSyncComplete;
  }, [onSyncComplete]);

  const inFlightRef = useRef(false);

  const fetchWearableStatus = useCallback(async (targetDate = effectiveDate) => {
    // 1a. wearable_days table (current store)
    if (supabase) {
      const row = await fetchWearableDayFromSupabase(targetDate);
      if (!isNativeIos) {
        setCloudStatus(row
          ? { ok: true, text: 'Loaded from cloud' }
          : { ok: false, text: `No watch data in the cloud for ${targetDate} yet — open Wellora on your phone and tap Sync` });
      }
      if (row && (row.metrics?.steps > 0 || row.metrics?.active_calories > 0 || row.metrics?.workouts?.length > 0)) {
        setWearable(row);
        try { localStorage.setItem(`wellora_wearable_metrics_${targetDate}`, JSON.stringify(row)); } catch { }
        return;
      }
    }

    // 1b. Legacy: Supabase user_metadata
    if (supabase) {
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const remote = userRes?.user?.user_metadata?.wellora_wearables?.[targetDate];
        if (remote && (remote.metrics?.steps > 0 || remote.metrics?.active_calories > 0 || remote.metrics?.workouts?.length > 0)) {
          setWearable(remote);
          try {
            localStorage.setItem(`wellora_wearable_metrics_${targetDate}`, JSON.stringify(remote));
          } catch { }
          return;
        }
      } catch { }
    }

    // 2. Fallback to local FastAPI backend only if it actually has non-empty metrics
    try {
      const qDate = targetDate ? `?date_str=${targetDate}` : '';
      const res = await localFetch(`/api/wearables/status/1${qDate}`, {
        signal: AbortSignal.timeout(3000)
      });
      if (res.ok) {
        const data = await res.json();
        const hasRealData = (data?.metrics?.steps || 0) > 0
          || (data?.metrics?.active_calories || 0) > 0
          || (data?.metrics?.workouts?.length || 0) > 0;
        if (hasRealData) {
          setWearable(data);
          try {
            localStorage.setItem(`wellora_wearable_metrics_${targetDate}`, JSON.stringify(data));
          } catch { }
        }
      }
    } catch (e) {
      // Quiet fail if backend offline
    }
  }, [effectiveDate, isNativeIos]);

  const syncNow = useCallback(async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsSyncing(true);
    setSyncError(null);
    if (!silent) {
      triggerHaptic('medium');
    }

    try {
      let metricsPayload = null;

      // 1. Query real Apple Watch telemetry via HealthKit for the target date
      if (isNativeIos && nativeWellora?.getTodayWatchMetrics) {
        try {
          // Ask until it is granted (a denied or dismissed prompt used to be the only try, leaving steps at 0 for good),
          // but only once per app launch so the prompt does not nag.
          if (Capacitor.getPlatform() === 'android' && (localStorage.getItem('wellora_hc_granted') !== '1' || localStorage.getItem('wellora_hc_body_asked') !== '1') && !androidPermAskedThisLaunch) {
            androidPermAskedThisLaunch = true;
            const res = await nativeWellora.requestHealthPermissions?.().catch(() => null);
            if (res?.granted) localStorage.setItem('wellora_hc_granted', '1');
            // body fat and lean mass came later: phones that were already connected are asked for them once
            if (res) localStorage.setItem('wellora_hc_body_asked', '1');
          }
          const hkData = await nativeWellora.getTodayWatchMetrics({ date: effectiveDate });

          metricsPayload = healthDay(hkData, effectiveDate);

          // Auto-personalize metabolic plan with Fitdays / Apple Health body composition
          if (hkData.weight_kg || hkData.body_fat_pct || hkData.lean_mass_kg) {
            if (hkData.weight_kg && effectiveDate === todayStr) recordWeightSample(Number(hkData.weight_kg));
            const prof = getSavedWeightProfile();
            const nextWeight = hkData.weight_kg ? Number(hkData.weight_kg) : prof.currentWeightKg;
            const nextFat = hkData.body_fat_pct ?? prof.bodyFatPct ?? null;
            const nextLean = hkData.lean_mass_kg ?? prof.leanMassKg ?? null;
            if (
              nextWeight !== prof.currentWeightKg ||
              nextFat !== prof.bodyFatPct ||
              nextLean !== prof.leanMassKg
            ) {
              saveWeightProfile({
                currentWeightKg: nextWeight,
                bodyFatPct: nextFat,
                leanMassKg: nextLean,
                weightSource: hkData.weight_source || 'Apple Health'
              });
            }
          }
        } catch (nativeErr) {
          console.warn('[Apple Watch] Native HealthKit query note:', nativeErr);
          setSyncError(nativeErr?.message || 'HealthKit authorization note');
        }
      }

      // 2. Reflect metrics in state and persist locally & remotely
      if (metricsPayload) {
        const formattedLocal = wrapHealthDay(metricsPayload, isToday ? new Date().toISOString() : null);
        setWearable(formattedLocal);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(formattedLocal));
        } catch { }

        if (isNativeIos) window.dispatchEvent(new CustomEvent('wellora:healthRead'));

        // Upload to Supabase so Mac Safari / other devices can read it.
        // Primary: `wearable_days` table. Fallback (table not created yet): legacy user_metadata.
        if (isNativeIos && supabase) {
          (async () => {
            const res = await syncWearableDayToSupabase(effectiveDate, formattedLocal);
            if (res.ok) {
              setCloudStatus({ ok: true, text: `Cloud synced ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` });
              // One-time: drop the old blob from user_metadata (it is copied into every auth token).
              try {
                if (!localStorage.getItem('wellora_wearables_meta_cleaned')) {
                  const { error } = await supabase.auth.updateUser({ data: { wellora_wearables: null } });
                  if (!error) localStorage.setItem('wellora_wearables_meta_cleaned', '1');
                }
              } catch { }
              return;
            }
            if (res.error === 'not_signed_in') {
              console.warn('[Apple Watch] Not signed in — Watch data stays on this device.');
              setSyncError('Sign in to sync Watch data to your other devices.');
              setCloudStatus({ ok: false, text: 'Not signed in — Watch data is not reaching your other devices' });
              return;
            }
            if (!res.missingTable) {
              setSyncError(`Cloud upload failed: ${res.error}`);
              setCloudStatus({ ok: false, text: `Cloud upload failed: ${res.error}` });
              return;
            }

            // Legacy fallback: table missing
            try {
              const { data } = await supabase.auth.getUser();
              const user = data?.user;
              if (!user || user.is_anonymous) return;
              const existing = user.user_metadata?.wellora_wearables || {};
              const merged = { ...existing, [effectiveDate]: formattedLocal };
              const trimmed = {};
              Object.keys(merged).sort().slice(-3).forEach((k) => { trimmed[k] = merged[k]; });
              const { error } = await supabase.auth.updateUser({ data: { wellora_wearables: trimmed } });
              if (error) setSyncError(`Cloud upload failed: ${error.message}`);
            } catch (err) {
              setSyncError(`Cloud upload failed: ${err?.message || err}`);
            }
          })();
        }

        try {
          const res = await localFetch(`/api/wearables/sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(metricsPayload),
            signal: AbortSignal.timeout(4000)
          });

          if (res.ok) {
            const synced = await res.json();
            if (!silent) {
              triggerHaptic('success');
            }
            onSyncCompleteRef.current?.(synced);
          }
        } catch {
          // Local state already updated
        }
      } else if (!isNativeIos) {
        // Desktop browser preview: fetch status for target date
        await fetchWearableStatus(effectiveDate);
        if (!silent) {
          setSyncError('Live watch sync (Apple Health or Health Connect) runs in the Wellora app on your phone.');
        }
      }
    } catch (e) {
      console.error('[Apple Watch] Sync failed:', e);
      setSyncError(e.message || 'Sync failed');
    } finally {
      inFlightRef.current = false;
      setIsSyncing(false);
    }
  }, [isNativeIos, effectiveDate, isToday, cacheKey, fetchWearableStatus]);

  const syncNowRef = useRef(syncNow);
  syncNowRef.current = syncNow;

  // React to effectiveDate changing
  useEffect(() => {
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        setWearable(JSON.parse(cached));
      } else {
        // Clear metrics when navigating to a past date without cached data
        if (!isToday) {
          setWearable(prev => ({
            is_connected: Boolean(prev?.is_connected),
            device_name: prev?.device_name || 'Apple Health',
            device_model: prev?.device_model || 'Apple Health',
            is_apple_watch: Boolean(prev?.is_apple_watch),
            source: prev?.source || 'apple_health',
            last_synced: null,
            metrics: {
              steps: 0,
              active_calories: 0.0,
              resting_heart_rate: null,
              current_heart_rate: null,
              sleep_hours: null,
              hrv_ms: null,
              distance_km: 0.0
            }
          }));
        }
      }
    } catch { }

    // Auto-sync for the selected date
    syncNow(true);
  }, [effectiveDate]);

  // Foreground sync listener
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncNowRef.current?.(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    if (!isNativeIos) window.addEventListener('focus', handleVisibility);
    // Web/desktop has no HealthKit: pull what the phone uploaded, only while the tab is visible.
    const poll = !isNativeIos
      ? setInterval(() => { if (document.visibilityState === 'visible') syncNowRef.current?.(true); }, 60000)
      : null;
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (!isNativeIos) window.removeEventListener('focus', handleVisibility);
      if (poll) clearInterval(poll);
    };
  }, [isNativeIos]);

  const disconnect = useCallback(async () => {
    triggerHaptic('light');
    try {
      const res = await localFetch(`/api/wearables/disconnect/1`, {
        method: 'POST'
      });
      if (res.ok) {
        await fetchWearableStatus(effectiveDate);
        if (onSyncComplete) onSyncComplete();
      }
    } catch (e) {
      console.error('[Apple Watch] Disconnect failed:', e);
    }
  }, [effectiveDate, fetchWearableStatus, onSyncComplete]);

  return {
    wearable,
    isSyncing,
    syncError,
    isNativeIos,
    cloudStatus,
    accountLabel,
    syncNow,
    disconnect,
    refreshStatus: () => fetchWearableStatus(effectiveDate)
  };
}
