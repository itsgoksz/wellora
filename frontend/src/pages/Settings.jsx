import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { BarbellIcon, BellIcon, CloudCheckIcon, HeartbeatIcon, PlugsIcon, SquaresFourIcon, UsersThreeIcon, VibrateIcon } from '@phosphor-icons/react';
import { ChevronRight, Loader2, RefreshCw } from 'lucide-react';
import { useStore } from '../store/useStore';
import { hapticsOn, setHapticsOn, triggerHaptic } from '../utils/haptics';
import { isDevMode } from '../utils/api';
import { getSavedWeightProfile } from '../utils/weightLossEngine';
import { flushSyncQueue, getLocalTodayDate, waitingToSync } from '../utils/offlineStore';
import { syncArena } from '../utils/arenaSync';
import { getReminderSettings, saveReminderSettings } from '../utils/retention';
import { HEVY_EVENT, isHevyConnected } from '../utils/hevy';
import { HevySettingsCard } from '../components/HevyCards';
import WeightLossModal from '../components/WeightLossModal';
import WidgetStudio, { refreshWidgetStyle, widgetStyleName } from '../components/WidgetStudio';
import Sheet from '../components/Sheet';
import PlanCard from '../components/settings/PlanCard';
import ThemePicker from '../components/settings/ThemePicker';
import { AccountSheet, FoodDataSheet, HealthSheet, RemindersSheet, ServerSheet } from '../components/settings/sheets';
import { Label, Panel, Pill, Switch } from '../components/arena/kit';

const VERSION = '1.0';
const onPhone = Boolean(Capacitor.isNativePlatform?.());
const HEALTH = Capacitor.getPlatform?.() === 'android' ? 'Health Connect' : 'Apple Health';

/** When health data last arrived, in a word or two. Read from what is saved, so it never asks for permission. */
function healthStatus() {
  try {
    const days = Object.keys(localStorage)
      .filter((k) => k.startsWith('wellora_wearable_metrics_'))
      .filter((k) => { const d = JSON.parse(localStorage.getItem(k)); return d?.metrics?.steps > 0 || d?.metrics?.active_calories > 0; })
      .map((k) => k.slice(-10)).sort();
    const last = days.at(-1);
    if (!last) return onPhone ? 'Not connected' : 'On your phone';
    return last === getLocalTodayDate() ? 'Up to date' : `Last read ${new Date(`${last}T12:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short' })}`;
  } catch { return ''; }
}

/** One line: an icon, a name, where it stands now, and either a chevron or a control. */
function Row({ icon: Icon, tint, label, value, control, to, onClick }) {
  const body = (
    <>
      <span className="w-9 h-9 shrink-0 rounded-[12px] flex items-center justify-center" style={{ background: `${tint}26` }}><Icon size={19} weight="fill" color={tint} /></span>
      <span className="flex-1 min-w-0 truncate text-left text-[15px] font-medium text-white">{label}</span>
      {value && <span className="shrink-0 text-[13.5px] text-zinc-500">{value}</span>}
      {control || <ChevronRight size={17} className="shrink-0 -mr-0.5 text-zinc-500" />}
    </>
  );
  const shape = 'w-full h-[60px] px-4 flex items-center gap-3.5';
  if (to) return <Link to={to} onClick={() => triggerHaptic('light')} className={`${shape} active:bg-white/[0.05] transition-colors`}>{body}</Link>;
  if (!onClick) return <div className={shape}>{body}</div>;
  return <button type="button" onClick={() => { triggerHaptic('light'); onClick(); }} className={`${shape} cursor-pointer active:bg-white/[0.05] transition-colors`}>{body}</button>;
}

const Group = ({ title, children }) => (
  <section>
    <h2 className="px-2 mb-2.5 leading-none"><Label>{title}</Label></h2>
    {children}
  </section>
);

