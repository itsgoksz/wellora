import { useId } from 'react';
import { metalTones } from '../../utils/gymEngine';

// Drawn as the left half of a 120 × 256 figure and mirrored
const HALF = 'M60 32L54.2 32C54.4 38 53.6 41.4 50 43.6C45 46.4 38 47 33.6 49.6C28 53 26.2 60 26.2 67C25 76 22.6 82 21.4 91C19.4 100 17 110 15.4 120C13 126 12 132 14 137C16 140 19.4 139 20.8 134C21.8 130 21.8 126 21.4 121C25.4 111 28.4 102 30 94C32.4 87 34.2 80 35.8 73C37.2 84 40 94 41.4 104C41 112 38 120 36.8 130C35 145 35.4 160 38.8 176C35.8 188 36.4 200 40.8 216C41.8 224 41.8 230 40.4 236C37 241 36 245 39.4 245.4L49 245.4C51.2 240 50.6 234 50.6 228C52.6 214 54.8 200 53.2 188C52.8 180 54.2 174 54.8 168C57.2 156 59.2 146 59.6 137L60 134Z';
const HEAD = 'M60 5C52.4 5 49.6 11 50 18.6C50.4 26 54.6 33.4 60 33.4C65.4 33.4 69.6 26 70 18.6C70.4 11 67.6 5 60 5Z';
const FOREARM = 'M25.2 95C22 101 19.6 109 18 118.4L21 119.4C25 110 28 102 28.6 96C27.6 94.4 26.2 94.2 25.2 95Z';
const FRONT = {
  chest: ['M59.2 52.4C53 49.6 45 50 39.8 53.6C36.6 58 36.2 64 38.6 69C44 74.6 53 74.4 59.2 70Z'],
  shoulders: ['M38 51C31.4 51.4 27.8 57.4 27.7 66C27.9 70 29 72.6 30.6 73C34.2 70 35.6 64.4 36.2 58.8C36.6 55.6 38 53.4 38 51Z'],
  biceps: ['M34.2 72C30.6 73 27.6 76.4 26.2 82.4C25.2 87.4 25.4 91.4 27 92.8C30.2 91.2 32.8 85.4 34.2 79.4C34.8 76.4 35 74 34.2 72Z'],
  core: ['M59.2 76.4L59.2 85C55 86 51.6 85.6 50 84.6C50 81 51 78 53 76.8Z', 'M50 87C52.6 87.8 56 87.8 59.2 87.2L59.2 95.6C56 96.2 52.4 96.2 50 95.6Z', 'M50 98C52.6 98.6 56 98.6 59.2 98L59.2 106C56 106.6 52.6 106.6 50.2 106Z', 'M50.4 108.4C53 109 56.4 109 59.2 108.4L59.2 130C55 123.6 51.6 116.4 50.4 108.4Z', 'M47.8 78.4C44.6 80 41.8 80 40 79C41.2 88 43 97 43.4 106C43.6 110.4 45.4 114.6 48.4 118C47.8 105 47.4 91 47.8 78.4Z'],
  legs: ['M38.8 131C37 143.6 37.2 157 40.2 169.4C43.2 172 45.2 168 45.6 160C46 148.6 43.8 138.6 38.8 131Z', 'M40.8 128.6C46 137 48 148.6 47.6 162C47.6 166.4 49.2 169 51.2 167.4C53.6 160 53.6 147 51.2 137.4C49.2 132 45.2 129.2 40.8 128.6Z', 'M52.8 131.4C55.8 135 57.6 139 58 142.4C57.6 150.4 56.4 158 54.8 163.6C55.2 152 54.8 141 52.8 131.4Z', 'M39.8 184C37.6 193 38.6 204 42.2 214C43.8 206 43.4 193 42.8 185Z', 'M51.6 185C53.6 194 52.6 204 49.6 214C48 206 48.8 193 49.4 185Z'],
};
const BACK = {
  shoulders: ['M40.6 50.4C33 50.8 28.4 56.4 27.7 65.4C27.9 69.4 29.4 71.8 31 72.2C34.6 68.4 37 61.4 42.4 56C43 53.4 42.2 51.4 40.6 50.4Z'],
  back: ['M59.3 36.4L55.6 37.2C54.6 43.2 50 46.8 42.4 49.4C47.4 52.4 53 58.6 56 70.4L59.3 80.6Z', 'M44.2 57C40.8 60.6 38.2 65.4 37.2 71.4C38.6 83.4 41.4 93.4 44 100.6C49.4 101.2 55 97.4 59.3 91.4L59.3 85C56.4 75 52 64 44.2 57Z'],
  triceps: ['M33.8 71.4C29.6 73.6 27 78.4 26 85.4C25.6 89.4 26.2 92.4 27.6 93C31.2 90 33.8 82.4 34.8 75.6C35 73.6 34.6 72 33.8 71.4Z'],
  core: ['M59.3 95.6C55 100.4 50.6 103 45 103.4C45.6 107.4 45.6 110.4 45 113.4C51 112.6 56 115 59.3 119.4Z'],
  legs: ['M44 115.6C39.6 120.4 38 128 39 135.4C43.6 141.2 53 140.8 59.2 134.8L59.2 122.6C55 117 49.6 115 44 115.6Z', 'M38.8 140C37.4 151 38.4 162 41.6 172.4C45 172.4 46.4 165.4 46.6 157C46.6 150.4 46.2 145 45.6 143C43 142.4 41 141.4 38.8 140Z', 'M48 143.6C48.6 153.4 48.6 163.4 50.2 172.4C53.2 170 55.6 158.4 57.6 142.4C54.6 143.6 51 144 48 143.6Z', 'M40 181.4C36.6 191.4 37.6 202.4 43 210C46 205.4 46 191.4 45 182.4C43.2 180.4 41.6 180.4 40 181.4Z', 'M47.2 182.4C46.6 192.4 47.2 204.4 49.6 211C53.6 204.4 54.6 191.4 52.6 182.4C50.6 180.4 48.6 180.4 47.2 182.4Z'],
};
const MIRROR = 'matrix(-1 0 0 1 120 0)';
const Both = ({ children }) => <>{children}<g transform={MIRROR}>{children}</g></>;

