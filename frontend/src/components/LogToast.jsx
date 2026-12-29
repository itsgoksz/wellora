import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../store/useStore';
import { deleteOfflineMeal, getOfflineMeals } from '../utils/offlineStore';
import { mealGain } from '../utils/levelEngine';
import { slotLabel } from '../utils/mealSlots';
import { triggerHaptic } from '../utils/haptics';

// A quiet confirmation that a meal was saved: a small glass pill above the tab bar that fades away on its own.
const LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', snacks: 'Snack', meal: 'your day' };

export default function LogToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const light = useStore((s) => s.theme) === 'light';

  useEffect(() => {
    const onLogged = (e) => {
      const d = e.detail || {};
      // compare against the day without what was just logged (a single meal is announced before it is stored, a one-tap meal after)
      const own = new Set(d.undoIds || [d.meal?.id]);
      const gain = d.meal ? mealGain(getOfflineMeals(d.meal.date).filter((m) => !own.has(m.id)), d.meal) : null;
      setToast({ id: Date.now(), name: d.name, kcal: d.calories, slot: LABELS[String(d.mealType || '').toLowerCase()] || (slotLabel(d.mealType) === 'Meal' ? 'your day' : slotLabel(d.mealType)), gain, undoIds: d.undoIds });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), d.undoIds ? 6000 : gain?.thali ? 3200 : 2200);
    };
    window.addEventListener('wellora:mealLogged', onLogged);
    return () => { window.removeEventListener('wellora:mealLogged', onLogged); clearTimeout(timer.current); };
  }, []);

  // one-tap logs skip the review screen, so they can be taken back just as quickly
  const undo = async () => {
    triggerHaptic('light');
    const ids = toast.undoIds;
    clearTimeout(timer.current);
    setToast(null);
    await Promise.all(ids.map((id) => deleteOfflineMeal(id)));
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
  };

  return (
    <div className="fixed inset-x-0 z-[400] flex justify-center pointer-events-none" style={{ bottom: 'calc(var(--sai-bottom) + 104px)' }}>
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            className="flex items-center gap-2.5 rounded-full pl-2 pr-4 py-2 max-w-[84vw]"
            style={light ? {
              background: 'linear-gradient(160deg, rgba(255,255,255,0.92), rgba(240,236,252,0.88))',
              boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.9), 0 12px 24px -12px rgba(90,60,160,0.45)',
              color: '#1c1a2a',
            } : {
              background: 'linear-gradient(160deg, rgba(52,211,153,0.14), transparent 60%), rgba(18,18,26,0.9)',
              boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.10), inset 0 1px 0 rgba(255,255,255,0.28), 0 14px 26px -14px rgba(0,0,0,0.85)',
              color: '#f4f4f8',
            }}
          >
            <span className="flex items-center justify-center w-6 h-6 rounded-full shrink-0" style={{ background: 'linear-gradient(160deg,#6ee7b7,#10b981)' }}>
              <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="#06281d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.4 6.3l2.4 2.4 4.8-5.2" /></svg>
            </span>
            <span className="text-[13px] font-medium truncate">{toast.gain?.thali ? 'Full Thali complete' : `Added to ${toast.slot}`}</span>
            {Number.isFinite(toast.kcal) && <span className="text-[12px] tabular-nums opacity-60 shrink-0">{Math.round(toast.kcal)} kcal</span>}
            {toast.gain?.xp > 0 && !toast.undoIds && <span className="text-[12px] font-semibold tabular-nums shrink-0" style={{ color: light ? '#047857' : '#6ee7b7' }}>+{toast.gain.xp} XP</span>}
            {toast.undoIds && <button type="button" onClick={undo} className="pointer-events-auto shrink-0 -my-2 -mr-4 pl-1 pr-4 py-3 text-[13px] font-semibold cursor-pointer" style={{ color: light ? '#6d28d9' : '#c4b5fd' }}>Undo</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
