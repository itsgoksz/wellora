import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../store/useStore';
import { mergeRemoteMeals, mergeRemoteWater } from '../../utils/offlineStore';
import { fetchRecentMealsFromSupabase, fetchRecentWaterFromSupabase } from '../../utils/supabase';
import { getSavedWeightProfile } from '../../utils/weightLossEngine';
import { HEVY_EVENT } from '../../utils/hevy';
import { loadLevel } from '../../utils/levelEngine';

const REFRESH_ON = ['wellora:dataUpdated', 'wellora:mealDeleted', 'wellora:movement-updated', HEVY_EVENT];

/** The user's level for a date, recounted whenever something is logged, removed or synced. */
export function useLevel({ today, date, steps }) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    REFRESH_ON.forEach((e) => window.addEventListener(e, bump));
    return () => REFRESH_ON.forEach((e) => window.removeEventListener(e, bump));
  }, []);

  // Home only keeps the last 14 days in sync. Levels need the whole history, so a signed-in user on a new phone
  // gets it pulled once; the merge announces itself and the level is recounted.
  const userId = useStore((s) => s.authSession)?.user?.id;
  useEffect(() => {
    if (!userId) return;
    const key = `wellora_history_pulled_${userId}`;
    try { if (localStorage.getItem(key)) return; } catch { return; }
    Promise.all([fetchRecentMealsFromSupabase(400), fetchRecentWaterFromSupabase(400)]).then(([meals, water]) => {
      mergeRemoteMeals(meals);
      mergeRemoteWater(water);
      if (meals.length || water.length) try { localStorage.setItem(key, '1'); } catch { /* tried again next time */ }
    });
  }, [userId]);

  return useMemo(
    () => loadLevel({ today, date, profile: getSavedWeightProfile() }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today, date, version, steps]
  );
}
