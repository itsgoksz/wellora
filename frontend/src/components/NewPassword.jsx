import { useState, useSyncExternalStore } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Sheet from './Sheet';
import { Primary } from './arena/kit';
import { closePasswordReset, onPasswordReset, passwordResetState, saveNewPassword, sendPasswordReset } from '../utils/supabase';
import { triggerHaptic } from '../utils/haptics';

const field = 'w-full h-12 px-4 rounded-2xl bg-white/[0.07] text-[16px] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500';

/** Opens by itself when the app is started from the link in a password reset email. */
export default function NewPassword() {
  const link = useSyncExternalStore(onPasswordReset, passwordResetState);
  const [done, setDone] = useState(false);
  const close = () => { closePasswordReset(); setDone(false); };
  return (
    <Sheet open={Boolean(link)} title={link === 'expired' ? 'This link has expired' : done ? 'Password changed' : 'Choose a new password'} onClose={close}>
      {link === 'expired' ? <NewLink /> : <Change done={done} onDone={() => setDone(true)} onClose={close} />}
    </Sheet>
  );
}

function Change({ done, onDone, onClose }) {
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await saveNewPassword(password);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    triggerHaptic('success');
    onDone();
  };
  if (done) {
    return (
      <div className="space-y-4">
        <p role="status" className="text-[14px] leading-snug text-zinc-400">You are signed in here. Other devices will need the new one.</p>
        <Primary className="w-full" onClick={onClose}>Done</Primary>
      </div>
    );
  }
  return (
    <form className="space-y-3" onSubmit={save}>
      <div className="relative">
        <input className={`${field} pr-12`} type={shown ? 'text' : 'password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="6 or more characters" aria-label="New password" autoComplete="new-password" autoCapitalize="none" />
        <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown((v) => !v)} className="absolute right-1 top-1 w-10 h-10 flex items-center justify-center text-zinc-400 cursor-pointer">{shown ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      </div>
      {error && <p role="alert" className="text-[13px] leading-snug text-amber-400">{error}</p>}
      <Primary type="submit" className="w-full" disabled={busy || password.length < 6}>{busy ? 'Saving' : 'Save password'}</Primary>
    </form>
  );
}

function NewLink() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await sendPasswordReset(email);
    setBusy(false);
    if (res.ok) setSent(true); else setError(res.error);
  };
  if (sent) return <p role="status" className="text-[14px] leading-snug text-zinc-400">If {email.trim()} has an account, a new link is on its way. Open it on this device.</p>;
  return (
    <form className="space-y-3" onSubmit={send}>
      <p className="text-[14px] leading-snug text-zinc-400">Links work once and for a short time. Enter your email to get a new one.</p>
      <input className={field} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" autoComplete="email" autoCapitalize="none" />
      {error && <p role="alert" className="text-[13px] leading-snug text-amber-400">{error}</p>}
      <Primary type="submit" className="w-full" disabled={busy}>{busy ? 'Sending' : 'Send a new link'}</Primary>
    </form>
  );
}
