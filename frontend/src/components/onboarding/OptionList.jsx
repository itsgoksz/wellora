import { useLayoutEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const SPRING = { type: 'spring', stiffness: 430, damping: 38, mass: 0.9 };

/**
 * Single-choice cards with one highlight that travels to the chosen card and takes its size.
 * options: [{ key, label, desc, more, tag }]
 */
export default function OptionList({ options, selected, onSelect, compact = false }) {
  const list = useRef(null);
  const [box, setBox] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const el = list.current?.querySelector('[aria-checked="true"]');
      if (!el) { setBox(null); return; }
      setBox({ y: el.offsetTop, height: el.offsetHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    [...list.current.querySelectorAll('[role="radio"]')].forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [selected, options.length]);

  return (
    <div ref={list} role="radiogroup" className="relative flex flex-col gap-2">
      {box && (
        <motion.span aria-hidden="true" className="absolute left-0 right-0 top-0 rounded-[20px] p-px pointer-events-none shadow-[0_16px_36px_-18px_rgba(139,92,246,0.95)]"
          style={{ background: 'linear-gradient(130deg, #a78bfa, #7c3aed 45%, #d946ef)' }}
          initial={false} animate={{ y: box.y, height: box.height }} transition={SPRING}>
          <span className="block w-full h-full rounded-[19px] bg-[#0c0c14] overflow-hidden"><span className="block w-full h-full bg-violet-500/15" /></span>
        </motion.span>
      )}
      {options.map((o, n) => {
        const on = o.key === selected;
        return (
          <motion.button key={o.key} type="button" role="radio" aria-checked={on} onClick={() => onSelect(o.key)}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + n * 0.05, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className={`relative w-full flex items-center gap-4 px-4 rounded-[20px] border text-left cursor-pointer transition-colors duration-200 ${compact ? 'py-2.5' : 'py-3'} ${on ? 'border-transparent' : 'border-white/[0.09]'}`}>
            <motion.span className="flex-1 min-w-0" animate={{ x: on ? 4 : 0 }} transition={SPRING}>
              <span className="flex items-center gap-2">
                <span className="font-display text-[16px] font-semibold text-white leading-tight tracking-tight">{o.label}</span>
                {o.tag && <span className="px-1.5 py-0.5 rounded-md bg-violet-500/20 text-[9.5px] font-semibold uppercase tracking-wide text-violet-300">{o.tag}</span>}
              </span>
              <span className="block text-[12px] text-zinc-400 mt-0.5 leading-snug">{o.desc}</span>
              <AnimatePresence initial={false}>
                {on && o.more && (
                  <motion.span key="more" className="block overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
                    <span className="block pt-1.5 text-[11.5px] leading-snug text-violet-300">{o.more}</span>
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.span>
            <span className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center transition-colors ${on ? 'border-violet-400' : 'border-white/15'}`}>
              <motion.span className="w-2.5 h-2.5 rounded-full bg-violet-400" initial={false} animate={{ scale: on ? 1 : 0 }} transition={SPRING} />
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
