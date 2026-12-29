const confetti = () => {}; // confetti disabled
import RequestDishButton from '../components/RequestDishButton';
import { recordMissedSearch } from '../utils/missedSearches';
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ChevronLeft,
  X,
  MessageSquare, 
  ArrowUp, 
  Volume2, 
  VolumeX, 
  Search, 
  Mic, 
  MicOff, 
  RotateCcw,
  Plus,
  ChevronRight, 
  Minus,
  Trash2,
  UtensilsCrossed,
  Droplets,
  Flame,
  Dna,
  Scale,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Check,
  Zap,
  Activity,
  Layers,
  Sparkle,
  Camera
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { getApiBase, localFetch } from '../utils/api';
import ManualMealModal from '../components/ManualMealModal';
import WeightLossModal from '../components/WeightLossModal';
import { useVoiceInput } from '../utils/useVoiceInput';
import { PHOTO_AI } from '../utils/features';
import ProUpsellModal from '../components/ProUpsellModal';
import { answerWhatIf, searchOfflineFoods, parseAndLogOffline, recordClarifyChoice } from '../utils/offlineNlu';
import { daySummary, mergeDayMeals } from '../utils/daySummary';
import { defaultSlotForNow } from '../utils/mealSlots';
import { scanPlatePhoto } from '../utils/plateScan';
import { takePendingAction } from '../utils/pendingAction';
import { 
  logMealOffline, 
  logWaterOffline, 
  deleteOfflineMeal, 
  deleteOfflineWater, 
  updateOfflineMeal,
  getOfflineMeals,
  getLocalTodayDate,
  getOfflineWater
} from '../utils/offlineStore';
import { getSavedWeightProfile, logWeightEntry, activeBurnCredit } from '../utils/weightLossEngine';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound, playCelebrationChime, playWaterDropSound } from '../utils/audio';
import { saveBodyWeightToHealthKit } from '../utils/useAppleHealth';
import { IconCuteBot } from '../components/Icons';

/** "Remove the last thing I said": delete the most recent meal or water entry of today. */
const PLACEHOLDERS = ['Try "2 idlis and a coffee"', 'Try "what was my breakfast"', 'Try "can I eat a pizza?"', 'Try "how many steps today"', 'Try "chicken biryani, 1 plate"'];

const TONES = {
  violet: { box: 'bg-violet-500/15 border-violet-400/25', icon: 'text-violet-300' },
  amber: { box: 'bg-amber-500/15 border-amber-400/25', icon: 'text-amber-300' },
  cyan: { box: 'bg-cyan-500/15 border-cyan-400/25', icon: 'text-cyan-300' },
  emerald: { box: 'bg-emerald-500/15 border-emerald-400/25', icon: 'text-emerald-300' },
};

/** The Companion's face: an iridescent ring that turns while it thinks and goes rose while it listens. */
function CompanionOrb({ size = 34, state = 'idle', still = false }) {
  const ring = state === 'listen'
    ? 'conic-gradient(from 0deg, #fb7185, #f43f5e, #fda4af, #fb7185)'
    : 'conic-gradient(from 0deg, #a78bfa, #6366f1, #22d3ee, #e8783a, #a78bfa)';
  const spin = still ? undefined : `orb-spin ${state === 'think' ? 1.8 : 10}s linear infinite`;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {!still && <div className="cc-motion absolute -inset-1 rounded-full blur-md opacity-50" style={{ background: ring, animation: spin }} />}
      <div className="cc-motion absolute inset-0 rounded-full" style={{ background: ring, animation: spin }} />
      <div
        className="cc-motion absolute inset-[2px] rounded-full bg-[#14141d] flex items-center justify-center text-violet-300"
        style={{ animation: state === 'idle' && !still ? 'orb-breathe 4.5s ease-in-out infinite' : undefined }}
      >
        <IconCuteBot size={Math.round(size * 0.58)} active={true} />
      </div>
    </div>
  );
}

function undoLastEntry() {
  const when = (e) => Date.parse(e.created_at || e.timestamp || '') || Number((String(e.id).match(/(\d{12,})/) || [])[1]) || 0;
  const all = [
    ...getOfflineMeals().map((e) => ({ kind: 'meal', e })),
    ...getOfflineWater().map((e) => ({ kind: 'water', e })),
  ].sort((a, b) => when(b.e) - when(a.e));
  const last = all[0];
  if (!last) return { text: "There's nothing logged today to remove." };
  if (last.kind === 'meal') {
    deleteOfflineMeal(last.e.id);
    return { text: `Removed ${last.e.meal_name || last.e.description || 'your last meal'} (${Math.round(last.e.calories || 0)} kcal).` };
  }
  deleteOfflineWater(last.e.id);
  return { text: `Removed ${last.e.volume_ml || 0} ml of water.` };
}


/** Meals for a day: local log plus whatever the dashboard loaded from the server, without duplicates. */
function mergedMealsFor(dateStr, dash) {
  return mergeDayMeals(dateStr, getOfflineMeals(dateStr), dash);
}
function waterFor(dateStr, dash) {
  return getOfflineWater(dateStr).reduce((a, w) => a + (w.volume_ml || 0), 0);
}
/** Today's numbers, worked out the same way as the Home dial. */
function summaryFor(dateStr, dash) {
  return daySummary({
    dateStr, dash, localMeals: getOfflineMeals(dateStr), localWaterMl: getOfflineWater(dateStr).reduce((a, w) => a + (w.volume_ml || 0), 0),
    plan: getSavedWeightProfile().plan, activeKcal: Math.round(dash?.wearable_data?.active_calories || 0), creditFn: activeBurnCredit,
  });
}
function buildTelemetry(dateStr, dash) {
  const profile = getSavedWeightProfile();
  const plan = profile.plan;
  const d = summaryFor(dateStr, dash);
  return {
    consumedCal: d.eaten,
    targetCal: d.budget,
    baseTargetCal: d.goal,
    activityCredit: d.credit,
    remainingCal: d.remainingCal,
    consumedP: d.protein,
    targetP: d.proteinGoal,
    remainingP: d.remainingP,
    consumedWater: d.waterMl,
    targetWater: d.waterGoal,
    waterPct: d.waterPct,
    currentWeight: profile.currentWeightKg,
    targetWeight: profile.targetWeightKg,
    goalType: plan?.goalType || profile.goalType || 'lose_fat',
    weeklyPace: plan?.goalType === 'lose_fat' ? (plan?.effectiveWeeklyLossKg ?? profile.weeklyPaceKg) : plan?.goalType === 'maintain' ? 0 : (plan?.effectiveWeeklyGainKg ?? profile.weeklyPaceKg),
    dailyDeficit: plan?.dailyDeficit ?? 0,
    dailySurplus: plan?.dailySurplus ?? 0,
    targetDateFormatted: plan?.progress?.targetDateFormatted || ''
  };
}

