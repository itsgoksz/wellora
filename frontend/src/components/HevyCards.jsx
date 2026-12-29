import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dumbbell, RefreshCw, Trophy } from 'lucide-react';
import { useStore } from '../store/useStore';
import { triggerHaptic } from '../utils/haptics';
import {
  HEVY_EVENT, connectHevy, disconnectHevy, getHevyData, hevyWorkoutsOn, isHevyConnected,
  muscleSets, newRecords, setSummary, syncHevy, workoutStats,
} from '../utils/hevy';

/** Current Hevy data, refreshed when it changes; pulls new workouts on mount (at most every 10 minutes). */
function useHevy() {
  const snapshot = () => ({ connected: isHevyConnected(), ...getHevyData() });
  const [state, setState] = useState(snapshot);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (task) => {
    setBusy(true);
    setError('');
    try { await task(); return true; }
    catch (e) { setError(e.message || 'Hevy sync failed.'); return false; }
    finally { setBusy(false); }
  };

  useEffect(() => {
    const update = () => setState(snapshot());
    window.addEventListener(HEVY_EVENT, update);
    if (isHevyConnected()) run(() => syncHevy());
    return () => window.removeEventListener(HEVY_EVENT, update);
  }, []);

  return { ...state, busy, error, run };
}

export function HevySettingsCard() {
  const { connected, user, workouts, lastSync, busy, error, run } = useHevy();
  const [key, setKey] = useState('');

  const connect = async (e) => {
    e.preventDefault();
    triggerHaptic('light');
    if (await run(() => connectHevy(key))) setKey('');
  };

  return (
    <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05] space-y-3">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/25">
          <Dumbbell size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-xs font-semibold text-white">Hevy (Pro)</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            {connected
              ? `${workouts.length} workouts synced${user?.name ? ` for ${user.name}` : ''}${lastSync ? ` · ${new Date(lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}`
              : 'Bring your exercises, sets, reps and weights into Arena'}
          </p>
        </div>
      </div>

      {connected ? (
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => run(() => syncHevy({ force: true }))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
            <RefreshCw size={12} className={busy ? 'animate-spin' : ''} /> Sync now
          </button>
          <button type="button" onClick={() => { triggerHaptic('light'); disconnectHevy(); }}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-300 bg-rose-500/10 cursor-pointer">
            Disconnect
          </button>
        </div>
      ) : (
        <form onSubmit={connect} className="space-y-2">
          <div className="flex gap-2">
            <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste Hevy API key"
              autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Hevy API key"
              className="min-w-0 flex-1 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none" />
            <button type="submit" disabled={busy || !key.trim()}
              className="px-3.5 py-2 rounded-xl bg-white text-black text-xs font-semibold cursor-pointer disabled:opacity-40">
              {busy ? 'Connecting…' : 'Connect'}
            </button>
          </div>
          <p className="text-[11px] text-zinc-500">
            In a browser, open hevy.com → Settings → Developer and copy your key. The key stays on this device.
          </p>
        </form>
      )}
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
    </div>
  );
}

const card = 'p-4 rounded-3xl bg-zinc-900/75 border border-white/[0.08] space-y-3';
const heading = 'text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400';

export function HevyGymPanel({ date }) {
  const { connected, workouts, templates, busy, error, run } = useHevy();
  const unit = useStore((s) => s.user?.weight_unit) === 'lbs' ? 'lbs' : 'kg';

  if (!connected) {
    return (
      <Link to="/settings" className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-zinc-900/55 border border-white/[0.07]">
        <span className="text-xs text-zinc-300">Use Hevy Pro? See your sets and weights here.</span>
        <span className="text-xs font-semibold text-sky-300 shrink-0">Connect</span>
      </Link>
    );
  }

  const day = hevyWorkoutsOn(date, workouts);
  const volume = (kg) => `${Math.round(unit === 'lbs' ? kg * 2.20462 : kg).toLocaleString()} ${unit}`;
  const muscles = muscleSets(workouts, templates);
  const maxSets = muscles[0]?.[1] || 1;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <span className={heading}>Hevy</span>
        <button type="button" disabled={busy} onClick={() => run(() => syncHevy({ force: true }))}
          className="text-[11px] font-semibold text-sky-300 cursor-pointer">
          {busy ? 'Syncing…' : 'Refresh'}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-rose-300 px-1">{error}</p>}

      {day.length === 0 && <p className="text-xs text-zinc-500 px-1">No Hevy workout on this day.</p>}

      {day.map((w) => {
        const s = workoutStats(w);
        const records = newRecords(w, workouts);
        return (
          <div key={w.id} className={card}>
            <div>
              <p className="font-display font-bold text-sm text-white">{w.title}</p>
              <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                {s.minutes} min · {s.sets} sets · {s.reps} reps · {volume(s.volume)} lifted
              </p>
            </div>
            {records.map((r) => (
              <p key={r.title} className="flex items-center gap-1.5 text-xs text-amber-300">
                <Trophy size={12} /> New best: {r.title} (est. 1-rep max {volume(r.oneRm)})
              </p>
            ))}
            <ul className="space-y-2">
              {w.exercises.map((e, i) => (
                <li key={`${e.tid}_${i}`} className="border-t border-white/[0.06] pt-2">
                  <p className="text-xs font-semibold text-zinc-200">{e.title}</p>
                  <p className="text-xs text-zinc-400 tabular-nums">{setSummary(e.sets, unit).join(' · ')}</p>
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      {muscles.length > 0 && (
        <div className={card}>
          <span className={heading}>Sets per muscle · last 7 days</span>
          {muscles.map(([muscle, n]) => (
            <div key={muscle} className="flex items-center gap-2 text-xs">
              <span className="w-24 shrink-0 text-zinc-300 capitalize">{muscle.replace(/_/g, ' ')}</span>
              <span className="flex-1 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                <span className="block h-full rounded-full bg-sky-400" style={{ width: `${(n / maxSets) * 100}%` }} />
              </span>
              <span className="w-6 text-right text-zinc-400 tabular-nums">{n}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
