import QuantityStepper from './QuantityStepper';
import NativeFoodSheet, { nativeFoodSheetAvailable } from './NativeFoodSheet';
import DrinkMix from './DrinkMix';
import { servingsAfterUnit, sheetState, sheetTitle, startSheet, tapMix } from '../utils/foodSheet';
import { buildFoodSheetVm, handleFoodSheetEvent } from '../utils/foodSheetVm';
import MealSlotPicker from './MealSlotPicker';
import { defaultSlotForNow } from '../utils/mealSlots';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, Plus, Minus, Check, X, Clock, 
  Flame, Utensils, Zap, ChevronRight, ShieldCheck,
  AlertCircle, Lock, Crown, Mic, MicOff, Sparkles, ScanBarcode
} from 'lucide-react';
import { localFetch } from '../utils/api';
import { triggerHaptic } from '../utils/haptics';
import { hasEstimatedFibre, FIBRE_ESTIMATE_TEXT } from '../utils/fibreNote';
import { playClickSound, playCelebrationChime } from '../utils/audio';
import { useVoiceInput } from '../utils/useVoiceInput';
import { searchOfflineFoods } from '../utils/offlineNlu';
import { missedKey, recordMissedSearch } from '../utils/missedSearches';
import { searchFoodsUnified, rememberFood } from '../utils/foodSearch';
import { logMealOffline, getOfflineMeals } from '../utils/offlineStore';
import { useBackClose } from '../utils/backStack';
const confetti = () => {}; // celebration confetti disabled
import { 
  IconMacroProtein, 
  IconMacroCarbs, 
  IconMacroFats, 
  IconMacroFibre,
  IconVitalityFlame
} from './Icons';
import { useStore } from '../store/useStore';
import { 
    COOKING_STYLES, 
      isCookingStyleApplicable,
  } from '../utils/indianPortions';
import BarcodeScannerModal from './LazyBarcodeScannerModal';


const modalBackdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.24, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.22, ease: 'easeIn' } }
};

const modalSheetVariants = {
  hidden: { y: '100%' },
  visible: { y: 0, transition: { duration: 0.28, ease: [0.32, 0.72, 0, 1] } },
  exit: { y: '100%', transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } }
};

