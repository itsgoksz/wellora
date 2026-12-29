import { useStore } from '../store/useStore';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
const confetti = () => {}; // confetti disabled
import { triggerHaptic } from '../utils/haptics';
import { playWaterDropSound, playClickSound, playCelebrationChime } from '../utils/audio';
import { saveWaterToHealthKit } from '../utils/useAppleHealth';
import { logWaterOffline, getOfflineWater, deleteOfflineWater, getLocalTodayDate } from '../utils/offlineStore';
import { getSavedWeightProfile } from '../utils/weightLossEngine';
import { subscribeTilt } from '../utils/tilt';

const QUICK = [200, 350, 500, 750];
const GOAL_KEY = 'wellora_water_goal_ml';

// Seamless wave: 8 periods of 120 units (-240..720). The CSS drift is exactly one period, so it loops without a gap.
function wave(y, a) {
  let d = `M-240 ${y}`;
  for (let i = 0; i < 8; i++) d += ` c20 ${-a} 40 ${-a} 60 0 c20 ${a} 40 ${a} 60 0`;
  return `${d} V520 H-240 Z`;
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');

function dayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Consecutive days (ending today/yesterday) where the goal was reached. */
function goalStreak(goal) {
  const d = new Date();
  const total = (k) => getOfflineWater(k).reduce((a, w) => a + (w.volume_ml || 0), 0);
  if (total(dayKey(d)) < goal) d.setDate(d.getDate() - 1);
  let n = 0;
  while (n < 365 && total(dayKey(d)) >= goal) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function statusLine(pct, ml) {
  if (ml === 0) return 'Nothing yet. Start with a glass.';
  if (pct >= 100) return 'Goal reached. Well done.';
  if (pct >= 75) return 'Almost there.';
  if (pct >= 40) return 'Good rhythm.';
  return 'A calm start.';
}

/** The hero glass: layered SVG, one transform-driven wave loop, no JS animation. */
const GLASS = 'M34 30H206L184 262Q183 276 169 276H71Q57 276 56 262Z';
const INNER = 'M39 34H201L180 256Q179 264 171 264H69Q61 264 60 256Z';
const halfAt = (yy) => 81 - ((yy - 34) / 222) * 10.5; // inner half-width at a given y
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const pourMs = (ml) => Math.round(1500 + 900 * clampN(ml / 750, 0.25, 1));
const DROPS = Array.from({ length: 14 }, (_, i) => {
  const dir = i % 2 ? 1 : -1;
  return { dx: dir * (6 + ((i * 37) % 26)), dy: -(14 + ((i * 53) % 30)), r: 0.9 + (i % 3) * 0.55, at: 0.22 + (i / 14) * 0.62 };
});

function Vessel({ pct, goal, onToggleGoal, pulse, pour }) {
  const light = useStore((st) => st.theme) === 'light';
  const WH = light ? '#3a6f86' : '#fff';
  const WK = light ? '40,90,110' : '255,255,255';
  const fill = Math.max(0, Math.min(1, pct / 100));
  const y = 264 - fill * 226;
  const root = useRef(null);
  const slosh = useRef(null);
  const waves = useRef(null);
  const spec = useRef(null);
  const surf = useRef(null);
  const sim = useRef({ a: 0, v: 0, t: 0, amp: 1, ampT: 1, raf: 0, last: 0, par: { x: 0, y: 0 } });
  const [pourOn, setPourOn] = useState(null);

  // Physics: the surface is a damped spring chasing the (level-to-the-world) angle, so it overshoots and settles.
  const run = useCallback(() => {
    const S = sim.current;
    if (S.raf) return;
    S.last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.033, (now - S.last) / 1000); S.last = now;
      S.v += ((S.t - S.a) * 34 - S.v * 7.5) * dt;
      S.a += S.v * dt;
      S.amp += (S.ampT - S.amp) * Math.min(1, dt * 6);
      S.ampT += (1 - S.ampT) * Math.min(1, dt * 1.8);
      if (slosh.current) slosh.current.setAttribute('transform', `rotate(${S.a.toFixed(2)} 120 10)`);
      if (surf.current) surf.current.style.opacity = String(Math.max(0, 1 - Math.abs(S.a) / 2.5).toFixed(2));
      if (waves.current) waves.current.style.transform = `scaleY(${(S.amp + Math.min(1.6, Math.abs(S.v) * 0.012)).toFixed(3)})`;
      const calm = Math.abs(S.v) < 0.05 && Math.abs(S.t - S.a) < 0.05 && S.amp < 1.01 && S.ampT < 1.01;
      if (root.current) {
        root.current.style.transform = `perspective(720px) rotateY(${(S.par.x * 4).toFixed(2)}deg) rotateX(${(-S.par.y * 2.5).toFixed(2)}deg)`;
        if (spec.current) spec.current.style.transform = `translate(${(S.par.x * 6).toFixed(2)}px, ${(S.par.y * 3).toFixed(2)}px)`;
      }
      S.raf = calm ? 0 : requestAnimationFrame(tick);
    };
    S.raf = requestAnimationFrame(tick);
  }, []);
  const kick = useCallback((v) => { sim.current.v += v; sim.current.ampT = Math.max(sim.current.ampT, 1.9); run(); }, [run]);

  useEffect(() => {
    const S = sim.current;
    const unsub = subscribeTilt((st) => {
      S.par.x += (st.x - S.par.x) * 0.08; S.par.y += (st.y - S.par.y) * 0.08;
      const rl = Math.abs(st.roll) < 2 ? 0 : st.roll - Math.sign(st.roll) * 2;
      S.t += (clampN(-rl * 0.3, -7, 7) - S.t) * 0.12;
      S.ampT = Math.max(S.ampT, 1 + Math.min(0.6, st.shake * 0.8));
      run();
    });
    return () => { unsub(); cancelAnimationFrame(S.raf); S.raf = 0; };
  }, [run]);

  // Pointer: tap to nudge the water; on desktop, drag sideways to tilt the glass.
  const drag = useRef(null);
  const onDown = (e) => { drag.current = e.pointerType === 'mouse' ? e.clientX : null; kick((Math.random() > 0.5 ? 1 : -1) * 16); };
  const onMove = (e) => {
    if (drag.current == null || !(e.buttons & 1)) return;
    sim.current.t = clampN((e.clientX - drag.current) * 0.15, -8, 8); run();
  };
  const onUp = () => { if (drag.current != null) { drag.current = null; sim.current.t = 0; kick(0); } };

  // Pour: the pitcher swings in, the stream lands, the level rises, then the surface rocks as it settles.
  useEffect(() => {
    if (!pour) return undefined;
    const d = pourMs(pour.ml);
    const st = clampN(pour.ml / 750, 0.25, 1);
    setPourOn({ ...pour, d, st });
    const t1 = setTimeout(() => kick(26 * st), 340);
    const t2 = setTimeout(() => kick(-16 * st), d * 0.82);
    const t3 = setTimeout(() => setPourOn(null), d + 80);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [pour, kick]);

  // Count the number up with the water.
  const [shown, setShown] = useState(fill * goal);
  const shownRef = useRef(fill * goal);
  useEffect(() => {
    const from = shownRef.current; const to = fill * goal;
    if (Math.abs(to - from) < 1) { shownRef.current = to; setShown(to); return undefined; }
    const t0 = performance.now(); const delay = pour ? 320 : 0; const dur = pour ? 1700 : 900; let raf;
    const f = (now) => {
      const k = clampN((now - t0 - delay) / dur, 0, 1); const e = 1 - (1 - k) ** 3;
      const v = from + (to - from) * e; shownRef.current = v; setShown(v);
      if (k < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [fill, goal]); // eslint-disable-line react-hooks/exhaustive-deps
  const full = pct >= 100;
  const hw = halfAt(y + 6);
  return (
    <div ref={root} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="relative mx-auto w-[236px] h-[300px] touch-pan-y select-none" style={{ zoom: 1.28, willChange: 'transform' }}>
      <svg viewBox="0 0 240 300" className="absolute inset-0 w-full h-full overflow-visible" role="img" aria-label={`${Math.round(pct)}% of daily goal`}>
        <defs>
          <clipPath id="wv-clip"><path d={INNER} /></clipPath>
          <linearGradient id="wv-water" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="250"><stop offset="0" stopColor="#237f98" /><stop offset="0.18" stopColor="#176079" /><stop offset="0.6" stopColor="#0e3d51" /><stop offset="1" stopColor="#051f2b" /></linearGradient><linearGradient id="wv-edge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c8f1f7" stopOpacity="0.22" /><stop offset="0.07" stopColor="#c8f1f7" stopOpacity="0" /><stop offset="0.93" stopColor="#c8f1f7" stopOpacity="0" /><stop offset="1" stopColor="#c8f1f7" stopOpacity="0.2" /></linearGradient>
          <linearGradient id="wv-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#031c26" stopOpacity="0.7" /><stop offset="0.18" stopColor="#031c26" stopOpacity="0" /><stop offset="0.82" stopColor="#031c26" stopOpacity="0" /><stop offset="1" stopColor="#031c26" stopOpacity="0.55" /></linearGradient>
          <linearGradient id="wv-glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={WH} stopOpacity="0.2" /><stop offset="0.2" stopColor={WH} stopOpacity="0.03" /><stop offset="0.82" stopColor={WH} stopOpacity="0.02" /><stop offset="1" stopColor={WH} stopOpacity="0.13" /></linearGradient>
          <linearGradient id="wv-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WH} stopOpacity="0.1" /><stop offset="1" stopColor={WH} stopOpacity="0.025" /></linearGradient>
          <radialGradient id="wv-lens" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#cdf3f8" stopOpacity="0.2" /><stop offset="1" stopColor="#cdf3f8" stopOpacity="0" /></radialGradient>
          <linearGradient id="wv-room" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WH} stopOpacity="0.05" /><stop offset="1" stopColor={WH} stopOpacity="0" /></linearGradient>
          <radialGradient id="wv-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#58b7c6" stopOpacity="0.55" /><stop offset="1" stopColor="#58b7c6" stopOpacity="0" /></radialGradient>
          <radialGradient id="wv-caustic" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#d6f6f8" stopOpacity="0.5" /><stop offset="1" stopColor="#d6f6f8" stopOpacity="0" /></radialGradient>
          <linearGradient id="wv-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9f7fb" stopOpacity="0.85" /><stop offset="0.35" stopColor={WH} stopOpacity="0.18" /><stop offset="0.7" stopColor={WH} stopOpacity="0.12" /><stop offset="1" stopColor="#8fd9e2" stopOpacity="0.6" /></linearGradient>
          <linearGradient id="wv-sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.5" stopColor="#fff" stopOpacity="0.16" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <linearGradient id="wv-shaft" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#bdf1f6" stopOpacity="0.22" /><stop offset="1" stopColor="#bdf1f6" stopOpacity="0" /></linearGradient>
          <linearGradient id="wv-streamg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9f7fb" stopOpacity="0.95" /><stop offset="1" stopColor="#7fd0dc" stopOpacity="0.9" /></linearGradient>
          <linearGradient id="wv-pitcher" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.28" /><stop offset="1" stopColor="#9fe3ee" stopOpacity="0.1" /></linearGradient>
          <radialGradient id="wv-halo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#58b7c6" stopOpacity="0.16" /><stop offset="1" stopColor="#58b7c6" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse cx="120" cy="150" rx="132" ry="156" fill="url(#wv-halo)" className="wv-breathe" />
        {/* light cast on the surface below, brighter the fuller the glass */}
        <ellipse cx="120" cy="286" rx="92" ry="11" fill="url(#wv-glow)" opacity={0.2 + fill * 0.7} style={{ transition: 'opacity 1.2s' }} />
        <ellipse cx="120" cy="282" rx="52" ry="4" fill="rgba(0,0,0,0.45)" />
        <path d={GLASS} fill={`rgba(${WK},0.022)`} />
        <g clipPath="url(#wv-clip)">
          <g style={{ transform: `translateY(${y}px)`, transition: pourOn ? 'transform 1900ms cubic-bezier(.22,1,.36,1) 320ms' : 'transform 1400ms cubic-bezier(.22,1,.36,1)', opacity: fill < 0.002 ? 0 : 1 }}>
            <g ref={slosh}>
            <g ref={waves} style={{ transformOrigin: '120px 9px' }}>
            <g className="wv-wave"><path d={wave(9, 1.3)} fill="url(#wv-water)" fillOpacity="0.95" /></g>
            </g>
            {fill > 0.04 && (
              <>
                <g ref={surf}>
                <ellipse cx="120" cy="11.5" rx={hw} ry="4.2" fill="#8cc9d6" fillOpacity="0.12" />
                <ellipse cx="120" cy="11.5" rx={hw} ry="4.2" fill="none" stroke="#dff6fa" strokeOpacity="0.32" strokeWidth="0.6" />
                <clipPath id="wv-surf"><ellipse cx="120" cy="11.5" rx={hw} ry="4.2" /></clipPath>
                <g clipPath="url(#wv-surf)" opacity="0.5">
                  <rect x="88" y="6" width="17" height="11" rx="1.5" fill="#eaf9fc" fillOpacity="0.28" />
                  <rect x="109" y="6" width="17" height="11" rx="1.5" fill="#eaf9fc" fillOpacity="0.22" />
                  <rect x="130" y="6" width="9" height="11" rx="1.5" fill="#eaf9fc" fillOpacity="0.12" />
                  <rect x="60" y="13" width="130" height="3" fill="#0b3d52" fillOpacity="0.25" />
                </g>
                <path d={`M${120 - hw + 2} 12.5Q120 16.6 ${120 + hw - 2} 12.5`} fill="none" stroke="#0b3d52" strokeOpacity="0.35" strokeWidth="1.2" />
                <rect x="30" y="9" width="180" height="320" fill="url(#wv-edge)" />
                </g>
                {[66, 84, 101, 118, 133, 150, 166, 176].map((x, i) => (
                  <circle key={x} className="wv-bubble" cx={x} cy={236 - (i % 3) * 6} r={0.45 + (i % 4) * 0.28} fill="#dff6f9" fillOpacity="0.7" style={{ animationDelay: `${i * 0.9}s`, animationDuration: `${4.2 + (i % 3)}s` }} />
                ))}
              </>
            )}
            </g>
            {pourOn && (
              <g key={pourOn.id} style={{ '--pd': `${pourOn.d}ms` }}>
                <ellipse className="wv-foam" cx="110" cy="11" rx={8 + 8 * pourOn.st} ry="2.6" fill="#f2feff" />
                {DROPS.map((dr, i) => (
                  <circle key={i} className="wv-drop" cx="110" cy="9" r={dr.r} fill="#eafcfd" style={{ '--dx': `${dr.dx * (0.7 + pourOn.st * 0.6)}px`, '--dy': `${dr.dy * (0.6 + pourOn.st * 0.7)}px`, animationDelay: `${dr.at * pourOn.d}ms` }} />
                ))}
              </g>
            )}
          </g>
          <rect x="30" y="30" width="180" height="250" fill="url(#wv-side)" />
          {fill > 0.03 && <ellipse cx="120" cy="258" rx="54" ry="3.4" fill="url(#wv-lens)" />}
          {pulse > 0 && <ellipse key={pulse} className="wv-ripple" cx="120" cy={y + 12} rx={hw} ry="5" fill="none" stroke="#e8fcfd" strokeWidth="1.4" />}
        </g>
        <path d="M60 256Q61 264 69 264H171Q179 264 180 256L183 262Q184 276 169 276H71Q56 276 57 262Z" fill="url(#wv-base)" />
        <path d={INNER} fill="none" stroke={`rgba(${WK},0.08)`} strokeWidth="1" />
        <path d={GLASS} fill="url(#wv-glass)" stroke={full ? 'rgba(143,217,226,0.85)' : 'url(#wv-rim)'} strokeWidth="1.5" />
        <path d="M61 262.4Q120 267 179 262.4" fill="none" stroke={WH} strokeOpacity="0.2" strokeWidth="0.8" strokeLinecap="round" />
        <path d="M66 271Q120 276 174 271" fill="none" stroke={WH} strokeOpacity="0.1" strokeWidth="0.8" strokeLinecap="round" />
        <ellipse cx="120" cy="30" rx="86" ry="6.5" fill={`rgba(${WK},0.045)`} stroke={`rgba(${WK},0.34)`} strokeWidth="1.2" />
        <ellipse cx="120" cy="31" rx="81" ry="4.6" fill="none" stroke={`rgba(${WK},0.1)`} strokeWidth="0.8" />
        <path d="M74 52L100 52L90 238L66 238Z" fill="url(#wv-room)" />
        <g ref={spec}>
        <path d="M51 50L65 232" stroke={WH} strokeOpacity="0.24" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M59 52L66 128" stroke={WH} strokeOpacity="0.1" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M192 60L180 200" stroke={WH} strokeOpacity="0.1" strokeWidth="2" strokeLinecap="round" />
        </g>
        {pourOn && (
          <g key={`p${pourOn.id}`} transform="translate(126 -2)" style={{ '--pd': `${pourOn.d}ms` }} pointerEvents="none">
            <path className="wv-stream" pathLength="100" d={`M0 0Q-8 -1 -15 ${(y + 5) + 2}`} fill="none" stroke="url(#wv-streamg)" strokeWidth={2.4 + 3.4 * pourOn.st} strokeLinecap="round" />
            <path className="wv-stream" pathLength="100" d={`M-1 0Q-9 -1 -16 ${(y + 5) + 2}`} fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
            <g className="wv-pitch">
              <path d="M0 0Q6 9 7 23V63Q7 73 17 73H41Q51 73 51 63V5Q51 -1 45 -1H9Q4 -1 0 0Z" fill="url(#wv-pitcher)" stroke="rgba(214,246,250,0.55)" strokeWidth="1" />
              <path d="M8 30H50V63Q50 72 41 72H17Q8 72 8 63Z" fill="#58b7c6" opacity="0.38" />
              <path d="M51 14Q70 16 70 38Q70 58 51 60" fill="none" stroke="rgba(214,246,250,0.5)" strokeWidth="2" strokeLinecap="round" />
              <path d="M13 12L12 60" stroke="#fff" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
            </g>
          </g>
        )}
        {[0.25, 0.5, 0.75, 1].map((t) => {
          const yy = 264 - t * 226;
          const wall = 206 - ((yy - 30) / 246) * 22;
          return (
            <g key={t}>
              <line x1={wall + 6} x2={wall + (t === 1 ? 16 : 12)} y1={yy} y2={yy} stroke={WH} strokeOpacity={t === 1 ? 0.55 : 0.3} strokeWidth="1.1" strokeLinecap="round" />
              <text x={wall + 20} y={yy + 3} fontSize="8.5" fill={`rgba(${WK},0.42)`} className="tabular-nums">{fmt(goal * t)}</text>
            </g>
          );
        })}
      </svg>
      <button type="button" onClick={onToggleGoal} className="absolute left-[30px] right-[30px] top-[78px] text-center cursor-pointer" aria-label="Edit daily goal">
        <span className="wv-readout block font-display text-[48px] leading-none font-semibold tracking-tight text-white tabular-nums" style={{ color: '#fff', textShadow: '0 2px 16px rgba(8,30,40,0.6)' }}>{fmt(shown)}</span>
        <span className="wv-readout block mt-2 pl-[0.2em] text-[10.5px] uppercase tracking-[0.2em]" style={{ color: 'rgba(255,255,255,0.78)', textShadow: '0 1px 8px rgba(8,30,40,0.6)' }}>ml of {fmt(goal)}</span>
      </button>
    </div>
  );
}

/** Expected intake by now, assuming you drink evenly between 07:00 and 22:00. */
function expectedBy(goal, d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60;
  return goal * Math.max(0, Math.min(1, (h - 7) / 15));
}

function WaterLlamaVessel({ onHydrationUpdate, selectedDate = null }) {
  const day = selectedDate || getLocalTodayDate();
  const defaultGoal = useMemo(() => {
    try { const saved = Number(localStorage.getItem(GOAL_KEY)); if (saved >= 500) return saved; } catch { /* ignore */ }
    return getSavedWeightProfile()?.plan?.waterTargetMl || 2800;
  }, []);
  const [goal, setGoal] = useState(defaultGoal);
  const [entries, setEntries] = useState(() => getOfflineWater(day));
  const [showCustom, setShowCustom] = useState(false);
  const [customMl, setCustomMl] = useState(250);
  const [editGoal, setEditGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(defaultGoal);
  const [showLog, setShowLog] = useState(false);
  const [toast, setToast] = useState(null);
  const [pulse, setPulse] = useState(0);
  const [pour, setPour] = useState(null);
  const celebrated = useRef(false);
  const toastTimer = useRef(null);

  const refresh = useCallback(() => setEntries(getOfflineWater(day)), [day]);
  useEffect(() => {
    refresh();
    window.addEventListener('wellora:dataUpdated', refresh);
    return () => window.removeEventListener('wellora:dataUpdated', refresh);
  }, [refresh]);

  const total = entries.reduce((a, e) => a + (e.volume_ml || 0), 0);
  const pct = goal > 0 ? (total / goal) * 100 : 0;
  const remaining = Math.max(0, goal - total);
  const streak = useMemo(() => goalStreak(goal), [goal, entries]);

  const add = useCallback((ml) => {
    if (!(ml > 0)) return;
    const st = Math.max(0.25, Math.min(1, ml / 750));
    const dur = 1500 + 900 * st;
    setPour({ id: Date.now(), ml });
    triggerHaptic('light');
    setTimeout(playWaterDropSound, 330);
    const ticks = Math.round(4 + st * 7);
    for (let i = 0; i < ticks; i += 1) setTimeout(() => triggerHaptic('light'), 360 + (i * dur * 0.5) / ticks);
    setTimeout(() => triggerHaptic('medium'), dur * 0.9);
    logWaterOffline(ml, 'water', selectedDate);
    saveWaterToHealthKit(ml);
    const before = total;
    refresh();
    setPulse((p) => p + 1);
    setShowCustom(false);
    setToast({ ml });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
    if (before < goal && before + ml >= goal && !celebrated.current) {
      celebrated.current = true;
      triggerHaptic('success');
      playCelebrationChime();
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 }, colors: ['#58b7c6', '#a6e3e6', '#e6fbfc'] });
    }
    onHydrationUpdate?.();
  }, [total, goal, selectedDate, refresh, onHydrationUpdate]);

  const remove = useCallback((id) => {
    triggerHaptic('light');
    playClickSound();
    deleteOfflineWater(id);
    setToast(null);
    refresh();
    onHydrationUpdate?.();
  }, [refresh, onHydrationUpdate]);

  const undoLast = () => {
    const last = getOfflineWater(day).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))[0];
    if (last) remove(last.id);
  };

  const saveGoal = () => {
    const g = Math.max(500, Math.min(8000, Number(goalInput) || defaultGoal));
    try { localStorage.setItem(GOAL_KEY, String(g)); } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    setGoal(g);
    setEditGoal(false);
    triggerHaptic('light');
  };

  const isToday = day === getLocalTodayDate();
  const exp = isToday ? expectedBy(goal) : goal;
  const gap = Math.round(exp - total);
  const paceMsg = pct >= 100 ? null
    : !isToday ? null
    : new Date().getHours() < 7 ? 'Morning is a good time for the first glass.'
    : gap > goal * 0.06 ? `About ${fmt(Math.round(gap / 50) * 50)} ml behind pace. A glass now catches you up.`
    : gap < -goal * 0.06 ? 'Ahead of pace. Nicely done.'
    : 'Right on pace for the day.';
  const sorted = [...entries].sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));

  return (
    <section className="relative px-1 pt-1 pb-2 md:p-2">
      <style>{`
        @keyframes wvDrift { from { transform: translateX(0) } to { transform: translateX(-120px) } }
        @keyframes wvDriftB { from { transform: translateX(-120px) } to { transform: translateX(0) } }
        .wv-key { background: linear-gradient(180deg, rgba(255,255,255,0.075), rgba(255,255,255,0.02)); box-shadow: 0 8px 16px -6px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.09); }
        .wv-key:active { box-shadow: 0 3px 8px -4px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05); }
        .wv-ripple { transform-box: fill-box; transform-origin: center; animation: wvRipple 1.3s ease-out forwards; }
        @keyframes wvRipple { from { transform: scale(0.55); opacity: .7 } to { transform: scale(1.08); opacity: 0 } }
        .wv-bubble { animation: wvRise 5s ease-in infinite; opacity: 0; }
        @keyframes wvRise { 0% { transform: translateY(0); opacity: 0 } 15% { opacity: .5 } 100% { transform: translateY(-170px); opacity: 0 } }
        .wv-pitch { transform-origin: 0 0; animation: wvPitch var(--pd) both; }
        @keyframes wvPitch {
          0% { transform: translate(52px,-14px) rotate(10deg) scale(.9); opacity: 0; animation-timing-function: cubic-bezier(.2,1.25,.35,1); }
          15% { transform: translate(0,0) rotate(-64deg) scale(1); opacity: 1; }
          80% { transform: translate(0,0) rotate(-68deg) scale(1); opacity: 1; animation-timing-function: cubic-bezier(.5,0,.8,.4); }
          100% { transform: translate(58px,-20px) rotate(8deg) scale(.92); opacity: 0; }
        }
        .wv-stream { stroke-dasharray: 100 100; stroke-dashoffset: 100; animation: wvStream var(--pd) cubic-bezier(.4,0,.2,1) both; }
        @keyframes wvStream { 0%,13% { stroke-dashoffset: 100; opacity: 1 } 24% { stroke-dashoffset: 0 } 74% { stroke-dashoffset: 0 } 92%,100% { stroke-dashoffset: -100; opacity: 1 } }
        .wv-drop { opacity: 0; animation: wvDrop 0.7s cubic-bezier(.2,.7,.4,1) both; }
        @keyframes wvDrop { 0% { transform: translate(0,0); opacity: 0 } 12% { opacity: .95 } 55% { transform: translate(var(--dx), var(--dy)); opacity: .9 } 100% { transform: translate(calc(var(--dx) * 1.55), 6px); opacity: 0 } }
        .wv-foam { transform-box: fill-box; transform-origin: center; opacity: 0; animation: wvFoam var(--pd) ease-out both; }
        @keyframes wvFoam { 0%,18% { opacity: 0; transform: scale(.3) } 30% { opacity: .55; transform: scale(1) } 80% { opacity: .35; transform: scale(1.15) } 100% { opacity: 0; transform: scale(1.3) } }
        .wv-breathe { animation: wvBreathe 6s ease-in-out infinite; }
        @keyframes wvBreathe { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
        .wv-caustic-a { animation: wvCa 7s ease-in-out infinite alternate; }
        .wv-caustic-b { animation: wvCa 9s ease-in-out -3s infinite alternate-reverse; }
        @keyframes wvCa { from { transform: translate(-14px, 6px) } to { transform: translate(18px, -8px) } }
        .wv-spark { animation: wvSpark 3.4s ease-in-out infinite; opacity: 0; }
        @keyframes wvSpark { 0%,100% { opacity: 0; transform: scale(.4) } 50% { opacity: .95; transform: scale(1.5) } }
        .wv-wave { animation: wvDrift 3.2s linear infinite; will-change: transform; }
        .wv-wave-back { animation: wvDriftB 4.6s linear infinite; will-change: transform; }
        @media (prefers-reduced-motion: reduce) { .wv-wave, .wv-wave-back, .wv-bubble, .wv-ripple, .wv-breathe, .wv-caustic-a, .wv-caustic-b, .wv-spark, .wv-sweep, .wv-pitch, .wv-stream, .wv-drop, .wv-foam { animation: none; } }
      `}</style>
      
      {streak > 0 && (
        <div className="relative flex justify-end mb-2">
          <span className="px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-[11px] font-semibold text-zinc-300 tabular-nums">
            {streak} day{streak > 1 ? 's' : ''} on goal
          </span>
        </div>
      )}

      <div className="relative">
        <Vessel pct={pct} goal={goal} pulse={pulse} pour={pour} onToggleGoal={() => { setEditGoal((v) => !v); setGoalInput(goal); }} />
        <p className="text-center mt-1 text-[13px] text-zinc-300 tabular-nums">
          <span className="text-[#8fd3da] font-semibold">{Math.round(pct)}%</span>
          <span className="text-zinc-500"> · </span>
          {remaining > 0 ? `${fmt(remaining)} ml to go` : `${fmt(total - goal)} ml over goal`}
        </p>
        {editGoal && (
          <div className="mt-3 flex items-center justify-center gap-2">
            <input type="number" inputMode="numeric" value={goalInput} onChange={(e) => setGoalInput(e.target.value)}
              className="w-24 px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-sm text-white tabular-nums" />
            <button type="button" onClick={saveGoal} className="px-3 py-1.5 rounded-lg bg-[#8fd3da] text-zinc-950 text-xs font-semibold cursor-pointer">Save goal</button>
          </div>
        )}
      </div>

      {paceMsg && <p className="relative mt-3 text-center text-[12px] leading-snug text-[#b9dde1]/80">{paceMsg}</p>}

      <div className="relative mt-5 grid grid-cols-4 gap-2.5">
        {QUICK.map((ml) => (
          <button key={ml} type="button" onClick={() => add(ml)}
            className="wv-key h-14 rounded-2xl cursor-pointer flex flex-col items-center justify-center active:translate-y-[2px] transition-transform">
            <span className="font-display text-[22px] font-extrabold leading-none tabular-nums text-white wv-keynum" style={{ textShadow: '0 1px 0 rgba(255,255,255,0.25), 0 3px 0 rgba(10,60,75,0.9), 0 6px 14px rgba(0,0,0,0.55)' }}>{ml}</span>
            <span className="mt-1 text-[9px] uppercase tracking-[0.16em] text-[#8fd3da]/70">ml</span>
          </button>
        ))}
      </div>

      <div className="relative mt-2 flex gap-2">
        <button type="button" onClick={() => { triggerHaptic('light'); setShowCustom((v) => !v); }}
          className="flex-1 py-2.5 rounded-2xl border border-white/[0.08] text-xs font-medium text-zinc-300 hover:bg-white/[0.04] cursor-pointer">
          Custom amount
        </button>
        {sorted.length > 0 && (
          <button type="button" onClick={() => setShowLog((v) => !v)}
            className="flex-1 py-2.5 rounded-2xl border border-white/[0.08] text-xs font-medium text-zinc-300 hover:bg-white/[0.04] cursor-pointer">
            {showLog ? 'Hide' : 'Today'} · {sorted.length} {sorted.length === 1 ? 'entry' : 'entries'}
          </button>
        )}
      </div>

      {showCustom && (
        <div className="relative mt-3 flex items-center gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/[0.07]">
          <button type="button" aria-label="Less" onClick={() => setCustomMl((v) => Math.max(50, v - 50))} className="w-9 h-9 rounded-xl bg-white/[0.07] text-white text-lg cursor-pointer">−</button>
          <div className="flex-1 text-center"><span className="font-display text-xl font-semibold text-white tabular-nums">{customMl}</span><span className="text-xs text-zinc-500 ml-1">ml</span></div>
          <button type="button" aria-label="More" onClick={() => setCustomMl((v) => Math.min(2000, v + 50))} className="w-9 h-9 rounded-xl bg-white/[0.07] text-white cursor-pointer flex items-center justify-center"><svg viewBox="0 0 10 10" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><path d="M5 1v8M1 5h8" /></svg></button>
          <button type="button" onClick={() => add(customMl)} className="px-4 py-2 rounded-xl bg-[#8fd3da] text-zinc-950 text-sm font-semibold cursor-pointer">Add</button>
        </div>
      )}

      {showLog && (
        <ul className="relative mt-3 divide-y divide-white/[0.05] rounded-2xl border border-white/[0.06] bg-white/[0.02]">
          {sorted.map((e) => (
            <li key={e.id} className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-sm text-white tabular-nums">{e.volume_ml} ml</span>
              <span className="flex items-center gap-3">
                <span className="text-[11px] text-zinc-500">{e.timestamp ? new Date(e.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}</span>
                <button type="button" onClick={() => remove(e.id)} className="text-[11px] text-rose-300/80 hover:text-rose-300 cursor-pointer">Remove</button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {toast && (
        <div className="relative mt-3 flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#58b7c6]/10 border border-[#8fd3da]/20 text-xs text-cyan-50">
          <span>Added {toast.ml} ml</span>
          <button type="button" onClick={undoLast} className="font-semibold text-[#8fd3da] cursor-pointer">Undo</button>
        </div>
      )}
    </section>
  );
}

export default React.memo(WaterLlamaVessel);
