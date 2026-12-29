import React, { useEffect, useId, useRef, useState } from 'react';
import { subscribeTilt, subscribeWalking } from '../utils/tilt';
import { motion } from 'framer-motion';
import MacroSheet from './MacroSheet';
import { triggerHaptic } from '../utils/haptics';
import { ChevronRight, Target } from 'lucide-react';
import { useStore } from '../store/useStore';
import { ARM, HEAD, LEG, MIRROR, TORSO, mirrorD } from '../utils/bodyShapes';

// Seamless wave: period 40, 6 periods wide, drifts exactly one period per loop.
function wave(amp) {
  let d = `M0 0q10 ${-amp} 20 0`;
  for (let i = 0; i < 11; i += 1) d += 't20 0';
  return `${d}V260H0Z`;
}

/** Calorie budget as a body-shaped fuel tank: the figure fills as you eat; past budget it runs ember-red. */
export default function CalorieDial({ eaten, goal, burn = 0, credit = 0, count, period, pace, deficit, deltaLabel, goalKg, onOpenPlan, protein = 0, carbs = 0, fats = 0, proteinGoal = 0, carbsGoal = 0, fatsGoal = 0, steps = 0, meals = [], figureOnly = false }) {
  const uid = useId().replace(/:/g, '');
  // on its own the figure always wears its night colours, which keep the organs bright on either theme
  const light = useStore((st) => st.theme) === 'light' && !figureOnly;
  const W = light ? '70,52,130' : '255,255,255';
  const WH = light ? '#5b46a8' : '#fff';
  const WS = light ? '#cfc6f7' : '#fff';
  const [on, setOn] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id); }, []);

  // Walking: only while the phone's own motion sensor sees a steady walking rhythm with the app open.
  // (A step count that rises after a watch sync says nothing about what you are doing right now.)
  const [walking, setSensorWalk] = useState(false);
  useEffect(() => (figureOnly ? undefined : subscribeWalking(setSensorWalk)), [figureOnly]);

  // Tilt parallax: the figure turns a few degrees and its layers slide at different depths.
  const svgRef = useRef(null);
  const layers = useRef({});
  useEffect(() => {
    if (figureOnly) return undefined;
    let cx = 0; let cy = 0; let tx = 0; let ty = 0; let raf = 0;
    const apply = () => {
      const el = svgRef.current; if (!el) return;
      el.style.transform = `perspective(620px) rotateY(${(cx * 11).toFixed(2)}deg) rotateX(${(-cy * 8).toFixed(2)}deg)`;
      const L = layers.current;
      if (L.aura) L.aura.style.transform = `translate(${(-cx * 7).toFixed(2)}px, ${(-cy * 5).toFixed(2)}px)`;
      if (L.ruler) L.ruler.style.transform = `translate(${(cx * 2.5).toFixed(2)}px, ${(cy * 2).toFixed(2)}px)`;
      if (L.spec) L.spec.style.transform = `translate(${(cx * 5).toFixed(2)}px, ${(cy * 3).toFixed(2)}px)`;
      if (L.organs2) L.organs2.style.transform = `translate(${(-cx * 2).toFixed(2)}px, ${(-cy * 1.5).toFixed(2)}px)`;
      if (L.organs) L.organs.style.transform = `translate(${(-cx * 2).toFixed(2)}px, ${(-cy * 1.5).toFixed(2)}px)`;
    };
    const step = () => {
      cx += (tx - cx) * 0.1; cy += (ty - cy) * 0.1; apply();
      raf = (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) ? requestAnimationFrame(step) : 0;
    };
    const unsub = subscribeTilt((st) => { tx = st.x; ty = st.y; if (!raf) raf = requestAnimationFrame(step); });
    return () => { unsub(); cancelAnimationFrame(raf); };
  }, [figureOnly]);

  // Tap an organ (or a macro) to see what it stands for and which meals fed it.
  const [sel, setSel] = useState(null);
  const [hinted, setHinted] = useState(() => { try { return localStorage.getItem('wellora_organ_hint') === '1'; } catch { return true; } });
  const pick = (k) => {
    triggerHaptic('light');
    setSel((cur) => (cur === k ? null : k));
    if (!hinted) { setHinted(true); try { localStorage.setItem('wellora_organ_hint', '1'); } catch { /* ignore */ } }
  };
  const dim = (k, base) => (sel ? (sel === k ? Math.max(base, 0.7) : base * 0.28) : base);

  const pr = (v, g) => (g > 0 ? Math.min(1.1, v / g) : 0);
  const pP = pr(protein, proteinGoal); const pC = pr(carbs, carbsGoal); const pF = pr(fats, fatsGoal);

  const left = goal - eaten + credit;
  const over = left < 0;
  const frac = Math.min(1, eaten / (goal + credit || 1));
  const pct = Math.round((eaten / (goal || 1)) * 100);
  const f = (n) => Math.round(n).toLocaleString('en-US');
  const level = on ? 206 - 200 * frac : 206;
  const [c0, c1] = light ? (over ? ['#ffb8ac', '#e8606c'] : ['#fbeed8', '#e9bd7c']) : over ? ['#ffd2cc', '#d98a94'] : ['#f1ecff', '#a79ed2'];

  const shapes = (extra = {}) => (
    <>
      <path d={HEAD} {...extra} />
      <path d="M45.4 24.5L54.6 24.5L55.4 32.5Q50 35 44.6 32.5Z" {...extra} />
      <path d="M40.6 11.6Q37.6 11.8 38 15.6Q38.4 19 41.2 19.2Z" {...extra} />
      <path d="M59.4 11.6Q62.4 11.8 62 15.6Q61.6 19 58.8 19.2Z" {...extra} />
      <path d={TORSO} {...extra} />
      <path d={ARM} className="ct-arB" {...extra} />
      <path d={mirrorD(ARM)} className="ct-arA" {...extra} />
      <path d={LEG} className="ct-lgA" {...extra} />
      <path d={mirrorD(LEG)} className="ct-lgB" {...extra} />
    </>
  );

  const organEls = (kind, x = {}) => {
    if (kind === 'carbs') return (<><ellipse cx="50" cy="12.5" rx="7.6" ry="6" {...x} /><path d="M42 80Q41 91 47 97Q50 99.4 53 97Q59 91 58 80Q50 75.5 42 80Z" {...x} /></>);
    if (kind === 'fat') return (<><path d="M54.6 58.4C52.4 55.8 56 52.8 57.6 55.2C59.4 52.8 63.4 55.8 60.8 58.8L57.6 63.4Z" {...x} /><path d="M36 67Q43 63.6 49.6 66L49 76Q43 79 37.6 75.6Q35.4 71.4 36 67Z" {...x} /><path d="M37 100Q50 108.6 63 100Q65.6 106 61 110.6Q50 115 39 110.6Q34.4 106 37 100Z" {...x} /></>);
    return [null, MIRROR].map((tf, i) => (
      <g key={i} transform={tf || undefined}>
        <path d="M33.6 45Q42 42 49 47L49 57Q41 61 33.2 54Z" {...x} /><ellipse cx="26.6" cy="47" rx="4.6" ry="6.4" {...x} />
        <ellipse cx="23.2" cy="64" rx="3.6" ry="10" transform="rotate(8 23.2 64)" {...x} /><ellipse cx="41.6" cy="132" rx="6.6" ry="22" {...x} /><ellipse cx="42.6" cy="182" rx="3.9" ry="13" {...x} />
      </g>
    ));
  };
  const MACRO = { protein: { color: '#8750f2' }, carbs: { color: '#e8783a' }, fat: { color: '#b41f45' } };
  const totals = { protein: { v: protein, g: proteinGoal }, carbs: { v: carbs, g: carbsGoal }, fat: { v: fats, g: fatsGoal } };

  const figure = (
        <svg ref={svgRef} viewBox={figureOnly ? '28 -2 104 218' : '0 0 136 214'} className={`${figureOnly ? 'w-[145px] h-[304px]' : 'w-[136px] h-[215px]'} shrink-0 overflow-visible ${walking ? 'ct-walk' : ''}`} style={{ willChange: 'transform' }}>
          <style>{`@keyframes ctA{to{transform:translateX(-40px)}}@keyframes ctB{to{transform:translateX(40px)}}@keyframes ctS{0%{transform:translateY(0);opacity:0}20%{opacity:.8}100%{transform:translateY(-80px);opacity:0}}@keyframes ctCore{0%,100%{transform:scale(.92);opacity:.75}50%{transform:scale(1.08);opacity:1}}@keyframes ctPing{0%{transform:scale(.3);opacity:.7}100%{transform:scale(2.6);opacity:0}}@keyframes ctNode{0%,100%{opacity:.35}50%{opacity:1}}@keyframes ctAura{0%,100%{opacity:.8}50%{opacity:1}}.ct-core{transform-box:fill-box;transform-origin:center;animation:ctCore 3.2s ease-in-out infinite}.ct-ping{transform-box:fill-box;transform-origin:center;animation:ctPing 3.2s ease-out infinite}.ct-node{animation:ctNode 3.6s ease-in-out infinite}.ct-aura{animation:ctAura 6s ease-in-out infinite}.ct-walk .ct-lgA,.ct-walk .ct-arA{animation:ctStep 1.1s ease-in-out infinite}.ct-walk .ct-lgB,.ct-walk .ct-arB{animation:ctStep 1.1s ease-in-out -0.55s infinite}.ct-lgA{transform-origin:41.5px 106px}.ct-lgB{transform-origin:58.5px 106px}.ct-arB{transform-origin:28px 42px}.ct-arA{transform-origin:72px 42px}@keyframes ctStep{0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-3px) scaleY(.95)}}.ct-walk .ct-bodyg{animation:ctBob 1.1s ease-in-out infinite}.ct-bodyg{transform-origin:80px 110px}@keyframes ctBob{0%,100%{transform:translateY(0) rotate(-.9deg)}25%,75%{transform:translateY(-1.5px) rotate(0)}50%{transform:translateY(0) rotate(.9deg)}}@keyframes ctBeat{0%,100%{transform:scale(1)}12%{transform:scale(1.16)}24%{transform:scale(1.02)}36%{transform:scale(1.11)}55%{transform:scale(1)}}@keyframes ctBreath{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}.ct-heart{transform-box:fill-box;transform-origin:center;animation:ctBeat 1.05s ease-in-out infinite}.ct-lung{transform-box:fill-box;transform-origin:center;animation:ctBreath 4.6s ease-in-out infinite}.ct-flow{stroke-dasharray:1.4 5;animation:ctFlow 2.4s linear infinite}@keyframes ctFlow{to{stroke-dashoffset:-19.2}}.ct-selring{animation:ctSel 1.6s ease-in-out infinite}@keyframes ctSel{0%,100%{opacity:.5}50%{opacity:1}}.ct-spark{animation:ctS 4.5s ease-in infinite;opacity:0}@media (prefers-reduced-motion:reduce){.ct-spark,.ct-core,.ct-ping,.ct-node,.ct-aura,.ct-heart,.ct-lung,.ct-selring,.ct-flow,.ct-lgA,.ct-lgB,.ct-arA,.ct-arB,.ct-bodyg{animation:none!important}}`}</style>
          <defs>
            <clipPath id={`b${uid}`}>{shapes()}</clipPath>
            <linearGradient id={`f${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c0} /><stop offset="1" stopColor={c1} /></linearGradient>
            <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={WS} stopOpacity="0.2" /><stop offset="0.3" stopColor={WS} stopOpacity="0.04" /><stop offset="0.75" stopColor={WS} stopOpacity="0.02" /><stop offset="1" stopColor={WS} stopOpacity="0.14" /></linearGradient>
            <linearGradient id={`s${uid}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0a0610" stopOpacity={light ? 0.16 : 0.55} /><stop offset="0.3" stopColor="#0a0610" stopOpacity="0" /><stop offset="0.7" stopColor="#0a0610" stopOpacity="0" /><stop offset="1" stopColor="#0a0610" stopOpacity={light ? 0.16 : 0.55} /></linearGradient>
            <radialGradient id={`k${uid}`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor={WS} stopOpacity="0.9" /><stop offset="0.4" stopColor={c0} stopOpacity="0.5" /><stop offset="1" stopColor={c1} stopOpacity="0" /></radialGradient>
            <linearGradient id={`v${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={WS} stopOpacity="0.13" /><stop offset="0.35" stopColor={WS} stopOpacity="0.03" /><stop offset="1" stopColor={WS} stopOpacity="0.07" /></linearGradient>
            <linearGradient id={`r${uid}`} gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="86" y2="0"><stop offset="0" stopColor="#ffd9a0" stopOpacity="0.85" /><stop offset="0.3" stopColor={WS} stopOpacity="0.4" /><stop offset="0.7" stopColor={WS} stopOpacity="0.4" /><stop offset="1" stopColor="#b9a4ff" stopOpacity="0.85" /></linearGradient>
            <radialGradient id={`h${uid}`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor={c1} stopOpacity="0.4" /><stop offset="1" stopColor={c1} stopOpacity="0" /></radialGradient>
            <pattern id={`fib${uid}`} width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(62)"><path d="M0 0V2.2" stroke="#2a1055" strokeOpacity="0.55" strokeWidth="0.5" /></pattern>
            <pattern id={`p${uid}`} width="6" height="6" patternUnits="userSpaceOnUse"><path d="M6 0H0V6" fill="none" stroke={WH} strokeOpacity="0.07" strokeWidth="0.5" /></pattern>
            <filter id={`o${uid}`} x="-20%" y="-10%" width="140%" height="120%"><feGaussianBlur stdDeviation="0.9" /></filter>
            <filter id={`n${uid}`} x="-30%" y="-10%" width="160%" height="120%"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          {/* aura */}
          <g ref={(n) => { layers.current.aura = n; }}><g className="ct-aura"><ellipse cx="80" cy="104" rx="52" ry="108" fill={`url(#h${uid})`} opacity={0.16 + frac * 0.24} style={{ transition: 'opacity 1.2s' }} /></g></g>
          <ellipse cx="80" cy="209" rx="40" ry="5" fill={`url(#h${uid})`} opacity={0.3 + frac * 0.7} style={{ transition: 'opacity 1.2s' }} />
          {/* fuel gauge ruler, E to F */}
          {!figureOnly && <g ref={(n) => { layers.current.ruler = n; }}>
          {Array.from({ length: 21 }).map((_, i) => {
            const y = 206 - i * 10;
            const big = i % 5 === 0;
            const lab = i === 0 ? '0' : i === 20 ? f(goal + credit) : i === 10 ? f((goal + credit) / 2) : null;
            return (
              <g key={i}>
                <line x1={big ? 6 : 12} x2="19" y1={y} y2={y} stroke={`rgba(${W},0.3)`} strokeOpacity={big ? 1 : 0.55} strokeWidth={big ? 1.4 : 0.8} strokeLinecap="round" />
                {lab && <text x="4" y={y - 3} fontSize="6.5" fill={`rgba(${W},0.38)`} className="tabular-nums">{lab}</text>}
              </g>
            );
          })}
          </g>}
          <g className="ct-bodyg"><g transform="translate(30 0)">
            <g fill={`rgba(${W},0.05)`} stroke={c0} strokeOpacity="0.5" strokeWidth="1.3" filter={figureOnly ? undefined : `url(#n${uid})`}>{shapes()}</g>
            <g fill={`url(#p${uid})`}>{shapes()}</g>
            <g fill="#150f1d" opacity="0.85">{shapes()}</g>
            <g clipPath={`url(#b${uid})`}>
              <g style={{ transform: `translateY(${level}px)`, transition: 'transform 1.6s cubic-bezier(.16,1,.3,1)', opacity: 0.62 }}>
                <g transform="translate(-40 0)"><path d={wave(2.6)} fill="#ffe2b0" opacity=".3" style={{ animation: 'ctB 4.2s linear infinite' }} /></g>
                <path d={wave(2.2)} fill={`url(#f${uid})`} style={{ animation: 'ctA 3.2s linear infinite' }} />
              </g>
              {[38, 46, 54, 62, 44, 56, 41, 59].map((x, i) => (
                <circle key={i} className="ct-spark" cx={x} cy={196 - (i % 4) * 18} r={0.9 + (i % 3) * 0.5} fill="#fff4dc" style={{ animationDelay: `${i * 0.7}s` }} />
              ))}
              <ellipse cx="50" cy="72" rx="15" ry="22" fill={`url(#k${uid})`} opacity={0.15 + frac * 0.7} />
              <circle className="ct-core" cx="57.2" cy="58.6" r="4.2" fill={`url(#k${uid})`} />
              <rect x="0" y="0" width="100" height="210" fill={`url(#s${uid})`} />
            </g>
            {/* metabolic organs: each lights up with the macro it stands for (protein: muscle, carbs: brain + gut, fats: heart) */}
            <g ref={(n) => { layers.current.organs = n; }} clipPath={`url(#b${uid})`} stroke="rgba(10,6,18,0.5)" strokeWidth="0.5">
              <g style={{ opacity: dim('carbs', 0.14 + 0.86 * Math.min(1, pC)), transition: 'opacity .5s' }}>
                <ellipse cx="50" cy="12.5" rx="7.6" ry="6" fill="#e8783a" />
                <path d="M42 80Q41 91 47 97Q50 99.4 53 97Q59 91 58 80Q50 75.5 42 80Z" fill="#e8783a" />
              </g>
              <g style={{ opacity: dim('protein', 0.14 + 0.86 * Math.min(1, pP)), transition: 'opacity .5s' }} fill="#8750f2">
                {[null, MIRROR].map((tf, i) => (
                  <g key={i} transform={tf || undefined}>
                    <path d="M33.6 45Q42 42 49 47L49 57Q41 61 33.2 54Z" />
                    <ellipse cx="26.6" cy="47" rx="4.6" ry="6.4" />
                    <ellipse cx="23.2" cy="64" rx="3.6" ry="10" transform="rotate(8 23.2 64)" />
                    <ellipse cx="41.6" cy="132" rx="6.6" ry="22" />
                    <ellipse cx="42.6" cy="182" rx="3.9" ry="13" />
                  </g>
                ))}
              </g>
              <g style={{ opacity: dim('fat', 0.14 + 0.86 * Math.min(1, pF)), transition: 'opacity .5s' }}>
                <path className="ct-heart" d="M54.6 58.4C52.4 55.8 56 52.8 57.6 55.2C59.4 52.8 63.4 55.8 60.8 58.8L57.6 63.4Z" fill="#b41f45" />
                {/* liver */}
                <path d="M36 67Q43 63.6 49.6 66L49 76Q43 79 37.6 75.6Q35.4 71.4 36 67Z" fill="#b41f45" fillOpacity="0.85" />
                {/* visceral fat around the waist */}
                <path d="M37 100Q50 108.6 63 100Q65.6 106 61 110.6Q50 115 39 110.6Q34.4 106 37 100Z" fill="#b41f45" fillOpacity="0.6" />
                {/* subcutaneous layer: a soft glow just under the skin */}
                <g fill="none" stroke="#b41f45" strokeWidth="3.4" strokeOpacity="0.5" strokeLinejoin="round">{shapes()}</g>
                {/* nerve sheaths (myelin is fat): spine, arms, legs */}
                <g fill="none" stroke="#b41f45" strokeWidth="0.8" strokeLinecap="round" strokeOpacity="0.9">
                  <path d="M50 26V106" />
                  {[null, MIRROR].map((tf, i) => (
                    <g key={i} transform={tf || undefined}>
                      <path d="M50 42Q40 40.6 31 42Q26 52 23.4 70Q21.4 86 19.4 100" />
                      <path d="M47 106Q44 140 42.6 188" />
                    </g>
                  ))}
                </g>
              </g>
              <g fill="#9fd8ff" opacity="0.16">
                <path className="ct-lung" d="M44.6 45Q38.4 47 38 58Q38 66 43.4 66Q47.4 64 47.8 54Q47.8 47.4 44.6 45Z" />
                <path className="ct-lung" style={{ animationDelay: '-.3s' }} d="M55.4 45Q61.6 47 62 58Q62 66 56.6 66Q52.6 64 52.2 54Q52.2 47.4 55.4 45Z" />
              </g>
            </g>
            {/* anatomy detail: skeleton, blood flow, airways, kidneys, muscle fibres */}
            <g clipPath={`url(#b${uid})`} style={{ pointerEvents: 'none' }}>
              <g fill="none" stroke={WH} strokeOpacity="0.2" strokeWidth="0.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M50 33V104" strokeOpacity="0.14" />
                {Array.from({ length: 15 }).map((_, i) => <circle key={i} cx="50" cy={36 + i * 4.6} r={1.05 - i * 0.012} strokeOpacity="0.26" />)}
                <path d="M50 44.4V62" strokeWidth="1.1" strokeOpacity="0.2" />
                {[null, MIRROR].map((tf, i) => (
                  <g key={i} transform={tf || undefined}>
                    <path d="M49 41.8Q40 39.6 31.4 42.8" />
                    {[47, 51.4, 55.8, 60.2, 64.6, 69].map((y, j) => <path key={j} d={`M49 ${y}Q41.6 ${y - 1.2} ${36.4 - j * 0.3} ${y + 7}`} strokeOpacity={0.24 - j * 0.02} />)}
                    <path d="M50 101Q42.4 98.6 35.6 103.6Q33.4 110 38 114.4Q44 112.4 47.4 117" />
                    <path d="M28.6 45.4Q25 56 23 69.4" /><path d="M23 70.4Q20.6 84 19 98" /><circle cx="22.8" cy="69.8" r="1.4" />
                    <path d="M17.4 103.4l-1.2 5.6M19 104.2l-.6 6.4M20.8 103.8l.2 6M22.4 102.6l1 5" strokeOpacity="0.16" />
                    <path d="M44.6 117V153" strokeWidth="1" /><circle cx="43.6" cy="156.4" r="2.6" /><path d="M43 160.6V198" />
                    <path d="M37.4 204.6l-.5 5.2M39.6 205l-.2 5.6M41.8 205l.1 5.6M44 204.8l.5 5.2M46.2 204.4l.9 4.8" strokeOpacity="0.14" />
                  </g>
                ))}
              </g>
              <g fill="none" strokeLinecap="round">
                <g stroke="#bfe6ff" strokeOpacity="0.32" strokeWidth="0.55"><path d="M50 36V47" /><path d="M50 47Q46.4 49 43.6 55M50 47Q53.6 49 56.4 55" /><path d="M45 52Q41 53.4 39.6 58M55 52Q59 53.4 60.4 58M43.8 56Q41.4 60 41.8 63M56.2 56Q58.6 60 58.2 63" strokeOpacity="0.22" /></g>
                <g stroke="#ff6f86" strokeOpacity="0.3" strokeWidth="0.6">
                  <path d="M56 63Q53 66 52.6 76Q52.2 90 51.6 100" /><path d="M51.6 100Q58 110 58.6 150Q59 176 58.2 198" /><path d="M51.6 100Q43 110 41.6 150Q41 176 41.8 198" />
                  <path d="M58 52Q67 44 73 46Q77 60 79 76Q80.6 90 81.6 101" /><path d="M42 52Q33 44 27 46Q23 60 21 76Q19.4 90 18.4 101" />
                </g>
                <g stroke="#6ba8ff" strokeOpacity="0.28" strokeWidth="0.5"><path d="M48.4 63Q47 76 47.8 100" /><path d="M47.8 100Q41 112 40 150Q39.6 176 40.4 198" /><path d="M52.2 100Q59 112 60 150Q60.4 176 59.6 198" /></g>
              </g>
              <g fill="#ff9a7a" fillOpacity="0.28" stroke="rgba(10,6,18,0.4)" strokeWidth="0.4">
                <path d="M38.4 79Q35.8 82 38.6 87Q41.6 86 41.4 82.4Q41 79.4 38.4 79Z" /><path d="M61.6 79Q64.2 82 61.4 87Q58.4 86 58.6 82.4Q59 79.4 61.6 79Z" />
              </g>
              <g fill="none" stroke="rgba(10,6,18,0.5)" strokeWidth="0.55" strokeLinecap="round"><path d="M44 83Q50 81 56 83Q58 87 53.4 88Q46 89 44.4 92Q44 96 49 96.4Q55 96.8 56.6 93" /></g>
              <g style={{ opacity: dim('protein', 0.14 + 0.5 * Math.min(1, pP)), mixBlendMode: 'multiply' }}>{organEls('protein', { fill: `url(#fib${uid})` })}</g>
            </g>
            {/* anatomy: soft inner lines, drawn for the left half and mirrored */}
            {[null, MIRROR].map((tf, i) => (
              <g key={i} transform={tf || undefined} fill="none" stroke={`rgba(${W},0.14)`} strokeWidth="0.7" strokeLinecap="round">
                <path d="M45.6 35Q40 35.6 33.6 40" />
                <path d="M33.4 53Q40 61 49.4 56.6" strokeOpacity="0.8" />
                <path d="M32.6 62.5l3 1.4M33.2 68.5l3 1.4M33.6 74.5l2.8 1.2" strokeOpacity="0.5" />
                <path d="M49.4 66H44.2M49.4 75H43.8M49.4 84H44.2" strokeOpacity="0.55" />
                <path d="M43.4 67Q42.6 80 44 94" strokeOpacity="0.4" />
                <path d="M36 106.5Q42.6 110.6 49.2 112" strokeOpacity="0.55" />
                <path d="M25 46Q28.2 50.4 29.6 57" strokeOpacity="0.55" />
                <path d="M22.4 73Q24.4 75 26.4 73" strokeOpacity="0.5" />
                <path d="M38.2 156.6Q42.8 159.4 47.2 156.6" strokeOpacity="0.6" />
                <path d="M39 168Q40.6 178 40 189" strokeOpacity="0.4" />
                <path d="M36.2 118Q43 126 47.6 134" strokeOpacity="0.28" />
                {/* jaw and neck */}
                <path d="M41 17.4Q43 23.4 47.2 24.6" strokeOpacity="0.3" />
                <path d="M46.6 25.6L47.4 32" strokeOpacity="0.3" />
                {/* collarbone and sternum notch, deltoid, bicep and forearm contours */}
                <path d="M49.2 39.4Q43 37.8 36 40.6" strokeOpacity="0.5" strokeWidth="0.8" />
                <path d="M31.4 44Q27.4 49 27 58" strokeOpacity="0.32" />
                <path d="M30 60Q26.6 62 25.6 66" strokeOpacity="0.3" />
                <path d="M21.4 76Q23.6 86 21.6 96" strokeOpacity="0.28" />
                {/* abs, pelvis and hip crease */}
                <path d="M49.2 97.4H45M49.2 101.8H44.2" strokeOpacity="0.4" />
                <path d="M38 112Q44 116 50 116.6" strokeOpacity="0.3" />
                {/* quad, kneecap, shin and ankle */}
                <path d="M39 124Q38.2 140 39.6 152" strokeOpacity="0.34" />
                <path d="M46 122Q46.6 138 46 150" strokeOpacity="0.26" />
                <path d="M36.6 163Q37.6 176 36.8 190" strokeOpacity="0.28" />
                <path d="M38.6 199.6Q42.6 201.6 46.6 199.6" strokeOpacity="0.4" />
                <g fill={`rgba(${W},0.4)`} stroke={`rgba(${W},0.22)`} strokeWidth="0.5">
                  <circle className="ct-node" cx="30.4" cy="41" r="0.9" /><circle cx="22.4" cy="74" r="0.9" /><circle cx="42.8" cy="157.6" r="0.9" /><circle cx="39.4" cy="107" r="0.9" />
                  <circle cx="30.4" cy="41" r="2.4" fill="none" /><circle cx="22.4" cy="74" r="2.4" fill="none" /><circle cx="42.8" cy="157.6" r="2.4" fill="none" /><circle cx="39.4" cy="107" r="2.4" fill="none" />
                  <circle className="ct-node" cx="19.6" cy="98.6" r="0.8" style={{ animationDelay: '-1.2s' }} /><circle cx="19.6" cy="98.6" r="2.1" fill="none" />
                  <circle className="ct-node" cx="42.6" cy="200.4" r="0.8" style={{ animationDelay: '-2.4s' }} /><circle cx="42.6" cy="200.4" r="2.1" fill="none" />
                </g>
              </g>
            ))}
            <path d="M50 38V104" stroke={`rgba(${W},0.12)`} strokeWidth="0.7" strokeDasharray="1.5 3" fill="none" />
            <circle cx="50" cy="92" r="1" fill="none" stroke={`rgba(${W},0.22)`} strokeWidth="0.6" />
            {/* glass edge + highlights */}
            <g fill={`url(#v${uid})`}>{shapes()}</g>
            <g fill={`url(#g${uid})`} stroke={`url(#r${uid})`} strokeWidth="1.1">{shapes()}</g>
            <g ref={(n) => { layers.current.spec = n; }}><g fill="none" stroke={WH} strokeLinecap="round">
              <path d="M36 41Q32.6 48 32.4 66" strokeOpacity="0.26" strokeWidth="2.2" />
              <path d="M38 120Q36.8 150 38.6 176" strokeOpacity="0.2" strokeWidth="2" />
              <path d="M23.6 52L21.6 72" strokeOpacity="0.18" strokeWidth="1.6" />
              <path d="M44.6 10Q46.4 6.6 50 6.2" strokeOpacity="0.32" strokeWidth="1.6" />
            </g></g>
            <g ref={(n) => { layers.current.organs2 = n; }}>
              {sel && <g key={sel} fill="none" stroke={MACRO[sel].color} strokeWidth="1.2" className="ct-selring" style={{ pointerEvents: 'none', filter: `drop-shadow(0 0 2.5px ${MACRO[sel].color})` }}>{organEls(sel)}</g>}
              {['protein', 'carbs', 'fat'].map((k) => (
                <g key={k} fill="transparent" stroke="transparent" strokeWidth="3.5" style={{ pointerEvents: 'all', cursor: 'pointer' }} onClick={() => pick(k)}>{organEls(k)}</g>
              ))}
            </g>
          </g></g>
          {!figureOnly && on && frac > 0 && <g style={{ transition: 'transform 1.6s cubic-bezier(.16,1,.3,1)', transform: `translateY(${level}px)` }}><path d="M20 0l7 -3.5v7Z" fill={c0} /><line x1="27" x2="112" y1="0" y2="0" stroke={c0} strokeOpacity="0.4" strokeDasharray="1.5 3" strokeWidth="0.8" /><rect x="112" y="-6" width="24" height="12" rx="6" fill="#120d1b" stroke={c0} strokeOpacity="0.6" strokeWidth="0.8" /><text x="124" y="2.6" textAnchor="middle" fontSize="6.8" fontWeight="700" fill={c0} className="tabular-nums">{Math.round(frac * 100)}%</text></g>}
        </svg>
  );
  if (figureOnly) return figure;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
      className="hero-card relative rounded-[28px] overflow-hidden border border-white/[0.08] shadow-2xl p-5 md:p-6"
      style={light ? { '--glass-tint': '124, 92, 210', background: 'radial-gradient(90% 55% at 100% 0%, rgba(139,92,246,0.10), transparent 65%), linear-gradient(165deg,#ffffff,#f1eefa)', boxShadow: '0 10px 30px -12px rgba(80,60,140,0.25)' } : { '--glass-tint': '124, 92, 210', background: 'linear-gradient(160deg, rgba(126,92,210,0.2), transparent 55%), linear-gradient(155deg, rgba(0,0,0,0.5), rgba(0,0,0,0.6) 50%, rgba(0,0,0,0.5)), linear-gradient(155deg, rgba(255,255,255,0.05), rgba(255,255,255,0.01) 50%, rgba(255,255,255,0.025))', border: 'none', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.10), inset 0 1.5px 0 rgba(255,255,255,0.32), inset 0 -1.5px 0 rgba(126,92,210,0.42), 0 24px 34px -26px rgba(0,0,0,0.95), 0 8px 16px -12px rgba(0,0,0,0.7)' }}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-200/70">Today's plan</h3>
          {period && <p className="mt-0.5 text-[11px] text-zinc-500">{period}</p>}
        </div>
        <span className="text-[11px] tabular-nums px-2 py-0.5 rounded-full border shrink-0" style={{ color: over ? (light ? '#b42318' : '#ffa0a0') : (light ? '#935a0c' : '#f6d9a8'), borderColor: over ? 'rgba(255,120,120,.3)' : 'rgba(240,190,120,.25)', background: over ? 'rgba(255,90,90,.08)' : 'rgba(240,170,80,.08)' }}>{pct}% used</span>
      </div>

      <div className="mt-4 flex items-center gap-5" ref={count?.ref}>
        {figure}

        <div className="flex-1 min-w-0 relative">
          <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">{over ? 'Over budget by' : 'Remaining'}</p>
          <p className="mt-1 font-display text-[44px] leading-none font-semibold tabular-nums" style={{ backgroundImage: over ? (light ? 'linear-gradient(180deg,#e0524a,#a3201f)' : 'linear-gradient(180deg,#ffd6d0,#ff8a8a)') : (light ? 'linear-gradient(180deg,#2a1f4a,#6a45d1)' : 'linear-gradient(180deg,#fff,#f6d9a8)'), WebkitBackgroundClip: 'text', color: 'transparent' }}>{f(Math.abs(left))}</p>
          <p className="mt-1 text-[11px] text-zinc-500">kcal</p>

          <dl className="mt-4 divide-y divide-white/[0.07] border-t border-white/[0.07]">
            {[['Eaten', f(eaten), light ? '#a8610b' : '#f6cd8a'], ['Budget', f(goal), light ? '#1b1630' : '#e7e5e4'], ...(credit > 0 ? [['Activity bonus', '+' + f(credit), light ? '#15803d' : '#8fd9b4']] : [])].map(([k, v, c]) => (
              <div key={k} className="flex items-center justify-between py-2">
                <dt className="text-[12px] text-zinc-500">{k}</dt>
                <dd className="text-[15px] font-semibold tabular-nums" style={{ color: c }}>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[['Protein', protein, proteinGoal, '#8750f2'], ['Carbs', carbs, carbsGoal, '#e8783a'], ['Fat', fats, fatsGoal, '#b41f45']].map(([k, v, g, c]) => (
              <button type="button" key={k} onClick={() => pick(k === 'Fat' ? 'fat' : k.toLowerCase())} className="min-w-0 text-left cursor-pointer active:scale-[0.97] transition-transform">
                <p className="text-[10px] uppercase tracking-[0.04em] text-zinc-500">{k}</p>
                <p className="mt-0.5 text-[12px] font-semibold tabular-nums whitespace-nowrap" style={{ color: c }}>{Math.round(v)}<span className="text-[10px] font-normal text-zinc-600">/{Math.round(g) || '-'}</span></p>
                <div className="mt-1.5 h-[3px] rounded-full bg-white/[0.07] overflow-hidden"><div className="h-full rounded-full" style={{ width: `${g > 0 ? Math.min(100, (v / g) * 100) : 0}%`, background: c, boxShadow: `0 0 8px ${c}`, transition: 'width 1.2s cubic-bezier(.16,1,.3,1)' }} /></div>
              </button>
            ))}
          </div>
          {!hinted && <p className="mt-2.5 text-[11px] text-violet-300/70">Tap an organ to see what fed it</p>}
          {steps > 0 && <p className="mt-2.5 text-[11px] text-zinc-500 tabular-nums flex items-center gap-1.5"><span className={`inline-block w-1.5 h-1.5 rounded-full ${walking ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'}`} />{f(steps)} steps{walking ? ' · on the move' : ''}</p>}
        </div>
      </div>

      <MacroSheet kind={sel} onKind={(k) => setSel(k)} onClose={() => setSel(null)} totals={totals} meals={meals} />

      {(deficit != null || goalKg != null) && (
        <button type="button" onClick={onOpenPlan}
          className="mt-4 w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.06] text-left cursor-pointer active:scale-[0.99] transition">
          <span className="flex items-center gap-2 text-[12px] text-zinc-400 min-w-0">
            <Target size={13} className="text-violet-300/70 shrink-0" />
            <span className="truncate">{pace ? `${pace} kg/wk` : 'Plan'}{deltaLabel ? ` · ${deltaLabel}` : deficit != null ? ` · ${deficit} kcal deficit` : ''}{goalKg != null ? ` · goal ${goalKg} kg` : ''}</span>
          </span>
          <ChevronRight size={14} className="text-zinc-600 shrink-0" />
        </button>
      )}
    </motion.div>
  );
}
