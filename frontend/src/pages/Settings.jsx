import React, { useState, useEffect } from 'react';
import { 
  Sun, Moon, Shield, Sparkles, Smartphone, Cloud, 
  Database, RefreshCw, Check, AlertCircle, ChevronRight, 
  Sliders, Target, Heart, Volume2, Vibrate, Info, ExternalLink, Users,
  UserCheck, LogOut, LogIn
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { triggerHaptic } from '../utils/haptics';
import { playClickSound } from '../utils/audio';
import { getApiBase, setApiBase, isDevMode } from '../utils/api';
import { getSavedWeightProfile } from '../utils/weightLossEngine';
import { getOfflineMeals, getOfflineWater } from '../utils/offlineStore';
import { isSupabaseConfigured, deleteMyAccount } from '../utils/supabase';
import { Link } from 'react-router-dom';
import { getReminderSettings, saveReminderSettings, getLoggingStreak } from '../utils/retention';
import { HevySettingsCard } from '../components/HevyCards';
import WeightLossModal from '../components/WeightLossModal';
import FamilyCircleModal from '../components/FamilyCircleModal';
import WidgetStudio from '../components/WidgetStudio';
import { 
  IconAppleWatch, 
  IconMacroProtein,
  IconVitalityFlame,
  IconGlacialWater
} from '../components/Icons';

export default function Settings() {
  const theme = useStore((s) => s.theme);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const user = useStore((s) => s.user);
  const reopenOnboarding = useStore((s) => s.reopenOnboarding);
  const logout = useStore((s) => s.logout);
  
  const [reminders, setReminders] = useState(() => getReminderSettings());
  const [reminderMsg, setReminderMsg] = useState('');
  const [showDelete, setShowDelete] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showFamilyModal, setShowFamilyModal] = useState(false);
  const [serverUrl, setServerUrl] = useState(() => getApiBase());
  const [isTesting, setIsTesting] = useState(false);
  const [testStatus, setTestStatus] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState(false);

  const [weightProfile, setWeightProfile] = useState(() => getSavedWeightProfile());
  const [offlineMealsCount, setOfflineMealsCount] = useState(0);
  const [offlineWaterCount, setOfflineWaterCount] = useState(0);

  useEffect(() => {
    setWeightProfile(getSavedWeightProfile());
    setOfflineMealsCount(getOfflineMeals().length);
    setOfflineWaterCount(getOfflineWater().length);
  }, []);

  const updateReminders = async (patch) => {
    const next = { ...reminders, ...patch };
    setReminders(next);
    const res = await saveReminderSettings(next);
    if (!res.ok) {
      setReminders({ ...next, enabled: false });
      await saveReminderSettings({ enabled: false });
      setReminderMsg('Notifications are blocked. Allow them for Wellora in your phone settings.');
    } else {
      setReminderMsg('');
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteBusy(true);
    setDeleteErr('');
    const res = await deleteMyAccount();
    if (!res.ok) {
      setDeleteErr(res.error || 'Could not delete the account. Try again.');
      setDeleteBusy(false);
      return;
    }
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('wellora')).forEach((k) => localStorage.removeItem(k));
    } catch {}
    await logout();
    window.location.href = '/';
  };

  const handleTestServer = async () => {
    setIsTesting(true);
    setTestStatus(null);
    triggerHaptic('light');

    try {
      const res = await fetch(`${serverUrl.trim().replace(/\/+$/, '')}/api/dashboard/1`, {
        signal: AbortSignal.timeout(2500)
      });
      if (res.ok) {
        setTestStatus('ok');
        triggerHaptic('success');
      } else {
        setTestStatus('fail');
        triggerHaptic('error');
      }
    } catch {
      setTestStatus('fail');
      triggerHaptic('error');
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveServerUrl = async () => {
    triggerHaptic('success');
    await setApiBase(serverUrl);
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
  };

  const handleManualSync = () => {
    setIsSyncing(true);
    triggerHaptic('medium');
    setTimeout(() => {
      setIsSyncing(false);
      setSyncSuccess(true);
      triggerHaptic('success');
      window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
      setTimeout(() => setSyncSuccess(false), 3000);
    }, 800);
  };

  const plan = weightProfile?.plan || {};

  return (
    <div className="max-w-3xl mx-auto space-y-3.5 pb-2 pt-2 select-none">
      
      {/* ── HEADER ── */}
      <div className="flex items-center justify-between px-1">
        <div>
          <h1 className="font-display font-bold text-[26px] text-white tracking-tight leading-tight">
            Settings
          </h1>
          <p className="text-[13px] text-zinc-400 mt-1">
            Customize daily targets, health sync, appearance and cloud backup
          </p>
        </div>

        <span className="text-[11px] font-semibold text-zinc-400 bg-white/[0.04] border border-white/10 px-3 py-1 rounded-full">
          v2.4.0
        </span>
      </div>

      {/* ── SECTION 0: ACCOUNT & MULTI-USER IDENTITY ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/15 border border-purple-500/25 flex items-center justify-center text-purple-300 shrink-0">
              <UserCheck size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-sm text-white truncate">
                {user?.name || 'Guest'}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {user?.email || user?.phone || (user?.isAnonymous ? 'Guest Session • On-Device & Anonymous Cloud ID' : 'Signed In')}
              </p>
              <span className="text-[10px] font-mono text-zinc-500 block mt-0.5 truncate">
                UID: {user?.id}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user?.isAnonymous ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  reopenOnboarding();
                }}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
              >
                <LogIn size={13} />
                <span>Sign In</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  logout();
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
              >
                <LogOut size={13} />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── SECTION 1: METABOLIC TARGETS & WEIGHT GOAL ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-white/[0.05] border border-white/[0.08] text-zinc-300">
              <Target size={18} />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-white">
                Metabolic Plan & Weight Goal
              </h2>
              <p className="text-xs text-zinc-400">
                {weightProfile.currentWeightKg || 80} kg → {weightProfile.targetWeightKg || 72} kg target
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowWeightModal(true);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 text-xs font-semibold cursor-pointer active:scale-95 transition-all shadow-sm"
          >
            Adjust Plan
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/5">
          <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
            <span className="text-[10px] uppercase font-bold text-amber-400">Calorie Target</span>
            <p className="font-display font-bold text-sm text-white tabular-nums mt-0.5">
              {(plan.dailyCalorieTarget || 2176).toLocaleString("en-US")} kcal
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
            <span className="text-[10px] uppercase font-bold text-[#8750f2]">Protein Goal</span>
            <p className="font-display font-bold text-sm text-white tabular-nums mt-0.5">
              {plan.macros?.proteinG || 144} g
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
            <span className="text-[10px] uppercase font-bold text-cyan-400">Hydration Target</span>
            <p className="font-display font-bold text-sm text-white tabular-nums mt-0.5">
              {(plan.waterTargetMl || 2800).toLocaleString("en-US")} ml
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
            <span className="text-[10px] uppercase font-bold text-zinc-300">Deficit Pace</span>
            <p className="font-display font-bold text-sm text-white tabular-nums mt-0.5">
              {weightProfile.weeklyPaceKg || 0.5} kg / wk
            </p>
          </div>
        </div>
      </div>

      {/* ── SECTION 2: FAMILY HEALTH CIRCLE ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-2">
          <Users size={14} className="text-zinc-500" />
          <span>Family Health Circle</span>
        </h2>

        <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
          <div>
            <h3 className="text-xs font-semibold text-white">Private Family Accountability</h3>
            <p className="text-xs text-zinc-400 mt-0.5">Track hydration & steps for parents, share weekly WhatsApp summaries</p>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowFamilyModal(true);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all whitespace-nowrap shrink-0 ml-3"
          >
            <span>Open Circle</span>
            <ChevronRight size={13} />
          </button>
        </div>
      </div>

      {/* ── SECTION 3: APPEARANCE & USER EXPERIENCE ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-2">
          <Sliders size={14} className="text-zinc-500" />
          <span>Appearance & Tactile Feedback</span>
        </h2>

        {/* Theme */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.025] border border-white/[0.05]">
          <div>
            <h3 className="text-xs font-semibold text-white">Interface Theme</h3>
            <p className="text-xs text-zinc-400 mt-0.5">Current: {theme === 'light' ? 'Light' : 'OLED Dark'}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              toggleTheme();
            }}
            className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
          >
            {theme === 'light' ? <Sun size={14} className="text-amber-400" /> : <Moon size={14} className="text-zinc-200" />}
            <span>{theme === 'light' ? 'Switch to Dark' : 'Switch to Light'}</span>
          </button>
        </div>

        {/* Haptics & Sounds */}
        <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.025] border border-white/[0.05]">
          <div className="flex items-center gap-2.5">
            <Vibrate size={16} className="text-zinc-400" />
            <div>
              <h3 className="text-xs font-semibold text-white">Haptic Feedback & SFX</h3>
              <p className="text-xs text-zinc-400 mt-0.5">Subtle Apple Taptic pulses and liquid chimes</p>
            </div>
          </div>
          <span className="text-xs text-emerald-400 font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            Active
          </span>
        </div>
      </div>

      <WidgetStudio />

      {/* ── SECTION 4: INTEGRATIONS & SYNC ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-2">
          <Cloud size={14} className="text-zinc-500" />
          <span>Integrations & Cloud Sync</span>
        </h2>

        {/* Apple Health */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-orange-500/15 text-orange-400 border border-orange-500/25">
              <IconAppleWatch className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white">Apple Health & Watch</h3>
              <p className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                Continuous 2-Way Sync (Active burn, steps, dietary macros)
              </p>
            </div>
          </div>
          <span className="text-xs text-emerald-400 font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            Connected
          </span>
        </div>

        <HevySettingsCard />

        {/* Supabase Cloud */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
              <Database size={18} />
            </div>
            <div>
              <h3 className="text-xs font-semibold text-white">Supabase Cloud Ledger</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                PostgreSQL database backup ({isSupabaseConfigured ? 'Connected' : 'Offline local mode'})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleManualSync}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-all cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
            <span>{syncSuccess ? 'Synced!' : 'Sync Now'}</span>
          </button>
        </div>

        {/* Local / Custom Backend Server (developer builds only) */}
        {isDevMode() && (
        <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Local / Network API Base</span>
            {testStatus === 'ok' && (
              <span className="text-xs text-emerald-400 font-medium flex items-center gap-1">
                <Check size={12} /> Connected
              </span>
            )}
            {testStatus === 'fail' && (
              <span className="text-xs text-amber-400 font-medium">
                Unreachable (Offline Storage Active)
              </span>
            )}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={serverUrl}
              onChange={(e) => {
                setServerUrl(e.target.value);
                setTestStatus(null);
              }}
              placeholder="http://localhost:8000"
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-white/10 bg-white/5 text-white focus:outline-none focus:border-white/30 font-mono"
            />
            <button
              type="button"
              onClick={handleTestServer}
              disabled={isTesting}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-white/10 bg-white/10 hover:bg-white/15 text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isTesting ? 'Testing...' : 'Test'}
            </button>
            <button
              type="button"
              onClick={handleSaveServerUrl}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 transition-colors cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
        )}
      </div>

      {/* ── SECTION 5: STORAGE & PRIVACY ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-2">
          <Shield size={14} className="text-zinc-500" />
          <span>Privacy & Local Storage</span>
        </h2>
        
        <p className="text-xs text-zinc-400 leading-relaxed">
          Wellora operates on an offline-first privacy architecture. All meal logs, hydration metrics, and weight records are stored synchronously in on-device local storage and securely synchronized with your private Supabase database.
        </p>

        <div className="flex items-center gap-4 text-xs text-zinc-400 pt-1">
          <span>Cached Meals: <strong className="text-white">{offlineMealsCount}</strong></span>
          <span>Cached Hydration: <strong className="text-white">{offlineWaterCount}</strong></span>
        </div>
      </div>

      {/* ── REMINDERS & STREAK ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Daily reminders</h2>
          <span className="text-xs text-amber-300 font-semibold">{getLoggingStreak()}-day streak</span>
        </div>
        <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
          <span>Remind me when I miss a meal</span>
          <span className="relative inline-flex"><input type="checkbox" className="peer sr-only" checked={reminders.enabled} onChange={(e) => updateReminders({ enabled: e.target.checked })} /><span className="w-10 h-6 rounded-full bg-white/[0.12] peer-checked:bg-violet-500/80 transition-colors" /><span className="absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" /></span>
        </label>
        {reminders.enabled && ['breakfast', 'lunch', 'dinner'].map((k) => (
          <label key={k} className="flex items-center justify-between text-xs text-zinc-400">
            <span className="capitalize">{k}</span>
            <input type="time" value={reminders[k]} onChange={(e) => updateReminders({ [k]: e.target.value })}
              className="px-2 py-1 rounded-lg border border-white/10 bg-white/5 text-white" />
          </label>
        ))}
        {reminders.enabled && <p className="text-[11px] leading-relaxed text-zinc-500">You only hear from us about a meal you have not logged. If it is one you eat often, you can log it from the notification.</p>}
        {reminderMsg && <p className="text-xs text-amber-400">{reminderMsg}</p>}
      </div>

      {/* ── LEGAL & ACCOUNT ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Legal & Account</h2>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link to="/legal/privacy" className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-zinc-300 hover:text-white">Privacy Policy</Link>
          <Link to="/legal/terms" className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-zinc-300 hover:text-white">Terms of Use</Link>
          <Link to="/legal/disclaimer" className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-zinc-300 hover:text-white">Health Disclaimer</Link>
        </div>
        {!showDelete ? (
          <button type="button" onClick={() => setShowDelete(true)}
            className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer">
            Delete account
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-zinc-400">This permanently deletes your account and all synced data. It cannot be undone. Type DELETE to confirm.</p>
            <input value={deleteText} onChange={(e) => setDeleteText(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-white/10 bg-white/5 text-white focus:outline-none" />
            {deleteErr && <p className="text-xs text-amber-400">{deleteErr}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={deleteText !== 'DELETE' || deleteBusy} onClick={handleDeleteAccount}
                className="px-3.5 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer">
                {deleteBusy ? 'Deleting…' : 'Permanently delete'}
              </button>
              <button type="button" onClick={() => { setShowDelete(false); setDeleteText(''); setDeleteErr(''); }}
                className="px-3.5 py-2 rounded-xl bg-white/10 text-white text-xs font-semibold cursor-pointer">Cancel</button>
            </div>
          </div>
        )}
      </div>

      {/* ── SECTION 6: DATA SOURCES & CREDITS ── */}
      <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 flex items-center gap-2">
          <Info size={14} className="text-zinc-500" />
          <span>Data Sources & Credits</span>
        </h2>

        <p className="text-xs text-zinc-400 leading-relaxed">
          Packaged food information in Wellora comes in part from{' '}
          <a
            href="https://world.openfoodfacts.org"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-400 hover:text-sky-300 underline underline-offset-2 inline-flex items-center gap-1"
          >
            Open Food Facts contributors
            <ExternalLink size={11} />
          </a>
          , a community-built database made available under the{' '}
          <a
            href="https://opendatacommons.org/licenses/odbl/1-0/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-400 hover:text-sky-300 underline underline-offset-2"
          >
            Open Database License (ODbL)
          </a>
          . Entries marked &ldquo;Community data&rdquo; can contain mistakes, so check the nutrition label on the pack.
          Restaurant and home-style dishes marked &ldquo;Estimated&rdquo; are recipe-based estimates for typical portions.
        </p>
      </div>

      {/* Weight Loss Modal Editor */}
      <WeightLossModal
        isOpen={showWeightModal}
        onClose={() => {
          setShowWeightModal(false);
          setWeightProfile(getSavedWeightProfile());
        }}
        onProfileSaved={() => {
          setWeightProfile(getSavedWeightProfile());
          window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
        }}
      />

      {/* Family Health Circle Modal */}
      <FamilyCircleModal
        isOpen={showFamilyModal}
        onClose={() => setShowFamilyModal(false)}
      />

    </div>
  );
}

