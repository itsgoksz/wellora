import { useId } from 'react';
import { useStore } from '../../store/useStore';
import { metalTones } from '../../utils/gymEngine';

/** A small struck medal in one of the metals. */
export default function Medal({ tier, size = 20 }) {
  const id = `md${useId().replace(/\W/g, '')}`;
  const [a, b, c] = metalTones(tier, useStore((s) => s.theme) === 'light');
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={`${id}a`} x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stopColor={a} /><stop offset=".5" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
        <linearGradient id={`${id}b`} x1=".85" y1="1" x2=".15" y2="0"><stop offset="0" stopColor={a} /><stop offset=".55" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
      </defs>
      <path d="M20 1.5L36 10.75V29.25L20 38.5L4 29.25V10.75Z" fill={`url(#${id}a)`} stroke={c} strokeWidth="1" strokeLinejoin="round" />
      <path d="M20 8L30.4 14V26L20 32L9.6 26V14Z" fill={`url(#${id}b)`} stroke={a} strokeOpacity=".6" strokeWidth=".9" strokeLinejoin="round" />
    </svg>
  );
}
