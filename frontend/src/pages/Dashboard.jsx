import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Trash2, Pencil, Minus, Plus, UtensilsCrossed, WifiOff, MessageCircle } from 'lucide-react';
import { localFetch } from '../utils/api';
import WaterLlamaVessel from '../components/WaterLlamaVessel';
import ActivitySyncCard from '../components/ActivitySyncCard';
import CalendarCard from '../components/CalendarCard';
import WeightLossJourneyCard from '../components/WeightLossJourneyCard';
import WeightLossModal from '../components/WeightLossModal';
import { getSavedWeightProfile, activeBurnCredit } from '../utils/weightLossEngine';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound } from '../utils/audio';
import { scaleMealQuantity, mealQuantity } from '../utils/mealEdit';
import { isDeleted } from '../utils/tombstones';
import { getOfflineMeals, getOfflineWater, deleteOfflineMeal, setOfflineMealQuantity, logMealOffline, mergeRemoteMeals, mergeRemoteWater } from '../utils/offlineStore';
import { combineDay } from '../utils/mealMatch';
import { groupMealsBySlot } from '../utils/mealSlots';
import { MACRO_COLORS } from '../utils/macroColors';
import CalorieDial from '../components/CalorieDial';
import MacroRings from '../components/MacroRings';
import TimelineRail from '../components/TimelineRail';
import QuickLogCard from '../components/QuickLogCard';
import { unlinkClaimedTreatByMealId } from '../utils/movementEngine';
import { fetchMealsFromSupabase, fetchWaterFromSupabase, fetchRecentMealsFromSupabase, fetchRecentWaterFromSupabase } from '../utils/supabase';
import { IconGlacialWater, IconMacroProtein, IconSleepWave, IconHeartSinus, IconActivityVelocity, IconRecoveryShield } from '../components/Icons';

const T = (v) => `var(${v})`;

// Smooth count-up hook (preserves current value across tab navigation)
function useCountUp(target, duration = 600) {
  const [value, setValue] = useState(target || 0);
  const prevTarget = useRef(target);
  const ref = useRef(null);

  useEffect(() => {
    if (target === prevTarget.current) return;
    const fromVal = value;
    const toVal = target;
    prevTarget.current = target;

    const start = performance.now();
    const tick = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(fromVal + (toVal - fromVal) * eased));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target, duration]);

  return { value, ref };
}

// Color maps for wellness modules
const COLOR_MAP = {
  orange: { bg: 'bg-orange-500/10', text: 'text-orange-400', bar: 'bg-orange-400', glow: 'rgba(251,146,60,0.15)' },
  emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', bar: 'bg-emerald-400', glow: 'rgba(52,211,153,0.15)' },
  blue: { bg: 'bg-blue-500/10', text: 'text-blue-400', bar: 'bg-blue-400', glow: 'rgba(96,165,250,0.15)' },
  purple: { bg: 'bg-purple-500/10', text: 'text-purple-400', bar: 'bg-purple-400', glow: 'rgba(167,139,250,0.15)' },
};

const TONE_COLORS = {
  positive: 'text-emerald-600 dark:text-emerald-400/80',
  neutral: '',
  gentle: 'text-amber-600 dark:text-amber-400/70',
  calm: 'text-purple-600 dark:text-purple-300/70',
};

const SEGMENTS = [
  { key: 'all', label: 'All' },
  { key: 'fuel', label: 'Energy' },
  { key: 'water', label: 'Water' },
  { key: 'meals', label: 'Meals' },
];

// Which Home tab is showing. It lives outside the page so a tab switch re-renders only the picker and the panes,
// never the whole Dashboard (its cards keep the same elements and React skips them).
let segmentValue = 'all';
const segmentSubs = new Set();
const setSegment = (v) => { if (v === segmentValue) return; segmentValue = v; segmentSubs.forEach((f) => f()); };
const useSegment = () => useSyncExternalStore((f) => { segmentSubs.add(f); return () => segmentSubs.delete(f); }, () => segmentValue);

