import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { useStore } from '../store/useStore';
import { useAppleHealth } from '../utils/useAppleHealth';
import { getLocalTodayDate, getOfflineMeals } from '../utils/offlineStore';
import { localMealsAlreadyOnServer } from '../utils/mealMatch';
import { isDeleted } from '../utils/tombstones';
import { getSavedWeightProfile } from '../utils/weightLossEngine';
import { triggerHaptic } from '../utils/haptics';
import LevelCard from '../components/LevelCard';
import MovementArenaCard from '../components/MovementArenaCard';
import FamilyCircleModal from '../components/FamilyCircleModal';

export default function Arena() {
  const storeDashboardData = useStore((s) => s.dashboardData);
  const selectedDate = useStore((s) => s.selectedDate);
  const setSelectedDate = useStore((s) => s.setSelectedDate);
  const setModalOpen = useStore((s) => s.setModalOpen);
  const [showSquadModal, setShowSquadModal] = useState(false);

  const todayStr = getLocalTodayDate();
  const activeDate = selectedDate || todayStr;
  const isSelectedToday = activeDate === todayStr;

  const { wearable, isSyncing, syncNow, cloudStatus, syncError, accountLabel } = useAppleHealth({
    selectedDate: activeDate,
  });

  useEffect(() => {
    setModalOpen('squadCircle', showSquadModal);
    return () => setModalOpen('squadCircle', false);
  }, [showSquadModal, setModalOpen]);

  // Meals can be logged or removed while the stored summary is still the old one: recount when that happens
  const [mealsVersion, setMealsVersion] = useState(0);
  useEffect(() => {
    const bump = () => setMealsVersion((v) => v + 1);
    const events = ['wellora:mealLogged', 'wellora:mealDeleted', 'wellora:dataUpdated'];
    events.forEach((e) => window.addEventListener(e, bump));
    return () => events.forEach((e) => window.removeEventListener(e, bump));
  }, []);

  const effectiveDashboardData = useMemo(() => {
    const matchesStoreDate = storeDashboardData?.date === activeDate;
    const base = matchesStoreDate
      ? storeDashboardData
      : (() => {
          const meals = getOfflineMeals(activeDate);
          const profile = getSavedWeightProfile();
          return {
            date: activeDate,
            total_calories: meals.reduce((a, m) => a + (m.calories || 0), 0),
            total_protein: meals.reduce((a, m) => a + (m.protein || 0), 0),
            weight_profile: profile,
          };
        })();

    let eaten = base.total_calories || 0;
    if (matchesStoreDate) {
      const listed = base.recent_meals || [];
      const meals = getOfflineMeals(activeDate);
      const onServer = new Set(localMealsAlreadyOnServer(meals, listed, () => activeDate).values());
      const ids = new Set(listed.map((m) => String(m.id)));
      eaten += meals.filter((m) => !ids.has(String(m.id)) && !onServer.has(String(m.id))).reduce((a, m) => a + (m.calories || 0), 0);
      eaten -= listed.filter((m) => isDeleted(m.id)).reduce((a, m) => a + (m.calories || 0), 0);
    }

    return {
      ...base,
      total_calories: Math.max(0, eaten),
      wearable_data: wearable?.metrics || base.wearable_data || {},
      wearable_source: wearable?.source || null,
    };
  }, [storeDashboardData, wearable, activeDate, mealsVersion]);

  const dateSubtitle = new Date(`${activeDate}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="space-y-4 max-w-5xl mx-auto relative overflow-x-hidden pb-1">
      {/* ═══ CLEAN EDITORIAL ARENA HEADER (CONNECTED TO GLOBAL CALENDAR DATE) ═══ */}
      <div className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h1 className="font-display text-[30px] font-semibold tracking-tight text-white leading-none">Arena</h1>
          <p className="text-[13px] mt-2 text-zinc-500">{dateSubtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0 pt-0.5">
          {!isSelectedToday && (
            <button
              type="button"
              onClick={() => { triggerHaptic('light'); setSelectedDate(todayStr); }}
              className="h-9 px-3.5 rounded-full text-[12px] font-medium bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
            >
              <RotateCcw size={12} />
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => { triggerHaptic('light'); syncNow(false); }}
            disabled={isSyncing}
            title={[cloudStatus?.text, accountLabel && `Account: ${accountLabel}`].filter(Boolean).join(' · ') || 'Sync watch'}
            className="relative h-9 pl-3 pr-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 text-[12px] font-medium flex items-center gap-2 transition-all cursor-pointer active:scale-95 disabled:opacity-60"
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin text-zinc-300' : 'text-zinc-400'} />
            {isSyncing ? 'Syncing' : 'Sync'}
            <span className={`w-1.5 h-1.5 rounded-full ${syncError ? 'bg-amber-400' : cloudStatus?.ok ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
          </button>
        </div>
      </div>
      {syncError && <p className="text-[11.5px] text-amber-400/90 -mt-1">{syncError}</p>}

      {/* ═══ DIRECT NATIVE ARENA WORKSPACE ═══ */}
      <motion.div
        key={activeDate}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="space-y-5"
      >
        <LevelCard selectedDate={activeDate} steps={wearable?.metrics?.steps} />
        <MovementArenaCard
          dashboardData={effectiveDashboardData}
          selectedDate={activeDate}
          onOpenSquadModal={() => setShowSquadModal(true)}
          onSyncWatch={() => syncNow(false)}
          isSyncingWatch={isSyncing}
        />
      </motion.div>

      {/* ═══ GYM SQUAD & CHAI-WALK PACTS MODAL ═══ */}
      <FamilyCircleModal
        isOpen={showSquadModal}
        onClose={() => setShowSquadModal(false)}
        initialTab="squad"
      />
    </div>
  );
}
