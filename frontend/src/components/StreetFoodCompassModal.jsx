import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Check, ChevronRight, Zap, Info } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound, playCelebrationChime } from '../utils/audio';
import { logMealOffline } from '../utils/offlineStore';
import { useBackClose } from '../utils/backStack';
const confetti = () => {}; // confetti disabled

const STREET_FOODS = [
  {
    id: 'pani_puri',
    name: 'Pani Puri / Golgappa',
    portion: '6 puris with spicy water',
    calories: 160,
    protein: 3.2,
    carbs: 32.0,
    fats: 2.1,
    tag: 'Low Calorie Favorite',
    hack: 'Mostly water, boiled potato & chana. Skip sweet tamarind chutney to save 80 kcal of liquid sugar.'
  },
  {
    id: 'chicken_momos',
    name: 'Steamed Chicken Momos',
    portion: '6 pieces with spicy chutney',
    calories: 285,
    protein: 18.2,
    carbs: 34.0,
    fats: 6.8,
    tag: 'Elite High Protein',
    hack: 'Steamed with zero added oil. Dip in fiery chili-garlic chutney instead of mayonnaise to save 120 kcal.'
  },
  {
    id: 'shawarma_roll',
    name: 'Chicken Shawarma Roll',
    portion: '1 roll (Rumali roti)',
    calories: 390,
    protein: 22.5,
    carbs: 38.0,
    fats: 15.0,
    tag: 'High Protein',
    hack: 'Ask the vendor for mint green chutney instead of heavy mayonnaise to cut 150 kcal of refined oil.'
  },
  {
    id: 'pav_bhaji',
    name: 'Pav Bhaji',
    portion: '2 butter pav + spiced bhaji',
    calories: 580,
    protein: 11.2,
    carbs: 68.0,
    fats: 28.5,
    tag: 'Indulgent Treat',
    hack: 'Ask for tawa roti instead of butter-drenched pav, or request half-butter on the pav to cut 200 kcal instantly.'
  },
  {
    id: 'vada_pav',
    name: 'Vada Pav',
    portion: '1 piece with dry garlic chutney',
    calories: 290,
    protein: 5.8,
    carbs: 42.0,
    fats: 11.5,
    tag: 'Mumbai Classic',
    hack: 'Skip deep-fried batter crisps (chura) and extra butter. Enjoy as an occasional high-energy carb fuel.'
  },
  {
    id: 'chole_bhature',
    name: 'Chole Bhature',
    portion: '2 bhature + chole gravy',
    calories: 820,
    protein: 18.5,
    carbs: 94.0,
    fats: 41.0,
    tag: 'Weekend Feast',
    hack: 'Pair with 1 glass of salted buttermilk (chaas) and take a 15-minute brisk walk post-meal to blunt the glucose spike.'
  },
  {
    id: 'masala_dosa',
    name: 'Masala Dosa',
    portion: '1 crispy dosa with potato masala',
    calories: 360,
    protein: 7.2,
    carbs: 54.0,
    fats: 12.5,
    tag: 'South Indian Staple',
    hack: 'Drink plenty of hot vegetable sambar for fiber and satiety. Consume coconut chutney in moderation.'
  }
];

export default function StreetFoodCompassModal({ isOpen, onClose, onMealLogged }) {
  useBackClose(isOpen, onClose);
  const [loggedId, setLoggedId] = useState(null);

  if (!isOpen) return null;

  const handleQuickLog = async (food) => {
    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 40,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#34d399', '#06b6d4', '#fbbf24']
    });

    await logMealOffline({
      mealName: `${food.name} (${food.portion})`,
      calories: food.calories,
      protein: food.protein,
      carbs: food.carbs,
      fats: food.fats,
      fibre: food.fibre ?? food.fb ?? 0,
      mealType: 'snack'
    });

    setLoggedId(food.id);
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    if (onMealLogged) onMealLogged();
    setTimeout(() => setLoggedId(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        className="glass-sheet glass-sheet-neutral w-full max-w-xl max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-zinc-950 border border-white/10 p-5 md:p-6 flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Guilt-Free Compass
              </span>
            </div>
            <h2 className="font-display font-bold text-lg text-white mt-1">
              Indian Street Food & Cheat Compass
            </h2>
            <p className="text-xs text-zinc-400">
              Accurate nutrition & smart biohacks for popular Indian street favorites
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Food Cards */}
        <div className="overflow-y-auto space-y-3 py-3.5 flex-1 pr-1">
          {STREET_FOODS.map((food) => (
            <div
              key={food.id}
              className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5 transition-all"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-sm text-white">{food.name}</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-300 font-medium border border-white/[0.08]">
                      {food.tag}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">{food.portion}</p>
                </div>

                <button
                  type="button"
                  onClick={() => handleQuickLog(food)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                    loggedId === food.id
                      ? 'bg-emerald-500 text-black'
                      : 'bg-white text-black hover:bg-zinc-200 shadow-sm'
                  }`}
                >
                  {loggedId === food.id ? (
                    <>
                      <Check size={13} strokeWidth={2.5} />
                      <span>Logged!</span>
                    </>
                  ) : (
                    <span>Log {food.calories} kcal</span>
                  )}
                </button>
              </div>

              {/* Macro Bar */}
              <div className="grid grid-cols-4 gap-1.5 text-center text-xs tabular-nums py-1 border-t border-white/5">
                <div className="p-1.5 rounded-lg bg-black/40">
                  <span className="text-[9px] uppercase font-bold text-zinc-400 block font-sans">Calories</span>
                  <span className="font-bold text-amber-300">{food.calories}</span>
                </div>
                <div className="p-1.5 rounded-lg bg-black/40">
                  <span className="text-[9px] uppercase font-bold text-zinc-400 block font-sans">Protein</span>
                  <span className="font-bold text-[#8750f2]">{food.protein}g</span>
                </div>
                <div className="p-1.5 rounded-lg bg-black/40">
                  <span className="text-[9px] uppercase font-bold text-zinc-400 block font-sans">Carbs</span>
                  <span className="font-bold text-[#e8783a]">{food.carbs}g</span>
                </div>
                <div className="p-1.5 rounded-lg bg-black/40">
                  <span className="text-[9px] uppercase font-bold text-zinc-400 block font-sans">Fats</span>
                  <span className="font-bold text-[#b41f45]">{food.fats}g</span>
                </div>
              </div>

              {/* Biohack Tip */}
              <div className="p-2.5 rounded-xl bg-cyan-950/20 border border-cyan-500/20 text-cyan-200 text-xs flex items-start gap-2">
                <Zap size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-cyan-300">Cheat Smart: </span>
                  <span className="text-zinc-300">{food.hack}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

