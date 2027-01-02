// What opens when a row on the Settings page is tapped. Each one holds a single subject.
import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { LogOut, RefreshCw } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { triggerHaptic } from '../../utils/haptics';
import { deleteMyAccount } from '../../utils/supabase';
import { getApiBase, setApiBase } from '../../utils/api';
import { useAppleHealth } from '../../utils/useAppleHealth';
import { resolveDevice, SUPPORTED_LABELS } from '../../utils/wearableBrands';
import { Primary, Switch } from '../arena/kit';

const platform = Capacitor.getPlatform?.() || 'web';
const field = 'w-full h-12 px-4 rounded-2xl bg-white/[0.05] border border-white/[0.1] text-[15px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30';
const text = 'text-[13.5px] leading-relaxed text-zinc-400';

export function RemindersSheet({ value, onChange, problem }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <p className={`flex-1 ${text}`}>A nudge only when a meal is not logged yet. If it is one you eat often, you can log it right from the notification.</p>
        <Switch on={value.enabled} label="Meal reminders" onChange={(enabled) => onChange({ enabled })} />
      </div>
      {value.enabled && (
        <div className="rounded-[22px] bg-white/[0.05] divide-y divide-white/[0.07]">
          {['breakfast', 'lunch', 'dinner'].map((k) => (
            <label key={k} className="flex items-center justify-between h-14 px-4 text-[15px] text-white">
              <span className="capitalize">{k}</span>
              <input type="time" value={value[k]} onChange={(e) => e.target.value && onChange({ [k]: e.target.value })} className="h-9 px-3 rounded-xl bg-white/[0.08] text-[15px] text-white tabular-nums focus:outline-none" />
            </label>
          ))}
        </div>
      )}
      {problem && <p role="alert" className="text-[13px] text-amber-400">{problem}</p>}
    </div>
  );
}