/** The body as a statue. `tones(key)` gives each muscle's [light, body, shade]. */
export default function BodyMap({ view, tones, selected, onPick, light, label }) {
  const id = `bm${useId().replace(/\W/g, '')}`;
  const art = view === 'front' ? FRONT : BACK;
  const base = metalTones(0, light);
  const skin = light ? ['#efecf6', '#cfcadf'] : ['#34363d', '#17181c'];
  const line = light ? 'rgba(72,60,110,0.34)' : 'rgba(255,255,255,0.13)';
  const cut = light ? 'rgba(50,40,80,0.45)' : 'rgba(0,0,0,0.6)';
  return (
    <svg viewBox="6 0 108 258" className="block w-full h-auto" role="img" aria-label={label}>
      <defs>
        <linearGradient id={`${id}skin`} x1="20" y1="0" x2="100" y2="250" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={skin[0]} /><stop offset="1" stopColor={skin[1]} /></linearGradient>
        <radialGradient id={`${id}floor`}><stop offset="0" stopColor={light ? '#3b2a6b' : '#000'} stopOpacity={light ? 0.28 : 0.85} /><stop offset="1" stopColor={light ? '#3b2a6b' : '#000'} stopOpacity="0" /></radialGradient>
        {Object.keys(art).map((k) => { const [a, b, c] = tones(k) || base; return <linearGradient key={k} id={`${id}${k}`} x1="0.1" y1="0" x2="0.75" y2="1">{[[0, a], [0.42, b], [1, c]].map(([o, color]) => <stop key={o} offset={o} style={{ stopColor: color, transition: 'stop-color .45s' }} />)}</linearGradient>; })}
      </defs>
      <ellipse cx="60" cy="246" rx="38" ry="7" fill={`url(#${id}floor)`} />
      <g fill={`url(#${id}skin)`} stroke={line} strokeWidth="0.8" strokeLinejoin="round">
        <Both><path d={HALF} stroke="none" /></Both>
        <Both><path d={HALF.replace(/^M60 32L/, 'M').replace(/L60 134Z$/, '')} fill="none" /></Both>
        <path d={HEAD} />
        <Both><path d={FOREARM} fill={light ? 'rgba(80,65,130,0.09)' : 'rgba(255,255,255,0.05)'} stroke="none" /></Both>
      </g>
      {Object.entries(art).map(([k, shapes]) => (
        <g key={k} onClick={onPick && (() => onPick(k))} className={onPick ? 'cursor-pointer' : undefined} style={{ opacity: selected && selected !== k ? 0.25 : 1, transition: 'opacity .3s' }}>
          <Both>{shapes.map((d) => <path key={d} d={d} fill={`url(#${id}${k})`} stroke={cut} strokeWidth="0.7" strokeLinejoin="round" />)}</Both>
        </g>
      ))}
    </svg>
  );
}
