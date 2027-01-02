import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { useAppleHealth } from '../utils/useAppleHealth';
import { resolveDevice, SUPPORTED_LABELS } from '../utils/wearableBrands';
import { usePhonePedometer } from '../utils/phonePedometer';
import { localFetch, nativeWellora } from '../utils/api';
import { energyBalance, getSavedWeightProfile } from '../utils/weightLossEngine';

const GENERIC_NAMES = /^(apple health|health connect|health|this phone)$/i;

/**
 * Activity from whatever the person has: an Apple Watch, a Pixel / Galaxy / Fitbit / Garmin / Redmi / Amazfit / Wear OS
 * watch (through Health Connect or Apple Health), or no watch at all, in which case the phone counts the steps.
 */
export default function ActivitySyncCard({ dashboardData, onSyncUpdate, selectedDate }) {
  const { wearable, isSyncing, syncError, syncNow } = useAppleHealth({
    selectedDate,
    onSyncComplete: () => {
      if (onSyncUpdate) onSyncUpdate();
    }
  });
  const platform = typeof Capacitor !== 'undefined' && Capacitor.getPlatform ? Capacitor.getPlatform() : 'web';

  const todayStr = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
  const isToday = !selectedDate || selectedDate === todayStr;

  const dev = resolveDevice(wearable, platform);
  const wm = wearable?.metrics || {};
  const hasWatchData = Boolean(wearable?.is_connected) && dev.kind === 'watch' && ((wm.steps || 0) > 0 || (wm.active_calories || 0) > 0 || wm.resting_heart_rate || wm.sleep_hours);
  const phoneMode = !hasWatchData;

  // The phone's own sensor, used only when no watch is feeding data (it still counts if Health is connected, we keep the larger number)
  const ped = usePhonePedometer({ enabled: phoneMode && isToday, day: selectedDate || undefined });
  const phoneFromHealth = dev.kind === 'phone' && wearable?.is_connected ? wm : null;
  const phoneSteps = Math.max(ped.steps, phoneFromHealth?.steps || 0);
  const usingSensor = phoneMode && ped.steps >= (phoneFromHealth?.steps || 0);

  // Android 13 and older: Health Connect is a separate app from Google Play. Offer to connect it for watch and health-app data.
  const [hcStatus, setHcStatus] = useState(null);
  const refreshHc = () => {
    if (platform !== 'android' || !nativeWellora?.getHealthConnectStatus) return;
    nativeWellora.getHealthConnectStatus().then((r) => setHcStatus(r?.status || null)).catch(() => {});
  };
  useEffect(() => {
    refreshHc();
    const onVis = () => { if (document.visibilityState === 'visible') refreshHc(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform]);
  const connectHc = async () => {
    try {
      if (hcStatus === 'not_granted') { await nativeWellora.requestHealthPermissions(); refreshHc(); syncNow?.(); }
      else await nativeWellora.installHealthConnect();
    } catch { /* the Play Store or the permission screen did not open */ }
  };
  const showHcPrompt = platform === 'android' && isToday && ['unavailable', 'update_required', 'not_granted'].includes(hcStatus);

  const metrics = phoneMode
    ? {
        steps: phoneSteps,
        distance_km: usingSensor ? ped.distanceKm : (phoneFromHealth?.distance_km || ped.distanceKm),
        active_calories: usingSensor ? ped.activeKcal : (phoneFromHealth?.active_calories || ped.activeKcal),
        active_minutes: ped.activeMin,
        resting_heart_rate: null, sleep_hours: null, hrv_ms: null,
      }
    : wm;

  // Hand the phone's numbers to the same sync path a watch uses, so the dashboard's burn and steps pick them up everywhere.
  const lastPost = useRef({ t: 0, steps: 0 });
  useEffect(() => {
    if (!phoneMode || !isToday || !usingSensor || ped.steps <= 0) return;
    const now = Date.now();
    if (ped.steps === lastPost.current.steps || now - lastPost.current.t < 20000) return;
    lastPost.current = { t: now, steps: ped.steps };
    localFetch('/api/wearables/sync', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: 1, device_name: 'This phone', device_model: 'Phone sensors', source: 'phone_pedometer', steps: ped.steps, distance_km: ped.distanceKm, active_calories: ped.activeKcal, date_str: todayStr }),
      signal: AbortSignal.timeout(4000),
    }).then((r) => { if (r.ok) onSyncUpdate?.(); }).catch(() => {});
  }, [phoneMode, isToday, usingSensor, ped.steps, ped.distanceKm, ped.activeKcal, todayStr, onSyncUpdate]);

  const activeKcal = Math.round(metrics.active_calories || 0);
  const steps = (metrics.steps || 0).toLocaleString();
  const sleepHrs = metrics.sleep_hours ? metrics.sleep_hours.toFixed(1) : '--';

  const formatLastSynced = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : `at ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  };
  const syncTimeStr = formatLastSynced(wearable?.last_synced);

  const shape = phoneMode ? 'phone' : dev.shape;
  const rawName = wearable?.device_name;
  const deviceTitle = phoneMode ? (ped.permission === 'unsupported' ? 'Activity' : 'This phone') : (rawName && !GENERIC_NAMES.test(rawName) ? rawName : dev.label);
  const deviceModelSub = !phoneMode && wearable?.device_model && !GENERIC_NAMES.test(wearable.device_model) && wearable.device_model !== wearable.device_name && !String(wearable.device_name || '').includes(wearable.device_model) && !dev.label.includes(wearable.device_model) ? wearable.device_model : null;
  const statusLabel = phoneMode ? (ped.live ? 'Counting' : ped.permission === 'granted' ? 'Ready' : 'Off') : 'Connected';
  const statusOn = phoneMode ? ped.live : true;
  const subline = phoneMode
    ? (!isToday ? 'Steps counted on this phone that day'
      : ped.permission === 'granted' ? 'Counting steps with your phone while Wellora is open'
      : ped.permission === 'denied' ? 'Motion access is off. Allow it in Settings to count steps'
      : ped.permission === 'prompt' ? 'Turn on step counting, or connect a watch'
      : 'Steps are counted in the Wellora phone app')
    : isToday ? (syncTimeStr ? `Synced ${syncTimeStr} via ${dev.via}` : `${dev.via} continuous sync active`) : `${dev.via} record for ${selectedDate}`;

  return (
    <div
      className="hero-card relative overflow-hidden rounded-[28px] p-5 md:p-6"
      style={{
        '--glass-tint': '16, 185, 129',
        background: `linear-gradient(160deg, ${ACCENT[1]}1a, transparent 55%), linear-gradient(155deg, rgba(255,255,255,0.075), rgba(255,255,255,0.012) 50%, rgba(255,255,255,0.03))`,
        boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.10), inset 0 1.5px 0 rgba(255,255,255,0.32), inset 0 -1.5px 0 ${ACCENT[1]}44, 0 24px 34px -26px rgba(0,0,0,0.95), 0 8px 16px -12px rgba(0,0,0,0.7)`,
      }}
    >
      {/* Header: the device, its state, and a quiet sync link */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="font-display text-[17px] font-semibold text-white tracking-tight truncate">{deviceTitle}</h3>
          <p className="mt-1 text-[12px] text-zinc-400 leading-snug flex items-start gap-1.5">
            <span className={`mt-[5px] w-1.5 h-1.5 shrink-0 rounded-full ${statusOn ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
            <span><span className="text-zinc-200">{statusLabel}</span><span className="text-zinc-600"> · </span>{subline}{deviceModelSub && <span className="text-zinc-500"> · {deviceModelSub}</span>}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={syncNow}
          disabled={isSyncing}
          className="shrink-0 -mr-1 px-2.5 py-1 rounded-full text-[12.5px] font-medium text-emerald-300 hover:bg-white/[0.06] transition-all cursor-pointer active:scale-95 disabled:opacity-50"
          title="Refresh activity from your watch or health app"
        >
          {isSyncing ? 'Syncing…' : 'Sync'}
        </button>
      </div>

      {syncError && !phoneMode && (
        <div className="mb-4 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center justify-between">
          <span>{syncError}</span>
          <span className="text-[11px] text-amber-400/80 ml-2">{dev.via}</span>
        </div>
      )}

      {/* Hero: the device, rings for burn / steps / sleep (or steps / burn / active minutes on a phone) */}
      <div className="relative flex items-center gap-4">
        <DeviceFace shape={shape} accent={ACCENT} burn={activeKcal} steps={metrics.steps || 0} sleep={metrics.sleep_hours || 0} activeMin={metrics.active_minutes || 0} />
        <ul className="flex-1 min-w-0 space-y-4">
          {(phoneMode ? [
            { c: C.steps, label: 'Steps', v: steps, u: '', p: (metrics.steps || 0) / 8000, sub: metrics.steps > 0 ? `${Math.round(((metrics.steps || 0) / 8000) * 100)}% of 8,000` : 'Walk with your phone to count' },
            { c: C.burn, label: 'Active burn', v: activeKcal.toLocaleString(), u: 'kcal', p: activeKcal / 300, sub: activeKcal > 0 ? `${Math.round((activeKcal / 300) * 100)}% of 300 goal · estimated` : 'Estimated from your steps' },
            { c: C.sleep, label: 'Active time', v: String(metrics.active_minutes || 0), u: 'min', p: (metrics.active_minutes || 0) / 30, sub: `${Math.round(((metrics.active_minutes || 0) / 30) * 100)}% of 30 min` },
          ] : [
            { c: C.burn, label: 'Active burn', v: activeKcal.toLocaleString(), u: 'kcal', p: activeKcal / 600, sub: `${Math.round((activeKcal / 600) * 100)}% of 600 goal` },
            { c: C.steps, label: 'Steps', v: steps, u: '', p: (metrics.steps || 0) / 8000, sub: metrics.steps > 0 ? (metrics.distance_km > 0 ? `${metrics.distance_km} km · ${Math.round(((metrics.steps || 0) / 8000) * 100)}% of 8,000` : 'Steps recorded') : 'No steps recorded' },
            { c: C.sleep, label: 'Sleep', v: sleepHrs, u: sleepHrs !== '--' ? 'hrs' : '', p: (metrics.sleep_hours || 0) / 8, sub: metrics.sleep_hours ? (metrics.sleep_hours >= 7.5 ? 'Restorative rest' : 'Recorded sleep') : 'No sleep recorded' },
          ]).map((r, i) => (
            <li key={r.label} className="leading-tight">
              <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-zinc-500">{r.label}</p>
              <p className="mt-1 tabular-nums whitespace-nowrap"><span className="font-display text-[24px] font-semibold text-white">{r.v}</span>{r.u && <span className="ml-1 text-[11px] text-zinc-500">{r.u}</span>}</p>
              <div className="mt-1.5 h-[3px] rounded-full bg-white/[0.08] overflow-hidden">
                <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg,${r.c[1]},${r.c[0]})` }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, Math.max(0, r.p * 100))}%` }} transition={{ duration: 1.2, delay: 0.2 + i * 0.12, ease: [0.16, 1, 0.3, 1] }} />
              </div>
              <p className="mt-1 text-[10.5px] text-zinc-500 truncate">{r.sub}</p>
            </li>
          ))}
        </ul>
      </div>

      {showHcPrompt && (
        <button type="button" onClick={connectHc} className="mt-3 w-full py-2.5 rounded-2xl text-[12.5px] font-semibold text-zinc-200 cursor-pointer active:scale-[0.98] transition border border-white/10 bg-white/[0.04]">
          {hcStatus === 'not_granted'
            ? 'Allow Health Connect to read your watch data'
            : hcStatus === 'update_required' ? 'Update Health Connect for watch, heart rate and sleep' : 'Get Health Connect for watch, heart rate and sleep'}
        </button>
      )}

      {phoneMode && isToday && ped.permission === 'prompt' && (
        <button type="button" onClick={ped.start} className="mt-5 w-full py-2.5 rounded-2xl text-[13px] font-semibold text-white cursor-pointer active:scale-[0.98] transition border" style={{ background: `linear-gradient(135deg, ${C.steps[1]}55, ${C.steps[0]}22)`, borderColor: `${C.steps[0]}55` }}>
          Turn on step counting
        </button>
      )}

      <div className="mt-5 grid gap-3">
        <BalanceTile food={dashboardData?.total_calories || 0} active={activeKcal} isToday={isToday} />
        {phoneMode && <DistanceTile km={metrics.distance_km || 0} />}
      </div>

      {phoneMode && (
        <div className="mt-4 pt-4 border-t border-white/[0.06]">
          <p className="text-[10.5px] text-zinc-500 leading-snug">All-day steps need no watch: connect Apple Health or Health Connect and your phone's own steps arrive automatically. Or wear any of these:</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUPPORTED_LABELS.map((l) => <span key={l} className="px-2 py-0.5 rounded-full text-[10px] text-zinc-400 border border-white/10 bg-white/[0.03]">{l}</span>)}
          </div>
        </div>
      )}
    </div>
  );
}

// One accent: Wellora emerald, in different lightness so the rings still tell apart
const C = {
  burn: ['#8af0c8', '#10b981'],
  steps: ['#5fe0ae', '#059669'],
  hr: ['#8af0c8', '#10b981'],
  sleep: ['#c9f7e4', '#6ee7b7'],
};
const ACCENT = ['#6ee7b7', '#10b981'];
const TILE = { background: 'linear-gradient(155deg, rgba(255,255,255,0.05), rgba(255,255,255,0.015))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.07), inset 0 1px 0 rgba(255,255,255,0.08)' };

/** The device itself: a square or round smartwatch, or a phone, with the activity rings under glass. */
function DeviceFace({ shape, accent, burn, steps, sleep, activeMin }) {
  const reduce = useReducedMotion();
  const phone = shape === 'phone';
  const round = shape === 'round';
  const rings = phone
    ? [{ c: C.steps, r: 49, p: steps / 8000 }, { c: C.burn, r: 38.5, p: burn / 300 }, { c: C.sleep, r: 28, p: activeMin / 30 }]
    : [{ c: C.burn, r: 49, p: burn / 600 }, { c: C.steps, r: 38.5, p: steps / 8000 }, { c: C.sleep, r: 28, p: sleep / 8 }];
  const big = phone ? steps.toLocaleString('en-US') : String(burn);
  const unit = phone ? 'STEPS' : 'KCAL';
  const t = reduce ? { duration: 0 } : { duration: 1.4, ease: [0.16, 1, 0.3, 1] };
  const cx = 90, cy = 112;
  return (
    <div className="relative shrink-0 w-[158px]">
      <div aria-hidden className="absolute inset-x-2 top-10 bottom-8 rounded-full blur-3xl opacity-60" style={{ background: `radial-gradient(closest-side, ${accent[1]}4d, rgba(120,90,255,0.14) 60%, transparent)` }} />
      <style>{`@keyframes wfFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}@keyframes wfPulse{0%,100%{opacity:.35}50%{opacity:1}}.wf-float{animation:wfFloat 6s ease-in-out infinite}.wf-pulse{animation:wfPulse 2.4s ease-in-out infinite}@media(prefers-reduced-motion:reduce){.wf-float,.wf-pulse{animation:none}}`}</style>
      <svg viewBox="0 0 180 232" className="relative w-full h-auto overflow-visible wf-float" role="img" aria-label="Activity rings">
        <defs>
          <linearGradient id="wf-band" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0d0a14" /><stop offset="0.22" stopColor="#2a2238" /><stop offset="0.5" stopColor="#3a3050" /><stop offset="0.78" stopColor="#241d31" /><stop offset="1" stopColor="#0d0a14" /></linearGradient>
          <linearGradient id="wf-bandfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#09070d" stopOpacity="0" /><stop offset="1" stopColor="#09070d" stopOpacity="0.85" /></linearGradient>
          <linearGradient id="wf-bandfade2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#09070d" stopOpacity="0" /><stop offset="1" stopColor="#09070d" stopOpacity="0.85" /></linearGradient>
          <linearGradient id="wf-case" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9d3e6" /><stop offset="0.18" stopColor="#8d869c" /><stop offset="0.5" stopColor="#2c2638" /><stop offset="0.82" stopColor="#8a8398" /><stop offset="1" stopColor="#cfc9dc" /></linearGradient>
          <linearGradient id="wf-edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="0.3" stopColor="#fff" stopOpacity="0" /><stop offset="0.8" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity="0.28" /></linearGradient>
          <linearGradient id="wf-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.2" /><stop offset="0.36" stopColor="#fff" stopOpacity="0.04" /><stop offset="0.37" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <radialGradient id="wf-screen" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stopColor="#10091a" /><stop offset="1" stopColor="#020104" /></radialGradient>
          <linearGradient id="wf-crown" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#4b4358" /><stop offset="0.5" stopColor="#bdb6cb" /><stop offset="1" stopColor="#3b3347" /></linearGradient>
          <linearGradient id="wf-acc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={accent[0]} /><stop offset="1" stopColor={accent[1]} /></linearGradient>
          {rings.map((g, i) => (
            <linearGradient key={i} id={`wf-r${i}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={g.c[0]} /><stop offset="1" stopColor={g.c[1]} /></linearGradient>
          ))}
          <filter id="wf-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6" /></filter>
          <clipPath id="wf-clip">{phone ? <rect x="30" y="30" width="120" height="172" rx="22" /> : round ? <circle cx="90" cy="112" r="63" /> : <rect x="26" y="42" width="128" height="140" rx="35" />}</clipPath>
        </defs>
        <ellipse cx="90" cy="226" rx="52" ry="5" fill="#000" opacity="0.5" />
        <ellipse cx="90" cy="226" rx="38" ry="3.5" fill={accent[1]} opacity="0.18" />

        {phone ? (
          <>
            {/* phone body, screen and camera pill */}
            <rect x="22" y="22" width="136" height="188" rx="30" fill="url(#wf-case)" />
            <rect x="22" y="22" width="136" height="188" rx="30" fill="none" stroke="url(#wf-edge)" strokeWidth="1.2" />
            <rect x="26.5" y="26.5" width="127" height="179" rx="26" fill="#0a0710" />
            <rect x="30" y="30" width="120" height="172" rx="22" fill="url(#wf-screen)" />
            <rect x="74" y="36" width="32" height="8" rx="4" fill="#000" stroke="#fff" strokeOpacity="0.08" />
            <rect x="62" y="193" width="56" height="3" rx="1.5" fill="#fff" opacity="0.28" />
            <rect x="157" y="76" width="3" height="26" rx="1.5" fill="url(#wf-crown)" />
            <rect x="157" y="112" width="3" height="40" rx="1.5" fill="url(#wf-crown)" />
          </>
        ) : round ? (
          <>
            {/* round watch: band, lugs, case, crown */}
            <rect x="56" y="2" width="68" height="60" rx="12" fill="url(#wf-band)" />
            <rect x="56" y="162" width="68" height="68" rx="12" fill="url(#wf-band)" />
            {[10, 17, 24, 31, 38, 45].map((y) => <line key={`a${y}`} x1="62" x2="118" y1={y} y2={y} stroke="#fff" strokeOpacity="0.045" />)}
            {[176, 183, 190, 197, 204, 211, 218].map((y) => <line key={`b${y}`} x1="62" x2="118" y1={y} y2={y} stroke="#fff" strokeOpacity="0.045" />)}
            <rect x="56" y="2" width="68" height="60" rx="12" fill="url(#wf-bandfade)" />
            <rect x="56" y="162" width="68" height="68" rx="12" fill="url(#wf-bandfade2)" />
            <rect x="150" y="100" width="9" height="24" rx="3.5" fill="url(#wf-crown)" />
            {[104, 108, 112, 116, 120].map((y) => <line key={y} x1="150.5" x2="158.5" y1={y} y2={y} stroke="#000" strokeOpacity="0.35" strokeWidth="0.8" />)}
            <circle cx="90" cy="112" r="74" fill="url(#wf-case)" />
            <circle cx="90" cy="112" r="74" fill="none" stroke="url(#wf-edge)" strokeWidth="1.2" />
            <circle cx="90" cy="112" r="68" fill="none" stroke="url(#wf-acc)" strokeWidth="1.2" strokeOpacity="0.7" />
            <circle cx="90" cy="112" r="66" fill="#0a0710" />
            <circle cx="90" cy="112" r="63" fill="url(#wf-screen)" />
            {Array.from({ length: 12 }).map((_, i) => { const a = (i / 12) * Math.PI * 2; return <line key={i} x1={90 + Math.sin(a) * 60} y1={112 - Math.cos(a) * 60} x2={90 + Math.sin(a) * 57.5} y2={112 - Math.cos(a) * 57.5} stroke="#fff" strokeOpacity={i % 3 ? 0.18 : 0.4} strokeWidth="0.9" strokeLinecap="round" />; })}
          </>
        ) : (
          <>
            {/* square watch: band, Digital Crown, case */}
            <rect x="52" y="2" width="76" height="52" rx="12" fill="url(#wf-band)" />
            <rect x="52" y="178" width="76" height="52" rx="12" fill="url(#wf-band)" />
            {[10, 17, 24, 31, 38].map((y) => <line key={`a${y}`} x1="58" x2="122" y1={y} y2={y} stroke="#fff" strokeOpacity="0.045" />)}
            {[196, 203, 210, 217, 224].map((y) => <line key={`b${y}`} x1="58" x2="122" y1={y} y2={y} stroke="#fff" strokeOpacity="0.045" />)}
            <rect x="52" y="2" width="76" height="52" rx="12" fill="url(#wf-bandfade)" />
            <rect x="52" y="178" width="76" height="52" rx="12" fill="url(#wf-bandfade2)" />
            <rect x="153" y="84" width="9" height="30" rx="3.5" fill="url(#wf-crown)" />
            {[88, 92, 96, 100, 104, 108].map((y) => <line key={y} x1="153.5" x2="161.5" y1={y} y2={y} stroke="#000" strokeOpacity="0.35" strokeWidth="0.8" />)}
            <rect x="153" y="126" width="6" height="16" rx="3" fill="url(#wf-crown)" />
            <rect x="19" y="35" width="142" height="154" rx="42" fill="url(#wf-case)" />
            <rect x="19" y="35" width="142" height="154" rx="42" fill="none" stroke="url(#wf-edge)" strokeWidth="1.2" />
            <rect x="23.5" y="39.5" width="133" height="145" rx="38" fill="#0a0710" />
            <rect x="26" y="42" width="128" height="140" rx="35" fill="url(#wf-screen)" />
          </>
        )}

        <g transform={`rotate(-90 ${cx} ${cy})`}>
          {rings.map((g, i) => {
            const C0 = 2 * Math.PI * g.r;
            const p = Math.max(0, Math.min(1, g.p));
            const ang = p * Math.PI * 2;
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={g.r} fill="none" stroke={g.c[1]} strokeOpacity="0.22" strokeWidth="7.4" />
                {p > 0.02 && <motion.circle cx={cx} cy={cy} r={g.r} fill="none" stroke={g.c[0]} strokeOpacity="0.55" strokeWidth="7.4" strokeLinecap="round" strokeDasharray={C0} filter="url(#wf-blur)" initial={{ strokeDashoffset: C0 }} animate={{ strokeDashoffset: C0 * (1 - p) }} transition={{ ...t, delay: i * 0.14 }} />}
                <motion.circle cx={cx} cy={cy} r={g.r} fill="none" stroke={`url(#wf-r${i})`} strokeWidth="7.4" strokeLinecap="round" strokeDasharray={C0} initial={{ strokeDashoffset: C0 }} animate={{ strokeDashoffset: C0 * (1 - p) }} transition={{ ...t, delay: i * 0.14 }} />
                {p > 0.04 && <motion.circle cx={cx + g.r * Math.cos(ang)} cy={cy + g.r * Math.sin(ang)} r="1.8" fill="#fff" initial={{ opacity: 0 }} animate={{ opacity: 0.9 }} transition={{ delay: 1 + i * 0.14 }} />}
              </g>
            );
          })}
        </g>
        <text x={cx} y={cy + 1} textAnchor="middle" fontSize={big.length > 5 ? 15 : 20} fontWeight="700" fill="#fff" className="tabular-nums" style={{ fontFamily: 'Outfit, sans-serif' }}>{big}</text>
        <text x={cx} y={cy + 14} textAnchor="middle" fontSize="6.8" letterSpacing="1.8" fill="rgba(255,255,255,0.5)">{unit}</text>
        <circle cx={cx} cy={cy - 17} r="1.3" fill={accent[0]} className="wf-pulse" />
        <g clipPath="url(#wf-clip)">
          {phone ? <rect x="30" y="30" width="120" height="172" fill="url(#wf-glass)" /> : round ? <circle cx="90" cy="112" r="63" fill="url(#wf-glass)" /> : <rect x="26" y="42" width="128" height="140" fill="url(#wf-glass)" />}
          <path d={phone ? 'M44 34Q90 29 136 34' : 'M40 46Q90 40 140 46'} fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}

