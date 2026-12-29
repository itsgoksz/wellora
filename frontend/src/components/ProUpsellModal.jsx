import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Check, MessageCircleQuestion, Dumbbell, LineChart, Loader2 } from 'lucide-react';
import { track } from '../utils/telemetry';
import { triggerHaptic } from '../utils/haptics';
import { useBackClose } from '../utils/backStack';
import { joinProWaitlist, signedInEmail } from '../utils/supabase';

const WAITLIST_KEY = 'wellora_pro_waitlist_email';

const QUESTIONS = ['Why do I feel bloated after dinner?', 'What should I eat before an evening workout?', 'How was my week, honestly?'];

const PERKS = [
  { icon: MessageCircleQuestion, title: 'Ask anything', desc: 'Open questions about food, habits and how you feel' },
  { icon: Dumbbell, title: 'Around your training', desc: 'What to eat and when, on workout days and rest days' },
  { icon: LineChart, title: 'Weekly coaching', desc: 'What is working, and one thing to change next' },
];

const readJoined = () => { try { return localStorage.getItem(WAITLIST_KEY) || ''; } catch { return ''; } };

export default function ProUpsellModal({ open, onClose, source = 'unknown' }) {
  useBackClose(open, onClose);
  const [joined, setJoined] = useState(readJoined);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    track('pro_upsell_viewed', { source });
    signedInEmail().then((e) => e && setEmail((typed) => typed || e));
  }, [open, source]);

  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email.trim());

  const join = async (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    const res = await joinProWaitlist(email, source);
    setBusy(false);
    if (!res.ok) {
      setError('We could not save your email just now. Check your connection and try again.');
      return;
    }
    triggerHaptic('success');
    try { localStorage.setItem(WAITLIST_KEY, email.trim().toLowerCase()); } catch { /* ignore */ }
    track('pro_waitlist_joined', { source });
    setJoined(email.trim().toLowerCase());
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[400] flex items-end sm:items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/75" onClick={onClose} />
          <motion.div
            initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            role="dialog" aria-modal="true" aria-label="Wellora Pro waitlist"
            className="relative w-full sm:max-w-sm max-h-[94vh] flex flex-col overflow-hidden rounded-t-[32px] sm:rounded-[32px] border border-white/10 bg-[#0c0c14] shadow-2xl"
            style={{ paddingBottom: 'max(var(--sai-bottom), 20px)' }}
          >
            <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[340px] h-64 rounded-full bg-violet-600/35 blur-3xl pointer-events-none" />
            <button type="button" onClick={onClose} aria-label="Close"
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-zinc-300 cursor-pointer z-10">
              <X size={16} />
            </button>

            <div className="relative flex-1 min-h-0 overflow-y-auto no-scrollbar pb-4">
            <div className="relative px-6 pt-6 text-center">
              <div className="mx-auto w-14 h-14 rounded-full bg-gradient-to-br from-violet-300 via-violet-500 to-fuchsia-600 flex items-center justify-center shadow-[0_0_48px_-4px_rgba(139,92,246,0.75)]">
                <Sparkles size={24} className="text-white" />
              </div>
              <p className="mt-3 text-[10.5px] font-semibold tracking-[0.22em] text-violet-300">WELLORA PRO</p>
              <h2 className="mt-2 font-display text-[23px] leading-tight font-semibold tracking-tight text-white">A coach you can<br />just talk to</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-zinc-400">We are building an AI companion that knows your plan. Join the waitlist to hear when it is ready.</p>
            </div>

            <div className="relative mt-4 px-6 space-y-1.5">
              {QUESTIONS.map((q, i) => (
                <motion.div key={q} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.1 }}
                  className={`w-fit max-w-[92%] px-3.5 py-2 rounded-2xl text-[12.5px] text-violet-50 bg-violet-500/15 border border-violet-300/20 ${i === 1 ? 'ml-auto rounded-br-md' : 'rounded-bl-md'}`}>
                  {q}
                </motion.div>
              ))}
            </div>

            <ul className="relative mx-6 mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] divide-y divide-white/[0.06]">
              {PERKS.map(({ icon: Icon, title, desc }) => (
                <li key={title} className="flex items-center gap-3 px-3.5 py-2.5">
                  <Icon size={17} className="shrink-0 text-violet-300" />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-medium text-white leading-tight">{title}</span>
                    <span className="block text-[11.5px] text-zinc-500 mt-0.5">{desc}</span>
                  </span>
                </li>
              ))}
            </ul>

            </div>

            <div className="relative shrink-0 px-6 pt-3 border-t border-white/[0.07]">
              {joined ? (
                <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 px-4 py-4 text-center">
                  <p className="flex items-center justify-center gap-2 text-[14px] font-semibold text-emerald-300"><Check size={16} /> You are on the list</p>
                  <p className="mt-1 text-[12px] text-zinc-400 break-all">We will write to {joined}.</p>
                </motion.div>
              ) : (
                <form onSubmit={join} noValidate className="space-y-2.5">
                  <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(''); }} placeholder="Your email" aria-label="Your email"
                    className="w-full h-12 px-4 rounded-2xl bg-black/50 border border-white/[0.12] text-base text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-400" />
                  <button type="submit" disabled={!valid || busy}
                    className="w-full h-12 rounded-2xl bg-white text-black text-[14px] font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-40">
                    {busy ? <Loader2 size={17} className="animate-spin" /> : 'Join the waitlist'}
                  </button>
                  {error && <p role="alert" className="text-[12px] text-amber-300 text-center">{error}</p>}
                </form>
              )}
              <p className="mt-3 text-[11px] leading-relaxed text-zinc-500 text-center">
                Pro will be a paid plan. Joining is free and does not commit you to anything.
              </p>
              <button type="button" onClick={onClose} className="mt-1 w-full py-2.5 text-[12px] text-zinc-400 cursor-pointer">Not now</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
