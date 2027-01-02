import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, Mail, Phone } from 'lucide-react';
import { signInWithOAuthProvider, sendPhoneOtp, verifyPhoneOtp, signInWithEmail, signUpWithEmail, sendPasswordReset, ensureGuestSession } from '../../utils/supabase';
import { triggerHaptic } from '../../utils/haptics';
import { LEGAL_DOCS } from '../../utils/legalDocs';
import { PHONE_AUTH } from '../../utils/features';
import Shell, { primaryBtn } from './Shell';
import CalorieDial from '../CalorieDial';

const CHIPS = [
  { text: '2 idlis + sambar', at: 'left-0 top-8', dot: '#fbbf24' },
  { text: '6,240 steps', at: 'right-0 top-16', dot: '#34d399' },
  { text: 'Filter coffee', at: 'left-0 bottom-20', dot: '#fb7185' },
  { text: '+250 ml water', at: 'right-0 bottom-9', dot: '#22d3ee' },
];

const field = 'w-full h-12 px-4 rounded-2xl bg-black/40 border border-white/[0.12] text-base text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-400';

// What the figure holds at each beat: it fills, then muscle, brain and gut, and heart light up in turn
const BEATS = [
  { at: 0, eaten: 0, protein: 0, carbs: 0, fats: 0 },
  { at: 350, eaten: 1700, protein: 0, carbs: 0, fats: 0 },
  { at: 1200, eaten: 1700, protein: 100, carbs: 0, fats: 0 },
  { at: 1750, eaten: 1700, protein: 100, carbs: 100, fats: 0 },
  { at: 2300, eaten: 1700, protein: 100, carbs: 100, fats: 100 },
];

/** The same body as on the home screen, coming to life. */
function Hero() {
  const [beat, setBeat] = useState(BEATS[0]);
  useEffect(() => {
    const timers = BEATS.slice(1).map((b) => setTimeout(() => setBeat(b), b.at));
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <div className="relative w-full h-[332px] shrink-0 [@media(max-height:760px)]:[zoom:0.58] flex items-center justify-center" aria-hidden="true">
      {/* a soft halo in place of a panel, so the figure stands on the page itself */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(38% 52% at 50% 50%, rgba(139,92,246,0.28), transparent 100%)' }} />
      <motion.div className="pointer-events-none" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }}>
        <CalorieDial figureOnly goal={2000} eaten={beat.eaten} protein={beat.protein} carbs={beat.carbs} fats={beat.fats} proteinGoal={100} carbsGoal={100} fatsGoal={100} />
      </motion.div>
      {CHIPS.map((c, i) => (
        <motion.div key={c.text} className={`absolute ${c.at} pointer-events-none flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.07] border border-white/[0.1] text-[12px] text-zinc-200 whitespace-nowrap`}
          initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1, y: [0, -6, 0] }}
          transition={{ opacity: { delay: 0.5 + i * 0.14 }, scale: { delay: 0.5 + i * 0.14 }, y: { duration: 3.5, repeat: Infinity, delay: i * 0.4 } }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: c.dot }} />{c.text}
        </motion.div>
      ))}
    </div>
  );
}

