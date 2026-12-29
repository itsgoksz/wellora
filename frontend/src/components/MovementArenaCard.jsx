import React, { useState, useEffect, useMemo, useRef } from 'react';
import { treatProgress } from '../utils/treatMath';
import { motion, AnimatePresence } from 'framer-motion';
const confetti = () => {}; // confetti disabled
import {
  Flame,
  Shield,
  Footprints,
  MapPin,
  Dumbbell,
  Users,
  Plus,
  Check,
  RotateCcw,
  Watch,
  ChevronRight,
  Trophy,
  X,
  Search,
  Navigation,
  Sparkles,
  HeartPulse,
  Clock,
  Camera,
} from 'lucide-react';
import TreatGlyph from './TreatGlyph';
import { treatPhoto, getUserTreatPhoto, saveUserTreatPhoto, removeUserTreatPhoto } from '../utils/treatPhotos';
import WalkTracker from './WalkTracker';
import { HevyGymPanel } from './HevyCards';
import { usePhonePedometer } from '../utils/phonePedometer';
import { useWalkSession, walkEquivalent, projectUnlock, weekMarks, usualWalkHour, formatClock } from '../utils/walkSession';
import { triggerHaptic } from '../utils/haptics';
import { useStore } from '../store/useStore';
import { playClickSound, playCelebrationChime, playWaterDropSound } from '../utils/audio';
import { getLocalTodayDate, logMealOffline, deleteOfflineMeal } from '../utils/offlineStore';
import { searchFoodsUnified } from '../utils/foodSearch';
import {
  CITY_TRAIL_CATALOG,
  GYM_SPLIT_OPTIONS,
  getEffortMeta,
  getCityRoutes,
  detectCityFromBrowserLocation,
  loadMovementState,
  saveMovementState,
  recomputeRealStreak,
  unlinkClaimedTreatByMealId,
  getAllAvailableTreats,
  getUserPreferredTreats,
  syncWearableIntoMovement,
  computeTreatBank,
  detectWatchGymCandidate,
  loadSquadPacts
} from '../utils/movementEngine';

const ARENA_TABS = [
  { key: 'treats', label: 'Treats', icon: Trophy, tint: '#fbbf24' },
  { key: 'walk', label: 'Walk', icon: Footprints, tint: '#34d399' },
  { key: 'trails', label: 'Trails', icon: MapPin, tint: '#38bdf8' },
  { key: 'gym', label: 'Gym', icon: Dumbbell, tint: '#fb923c' },
];

function formatDurationClock(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Accent colours for the treat gauge, one set per theme (the pale lime and gold are too light to read on white).
const TONES = { dark: { ACCENT: '#c8d97a', READY: '#e8c98a' }, light: { ACCENT: '#6f8f12', READY: '#b4801f' } };
function useTones() {
  const light = useStore((st) => st.theme) === 'light';
  return { ...TONES[light ? 'light' : 'dark'], light, ink: light ? '52,40,98' : '255,255,255' };
}

/** The treat gauge: a fine bezel, one thin arc, and the treat in the middle. No glow, no gimmicks. */
function TreatDial({ pct, ready, name, id, ownSrc, onPick, onRemove }) {
  const { ACCENT, READY, light, ink } = useTones();
  const C = 2 * Math.PI * 86;
  const col = ready ? READY : ACCENT;
  const [broken, setBroken] = useState(null);
  const found = treatPhoto(name, id, ownSrc);
  const photo = found && broken !== found.src ? found : null;
  const fileRef = useRef(null);
  return (
    <div className="relative w-[204px] h-[204px] mx-auto">
      <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full">
        {Array.from({ length: 60 }, (_, i) => {
          const a = (i / 60) * Math.PI * 2;
          const major = i % 5 === 0;
          const r1 = major ? 91.5 : 94;
          return (
            <line key={i} x1={100 + Math.sin(a) * r1} y1={100 - Math.cos(a) * r1} x2={100 + Math.sin(a) * 98} y2={100 - Math.cos(a) * 98}
              stroke={`rgba(${ink},${major ? 0.3 : 0.12})`} strokeWidth={major ? 1.2 : 0.8} strokeLinecap="round" />
          );
        })}
        <circle cx="100" cy="100" r="84" fill="none" stroke={`rgba(${ink},0.09)`} strokeWidth="3" />
        <motion.circle
          cx="100" cy="100" r="84" fill="none" stroke={col} strokeWidth="3" strokeLinecap="round"
          strokeDasharray={C}
          style={{ rotate: -90, transformOrigin: '100px 100px' }}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C - (C * pct) / 100 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      {photo && (
        <div className={`absolute inset-[22px] rounded-full overflow-hidden bg-[#0b0c0c] ring-1 ring-white/10 ${light ? 'shadow-[0_12px_26px_-10px_rgba(60,40,110,0.45)]' : 'shadow-[0_10px_30px_-8px_rgba(0,0,0,0.9),inset_0_0_0_1px_rgba(255,255,255,0.04)]'}`}>
          <img
            src={photo.src} alt="" draggable={false} onError={() => setBroken(photo.src)}
            className="absolute inset-0 w-full h-full object-cover select-none transition-[filter] duration-700"
            style={{ transform: `scale(${photo.scale})`, objectPosition: photo.pos, filter: `grayscale(${ready ? 0 : 100 - pct}%) brightness(${0.62 + 0.38 * (ready ? 1 : pct / 100)})` }}
          />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0.1) 55%, rgba(0,0,0,0))' }} />
          <div className="absolute inset-x-0 bottom-0 pb-4 flex flex-col items-center">
            <div className="flex items-baseline gap-0.5">
              <span className="font-display text-[26px] font-semibold tabular-nums leading-none tracking-tight" style={{ color: '#fff' }}>{pct}</span>
              <span className="text-[12px] font-medium" style={{ color: '#d4d4d8' }}>%</span>
            </div>
            <span className="mt-1 text-[9.5px] uppercase tracking-[0.18em] font-medium" style={{ color: ready ? '#e8c98a' : '#c4c4cc' }}>{ready ? 'Unlocked' : 'Earned'}</span>
          </div>
        </div>
      )}
      {!photo && (
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <TreatGlyph name={name} size={46} className={ready ? 'text-[#e8c98a]' : 'text-zinc-200'} />
        <div className="mt-3 flex items-baseline gap-0.5">
          <span className="font-display text-[34px] font-semibold text-white tabular-nums leading-none tracking-tight">{pct}</span>
          <span className="text-[14px] text-zinc-500 font-medium">%</span>
        </div>
        <span className="mt-1.5 text-[10.5px] uppercase tracking-[0.18em] font-medium" style={{ color: ready ? READY : '#71717a' }}>{ready ? 'Unlocked' : 'Earned'}</span>
      </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick?.(f); }} />
      <button
        type="button" aria-label={photo?.own ? 'Change your photo' : 'Add your own photo'}
        style={light ? { background: 'rgba(255,255,255,0.96)' } : undefined}
        onClick={() => { triggerHaptic('light'); fileRef.current?.click(); }}
        className={`absolute bottom-1 right-1 h-8 w-8 rounded-full border border-white/10 ${light ? 'shadow-sm' : 'bg-[#141516]/90'} text-zinc-300 flex items-center justify-center active:scale-95 transition-transform`}
      >
        <Camera size={14} />
      </button>
      {photo?.own && (
        <button
          type="button" aria-label="Remove your photo" style={light ? { background: 'rgba(255,255,255,0.96)' } : undefined} onClick={() => { triggerHaptic('light'); onRemove?.(); }}
          className={`absolute bottom-1 left-1 h-8 w-8 rounded-full border border-white/10 ${light ? 'shadow-sm' : 'bg-[#141516]/90'} text-zinc-400 flex items-center justify-center active:scale-95 transition-transform`}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

/** A shelf card: quiet surface, hairline border, one thin progress line. */
function TreatCard({ t, selected, bank, onSelect }) {
  const { ACCENT, READY } = useTones();
  const unlocked = bank >= t.kcal;
  const pct = Math.min(100, Math.round((bank / t.kcal) * 100));
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={{ scale: 0.97 }}
      className={`relative snap-start shrink-0 w-[150px] rounded-[20px] border p-3.5 text-left cursor-pointer transition-colors ${
        selected ? 'bg-white/[0.07] border-white/[0.28]' : 'bg-white/[0.025] hover:bg-white/[0.045] border-white/[0.08]'
      }`}
    >
      <span className="flex items-start justify-between">
        <TreatGlyph name={t.name} size={30} className={unlocked ? 'text-[#e8c98a]' : 'text-zinc-400'} />
        {unlocked ? (
          <span className="flex items-center gap-1 text-[10.5px] font-semibold" style={{ color: READY }}><Check size={11} strokeWidth={3} />Ready</span>
        ) : (
          <span className="text-[11px] font-medium text-zinc-500 tabular-nums">{pct}%</span>
        )}
      </span>
      <span className="block mt-4 text-[13px] font-medium text-white leading-snug line-clamp-2 min-h-[2.4em]">{t.name}</span>
      <span className="block mt-0.5 text-[11.5px] text-zinc-500 tabular-nums">{t.kcal} kcal</span>
      <span className="block mt-3 h-[2px] rounded-full bg-white/[0.08] overflow-hidden">
        <span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: unlocked ? READY : ACCENT }} />
      </span>
    </motion.button>
  );
}

