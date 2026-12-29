import QuantityStepper from '../components/QuantityStepper';
import DrinkMix from '../components/DrinkMix';
import { servingsAfterUnit, sheetState, sheetTitle, startSheet, tapMix } from '../utils/foodSheet';
import { buildFoodSheetVm, handleFoodSheetEvent } from '../utils/foodSheetVm';
import NativeFoodSheet, { nativeFoodSheetAvailable } from '../components/NativeFoodSheet';
import MealSlotPicker from '../components/MealSlotPicker';
import FoodCorrectionSheet from '../components/FoodCorrectionSheet';
import { defaultSlotForNow } from '../utils/mealSlots';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search as SearchIcon, Plus, Minus, Check, X, Clock,
  Flame, Utensils, Zap, ChevronRight, ShieldCheck,
  AlertCircle, Lock, Crown, Mic, MicOff, Sparkles, Filter,
  ScanBarcode, ImagePlus
} from 'lucide-react';
import { localFetch } from '../utils/api';
import { triggerHaptic } from '../utils/haptics';
import { hasEstimatedFibre, FIBRE_ESTIMATE_TEXT } from '../utils/fibreNote';
import { playClickSound, playCelebrationChime } from '../utils/audio';
import { useVoiceInput } from '../utils/useVoiceInput';
import { searchOfflineFoods } from '../utils/offlineNlu';
import { searchFoodsUnified, rememberFood } from '../utils/foodSearch';
import { logMealOffline, getOfflineMeals, getLocalTodayDate } from '../utils/offlineStore';
import { useStore } from '../store/useStore';
const confetti = () => {}; // confetti disabled
import {
  IconMacroProtein,
  IconMacroCarbs,
  IconMacroFats,
  IconMacroFibre,
  IconVitalityFlame,
} from '../components/Icons';
import { 
    COOKING_STYLES, 
      isCookingStyleApplicable,
  } from '../utils/indianPortions';
import StreetFoodCompassModal from '../components/StreetFoodCompassModal';
import BarcodeScannerModal from '../components/LazyBarcodeScannerModal';
import OrderPasteModal from '../components/OrderPasteModal';
import { pickOrderImage } from '../utils/pickOrderImage';
import { takePendingAction } from '../utils/pendingAction';
import ImageCropper from '../components/ImageCropper';
import OrderGuide, { orderGuideSeen } from '../components/OrderGuide';
import RequestDishButton from '../components/RequestDishButton';
import { isWeakMatch, missedKey, recordMissedSearch } from '../utils/missedSearches';


