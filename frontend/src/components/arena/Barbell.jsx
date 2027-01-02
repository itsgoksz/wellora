import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

// Competition plate colours, heaviest nearest the middle: [light, body, shade, deep edge]
const PLATES = [
  { tones: ['#ff8a80', '#dc3038', '#971820', '#4d0a10'], h: 60 },
  { tones: ['#8cb6ff', '#2c63e6', '#173c9e', '#0b1d52'], h: 57 },
  { tones: ['#ffe79a', '#efb521', '#a97606', '#573a02'], h: 54 },
  { tones: ['#86e8b0', '#23995c', '#11603a', '#06301c'], h: 51 },
  { tones: ['#ffffff', '#d3d8e2', '#8d94a5', '#474c5a'], h: 48 },
  { tones: ['#c9b0ff', '#7c4be8', '#4c2a9e', '#251351'], h: 45 },
  { tones: ['#ffc38f', '#f07a26', '#a04a0e', '#522404'], h: 42 },
];

const CY = 70;
const FLOOR = CY + 61;
const STEP = 13; // room each plate takes on the sleeve
const T = 10.5; // its thickness
const LEFT = 122; // where the sleeves start
const RIGHT = 238;
const rx = (h) => h * 0.33; // seen a little from the right, so every disc is a narrow ellipse

