import { motion } from 'framer-motion';
import { useStore } from '../../store/useStore';
import { triggerHaptic } from '../../utils/haptics';

/** The one surface every Arena card sits on. */
export function Panel({ as: Tag = 'section', className = '', style, children, ...rest }) {
  const light = useStore((s) => s.theme) === 'light';
  const base = light
    ? { background: 'linear-gradient(180deg,#ffffff,#f6f3fc)', borderColor: 'rgba(100,80,160,0.14)', boxShadow: '0 18px 36px -22px rgba(70,50,130,0.4), 0 1px 3px rgba(70,50,130,0.06)' }
    : { background: 'linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.015) 40%), #0c0d0d' };
  return <Tag className={`relative overflow-hidden rounded-[28px] border border-white/[0.08] ${className}`} style={{ ...base, ...style }} {...rest}>{children}</Tag>;
}

export const Label = ({ className = '', children }) => (
  <span className={`text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500 ${className}`}>{children}</span>
);

export function Bar({ pct, color, className = 'h-[3px]' }) {
  return (
    <div className={`${className} rounded-full bg-white/[0.08] overflow-hidden`}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color, transition: 'width .8s cubic-bezier(.16,1,.3,1)' }} />
    </div>
  );
}

export const Pill = ({ className = '', ...rest }) => (
  <button type="button" className={`h-9 px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-[12.5px] font-medium text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all disabled:opacity-40 ${className}`} {...rest} />
);

export const Primary = ({ className = '', type = 'button', ...rest }) => (
  <button type={type} className={`h-12 px-5 rounded-2xl bg-white text-black text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-40 ${className}`} {...rest} />
);

/** A capsule of tabs with one sliding highlight. */
export function Segments({ id, items, value, onChange, className = '' }) {
  return (
    <div role="tablist" className={`relative select-none w-full grid p-1 rounded-full ${className}`} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(({ key, label, icon: Icon, tint, dot }) => {
        const on = value === key;
        return (
          <button key={key} type="button" role="tab" aria-selected={on} onClick={() => onChange(key)}
            className={`relative h-10 text-[13px] font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 rounded-full active:scale-95 ${on ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'}`}>
            {on && (
              <motion.span layoutId={`${id}-pill`} className="absolute inset-0 rounded-full bg-white/[0.13]"
                transition={{ type: 'spring', stiffness: 460, damping: 34 }} />
            )}
            {Icon && <Icon size={17} weight={on ? 'fill' : 'regular'} className="relative shrink-0" style={{ color: on ? tint : undefined }} />}
            <span className="relative">{label}</span>
            {dot && <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full" style={{ background: tint }} />}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => { triggerHaptic('light'); onChange(!on); }}
      className="relative w-[46px] h-7 rounded-full shrink-0 cursor-pointer transition-colors" style={{ background: on ? '#34c28a' : 'rgba(130,125,150,0.4)' }}>
      <span className="absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full transition-transform" style={{ background: '#fff', transform: on ? 'translateX(18px)' : undefined }} />
    </button>
  );
}