/** Opened only by a tap, because reading health data can bring up the phone's permission prompt. */
export function HealthSheet({ store }) {
  const { wearable, isSyncing, syncError, syncNow, isNativeIos: onPhone } = useAppleHealth();
  const metrics = wearable?.metrics || {};
  const seen = Boolean(wearable?.last_synced || metrics.steps > 0);
  const device = resolveDevice(wearable, platform);
  return (
    <div className="space-y-4">
      <p className={text}>
        {onPhone ? `Steps, calories burned, workouts, sleep and weight come in from ${store}.${platform === 'ios' ? ' The meals, water and weight you log go back to it.' : ''}`
          : 'Health data is read by the Wellora app on your phone. Sign in to the same account there and it shows up here too.'}
      </p>
      {seen && (
        <div className="rounded-[22px] bg-white/[0.05] p-4">
          <p className="text-[15px] font-semibold text-white">{wearable.device_model || device.label}</p>
          <p className="mt-0.5 text-[13px] text-zinc-400">
            {wearable.last_synced ? `Updated ${new Date(wearable.last_synced).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : 'From today'}
            {metrics.steps > 0 && ` with ${Number(metrics.steps).toLocaleString()} steps`}
          </p>
        </div>
      )}
      {syncError && onPhone && <p role="alert" className="text-[13px] leading-snug text-amber-400">{syncError}</p>}
      {onPhone && (
        <>
          <Primary className="w-full" disabled={isSyncing} onClick={() => syncNow(false)}><RefreshCw size={15} className={isSyncing ? 'animate-spin' : ''} />{isSyncing ? 'Reading' : 'Read now'}</Primary>
          <p className="text-[12px] leading-relaxed text-zinc-500">
            {platform === 'ios' ? 'To change what Wellora can read, open the Health app, tap your picture, then Apps.' : 'To change what Wellora can read, open Health Connect, then App permissions.'} Works with {SUPPORTED_LABELS.slice(0, 5).join(', ')} and others.
          </p>
        </>
      )}
    </div>
  );
}

export function AccountSheet({ onClose }) {
  const user = useStore((s) => s.user);
  const logout = useStore((s) => s.logout);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const guest = user?.isAnonymous;

  const remove = async () => {
    setBusy(true);
    setProblem('');
    const res = await deleteMyAccount();
    if (!res.ok) {
      setProblem(res.error || 'Could not delete the account. Try again.');
      setBusy(false);
      return;
    }
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('wellora')).forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
    await logout();
    window.location.href = '/';
  };

  if (deleting) {
    return (
      <div className="space-y-4">
        <p className={text}>This permanently deletes {guest ? 'everything you have logged' : 'your account and everything saved in it'}. It cannot be undone.</p>
        <label className="block text-[13px] text-zinc-400">Type DELETE to confirm
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" className={`mt-2 ${field}`} />
        </label>
        {problem && <p role="alert" className="text-[13px] text-amber-400">{problem}</p>}
        <button type="button" disabled={typed.trim().toUpperCase() !== 'DELETE' || busy} onClick={remove} className="w-full h-12 rounded-2xl text-[14px] font-semibold cursor-pointer disabled:opacity-40" style={{ background: '#e11d48', color: '#fff' }}>{busy ? 'Deleting' : 'Delete for good'}</button>
        <button type="button" disabled={busy} onClick={() => { setDeleting(false); setTyped(''); setProblem(''); }} className="w-full h-11 text-[14px] font-medium text-zinc-300 cursor-pointer">Keep it</button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="rounded-[22px] bg-white/[0.05] p-4">
        <p className="text-[16px] font-semibold text-white">{(!guest && user?.name) || 'Guest'}</p>
        <p className="mt-0.5 text-[13.5px] text-zinc-400 break-all">{user?.email || user?.phone || (guest ? 'Not signed in' : 'Signed in')}</p>
      </div>
      {!guest && (
        <button type="button" onClick={() => { triggerHaptic('medium'); onClose(); logout(); }} className="w-full h-12 rounded-2xl bg-white/[0.08] text-[14px] font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"><LogOut size={16} />Sign out</button>
      )}
      <button type="button" onClick={() => setDeleting(true)} className="w-full h-11 text-[14px] font-medium text-rose-400 cursor-pointer">{guest ? 'Delete my data' : 'Delete account'}</button>
    </div>
  );
}

export function FoodDataSheet() {
  const link = 'text-violet-300 underline underline-offset-2';
  return (
    <div className={`space-y-3 ${text}`}>
      <p>Some packaged foods come from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer" className={link}>Open Food Facts contributors</a>, a community database shared under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer" className={link}>Open Database License</a>.</p>
      <p>Entries marked &ldquo;Community data&rdquo; can have mistakes, so check the label on the pack.</p>
      <p>Restaurant and home dishes marked &ldquo;Estimated&rdquo; are worked out from recipes for a typical portion.</p>
    </div>
  );
}

/** Developer builds only. */
export function ServerSheet() {
  const [url, setUrl] = useState(() => getApiBase());
  const [status, setStatus] = useState('');
  const test = async () => {
    setStatus('Testing');
    try {
      const res = await fetch(`${url.trim().replace(/\/+$/, '')}/api/dashboard/1`, { signal: AbortSignal.timeout(2500) });
      setStatus(res.ok ? 'Connected' : 'Not reachable');
    } catch { setStatus('Not reachable'); }
  };
  const save = async () => { await setApiBase(url); window.dispatchEvent(new CustomEvent('wellora:dataUpdated')); setStatus('Saved'); };
  return (
    <div className="space-y-3">
      <input value={url} onChange={(e) => { setUrl(e.target.value); setStatus(''); }} placeholder="http://localhost:8000" aria-label="Server address" className={field} />
      {status && <p role="status" className="text-[13px] text-zinc-400">{status}</p>}
      <div className="flex gap-2"><button type="button" onClick={test} className="flex-1 h-12 rounded-2xl bg-white/[0.08] text-[14px] font-semibold text-white cursor-pointer">Test</button><Primary className="flex-1" onClick={save}>Save</Primary></div>
    </div>
  );
}
