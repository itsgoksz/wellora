import { flushLabelShares } from './utils/labelShare';
import { flushMissedSearches } from './utils/missedSearches';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import Navbar from './components/Navbar';
import LogToast from './components/LogToast';
import DailyLoop from './components/DailyLoop';
import BottomTabBar from './components/BottomTabBar';
import AmbientBackground from './components/AmbientBackground';
import OnboardingFlow from './components/OnboardingFlow';
const Landing = lazy(() => import('./pages/Landing'));
import Dashboard from './pages/Dashboard';
const Chat = lazy(() => import('./pages/Chat'));
const Arena = lazy(() => import('./pages/Arena'));
const Circle = lazy(() => import('./pages/Circle'));
const Search = lazy(() => import('./pages/Search'));
const Settings = lazy(() => import('./pages/Settings'));
const Legal = lazy(() => import('./pages/Legal'));
import { startCircleSync } from './utils/circle';
import SmoothScroll from './components/SmoothScroll';
import { useStore } from './store/useStore';
import { getLocalTodayDate } from './utils/offlineStore';
import { getCurrentSession, subscribeAuthState, fetchProfileFromSupabase, syncBodyMetricsToSupabase, supabase } from './utils/supabase';
import { saveWeightProfile, getSavedWeightProfile } from './utils/weightLossEngine';
import { loadMovementState, saveMovementState, recomputeRealStreak } from './utils/movementEngine';

function DashboardWithCompanion() {
  const location = useLocation();
  const isChat = location.pathname === '/chat';

  return (
    <div className="relative w-full">
      <div
        aria-hidden={isChat}
        className={isChat ? 'cc-paused' : undefined}
        style={isChat ? { pointerEvents: 'none', userSelect: 'none' } : undefined}
      >
        <Dashboard />
      </div>

      {isChat && <Suspense fallback={null}><Chat /></Suspense>}
    </div>
  );
}