export default function Chat() {
  const navigate = useNavigate();
  const { messages, addMessage } = useStore();
  const selectedDate = useStore((s) => s.selectedDate);
  const dashboardData = useStore((s) => s.dashboardData);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [chatMode, setChatMode] = useState('fast'); // 'fast' | 'pro'
  const [proUpsell, setProUpsell] = useState(null); // source string when open
  const [typeaheadChips, setTypeaheadChips] = useState([]);
  const [isHudCollapsed, setIsHudCollapsed] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [phIdx, setPhIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPhIdx((i) => (i + 1) % PLACEHOLDERS.length), 3400);
    return () => clearInterval(t);
  }, []);
  const setModalOpen = useStore((s) => s.setModalOpen);

  useEffect(() => {
    setModalOpen('companion', true);
    return () => {
      setModalOpen('companion', false);
    };
  }, [setModalOpen]);

  const handleClose = useCallback(() => {
    triggerHaptic('light');
    setIsClosing(true);
    setTimeout(() => {
      navigate('/dashboard');
    }, 260);
  }, [navigate]);

  // ── LIVE BIOMETRIC CONTEXT TELEMETRY (Connected directly to Today's Rhythm) ──
  const [telemetry, setTelemetry] = useState(() => buildTelemetry(selectedDate, dashboardData));

  const refreshTelemetry = useCallback(() => {
    setTelemetry(buildTelemetry(useStore.getState().selectedDate, useStore.getState().dashboardData));
  }, []);

  // Follow the day open on the dashboard, and any change to that day's data
  useEffect(() => { refreshTelemetry(); }, [selectedDate, dashboardData, refreshTelemetry]);

  useEffect(() => {
    const handleUpdate = () => refreshTelemetry();
    window.addEventListener('wellora:dataUpdated', handleUpdate);
    window.addEventListener('wellora:profileUpdated', handleUpdate);
    return () => {
      window.removeEventListener('wellora:dataUpdated', handleUpdate);
      window.removeEventListener('wellora:profileUpdated', handleUpdate);
    };
  }, [refreshTelemetry]);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const audioRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    startPlateScan(file);
    e.target.value = '';
  };

  const startPlateScan = (file) => {
    triggerHaptic('medium');
    playClickSound();

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target.result;
      
      const userMsgId = 'msg_' + Date.now();
      addMessage({
        id: userMsgId,
        sender: 'user',
        text: 'Scanned meal plate',
        image: dataUrl,
        timestamp: new Date().toISOString()
      });

      setIsTyping(true);

      const result = await scanPlatePhoto(file);
      setIsTyping(false);

      if (!result.ok) {
        triggerHaptic('light');
        addMessage({
          id: 'msg_' + (Date.now() + 1),
          sender: 'ai',
          text: result.message,
          timestamp: new Date().toISOString()
        });
        return;
      }

      triggerHaptic('success');
      playClickSound();
      addMessage({
        id: 'msg_' + (Date.now() + 1),
        sender: 'ai',
        text: `I found **${result.plate.plateName}** (${result.plate.confidence} confidence). These portions are estimates from the photo, so check the amounts below and adjust before logging.${Number.isFinite(result.remaining) ? ` ${result.remaining} plate scan${result.remaining === 1 ? '' : 's'} left today.` : ''}`,
        plateBreakdown: result.plate,
        timestamp: new Date().toISOString()
      });
    };

    reader.readAsDataURL(file);
  };

  // A plate photo taken from the Quick Log sheet arrives here
  useEffect(() => {
    const p = takePendingAction('plate');
    if (p?.payload) startPlateScan(p.payload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVoiceInput = useCallback((text) => {
    setInput(text);
  }, []);

  const voice = useVoiceInput({
    onInterimResult: handleVoiceInput,
    onFinalResult: handleVoiceInput,
  });

  // Auto-launch voice if requested in query parameters
  const hasAutoStartedVoice = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('voice') === 'true' && !hasAutoStartedVoice.current) {
      hasAutoStartedVoice.current = true;
      const timer = setTimeout(() => {
        if (voice.isSupported && !voice.isListening) {
          voice.startListening();
        }
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [voice.isSupported, voice.isListening, voice.startListening]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  // Handle Typeahead suggestions as user types
  const handleInputChange = (e) => {
    const val = e.target.value;
    setInput(val);

    if (val.trim().length >= 2) {
      const results = searchOfflineFoods(val, 4);
      setTypeaheadChips(results);
    } else {
      setTypeaheadChips([]);
    }

    if (audioRef.current && isPlaying) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlaying(false);
    }
  };

  // Play audio when available
  const playAudio = useCallback((audioUrl) => {
    if (isMuted || !audioUrl) return;
    
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(`${getApiBase()}${audioUrl}`);
    audioRef.current = audio;
    
    audio.onplay = () => setIsPlaying(true);
    audio.onended = () => {
      setIsPlaying(false);
      audioRef.current = null;
    };
    audio.onerror = () => {
      setIsPlaying(false);
      audioRef.current = null;
    };
    
    audio.play().catch(() => {
      setIsPlaying(false);
      audioRef.current = null;
    });
  }, [isMuted]);

  const toggleMute = () => {
    if (audioRef.current && !isMuted) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlaying(false);
    }
    setIsMuted(!isMuted);
  };

  // Log from typeahead chip directly
  const handleChipSelect = async (food) => {
    triggerHaptic('medium');
    playClickSound();
    setTypeaheadChips([]);
    setInput('');

    const mealData = {
      mealName: food.name,
      calories: food.cal,
      protein: food.p,
      carbs: food.c,
      fats: food.f,
      fibre: food.fb,
      mealType: defaultSlotForNow()
    };

    const saved = await logMealOffline(mealData);
    playCelebrationChime();
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));

    addMessage({ id: Date.now(), text: `Logged ${food.name}`, sender: 'user' });

    addMessage({
      id: Date.now() + 1,
      text: `Logged 1 serving of **${food.name}** (${food.cal} kcal, ${food.p}g protein).`,
      sender: 'ai',
      extractedData: {
        intent: 'food_log',
        calories: food.cal,
        protein: food.p,
        carbs: food.c,
        fats: food.f,
        meal_id: saved.id,
        meal_name: food.name
      }
    });
  };

  // 1-Tap Quick Water from dock or hero prompt
  const handleQuickWater = async (ml) => {
    triggerHaptic('medium');
    playWaterDropSound();
    const saved = await logWaterOffline(ml);
    playCelebrationChime();
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));

    addMessage({ id: Date.now(), text: `+${ml}ml water`, sender: 'user' });

    const newTotal = waterFor(useStore.getState().selectedDate, null);
    const pct = Math.round((newTotal / telemetry.targetWater) * 100);

    addMessage({
      id: Date.now() + 1,
      text: `Added **+${ml}ml** water. Today's total is now **${newTotal} / ${telemetry.targetWater} ml** (${pct}%).`,
      sender: 'ai',
      extractedData: {
        intent: 'water_log',
        volume_ml: ml,
        entry_id: saved.id,
        new_total: newTotal,
        target_water: telemetry.targetWater
      }
    });
  };

  // Execute a prompt directly (from dynamic chips)
  const executePrompt = (promptText) => {
    triggerHaptic('light');
    playClickSound();
    setInput(promptText);
    setTimeout(() => {
      handleSendWithText(promptText);
    }, 50);
  };

  const nluCtx = () => {
    const st = useStore.getState();
    return { selectedDate: st.selectedDate, todayStr: getLocalTodayDate(), getMeals: (d) => mergedMealsFor(d, st.dashboardData), getWaterMl: (d) => waterFor(d, st.dashboardData), getDay: (d) => summaryFor(d, st.dashboardData) };
  };

  // Each food in a message is its own log, so it can be edited or undone on its own
  const logParsedFood = async (parsed) => {
    const slot = parsed.mealType || defaultSlotForNow();
    const many = Array.isArray(parsed.items) && parsed.items.length > 1;
    const entries = many
      ? parsed.items.map((it) => ({ mealName: it.shown || `${it.quantity}× ${it.name}`, calories: it.calories, protein: it.protein, carbs: it.carbs, fats: it.fat, fibre: it.fibre, items: [it] }))
      : [{ mealName: parsed.mealName, calories: parsed.calories, protein: parsed.protein, carbs: parsed.carbs, fats: parsed.fats, fibre: parsed.fibre, items: parsed.items }];
    const saved = [];
    for (const e of entries) saved.push(await logMealOffline({ ...e, mealType: slot, dateStr: parsed.logDate }));
    playCelebrationChime();
    triggerHaptic('success');
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    const card = (e, sv) => ({ intent: 'food_log', calories: e.calories, protein: e.protein, carbs: e.carbs, fats: e.fats, meal_id: sv.id, meal_name: e.mealName, is_offline: true });
    if (!many) {
      addMessage({ id: Date.now() + 1, text: parsed.reply, sender: 'ai', extractedData: card(entries[0], saved[0]) });
      return;
    }
    entries.forEach((e, i) => addMessage({
      id: Date.now() + 1 + i,
      text: `**Logged** ✓\n\n${e.mealName}\n\n**${Math.round(e.calories)} kcal** · ${Math.round(e.protein)} g protein`,
      sender: 'ai',
      extractedData: card(e, saved[i]),
    }));
    const tail = parsed.extra || '';
    if (tail) addMessage({ id: Date.now() + 1 + entries.length, text: tail, sender: 'ai' });
  };

  const [pickedClarify, setPickedClarify] = useState(() => new Set());
  const confirmClarify = async (msgId, opt) => {
    const parsed = opt.parsed;
    if (!parsed || parsed.type !== 'food_log' || pickedClarify.has(msgId)) return;
    setPickedClarify((prev) => new Set(prev).add(msgId));
    recordClarifyChoice(opt.memoryKey, opt.itemName);
    await logParsedFood(parsed);
  };

  const handleSendWithText = async (textToSend) => {
    if (!textToSend.trim()) return;

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlaying(false);
    }

    const userMsg = { id: Date.now(), text: textToSend, sender: 'user' };
    addMessage(userMsg);
    setInput('');
    setTypeaheadChips([]);
    setIsTyping(true);
    triggerHaptic('light');

    // ── FAST NLU PATH (Local / Zero-LLM, 100% On-Device & Deterministic) ──
    if (chatMode === 'fast') {
      // Questions, weight, water and undo are answered on-device first, so a question can never be mistaken for food by a server
      const localFirst = parseAndLogOffline(textToSend, nluCtx());
      const shouldRunLocal = (typeof navigator !== 'undefined' && !navigator.onLine)
        || true; // fast mode is fully on-device; the dev server must never guess a different food

      if (!shouldRunLocal) {
        try {
          const response = await localFetch(`/api/chat/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: textToSend, user_id: 1, mode: 'fast' }),
            signal: AbortSignal.timeout(1500)
          });

          if (response.ok) {
            const data = await response.json();
            addMessage({
              id: Date.now() + 1,
              text: data.reply,
              sender: 'ai',
              extractedData: data.extracted_data,
              audioUrl: data.audio_url,
            });
            window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
            if (data.audio_url) playAudio(data.audio_url);
            setIsTyping(false);
            return;
          }
        } catch {
          // Fallback to client-side 100% offline Fast NLU
        }
      }

      const parsed = localFirst;
      if (parsed.type === 'undo_last') {
        const res = undoLastEntry();
        triggerHaptic('light');
        window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        addMessage({ id: Date.now() + 1, text: res.text, sender: 'ai' });
        setIsTyping(false);
        return;
      }

      if (parsed.type === 'edit_last') {
        deleteOfflineMeal(parsed.mealId);
        await logParsedFood(parsed.replacement);
      } else if (parsed.type === 'food_log') {
        await logParsedFood(parsed);
      } else if (parsed.type === 'water') {
        const saved = await logWaterOffline(parsed.volumeMl, 'water', parsed.logDate);
        playWaterDropSound();
        triggerHaptic('success');
        window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));

        addMessage({
          id: Date.now() + 1,
          text: parsed.reply,
          sender: 'ai',
          extractedData: {
            intent: 'water_log',
            volume_ml: parsed.volumeMl,
            entry_id: saved.id,
            new_total: waterFor(useStore.getState().selectedDate, null),
            target_water: telemetry.targetWater
          }
        });
      } else if (parsed.type === 'weight_log') {
        playCelebrationChime();
        triggerHaptic('success');
        window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        window.dispatchEvent(new CustomEvent('wellora:profileUpdated'));
        addMessage({
          id: Date.now() + 1,
          text: parsed.reply,
          sender: 'ai',
          extractedData: {
            intent: 'weight_log',
            weight_kg: parsed.weightKg
          }
        });
      } else if (parsed.type === 'meal_suggestion') {
        triggerHaptic('light');
        addMessage({
          id: Date.now() + 1,
          text: parsed.reply,
          sender: 'ai',
          extractedData: {
            intent: 'meal_suggestion',
            suggestions: parsed.suggestions,
            remaining_cal: parsed.remainingCal,
            remaining_p: parsed.remainingP
          }
        });
      } else if (parsed.type === 'clarify') {
        triggerHaptic('light');
        addMessage({
          id: Date.now() + 1,
          text: parsed.reply,
          sender: 'ai',
          clarifyOptions: parsed.options
        });
      } else if (parsed.type === 'plan_info') {
        triggerHaptic('light');
        addMessage({
          id: Date.now() + 1,
          text: parsed.reply,
          sender: 'ai'
        });
      } else {
        if (parsed.notFoundName) recordMissedSearch(parsed.notFoundName, []);
        addMessage({
          id: Date.now() + 1,
          text: parsed.reply,
          sender: 'ai',
          showManualOption: true,
          requestDish: parsed.notFoundName || undefined
        });
      }
      setIsTyping(false);
      return;
    }

    // What-if sums come from the app's own plan, never from a language model
    const whatIf = answerWhatIf(textToSend);
    if (whatIf) {
      addMessage({ id: Date.now() + 1, text: whatIf.reply, sender: 'ai' });
      setIsTyping(false);
      return;
    }

    // ── PRO LLM PATH ──
    try {
      const response = await localFetch(`/api/chat/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: textToSend, user_id: 1, mode: 'pro' }),
        signal: AbortSignal.timeout(18000)
      });
      const data = await response.json();
      addMessage({
        id: Date.now() + 1,
        text: data.reply,
        sender: 'ai',
        extractedData: data.extracted_data,
        audioUrl: data.audio_url,
      });
      window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
      if (data.audio_url) playAudio(data.audio_url);
    } catch {
      const parsed = parseAndLogOffline(textToSend, nluCtx());
      if (parsed.type === 'undo_last') {
        const res = undoLastEntry();
        window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        addMessage({ id: Date.now() + 1, text: res.text, sender: 'ai' });
      } else if (parsed.type === 'food_log') {
        await logParsedFood(parsed);
      } else {
        addMessage({
          id: Date.now() + 1,
          text: "I couldn't reach the server right now. You can continue logging meals instantly using Search or Quick Log.",
          sender: 'ai',
          showManualOption: true
        });
      }
    } finally {
      setIsTyping(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    handleSendWithText(input.trim());
  };

  const orbState = voice.isListening ? 'listen' : isTyping ? 'think' : 'idle';
  const calPct = Math.min(100, Math.round((telemetry.consumedCal / Math.max(1, telemetry.targetCal)) * 100));
  const chatting = messages.length > 1;
  const calOver = telemetry.consumedCal > telemetry.targetCal;
  const proPct = Math.min(100, Math.round((telemetry.consumedP / Math.max(1, telemetry.targetP)) * 100));
  const starters = (() => {
    const h = new Date().getHours();
    const slot = h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner';
    return [
      { title: `${slot[0].toUpperCase() + slot.slice(1)} ideas`, sub: 'Fits what you have left', tone: 'violet', icon: Sparkles, run: () => executePrompt(`Suggest a light ${slot}`) },
      { title: 'Log a meal', sub: '"2 eggs and coffee"', tone: 'amber', icon: UtensilsCrossed, run: () => executePrompt('2 boiled eggs and coffee') },
      { title: 'Add water', sub: '+250 ml, one tap', tone: 'cyan', icon: Droplets, run: () => handleQuickWater(250) },
    ];
  })();

  // Determine dynamic time-of-day greeting
  const greetingData = useMemo(() => {
    const hr = new Date().getHours();
    let timeGreeting = "Good afternoon";
    if (hr < 12) timeGreeting = "Good morning";
    else if (hr >= 17) timeGreeting = "Good evening";

    return {
      title: timeGreeting,
      subtitle: telemetry.consumedCal > 0
        ? `You've logged ${telemetry.consumedCal} kcal of your ${telemetry.targetCal} kcal goal.`
        : `Your daily target is ${telemetry.targetCal} kcal${telemetry.goalType === 'maintain' ? ' to maintain your weight.' : telemetry.goalType === 'lose_fat' ? ` for ${telemetry.weeklyPace} kg/wk fat loss.` : ` for ${telemetry.weeklyPace} kg/wk ${telemetry.goalType === 'build_muscle' ? 'muscle gain' : 'weight gain'}.`}`
    };
  }, [telemetry]);

  return (
    <>
      {/* Dimmed interactive backdrop with smooth fade */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: isClosing ? 0 : 1 }}
        transition={{ duration: 0.24, ease: 'easeOut' }}
        className="fixed inset-0 z-40 bg-black/75"
        style={{ touchAction: 'none' }}
        onClick={handleClose}
      />

      {/* Interactive iOS-style Popup Sheet with hardware-accelerated translate3d */}
      <motion.div 
        initial={{ y: '100%' }}
        animate={{ y: isClosing ? '100%' : 0 }}
        transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
        style={{ willChange: 'transform', transform: 'translateZ(0)', touchAction: 'pan-y', overscrollBehavior: 'contain' }}
        className="fixed inset-x-0 bottom-0 top-[max(calc(var(--sai-top)+8px),12px)] md:top-8 max-w-2xl mx-auto rounded-t-[32px] sm:rounded-[28px] bg-[#0d0d14] border-t sm:border border-white/[0.1] shadow-[0_-12px_40px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(255,255,255,0.1)] flex flex-col overflow-hidden z-50 select-none"
      >
        {/* One soft, barely-there glow at the top */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(16,185,129,0.10),transparent)]" />

        {/* Grab handle */}
        <div className="relative w-9 h-[3px] rounded-full bg-white/20 mx-auto mt-2.5 mb-2 shrink-0" />

        {/* ═══ HEADER: identity + the day at a glance ═══ */}
        <div className="relative shrink-0 px-4 pb-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleClose}
              className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] flex items-center justify-center text-zinc-300 active:scale-90 transition-all cursor-pointer"
              title="Close"
            >
              <X size={15} strokeWidth={2.4} />
            </button>

            <div className="flex items-center gap-2.5">
              <CompanionOrb size={34} state={orbState} />
              <div className="leading-tight text-left">
                <h1 className="font-display font-semibold text-[15px] text-white tracking-tight">Companion</h1>
                <p className="text-[10.5px] text-zinc-500 flex items-center gap-1.5 mt-0.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${orbState === 'listen' ? 'bg-rose-400' : orbState === 'think' ? 'bg-violet-400' : 'bg-emerald-400'} animate-pulse`} />
                  {orbState === 'listen' ? 'Listening' : orbState === 'think' ? 'Thinking' : 'On this device'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => { triggerHaptic('light'); setShowManualModal(true); }}
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] flex items-center justify-center text-zinc-300 active:scale-90 transition-all cursor-pointer"
                title="Search foods"
              >
                <Search size={14} />
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] flex items-center justify-center text-zinc-300 active:scale-90 transition-all cursor-pointer"
                title={isMuted ? 'Unmute voice' : 'Mute voice'}
              >
                {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
            </div>
          </div>

          {/* Day pulse: one big number, three live bars. Each is tappable. */}
          <div className={`${chatting ? 'mt-2.5 pt-2.5 pb-2.5' : 'mt-3.5 pt-3 pb-3'} rounded-[22px] bg-white/[0.045] border border-white/[0.08] px-4 transition-all`}>
            <button
              type="button"
              onClick={() => executePrompt('How can I balance my remaining calories today?')}
              className="w-full flex items-end justify-between cursor-pointer active:scale-[0.99] transition-transform text-left"
            >
              <span className="flex items-baseline gap-1.5">
                <span className="font-display font-semibold text-[30px] leading-none text-white tabular-nums tracking-tight">{telemetry.remainingCal}</span>
                <span className="text-[12.5px] text-zinc-400">kcal left</span>
              </span>
              <span className="text-[12px] text-zinc-400 tabular-nums">{telemetry.consumedCal} of {telemetry.targetCal} kcal</span>
            </button>
            <div className="mt-3 h-[6px] rounded-full bg-white/[0.08] overflow-hidden">
              <motion.div
                className={`h-full rounded-full ${calOver ? 'bg-rose-400' : 'bg-emerald-500'}`}
                initial={false}
                animate={{ width: `${Math.max(calPct, 2)}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 22 }}
              />
            </div>
            {!chatting && <div className="mt-3 grid grid-cols-2 gap-4">
              <button type="button" onClick={() => executePrompt('Suggest a high protein snack')} className="text-left cursor-pointer active:scale-[0.97] transition-transform">
                <div className="flex items-baseline justify-between text-[11px]">
                  <span className="text-zinc-400">Protein</span>
                  <span className="text-zinc-200 font-semibold tabular-nums">{telemetry.remainingP}g <span className="text-zinc-500 font-normal">left</span></span>
                </div>
                <div className="mt-1.5 h-[3px] rounded-full bg-white/[0.07] overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-700" style={{ width: `${proPct}%` }} />
                </div>
              </button>
              <button type="button" onClick={() => handleQuickWater(250)} className="text-left cursor-pointer active:scale-[0.97] transition-transform">
                <div className="flex items-baseline justify-between text-[11px]">
                  <span className="text-zinc-400">Water</span>
                  <span className="text-zinc-200 font-semibold tabular-nums">{telemetry.consumedWater}<span className="text-zinc-500 font-normal"> ml</span></span>
                </div>
                <div className="mt-1.5 h-[3px] rounded-full bg-white/[0.07] overflow-hidden">
                  <div className="h-full rounded-full bg-cyan-400 transition-[width] duration-700" style={{ width: `${telemetry.waterPct}%` }} />
                </div>
              </button>
            </div>}
          </div>
        </div>

        {/* ═══ STREAM ═══ */}
        <div
          data-modal-scroll="true"
          className="relative flex-1 overflow-y-auto px-4 pt-1 pb-3 space-y-3.5 scroll-smooth hide-scrollbar"
          style={{ WebkitOverflowScrolling: 'touch', overscrollBehaviorY: 'contain' }}
        >
          {messages.length <= 1 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="pt-3 pb-1"
            >
              <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-zinc-500">{greetingData.title}</p>
              <h2 className="font-display font-semibold text-[26px] leading-[1.15] text-white mt-1.5 tracking-tight">
                {telemetry.remainingCal > 0 ? 'What are we eating next?' : 'Target hit. Nicely done.'}
              </h2>
              <p className="text-[13.5px] text-zinc-400 mt-2 leading-relaxed">
                {telemetry.remainingCal > 0
                  ? `${telemetry.remainingCal} kcal and ${telemetry.remainingP}g protein to go${selectedDate === getLocalTodayDate() ? ' today' : ' on ' + new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}. Type or speak it, I will do the maths.`
                  : 'Stay hydrated and rest well. You can still log anything else you have had.'}
              </p>

              <div className="mt-5 divide-y divide-white/[0.06] rounded-2xl bg-white/[0.035] border border-white/[0.07] overflow-hidden">
                {starters.map((s, i) => (
                  <motion.button
                    key={s.title}
                    type="button"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.08 + i * 0.05, duration: 0.3 }}
                    onClick={s.run}
                    className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors cursor-pointer"
                  >
                    <span className="flex-1 min-w-0">
                      <span className="block text-[15px] font-medium text-white leading-tight">{s.title}</span>
                      <span className="block text-[12.5px] text-zinc-500 leading-tight mt-0.5 truncate">{s.sub}</span>
                    </span>
                    <ChevronRight size={16} className="text-zinc-600 shrink-0" />
                  </motion.button>
                ))}
              </div>

              <div className="mt-5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-zinc-500 font-semibold mb-2.5">Or just ask</p>
                <div className="flex flex-wrap gap-1.5">
                  {['What did I eat today?', 'How many steps today?', 'How was my week?', 'Can I eat a pizza?'].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => executePrompt(q)}
                      className="px-3.5 h-9 rounded-full text-[12.5px] text-zinc-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] active:scale-95 transition-all cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          <AnimatePresence initial={false}>
            {messages.map((msg, idx) => {
              if (messages.length <= 1 && msg.sender === 'ai') return null;
              const mine = msg.sender === 'user';
              const stamp = msg.timestamp ? new Date(msg.timestamp) : null;
              const showStamp = stamp && !Number.isNaN(stamp.getTime()) && (idx === messages.length - 1 || messages[idx + 1]?.sender !== msg.sender);
              return (
                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  key={msg.id}
                  className={`flex w-full gap-2 ${mine ? 'justify-end' : 'justify-start'}`}
                >
                  {!mine && <div className="pt-0.5"><CompanionOrb size={24} state="idle" still /></div>}
                  <div className={`flex flex-col min-w-0 ${mine ? 'items-end max-w-[82%]' : 'items-start max-w-[88%]'}`}>
                    {msg.image && (
                      <div className="mb-2 rounded-2xl overflow-hidden border border-white/10 max-h-56 max-w-xs shadow-lg">
                        <img src={msg.image} alt="Scanned meal plate" className="w-full h-full object-cover" />
                      </div>
                    )}

                    <div className={`select-text px-3.5 py-2.5 ${
                      mine
                        ? 'rounded-[20px] rounded-br-md bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_6px_20px_-6px_rgba(99,102,241,0.7)]'
                        : 'rounded-[20px] rounded-tl-md bg-white/[0.05] border border-white/[0.08] text-zinc-100'
                    }`}>
                      <div className="prose prose-invert prose-p:leading-relaxed prose-p:my-0.5 prose-strong:text-white max-w-none text-[14px]">
                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                      </div>

                      {msg.clarifyOptions && (
                        <div className="mt-2.5 flex flex-col gap-1.5">
                          {msg.clarifyOptions.map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              disabled={pickedClarify.has(msg.id)}
                              onClick={() => confirmClarify(msg.id, opt)}
                              className="w-full px-3 py-2.5 rounded-xl bg-violet-500/[0.12] hover:bg-violet-500/[0.22] border border-violet-400/25 text-left text-[12.5px] font-medium text-violet-50 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.98] disabled:opacity-40 transition-all"
                            >
                              <span>{opt.label}</span>
                              <span className="text-violet-200/70 tabular-nums">{opt.kcal} kcal</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {msg.requestDish && <RequestDishButton name={msg.requestDish} compact />}
                      {msg.showManualOption && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setShowManualModal(true)}
                            className="h-8 px-3 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-100 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                          >
                            <Search size={12} />
                            Search foods
                          </button>
                          <button
                            type="button"
                            onClick={() => { triggerHaptic('light'); setProUpsell('unrecognised'); }}
                            className="h-8 px-3 rounded-full bg-gradient-to-r from-violet-500/30 to-fuchsia-500/30 border border-violet-300/35 text-violet-50 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                          >
                            <Sparkles size={12} />
                            Ask AI
                          </button>
                        </div>
                      )}
                    </div>

                    {msg.sender === 'ai' && msg.plateBreakdown && (
                      <InteractivePlateVisionCard
                        data={msg.plateBreakdown}
                        onMealLogged={() => {
                          refreshTelemetry();
                          window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
                        }}
                      />
                    )}
                    {msg.sender === 'ai' && msg.extractedData?.intent === 'food_log' && msg.extractedData?.calories > 0 && (
                      <InteractiveMealCard data={msg.extractedData} />
                    )}
                    {msg.sender === 'ai' && msg.extractedData?.intent === 'water_log' && (
                      <InteractiveWaterCard data={msg.extractedData} />
                    )}
                    {msg.sender === 'ai' && msg.extractedData?.intent === 'weight_log' && (
                      <InteractiveWeightCard data={msg.extractedData} onOpenModal={() => setShowWeightModal(true)} />
                    )}
                    {msg.sender === 'ai' && msg.extractedData?.intent === 'meal_suggestion' && msg.extractedData?.suggestions && (
                      <InteractiveSuggestionCard
                        suggestions={msg.extractedData.suggestions}
                        onLogSuggestion={(s) => { executePrompt(s.query || `${s.calories} kcal ${s.title}`); }}
                      />
                    )}

                    {showStamp && (
                      <span className="mt-1 px-1 text-[10px] text-zinc-600 tabular-nums">{stamp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {isTyping && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2">
              <CompanionOrb size={24} state="think" />
              <div className="px-3.5 h-9 flex items-center gap-1.5 rounded-[18px] rounded-tl-md bg-white/[0.05] border border-white/[0.08]">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="cc-motion w-1.5 h-1.5 rounded-full bg-violet-300" style={{ animation: `wave-dot 1.1s ease-in-out ${i * 0.15}s infinite` }} />
                ))}
              </div>
            </motion.div>
          )}
          <div ref={messagesEndRef} className="h-2" />
        </div>

        {/* ═══ COMPOSER ═══ */}
        <div
          className="relative shrink-0 px-3.5 pt-2 z-20"
          style={{ paddingBottom: 'max(calc(var(--sai-bottom) + 8px), 14px)' }}
        >
          <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-5 h-5 bg-gradient-to-t from-[#0d0d14] to-transparent" />

          <div className="flex items-center gap-1.5 mb-2 overflow-x-auto no-scrollbar -mx-3.5 px-3.5">
            {[
              { k: 'w250', label: '+250 ml', run: () => handleQuickWater(250) },
              { k: 'w500', label: '+500 ml', run: () => handleQuickWater(500) },
              { k: 'eggs', label: '2 eggs', run: () => executePrompt('2 boiled eggs') },
              { k: 'coffee', label: 'Coffee', run: () => executePrompt('1 coffee') },
              { k: 'ideas', label: 'Meal ideas', run: () => executePrompt('Suggest a light meal') },
              { k: 'search', label: 'Search foods', run: () => { triggerHaptic('light'); setShowManualModal(true); } },
            ].map((c) => (
              <button
                key={c.k}
                type="button"
                onClick={c.run}
                className="h-8 px-3.5 rounded-full bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-[12.5px] text-zinc-200 inline-flex items-center shrink-0 active:scale-95 transition-all cursor-pointer"
              >
                {c.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => { triggerHaptic('light'); setProUpsell('chip'); }}
              className="h-8 pl-3.5 pr-2.5 rounded-full bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-[12.5px] text-zinc-200 inline-flex items-center gap-2 shrink-0 active:scale-95 transition-all cursor-pointer"
            >
              Ask AI
              <span className="px-1.5 py-px rounded-md bg-amber-400/15 text-[9px] font-bold tracking-wider text-amber-300">PRO</span>
            </button>
          </div>

          <AnimatePresence>
            {typeaheadChips.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="flex items-center gap-1.5 mb-2 overflow-x-auto no-scrollbar"
              >
                <span className="text-[10px] text-zinc-500 uppercase tracking-wider mr-1 shrink-0">Match</span>
                {typeaheadChips.map((chip, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleChipSelect(chip)}
                    className="h-8 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-[12px] text-zinc-200 flex items-center gap-1.5 shrink-0 transition-all cursor-pointer active:scale-95"
                  >
                    <Plus size={11} className="text-emerald-300" />
                    <span>{chip.name}</span>
                    <span className="text-[11px] text-zinc-500 tabular-nums">{chip.cal} kcal</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {voice.isListening && (
            <div className="mb-2 py-2 px-3.5 rounded-2xl bg-rose-500/[0.12] border border-rose-400/30 text-rose-100 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-[3px] h-3.5">
                  {[0.6, 0.8, 0.5, 0.7, 0.6].map((d, i) => (
                    <span key={i} className="cc-motion w-[3px] h-full bg-rose-300 rounded-full" style={{ animation: `bounce ${d}s ease-in-out ${i * 0.08}s infinite` }} />
                  ))}
                </div>
                <span className="font-medium">Listening. Say what you ate.</span>
              </div>
              <button type="button" onClick={voice.stopListening} className="text-xs text-rose-100 font-semibold px-3 h-7 rounded-full bg-rose-500/30 cursor-pointer active:scale-95">
                Done
              </button>
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="flex items-center gap-1 pl-1.5 pr-1.5 h-[52px] rounded-[26px] bg-white/[0.07] border border-white/[0.12] backdrop-blur-xl shadow-[0_10px_30px_-12px_rgba(0,0,0,0.8)] focus-within:border-emerald-400/60 focus-within:shadow-[0_0_0_4px_rgba(16,185,129,0.12),0_10px_30px_-12px_rgba(0,0,0,0.8)] transition-all"
          >
            {PHOTO_AI && (<>
            <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageSelect} />

            <button
              type="button"
              onClick={() => { triggerHaptic('light'); fileInputRef.current?.click(); }}
              className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-all cursor-pointer active:scale-90 shrink-0"
              title="Snap a meal photo"
            >
              <Camera size={18} />
            </button>
            </>)}

            {voice.isSupported && (
              <button
                type="button"
                onClick={() => { triggerHaptic('medium'); voice.toggleListening(); }}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer active:scale-90 shrink-0 ${
                  voice.isListening ? 'bg-rose-500 text-white animate-pulse' : 'text-zinc-400 hover:text-white hover:bg-white/10'
                }`}
                title="Speak your meal"
              >
                {voice.isListening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
            )}

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={handleInputChange}
              className="flex-1 min-w-0 bg-transparent h-full px-1.5 focus:outline-none text-[14.5px] text-white placeholder-zinc-500"
              placeholder={voice.isListening ? 'Listening...' : PLACEHOLDERS[phIdx]}
            />

            <button
              type="submit"
              disabled={!input.trim()}
              className="w-9 h-9 flex items-center justify-center rounded-full text-white bg-emerald-600 hover:bg-emerald-500 transition-all duration-200 disabled:bg-white/[0.07] disabled:text-zinc-600 disabled:cursor-not-allowed active:scale-90 cursor-pointer shrink-0"
            >
              <ArrowUp size={17} strokeWidth={2.6} />
            </button>
          </form>
        </div>
      </motion.div>

      <ProUpsellModal open={Boolean(proUpsell)} source={proUpsell || 'unknown'} onClose={() => setProUpsell(null)} />
      <ManualMealModal 
        isOpen={showManualModal}
        onClose={() => setShowManualModal(false)}
        onMealLogged={() => {
          refreshTelemetry();
          window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        }}
      />

      <WeightLossModal
        isOpen={showWeightModal}
        onClose={() => setShowWeightModal(false)}
        onProfileSaved={() => {
          refreshTelemetry();
          window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
          window.dispatchEvent(new CustomEvent('wellora:profileUpdated'));
        }}
      />
    </>
  );
}