/** One rubber plate: its thick rolled edge, then the face with a rim, a painted ring and a steel hub. */
function Plate({ id, i, x }) {
  const { h, tones } = PLATES[i];
  const r = rx(h);
  const f = x + T;
  const ring = (k, props) => <ellipse cx={f} cy={CY} rx={r * k} ry={h * k} {...props} />;
  return (
    <g>
      <path d={`M${x} ${CY - h}A${r} ${h} 0 0 0 ${x} ${CY + h}L${f} ${CY + h}A${r} ${h} 0 0 0 ${f} ${CY - h}Z`} fill={`url(#${id}edge${i})`} />
      {/* the groove around the edge */}
      <path d={`M${x + T * 0.45} ${CY - h}A${r} ${h} 0 0 0 ${x + T * 0.45} ${CY + h}`} fill="none" stroke={tones[3]} strokeOpacity="0.5" strokeWidth="1" />
      {ring(1, { fill: `url(#${id}face${i})` })}
      {ring(0.975, { fill: 'none', stroke: tones[0], strokeOpacity: 0.55, strokeWidth: 0.9 })}
      {ring(0.8, { fill: `url(#${id}dish${i})`, stroke: tones[3], strokeOpacity: 0.55, strokeWidth: 1 })}
      {ring(0.62, { fill: 'none', stroke: i === 4 ? '#5b6172' : '#fff', strokeOpacity: 0.6, strokeWidth: 1.3 })}
      {ring(0.34, { fill: `url(#${id}hub)`, stroke: '#20232b', strokeOpacity: 0.55, strokeWidth: 0.8 })}
      {ring(0.15, { fill: '#15171c' })}
      {/* light catching the upper face */}
      <path d={`M${f - r * 0.9} ${CY - h * 0.38}A${r * 0.95} ${h * 0.95} 0 0 1 ${f + r * 0.55} ${CY - h * 0.78}`} fill="none" stroke="#fff" strokeOpacity="0.42" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

/** The place a plate will take, as faint glass. */
function Slot({ i, x, ink }) {
  const { h } = PLATES[i];
  const f = x + T;
  return (
    <g fill={`rgba(${ink},0.035)`} stroke={`rgba(${ink},0.2)`} strokeWidth="0.9">
      <ellipse cx={f} cy={CY} rx={rx(h)} ry={h} strokeDasharray="3 3.5" />
    </g>
  );
}

/** The week as a loaded barbell: every gym day slides one more pair of plates on. */
export default function Barbell({ done, goal, light }) {
  const id = `bb${useId().replace(/\W/g, '')}`;
  const still = useReducedMotion();
  const slots = Math.min(7, Math.max(goal, done));
  const on = Math.min(7, done);
  const ink = light ? '70,52,130' : '255,255,255';
  const leftX = (i) => LEFT - (i + 1) * STEP;
  const rightX = (i) => RIGHT + i * STEP;
  const order = Array.from({ length: slots }, (_, i) => i);
  // it lands with a small bump, like a plate pushed home against the last one
  const slide = (i, side) => ({
    initial: still ? false : { x: side * 90, opacity: 0 },
    animate: { x: 0, opacity: 1 },
    transition: { x: { type: 'spring', stiffness: 210, damping: 17, delay: 0.15 + i * 0.11 }, opacity: { duration: 0.15, delay: 0.15 + i * 0.11 } },
  });
  const steel = `url(#${id}steel)`;
  const lastFace = on ? rightX(on - 1) + T : RIGHT;

  return (
    <svg viewBox="0 0 360 164" className="block w-full h-auto" role="img" aria-label={`${done} of ${goal} gym days this week`}>
      <defs>
        <linearGradient id={`${id}steel`} x1="0" y1="0" x2="0" y2="1">
          {(light ? [['0', '#8e94a6'], ['.22', '#f4f6fb'], ['.42', '#c3c8d6'], ['.7', '#767c90'], ['1', '#4e5366']] : [['0', '#5d6270'], ['.2', '#f2f4f8'], ['.4', '#a4a9b6'], ['.68', '#4a4e5b'], ['.9', '#272a33'], ['1', '#6a6f7d']]).map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
        </linearGradient>
        <radialGradient id={`${id}hub`} cx=".38" cy=".25" r=".9"><stop offset="0" stopColor="#fafbfd" /><stop offset=".45" stopColor="#a9aebb" /><stop offset="1" stopColor="#4b4f5c" /></radialGradient>
        {PLATES.slice(0, on).map(({ tones: [a, b, c, d] }, i) => [
          <linearGradient key={`e${i}`} id={`${id}edge${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={b} /><stop offset=".1" stopColor={a} /><stop offset=".3" stopColor={b} /><stop offset=".72" stopColor={c} /><stop offset="1" stopColor={d} /></linearGradient>,
          <linearGradient key={`f${i}`} id={`${id}face${i}`} x1=".15" y1="0" x2=".75" y2="1"><stop offset="0" stopColor={a} /><stop offset=".28" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>,
          <linearGradient key={`d${i}`} id={`${id}dish${i}`} x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stopColor={c} /><stop offset=".5" stopColor={b} /><stop offset="1" stopColor={b} /></linearGradient>,
        ])}
        <pattern id={`${id}knurl`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H3M0 0V3" stroke="#000" strokeOpacity=".38" strokeWidth=".8" /></pattern>
        <radialGradient id={`${id}shadow`}><stop offset="0" stopColor={light ? '#35205e' : '#000'} stopOpacity={light ? 0.34 : 0.9} /><stop offset="1" stopColor={light ? '#35205e' : '#000'} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}fade`} x1="0" y1={FLOOR} x2="0" y2={FLOOR + 32} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fff" stopOpacity={light ? 0.16 : 0.24} /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id={`${id}floor`} maskUnits="userSpaceOnUse" x="0" y={FLOOR} width="360" height="34"><rect x="0" y={FLOOR} width="360" height="34" fill={`url(#${id}fade)`} /></mask>
      </defs>

      <g id={`${id}all`}>
        {/* left sleeve, then its plates from the far end in */}
        <rect x="14" y={CY - 5} width={LEFT - 10} height="10" rx="2.5" fill={steel} />
        <ellipse cx="14.5" cy={CY} rx="1.8" ry="5" fill="#33363f" />
        {[...order].reverse().map((i) => (i < on
          ? <motion.g key={`l${i}`} {...slide(i, -1)}><Plate id={id} i={i} x={leftX(i)} /></motion.g>
          : <Slot key={`l${i}`} i={i} x={leftX(i)} ink={ink} />))}
        {/* collar, knurled shaft, collar */}
        <rect x={LEFT - 6} y={CY - 5} width="8" height="10" rx="2" fill={steel} />
        <rect x={LEFT} y={CY - 8.5} width="8" height="17" rx="3" fill={steel} />
        <rect x={LEFT + 7} y={CY - 3.6} width={RIGHT - LEFT - 14} height="7.2" fill={steel} />
        {[[LEFT + 13, 32], [RIGHT - 45, 32]].map(([x, w]) => <rect key={x} x={x} y={CY - 3.6} width={w} height="7.2" fill={`url(#${id}knurl)`} />)}
        <rect x={RIGHT - 9} y={CY - 8.5} width="8" height="17" rx="3" fill={steel} />
        {/* right side: the nearest plate is the last one on */}
        <rect x={RIGHT - 2} y={CY - 5} width={350 - RIGHT} height="10" rx="2.5" fill={steel} />
        {order.filter((i) => i < on).map((i) => <motion.g key={`r${i}`} {...slide(i, 1)}><Plate id={id} i={i} x={rightX(i)} /></motion.g>)}
        {on > 0 && <rect x={lastFace - 3.5} y={CY - 5} width={351.5 - lastFace} height="10" rx="2" fill={steel} />}
        <ellipse cx="347.5" cy={CY} rx="1.9" ry="5" fill="#d9dce4" stroke="#5a5f6e" strokeWidth=".6" />
        {order.filter((i) => i >= on).map((i) => <Slot key={`r${i}`} i={i} x={rightX(i)} ink={ink} />)}
      </g>

      {on > 0 && [LEFT - (on * STEP) / 2, RIGHT + (on * STEP) / 2].map((x) => <ellipse key={x} cx={x} cy={FLOOR + 2} rx={26 + on * 6} ry="6" fill={`url(#${id}shadow)`} />)}
      {on > 0 && <g mask={`url(#${id}floor)`}><use href={`#${id}all`} transform={`matrix(1 0 0 -1 0 ${FLOOR * 2})`} /></g>}
    </svg>
  );
}

/** A day of the week as the plate it added, seen from the front. */
export function DayPlate({ index, size = 34 }) {
  const id = `dp${useId().replace(/\W/g, '')}`;
  const { tones: [a, b, c, d] } = PLATES[index % PLATES.length];
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}f`} x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stopColor={a} /><stop offset=".35" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
        <linearGradient id={`${id}d`} x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stopColor={c} /><stop offset="1" stopColor={b} /></linearGradient>
        <radialGradient id={`${id}h`} cx=".35" cy=".28" r=".9"><stop offset="0" stopColor="#fbfcfe" /><stop offset=".5" stopColor="#a9aebb" /><stop offset="1" stopColor="#4b4f5c" /></radialGradient>
      </defs>
      <circle cx="20" cy="21" r="18.4" fill={d} />
      <circle cx="20" cy="19.6" r="18.4" fill={`url(#${id}f)`} />
      <circle cx="20" cy="19.6" r="14.6" fill={`url(#${id}d)`} stroke={d} strokeOpacity=".5" />
      <circle cx="20" cy="19.6" r="11" fill="none" stroke={index === 4 ? '#5b6172' : '#fff'} strokeOpacity=".6" strokeWidth="1.2" />
      <circle cx="20" cy="19.6" r="6.4" fill={`url(#${id}h)`} />
      <circle cx="20" cy="19.6" r="2.7" fill="#15171c" />
      <path d="M6.2 13.5A15.8 15.8 0 0 1 17 4.6" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