function DistanceTile({ km }) {
  const goal = 6;
  return (
    <div className="rounded-[22px] p-3.5" style={TILE}>
      <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19c3-1 3-5 6-5s3 4 6 4 3-4 4-9" /><circle cx="19" cy="6" r="1.6" /></svg>
        Distance
      </span>
      <p className="mt-2 font-display text-[26px] font-semibold text-white tabular-nums leading-none">{km > 0 ? km : '0'}<span className="ml-1 text-[11px] font-normal text-zinc-500">km</span></p>
      <div className="mt-3 h-[5px] rounded-full bg-white/[0.07] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.min(100, (km / goal) * 100)}%`, background: `linear-gradient(90deg,${C.steps[1]},${C.steps[0]})` }} /></div>
      <p className="mt-1.5 text-[10.5px] text-zinc-500">{Math.round((km / goal) * 100)}% of {goal} km · from your stride</p>
    </div>
  );
}

/** Food against resting burn and movement, for the day so far. */
function BalanceTile({ food, active, isToday }) {
  const [profile, setProfile] = useState(getSavedWeightProfile);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const again = () => { setProfile(getSavedWeightProfile()); setNow(new Date()); };
    window.addEventListener('wellora:profileUpdated', again);
    const timer = setInterval(() => setNow(new Date()), 5 * 60 * 1000);
    return () => { window.removeEventListener('wellora:profileUpdated', again); clearInterval(timer); };
  }, []);
  const ready = profile.isInitialized && profile.plan?.bmr > 0;
  const b = energyBalance({ food, active, bmr: profile.plan?.bmr, now: isToday ? now : null });
  const most = Math.max(b.food, b.burned, 1);
  const n = (v) => v.toLocaleString('en-US');
  const row = (label, value, parts) => (
    <div>
      <p className="flex items-baseline justify-between text-[11.5px]"><span className="text-zinc-400">{label}</span><span className="tabular-nums text-zinc-200">{n(value)}</span></p>
      <div className="mt-1 h-[5px] flex gap-[2px] rounded-full bg-white/[0.07] overflow-hidden">{parts.map(([v, c]) => v > 0 && <span key={c} className="h-full" style={{ width: `${(v / most) * 100}%`, background: c }} />)}</div>
    </div>
  );
  const dot = (c, label, v) => <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full" style={{ background: c }} />{label} <span className="tabular-nums text-zinc-300">{n(v)}</span></span>;
  return (
    <div className="rounded-[20px] px-4 py-3.5" style={TILE}>
      <p className="text-[11.5px] font-medium text-zinc-400">{isToday ? 'Net energy so far' : 'Net energy'}</p>
      {!ready || !(food > 0) ? (
        <p className="mt-1.5 text-[12.5px] leading-snug text-zinc-400">{ready ? 'Log a meal to see what you ate against what you burned.' : 'Set up your plan to see what you ate against what you burned.'}</p>
      ) : (
        <>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-[26px] leading-none font-semibold text-white tabular-nums">{b.net < 0 ? '−' : b.net > 0 ? '+' : ''}{n(Math.abs(b.net))}<span className="ml-1 text-[11px] font-normal text-zinc-500">kcal</span></span>
            <span className="text-[12px] text-zinc-400">{b.net === 0 ? 'even' : b.net < 0 ? 'less than you burned' : 'more than you burned'}</span>
          </p>
          <div className="mt-3 space-y-2.5">
            {row('Food', b.food, [[b.food, '#34d399']])}
            {row('Burned', b.burned, [[b.rest, '#8b5cf6'], [b.active, '#f59e0b']])}
          </div>
          <p className="mt-2.5 flex gap-4 text-[11px] text-zinc-500">{dot('#8b5cf6', 'At rest', b.rest)}{dot('#f59e0b', 'Active', b.active)}</p>
        </>
      )}
    </div>
  );
}
