import React, { useState } from 'react';
import { PlusCircle, Check } from 'lucide-react';
import { requestDish, hasRequestedDish } from '../utils/dishRequests';
import { triggerHaptic } from '../utils/haptics';

/** "We don't have this dish" -> one tap asks us to add it. Optional note for the place or what is in it. */
export default function RequestDishButton({ name, compact = false }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [done, setDone] = useState(() => hasRequestedDish(name));
  const [busy, setBusy] = useState(false);
  const clean = String(name || '').replace(/^["']|["']$/g, '').trim();
  if (clean.length < 2) return null;

  if (done) {
    return (
      <div className={`flex items-center gap-1.5 text-emerald-300 ${compact ? 'text-xs mt-2' : 'text-xs mt-3 justify-center'}`}>
        <Check size={13} /> Thanks, we'll look into adding "{clean}".
      </div>
    );
  }

  const send = async () => {
    setBusy(true);
    triggerHaptic('light');
    await requestDish(clean, note);
    setBusy(false);
    setDone(true);
  };

  return (
    <div className={compact ? 'mt-2' : 'mt-3 flex flex-col items-center'}>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-200 text-xs font-medium cursor-pointer">
          <PlusCircle size={13} /> Ask us to add "{clean.length > 28 ? `${clean.slice(0, 28)}…` : clean}"
        </button>
      ) : (
        <div className="w-full max-w-sm space-y-2 text-left">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Where is it from, or what is in it? (optional)"
            className="w-full px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-emerald-400/40"
          />
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={send} className="px-3 py-1.5 rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-emerald-100 text-xs font-medium cursor-pointer disabled:opacity-50">{busy ? 'Sending…' : 'Send request'}</button>
            <button type="button" onClick={() => setOpen(false)} className="px-3 py-1.5 rounded-xl text-zinc-400 text-xs cursor-pointer">Cancel</button>
          </div>
          <p className="text-[10px] text-zinc-500">Only the dish name and your note are sent.</p>
        </div>
      )}
    </div>
  );
}