/* ═══════════════════════════════════════════════════════
    INTERACTIVE MULTI-ITEM PLATE VISION BREAKDOWN CARD
═══════════════════════════════════════════════════════ */

function InteractivePlateVisionCard({ data, onMealLogged }) {
  const [items, setItems] = useState(data.items || []);
  const [isLogged, setIsLogged] = useState(false);

  const totalCal = items.reduce((acc, it) => acc + Math.round(it.cal * (it.qty || 1)), 0);
  const totalP = Math.round(items.reduce((acc, it) => acc + (it.p * (it.qty || 1)), 0) * 10) / 10;
  const totalC = Math.round(items.reduce((acc, it) => acc + (it.c * (it.qty || 1)), 0) * 10) / 10;
  const totalF = Math.round(items.reduce((acc, it) => acc + (it.f * (it.qty || 1)), 0) * 10) / 10;
  const totalFb = Math.round(items.reduce((acc, it) => acc + ((it.fb || it.fibre || 0) * (it.qty || 1)), 0) * 10) / 10;

  const handleQtyChange = (idx, delta) => {
    triggerHaptic('light');
    playClickSound();
    setItems(prev => prev.map((it, i) => {
      if (i !== idx) return it;
      const newQty = Math.max(0.5, Math.round(((it.qty || 1) + delta) * 10) / 10);
      return { ...it, qty: newQty };
    }));
  };

  const handleConfirmLog = async () => {
    triggerHaptic('success');
    playCelebrationChime();
    confetti({
      particleCount: 45,
      spread: 70,
      origin: { y: 0.8 },
      colors: ['#34d399', '#06b6d4', '#fbbf24', '#a855f7']
    });

    const mealTitle = items.map(it => `${it.qty}× ${it.name}`).join(' + ');
    await logMealOffline({
      mealName: mealTitle,
      calories: totalCal,
      protein: totalP,
      carbs: totalC,
      fats: totalF,
      fibre: totalFb,
      mealType: defaultSlotForNow()
    });

    setIsLogged(true);
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    if (onMealLogged) onMealLogged();
  };

  if (isLogged) {
    return (
      <div className="mt-2.5 p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2 shadow-sm">
        <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
        <span className="font-semibold">Logged {totalCal} kcal & {totalP}g protein to your daily dashboard! </span>
      </div>
    );
  }

  return (
    <div className="mt-3 p-4 rounded-3xl bg-black/60 border border-purple-500/35 shadow-[0_8px_30px_rgba(168,85,247,0.25)] backdrop-blur-2xl space-y-3.5 w-full">
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
            AI Vision Plate Breakdown
          </span>
        </div>
        <span className="text-xs font-bold text-amber-300 tabular-nums">{totalCal} kcal</span>
      </div>

      {/* Itemized Detected Plate Items with English Katori sizing */}
      <div className="space-y-2">
        {items.map((it, idx) => (
          <div key={it.id || idx} className="flex items-center justify-between p-2 rounded-xl bg-white/[0.03] border border-white/5">
            <div className="min-w-0 pr-2">
              <div className="text-xs font-medium text-white truncate">{it.name}</div>
              <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 tabular-nums">
                <span>{Math.round(it.cal * it.qty)} kcal</span>
                <span>•</span>
                <span className="text-emerald-400 font-medium">{Math.round(it.p * it.qty * 10) / 10}g P</span>
                <span>•</span>
                <span className="text-purple-300 capitalize">{it.unit}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-lg border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => handleQtyChange(idx, -0.5)}
                className="w-5 h-5 rounded flex items-center justify-center bg-white/10 text-white hover:bg-white/20 active:scale-90 cursor-pointer"
              >
                <Minus size={10} />
              </button>
              <span className="text-xs font-bold text-white px-1 tabular-nums">{it.qty}×</span>
              <button
                type="button"
                onClick={() => handleQtyChange(idx, 0.5)}
                className="w-5 h-5 rounded flex items-center justify-center bg-white/10 text-white hover:bg-white/20 active:scale-90 cursor-pointer"
              >
                <Plus size={10} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Scaled Macro Pills */}
      <div className="grid grid-cols-4 gap-1.5 text-center tabular-nums pt-1 border-t border-white/10">
        <div className="p-1.5 rounded-xl bg-white/[0.03]">
          <span className="text-[9px] uppercase font-bold text-zinc-400 block font-sans">Calories</span>
          <span className="text-xs font-bold text-amber-300">{totalCal}</span>
        </div>
        <div className="p-1.5 rounded-xl bg-white/[0.03]">
          <span className="text-[9px] uppercase font-bold text-[#8750f2] block font-sans">Protein</span>
          <span className="text-xs font-bold text-purple-400">{totalP}g</span>
        </div>
        <div className="p-1.5 rounded-xl bg-white/[0.03]">
          <span className="text-[9px] uppercase font-bold text-[#e8783a] block font-sans">Carbs</span>
          <span className="text-xs font-bold text-teal-400">{totalC}g</span>
        </div>
        <div className="p-1.5 rounded-xl bg-white/[0.03]">
          <span className="text-[9px] uppercase font-bold text-[#b41f45] block font-sans">Fats</span>
          <span className="text-xs font-bold text-[#f43f5e]">{totalF}g</span>
        </div>
      </div>

      {/* Confirm CTA */}
      <button
        type="button"
        onClick={handleConfirmLog}
        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-stone-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-[0_4px_16px_rgba(16,185,129,0.3)] active:scale-98 cursor-pointer transition-all"
      >
        <Check size={14} strokeWidth={2.5} />
        <span>Confirm & Log Plate ({totalCal} kcal)</span>
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
    INTERACTIVE INLINE MEAL CONFIRMATION CARD
═══════════════════════════════════════════════════════ */

function InteractiveMealCard({ data }) {
  const [multiplier, setMultiplier] = useState(1.0);
  const [isDeleted, setIsDeleted] = useState(false);

  const baseCal = Number(data.calories || 0);
  const baseP = Number(data.protein || 0);
  const baseC = Number(data.carbs || 0);
  const baseF = Number(data.fats || 0);

  const currentCal = Math.round(baseCal * multiplier);
  const currentP = Math.round(baseP * multiplier * 10) / 10;
  const currentC = Math.round(baseC * multiplier * 10) / 10;
  const currentF = Math.round(baseF * multiplier * 10) / 10;

  const handleAdjust = (delta) => {
    triggerHaptic('light');
    playClickSound();
    const newMult = Math.max(0.5, Math.round((multiplier + delta) * 10) / 10);
    setMultiplier(newMult);
    if (data.meal_id) {
      updateOfflineMeal(data.meal_id, newMult);
      window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    }
  };

  const handleUndo = async () => {
    triggerHaptic('medium');
    setIsDeleted(true);
    if (data.meal_id) {
      deleteOfflineMeal(data.meal_id);
      try {
        await localFetch(`/api/dashboard/meal/${data.meal_id}`, { 
          method: 'DELETE',
          signal: AbortSignal.timeout(3000)
        });
      } catch {
        // Handled locally
      }
      window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    }
  };

  if (isDeleted) {
    return (
      <div className="mt-2.5 p-3 rounded-2xl bg-zinc-900/60 border border-white/5 text-xs text-zinc-400 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <Trash2 size={12} className="text-rose-400" />
          Meal removed from log
        </span>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98, y: 4 }} 
      animate={{ opacity: 1, scale: 1, y: 0 }}
      className="glass-card mt-2.5 p-3.5 rounded-2xl border border-white/10 bg-white/[0.04] shadow-md w-full"
    >
      <div className="flex items-center justify-between mb-2 text-xs text-zinc-300 font-medium">
        <span className="flex items-center gap-1.5 text-white font-semibold">
          <UtensilsCrossed size={12} className="text-purple-400" />
          {data.meal_name || "Meal Recorded"}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-white/5 text-zinc-300 text-[11px] border border-white/10">
          {multiplier}× Serving
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2 py-1 mb-2.5">
        <div className="flex flex-col">
          <span className="font-display font-bold text-base text-white tabular-nums leading-none">{currentCal}</span>
          <span className="text-[10px] text-zinc-400 mt-0.5">kcal</span>
        </div>
        <div className="flex flex-col">
          <span className="font-display font-bold text-base text-purple-400 tabular-nums leading-none">{currentP}g</span>
          <span className="text-[10px] text-[#8750f2]/80 mt-0.5">Protein</span>
        </div>
        <div className="flex flex-col">
          <span className="font-display font-bold text-base text-teal-400 tabular-nums leading-none">{currentC}g</span>
          <span className="text-[10px] text-[#e8783a]/80 mt-0.5">Carbs</span>
        </div>
        <div className="flex flex-col">
          <span className="font-display font-bold text-base text-[#f43f5e] tabular-nums leading-none">{currentF}g</span>
          <span className="text-[10px] text-[#b41f45]/80 mt-0.5">Fats</span>
        </div>
      </div>

      {/* Controls & Synced status */}
      <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleAdjust(-0.5)}
            disabled={multiplier <= 0.5}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 disabled:opacity-30 active:scale-95 transition-all cursor-pointer text-xs"
          >
            -0.5
          </button>
          <button
            type="button"
            onClick={() => handleAdjust(0.5)}
            className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 active:scale-95 transition-all cursor-pointer text-xs"
          >
            +0.5
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] text-emerald-400/80 flex items-center gap-1">
            <CheckCircle2 size={10} />
            <span>Synced</span>
          </span>
          <button
            type="button"
            onClick={handleUndo}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-300 hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 active:scale-95 transition-all cursor-pointer text-xs"
          >
            <RotateCcw size={11} />
            <span>Undo</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════════
    INTERACTIVE INLINE WATER CONFIRMATION CARD
═══════════════════════════════════════════════════════ */

function InteractiveWaterCard({ data }) {
  const [isDeleted, setIsDeleted] = useState(false);

  const handleUndo = () => {
    triggerHaptic('medium');
    setIsDeleted(true);
    if (data.entry_id) {
      deleteOfflineWater(data.entry_id);
      window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    }
  };

  if (isDeleted) {
    return (
      <div className="mt-2.5 p-3 rounded-2xl bg-zinc-900/60 border border-white/5 text-xs text-zinc-400 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <Trash2 size={12} className="text-rose-400" />
          Water entry removed
        </span>
      </div>
    );
  }

  const vol = data.volume_ml || 250;
  const newTotal = data.new_total || vol;
  const target = data.target_water || 2800;
  const pct = Math.round((newTotal / target) * 100);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98, y: 4 }} 
      animate={{ opacity: 1, scale: 1, y: 0 }}
      className="glass-card mt-2.5 p-3.5 rounded-2xl border border-cyan-500/20 bg-cyan-950/20 shadow-md w-full"
    >
      <div className="flex items-center justify-between mb-2 text-xs">
        <span className="flex items-center gap-1.5 text-cyan-200 font-semibold">
          <Droplets size={13} className="text-cyan-400" />
          <span>+{vol} ml Water Logged</span>
        </span>
        <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 text-[10px] border border-cyan-500/30 font-medium">
          {pct}% of Goal
        </span>
      </div>

      <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden my-2">
        <div 
          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-600"
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-xs text-zinc-300 pt-1">
        <span className="text-[11px] text-zinc-400">
          Today: <strong className="text-white font-display">{newTotal}</strong> / {target} ml
        </span>
        <button
          type="button"
          onClick={handleUndo}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-300 hover:text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 active:scale-95 transition-all cursor-pointer text-xs"
        >
          <RotateCcw size={11} />
          <span>Undo</span>
        </button>
      </div>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════════
    INTERACTIVE INLINE WEIGHT CONFIRMATION CARD
═══════════════════════════════════════════════════════ */

function InteractiveWeightCard({ data, onOpenModal }) {
  const profile = getSavedWeightProfile();
  const plan = profile.plan;

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98, y: 4 }} 
      animate={{ opacity: 1, scale: 1, y: 0 }}
      className="glass-card mt-2.5 p-3.5 rounded-2xl border border-emerald-500/20 bg-emerald-950/20 shadow-md w-full"
    >
      <div className="flex items-center justify-between mb-2 text-xs">
        <span className="flex items-center gap-1.5 text-emerald-200 font-semibold">
          <Scale size={13} className="text-emerald-400" />
          <span>Weight Milestone: {data.weight_kg} kg</span>
        </span>
        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] border border-emerald-500/30 font-medium">
          Target: {profile.targetWeightKg} kg
        </span>
      </div>

      <p className="text-xs text-zinc-300 leading-relaxed my-1">
        Daily target updated to <strong>{plan.dailyCalorieTarget} kcal/day</strong>. Projected goal date: <strong>{plan.progress.targetDateFormatted}</strong>.
      </p>

      <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs mt-2">
        <span className="text-[10px] text-zinc-400">
          Remaining: <strong>{plan.progress.kgToLose} kg</strong>
        </span>
        <button
          type="button"
          onClick={onOpenModal}
          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-medium border border-emerald-500/30 active:scale-95 transition-all cursor-pointer"
        >
          View Plan
        </button>
      </div>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════════
    INTERACTIVE INLINE MEAL SUGGESTIONS CARD