export default function MovementArenaCard({
  dashboardData,
  selectedDate,
  onOpenSquadModal,
  onTreatClaimed,
  onSyncWatch,
  isSyncingWatch = false,
}) {
  const { ACCENT, READY, light } = useTones();
  const effectiveDate = selectedDate || getLocalTodayDate();
  const wearableMetrics = dashboardData?.wearable_data || {};

  const [activeTab, setActiveTab] = useState('treats');
  const [state, setState] = useState(() => loadMovementState());
  const [pacts, setPacts] = useState(() => loadSquadPacts());

  // Live walk tracking: the phone's step counter (and watch steps when there are any) feed one session
  const todayStrNow = getLocalTodayDate();
  const ped = usePhonePedometer({ enabled: effectiveDate === todayStrNow, day: effectiveDate });
  const watchSteps = Math.round(Number(wearableMetrics?.steps || 0));
  const walk = useWalkSession({ pedSteps: ped.steps, watchSteps, sensor: ped.permission === 'granted' });
  const [walkSummary, setWalkSummary] = useState(null);
  const [clockTick, setClockTick] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setClockTick(Date.now()), 60000); return () => clearInterval(id); }, []);


  useEffect(() => {
    const synced = syncWearableIntoMovement({
      dateStr: effectiveDate,
      wearableMetrics,
      nutritionData: dashboardData,
    });
    setState(synced);
  }, [
    effectiveDate,
    wearableMetrics?.distance_km,
    wearableMetrics?.steps,
    wearableMetrics?.active_calories,
    dashboardData?.total_protein,
  ]);

  useEffect(() => {
    const onMovUpdate = () => setState(loadMovementState());
    const onPactUpdate = () => setPacts(loadSquadPacts());
    const onDataUpdate = () => setState(loadMovementState());
    const onMealDeleted = (e) => {
      if (e?.detail?.mealId) unlinkClaimedTreatByMealId(e.detail.mealId);
      setState(loadMovementState());
    };
    window.addEventListener('wellora:movement-updated', onMovUpdate);
    window.addEventListener('wellora:pacts-updated', onPactUpdate);
    window.addEventListener('wellora:dataUpdated', onDataUpdate);
    window.addEventListener('wellora:mealDeleted', onMealDeleted);
    return () => {
      window.removeEventListener('wellora:movement-updated', onMovUpdate);
      window.removeEventListener('wellora:pacts-updated', onPactUpdate);
      window.removeEventListener('wellora:dataUpdated', onDataUpdate);
      window.removeEventListener('wellora:mealDeleted', onMealDeleted);
    };
  }, []);

  const updateState = (updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveMovementState(next);
      return next;
    });
  };

  // Telemetry & bank
  const preferredTreats = useMemo(() => getUserPreferredTreats(state), [state]);
  const selectedTreat = useMemo(
    () => preferredTreats.find((t) => t.id === state.selectedTreatId) || preferredTreats[0],
    [preferredTreats, state.selectedTreatId]
  );

  const goalKcal = Number(dashboardData?.caloric_goal || dashboardData?.weight_profile?.plan?.dailyCalorieTarget || 2176);
  const eatenKcal = Number(dashboardData?.total_calories || 0);
  const treatBank = useMemo(
    () => computeTreatBank({ state, dateStr: effectiveDate, wearableMetrics, eatenKcal, goalKcal }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, effectiveDate, wearableMetrics, ped.steps, eatenKcal, goalKcal]
  );

  const gymCandidate = useMemo(
    () => detectWatchGymCandidate({ state, dateStr: effectiveDate, wearableMetrics }),
    [state, effectiveDate, wearableMetrics]
  );

  // Treat search & customize
  const [showCustomizeTreats, setShowCustomizeTreats] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customKcal, setCustomKcal] = useState('200');
  const [treatSearchResults, setTreatSearchResults] = useState([]);
  const [isSearchingFoods, setIsSearchingFoods] = useState(false);
  const treatSearchDebounceRef = useRef(null);

  // City-aware trails state
  const currentCityKey = state.cityKey || 'bengaluru';
  const cityCatalog = CITY_TRAIL_CATALOG[currentCityKey] || CITY_TRAIL_CATALOG.bengaluru;
  const cityRoutes = useMemo(() => getCityRoutes(currentCityKey), [currentCityKey]);
  const activeRoute = useMemo(
    () => cityRoutes.find((r) => r.id === state.activeRouteId) || cityRoutes[0],
    [cityRoutes, state.activeRouteId]
  );
  const routeKm = Number(state.routeDistanceById?.[activeRoute.id] || 0);
  const routePct = Math.min(100, Math.round((routeKm / activeRoute.totalKm) * 100));
  const [selectedLandmarkIdx, setSelectedLandmarkIdx] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  // Gym state: Selected workout + Split + 1-10 Effort + PR
  const [selectedWorkoutIdx, setSelectedWorkoutIdx] = useState(0);
  const [gymSplit, setGymSplit] = useState('chest_bicep');
  const [gymEffort, setGymEffort] = useState(() => gymCandidate?.effortScore || 8);

  useEffect(() => {
    setSelectedWorkoutIdx(0);
  }, [effectiveDate]);
  const [gymPr, setGymPr] = useState('');
  const [gymMin, setGymMin] = useState('');
  const [gymKcalIn, setGymKcalIn] = useState('');
  const [gymHrIn, setGymHrIn] = useState('');

  useEffect(() => {
    if (gymCandidate?.effortScore && gymCandidate.status === 'detected') {
      setGymEffort(gymCandidate.effortScore);
    }
  }, [gymCandidate?.effortScore, gymCandidate?.status]);

  // Treat Handlers
  const handleTreatSearchChange = (e) => {
    const val = e.target.value;
    setCustomName(val);
    if (treatSearchDebounceRef.current) clearTimeout(treatSearchDebounceRef.current);
    if (!val.trim()) {
      setTreatSearchResults([]);
      setIsSearchingFoods(false);
      return;
    }
    setIsSearchingFoods(true);
    treatSearchDebounceRef.current = setTimeout(async () => {
      try {
        await searchFoodsUnified(val, 8, (results) => setTreatSearchResults(results));
      } finally {
        setIsSearchingFoods(false);
      }
    }, 180);
  };

  const handleSelectFoodAsTreat = (foodItem) => {
    const kcal = Math.max(30, Math.round(Number(foodItem.calories) || 180));
    const safeName = String(foodItem.food_name || '').trim();
    if (!safeName) return;
    const newId = `db_${safeName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    const newTreat = {
      id: newId,
      name: safeName,
      emoji: '🍽️',
      kcal,
      protein: Math.round((Number(foodItem.protein) || 0) * 10) / 10,
      carbs: Math.round((Number(foodItem.carbs) || 0) * 10) / 10,
      fats: Math.round((Number(foodItem.fats) || 0) * 10) / 10,
      fibre: Math.round((Number(foodItem.fibre) || 0) * 10) / 10,
      servingUnit: foodItem.serving_unit || 'serving',
      diet: 'all',
      category: 'Food DB',
    };
    triggerHaptic('success');
    playClickSound();
    updateState((prev) => {
      const existing = (prev.customTreats || []).some((t) => t.id === newId);
      const nextCustom = existing ? prev.customTreats : [newTreat, ...(prev.customTreats || [])];
      const nextFavs = [newId, ...(prev.favoriteTreatIds || []).filter((id) => id !== newId)].slice(0, 6);
      return {
        ...prev,
        customTreats: nextCustom,
        favoriteTreatIds: nextFavs,
        selectedTreatId: newId,
      };
    });
    setCustomName('');
    setTreatSearchResults([]);
  };

  const handleToggleFavTreat = (treatId) => {
    triggerHaptic('light');
    playClickSound();
    updateState((prev) => {
      const current = prev.favoriteTreatIds || [];
      const exists = current.includes(treatId);
      let nextFavs;
      if (exists) {
        if (current.length <= 1) return prev;
        nextFavs = current.filter((id) => id !== treatId);
      } else {
        nextFavs = [treatId, ...current].slice(0, 6);
      }
      return {
        ...prev,
        favoriteTreatIds: nextFavs,
        selectedTreatId: nextFavs.includes(prev.selectedTreatId) ? prev.selectedTreatId : nextFavs[0],
      };
    });
  };

  const handleAddCustomTreat = (e) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const kcal = Math.max(40, Math.min(1500, parseInt(customKcal, 10) || 200));
    const newId = `custom_${Date.now()}`;
    const newTreat = {
      id: newId,
      name: customName.trim(),
      emoji: '✦',
      kcal,
      diet: 'all',
      category: 'Custom',
    };
    triggerHaptic('medium');
    playClickSound();
    updateState((prev) => ({
      ...prev,
      customTreats: [newTreat, ...(prev.customTreats || [])],
      favoriteTreatIds: [newId, ...(prev.favoriteTreatIds || [])].slice(0, 6),
      selectedTreatId: newId,
    }));
    setCustomName('');
    setCustomKcal('200');
    setTreatSearchResults([]);
  };

  const handleClaimTreat = async (treat) => {
    if (!treat || treatBank.availableKcal < treat.kcal) return;
    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 50,
      spread: 68,
      origin: { y: 0.72 },
      colors: ['#34d399', '#38bdf8', '#fbbf24'],
    });

    let p = Number(treat.protein) || 0;
    let c = Number(treat.carbs) || 0;
    let f = Number(treat.fats) || 0;
    let fb = Number(treat.fibre) || 0;

    if (p === 0 && c === 0 && f === 0) {
      try {
        const matches = await searchFoodsUnified(treat.name, 1);
        if (matches && matches.length > 0) {
          p = Number(matches[0].protein) || 0;
          c = Number(matches[0].carbs) || 0;
          f = Number(matches[0].fats) || 0;
          fb = Number(matches[0].fibre) || 0;
        }
      } catch {}
    }

    const loggedMeal = await logMealOffline({
      mealName: `${treat.name} (Treat)`,
      calories: treat.kcal,
      protein: p,
      carbs: c,
      fats: f,
      fibre: fb,
      mealType: 'snack',
      dateStr: effectiveDate,
    });

    updateState((prev) => {
      const existing = prev.claimedByDate?.[effectiveDate] || [];
      const next = {
        ...prev,
        claimedByDate: {
          ...prev.claimedByDate,
          [effectiveDate]: [
            ...existing,
            {
              treatId: treat.id,
              mealId: loggedMeal?.id || null,
              name: treat.name,
              kcal: treat.kcal,
              at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ],
        },
      };
      next.streak = recomputeRealStreak(next);
      return next;
    });
    onTreatClaimed?.(treat);
  };

  const handleDeleteClaimedTreat = (idx, claimedItem) => {
    triggerHaptic('medium');
    playClickSound();
    if (claimedItem?.mealId) {
      deleteOfflineMeal(claimedItem.mealId);
    }
    updateState((prev) => {
      const existing = prev.claimedByDate?.[effectiveDate] || [];
      const nextList = existing.filter((_, i) => i !== idx);
      const next = {
        ...prev,
        claimedByDate: {
          ...prev.claimedByDate,
          [effectiveDate]: nextList,
        },
      };
      next.streak = recomputeRealStreak(next);
      return next;
    });
  };

  const handleFinishWalk = () => {
    const snap = walk.snapshot();
    walk.reset();
    if (snap.movingSec < 20) { setWalkSummary(null); return; }
    const startHour = snap.startedAt ? new Date(snap.startedAt).getHours() : new Date().getHours();
    const period = startHour >= 11 && startHour < 17 ? 'lunch' : startHour >= 18 ? 'dinner' : null;
    const qualifies = snap.movingSec >= 540 && snap.steps >= 600;
    playCelebrationChime();
    updateState((prev) => {
      const list = prev.walkSessionsByDate?.[effectiveDate] || [];
      const dayWalks = prev.shatapavaliByDate?.[effectiveDate] || {};
      const next = {
        ...prev,
        walkSessionsByDate: { ...prev.walkSessionsByDate, [effectiveDate]: [...list.filter((s) => s.id !== snap.id), snap] },
        shatapavaliByDate: qualifies && period && !dayWalks[period]?.done
          ? { ...prev.shatapavaliByDate, [effectiveDate]: { ...dayWalks, [period]: { done: true, bonusKcal: 0, stepsApprox: snap.steps, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) } } }
          : prev.shatapavaliByDate,
      };
      next.streak = recomputeRealStreak(next);
      return next;
    });
    const note = snap.source === 'timer' ? 'No step sensor was available, so only the time was saved.' : qualifies && period ? `Counted as your post-${period === 'lunch' ? 'lunch' : 'dinner'} walk.` : '';
    setWalkSummary({ ...snap, note });
  };

  const handleDiscardWalk = () => { triggerHaptic('light'); walk.reset(); };

  const handleRequestLocationCity = async () => {
    setLocationError('');
    setIsLocating(true);
    triggerHaptic('light');
    try {
      const result = await detectCityFromBrowserLocation();
      const routesForCity = getCityRoutes(result.cityKey);
      playCelebrationChime();
      updateState((prev) => ({
        ...prev,
        cityKey: result.cityKey,
        locationLabel: result.displayLabel,
        activeRouteId: routesForCity[0].id,
      }));
    } catch (err) {
      setLocationError(
        err?.code === 1
          ? 'Location permission denied. Allow it in Settings > Wellora > Location, or pick your city below.'
          : err?.code === 3
            ? 'Could not get a location fix in time. Try again, or pick your city below.'
            : err?.message || 'Unable to detect city right now.'
      );
    } finally {
      setIsLocating(false);
    }
  };

  const handleSelectCity = (cityKey) => {
    triggerHaptic('light');
    playClickSound();
    const routesForCity = getCityRoutes(cityKey);
    const cityObj = CITY_TRAIL_CATALOG[cityKey];
    setSelectedLandmarkIdx(null);
    updateState((prev) => ({
      ...prev,
      cityKey,
      locationLabel: `${cityObj.city}, ${cityObj.state}`,
      activeRouteId: routesForCity[0].id,
    }));
  };

  const handleLogRouteDistance = (kmToAdd) => {
    triggerHaptic('medium');
    playWaterDropSound();
    updateState((prev) => {
      const curr = Number(prev.routeDistanceById?.[activeRoute.id] || 0);
      const nextDist = Math.min(activeRoute.totalKm, Number((curr + kmToAdd).toFixed(2)));
      if (nextDist >= activeRoute.totalKm && curr < activeRoute.totalKm) {
        playCelebrationChime();
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.7 } });
      }
      return {
        ...prev,
        routeDistanceById: {
          ...prev.routeDistanceById,
          [activeRoute.id]: nextDist,
        },
      };
    });
  };

  const handleSaveGymSession = () => {
    triggerHaptic('success');
    playCelebrationChime();
    confetti({ particleCount: 45, spread: 60, origin: { y: 0.72 }, colors: ['#c084fc', '#38bdf8', '#a3e635'] });
    const splitObj = GYM_SPLIT_OPTIONS.find((s) => s.key === gymSplit) || GYM_SPLIT_OPTIONS[0];
    const effortMeta = getEffortMeta(gymEffort);

    updateState((prev) => {
      const next = {
        ...prev,
        gymSessionsByDate: {
          ...prev.gymSessionsByDate,
          [effectiveDate]: {
            focus: splitObj.label,
            focusKey: splitObj.key,
            effortScore: effortMeta.score,
            effortLabel: effortMeta.label,
            effortColor: effortMeta.color,
            prText: gymPr.trim() || null,
            ...(gymCandidate.fromWatch
              ? {
                  durationSec: gymCandidate.durationSec || null,
                  durationMin: gymCandidate.durationMin || null,
                  kcal: gymCandidate.kcal || null,
                  totalKcal: gymCandidate.totalKcal || null,
                  avgHr: gymCandidate.avgHr || null,
                  peakHr: gymCandidate.peakHr || null,
                  hrSeries: gymCandidate.hrSeries || [],
                  sourceLabel: gymCandidate.sourceLabel || null,
                  fromWatch: true,
                }
              : (() => {
                  // No watch: take whatever the user typed; anything left blank stays blank (never invented).
                  const mins = Number(gymMin) > 0 ? Math.round(Number(gymMin)) : null;
                  const typedKcal = Number(gymKcalIn) > 0 ? Math.round(Number(gymKcalIn)) : null;
                  const hr = Number(gymHrIn) > 0 ? Math.round(Number(gymHrIn)) : null;
                  const estimate = Math.round((mins || 45) * (3 + effortMeta.score * 0.5));
                  return {
                    durationSec: mins ? mins * 60 : null,
                    durationMin: mins,
                    kcal: typedKcal || estimate,
                    kcalEstimated: !typedKcal,
                    totalKcal: null,
                    avgHr: hr,
                    peakHr: null,
                    hrSeries: [],
                    sourceLabel: 'Logged manually',
                    fromWatch: false,
                  };
                })()),
            at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        },
      };
      next.streak = recomputeRealStreak(next);
      return next;
    });
    setGymPr('');
    setGymMin('');
    setGymKcalIn('');
    setGymHrIn('');
  };

  // Calculations
  const treatTargetKcal = selectedTreat?.kcal || 210;
  const treat = treatProgress(treatBank, treatTargetKcal);
  const treatUnlockPct = treat.pct;
  const remainingForTreat = treat.remaining;
  const recentCadences = Object.values(state.walkSessionsByDate || {}).flat().slice(-12).map((x) => x.cadence).filter(Boolean);
  const togo = walkEquivalent({
    remainingKcal: remainingForTreat,
    activeBurn: Number(wearableMetrics?.active_calories || 0),
    steps: Math.max(watchSteps, ped.steps),
    strideM: ped.distanceKm > 0 && ped.steps > 0 ? (ped.distanceKm * 1000) / ped.steps : 0.7,
    recentCadences,
  });
  const walkMinsNeeded = togo.mins;

  // Today's activity, from a watch when there is one, otherwise this phone
  const watchSource = watchSteps > 0 && watchSteps >= ped.steps && dashboardData?.wearable_source !== 'phone_pedometer';
  const todayMetrics = {
    steps: Math.max(watchSteps, ped.steps),
    distanceKm: watchSource ? Number(wearableMetrics?.distance_km || 0) : ped.distanceKm,
    kcal: Math.round(watchSource ? Number(wearableMetrics?.active_calories || 0) : ped.activeKcal),
    source: watchSource ? 'watch' : 'phone',
  };
  const sessionsByDate = state.walkSessionsByDate || {};
  const nowHour = new Date(clockTick).getHours() + new Date(clockTick).getMinutes() / 60;
  const pace = projectUnlock({ remainingKcal: remainingForTreat, walkMins: walkMinsNeeded, nowHour, usualHour: usualWalkHour(sessionsByDate, effectiveDate) });
  const plan = treatBank.owedKcal > 0
    ? { fits: false, text: `You are ${treatBank.owedKcal} kcal over today's budget, so your burn pays that off before it counts towards a treat.` }
    : remainingForTreat === 0 ? { fits: true, text: 'Paid for by the calories you burned.' } : null;
  const week = weekMarks({ state, todayStr: effectiveDate });
  const lastMealMs = (dashboardData?.recent_meals || []).map((m) => Date.parse(m.created_at || m.timestamp || '')).filter((n) => n && n <= clockTick).sort((a, b) => b - a)[0];
  const minsSinceMeal = lastMealMs ? Math.round((clockTick - lastMealMs) / 60000) : null;
  const mealNudge = effectiveDate === todayStrNow && minsSinceMeal != null && minsSinceMeal >= 5 && minsSinceMeal <= 120
    ? `You ate ${minsSinceMeal} min ago. A 10-minute walk now helps flatten your glucose spike.` : '';
  const walkLive = walk.status !== 'idle';

  // The moment a treat unlocks: one soft haptic, no fireworks
  const wasReady = useRef(null);
  useEffect(() => {
    const ready = remainingForTreat === 0;
    if (wasReady.current === false && ready) triggerHaptic('success');
    wasReady.current = ready;
  }, [remainingForTreat]);

  const [ownPhotos, setOwnPhotos] = useState({});
  const ownPhoto = ownPhotos[selectedTreat?.id] ?? getUserTreatPhoto(selectedTreat?.id);
  const handlePickPhoto = async (file) => {
    try {
      const data = await saveUserTreatPhoto(selectedTreat?.id, file);
      setOwnPhotos((p) => ({ ...p, [selectedTreat.id]: data }));
    } catch { /* not an image or storage is full: keep the current picture */ }
  };
  const handleRemovePhoto = () => {
    removeUserTreatPhoto(selectedTreat?.id);
    setOwnPhotos((p) => ({ ...p, [selectedTreat.id]: null }));
  };
  const cycleTreat = (dir) => {
    const i = preferredTreats.findIndex((t) => t.id === selectedTreat?.id);
    const next = preferredTreats[(i + dir + preferredTreats.length) % preferredTreats.length];
    if (!next || next.id === selectedTreat?.id) return;
    triggerHaptic('light');
    updateState((prev) => ({ ...prev, selectedTreatId: next.id }));
  };

  const effortMeta = getEffortMeta(gymEffort);
  const primaryPact = pacts[0];

  return (
    <div className="space-y-5 select-none">
      {/* ── STATS: streak, shields, bank ── */}
      <div className="grid grid-cols-3 divide-x divide-white/[0.07] rounded-2xl border border-white/[0.07] bg-white/[0.025]">
        {[
          { l: 'Streak', v: state.streak.count, u: state.streak.count === 1 ? 'day' : 'days', tip: '' },
          { l: 'Shields', v: state.streak.shields, u: `of ${state.streak.maxShields}`, tip: 'Auto-protects your streak on missed days. Earned every 3 active days.' },
          { l: 'Treat bank', v: treatBank.availableKcal, u: 'kcal', tip: '' },
        ].map((s) => (
          <div key={s.l} title={s.tip || undefined} className="px-4 py-3">
            <div className="text-[10.5px] uppercase tracking-[0.14em] text-zinc-500 font-medium">{s.l}</div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="font-display text-[21px] font-semibold text-white tabular-nums leading-none">{s.v}</span>
              <span className="text-[11.5px] text-zinc-500">{s.u}</span>
            </div>
          </div>
        ))}
      </div>

      {/* ── TABS: same capsule as the Home screen ── */}
      <div className="relative select-none w-full grid grid-cols-4 p-[3px] rounded-full bg-white/[0.03] border border-white/[0.07]">
        {ARENA_TABS.map((tab) => {
          const isCurrent = activeTab === tab.key;
          const TabIcon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => { triggerHaptic('light'); playClickSound(); setActiveTab(tab.key); }}
              className={`relative py-[7px] text-[12px] tracking-[0.02em] transition-colors cursor-pointer flex items-center justify-center gap-1.5 rounded-full active:scale-95 ${isCurrent ? 'text-white font-semibold' : 'text-zinc-500 hover:text-zinc-300 font-medium'}`}
            >
              {isCurrent && (
                <motion.span layoutId="arena-segment-pill" className="absolute inset-0 rounded-full bg-white/[0.08] border border-white/[0.10]"
                  style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.07)' }}
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }} />
              )}
              <TabIcon className="relative w-[13px] h-[13px] transition-colors" style={{ color: isCurrent ? tab.tint : undefined }} />
              <span className="relative">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── AUTO-DETECTED WORKOUT BANNER (APPEARS WHEN WATCH WORKOUT READY) ── */}
      {gymCandidate.status === 'detected' && activeTab !== 'gym' && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => {
            triggerHaptic('medium');
            playClickSound();
            setActiveTab('gym');
          }}
          className="w-full p-3.5 rounded-2xl bg-zinc-900/80 border border-lime-400/30 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-lime-400/15 border border-lime-400/30 flex items-center justify-center text-lime-300">
              <Watch size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">{gymCandidate.activityLabel}</span>
                <span className="text-[11px] font-bold text-lime-400 tabular-nums">
                  {gymCandidate.kcal} KCAL
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Synced from {gymCandidate.sourceLabel} • Tap to tag split &amp; effort
              </p>
            </div>
          </div>
          <ChevronRight size={16} className="text-zinc-400 shrink-0" />
        </motion.button>
      )}

      {/* ═══ TAB CONTENT ═══ */}
      <AnimatePresence mode="wait">
        {/* ─── TAB 1: TREATS ─── */}
        {activeTab === 'treats' && (
          <motion.div
            key="arena-treats"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            {/* Hero: today's treat */}
            <div className="relative overflow-hidden rounded-[28px] border border-white/[0.08] px-5 pt-4 pb-5"
              style={light
                ? { background: 'linear-gradient(180deg,#ffffff,#f6f3fc)', borderColor: 'rgba(100,80,160,0.14)', boxShadow: '0 18px 36px -22px rgba(70,50,130,0.4), 0 1px 3px rgba(70,50,130,0.06)' }
                : { background: 'linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.015) 40%), #0c0d0d' }}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">
                  {remainingForTreat === 0 ? 'Treat unlocked' : 'Earn your treat'}
                </span>
                <button
                  type="button"
                  onClick={() => { triggerHaptic('light'); setShowCustomizeTreats((v) => !v); }}
                  className="h-7 px-3 rounded-full text-[11.5px] font-medium text-zinc-300 border border-white/[0.1] hover:bg-white/[0.06] cursor-pointer transition-colors"
                >
                  {showCustomizeTreats ? 'Done' : 'Edit'}
                </button>
              </div>

              {walkLive && (
                <button
                  type="button"
                  onClick={() => { triggerHaptic('light'); setActiveTab('walk'); }}
                  className="mt-3 w-full h-10 px-3.5 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-between text-left cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <span className="flex items-center gap-2 text-[12.5px] text-white">
                    <span className={`w-1.5 h-1.5 rounded-full ${walk.status === 'running' && !walk.idle ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`} />
                    {walk.status === 'paused' ? 'Walk paused' : 'Walking'} <span className="text-zinc-400 tabular-nums">{formatClock(walk.movingSec)}</span>
                  </span>
                  <span className="text-[12px] text-zinc-400 tabular-nums">{walk.steps.toLocaleString('en-US')} steps · <b className="text-white font-medium">+{walk.kcal} kcal</b></span>
                </button>
              )}

              <motion.div
                className="touch-pan-y"
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.3}
                onDragEnd={(_, info) => { if (info.offset.x < -50) cycleTreat(1); else if (info.offset.x > 50) cycleTreat(-1); }}
              >
                <div className="mt-4">
                  <TreatDial pct={treatUnlockPct} ready={remainingForTreat === 0} name={selectedTreat?.name} id={selectedTreat?.id} ownSrc={ownPhoto} onPick={handlePickPhoto} onRemove={handleRemovePhoto} />
                </div>

                <div className="text-center mt-5">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div key={selectedTreat?.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                      <h2 className="font-display text-[20px] font-semibold text-white leading-tight tracking-tight">{selectedTreat?.name}</h2>
                      <p className="mt-1 text-[12.5px] text-zinc-500 tabular-nums">{treatTargetKcal} kcal</p>
                    </motion.div>
                  </AnimatePresence>
                  {preferredTreats.length > 1 && (
                    <div className="mt-3 flex items-center justify-center gap-1.5">
                      {preferredTreats.map((t) => (
                        <span key={t.id} className={`h-1 rounded-full transition-all ${t.id === selectedTreat?.id ? 'w-4 bg-white/70' : 'w-1 bg-white/20'}`} />
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>

              <div className="mt-5 pt-4 border-t border-white/[0.07]">
                <div className="flex items-baseline justify-between">
                  <span className="flex items-baseline gap-1.5">
                    <span className="font-display text-[18px] font-semibold text-white tabular-nums leading-none">{treat.done}</span>
                    <span className="text-[12px] text-zinc-500">of {treat.needed} kcal burned</span>
                  </span>
                  <span className="text-[12px] text-zinc-400 tabular-nums">
                    {remainingForTreat === 0 ? 'Done' : `${remainingForTreat} kcal to go`}
                  </span>
                </div>
                <div className="mt-2.5 h-[3px] rounded-full bg-white/[0.08] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: remainingForTreat === 0 ? READY : ACCENT }}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(treatUnlockPct, 1)}%` }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              </div>

              {remainingForTreat > 0 && (
                <div className="mt-3.5 grid grid-cols-3 divide-x divide-white/[0.07] rounded-xl border border-white/[0.07] bg-white/[0.02]">
                  {[
                    [togo.steps.toLocaleString('en-US'), 'steps to go'],
                    [`${togo.km} km`, 'on foot'],
                    [`${togo.mins} min`, `at ${togo.cadence} spm`],
                  ].map(([v, l]) => (
                    <div key={l} className="px-3 py-2.5 text-center">
                      <div className="font-display text-[15px] font-semibold text-white tabular-nums leading-none">{v}</div>
                      <div className="mt-1.5 text-[10.5px] text-zinc-500">{l}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 space-y-2">
                <p className="flex items-start gap-2 text-[12.5px] leading-snug text-zinc-400">
                  <Clock size={13} className="mt-[2px] shrink-0 text-zinc-500" />
                  <span>{pace.text}</span>
                </p>
                {plan && (
                  <p className={`flex items-start gap-2 text-[12.5px] leading-snug ${plan.fits ? 'text-zinc-400' : 'text-amber-200/80'}`}>
                    <Check size={13} className={`mt-[2px] shrink-0 ${plan.fits ? 'text-zinc-500' : 'text-amber-300/80'}`} />
                    <span>{plan.text}</span>
                  </p>
                )}
              </div>

              <div className="mt-4">
                {remainingForTreat === 0 ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleClaimTreat(selectedTreat);
                    }}
                    className="w-full h-12 rounded-2xl bg-white text-black text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <Trophy size={15} />
                    Claim {selectedTreat?.name}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => { triggerHaptic('light'); setActiveTab('walk'); }}
                    className="w-full h-12 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] text-white text-[13.5px] font-medium flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
                  >
                    <Footprints size={15} className="text-zinc-400" />
                    Start a 10-min walk
                  </button>
                )}
              </div>

              {treatBank.claimedList.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-white/[0.07] space-y-2">
                  <span className="text-[10.5px] uppercase tracking-[0.16em] text-zinc-600 font-medium">Claimed today</span>
                  <div className="flex flex-wrap gap-1.5">
                    {treatBank.claimedList.map((c, i) => (
                      <span
                        key={c.mealId || `${c.treatId}_${i}`}
                        className="inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-zinc-300 text-[11px] font-medium"
                      >
                        <TreatGlyph name={c.name} size={14} />
                        <span>{c.name} ({c.kcal})</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteClaimedTreat(i, c)}
                          aria-label={`Delete claimed treat ${c.name}`}
                          title="Remove treat & refund Treat Bank"
                          className="p-0.5 rounded hover:bg-rose-500/25 text-zinc-500 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <X size={12} strokeWidth={2.5} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* This week */}
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">This week</span>
                <span className="text-[11.5px] text-zinc-500 tabular-nums">{week.filter((d) => d.claimed).length} treats · {week.filter((d) => d.walked).length} active days</span>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1">
                {week.map((d) => (
                  <div key={d.date} className="flex flex-col items-center gap-1.5">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${
                      d.claimed ? 'border-[#e8c98a]/60 bg-[#e8c98a]/10' : d.walked ? 'border-[#c8d97a]/50 bg-[#c8d97a]/10' : 'border-white/[0.08]'
                    } ${d.isToday ? 'ring-1 ring-white/30 ring-offset-2 ring-offset-[#0b0c0c]' : ''}`}>
                      {d.claimed ? <Check size={13} strokeWidth={3} className="text-[#e8c98a]" /> : d.walked ? <span className="w-1.5 h-1.5 rounded-full bg-[#c8d97a]" /> : null}
                    </span>
                    <span className={`text-[10px] ${d.isToday ? 'text-white font-semibold' : 'text-zinc-600'}`}>{d.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Shelf */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Your treats</span>
                <span className="text-[11.5px] text-zinc-500 tabular-nums">{treatBank.availableKcal} kcal available</span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x">
                {[...preferredTreats]
                  .sort((x, y) => Number(treatBank.availableKcal >= y.kcal) - Number(treatBank.availableKcal >= x.kcal) || x.kcal - y.kcal)
                  .map((t) => (
                    <TreatCard
                      key={t.id}
                      t={t}
                      selected={t.id === selectedTreat?.id}
                      bank={treatBank.availableKcal}
                      onSelect={() => {
                        triggerHaptic('light');
                        playClickSound();
                        updateState((prev) => ({ ...prev, selectedTreatId: t.id }));
                      }}
                    />
                  ))}
              </div>
            </div>

            {/* Customize & Food Database Search Drawer */}
            <AnimatePresence>
              {showCustomizeTreats && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-4 rounded-3xl bg-zinc-900/90 border border-white/[0.1] space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">Your Craving Roster (max 6)</span>
                      <button
                        type="button"
                        onClick={() => setShowCustomizeTreats(false)}
                        className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {getAllAvailableTreats(state).map((t) => {
                        const active = (state.favoriteTreatIds || []).includes(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleToggleFavTreat(t.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-medium border flex items-center gap-1.5 cursor-pointer transition-all ${
                              active
                                ? 'bg-lime-400/15 border-lime-400/40 text-lime-200'
                                : 'bg-white/[0.03] border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            <span>{t.name}</span>
                            <span className="text-[10px] opacity-70 tabular-nums">{t.kcal}</span>
                            {active && <Check size={10} />}
                          </button>
                        );
                      })}
                    </div>

                    {/* Food Database Search Bar */}
                    <div className="pt-2.5 border-t border-white/10 space-y-2.5">
                      <form onSubmit={handleAddCustomTreat} className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                          <input
                            type="text"
                            value={customName}
                            onChange={handleTreatSearchChange}
                            placeholder="Search 4,500+ foods (e.g. Corner House, Dosa, Oreo)..."
                            className="w-full bg-black/50 border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-lime-400/50"
                          />
                        </div>
                        <input
                          type="number"
                          min="40"
                          max="1500"
                          value={customKcal}
                          onChange={(e) => setCustomKcal(e.target.value)}
                          title="Custom kcal"
                          className="w-16 bg-black/50 border border-white/10 rounded-xl px-2 py-2 text-xs text-white tabular-nums"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-2 rounded-xl bg-lime-400 text-stone-950 font-bold text-xs flex items-center gap-1 cursor-pointer active:scale-95"
                        >
                          <Plus size={12} />
                          <span>Add</span>
                        </button>
                      </form>

                      {customName.trim() && (
                        <div className="max-h-48 overflow-y-auto rounded-2xl bg-black/70 border border-white/10 divide-y divide-white/[0.06]">
                          {isSearchingFoods && treatSearchResults.length === 0 ? (
                            <div className="px-3.5 py-2.5 text-xs text-zinc-400">Searching database...</div>
                          ) : treatSearchResults.length > 0 ? (
                            treatSearchResults.map((food, idx) => (
                              <button
                                key={`${food.food_name}_${idx}`}
                                type="button"
                                onClick={() => handleSelectFoodAsTreat(food)}
                                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-lime-400/10 transition-colors cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-white truncate">{food.food_name}</p>
                                  <p className="text-[10px] text-zinc-400 truncate">
                                    {food.serving_unit || '1 serving'} • {Math.round(food.protein || 0)}g protein
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="text-xs font-bold text-lime-400 tabular-nums">
                                    {Math.round(food.calories || 0)} kcal
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-white/10 text-white text-[10px] font-bold">
                                    + Pick
                                  </span>
                                </div>
                              </button>
                            ))
                          ) : (
                            <div className="px-3.5 py-2.5 text-[11px] text-zinc-400">
                              No food DB match — tap <strong className="text-white">+ Add</strong> to save custom.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* ─── TAB 2: WALK TRACKER ─── */}
        {activeTab === 'walk' && (
          <motion.div
            key="arena-walk"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <WalkTracker
              walk={walk}
              sensorState={ped.permission}
              onStartSensor={ped.start}
              today={todayMetrics}
              treat={selectedTreat ? { name: selectedTreat.name, pct: treatUnlockPct } : null}
              mealNudge={mealNudge}
              sessionsToday={state.walkSessionsByDate?.[effectiveDate] || []}
              state={state}
              todayStr={effectiveDate}
              summary={walkSummary}
              onDismissSummary={() => setWalkSummary(null)}
              onFinish={handleFinishWalk}
              onDiscard={handleDiscardWalk}
            />
          </motion.div>
        )}

        {/* ─── TAB 3: CITY-UNIQUE PARKS & TRAILS ─── */}
        {activeTab === 'trails' && (
          <motion.div
            key="arena-trails"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            {/* City Location Bar */}
            <div className="p-4 rounded-3xl bg-zinc-900/75 border border-white/[0.08] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-400/25 flex items-center justify-center text-cyan-300">
                    <Navigation size={14} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                      Local Trails For
                    </span>
                    <p className="text-xs font-bold text-white">
                      {state.locationLabel || `${cityCatalog.city}, ${cityCatalog.state}`}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRequestLocationCity}
                  disabled={isLocating}
                  className="px-3 py-1.5 rounded-full bg-cyan-400 hover:bg-cyan-300 text-stone-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-60"
                >
                  <MapPin size={12} />
                  <span>{isLocating ? 'Locating...' : 'Use My Location'}</span>
                </button>
              </div>

              {locationError && (
                <p className="text-[11px] text-amber-300">{locationError}</p>
              )}

              {/* City Switcher Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {Object.entries(CITY_TRAIL_CATALOG).map(([key, obj]) => {
                  const active = key === currentCityKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectCity(key)}
                      className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-black border-white'
                          : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {obj.city}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* City Route Selector */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {cityRoutes.map((r) => {
                const active = r.id === activeRoute.id;
                const d = Number(state.routeDistanceById?.[r.id] || 0);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      playClickSound();
                      setSelectedLandmarkIdx(null);
                      updateState((prev) => ({ ...prev, activeRouteId: r.id }));
                    }}
                    className={`shrink-0 px-3.5 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-zinc-900 border-cyan-400/45 text-white'
                        : 'bg-zinc-900/50 border-white/[0.07] text-zinc-400 hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-bold">{r.name}</div>
                    <div className="text-[10px] text-zinc-400 mt-0.5 tabular-nums">
                      {r.area} • {d.toFixed(1)}/{r.totalKm} km
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Trail Progress & Checkpoints */}
            <div className="p-5 rounded-3xl bg-zinc-900/75 border border-white/[0.08] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">
                    {activeRoute.area} • {activeRoute.terrain}
                  </span>
                  <h3 className="font-display text-base font-bold text-white mt-0.5">
                    {activeRoute.name}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-white tabular-nums">
                    {routeKm.toFixed(1)} / {activeRoute.totalKm} km
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLogRouteDistance(1.0)}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[11px] font-bold cursor-pointer active:scale-95"
                  >
                    +1 km
                  </button>
                </div>
              </div>

              <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${activeRoute.accent[0]}, ${activeRoute.accent[1]})`,
                  }}
                  initial={{ width: 0 }}
                  animate={{ width: `${routePct}%` }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {activeRoute.landmarks.map((lm, idx) => {
                  const unlocked = routeKm >= lm.km;
                  const isFocused = selectedLandmarkIdx === idx;
                  return (
                    <button
                      key={lm.title}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setSelectedLandmarkIdx(isFocused ? null : idx);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        unlocked
                          ? isFocused
                            ? 'bg-cyan-500/20 border-cyan-400/50'
                            : 'bg-white/[0.05] border-white/15 hover:bg-white/[0.09]'
                          : 'bg-white/[0.02] border-white/5 opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold tabular-nums text-cyan-300">
                          {lm.km} km
                        </span>
                        {unlocked ? (
                          <Check size={11} className="text-emerald-400" />
                        ) : (
                          <MapPin size={11} className="text-zinc-500" />
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-white mt-1 line-clamp-1">
                        {lm.title}
                      </p>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const unlockedList = activeRoute.landmarks.filter((l) => routeKm >= l.km);
                const activeCard =
                  selectedLandmarkIdx !== null
                    ? activeRoute.landmarks[selectedLandmarkIdx]
                    : unlockedList[unlockedList.length - 1] || activeRoute.landmarks[0];
                return (
                  <div className="p-3 rounded-xl bg-black/40 border border-white/[0.07] text-xs text-zinc-300">
                    <span className="font-bold text-white">{activeCard.title}: </span>
                    {activeCard.note}
                  </div>
                );
              })()}
            </div>
          </motion.div>
        )}

        {/* ─── TAB 4: APPLE FITNESS-INSPIRED GYM + ALL DAILY WORKOUTS + 1–10 EFFORT ─── */}
        {activeTab === 'gym' && (() => {
          const allDayWorkouts = gymCandidate.allWorkouts || [];
          const focusedWorkout = allDayWorkouts[selectedWorkoutIdx] || gymCandidate.watchWorkout || null;
          const activeEffortMeta = focusedWorkout?.effort_score ? getEffortMeta(focusedWorkout.effort_score) : null;

          return (
          <motion.div
            key="arena-gym"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-4"
          >
            <HevyGymPanel date={effectiveDate} />

            {/* All Workouts Logged on Selected Date (Apple Fitness Style) */}
            {allDayWorkouts.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                    Workouts ({allDayWorkouts.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => onSyncWatch?.()}
                    disabled={isSyncingWatch}
                    className="text-[11px] font-semibold text-lime-400 hover:text-lime-300 cursor-pointer"
                  >
                    {isSyncingWatch ? 'Syncing...' : 'Refresh Watch'}
                  </button>
                </div>

                <div className="space-y-2">
                  {allDayWorkouts.map((w, idx) => {
                    const isFocused = idx === selectedWorkoutIdx;
                    const wEffort = getEffortMeta(w.effort_score || 5);
                    return (
                      <button
                        key={w.id || `${w.label}_${idx}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          playClickSound();
                          setSelectedWorkoutIdx(idx);
                        }}
                        className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all cursor-pointer active:scale-[0.99] ${
                          isFocused
                            ? 'bg-zinc-900/95 border-white/25 shadow-lg'
                            : 'bg-zinc-900/55 border-white/[0.07] hover:bg-zinc-900/80'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Mini Apple Fitness Effort Bars */}
                          <div className="flex items-end gap-[2px] h-5 w-6 shrink-0">
                            {[1, 2, 3, 4].map((bar) => {
                              const filled = wEffort.score >= bar * 2.5 - 1.5;
                              return (
                                <div
                                  key={bar}
                                  className="flex-1 rounded-sm"
                                  style={{
                                    height: `${35 + bar * 16}%`,
                                    backgroundColor: filled ? wEffort.color : 'rgba(255,255,255,0.12)',
                                  }}
                                />
                              );
                            })}
                          </div>

                          <div className="min-w-0">
                            <p className="font-display font-bold text-sm text-white truncate">
                              {w.label}
                            </p>
                            <div className="flex items-center gap-2 text-xs mt-0.5">
                              <span
                                className="inline-flex items-center gap-1 font-bold"
                                style={{ color: wEffort.color }}
                              >
                                <span
                                  className="w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-extrabold"
                                  style={{ backgroundColor: wEffort.tint }}
                                >
                                  {wEffort.score}
                                </span>
                                {wEffort.label}
                              </span>
                              {w.distance_km > 0 && (
                                <span className="text-cyan-300 font-semibold tabular-nums">
                                  • {w.distance_km} KM
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-display font-bold text-sm text-amber-300 tabular-nums">
                            {formatDurationClock(w.duration_sec || (w.duration_min || 1) * 60)}
                          </p>
                          <p className="text-[11px] font-bold text-lime-400 tabular-nums">
                            {Math.round(w.active_kcal || 0)} KCAL
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Focused Watch Workout Detail Card */}
            {(focusedWorkout || (gymCandidate.status === 'tagged' && (gymCandidate.session?.durationSec || gymCandidate.session?.avgHr || gymCandidate.session?.fromWatch))) && (
              <div className="p-5 rounded-3xl bg-zinc-900/80 border border-white/[0.08] space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-medium">
                      {focusedWorkout || gymCandidate.session?.fromWatch ? <Watch size={12} className="text-lime-400" /> : <Dumbbell size={12} className="text-lime-400" />}
                      <span>
                        {focusedWorkout?.source || gymCandidate.session?.sourceLabel || 'Logged manually'}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-white mt-0.5 leading-tight">
                      {focusedWorkout?.label || gymCandidate.session?.focus || 'Workout'}
                    </h3>
                    {Math.round(focusedWorkout?.active_kcal || gymCandidate.session?.kcal || 0) > 0 && (
                      <div className="font-display text-2xl font-extrabold text-lime-400 tabular-nums leading-none mt-1">
                        {gymCandidate.session?.kcalEstimated && !focusedWorkout ? '~' : ''}{Math.round(focusedWorkout?.active_kcal || gymCandidate.session?.kcal || 0)} KCAL
                      </div>
                    )}
                  </div>

                  {activeEffortMeta && (
                    <div className="px-3 py-1.5 rounded-2xl bg-black/40 border border-white/[0.08] flex items-center gap-2">
                      <span
                        className="w-5 h-5 rounded-full text-[11px] font-extrabold flex items-center justify-center"
                        style={{ backgroundColor: activeEffortMeta.tint, color: activeEffortMeta.color }}
                      >
                        {activeEffortMeta.score}
                      </span>
                      <span className="text-xs font-bold" style={{ color: activeEffortMeta.color }}>
                        {activeEffortMeta.label}
                      </span>
                    </div>
                  )}
                </div>

                {focusedWorkout?.effort_source && (
                  <p className="text-[10.5px] text-zinc-500 -mt-1">
                    Effort from {focusedWorkout.effort_source === 'rated' ? 'your rating in Health' : focusedWorkout.effort_source === 'estimated' ? "Apple's estimate" : focusedWorkout.effort_source === 'metadata' ? 'workout data' : 'heart rate'}
                    {focusedWorkout.effort_debug ? ` · ${focusedWorkout.effort_debug}` : ''}
                  </p>
                )}

                {/* Workout details: only what exists (watch data, or what the user typed) */}
                {(() => {
                  const w = focusedWorkout;
                  const ses = gymCandidate.session;
                  const dur = w ? w.duration_sec : ses?.durationSec;
                  const act = w ? w.active_kcal : ses?.kcal;
                  const tot = w ? w.total_kcal : ses?.totalKcal;
                  const hr = w ? w.avg_hr : ses?.avgHr;
                  const est = !w && ses?.kcalEstimated;
                  const cells = [
                    dur ? ['Workout Time', formatDurationClock(dur), 'text-amber-300'] : null,
                    act ? [est ? 'Est. Active Kilocalories' : 'Active Kilocalories', `${est ? '~' : ''}${Math.round(act)} KCAL`, 'text-rose-400'] : null,
                    tot ? ['Total Kilocalories', `${Math.round(tot)} KCAL`, 'text-rose-400'] : null,
                    hr ? ['Avg. Heart Rate', `${hr} BPM`, 'text-orange-400'] : null,
                    w?.distance_km > 0 ? ['Distance', `${w.distance_km} KM`, 'text-cyan-400'] : null,
                  ].filter(Boolean);
                  if (!cells.length) return null;
                  return (
                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
                      {cells.map(([k, v, c]) => (
                        <div key={k}>
                          <p className="text-[11px] text-zinc-400">{k}</p>
                          <p className={`font-display text-lg font-bold tabular-nums ${c}`}>{v}</p>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {/* Heart Rate Bar Sparkline (when Watch HR series is present) */}
                {(() => {
                  // never borrow another workout's heart rate (e.g. an iPhone-tracked walk has none)
                  const series = focusedWorkout
                    ? (focusedWorkout.hr_series || [])
                    : gymCandidate.session?.hrSeries || [];
                  if (series.length === 0) return null;
                  const minHr = Math.min(...series);
                  const maxHr = Math.max(...series);
                  const span = Math.max(15, maxHr - minHr);
                  return (
                    <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-zinc-400 flex items-center gap-1">
                          <HeartPulse size={12} className="text-rose-400" />
                          <span>Heart Rate Curve</span>
                        </span>
                        <span className="text-zinc-300 font-semibold tabular-nums">Peak {focusedWorkout?.peak_hr || maxHr} BPM</span>
                      </div>
                      <div className="h-14 flex items-end gap-[3px] px-1">
                        {series.map((bpm, idx) => {
                          const hPct = Math.max(18, Math.round(((bpm - minHr) / span) * 100));
                          const barColor =
                            bpm >= 150 ? 'bg-rose-400' : bpm >= 130 ? 'bg-amber-400' : 'bg-emerald-400';
                          return (
                            <div
                              key={idx}
                              className={`flex-1 rounded-full ${barColor} opacity-90`}
                              style={{ height: `${hPct}%` }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Workout Split + 1-10 Effort Rating Logger */}
            {gymCandidate.status === 'tagged' ? (
              <div className="p-4 rounded-3xl bg-zinc-900/75 border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-full font-display font-extrabold text-sm flex items-center justify-center border"
                    style={{
                      backgroundColor: `${gymCandidate.session.effortColor || '#c084fc'}22`,
                      borderColor: `${gymCandidate.session.effortColor || '#c084fc'}66`,
                      color: gymCandidate.session.effortColor || '#c084fc',
                    }}
                  >
                    {gymCandidate.session.effortScore || 8}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-display font-bold text-sm text-white">
                        {gymCandidate.session.focus}
                      </h4>
                      <span
                        className="text-xs font-bold"
                        style={{ color: gymCandidate.session.effortColor || '#c084fc' }}
                      >
                        {gymCandidate.session.effortLabel || 'Hard'}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Logged at {gymCandidate.session.at}
                      {gymCandidate.session.prText ? ` • PR: ${gymCandidate.session.prText}` : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    updateState((prev) => {
                      const copy = { ...prev.gymSessionsByDate };
                      delete copy[effectiveDate];
                      return { ...prev, gymSessionsByDate: copy };
                    });
                  }}
                  className="text-xs text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw size={12} />
                  <span>Edit</span>
                </button>
              </div>
            ) : (
              <div className="p-5 rounded-3xl bg-zinc-900/75 border border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">
                    Log Workout Split &amp; Effort
                  </span>
                  {!gymCandidate.watchWorkout && (
                    <button
                      type="button"
                      onClick={() => onSyncWatch?.()}
                      disabled={isSyncingWatch}
                      className="text-[11px] font-semibold text-lime-400 hover:text-lime-300 cursor-pointer"
                    >
                      {isSyncingWatch ? 'Checking Watch...' : 'Sync Watch Workouts'}
                    </button>
                  )}
                </div>

                {/* Split Selector */}
                <div className="flex flex-wrap gap-1.5">
                  {GYM_SPLIT_OPTIONS.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setGymSplit(s.key);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        gymSplit === s.key
                          ? 'bg-white text-black border-white'
                          : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                {/* Apple Fitness-Style Effort 1–10 Rating Bar */}
                <div className="p-4 rounded-2xl bg-black/45 border border-white/[0.07] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-300">Workout Effort (1–10)</span>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center"
                        style={{ backgroundColor: effortMeta.tint, color: effortMeta.color }}
                      >
                        {effortMeta.score}
                      </span>
                      <span className="font-display font-bold text-sm" style={{ color: effortMeta.color }}>
                        {effortMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* Interactive 1–10 Ascending Effort Bars */}
                  <div className="grid grid-cols-10 gap-1.5 items-end h-12 pt-1">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
                      const active = val <= gymEffort;
                      const valMeta = getEffortMeta(val);
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            playClickSound();
                            setGymEffort(val);
                          }}
                          className="h-full flex flex-col items-center justify-end gap-1 cursor-pointer group"
                          title={`Effort ${val}/10`}
                        >
                          <div
                            className="w-full rounded-md transition-all duration-200"
                            style={{
                              height: `${28 + val * 7}%`,
                              backgroundColor: active ? effortMeta.color : 'rgba(255,255,255,0.1)',
                              opacity: active ? 1 : 0.45,
                            }}
                          />
                          <span
                            className={`text-[10px] font-bold tabular-nums ${
                              val === gymEffort ? 'text-white' : 'text-zinc-500'
                            }`}
                          >
                            {val}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* No watch connected: optional manual numbers (leave blank to just log the effort) */}
                {!gymCandidate.watchWorkout && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-zinc-500">No watch connected? Add details if you like, or leave them blank and just log your effort.</p>
                    <div className="grid grid-cols-3 gap-2">
                      {[['Minutes', gymMin, setGymMin, 'min'], ['Calories', gymKcalIn, setGymKcalIn, 'kcal'], ['Avg HR', gymHrIn, setGymHrIn, 'bpm']].map(([label, val, set, unit]) => (
                        <label key={label} className="block rounded-xl bg-black/45 border border-white/10 px-3 py-2">
                          <span className="block text-[10px] uppercase tracking-wider text-zinc-500">{label}</span>
                          <span className="flex items-baseline gap-1">
                            <input type="number" inputMode="numeric" min="0" value={val} onChange={(e) => set(e.target.value)} placeholder="--"
                              className="w-full bg-transparent text-sm font-semibold text-white placeholder-zinc-600 focus:outline-none tabular-nums" />
                            <span className="text-[10px] text-zinc-500">{unit}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Optional PR + Save */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={gymPr}
                    onChange={(e) => setGymPr(e.target.value)}
                    placeholder="Top lift / PR today (optional, e.g. Bench 70kg × 6)"
                    className="flex-1 min-w-[180px] bg-black/45 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-purple-400/50"
                  />
                  <button
                    type="button"
                    onClick={handleSaveGymSession}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Check size={13} />
                    <span>Save Workout</span>
                  </button>
                </div>
              </div>
            )}

            {/* Squad Pact Card */}
            {primaryPact && (
              <div className="p-4 rounded-3xl bg-zinc-900/75 border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Users size={14} className="text-emerald-400" />
                    <span className="text-xs font-bold text-white">{primaryPact.title}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {primaryPact.members.map((m) => (
                      <span
                        key={m.id}
                        className={`px-2 py-0.5 rounded-full border tabular-nums ${
                          m.doneDays >= primaryPact.weeklyTargetDays
                            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                            : 'bg-white/[0.04] border-white/10 text-zinc-300'
                        }`}
                      >
                        {m.name} {m.doneDays}/{primaryPact.weeklyTargetDays}d
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('medium');
                    playClickSound();
                    onOpenSquadModal?.();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-bold text-xs flex items-center gap-1 cursor-pointer active:scale-95"
                >
                  <span>Squad &amp; Nudges</span>
                  <ChevronRight size={13} />
                </button>
              </div>
            )}
          </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