export default function Welcome({ onDone }) {
  const [mode, setMode] = useState('options'); // 'options' | 'email' | 'reset' | 'phone'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSignUp, setIsSignUp] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // Runs one sign-in call: shows its error, or moves on when `done` says the user is in
  const attempt = async (call, done = () => true) => {
    setError('');
    setNotice('');
    setBusy(true);
    triggerHaptic('light');
    try {
      const res = await call();
      if (res?.error) setError(res.error.message || 'Sign-in did not work. Please try another way.');
      else if (done(res)) onDone();
    } catch (err) {
      setError(err.message || 'Sign-in did not work. Please try another way.');
    } finally {
      setBusy(false);
    }
  };

  const open = (m) => { setError(''); setNotice(''); setMode(m); };

  const sendReset = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    const res = await sendPasswordReset(email);
    setBusy(false);
    if (res.ok) setNotice(`If ${email.trim()} has an account, a link is on its way. Open it on this device to choose a new password.`);
    else setError(res.error);
  };

  const footer = mode === 'options' && (
    <div className="space-y-2.5">
      {error && <p role="alert" className="text-[12.5px] text-rose-300 text-center">{error}</p>}
      <button type="button" disabled={busy} className={primaryBtn} onClick={() => attempt(() => signInWithOAuthProvider('apple'), (r) => r?.data?.user)}>
        Continue with Apple
      </button>
      <button type="button" disabled={busy} onClick={() => attempt(() => signInWithOAuthProvider('google'), (r) => r?.data?.user)}
        className="w-full h-13 py-3.5 rounded-2xl bg-white/[0.08] border border-white/[0.12] text-white font-semibold text-[15px] cursor-pointer active:scale-[0.98] transition-transform">
        Continue with Google
      </button>
      <div className="flex gap-2.5">
        {PHONE_AUTH && (
          <button type="button" onClick={() => open('phone')} className="flex-1 py-3 rounded-2xl border border-white/[0.1] text-zinc-200 text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer">
            <Phone size={15} /> Phone
          </button>
        )}
        <button type="button" onClick={() => open('email')} className="flex-1 py-3 rounded-2xl border border-white/[0.1] text-zinc-200 text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer">
          <Mail size={15} /> Use email
        </button>
      </div>
      <button type="button" disabled={busy} onClick={() => attempt(async () => { await ensureGuestSession(); })}
        className="w-full py-2.5 text-[13px] text-violet-300 cursor-pointer">
        {busy ? 'One moment...' : 'Continue without an account'}
      </button>
      <p className="text-center text-[11px] leading-snug text-zinc-500">
        By continuing you agree to the{' '}
        <button type="button" onClick={() => open('terms')} className="underline underline-offset-2 cursor-pointer">Terms</button>{' '}and{' '}
        <button type="button" onClick={() => open('privacy')} className="underline underline-offset-2 cursor-pointer">Privacy Policy</button>
      </p>
    </div>
  );

  // An address that still has to be confirmed has no session yet, so carrying on would quietly leave them signed out
  const afterSignUp = (r) => {
    if (r?.data?.session) return true;
    const taken = r?.data?.user && r.data.user.identities?.length === 0;
    setIsSignUp(false);
    setNotice(taken ? 'You already have an account with this email. Sign in below.' : `We sent a link to ${email.trim()}. Open it to confirm your email, then sign in here.`);
    return false;
  };

  const doc = LEGAL_DOCS[mode];
  if (doc) {
    return (
      <Shell footer={<button type="button" className={primaryBtn} onClick={() => open('options')}>Back</button>}>
        <h2 className="font-display text-[26px] font-bold text-white">{doc.title}</h2>
        {doc.sections.map(([h, t]) => (
          <section key={h} className="mt-4">
            <h3 className="text-[14px] font-semibold text-white">{h}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">{t}</p>
          </section>
        ))}
      </Shell>
    );
  }

  return (
    <Shell footer={footer}>
      {mode === 'options' ? (
        <div className="my-auto text-center">
          <Hero />
          <h1 className="mt-5 font-display text-[34px] leading-[1.08] font-bold tracking-tight text-white">
            Eat well,<br /><span className="bg-gradient-to-r from-violet-300 to-fuchsia-300 bg-clip-text text-transparent">your way.</span>
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-zinc-400 max-w-[19rem] mx-auto">
            Food, water and movement in one calm place, made for Indian kitchens.
          </p>
        </div>
      ) : (
        <div className="my-auto">
          <button type="button" onClick={() => { open(mode === 'reset' ? 'email' : 'options'); setOtpSent(false); }} className="mb-5 flex items-center gap-1 text-[13px] text-zinc-400 cursor-pointer">
            <ChevronLeft size={16} /> {mode === 'reset' ? 'Back to sign in' : 'All sign-in options'}
          </button>
          <h2 className="font-display text-[26px] font-bold text-white">{mode === 'phone' ? 'Your phone number' : mode === 'reset' ? 'Reset your password' : isSignUp ? 'Create your account' : 'Welcome back'}</h2>
          {error && <p role="alert" className="mt-3 text-[12.5px] text-rose-300">{error}</p>}
          {notice && <p role="status" className="mt-3 text-[12.5px] leading-snug text-emerald-300">{notice}</p>}
          {mode === 'reset' ? (
            <form className="mt-4 space-y-3" onSubmit={sendReset}>
              {!notice && <p className="text-[13.5px] leading-snug text-zinc-400">We will email you a link to choose a new one.</p>}
              <input className={field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" autoComplete="email" autoCapitalize="none" />
              <button type="submit" disabled={busy} className={primaryBtn}>{busy ? 'One moment...' : notice ? 'Send it again' : 'Send link'}</button>
            </form>
          ) : mode === 'email' ? (
            <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); attempt(() => (isSignUp ? signUpWithEmail(email, password, name) : signInWithEmail(email, password)), isSignUp ? afterSignUp : undefined); }}>
              {isSignUp && <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" aria-label="Your name" autoComplete="name" />}
              <input className={field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" autoComplete="email" autoCapitalize="none" />
              <input className={field} type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (6 or more characters)" aria-label="Password" autoComplete={isSignUp ? 'new-password' : 'current-password'} />
              {!isSignUp && <button type="button" onClick={() => open('reset')} className="block ml-auto py-1 text-[13px] text-violet-300 cursor-pointer">Forgot password?</button>}
              <button type="submit" disabled={busy} className={primaryBtn}>{busy ? 'One moment...' : isSignUp ? 'Create account' : 'Sign in'}</button>
              <button type="button" onClick={() => setIsSignUp((v) => !v)} className="w-full py-2 text-[13px] text-violet-300 cursor-pointer">
                {isSignUp ? 'I already have an account' : 'I am new here'}
              </button>
            </form>
          ) : (
            <form className="mt-4 space-y-3" onSubmit={(e) => {
              e.preventDefault();
              if (otpSent) attempt(() => verifyPhoneOtp(phone, otp));
              else attempt(() => sendPhoneOtp(phone), () => { setOtpSent(true); return false; });
            }}>
              <input className={field} type="tel" required disabled={otpSent} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" aria-label="Mobile number" />
              {otpSent && <input className={field} required inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="Code from SMS" aria-label="Code from SMS" />}
              <button type="submit" disabled={busy} className={primaryBtn}>{busy ? 'One moment...' : otpSent ? 'Verify' : 'Send code'}</button>
            </form>
          )}
        </div>
      )}
    </Shell>
  );
}