function AppContent() {
  const location = useLocation();
  const hasCompletedOnboarding = useStore((s) => s.hasCompletedOnboarding);
  const completeOnboarding = useStore((s) => s.completeOnboarding);
  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform && Capacitor.isNativePlatform();
  const isLandingRoute = location.pathname === '/' && !isNative;

  return (
    <>
      <Navbar />

      <main className="relative z-0 pt-[calc(var(--sai-top)+0.75rem)] md:pt-28 pb-[calc(var(--sai-bottom)+5rem)] md:pb-20 px-3.5 md:px-6 mx-auto max-w-7xl">
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={isNative ? <Navigate to="/dashboard" replace /> : <Landing />} />
          <Route path="/dashboard" element={<DashboardWithCompanion />} />
          <Route path="/chat" element={<DashboardWithCompanion />} />
          <Route path="/arena" element={<Arena />} />
          <Route path="/circle" element={<Circle />} />
          <Route path="/search" element={<Search />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/legal/:doc" element={<Legal />} />
        </Routes>
        </Suspense>
      </main>

      <BottomTabBar />
      <LogToast />
      <DailyLoop />

      {/* Show Auth + 4-Step Onboarding for first-time app users */}
      {!isLandingRoute && !hasCompletedOnboarding && (
        <OnboardingFlow onComplete={completeOnboarding} />
      )}
    </>
  );
}

function App() {
  const theme = useStore((s) => s.theme);
  const setAuthSession = useStore((s) => s.setAuthSession);
  const completeOnboarding = useStore((s) => s.completeOnboarding);

  // Roll the selected day forward when the calendar day changes while the app/tab stays open
  // (otherwise a tab loaded yesterday stays on yesterday and never shows today's synced data).
  useEffect(() => {
    let lastToday = getLocalTodayDate();
    const rollover = () => {
      const now = getLocalTodayDate();
      if (now === lastToday) return;
      const { selectedDate, setSelectedDate } = useStore.getState();
      if (!selectedDate || selectedDate === lastToday) setSelectedDate(now);
      lastToday = now;
    };
    const onVisible = () => { if (document.visibilityState === 'visible') { rollover(); flushLabelShares(); } };
    flushLabelShares();
    flushMissedSearches();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', rollover);
    const timer = setInterval(() => { if (!document.hidden) rollover(); }, 60000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', rollover);
      clearInterval(timer);
    };
  }, []);

  useEffect(() => startCircleSync(() => { const u = useStore.getState().authSession?.user; return u && !u.is_anonymous ? u.id : null; }), []);

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    // Android: status and navigation bar icons follow the app theme (dark icons on light, light icons on dark)
    if (Capacitor.getPlatform?.() === 'android') {
      try { registerPlugin('SystemBars').setStyle({ style: theme === 'light' ? 'LIGHT' : 'DARK' }).catch(() => {}); } catch { /* ignore */ }
    }
  }, [theme]);

  useEffect(() => {
    let active = true;

    const hydrateSession = async (session) => {
      if (!active) return;
      setAuthSession(session);
      if (session?.user?.id) {
        let activeUser = session.user;
        try {
          const { data: freshUserRes } = await supabase.auth.getUser();
          if (freshUserRes?.user) activeUser = freshUserRes.user;
        } catch {}

        const remoteProfile = await fetchProfileFromSupabase(activeUser.id);
        if (remoteProfile && active) {
          const local = getSavedWeightProfile();
          // Only take the cloud copy when this device has no profile yet, or the cloud copy is clearly newer
          // (edited on another device). Otherwise our own just-synced edits would be reverted on every launch.
          const remoteTime = Date.parse(remoteProfile.updated_at || '') || 0;
          const localTime = Date.parse(local.updatedAt || '') || 0;
          const cloudIsNewer = remoteTime - localTime > 60 * 1000;
          if (!local.isInitialized || (remoteProfile.onboarding_completed && cloudIsNewer)) {
            saveWeightProfile({
              gender: remoteProfile.gender,
              age: remoteProfile.age,
              heightCm: Number(remoteProfile.height_cm),
              currentWeightKg: Number(remoteProfile.current_weight_kg),
              startingWeightKg: Number(remoteProfile.starting_weight_kg),
              targetWeightKg: Number(remoteProfile.target_weight_kg),
              activityLevel: remoteProfile.activity_level,
              weeklyPaceKg: Number(remoteProfile.weekly_pace_kg),
              goalType: remoteProfile.goal_type || 'lose_fat',
              dietPreference: remoteProfile.diet_preference || 'veg',
            });
            if (remoteProfile.onboarding_completed) {
              completeOnboarding();
            }
          }
        }

        // Body fat / lean mass / calibrated offset set on another device (e.g. from Apple Health on the phone) change
        // the calorie budget, so take them when they are newer than ours. Otherwise phone and laptop disagree.
        const remoteBody = activeUser.user_metadata?.wellora_body;
        if (remoteBody?.at && active) {
          const local = getSavedWeightProfile();
          if (local.isInitialized && Date.parse(remoteBody.at) - (Date.parse(local.bodyMetricsAt || '') || 0) > 1000) {
            saveWeightProfile({
              bodyFatPct: remoteBody.bodyFatPct ?? null,
              leanMassKg: remoteBody.leanMassKg ?? null,
              maintenanceOffsetKcal: remoteBody.maintenanceOffsetKcal ?? 0,
              calibratedAt: remoteBody.calibratedAt || undefined,
              bodyMetricsAt: remoteBody.at,
            });
            window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
          } else if (local.isInitialized && (local.bodyFatPct || local.leanMassKg || local.maintenanceOffsetKcal) && (!remoteBody?.at || Date.parse(local.bodyMetricsAt || '') - Date.parse(remoteBody.at) > 1000 || !local.bodyMetricsAt)) {
            // this device has the newer (or the only) copy: publish it so the other devices match
            const at = local.bodyMetricsAt || new Date().toISOString();
            if (!local.bodyMetricsAt) saveWeightProfile({ bodyMetricsAt: at });
            syncBodyMetricsToSupabase({ bodyFatPct: local.bodyFatPct ?? null, leanMassKg: local.leanMassKg ?? null, maintenanceOffsetKcal: local.maintenanceOffsetKcal ?? 0, calibratedAt: local.calibratedAt || null, at });
          }
        } else if (active) {
          const local = getSavedWeightProfile();
          if (local.isInitialized && (local.bodyFatPct || local.leanMassKg || local.maintenanceOffsetKcal)) {
            const at = local.bodyMetricsAt || new Date().toISOString();
            if (!local.bodyMetricsAt) saveWeightProfile({ bodyMetricsAt: at });
            syncBodyMetricsToSupabase({ bodyFatPct: local.bodyFatPct ?? null, leanMassKg: local.leanMassKg ?? null, maintenanceOffsetKcal: local.maintenanceOffsetKcal ?? 0, calibratedAt: local.calibratedAt || null, at });
          }
        }

        // Hydrate cross-device Arena / Movement state from fresh user_metadata
        const remoteMovement = activeUser.user_metadata?.wellora_movement;
        if (remoteMovement && typeof remoteMovement === 'object') {
          const localMov = loadMovementState();
          const mergedMov = {
            ...localMov,
            ...remoteMovement,
            claimedByDate: { ...(localMov.claimedByDate || {}), ...(remoteMovement.claimedByDate || {}) },
            shatapavaliByDate: { ...(localMov.shatapavaliByDate || {}), ...(remoteMovement.shatapavaliByDate || {}) },
            gymSessionsByDate: { ...(localMov.gymSessionsByDate || {}), ...(remoteMovement.gymSessionsByDate || {}) },
            routeDistanceById: { ...(localMov.routeDistanceById || {}), ...(remoteMovement.routeDistanceById || {}) },
          };
          mergedMov.streak = recomputeRealStreak(mergedMov);
          localStorage.setItem('wellora_movement_arena_v1', JSON.stringify(mergedMov));
          window.dispatchEvent(new CustomEvent('wellora:movement-updated'));
        }

        // Hydrate cross-device Apple Watch metrics & workouts from fresh user_metadata
        const remoteWearables = activeUser.user_metadata?.wellora_wearables;
        if (remoteWearables && typeof remoteWearables === 'object') {
          Object.entries(remoteWearables).forEach(([dateKey, payload]) => {
            if (payload && typeof payload === 'object') {
              try {
                localStorage.setItem(`wellora_wearable_metrics_${dateKey}`, JSON.stringify(payload));
              } catch {}
            }
          });
          window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        }
      }
    };

    let syncTimer = null;
    const handleSyncMovementCloud = (e) => {
      if (!supabase || !e?.detail) return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(async () => {
        try {
          const { data } = await supabase.auth.getSession();
          if (data?.session?.user && !data.session.user.is_anonymous) {
            await supabase.auth.updateUser({ data: { wellora_movement: e.detail } });
          }
        } catch {}
      }, 800);
    };
    window.addEventListener('wellora:syncMovementCloud', handleSyncMovementCloud);

    getCurrentSession().then(hydrateSession);
    const unsub = subscribeAuthState(hydrateSession);
    return () => {
      active = false;
      clearTimeout(syncTimer);
      window.removeEventListener('wellora:syncMovementCloud', handleSyncMovementCloud);
      unsub();
    };
  }, [setAuthSession, completeOnboarding]);

  return (
    <Router>
      <SmoothScroll>
        <div
          className="min-h-screen relative overflow-x-clip transition-colors duration-500"
          style={{ backgroundColor: 'transparent', color: 'var(--text-primary)' }}
        >
          <AmbientBackground />
          <AppContent />
        </div>
      </SmoothScroll>
    </Router>
  );
}

export default App;