function SegmentPicker() {
  const activeSegment = useSegment();
  const light = useStore((s) => s.theme) === 'light';
  return (
      <div className="relative select-none w-full grid grid-cols-4 p-1 rounded-[20px]"
        style={light
          ? { background: 'linear-gradient(160deg, rgba(255,255,255,0.7), rgba(255,255,255,0.3))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.85), inset 0 1.5px 0 #fff, 0 14px 26px -16px rgba(90,60,160,0.4)' }
          : { background: 'linear-gradient(160deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.07), inset 0 1px 0 rgba(255,255,255,0.10), 0 10px 24px -14px rgba(0,0,0,0.7)' }}>
        {SEGMENTS.map((seg) => {
          const isCurrent = activeSegment === seg.key;
          return (
            <button
              key={seg.key}
              type="button"
              onClick={() => { triggerHaptic('light'); playClickSound(); setSegment(seg.key); }}
              className={`relative h-10 text-[13.5px] tracking-[0.01em] transition-colors cursor-pointer flex items-center justify-center rounded-2xl active:scale-95 ${isCurrent ? (light ? 'text-[#1b1630] font-semibold' : 'text-white font-semibold') : (light ? 'text-[#6b6578] font-medium' : 'text-zinc-500 hover:text-zinc-300 font-medium')}`}
            >
              {isCurrent && (
                <motion.span layoutId="segment-pill" className="absolute inset-0 rounded-2xl"
                  style={light
                    ? { background: 'linear-gradient(160deg, rgba(255,255,255,0.95), rgba(255,255,255,0.6))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.9), 0 6px 14px -6px rgba(90,60,160,0.4)' }
                    : { background: 'rgba(255,255,255,0.10)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 1.5px 0 rgba(255,255,255,0.22), 0 4px 12px -4px rgba(0,0,0,0.5)' }}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
              )}
              <span className="relative">{seg.label}</span>
            </button>
          );
        })}
      </div>
  );
}