═══════════════════════════════════════════════════════ */

function InteractiveSuggestionCard({ suggestions, onLogSuggestion }) {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98, y: 4 }} 
      animate={{ opacity: 1, scale: 1, y: 0 }}
      className="glass-card mt-2.5 p-3.5 rounded-2xl border border-purple-500/20 bg-purple-950/20 shadow-md w-full space-y-2"
    >
      <div className="flex items-center gap-1.5 text-xs text-purple-200 font-semibold mb-1">
        <Sparkles size={12} className="text-purple-400" />
        <span>Suggested for Today</span>
      </div>

      {suggestions.map((s, idx) => (
        <div 
          key={idx}
          className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2 hover:bg-white/[0.07] transition-colors"
        >
          <div className="flex-1 min-w-0 text-left">
            <h4 className="text-xs font-semibold text-white truncate">{s.title}</h4>
            <p className="text-[11px] text-zinc-400 truncate">{s.description}</p>
            <div className="flex items-center gap-2 mt-1 text-[10px]">
              <span className="text-amber-300 font-medium">{s.calories} kcal</span>
              <span className="text-zinc-600">•</span>
              <span className="text-[#8750f2] font-medium">{s.protein}g protein</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onLogSuggestion(s)}
            className="px-2.5 py-1.5 rounded-xl bg-purple-600/80 hover:bg-purple-600 text-white text-[11px] font-medium shrink-0 active:scale-95 transition-transform flex items-center gap-1 cursor-pointer shadow-sm"
          >
            <Plus size={11} />
            <span>Log</span>
          </button>
        </div>
      ))}
    </motion.div>
  );
}
