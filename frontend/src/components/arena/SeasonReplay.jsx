import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowCounterClockwiseIcon, PauseIcon, PlayIcon, XIcon } from '@phosphor-icons/react';
import { useStore } from '../../store/useStore';
import { useBackClose } from '../../utils/backStack';
import { triggerHaptic } from '../../utils/haptics';
import { METALS, metalTones, seasonReplay } from '../../utils/gymEngine';
import BodyMap from './BodyMap';
import Medal from './Medal';

const niceDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString([], { day: 'numeric', month: 'long' });

/** A season in a few seconds: the body turning from stone to metal, one gym day at a time. */
export default function SeasonReplay({ season, onClose }) {
  const light = useStore((s) => s.theme) === 'light';
  const still = useReducedMotion();
  const frames = useMemo(() => seasonReplay(season), [season]);
  const last = frames.length - 1;
  const [at, setAt] = useState(still ? last : 0);
  const [playing, setPlaying] = useState(!still);
  const track = useRef(null);
  useBackClose(true, onClose);

  useEffect(() => {
    if (!playing) return undefined;
    // about ten seconds whatever its length, and a beat longer whenever something turns
    const base = Math.max(90, Math.min(650, 8000 / last));
    const t = setTimeout(() => {
      if (at >= last) { setPlaying(false); return; }
      if (frames[at + 1].tier > frames[at].tier) triggerHaptic('success');
      setAt(at + 1);
    }, at === 0 ? 700 : base + (frames[at].lines.length ? 260 : 0));
    return () => clearTimeout(t);
  }, [playing, at, last, frames]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const f = frames[at];
  const done = at === last;
  const scrub = (e) => { const r = track.current.getBoundingClientRect(); setPlaying(false); setAt(Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * last)); };
  const toggle = () => { triggerHaptic('light'); if (done) { setAt(0); setPlaying(true); } else setPlaying((p) => !p); };
  const nudge = (e) => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { setPlaying(false); setAt((i) => Math.max(0, Math.min(last, i + step))); } };
  const Icon = done ? ArrowCounterClockwiseIcon : playing ? PauseIcon : PlayIcon;
  const hours = season.minutes / 60;

  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label={`Replay of ${season.label} ${season.year}`} className="fixed inset-0 z-[400] flex flex-col items-center select-none overflow-y-auto"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{ background: light ? '#f7f4fc' : '#08090a', paddingTop: 'max(var(--sai-top), 16px)', paddingBottom: 'max(var(--sai-bottom), 20px)' }}>
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ opacity: light ? 0.32 : 0.28, transition: 'background .6s', background: `radial-gradient(60% 42% at 50% 46%, ${metalTones(f.tier, light)[1]}, transparent 74%)` }} />
      <div className="relative w-full max-w-[440px] flex-1 flex flex-col px-6">
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-medium text-zinc-300">{season.label} {season.year}</p>
          <button type="button" aria-label="Close" onClick={onClose} className="w-11 h-11 -mr-2 rounded-full bg-white/[0.08] flex items-center justify-center text-zinc-300 cursor-pointer"><XIcon weight="bold" size={17} /></button>
        </div>

        <div className="mt-3 flex flex-col items-center text-center">
          <motion.div key={f.tier} initial={still ? false : { scale: 0.6, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}><Medal tier={f.tier} size={64} /></motion.div>
          <h2 className="mt-2 font-display text-[30px] leading-tight font-semibold tracking-tight text-white">{METALS[f.tier].label} body</h2>
          <p className="text-[14px] text-zinc-400 tabular-nums">{niceDate(f.date)}</p>
        </div>

        <div className="flex-1 min-h-[300px] flex items-center justify-center gap-7 py-3">
          {['front', 'back'].map((v) => <div key={v} className="w-[42%] max-w-[176px]"><BodyMap view={v} tones={(k) => metalTones(f.muscles[k].tier, light)} light={light} label={`${v === 'front' ? 'Front' : 'Back'} of the body`} /></div>)}
        </div>

        <div className="h-12 flex items-center justify-center text-center">
          <AnimatePresence mode="wait">
            {done
              ? <motion.p key="end" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="text-[15px] font-medium text-white">{season.total} gym {season.total === 1 ? 'day' : 'days'}{season.minutes ? ` and ${hours >= 10 ? Math.round(hours) : hours.toFixed(1)} hours` : ''}{season.now ? ' so far.' : '. All yours to keep.'}</motion.p>
              : f.lines[0] && <motion.p key={at} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="text-[14px] font-medium text-white">{f.lines[0].text}</motion.p>}
          </AnimatePresence>
        </div>

        <div className="mt-2 flex items-center gap-4">
          <button type="button" aria-label={done ? 'Play again' : playing ? 'Pause' : 'Play'} onClick={toggle} className="w-14 h-14 rounded-full flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform" style={{ background: '#ff8a3c', color: '#1d0d02' }}><Icon weight="fill" size={22} /></button>
          <div className="flex-1">
            <div ref={track} role="slider" tabIndex={0} aria-label="Gym day" aria-valuemin={0} aria-valuemax={last} aria-valuenow={at} onKeyDown={nudge}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); scrub(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e); }}
              className="h-8 flex items-center cursor-pointer" style={{ touchAction: 'none' }}>
              <div className="relative w-full h-2 rounded-full bg-white/[0.12]">
                <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(at / last) * 100}%`, background: METALS[Math.max(1, f.tier)].tones[1], transition: 'width .12s linear, background .4s' }} />
                {frames.map((x, i) => i > 0 && x.tier > frames[i - 1].tier && <span key={x.date} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${(i / last) * 100}%` }}><Medal tier={x.tier} size={18} /></span>)}
              </div>
            </div>
            <p className="text-[12.5px] text-zinc-400 tabular-nums">Gym day {f.count} of {season.total}</p>
          </div>
        </div>
      </div>
    </motion.div>,
    document.body,
  );
}