/** A section of the Home view. It is built the first time it is shown and then kept, so switching tabs only shows or hides it. */
function Pane({ of, children }) {
  const seg = useSegment();
  const show = of.split(' ').includes(seg);
  const built = useRef(false);
  if (show) built.current = true;
  if (!built.current) return null;
  return <div hidden={!show} className={show ? 'seg-in' : undefined}>{children}</div>;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { dashboardData, setDashboardData, theme, selectedDate, setSelectedDate } = useStore();
  const [expandedMeal, setExpandedMeal] = useState(null);
  const openSearch = (slot) => { triggerHaptic('light'); navigate('/search', { state: slot ? { slot } : undefined }); };
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [cacheVersion, setCacheVersion] = useState(0);
  const isLight = theme === 'light';

  const getLocalDateString = (dateObj) => {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const buildOfflineFallback = useCallback((dateStr, customMeals = null, customWater = null) => {
    const offlineMeals = customMeals || getOfflineMeals(dateStr);
    const offlineWater = customWater || getOfflineWater(dateStr);
    const weightProfile = getSavedWeightProfile();
    const plan = weightProfile.plan;

    const totalCal = offlineMeals.reduce((acc, m) => acc + (m.calories || 0), 0);
    const totalP = offlineMeals.reduce((acc, m) => acc + (m.protein || 0), 0);
    const totalC = offlineMeals.reduce((acc, m) => acc + (m.carbs || 0), 0);
    const totalF = offlineMeals.reduce((acc, m) => acc + (m.fats || 0), 0);
    const totalFb = offlineMeals.reduce((acc, m) => acc + (m.fibre || 0), 0);
    const totalWater = offlineWater.reduce((acc, w) => acc + (w.volume_ml || 0), 0);

    const calGoal = plan?.dailyCalorieTarget || 2176;
    const proteinGoal = plan?.macros?.proteinG || 144;
    const waterGoal = plan?.waterTargetMl || 2800;

    return {
      date: dateStr,
      total_calories: totalCal,
      total_protein: totalP,
      total_carbs: totalC,
      total_fats: totalF,
      total_fibre: totalFb,
      water_ml: totalWater,
      caloric_goal: calGoal,
      weight_profile: weightProfile,
      recent_meals: offlineMeals.map(m => ({
        id: m.id,
        meal_name: m.meal_name,
        description: m.meal_name,
        calories: m.calories,
        protein: m.protein,
        carbs: m.carbs,
        fats: m.fats,
        fibre: m.fibre,
        meal_type: m.meal_type || 'meal',
        created_at: m.created_at,
        time: m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Logged',
        is_offline: true
      })),
      insight_text: totalCal > 0 
        ? `${totalCal} kcal logged today • ${Math.max(0, calGoal - totalCal)} kcal remaining to maintain your ${weightProfile.weeklyPaceKg || 0.5} kg/wk pace.`
        : `You have ${calGoal} kcal remaining today to stay on track for your ${weightProfile.targetWeightKg} kg goal.`,
      daily_rhythm: [
        ...(totalWater > 0 ? [{ icon: '', text: `${totalWater} ml water`, tone: 'positive' }] : []),
        ...(totalCal > 0 ? [{ icon: '', text: `${totalCal} kcal logged`, tone: 'positive' }] : [])
      ],
      wellness_modules: [
        { 
          key: 'energy', 
          title: 'Metabolic Energy', 
          value: totalCal, 
          unit: 'kcal', 
          score: Math.min(100, (totalCal / calGoal) * 100), 
          color: 'orange', 
          reason: totalCal > 0 ? `${Math.max(0, calGoal - totalCal)} kcal budget remaining` : 'No meals logged yet' 
        },
        { 
          key: 'protein', 
          title: 'Protein', 
          value: totalP, 
          unit: 'g', 
          score: Math.min(100, (totalP / proteinGoal) * 100), 
          color: 'emerald', 
          reason: totalP >= proteinGoal ? 'Target reached — optimal muscle sparing!' : `${Math.max(0, Math.round(proteinGoal - totalP))}g to target` 
        },
        { 
          key: 'hydration', 
          title: 'Hydration', 
          value: totalWater, 
          unit: 'ml', 
          score: Math.min(100, (totalWater / waterGoal) * 100), 
          color: 'blue', 
          reason: totalWater >= waterGoal ? 'Goal achieved!' : `${Math.max(0, waterGoal - totalWater)}ml to goal` 
        },
        { 
          key: 'balance', 
          title: 'Vitality Score', 
          value: Math.min(100, Math.round(((totalCal / calGoal) * 0.5 + (totalWater / waterGoal) * 0.5) * 100)), 
          unit: '%', 
          score: Math.min(100, Math.round(((totalCal / calGoal) * 0.5 + (totalWater / waterGoal) * 0.5) * 100)), 
          color: 'purple', 
          reason: 'Daily weight loss adherence' 
        }
      ]
    };
  }, []);

  // Only the most recent request may update the screen. Without this, a slow load for one day (started when a meal
  // was logged for it) could finish after the user switched days and paint that day's meals onto the new day.
  const fetchSeq = useRef(0);
  const hiddenTwins = useRef(new Map()); // shown server id -> on-device copy of the same meal (see combineDay)
  const fetchDashboard = useCallback(async (dateStr) => {
    const seq = ++fetchSeq.current;
    const isCurrent = () => seq === fetchSeq.current;
    // If offline, immediately build fallback with 0ms delay
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOffline(true);
      const fallback = buildOfflineFallback(dateStr);
      if (isCurrent()) setDashboardData(fallback);
      return;
    }

    try {
      const response = await localFetch(`/api/dashboard/1?date=${dateStr}`, {
        signal: AbortSignal.timeout(2000)
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      // The on-device plan engine is the single source of truth for targets. The dev backend still runs an
      // older formula, so never let its numbers replace the user's own calculated plan.
      const localProfile = getSavedWeightProfile();
      data.weight_profile = localProfile;
      data.caloric_goal = localProfile.plan?.dailyCalorieTarget || data.caloric_goal;
      // never show a meal the user already deleted, even if the server still returns it
      {
        const gone = (data.recent_meals || []).filter((m) => isDeleted(m.id));
        if (gone.length) {
          data.recent_meals = data.recent_meals.filter((m) => !isDeleted(m.id));
          const sub = (k) => gone.reduce((a, m) => a + (m[k] || 0), 0);
          data.total_calories = Math.max(0, (data.total_calories || 0) - sub('calories'));
          data.total_protein = Math.max(0, (data.total_protein || 0) - sub('protein'));
          data.total_carbs = Math.max(0, (data.total_carbs || 0) - sub('carbs'));
          data.total_fats = Math.max(0, (data.total_fats || 0) - sub('fats'));
          data.total_fibre = Math.max(0, (data.total_fibre || 0) - sub('fibre'));
        }
      }

      // Merge local offline meals that haven't synced yet
      const offlineMeals = getOfflineMeals(dateStr);
      // a meal the dev backend already holds under its own id must not be added a second time
      const { unmerged, twins } = combineDay(offlineMeals, data.recent_meals, dateStr, isDeleted);

      if (unmerged.length > 0) {
        const extraCal = unmerged.reduce((acc, m) => acc + (m.calories || 0), 0);
        const extraP = unmerged.reduce((acc, m) => acc + (m.protein || 0), 0);
        const extraC = unmerged.reduce((acc, m) => acc + (m.carbs || 0), 0);
        const extraF = unmerged.reduce((acc, m) => acc + (m.fats || 0), 0);
        data.total_calories = (data.total_calories || 0) + extraCal;
        data.total_protein = (data.total_protein || 0) + extraP;
        data.total_carbs = (data.total_carbs || 0) + extraC;
        const extraFb = unmerged.reduce((acc, m) => acc + (m.fibre || 0), 0);
        data.total_fats = (data.total_fats || 0) + extraF;
        data.total_fibre = (data.total_fibre || 0) + extraFb;
        data.recent_meals = [
          ...unmerged.map(m => ({
            id: m.id,
            meal_name: m.meal_name,
            description: m.meal_name,
            calories: m.calories,
            protein: m.protein,
            carbs: m.carbs,
            fats: m.fats,
            fibre: m.fibre,
            meal_type: m.meal_type || 'meal',
            created_at: m.created_at,
            time: 'Just now',
            is_offline: true
          })),
          ...(data.recent_meals || [])
        ];
      }

      mergeRemoteMeals(data.recent_meals, dateStr);
      if (!isCurrent()) return;
      data.date = dateStr;
      hiddenTwins.current = twins;
      setDashboardData(data);
      setIsOffline(false);
    } catch {
      // Local backend is offline or unreachable — check Supabase cloud first
      try {
        const cloudMeals = await fetchMealsFromSupabase(dateStr);
        const cloudWater = await fetchWaterFromSupabase(dateStr);
        
        mergeRemoteMeals(cloudMeals, dateStr);
        if (!isCurrent()) return;
        const { meals: allMeals, twins } = combineDay(getOfflineMeals(dateStr), cloudMeals, dateStr, isDeleted);
        hiddenTwins.current = twins;

        const localWater = getOfflineWater(dateStr);
        const cloudWaterIds = new Set((cloudWater || []).map(w => String(w.id)));
        const unmergedWater = localWater.filter(w => !cloudWaterIds.has(String(w.id)));
        const allWater = [...unmergedWater, ...(cloudWater || []).filter((w) => !isDeleted(w.id)).map(w => ({
          id: w.id,
          volume_ml: w.volume_ml,
          beverage_type: w.beverage_type,
          timestamp: w.created_at
        }))];

        const fallback = buildOfflineFallback(dateStr, allMeals, allWater);
        if (isCurrent()) setDashboardData(fallback);
        setIsOffline(false);
      } catch {
        setIsOffline(true);
        const fallback = buildOfflineFallback(dateStr);
        if (isCurrent()) setDashboardData(fallback);
      }
    }
  }, [buildOfflineFallback, setDashboardData]);

  const handleSyncUpdate = useCallback(() => {
    fetchDashboard(selectedDate);
  }, [fetchDashboard, selectedDate]);

  // Pre-fetch all meals and water across the last 14 days so all 7 calendar strip
  // indicators are ALWAYS present upfront, regardless of which day is selected!
  useEffect(() => {
    Promise.all([
      fetchRecentMealsFromSupabase(14),
      fetchRecentWaterFromSupabase(14)
    ]).then(([meals, water]) => {
      let hasUpdates = false;
      if (meals && meals.length > 0) {
        mergeRemoteMeals(meals);
        hasUpdates = true;
      }
      if (water && water.length > 0) {
        mergeRemoteWater(water);
        hasUpdates = true;
      }
      if (hasUpdates) {
        setCacheVersion(v => v + 1);
      }
    });
  }, []);

  useEffect(() => {
    // Never leave another day's meals on screen while this day loads: show what is on the device straight away.
    if (useStore.getState().dashboardData?.date !== selectedDate) setDashboardData(buildOfflineFallback(selectedDate));
    fetchDashboard(selectedDate);
    // Poll only while the app is visible; refresh immediately on return.
    const interval = setInterval(() => {
      if (!document.hidden) fetchDashboard(selectedDate);
    }, 30000);
    const handleVisible = () => { if (!document.hidden) fetchDashboard(selectedDate); };
    document.addEventListener('visibilitychange', handleVisible);

    // Listen to custom updates from BottomTabBar or Modals
    const handleUpdate = () => {
      setCacheVersion(v => v + 1);
      fetchDashboard(selectedDate);
    };
    window.addEventListener('wellora:dataUpdated', handleUpdate);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisible);
      window.removeEventListener('wellora:dataUpdated', handleUpdate);
    };
  }, [selectedDate, fetchDashboard, buildOfflineFallback, setDashboardData]);

  // Change a meal's quantity. A meal that only lives on the server is copied onto the device at the new amount, and the old copy is removed.
  const handleEditMeal = async (meal, qty) => {
    triggerHaptic('light');
    if (setOfflineMealQuantity(meal.id, qty)) { fetchDashboard(selectedDate); return; }
    // The row shown is the server's copy. The same meal usually also sits on the device under another id: change that one and drop the server copy.
    const norm = (t) => String(t || '').trim().toLowerCase();
    const twin = getOfflineMeals(selectedDate).find((l) => String(l.id) !== String(meal.id) && norm(l.meal_name) === norm(meal.meal_name) && Math.round(l.calories || 0) === Math.round(meal.calories || 0));
    if (twin) {
      setOfflineMealQuantity(twin.id, qty);
    } else {
      const scaled = scaleMealQuantity({ ...meal, meal_name: meal.description || meal.meal_name }, qty);
      await logMealOffline({ mealName: scaled.meal_name, calories: scaled.calories, protein: scaled.protein, carbs: scaled.carbs, fats: scaled.fats, fibre: scaled.fibre, mealType: meal.meal_type, dateStr: selectedDate });
    }
    hiddenTwins.current.delete(String(meal.id)); // the on-device copy now carries the new amount: keep it
    await handleDeleteMeal(meal.id);
    fetchDashboard(selectedDate);
  };

  const handleDeleteMeal = async (mealId) => {
    triggerHaptic('medium');
    unlinkClaimedTreatByMealId(mealId);
    // Always remove it locally and from Supabase (and remember the delete so a cloud pull can't bring it back).
    // take the row off the screen at once, then wait for the backend copy to go before refreshing (otherwise the refresh brings it back)
    const shown = useStore.getState().dashboardData;
    if (shown) setDashboardData({ ...shown, recent_meals: (shown.recent_meals || []).filter((m) => String(m.id) !== String(mealId)) });
    const twin = hiddenTwins.current.get(String(mealId)); // read before the delete refreshes the list
    if (twin) deleteOfflineMeal(twin, { backendCopy: false });
    await deleteOfflineMeal(mealId);
    if (String(mealId).startsWith('offline_')) {
      fetchDashboard(selectedDate);
      return;
    }
    try {
      await localFetch(`/api/dashboard/meal/${mealId}`, { 
        method: 'DELETE',
        signal: AbortSignal.timeout(3000)
      });
      fetchDashboard(selectedDate);
    } catch (error) {
      console.error("Failed to delete meal:", error);
    }
  };

  function getModuleIcon(key) {
    switch (key) {
      case 'energy': return <IconActivityVelocity className="w-4 h-4 text-orange-400" />;
      case 'protein': return <IconMacroProtein className="w-4 h-4 text-[#8750f2]" />;
      case 'hydration': return <IconGlacialWater className="w-4 h-4 text-cyan-400" />;
      case 'sleep': return <IconSleepWave className="w-4 h-4 text-purple-400" />;
      case 'heart': return <IconHeartSinus className="w-4 h-4 text-rose-400" />;
      default: return <IconRecoveryShield className="w-4 h-4 text-indigo-400" />;
    }
  }

  if (!dashboardData) {
    return (
      <div className="space-y-5 max-w-5xl mx-auto px-2 md:px-0 pt-4 animate-pulse">
        <div className="flex justify-between items-center pb-5" style={{ borderBottom: `1px solid ${T('--border-subtle')}` }}>
          <div>
            <div className="h-7 w-48 rounded-xl mb-2" style={{ background: T('--bg-card') }}></div>
            <div className="h-4 w-32 rounded-lg" style={{ background: T('--bg-card') }}></div>
          </div>
        </div>
        <div className="h-32 rounded-3xl" style={{ background: T('--bg-card') }}></div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 rounded-2xl" style={{ background: T('--bg-card') }}></div>)}
        </div>
      </div>
    );
  }

  const hasMeals = dashboardData.recent_meals?.length > 0;
  const todayStr = getLocalDateString(new Date());
  const isSelectedToday = selectedDate === todayStr;
  const timePeriod = dashboardData.time_period || 'afternoon';
  const dailyRhythm = dashboardData.daily_rhythm || [];
  const wellnessModules = dashboardData.wellness_modules || [];

  const stateTitle = isSelectedToday
    ? (timePeriod === 'morning' ? 'Morning Rhythm' : timePeriod === 'afternoon' ? "Today's Rhythm" : timePeriod === 'evening' ? 'Evening Reflection' : 'Nightly Review')
    : new Date(selectedDate + "T00:00:00").toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  const stateSubtitle = isSelectedToday
    ? (timePeriod === 'morning' ? 'Your day is beginning' : timePeriod === 'afternoon' ? 'Your wellness state right now' : timePeriod === 'evening' ? 'Winding down for the day' : 'Your day in review')
    : 'Historical wellness data';

  return (
    <div className="space-y-5 max-w-5xl mx-auto relative overflow-x-hidden pb-1">
      
      {/* ═══ OFFLINE NOTICE PILL ═══ */}
      {isOffline && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between px-3.5 py-2 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-medium"
        >
          <div className="flex items-center gap-2">
            <WifiOff size={13} className="text-amber-400" />
            <span>Local Offline Mode • Food & Water save locally & sync with Apple Health</span>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-bold">
            100% Offline
          </span>
        </motion.div>
      )}

      {/* ═══ EXPANDABLE NATIVE CIRCADIAN CALENDAR CARD ═══ */}
      <CalendarCard
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        todayStr={todayStr}
        isSelectedToday={isSelectedToday}
        calendarAdherence={dashboardData?.calendar_adherence}
        recentMeals={dashboardData?.recent_meals}
        cacheVersion={cacheVersion}
        title={stateTitle}
        subtitle={stateSubtitle}
      />

      {/* ═══ TACTILE LIQUID GLASS SEGMENT VIEW PICKER (Modern & Elegant VisionOS Capsule) ═══ */}
      <SegmentPicker />

      <div key={selectedDate} className="space-y-6 day-in">

          {/* ═══ 1. CALORIE & ACTIVE BURN METABOLIC HERO (Visible on top in All, Fuel, or Meals) ═══ */}
          <Pane of="all fuel">
            <CalorieSummary
              data={dashboardData}
              period={timePeriod === 'morning' ? 'Morning plan' : timePeriod === 'afternoon' ? 'Midday rhythm' : 'Evening balance'}
              onOpenPlan={() => { triggerHaptic('light'); setShowWeightModal(true); }} />
          </Pane>

          {/* ═══ 3. NUTRITION TIMELINE + MACROS (Visible in All or Meals) ═══ */}
          <Pane of="all meals">
            <div className="flex flex-col md:grid md:grid-cols-3 gap-5 md:gap-6">
              {hasMeals ? (
                <>
                  <div className="w-full md:col-span-1">
                    {(() => {
                      const pm = dashboardData.weight_profile?.plan?.macros || { proteinG: 144, carbsG: 265, fatsG: 60, fibreG: 30 };
                      return (
                        <MacroRings
                          values={{ protein: dashboardData.total_protein || 0, carbs: dashboardData.total_carbs || 0, fats: dashboardData.total_fats || 0, fibre: dashboardData.total_fibre || 0 }}
                          targets={{ protein: pm.proteinG || 144, carbs: pm.carbsG || 265, fats: pm.fatsG || 60, fibre: pm.fibreG || 30 }}
                          totalKcal={dashboardData.total_calories || 0}
                          burnKcal={dashboardData.wearable_data?.active_calories || 0}
                          goalKcal={dashboardData.weight_profile?.plan?.dailyCalorieTarget || dashboardData.caloric_goal} />
                      );
                    })()}
                  </div>

                  {/* Chronological Timeline */}
                  <div className="w-full md:col-span-2 py-2 md:py-4">
                    <div className="flex items-center justify-between mb-3 px-1">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 text-[#d9d0f0]/80 whitespace-nowrap">
                        <Clock size={13} /> Nutrition Timeline
                      </h3>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openSearch()}
                          className="px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-zinc-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-95"
                        >
                          <Plus size={13} strokeWidth={2.5} />
                          <span>Log Meal</span>
                        </button>
                        <span className="hidden min-[400px]:inline text-xs font-medium px-2.5 py-0.5 rounded-full text-zinc-300 bg-white/5 border border-white/5 whitespace-nowrap">
                          {dashboardData.recent_meals.length} meal{dashboardData.recent_meals.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    <TimelineRail
                      groups={groupMealsBySlot(dashboardData.recent_meals)}
                      onAdd={openSearch}
                      isToday={isSelectedToday}
                      goal={dashboardData.caloric_goal || 2176}
                      
                      renderMeal={(meal, i) => (
                        <MealTimelineEntry key={meal.id} meal={meal} index={i}
                          expanded={expandedMeal === meal.id}
                          onToggle={() => setExpandedMeal(expandedMeal === meal.id ? null : meal.id)}
                          onDelete={() => handleDeleteMeal(meal.id)}
                          onEdit={(qty) => handleEditMeal(meal, qty)} />
                      )} />
                  </div>
                </>
              ) : (
                <div className="w-full md:col-span-3 py-10 px-4 text-center flex flex-col items-center justify-center select-none">
                  <div className="relative w-14 h-14 mb-4 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle, rgba(140,100,230,0.22), transparent 70%)' }} />
                    <div className="absolute inset-1 rounded-full border border-dashed border-violet-300/20" />
                    <div className="relative w-11 h-11 rounded-full bg-white/[0.05] border border-white/[0.09] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                      <UtensilsCrossed className="text-violet-200/80" size={19} strokeWidth={1.7} />
                    </div>
                  </div>
                  <h3 className="font-display text-lg font-medium mb-1.5 tracking-tight" style={{ background: 'linear-gradient(180deg,#fff,#cfc8e6)', WebkitBackgroundClip: 'text', color: 'transparent' }}>
                    {isSelectedToday ? "No meals logged yet today" : "No entries on this day"}
                  </h3>
                  <p className="text-zinc-400 text-xs max-w-[17rem] mx-auto font-light leading-relaxed">
                    {isSelectedToday ? "Search from 4,500+ foods or tell your companion to start tracking today." : "Nothing recorded for this date yet — log a meal below to backfill it."}
                  </p>
                  <div className="mt-5 flex items-stretch justify-center gap-2.5 w-full max-w-[19rem]">
                  <button
                    onClick={() => openSearch()}
                    className="flex-1 basis-0 justify-center py-2.5 bg-white text-black font-semibold text-xs rounded-full shadow-[0_0_22px_rgba(167,139,250,0.28),0_6px_18px_rgba(0,0,0,0.45)] hover:bg-zinc-100 transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
                  >
                    <Plus size={13} strokeWidth={2.5} />
                    <span>Log Meal</span>
                  </button>
                    <button
                      onClick={() => { triggerHaptic('light'); navigate('/chat'); }}
                      className="flex-1 basis-0 justify-center py-2.5 bg-white/[0.06] border border-violet-300/25 text-violet-100 font-semibold text-xs rounded-full shadow-[0_0_18px_rgba(167,139,250,0.14)] hover:bg-white/[0.1] transition-all cursor-pointer active:scale-95 flex items-center gap-1.5"
                    >
                      <MessageCircle size={13} strokeWidth={2.2} />
                      <span>Talk to Wellora</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </Pane>

          {/* fast logging comes before everything that is only for reading */}
          <Pane of="all meals"><QuickLogCard activeDate={selectedDate} onLogged={() => fetchDashboard(selectedDate)} /></Pane>

          {/* ═══ 4. WATERLLAMA HYDRATION VESSEL (Visible in All or Water) ═══ */}
          <Pane of="all water">
            <WaterLlamaVessel 
              selectedDate={selectedDate} 
              onHydrationUpdate={handleSyncUpdate} 
            />
          </Pane>

          {/* ═══ 2. WEIGHT LOSS JOURNEY & CLINICAL TARGET PROGRESS (Visible in All only) ═══ */}
          <Pane of="all">
            <WeightLossJourneyCard 
              onOpenPlanModal={() => setShowWeightModal(true)} 
            />
          </Pane>

          {/* ═══ 5. ACTIVITY: ANY WATCH, HEALTH APP OR THIS PHONE (Visible below in All or Fuel) ═══ */}
          <Pane of="all fuel">
            <ActivitySyncCard 
              dashboardData={dashboardData}
              onSyncUpdate={handleSyncUpdate}
              selectedDate={selectedDate}
            />
          </Pane>

      </div>

      {/* ═══ WEIGHT LOSS & METABOLIC PLAN MODAL ═══ */}
      <WeightLossModal
        isOpen={showWeightModal}
        onClose={() => setShowWeightModal(false)}
        onProfileSaved={() => fetchDashboard(selectedDate)}
      />
    </div>
  );
}

/* ═══ SUB-COMPONENTS ═══ */

function CalorieSummary({ data, period, onOpenPlan }) {
  const cal = useCountUp(Math.round(data.total_calories || 0));
  const burn = Math.round(data.wearable_data?.active_calories || 0);
  const wp = data.weight_profile;
  const deficit = Math.max(0, Math.round((wp?.plan?.tdee || 2678) - (data.caloric_goal || 2176)));
  const credit = activeBurnCredit(wp?.plan, burn);
  const pl = wp?.plan;
  const deltaLabel = !pl?.goalType ? undefined : pl.goalType === 'lose_fat' ? `${pl.dailyDeficit} kcal deficit` : pl.dailySurplus > 0 ? `${pl.dailySurplus} kcal surplus` : 'maintenance';
  return <CalorieDial eaten={cal.value} goal={data.caloric_goal || 2176} burn={burn} credit={credit} count={cal} deltaLabel={deltaLabel}
    protein={data.total_protein || 0} carbs={data.total_carbs || 0} fats={data.total_fats || 0}
    proteinGoal={pl?.macros?.proteinG || 0} carbsGoal={pl?.macros?.carbsG || 0} fatsGoal={pl?.macros?.fatsG || 0} steps={Math.round(data.wearable_data?.steps || 0)} meals={data.recent_meals || []}
    period={period} pace={pl?.goalType ? (pl.goalType === 'lose_fat' ? pl.effectiveWeeklyLossKg : pl.effectiveWeeklyGainKg) : (wp?.weeklyPaceKg || 0.75)} deficit={deficit} goalKg={wp?.targetWeightKg || 57} onOpenPlan={onOpenPlan} />;
}

/** "2× Steamed Idli" or "Sambar (1 large katori (about 200 g))" into a quantity, a main name and a quiet detail line. */
function splitMealName(raw) {
  const text = String(raw || '').trim();
  const q = text.match(/^(\d+(?:\.\d+)?\s*[×x])\s*(.*)$/i);
  const qty = q ? q[1].replace(/\s+/g, '').replace(/x$/i, '×') : null;
  const rest = q ? q[2] : text;
  const open = rest.indexOf('(');
  if (open > 0 && rest.trimEnd().endsWith(')')) return { qty, main: rest.slice(0, open).trim(), detail: rest.slice(open + 1, rest.lastIndexOf(')')).trim() };
  return { qty, main: rest, detail: '' };
}

function MealTimelineEntry({ meal, index, expanded, onToggle, onDelete, onEdit }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(1);
  const preview = scaleMealQuantity({ meal_name: meal.description || meal.meal_name, calories: meal.calories }, amount).calories;
  const { qty, main, detail } = splitMealName(meal.description || meal.meal_name);
  const stats = [['Protein', meal.protein, MACRO_COLORS.protein[0]], ['Carbs', meal.carbs, MACRO_COLORS.carbs[0]], ['Fat', meal.fats, MACRO_COLORS.fat[0]], ['Fibre', meal.fibre, MACRO_COLORS.fibre[0]]];

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}
      transition={{ delay: index * 0.03, duration: 0.3 }}
      className="overflow-hidden"
    >
      <button type="button" onClick={onToggle} className="w-full flex items-start gap-3 px-4 py-3 text-left cursor-pointer active:bg-white/[0.03] transition-colors">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-medium leading-snug text-white">
            {qty && <span className="mr-1.5 inline-block align-[1px] text-[10.5px] font-semibold tabular-nums px-1.5 py-[1px] rounded-md bg-white/[0.07] text-zinc-300">{qty}</span>}
            {main}
          </p>
          {detail && <p className="mt-0.5 text-[11.5px] leading-snug text-zinc-500">{detail}</p>}
        </div>
        <p className="shrink-0 tabular-nums text-right leading-none pt-0.5">
          <span className="text-[15px] font-semibold text-white">{meal.calories || 0}</span>
          <span className="ml-1 text-[10px] text-zinc-500">kcal</span>
        </p>
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="px-4 pb-3.5">
              <div className="grid grid-cols-4 gap-2">
                {stats.map(([k, v, col]) => (
                  <div key={k} className="rounded-xl bg-white/[0.04] px-2.5 py-2">
                    <p className="flex items-center gap-1 text-[10px] text-zinc-500"><span className="w-1 h-1 rounded-full" style={{ background: col }} />{k}</p>
                    <p className="text-[13px] font-semibold text-zinc-100 tabular-nums">{Math.round((v || 0) * 10) / 10}<span className="text-[10px] font-normal text-zinc-500"> g</span></p>
                  </div>
                ))}
              </div>
              {editing ? (
                <div className="mt-3 rounded-xl bg-white/[0.04] border border-white/[0.08] p-3" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-zinc-400">Quantity</span>
                    <div className="flex items-center gap-1">
                      <button type="button" aria-label="Less" onClick={() => setAmount((q) => Math.max(0.5, Math.round((q - 0.5) * 10) / 10))} className="w-9 h-9 rounded-full bg-white/[0.07] flex items-center justify-center text-white active:scale-90 cursor-pointer"><Minus size={15} /></button>
                      <span className="w-12 text-center text-[16px] font-semibold text-white tabular-nums">{amount}</span>
                      <button type="button" aria-label="More" onClick={() => setAmount((q) => Math.min(50, Math.round((q + 0.5) * 10) / 10))} className="w-9 h-9 rounded-full bg-white/[0.07] flex items-center justify-center text-white active:scale-90 cursor-pointer"><Plus size={15} /></button>
                    </div>
                  </div>
                  <p className="mt-2 text-[12px] text-zinc-500">Becomes <span className="text-zinc-200 font-semibold tabular-nums">{preview} kcal</span></p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" onClick={() => { onEdit(amount); setEditing(false); }} className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-[13px] font-semibold text-white active:scale-[0.98] cursor-pointer">Save</button>
                    <button type="button" onClick={() => setEditing(false)} className="px-4 h-10 rounded-xl bg-white/[0.07] text-[13px] font-medium text-zinc-300 active:scale-[0.98] cursor-pointer">Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2">
                  <button type="button" onClick={(e) => { e.stopPropagation(); setAmount(mealQuantity(meal.description || meal.meal_name)); setEditing(true); }}
                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg text-zinc-200 bg-white/[0.07] active:scale-95 cursor-pointer">
                    <Pencil size={12} /> Edit
                  </button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); onDelete(); }}
                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg text-rose-300/90 bg-rose-500/10 active:scale-95 cursor-pointer">
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