export default function Settings() {
  const user = useStore((s) => s.user);
  const reopenOnboarding = useStore((s) => s.reopenOnboarding);
  const guest = Boolean(user?.isAnonymous);
  const name = (!guest && user?.name) || 'Guest';

  const [open, setOpen] = useState(null);
  const [editPlan, setEditPlan] = useState(false);
  const [profile, setProfile] = useState(getSavedWeightProfile);
  const [reminders, setReminders] = useState(getReminderSettings);
  const [reminderProblem, setReminderProblem] = useState('');
  const [haptics, setHaptics] = useState(hapticsOn);
  const [status, setStatus] = useState(() => ({ health: healthStatus(), hevy: isHevyConnected(), waiting: waitingToSync() }));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setProfile(getSavedWeightProfile());
      setStatus({ health: healthStatus(), hevy: isHevyConnected(), waiting: waitingToSync() });
    };
    const events = ['wellora:dataUpdated', 'wellora:healthRead', HEVY_EVENT];
    events.forEach((e) => window.addEventListener(e, refresh));
    if (onPhone) refreshWidgetStyle();
    return () => events.forEach((e) => window.removeEventListener(e, refresh));
  }, []);

  const changeReminders = async (patch) => {
    const next = { ...reminders, ...patch };
    setReminders(next);
    const res = await saveReminderSettings(next);
    if (res.ok) { setReminderProblem(''); return; }
    setReminders({ ...next, enabled: false });
    await saveReminderSettings({ enabled: false });
    setReminderProblem('Notifications are blocked. Allow them for Wellora in your phone settings.');
  };

  const [backupProblem, setBackupProblem] = useState('');
  const backUp = async () => {
    if (saving) return;
    setSaving(true);
    setBackupProblem('');
    await flushSyncQueue();
    const arena = await syncArena({ force: true });
    const waiting = waitingToSync();
    setStatus((s) => ({ ...s, health: healthStatus(), waiting }));
    setSaving(false);
    if (waiting || !arena?.ok) setBackupProblem('Some things could not be saved to your account. Check your connection and try again.');
    else triggerHaptic('success');
  };

  const SHEETS = {
    account: ['Your account', <AccountSheet key="a" onClose={() => setOpen(null)} />],
    reminders: ['Meal reminders', <RemindersSheet key="r" value={reminders} onChange={changeReminders} problem={reminderProblem} />],
    widgets: ['Home screen widgets', <WidgetStudio key="w" />],
    health: [onPhone ? HEALTH : 'Health data', <HealthSheet key="h" store={HEALTH} />],
    hevy: ['Hevy', <HevySettingsCard key="v" />],
    food: ['Where food data comes from', <FoodDataSheet key="f" />],
    server: ['Developer server', <ServerSheet key="s" />],
  };
  const [shown, setShown] = useState('account'); // keeps the words in place while a sheet slides away
  const show = (key) => { setShown(key); setOpen(key); };

  return (
    <div className="max-w-5xl mx-auto pb-4">
      <h1 className="pt-1 font-display text-[30px] font-semibold tracking-tight text-white leading-none">Settings</h1>

      <div className="mt-6 flex items-center gap-3.5 px-1">
        <button type="button" onClick={() => { triggerHaptic('light'); show('account'); }} className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer active:opacity-70 transition-opacity">
          <span className="w-[52px] h-[52px] shrink-0 rounded-full flex items-center justify-center font-display text-[21px] font-semibold" style={{ background: 'linear-gradient(145deg, #a78bfa, #6d28d9)', color: '#fff' }}>{name.trim().charAt(0).toUpperCase()}</span>
          <span className="min-w-0">
            <span className="block truncate text-[17px] font-semibold text-white">{name}</span>
            <span className={`block mt-0.5 text-[13.5px] leading-snug text-zinc-400 ${guest ? '' : 'truncate'}`}>{guest ? 'Sign in to keep your logs safe' : user?.email || user?.phone || 'Signed in'}</span>
          </span>
          {!guest && <ChevronRight size={17} className="ml-auto mr-2 shrink-0 text-zinc-500" />}
        </button>
        {guest && <Pill className="shrink-0 !bg-white !text-black !font-semibold" onClick={() => { triggerHaptic('light'); reopenOnboarding(); }}>Sign in</Pill>}
      </div>

      <div className="mt-6 grid gap-7 lg:grid-cols-2 lg:gap-6 items-start">
        <div className="space-y-7">
          <PlanCard profile={profile} onEdit={() => { triggerHaptic('light'); setEditPlan(true); }} />
          <Group title="Theme"><ThemePicker /></Group>
        </div>

        <div className="space-y-7">
          {onPhone && (
            <Group title="On this phone">
              <Panel as="div" className="divide-y divide-white/[0.06]">
                <Row icon={BellIcon} tint="#f59e0b" label="Meal reminders" value={reminders.enabled ? 'On' : 'Off'} onClick={() => show('reminders')} />
                <Row icon={SquaresFourIcon} tint="#8b5cf6" label="Widgets" value={widgetStyleName()} onClick={() => show('widgets')} />
                <Row icon={VibrateIcon} tint="#ec4899" label="Haptic feedback" control={<Switch on={haptics} label="Haptic feedback" onChange={(on) => { setHapticsOn(on); setHaptics(on); if (on) triggerHaptic('light'); }} />} />
              </Panel>
            </Group>
          )}
          <Group title="Connections">
            <Panel as="div" className="divide-y divide-white/[0.06]">
              <Row icon={HeartbeatIcon} tint="#f43f5e" label={onPhone ? HEALTH : 'Health'} value={status.health} onClick={() => show('health')} />
              <Row icon={BarbellIcon} tint="#0ea5e9" label="Hevy" value={status.hevy ? 'Connected' : 'Connect'} onClick={() => show('hevy')} />
              <Row icon={UsersThreeIcon} tint="#10b981" label="Family Circle" to="/circle" />
              {!guest && (
                <Row icon={CloudCheckIcon} tint="#6366f1" label="Backup" value={saving ? 'Saving' : status.waiting ? `${status.waiting} waiting` : 'All saved'} onClick={backUp}
                  control={saving ? <Loader2 size={16} className="shrink-0 animate-spin text-zinc-500" /> : <RefreshCw size={15} className="shrink-0 text-zinc-500" />} />
              )}
              {isDevMode() && <Row icon={PlugsIcon} tint="#a1a1aa" label="Developer server" onClick={() => show('server')} />}
            </Panel>
            {backupProblem && <p role="alert" className="mt-3 px-2 text-[13px] leading-snug text-amber-400">{backupProblem}</p>}
          </Group>
        </div>
      </div>

      <footer className="mt-9 text-center text-[13px] text-zinc-500">
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-1">
          <Link to="/legal/privacy" className="py-1.5 text-zinc-400">Privacy</Link>
          <Link to="/legal/terms" className="py-1.5 text-zinc-400">Terms</Link>
          <Link to="/legal/disclaimer" className="py-1.5 text-zinc-400">Health disclaimer</Link>
          <button type="button" onClick={() => show('food')} className="py-1.5 text-zinc-400 cursor-pointer">Food data</button>
        </div>
        <p className="mt-2 text-[12px]">Wellora {VERSION}, by Namma Universe</p>
      </footer>

      <Sheet open={Boolean(open)} title={SHEETS[shown][0]} onClose={() => setOpen(null)}>{SHEETS[shown][1]}</Sheet>
      <WeightLossModal isOpen={editPlan} onClose={() => { setEditPlan(false); setProfile(getSavedWeightProfile()); }}
        onProfileSaved={() => window.dispatchEvent(new CustomEvent('wellora:dataUpdated'))} />
    </div>
  );
}