export default function ManualMealModal({ 
  isOpen, 
  onClose, 
  onMealLogged,
  selectedDate: propSelectedDate = null,
  initialSlot = null
}) {
  useBackClose(isOpen, onClose);
  const storeSelectedDate = useStore((s) => s.selectedDate);
  const selectedDate = propSelectedDate || storeSelectedDate;
  const setModalOpen = useStore((s) => s.setModalOpen);

  useEffect(() => {
    setModalOpen('search', isOpen);
    return () => {
      setModalOpen('search', false);
    };
  }, [isOpen, setModalOpen]);

  const [activeTab, setActiveTab] = useState('search'); // 'search' | 'custom' | 'ai_pro'
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [recentMeals, setRecentMeals] = useState([]);
  
  // Selected food state for Search Tab
  const [selectedFood, setSelectedFood] = useState(null);
  const [servings, setServings] = useState(1.0);
  const [selectedUnit, setSelectedUnit] = useState('katori_std');
  const [cookingStyle, setCookingStyle] = useState('home');
  const [mix, setMix] = useState(null); // powder, milk and sugar of a drink
  const [mealType, setMealType] = useState('lunch');
  const [showBarcode, setShowBarcode] = useState(false);

  // Custom Form state
  const [customName, setCustomName] = useState('');
  const [customCalories, setCustomCalories] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFats, setCustomFats] = useState('');
  const [customFibre, setCustomFibre] = useState('');
  const [customIsAlcohol, setCustomIsAlcohol] = useState(false);

  // AI LLM Status Check
  const [isAiOnline, setIsAiOnline] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const searchDebounceRef = useRef(null);

  // Auto-detect current meal type based on hour
  useEffect(() => {
    if (isOpen) setMealType(initialSlot || defaultSlotForNow());
  }, [isOpen, initialSlot]);

  // Fetch recent meals and initial search results
  useEffect(() => {
    if (!isOpen) return;

    // Load recent meals immediately from local offline store (0ms latency, zero hang)
    const localMeals = getOfflineMeals();
    if (localMeals && localMeals.length > 0) {
      setRecentMeals(localMeals.slice(0, 5));
    }

    // Initial search (empty query loads popular staples instantly on device)
    fetchSearch('');

    // Optional background check for backend only if online
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      localFetch(`/api/chat/status`, { signal: AbortSignal.timeout(1200) })
        .then((res) => setIsAiOnline(res.ok))
        .catch(() => setIsAiOnline(false));
    } else {
      setIsAiOnline(false);
    }
  }, [isOpen]);

  // Only the latest search may fill the list: a slow answer for an earlier query must not replace newer results.
  const searchSeq = useRef(0);
  const fetchSearch = useCallback(async (query) => {
    const seq = ++searchSeq.current;
    setIsSearching(true);
    try {
      await searchFoodsUnified(query, 18, (results) => { if (seq === searchSeq.current) setSearchResults(results); });
    } finally {
      if (seq === searchSeq.current) setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || isSearching || !missedKey(searchQuery)) return undefined;
    const t = setTimeout(() => recordMissedSearch(searchQuery, searchResults), 2500);
    return () => clearTimeout(t);
  }, [isOpen, isSearching, searchQuery, searchResults]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      fetchSearch(val);
    }, 200);
  };

  const [nluFeedback, setNluFeedback] = useState(null);

  const voice = useVoiceInput({
    onInterimResult: (text) => {
      setSearchQuery(text);
      fetchSearch(text);
    },
    onFinalResult: (text) => {
      setSearchQuery(text);
      fetchSearch(text);
    },
  });

  const handleFastNluLog = async (textToParse) => {
    const rawText = textToParse || searchQuery;
    if (!rawText.trim() || isSubmitting) return;
    setIsSubmitting(true);
    triggerHaptic('medium');
    setNluFeedback(null);

    try {
      const res = await localFetch(`/api/chat/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: rawText.trim(),
          user_id: 1,
          mode: 'fast'
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.extracted_data?.intent === 'unrecognized') {
          setNluFeedback({ type: 'warning', message: data.reply });
        } else {
          triggerHaptic('success');
          playCelebrationChime();
          confetti({
            particleCount: 35,
            spread: 60,
            origin: { y: 0.8 },
            colors: ['#34d399', '#06b6d4', '#fbbf24']
          });
          if (onMealLogged) onMealLogged();
          onClose();
        }
      }
    } catch (e) {
      console.error('Fast NLU log error:', e);
      setNluFeedback({ type: 'error', message: 'Unable to reach local engine' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectFood = (item) => {
    triggerHaptic('light');
    playClickSound();
    rememberFood(item);
    setSelectedFood(item);
    const start = startSheet(item);
    setServings(start.servings);
    setSelectedUnit(start.unit);
    setMix(start.mix);
    setCookingStyle('home');
  };

  const handleConfirmLogFromDb = async () => {
    if (!selectedFood || isSubmitting) return;
    setIsSubmitting(true);
    triggerHaptic('medium');

    const picked = { food: selectedFood, servings, unit: selectedUnit, style: cookingStyle, mix };
    const { calculated } = sheetState(picked);
    const formattedTitle = sheetTitle(picked);

    const totalCals = calculated.calories;
    const totalP = calculated.protein;
    const totalC = calculated.carbs;
    const totalF = calculated.fats;
    const totalFi = calculated.fibre;

    // Fast local save if offline
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await logMealOffline({
        mealName: formattedTitle,
        calories: totalCals,
        protein: totalP,
        carbs: totalC,
        fats: totalF,
        fibre: totalFi,
        mealType: mealType,
        dateStr: selectedDate
      });
      triggerHaptic('success');
      playCelebrationChime();
      confetti({
        particleCount: 35,
        spread: 60,
        origin: { y: 0.8 },
        colors: ['#34d399', '#06b6d4', '#fbbf24']
      });
      if (onMealLogged) onMealLogged();
      onClose();
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await localFetch(`/api/meals/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 1,
          meal_name: formattedTitle,
          meal_type: mealType,
          servings: servings,
          calories: totalCals,
          protein: totalP,
          carbs: totalC,
          fats: totalF,
          fibre: totalFi,
          is_alcohol: false,
          date_str: selectedDate
        }),
        signal: AbortSignal.timeout(2000)
      });

      if (res.ok) {
        triggerHaptic('success');
        playCelebrationChime();
        confetti({
          particleCount: 35,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#34d399', '#06b6d4', '#fbbf24']
        });
        if (onMealLogged) onMealLogged();
        onClose();
        return;
      }
    } catch {
      // Backend offline — log locally and write to Apple Health!
    }

    // Save offline & continuous HealthKit write
    await logMealOffline({
      mealName: formattedTitle,
      calories: totalCals,
      protein: totalP,
      carbs: totalC,
      fats: totalF,
      fibre: totalFi,
      mealType: mealType,
      dateStr: selectedDate
    });

    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 35,
      spread: 60,
      origin: { y: 0.8 },
      colors: ['#34d399', '#06b6d4', '#fbbf24']
    });
    if (onMealLogged) onMealLogged();
    onClose();
    setIsSubmitting(false);
  };

  const handleConfirmCustomLog = async (e) => {
    e.preventDefault();
    if (!customName.trim() || !customCalories || isSubmitting) return;
    setIsSubmitting(true);
    triggerHaptic('medium');

    try {
      const res = await localFetch(`/api/meals/manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: 1,
          meal_name: customName.trim(),
          meal_type: mealType,
          servings: 1.0,
          calories: parseInt(customCalories, 10),
          protein: parseFloat(customProtein) || 0.0,
          carbs: parseFloat(customCarbs) || 0.0,
          fats: parseFloat(customFats) || 0.0,
          fibre: parseFloat(customFibre) || 0.0,
          is_alcohol: customIsAlcohol,
          date_str: selectedDate
        }),
        signal: AbortSignal.timeout(3000)
      });

      if (res.ok) {
        triggerHaptic('success');
        playCelebrationChime();
        if (onMealLogged) onMealLogged();
        onClose();
        return;
      }
    } catch {
      // Backend offline
    }

    await logMealOffline({
      mealName: customName.trim(),
      calories: parseInt(customCalories, 10),
      protein: parseFloat(customProtein) || 0.0,
      carbs: parseFloat(customCarbs) || 0.0,
      fats: parseFloat(customFats) || 0.0,
      fibre: parseFloat(customFibre) || 0.0,
      mealType: mealType,
      dateStr: selectedDate
    });

    triggerHaptic('success');
    playCelebrationChime();
    if (onMealLogged) onMealLogged();
    onClose();
    setIsSubmitting(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          key="manual-meal-overlay"
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 overscroll-contain select-none"
          style={{ touchAction: 'none' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              triggerHaptic('light');
              onClose();
            }
          }}
        >
          {/* iOS Bottom Sheet with hardware-accelerated pure translate3d */}
          <motion.div
            key="manual-meal-sheet"
            variants={modalSheetVariants}
            style={{ willChange: 'transform', transform: 'translateZ(0)' }}
            onClick={(e) => e.stopPropagation()}
            className="glass-sheet glass-sheet-neutral relative w-full max-w-lg rounded-t-[32px] sm:rounded-[28px] bg-[#121218] border-t sm:border border-white/12 shadow-[0_-12px_40px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(255,255,255,0.12)] flex flex-col h-[90dvh] sm:h-auto sm:max-h-[85vh] overflow-hidden z-10"
          >
            {/* Mobile Grab Handle */}
            <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mt-2.5 mb-1 sm:hidden shrink-0" />

            {/* Header Deck */}
            <div className="px-5 pt-3 pb-2 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-white/[0.08] border border-white/[0.12] flex items-center justify-center text-zinc-200">
                  <Utensils size={14} />
                </div>
                <h2 className="font-display font-semibold text-base text-white tracking-tight">Log Meal</h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onClose();
                }}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/15 text-zinc-300 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-90"
              >
                <X size={14} strokeWidth={2.5} />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="px-5 pb-2.5 shrink-0">
              <div className="p-1 rounded-xl bg-white/[0.05] border border-white/[0.08] flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    playClickSound();
                    setActiveTab('search');
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'search'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Search size={12} />
                  <span>Search</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    playClickSound();
                    setActiveTab('custom');
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'custom'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Plus size={12} />
                  <span>Custom</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    playClickSound();
                    setActiveTab('ai_pro');
                  }}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    activeTab === 'ai_pro'
                      ? 'bg-white text-zinc-950 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Zap size={12} className={activeTab === 'ai_pro' ? 'text-zinc-900' : 'text-zinc-400'} />
                  <span>Assistant</span>
                </button>
              </div>
            </div>

            {/* Meal Type Quick Selector */}
            {activeTab !== 'ai_pro' && (
              <div className="px-5 pb-2 shrink-0"><MealSlotPicker value={mealType} onChange={setMealType} /></div>
            )}

          {/* Modal Body */}
          <div 
            data-modal-scroll="true"
            className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4"
            style={{ 
              paddingBottom: 'max(calc(var(--sai-bottom) + 24px), 32px)',
              WebkitOverflowScrolling: 'touch',
              overscrollBehaviorY: 'contain'
            }}
          >
            
            {/* ═══ TAB 1: DATABASE SEARCH ═══ */}
            {activeTab === 'search' && (
              <>
                {/* 1-Tap Barcode Scanner Pill */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    playClickSound();
                    setShowBarcode(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-500/10 via-teal-500/10 to-emerald-500/10 border border-cyan-500/20 text-cyan-300 text-xs font-semibold flex items-center justify-between hover:from-cyan-500/20 hover:to-teal-500/20 transition-all cursor-pointer active:scale-[0.99]"
                >
                  <span className="flex items-center gap-1.5">
                    <ScanBarcode size={14} className="text-cyan-400" />
                    <span>Scan Packaged Food Barcode</span>
                  </span>
                  <span className="text-[10px] text-zinc-400">Opera, Lay's, Cornitos →</span>
                </button>

                {/* Search Box */}
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={handleSearchChange}
                    placeholder="Search foods (e.g. eggs, dosa, Opera chips, Lay's)..."
                    className="w-full pl-10 pr-24 py-3 rounded-2xl bg-white/[0.04] border border-white/10 text-white text-xs placeholder:text-zinc-500 focus:outline-none focus:border-white/30 font-medium"
                  />
                  <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          fetchSearch('');
                          setNluFeedback(null);
                        }}
                        className="text-zinc-400 hover:text-white p-1"
                      >
                        <X size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        playClickSound();
                        setShowBarcode(true);
                      }}
                      className="text-zinc-400 hover:text-cyan-300 p-1.5 rounded-lg hover:bg-white/[0.05] cursor-pointer transition-colors"
                      title="Scan Barcode"
                    >
                      <ScanBarcode size={14} />
                    </button>
                    {voice.isSupported && (
                      <button
                        type="button"
                        onClick={voice.toggleListening}
                        className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                          voice.isListening
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40 animate-pulse'
                            : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                        }`}
                        title={voice.isListening ? "Listening... click to stop" : "Voice dictation"}
                      >
                        {voice.isListening ? <MicOff size={14} /> : <Mic size={14} />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Voice Listening Bar Indicator */}
                {voice.isListening && (
                  <div className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-xs text-rose-300 font-medium">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
                      Listening... Speak your meal
                    </span>
                    <button
                      type="button"
                      onClick={voice.stopListening}
                      className="text-[10px] underline text-rose-300/80 hover:text-rose-200"
                    >
                      Done
                    </button>
                  </div>
                )}

                {/* Natural Language Quick Action Banner */}
                {searchQuery.trim().length >= 4 && (
                  <button
                    type="button"
                    onClick={() => handleFastNluLog()}
                    disabled={isSubmitting}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-left flex items-center justify-between text-xs transition-all active:scale-[0.99] cursor-pointer group"
                  >
                    <div className="flex items-center gap-2 truncate pr-2">
                      <Utensils size={13} className="text-emerald-400 shrink-0" />
                      <span className="text-zinc-200 truncate">
                        Quick log: <strong className="text-white font-semibold">"{searchQuery}"</strong>
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-300 font-medium shrink-0">
                      Add →
                    </span>
                  </button>
                )}

                {nluFeedback && (
                  <div className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                    nluFeedback.type === 'error' ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30' : 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                  }`}>
                    <AlertCircle size={14} className="flex-shrink-0" />
                    <span>{nluFeedback.message}</span>
                  </div>
                )}

                {/* 1-Tap Recent Chips (if available and no active search) */}
                {!searchQuery && recentMeals.length > 0 && (
                  <div>
                    <span className="text-[10px] tracking-wider uppercase text-zinc-400 block mb-2 font-semibold">
                      Recent Meals (1-Tap Re-log)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {recentMeals.slice(0, 5).map(m => (
                        <button
                          key={m.id}
                          onClick={() => handleSelectFood(m)}
                          className="px-3 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer active:scale-95"
                        >
                          <span>{m.food_name}</span>
                          <span className="text-[10px] text-cyan-300 font-bold tabular-nums">{m.calories}kcal</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quick Unbundled Indian Accompaniments Bar */}
                <div className="p-3.5 rounded-2xl bg-zinc-900/70 border border-white/[0.08] shadow-lg space-y-2.5">
                  <div className="flex items-center justify-between text-xs px-0.5">
                    <span className="font-semibold text-zinc-300">Indian Sides & Chutneys (Log Individually)</span>
                    <span className="text-[10px] text-zinc-500 font-medium">Unbundled</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { name: 'Coconut Chutney', cal: 65, p: 1.2, c: 3.2, f: 5.5, fb: 1.2, unit: 'small katori (2 tbsp)' },
                      { name: 'Sambar (South Indian Vegetable)', cal: 85, p: 4.0, c: 13.5, f: 1.8, fb: 3.2, unit: 'medium katori' },
                      { name: 'Tomato Onion Chutney', cal: 38, p: 0.9, c: 5.0, f: 1.6, fb: 0.9, unit: 'small katori (2 tbsp)' },
                      { name: 'Idli Podi with Ghee', cal: 80, p: 1.8, c: 4.2, f: 6.5, fb: 1.0, unit: 'tablespoon' }
                    ].map((side) => (
                      <button
                        key={side.name}
                        type="button"
                        onClick={() => handleSelectFood({
                          food_name: side.name,
                          calories: side.cal,
                          protein: side.p,
                          carbs: side.c,
                          fats: side.f,
                          fibre: side.fb,
                          serving_unit: side.unit
                        })}
                        className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 text-xs font-medium border border-white/[0.08] active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <span>+ {side.name.replace(' (South Indian Vegetable)', '')}</span>
                        <span className="text-zinc-500 text-[10px] tabular-nums">({side.cal} kcal)</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Search Results List (Single continuous scroll without nested conflict) */}
                <div className="space-y-2 pt-1">
                  {isSearching && (
                    <div className="py-6 text-center text-xs text-zinc-400 font-medium animate-pulse">
                      Searching local database...
                    </div>
                  )}

                  {!isSearching && searchResults.length === 0 && (
                    <div className="py-8 text-center space-y-1">
                      <p className="text-xs text-zinc-400">No matching food found in database.</p>
                      <button
                        onClick={() => {
                          setCustomName(searchQuery);
                          setActiveTab('custom');
                        }}
                        className="text-xs text-cyan-400 hover:underline font-medium"
                      >
                        Create custom entry for "{searchQuery}" →
                      </button>
                    </div>
                  )}

                  {!isSearching && searchResults.map((item, idx) => {
                    const isSelected = selectedFood?.food_name === item.food_name;
                    return (
                      <div
                        key={idx}
                        onClick={() => handleSelectFood(item)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between active:scale-[0.99] ${
                          isSelected
                            ? 'bg-white/[0.08] border-white/30 shadow-sm'
                            : 'bg-zinc-900/70 border-white/[0.08] hover:bg-zinc-800/70'
                        }`}
                      >
                        <div className="flex-1 min-w-0 pr-3">
                          <div className="text-[13px] font-semibold text-white flex items-center gap-1.5 truncate">
                            <span className="truncate">{item.food_name}</span>
                            {item.serving_unit && (
                              <span className="text-xs text-zinc-400 font-normal shrink-0">
                                • 1 {item.serving_unit}
                              </span>
                            )}
                          </div>
                          
                          {/* Clean, sophisticated macro summary */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-zinc-300 tabular-nums">
                            <span className="font-bold text-amber-300">{Math.round(item.calories)} kcal</span>
                            <span className="text-zinc-600">•</span>
                            <span className="text-[#8750f2] font-medium">{item.protein}g protein</span>
                            <span className="text-zinc-600">•</span>
                            <span className="text-[#e8783a] font-medium">{item.carbs}g carbs</span>
                            <span className="text-zinc-600">•</span>
                            <span className="text-[#b41f45] font-medium">{item.fats}g fat</span>
                          </div>
                        </div>

                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                          isSelected ? 'bg-white text-zinc-950 shadow-sm' : 'bg-white/10 text-zinc-300 hover:text-white'
                        }`}>
                          {isSelected ? <Check size={16} strokeWidth={2.5} /> : <Plus size={16} />}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Selected Food Calculator Deck with Indian Portions & Cooking Style */}
                {selectedFood && (() => {
                  const sheet = sheetState({ food: selectedFood, servings, unit: selectedUnit, style: cookingStyle, mix });
                  const { calculated, units: availableUnits, step } = sheet;
                  const pickUnit = (key) => { setServings(servingsAfterUnit(selectedFood, selectedUnit, key, servings)); setSelectedUnit(key); };
                  const changeDrink = (e) => setMix(tapMix(sheet, e));
                  const isCurryOrStaple = isCookingStyleApplicable(selectedFood.food_name, selectedFood);

                  if (nativeFoodSheetAvailable()) {
                    const vm = buildFoodSheetVm({ food: selectedFood, sheet, selectedUnit, servings, curry: isCurryOrStaple, cookingStyle, mealType, submitting: isSubmitting });
                    return (
                      <NativeFoodSheet vm={vm} onEvent={(e) => handleFoodSheetEvent(e, {
                        close: () => setSelectedFood(null), setSelectedUnit: pickUnit, setServings, step, changeDrink, setCookingStyle, setMealType,
                        addSide: handleSelectFood, log: handleConfirmLogFromDb,
                      })} />
                    );
                  }

                  return (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 rounded-3xl bg-zinc-900/70 backdrop-blur-2xl border border-white/[0.08] shadow-2xl space-y-5"
                    >
                      {/* Food Profile Header */}
                  <div className="flex items-start justify-between gap-3 pt-1">
                    <div className="min-w-0">
                      {(() => {
                        const src = selectedFood?.source === 'openfoodfacts'
                          ? { t: 'Community data', c: 'text-sky-300 bg-sky-400/10 border-sky-400/20' }
                          : selectedFood?.official || selectedFood?.source === 'official_chain'
                          ? { t: 'Verified', c: 'text-emerald-300 bg-emerald-400/10 border-emerald-400/20' }
                          : selectedFood?.is_verified === false
                          ? { t: 'Estimated', c: 'text-amber-300 bg-amber-400/10 border-amber-400/20' }
                          : { t: 'Wellora database', c: 'text-emerald-300 bg-emerald-400/10 border-emerald-400/20' };
                        return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${src.c}`}>{src.t}</span>;
                      })()}
                      <h3 className="font-display font-semibold text-[19px] text-white leading-tight tracking-tight mt-2">
                        {selectedFood.food_name}
                      </h3>
                      <p className="text-[13px] text-zinc-400 mt-1">
                        {sheet.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFood(null)}
                      aria-label="Close"
                      className="p-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {/* ── NUTRITION CARD ── */}
                  <div className="rounded-2xl bg-white/[0.03] border border-white/[0.07] overflow-hidden">
                    <div className="flex items-end justify-between px-4 pt-4 pb-3">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[40px] leading-none font-bold tracking-tight text-white font-display tabular-nums">{calculated.calories}</span>
                        <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">kcal</span>
                      </div>
                      <span className="text-[12px] text-zinc-500 font-medium truncate max-w-[55%] text-right pb-1">{sheet.qtyLabel}</span>
                    </div>
                    <div className="grid grid-cols-4 border-t border-white/[0.06] divide-x divide-white/[0.06]">
                      {[
                        { l: 'Protein', v: `${calculated.protein}g`, c: 'bg-[#8750f2]' },
                        { l: 'Carbs', v: `${calculated.carbs}g`, c: 'bg-[#e8783a]' },
                        { l: 'Fat', v: `${calculated.fats}g`, c: 'bg-[#c2415f]' },
                        { l: 'Fibre', v: `${hasEstimatedFibre(selectedFood?.food_name) ? '~' : ''}${Math.round((calculated.fibre || 0) * 10) / 10}g`, c: 'bg-emerald-400' },
                      ].map((m) => (
                        <div key={m.l} className="py-2.5 text-center">
                          <div className="text-[15px] font-semibold text-white tabular-nums">{m.v}</div>
                          <div className="mt-0.5 flex items-center justify-center gap-1 text-[10px] text-zinc-500 font-medium">
                            <span className={`h-1.5 w-1.5 rounded-full ${m.c}`} />{m.l}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {(hasEstimatedFibre(selectedFood?.food_name) || (!selectedFood.portions && (selectedFood.serving_unit || '').trim().toLowerCase() === 'serving' && !selectedFood.barcode)) && (
                    <div className="-mt-1.5 space-y-1 px-1">
                      {hasEstimatedFibre(selectedFood?.food_name) && (
                        <p className="text-[11px] leading-snug text-zinc-500">~ Fibre is an estimate, as Subway doesn't publish it. Everything else is from Subway India's own nutrition chart.</p>
                      )}
                      {!selectedFood.portions && (selectedFood.serving_unit || '').trim().toLowerCase() === 'serving' && !selectedFood.barcode && (
                        <p className="text-[11px] leading-snug text-amber-300/80">Portion size isn't specified for this entry, so check the amount against what you ate.</p>
                      )}
                    </div>
                  )}

                  {/* ── POWDER, MILK, SUGAR ── */}
                  <DrinkMix rows={sheet.rows} onChange={changeDrink} />

                  {/* ── PORTION ── */}
                  {availableUnits.length > 0 && <div className="space-y-2">
                    <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider block px-0.5">Portion</span>
                    <div className="flex flex-wrap gap-1.5">
                      {availableUnits.map((u) => {
                        const isUnitActive = selectedUnit === u.key;
                        return (
                          <button
                            key={u.key}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              playClickSound();
                              pickUnit(u.key);
                            }}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer select-none active:scale-95 ${
                              isUnitActive
                                ? 'bg-white text-zinc-950 border-white font-semibold'
                                : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.08]'
                            }`}
                          >
                            {u.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>}

                  {/* ── QUANTITY ── */}
                  <QuantityStepper value={servings} onChange={setServings} step={step} suffix={sheet.suffix} label={sheet.suffix === '×' ? (availableUnits.length ? 'Quantity' : 'Cups') : 'Amount'} />

                  {/* Home Cooking Style (Oil / Ghee Modifier) - ONLY for Curries/Dals */}
                  {isCurryOrStaple && (
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between px-0.5">
                        <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Cooking style</span>
                        <span className="text-[11px] text-zinc-500">{(COOKING_STYLES.find((s) => s.key === cookingStyle)?.sub || '').split('(')[0]}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-white/[0.04] border border-white/[0.06]">
                        {COOKING_STYLES.map((style) => {
                          const isStyleActive = cookingStyle === style.key;
                          return (
                            <button
                              key={style.key}
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                playClickSound();
                                setCookingStyle(style.key);
                              }}
                              className={`py-2 px-2 rounded-xl text-center text-[12px] font-medium transition-all cursor-pointer select-none ${
                                isStyleActive
                                  ? 'bg-white text-zinc-950 font-semibold'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              {style.label.split(' / ')[0]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                      {/* Modular Accompaniments Helper (South Indian unbundling) */}
                      {/dosa|idli|vada|appam|uthappam|pongal/i.test(selectedFood.food_name) && (
                        <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06] space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-zinc-300">Pair with sides (choose individually):</span>
                            <span className="text-[10px] text-zinc-500">Unbundled</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { name: 'Coconut Chutney', cal: 65, p: 1.2, c: 3.2, f: 5.5, fb: 1.2, unit: 'small katori (2 tbsp)' },
                              { name: 'Sambar (South Indian Vegetable)', cal: 85, p: 4.0, c: 13.5, f: 1.8, fb: 3.2, unit: 'medium katori' },
                              { name: 'Tomato Onion Chutney', cal: 38, p: 0.9, c: 5.0, f: 1.6, fb: 0.9, unit: 'small katori (2 tbsp)' },
                              { name: 'Idli Podi with Ghee', cal: 80, p: 1.8, c: 4.2, f: 6.5, fb: 1.0, unit: 'tablespoon' }
                            ].map((side) => (
                              <button
                                key={side.name}
                                type="button"
                                onClick={() => handleSelectFood({
                                  food_name: side.name,
                                  calories: side.cal,
                                  protein: side.p,
                                  carbs: side.c,
                                  fats: side.f,
                                  fibre: side.fb,
                                  serving_unit: side.unit
                                })}
                                className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 text-xs font-medium border border-white/[0.08] active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                              >
                                <span>+ {side.name.replace(' (South Indian Vegetable)', '')}</span>
                                <span className="text-zinc-500 text-[10px] tabular-nums">({side.cal} kcal)</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Log CTA */}
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={handleConfirmLogFromDb}
                          disabled={isSubmitting}
                          className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm tracking-tight flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/10 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                        >
                          <Check size={16} strokeWidth={2.6} />
                          <span>Log {calculated.calories} kcal</span>
                        </button>
                      </div>
                    </motion.div>
                  );
                })()}
              </>
            )}

            {/* ═══ TAB 2: CUSTOM MACROS ═══ */}
            {activeTab === 'custom' && (
              <form onSubmit={handleConfirmCustomLog} className="space-y-4">
                <div>
                  <label className="text-[10px] tracking-wider uppercase text-zinc-400 block mb-1 font-semibold">
                    Food / Meal Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Grilled Chicken & Quinoa Salad"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs focus:outline-none focus:border-white/30"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] tracking-wider uppercase text-amber-400 block mb-1 font-semibold">
                      Calories (kcal) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={customCalories}
                      onChange={(e) => setCustomCalories(e.target.value)}
                      placeholder="e.g. 450"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs tabular-nums focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] tracking-wider uppercase text-emerald-400 block mb-1 font-semibold">
                      Protein (g)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={customProtein}
                      onChange={(e) => setCustomProtein(e.target.value)}
                      placeholder="e.g. 32.5"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs tabular-nums focus:outline-none focus:border-white/30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] tracking-wider uppercase text-indigo-400 block mb-1 font-semibold">
                      Carbs (g)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={customCarbs}
                      onChange={(e) => setCustomCarbs(e.target.value)}
                      placeholder="e.g. 45"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs tabular-nums focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] tracking-wider uppercase text-rose-400 block mb-1 font-semibold">
                      Fats (g)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={customFats}
                      onChange={(e) => setCustomFats(e.target.value)}
                      placeholder="e.g. 12"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs tabular-nums focus:outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] tracking-wider uppercase text-amber-400 block mb-1 font-semibold">
                      Fibre (g)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={customFibre}
                      onChange={(e) => setCustomFibre(e.target.value)}
                      placeholder="e.g. 6"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs tabular-nums focus:outline-none focus:border-white/30"
                    />
                  </div>
                </div>

                {/* Alcohol Checkbox */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="isAlcoholCheck"
                    checked={customIsAlcohol}
                    onChange={(e) => setCustomIsAlcohol(e.target.checked)}
                    className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="isAlcoholCheck" className="text-xs text-zinc-300 cursor-pointer">
                    Contains alcohol (triggers hydration recovery advice)
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !customName.trim() || !customCalories}
                  className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs tracking-tight shadow-lg shadow-emerald-500/10 flex items-center justify-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50 mt-2 transition-all"
                >
                  <Check size={16} strokeWidth={2.6} />
                  <span>Log Custom Meal</span>
                </button>
              </form>
            )}

            {/* ═══ TAB 3: WELLORA COMPANION ASSISTANT ═══ */}
            {activeTab === 'ai_pro' && (
              <div className="space-y-4 py-2">
                <div className="p-5 rounded-3xl bg-zinc-900/70 backdrop-blur-2xl border border-white/[0.08] shadow-2xl relative overflow-hidden">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      <span className="font-display font-medium text-sm text-white">
                        Wellora Companion
                      </span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-zinc-300 font-medium">
                      Assistant
                    </span>
                  </div>

                  <p className="text-xs text-zinc-300 leading-relaxed mb-4">
                    Log meals naturally by typing or speaking (e.g. <em>"Had 2 idlis with sambar and coffee"</em>). Your companion automatically estimates calories and macros.
                  </p>

                  <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between text-xs font-medium">
                    <span className="text-zinc-400 flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${isAiOnline ? 'bg-emerald-400' : 'bg-cyan-400'}`} />
                      <span>Mode:</span>
                    </span>
                    <span className={isAiOnline ? 'text-emerald-300 font-semibold' : 'text-zinc-300 font-semibold'}>
                      {isAiOnline ? 'Cloud Assistant Ready' : 'On-Device Assistant Ready'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <a
                    href="/chat"
                    onClick={() => {
                      triggerHaptic('medium');
                      onClose();
                    }}
                    className="w-full py-3.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs tracking-tight flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/10 transition-all cursor-pointer active:scale-98"
                  >
                    <span>Open Companion Chat</span>
                    <ChevronRight size={14} />
                  </a>

                  <p className="text-[10px] text-center text-zinc-500">
                    Works seamlessly both offline and online.
                  </p>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
      )}

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={showBarcode}
        onClose={() => setShowBarcode(false)}
        onMealLogged={() => {
          if (onMealLogged) onMealLogged();
          onClose();
        }}
      />
    </AnimatePresence>
  );
}