export default function Search() {
  const navigate = useNavigate();
  const location = useLocation();
  const selectedDate = useStore((s) => s.selectedDate);
  const todayStr = getLocalTodayDate();
  const activeDate = selectedDate || todayStr;
  const isSelectedToday = activeDate === todayStr;
  const [isClosing, setIsClosing] = useState(false);
  const [activeTab, setActiveTab] = useState('search'); // 'search' | 'custom' | 'ai_pro'
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [recentMeals, setRecentMeals] = useState([]);

  // Selected food state for Search Tab
  const [selectedFood, setSelectedFood] = useState(null);
  const [showCorrection, setShowCorrection] = useState(false);
  const [nativeSheetFailed, setNativeSheetFailed] = useState(false);
  const [servings, setServings] = useState(1.0);
  const [selectedUnit, setSelectedUnit] = useState('katori_std');
  const [cookingStyle, setCookingStyle] = useState('home');
  const [mix, setMix] = useState(null); // powder, milk and sugar of a drink
  const [mealType, setMealType] = useState('lunch');
  const [showCompass, setShowCompass] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [showOrderPaste, setShowOrderPaste] = useState(false);
  const [orderFile, setOrderFile] = useState(null);

  const [cropFile, setCropFile] = useState(null);
  const [showGuide, setShowGuide] = useState(false);

  const pickThenCrop = async () => {
    const file = await pickOrderImage();
    if (file) setCropFile(file);
  };
  const handlePickOrderScreenshot = async () => {
    triggerHaptic('light');
    playClickSound();
    if (!orderGuideSeen()) { setShowGuide(true); return; }
    await pickThenCrop();
  };

  // Opened from the Quick Log sheet: go straight to what was tapped there
  useEffect(() => {
    const order = takePendingAction('order');
    if (order?.payload) { setCropFile(order.payload); return; }
    if (takePendingAction('order-guide')) { setShowGuide(true); return; }
    if (takePendingAction('barcode')) setShowBarcodeScanner(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  const [nluFeedback, setNluFeedback] = useState(null);

  const searchDebounceRef = useRef(null);

  // Auto-detect current meal type based on hour
  useEffect(() => {
    setMealType(location.state?.slot || defaultSlotForNow());
    // `at` changes when a widget or reminder opens this page again while it is already showing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state?.at]);

  // Fetch recent meals and initial popular foods
  useEffect(() => {
    const local = getOfflineMeals();
    if (local && local.length > 0) {
      setRecentMeals(local.slice(0, 6));
    }

    fetchSearch('');

    if (typeof navigator !== 'undefined' && navigator.onLine) {
      localFetch(`/api/chat/status`, { signal: AbortSignal.timeout(1200) })
        .then((res) => setIsAiOnline(res.ok))
        .catch(() => setIsAiOnline(false));
    } else {
      setIsAiOnline(false);
    }
  }, []);

  // Only the latest search may fill the list: a slow answer for an earlier query must not replace newer results.
  const searchSeq = useRef(0);
  const fetchSearch = useCallback(async (query) => {
    const seq = ++searchSeq.current;
    setIsSearching(true);
    try {
      await searchFoodsUnified(query, 24, (results) => { if (seq === searchSeq.current) setSearchResults(results); });
    } finally {
      if (seq === searchSeq.current) setIsSearching(false);
    }
  }, []);

  // Nothing that is really this dish: once typing has stopped, note it so the most wanted dishes get added first
  const weakResults = useMemo(() => !isSearching && Boolean(missedKey(searchQuery)) && isWeakMatch(searchQuery, searchResults), [isSearching, searchQuery, searchResults]);
  useEffect(() => {
    if (!weakResults) return undefined;
    const t = setTimeout(() => recordMissedSearch(searchQuery, searchResults), 2500);
    return () => clearTimeout(t);
  }, [weakResults, searchQuery, searchResults]);

  const handleSearchChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      fetchSearch(val);
    }, 180);
  };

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

    await logMealOffline({
      mealName: formattedTitle,
      calories: totalCals,
      protein: totalP,
      carbs: totalC,
      fats: totalF,
      fibre: totalFi,
      mealType: mealType,
      dateStr: activeDate
    });

    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 40,
      spread: 70,
      origin: { y: 0.8 },
      colors: ['#34d399', '#06b6d4', '#fbbf24']
    });

    setSelectedFood(null);
    setRecentMeals(getOfflineMeals().slice(0, 6));
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    setIsSubmitting(false);
  };

  const handleCustomSubmit = async (e) => {
    e.preventDefault();
    if (!customName.trim() || !customCalories) return;
    setIsSubmitting(true);
    triggerHaptic('medium');

    const cals = parseInt(customCalories, 10);
    const p = parseFloat(customProtein) || 0;
    const c = parseFloat(customCarbs) || 0;
    const f = parseFloat(customFats) || 0;
    const fb = parseFloat(customFibre) || 0;

    await logMealOffline({
      mealName: customName.trim(),
      calories: cals,
      protein: p,
      carbs: c,
      fats: f,
      fibre: fb,
      mealType: mealType,
      dateStr: activeDate
    });

    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 40,
      spread: 70,
      origin: { y: 0.8 },
      colors: ['#34d399', '#06b6d4', '#fbbf24']
    });

    // Reset Form
    setCustomName('');
    setCustomCalories('');
    setCustomProtein('');
    setCustomCarbs('');
    setCustomFats('');
    setCustomFibre('');
    setRecentMeals(getOfflineMeals().slice(0, 6));
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    setIsSubmitting(false);
  };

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
          setSearchQuery('');
          window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        }
      }
    } catch {
      setNluFeedback({ type: 'error', message: 'Unable to reach local intelligence engine' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCloseSearch = () => {
    if (isClosing) return;
    triggerHaptic('light');
    playClickSound();
    setIsClosing(true);
    setTimeout(() => {
      navigate('/dashboard');
    }, 300);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 44, scale: 0.97 }}
      animate={isClosing ? { opacity: 0, y: 36, scale: 0.98 } : { opacity: 1, y: 0, scale: 1 }}
      transition={isClosing
        ? { duration: 0.3, ease: [0.4, 0, 0.7, 0.2] }
        : { type: 'spring', stiffness: 210, damping: 28, mass: 0.9, opacity: { duration: 0.28, ease: 'easeOut' } }}
      style={{ willChange: 'transform, opacity', transformOrigin: '50% 0%' }}
      className="max-w-4xl mx-auto space-y-5 pb-2 pt-2 select-none"
    >

      {/* ── HEADER ── */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h1 className="font-display font-bold text-[26px] text-white tracking-tight leading-tight">
            Food &amp; Nutrition
          </h1>
          <p className="text-[13px] text-zinc-400 mt-1">Search or scan to log a meal</p>
          {!isSelectedToday && (
            <p className="text-[11px] font-semibold text-emerald-300 mt-0.5">
              Logging for {new Date(`${activeDate}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleCloseSearch}
          aria-label="Close search"
          title="Close search"
          className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.12] text-zinc-200 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-90 shadow-md backdrop-blur-xl"
        >
          <X size={18} strokeWidth={2.2} />
        </button>
      </div>

      {/* ── SEARCH + QUICK ACTIONS (top of page) ── */}
      {activeTab === 'search' && (() => {
        const isStreetFood = /chaat|pani puri|golgappa|sev puri|bhel|samosa|kachori|vada pav|dabeli|pav bhaji|momos|roll|frankie|tikki|pakora|chole bhature|street/i.test(searchQuery || selectedFood?.food_name || '');
        return (
          <div className="space-y-3">
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-300 group-focus-within:text-emerald-300 transition-colors">
                <SearchIcon size={20} strokeWidth={2} />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search foods, e.g. 2 idlis"
                enterKeyHint="search"
                className="w-full pl-12 pr-20 h-14 rounded-2xl bg-zinc-900 border border-white/[0.16] text-white placeholder-zinc-400 text-[16px] font-medium shadow-[0_8px_24px_-12px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.07)] hover:border-white/25 focus:outline-none focus:border-emerald-400/70 focus:ring-4 focus:ring-emerald-400/[0.12] transition-all"
              />
              <div className="absolute inset-y-0 right-2 flex items-center gap-1">
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => { setSearchQuery(''); fetchSearch(''); }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={voice.isRecording ? 'Stop voice input' : 'Voice input'}
                  onClick={voice.isRecording ? voice.stopRecording : voice.startRecording}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ${voice.isRecording
                    ? 'bg-rose-500/20 text-rose-400 animate-pulse'
                    : 'text-zinc-400 hover:text-white hover:bg-white/10'}`}
                >
                  {voice.isRecording ? <MicOff size={17} /> : <Mic size={17} />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => { triggerHaptic('light'); playClickSound(); setShowBarcodeScanner(true); }}
                className="h-12 rounded-2xl text-[13.5px] font-semibold text-white flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.97] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/30"
              >
                <ScanBarcode size={18} strokeWidth={2} className="text-white/90" />
                <span>Scan barcode</span>
              </button>
              <button
                type="button"
                onClick={handlePickOrderScreenshot}
                className="h-12 rounded-2xl text-[13.5px] font-semibold text-white flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.97] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] bg-[#0e7490] hover:bg-[#12869f] border border-cyan-300/20"
              >
                <ImagePlus size={18} strokeWidth={2} className="text-white/90" />
                <span>Order screenshot</span>
              </button>
            </div>

            {isStreetFood && (
              <button
                type="button"
                onClick={() => { triggerHaptic('light'); playClickSound(); setShowCompass(true); }}
                className="w-full h-10 rounded-2xl bg-amber-500/10 hover:bg-amber-500/15 border border-amber-400/25 text-amber-100 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
              >
                <Sparkles size={14} className="text-amber-300" />
                <span>Street Food Compass</span>
              </button>
            )}
          </div>
        );
      })()}

      {/* ── MEAL TYPE SELECTOR ── */}
      <div className="space-y-2">
        <span className="text-[11px] text-zinc-500 font-semibold uppercase tracking-[0.14em] px-1">Log for</span>
        <MealSlotPicker value={mealType} onChange={(k) => { playClickSound(); setMealType(k); }} />
      </div>

      {/* ── TAB 1: FOOD DATABASE SEARCH ── */}
      {activeTab === 'search' && (
        <div className="space-y-5">

          {/* Selected Food Inspection & Log Capsule with Indian Portions & Cooking Style */}
          {createPortal(<AnimatePresence>
            {selectedFood && (() => {
              const sheet = sheetState({ food: selectedFood, servings, unit: selectedUnit, style: cookingStyle, mix });
              const { calculated, units: availableUnits, step } = sheet;
              const pickUnit = (key) => { setServings(servingsAfterUnit(selectedFood, selectedUnit, key, servings)); setSelectedUnit(key); };
              const changeDrink = (e) => setMix(tapMix(sheet, e));
              const isCurryOrStaple = isCookingStyleApplicable(selectedFood.food_name, selectedFood);

              // iPhone: the sheet is drawn natively in Liquid Glass; this page only supplies the numbers and handles taps
              if (nativeFoodSheetAvailable() && !nativeSheetFailed) {
                const vm = buildFoodSheetVm({ food: selectedFood, sheet, selectedUnit, servings, curry: isCurryOrStaple, cookingStyle, mealType, submitting: isSubmitting });
                const onNative = (e) => handleFoodSheetEvent(e, {
                  close: () => setSelectedFood(null), setSelectedUnit: pickUnit, setServings, step, changeDrink, setCookingStyle, setMealType,
                  addSide: handleSelectFood, log: handleConfirmLogFromDb, report: () => setShowCorrection(true),
                });
                return (
                  <React.Fragment key="food-sheet-native">
                    <NativeFoodSheet vm={vm} hidden={showCorrection} onEvent={onNative} onUnavailable={() => setNativeSheetFailed(true)} />
                    {showCorrection && (
                      <FoodCorrectionSheet
                        food={{ name: selectedFood.food_name, calories: selectedFood.calories, protein: selectedFood.protein, carbs: selectedFood.carbs, fats: selectedFood.fats, fibre: selectedFood.fibre, unit: selectedFood.serving_unit }}
                        onClose={() => setShowCorrection(false)}
                        onSaved={(c) => setSelectedFood((f) => ({ ...f, calories: c.calories, protein: c.protein, carbs: c.carbs, fats: c.fats, serving_unit: c.unit, est: false }))}
                      />
                    )}
                  </React.Fragment>
                );
              }

              return (
                <div className="fixed inset-0 z-[70] flex items-end justify-center" key="food-sheet">
                <motion.div className="absolute inset-0 bg-black/65" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedFood(null)} />
                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                  className="glass-sheet glass-sheet-neutral relative w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-[28px] bg-[#101014] border border-white/[0.09] border-b-0 shadow-2xl px-4 pt-3 space-y-5"
                  style={{ paddingBottom: 'calc(var(--sai-bottom) + 12px)' }}
                >
                  <div className="mx-auto h-1 w-10 rounded-full bg-white/20" />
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

                  {/* Log Meal As Segmented Picker */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider block px-0.5">
                      Log as
                    </span>
                    <MealSlotPicker value={mealType} onChange={setMealType} />
                  </div>

                  {/* Primary Action Button */}
                  <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-1 bg-gradient-to-t from-[#101014] via-[#101014] to-transparent">
                    <button
                      type="button"
                      onClick={handleConfirmLogFromDb}
                      disabled={isSubmitting}
                      className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm tracking-tight flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/10 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Check size={18} strokeWidth={2.6} />
                      <span>Log {calculated.calories} kcal</span>
                    </button>
                    <button type="button" onClick={() => setShowCorrection(true)} className="mt-2 w-full text-center text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer">
                      Something look wrong? <span className="underline underline-offset-2">Report a correction</span>
                    </button>
                    {showCorrection && (
                      <FoodCorrectionSheet
                        food={{ name: selectedFood.food_name, calories: selectedFood.calories, protein: selectedFood.protein, carbs: selectedFood.carbs, fats: selectedFood.fats, fibre: selectedFood.fibre, unit: selectedFood.serving_unit }}
                        onClose={() => setShowCorrection(false)}
                        onSaved={(c) => setSelectedFood((f) => ({ ...f, calories: c.calories, protein: c.protein, carbs: c.carbs, fats: c.fats, serving_unit: c.unit, est: false }))}
                      />
                    )}
                  </div>
                </motion.div>
                </div>
              );
            })()}
          </AnimatePresence>, document.body)}

          {/* Quick Repeat Recent Meals */}
          {!searchQuery && recentMeals.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 px-1">
                <Clock size={13} className="text-zinc-500" />
                <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-[0.14em]">Recent</span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto -mx-4 px-4 scroll-px-4 pb-1 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {recentMeals.map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => handleSelectFood({
                      food_name: rm.meal_name,
                      calories: rm.calories,
                      protein: rm.protein,
                      carbs: rm.carbs,
                      fats: rm.fats,
                      fibre: rm.fibre
                    })}
                    className="snap-start shrink-0 w-[152px] min-h-[92px] p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.07] text-left transition-all active:scale-[0.97] cursor-pointer flex flex-col justify-between gap-2"
                  >
                    <span className="font-medium text-[13px] text-zinc-100 leading-snug line-clamp-2 block">{rm.meal_name}</span>
                    <div className="flex items-baseline gap-1">
                      <span className="text-white font-semibold text-[15px] tabular-nums">{rm.calories}</span>
                      <span className="text-[10px] text-zinc-500 uppercase tracking-wider">kcal</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Quick Unbundled Indian Accompaniments */}
          {!searchQuery && !selectedFood && (
            <section className="space-y-2.5">
              <div className="flex items-baseline justify-between px-1">
                <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-[0.14em]">Sides &amp; chutneys</span>
                <span className="text-[10px] text-zinc-600">log on their own</span>
              </div>
              <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                    className="shrink-0 pl-2.5 pr-3 h-9 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 text-xs font-medium border border-white/[0.08] active:scale-95 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Plus size={13} className="text-emerald-300" />
                    <span>{side.name.replace(' (South Indian Vegetable)', '')}</span>
                    <span className="text-zinc-500 text-[10px] tabular-nums">{side.cal}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Results / popular foods */}
          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between px-1">
              <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-[0.14em] truncate pr-3">
                {searchQuery ? `Results for "${searchQuery}"` : 'Popular foods'}
              </span>
              <span className="text-[11px] text-zinc-600 tabular-nums shrink-0">{searchResults.length}</span>
            </div>

            {searchResults.length === 0 && searchQuery && !isSearching && (
              <div className="rounded-2xl border border-dashed border-white/[0.10] px-4 py-8 text-center">
                <p className="text-sm text-zinc-300 font-medium">Nothing found for "{searchQuery}"</p>
                <p className="text-xs text-zinc-500 mt-1">Try a simpler name, or scan the barcode if it's packaged.</p>
                <RequestDishButton name={searchQuery} />
              </div>
            )}

            {weakResults && searchResults.length > 0 && (
              <div className="px-1">
                <p className="text-[12.5px] text-zinc-400">No exact match. These are the closest.</p>
                <RequestDishButton key={searchQuery} name={searchQuery} compact />
              </div>
            )}

            {searchResults.length > 0 && (
              <div className="rounded-3xl bg-white/[0.035] border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06]">
                {searchResults.map((item, idx) => (
                  <button
                    key={`${item.food_name}-${idx}`}
                    type="button"
                    onClick={() => handleSelectFood(item)}
                    className={`w-full px-4 py-3.5 text-left transition-colors active:bg-white/[0.08] cursor-pointer flex items-center gap-3 ${selectedFood?.food_name === item.food_name ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]'}`}
                  >
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display font-semibold text-[15px] text-white leading-snug line-clamp-2">
                        {item.food_name}
                      </h4>
                      {(item.serving_unit || item.est) && (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {item.serving_unit && <span className="text-[12px] text-zinc-500 truncate">{item.serving_unit}</span>}
                          {item.est && <span className="shrink-0 px-1.5 rounded text-[9px] font-semibold uppercase tracking-wide text-amber-300/90 bg-amber-400/10">Est.</span>}
                        </div>
                      )}
                      <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 mt-1.5 text-[11px] tabular-nums">
                        <span><span className="text-[#8750f2]/80 font-medium">P</span> <span className="text-zinc-300">{item.protein}g</span></span>
                        <span><span className="text-[#e8783a]/80 font-medium">C</span> <span className="text-zinc-300">{item.carbs}g</span></span>
                        {item.fats != null && <span><span className="text-[#c2415f]/90 font-medium">F</span> <span className="text-zinc-300">{item.fats}g</span></span>}
                        {item.fibre > 0 && <span><span className="text-emerald-400/80 font-medium">Fb</span> <span className="text-zinc-300">{hasEstimatedFibre(item.food_name) ? '~' : ''}{Math.round(item.fibre * 10) / 10}g</span></span>}
                      </div>
                    </div>
                    <div className="text-right shrink-0 min-w-[40px]">
                      <div className="text-white font-semibold text-[17px] tabular-nums leading-none">{Math.round(item.calories)}</div>
                      <div className="text-[9px] text-zinc-500 uppercase tracking-wider mt-1">kcal</div>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-emerald-500/[0.14] border border-emerald-400/25 flex items-center justify-center text-emerald-300 shrink-0">
                      <Plus size={15} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

        </div>
      )}

      {/* ── TAB 2: CUSTOM MANUAL MACRO FORM ── */}
      {activeTab === 'custom' && (
        <form onSubmit={handleCustomSubmit} className="p-5 md:p-6 rounded-3xl bg-zinc-900/70 backdrop-blur-2xl border border-white/[0.08] shadow-2xl space-y-4">
          <div className="space-y-1">
            <h3 className="font-display font-semibold text-base text-white">Log Custom Item</h3>
            <p className="text-xs text-zinc-400">Enter custom dish nutrition directly into your daily ledger</p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-zinc-300 block mb-1">Meal Name</label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Grandma's Chicken Curry"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs focus:outline-none focus:border-white/30"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-xs font-semibold text-amber-400 block mb-1">Calories *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={customCalories}
                  onChange={(e) => setCustomCalories(e.target.value)}
                  placeholder="kcal"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs focus:outline-none focus:border-white/30 tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#8750f2] block mb-1">Protein (g)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={customProtein}
                  onChange={(e) => setCustomProtein(e.target.value)}
                  placeholder="grams"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs focus:outline-none focus:border-white/30 tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#e8783a] block mb-1">Carbs (g)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={customCarbs}
                  onChange={(e) => setCustomCarbs(e.target.value)}
                  placeholder="grams"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs focus:outline-none focus:border-white/30 tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#b41f45] block mb-1">Fats (g)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={customFats}
                  onChange={(e) => setCustomFats(e.target.value)}
                  placeholder="grams"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs focus:outline-none focus:border-white/30 tabular-nums"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !customName.trim() || !customCalories}
            className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs tracking-tight flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/10 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            <Check size={16} strokeWidth={2.6} />
            <span>Save & Log Meal</span>
          </button>
        </form>
      )}

      {/* ── TAB 3: SMART ASSISTANT ── */}
      {activeTab === 'ai_pro' && (
        <div className="p-5 md:p-6 rounded-3xl bg-zinc-900/70 backdrop-blur-2xl border border-white/[0.08] shadow-2xl space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="text-emerald-400 w-5 h-5" />
            <h3 className="font-display font-semibold text-base text-white">Natural Language Meal Logger</h3>
          </div>
          <p className="text-xs text-zinc-400">
            Type or speak your meal naturally, like "3 rotis, 1 cup dal tadka and cucumber salad", and Wellora will parse all nutritional quantities on device.
          </p>

          <div className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g. 2 eggs, 1 toast and black coffee"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs focus:outline-none focus:border-white/30"
            />
            <button
              type="button"
              onClick={() => handleFastNluLog(searchQuery)}
              disabled={isSubmitting || !searchQuery.trim()}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
            >
              Parse & Log
            </button>
          </div>

          {nluFeedback && (
            <div className={`p-3 rounded-xl text-xs ${nluFeedback.type === 'error' ? 'bg-rose-500/15 text-rose-300' : 'bg-amber-500/15 text-amber-300'}`}>
              {nluFeedback.message}
            </div>
          )}
        </div>
      )}

      {/* Street Food & Cheat Compass Modal */}
      <StreetFoodCompassModal
        isOpen={showCompass}
        onClose={() => setShowCompass(false)}
        onMealLogged={() => {
          setRecentMeals(getOfflineMeals().slice(0, 6));
          window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        }}
      />

      {showGuide && (
        <OrderGuide onCancel={() => setShowGuide(false)} onContinue={() => { setShowGuide(false); pickThenCrop(); }} />
      )}
      {cropFile && (
        <ImageCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onDone={(f) => { setCropFile(null); setOrderFile(f); setShowOrderPaste(true); }}
        />
      )}

      <OrderPasteModal
        isOpen={showOrderPaste}
        onClose={() => { setShowOrderPaste(false); setOrderFile(null); }}
        dateStr={activeDate}
        file={orderFile}
        onRepick={handlePickOrderScreenshot}
        onMealLogged={() => setRecentMeals(getOfflineMeals().slice(0, 6))}
      />

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={showBarcodeScanner}
        onClose={() => setShowBarcodeScanner(false)}
        onMealLogged={() => {
          setRecentMeals(getOfflineMeals().slice(0, 6));
          window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        }}
      />

    </motion.div>
  );
}

