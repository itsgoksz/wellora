// Shared motion source for the dashboard visuals: device tilt (parallax, water slosh) and a walking detector.
// One set of sensor listeners serves every subscriber; nothing runs while nobody is subscribed.
// Falls back to the mouse on desktop. Honours "reduce motion".

const subs = new Set();
const walkSubs = new Set();
const state = { x: 0, y: 0, roll: 0, shake: 0, walking: false };
const base = { g: null, b: null };
let attached = false;
let walkUntil = 0;
let walkTimer = null;
let gEst = 9.81;
let lastPeak = 0;
let peaks = [];
let permissionAsked = false;
let sensorSeen = false;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function emit() { subs.forEach((fn) => fn(state)); }

function setWalking(v) {
  if (state.walking === v) return;
  state.walking = v;
  walkSubs.forEach((fn) => fn(v));
}

function onOrientation(e) {
  if (e.gamma == null || e.beta == null) return;
  sensorSeen = true;
  // Slow baseline: the figure re-centres while the phone is held still, so only real movement shows.
  base.g = base.g == null ? e.gamma : base.g + (e.gamma - base.g) * 0.012;
  base.b = base.b == null ? e.beta : base.b + (e.beta - base.b) * 0.012;
  const dg = e.gamma - base.g;
  const db = e.beta - base.b;
  state.x = clamp(dg / 28, -1, 1);
  state.y = clamp(db / 28, -1, 1);
  state.roll = clamp(dg, -28, 28);
  emit();
}

function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x == null) return;
  const mag = Math.hypot(a.x, a.y, a.z);
  gEst += (mag - gEst) * 0.08;
  const d = mag - gEst;
  state.shake = clamp(Math.abs(d) / 12, 0, 1);
  const now = performance.now();
  if (d > 1.3 && now - lastPeak > 280) {
    lastPeak = now;
    peaks.push(now);
    peaks = peaks.filter((t) => now - t < 3200);
    // Starts on the second step of a steady walking cadence (330-950 ms apart). Once walking, ANY further step within
    // 1.5 s keeps it going, so a missed or weak step in a long walk does not drop the animation. It stops about
    // 1.6 s after the last step.
    const gap = peaks.length >= 2 ? peaks[peaks.length - 1] - peaks[peaks.length - 2] : Infinity;
    const steady = gap > 330 && gap < 950;
    if (steady || (state.walking && gap < 1500)) {
      walkUntil = now + 1600;
      setWalking(true);
      clearTimeout(walkTimer);
      walkTimer = setTimeout(() => { if (performance.now() >= walkUntil) setWalking(false); }, 1650);
    }
  }
}

function onMouse(e) {
  if (e.pointerType !== 'mouse' || sensorSeen) return;
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  state.x = clamp((e.clientX / w - 0.5) * 2, -1, 1);
  state.y = clamp((e.clientY / h - 0.5) * 2, -1, 1);
  state.roll = state.x * 10;
  emit();
}

function attach() {
  if (attached || reduced() || typeof window === 'undefined') return;
  attached = true;
  window.addEventListener('deviceorientation', onOrientation, true);
  window.addEventListener('devicemotion', onMotion, true);
  window.addEventListener('pointermove', onMouse, { passive: true });
  // iOS only releases motion data after a permission prompt that must come from a tap.
  const DM = window.DeviceMotionEvent;
  if (DM && typeof DM.requestPermission === 'function' && !permissionAsked) {
    const ask = async () => {
      window.removeEventListener('pointerup', ask, true);
      permissionAsked = true;
      try { await DM.requestPermission(); } catch { /* denied: the figure just stays still */ }
    };
    window.addEventListener('pointerup', ask, true);
  }
}

function detach() {
  if (!attached) return;
  attached = false;
  window.removeEventListener('deviceorientation', onOrientation, true);
  window.removeEventListener('devicemotion', onMotion, true);
  window.removeEventListener('pointermove', onMouse);
}

/** Calls fn(state) on every tilt change. Returns an unsubscribe function. */
export function subscribeTilt(fn) {
  subs.add(fn);
  attach();
  return () => { subs.delete(fn); if (!subs.size && !walkSubs.size) detach(); };
}

/** Calls fn(isWalking) when the phone detects walking. */
export function subscribeWalking(fn) {
  walkSubs.add(fn);
  attach();
  fn(state.walking);
  return () => { walkSubs.delete(fn); if (!subs.size && !walkSubs.size) detach(); };
}
