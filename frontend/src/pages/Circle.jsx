import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Copy, Droplets, Footprints, Hand, MessageCircle, Plus, RefreshCw, Settings2, UserMinus, Utensils } from 'lucide-react';
import { useStore } from '../store/useStore';
import { triggerHaptic } from '../utils/haptics';
import { getLocalTodayDate } from '../utils/offlineStore';
import { addDays } from '../utils/levelEngine';
import {
  CHEERS, GOALS, MAX_MEMBERS, STEP_GOAL, circleWeek, createCircle, editCircle, inviteText, joinCircle, leaveCircle,
  previewCircle, removeMember, renewCode, sendCheer, showCode, updateMembership, weekStart,
} from '../utils/circle';
import { Avatar, memberColor } from '../components/arena/CircleCard';
import { Label, Panel, Pill, Primary, Segments } from '../components/arena/kit';
import { useCircles } from '../components/arena/useCircles';

const SHARE_ROWS = [
  { key: 'meals', icon: Utensils, label: 'Meals logged', hint: 'How many of your three meals. Never what you ate.' },
  { key: 'water', icon: Droplets, label: 'Water', hint: 'How much you drank against your goal.' },
  { key: 'steps', icon: Footprints, label: 'Steps', hint: 'Your daily step count, including from Apple Health or Health Connect.' },
];
const field = 'w-full h-12 px-4 rounded-2xl bg-white/[0.05] border border-white/[0.1] text-[15px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30';

function Switch({ on, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => { triggerHaptic('light'); onChange(!on); }}
      className="relative w-[46px] h-7 rounded-full shrink-0 cursor-pointer transition-colors" style={{ background: on ? '#34c28a' : 'rgba(130,125,150,0.4)' }}>
      <span className="absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full transition-transform" style={{ background: '#fff', transform: on ? 'translateX(18px)' : undefined }} />
    </button>
  );
}

function ShareChoices({ value, onChange }) {
  return (
    <div className="divide-y divide-white/[0.07]">
      {SHARE_ROWS.map(({ key, icon: Icon, label, hint }) => (
        <div key={key} className="flex items-center gap-3 py-3">
          <Icon size={17} className="text-zinc-400 shrink-0" />
          <span className="flex-1 min-w-0"><span className="block text-[14px] text-white">{label}</span><span className="block text-[12px] leading-snug text-zinc-500">{hint}</span></span>
          <Switch on={value[key]} label={`Share ${label.toLowerCase()}`} onChange={(on) => onChange({ ...value, [key]: on })} />
        </div>
      ))}
      <p className="pt-3 text-[12px] leading-relaxed text-zinc-500">Your weight, calories and foods are never shared. You can change this any time.</p>
    </div>
  );
}

const Problem = ({ children }) => (children ? <p role="alert" className="text-[13px] text-amber-400">{children}</p> : null);

/** Start a circle, or join one with a code. What is shared is chosen before anything leaves the phone. */
function Enter({ defaultName, code: linkCode, onDone, onCancel }) {
  const [mode, setMode] = useState(linkCode ? 'join' : 'start');
  const [name, setName] = useState('');
  const [me, setMe] = useState(defaultName);
  const [code, setCode] = useState(linkCode || '');
  const [found, setFound] = useState(null);
  const [share, setShare] = useState({ meals: true, water: true, steps: false });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const joining = mode === 'join';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setProblem('');
    if (joining && !found) {
      const { data, error } = await previewCircle(code);
      setBusy(false);
      if (error) setProblem(error.text); else setFound(data);
      return;
    }
    const { data, error } = joining ? await joinCircle(code, me, share) : await createCircle(name, me, share);
    if (error) { setBusy(false); setProblem(error.text); return; }
    triggerHaptic('success');
    await onDone(data);
  };

  const ready = joining ? (found ? me.trim() : code.trim().length >= 10) : name.trim() && me.trim();
  return (
    <form onSubmit={submit} className="space-y-4">
      <Segments id="circle-enter" value={mode} onChange={(m) => { triggerHaptic('light'); setMode(m); setProblem(''); setFound(null); }}
        items={[{ key: 'start', label: 'Start a circle' }, { key: 'join', label: 'Join with a code' }]} />
      <Panel as="div" className="p-5 space-y-4">
        {joining && !found && (
          <label className="block space-y-2"><Label>Invite code</Label>
            <input className={`${field} font-semibold tracking-[0.12em] uppercase`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="A1B2C-3D4E5" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={14} />
          </label>
        )}
        {joining && found && <p className="text-[14px] text-zinc-300">You are joining <b className="text-white">{found.name}</b>, with {found.members} {found.members === 1 ? 'person' : 'people'} in it.</p>}
        {!joining && (
          <label className="block space-y-2"><Label>Circle name</Label>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Our home, or Gym gang" maxLength={30} />
          </label>
        )}
        {(!joining || found) && (<>
          <label className="block space-y-2"><Label>Your name in this circle</Label>
            <input className={field} value={me} onChange={(e) => setMe(e.target.value)} placeholder="What they call you" maxLength={24} />
          </label>
          <div><Label>What this circle can see</Label><ShareChoices value={share} onChange={setShare} /></div>
        </>)}
        <Problem>{problem}</Problem>
        <Primary type="submit" disabled={!ready || busy} className="w-full">{busy ? 'One moment' : joining ? (found ? `Join ${found.name}` : 'Find circle') : 'Start circle'}</Primary>
      </Panel>
      {onCancel && <button type="button" onClick={onCancel} className="w-full text-[13px] text-zinc-500 cursor-pointer">Cancel</button>}
    </form>
  );
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** The shared goal: one ring per person, all filling the same circle. */
function Week({ circle, today }) {
  const week = circleWeek(circle, today);
  const goal = GOALS[circle.goalKind];
  const n = week.people.length;
  return (
    <Panel className="p-5">
      <div className="flex items-center gap-5">
        <div className="relative w-[116px] h-[116px] shrink-0">
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
            {week.people.map((p, i) => {
              const gap = n > 1 ? 14 : 0; const len = 326.7 / n - gap;
              const color = memberColor(circle.members.findIndex((m) => m.id === p.id));
              const at = -(i * (326.7 / n) + gap / 2);
              const got = len * Math.min(1, p.days / circle.goalDays);
              return (
                <g key={p.id} fill="none" strokeWidth="9" strokeLinecap="round">
                  <circle cx="60" cy="60" r="52" stroke="rgba(150,140,180,0.18)" strokeDasharray={`${len} 400`} strokeDashoffset={at} />
                  {got > 0 && <circle cx="60" cy="60" r="52" stroke={color} strokeDasharray={`${got} 400`} strokeDashoffset={at} style={{ transition: 'stroke-dasharray .8s' }} />}
                </g>
              );
            })}
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-[28px] leading-none font-semibold text-white tabular-nums">{week.got}</span>
            <span className="mt-1 text-[11px] text-zinc-500 tabular-nums">of {week.need} days</span>
          </span>
        </div>
        <div className="min-w-0">
          <Label>This week</Label>
          <h2 className="mt-1.5 text-[17px] leading-snug font-semibold text-white">{goal.label} on {circle.goalDays} {circle.goalDays === 1 ? 'day' : 'days'} each</h2>
          <p className="mt-1 text-[12.5px] leading-snug text-zinc-500">
            {week.done ? 'You all did it. A fresh week starts on Monday.' : n === 0 ? 'Nobody shares this yet.' : circle.members.length === 1 ? 'Invite someone to fill the ring together.' : 'A fresh week starts on Monday.'}
          </p>
        </div>
      </div>
    </Panel>
  );
}

function Member({ m, index, circle, today, onCheer }) {
  const [open, setOpen] = useState(false);
  const from = weekStart(today);
  const byDay = Object.fromEntries(m.days.map((d) => [d.day, d]));
  const now = byDay[today];
  const facts = [
    m.shares.meals && { icon: Utensils, text: `${now?.meals ?? 0} of 3 meals` },
    m.shares.water && { icon: Droplets, text: `${+((now?.waterMl ?? 0) / 1000).toFixed(1)} L`, met: now && GOALS.water.met(now) },
    m.shares.steps && { icon: Footprints, text: (now?.steps ?? 0).toLocaleString('en-IN'), met: (now?.steps ?? 0) >= STEP_GOAL },
  ].filter(Boolean);
  return (
    <div className="px-5 py-4">
      <div className="flex items-center gap-3">
        <Avatar name={m.name} index={index} size={40} />
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-semibold text-white truncate">{m.name}{m.me && <span className="font-normal text-zinc-500"> (you)</span>}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-zinc-400 tabular-nums">
            {facts.length === 0 ? 'Keeping numbers private' : !now && !m.me ? 'Nothing shared yet today'
              : facts.map(({ icon: Icon, text, met }) => <span key={text} className={`flex items-center gap-1 ${met ? 'text-emerald-400' : ''}`}><Icon size={12} />{text}</span>)}
          </p>
        </div>
        {!m.me && (
          <Pill onClick={() => { triggerHaptic('light'); setOpen((v) => !v); }} aria-expanded={open} aria-label={`Cheer ${m.name}`} className={m.cheeredToday ? 'text-emerald-400' : ''}>
            {m.cheeredToday ? <Check size={14} /> : <Hand size={14} />}{m.cheeredToday ? 'Sent' : 'Cheer'}
          </Pill>
        )}
      </div>
      {m.shares[circle.goalKind] && (
        <div className="mt-3 pl-[52px] flex gap-1.5" aria-hidden="true">
          {DAY_LETTERS.map((l, i) => {
            const day = addDays(from, i);
            const met = byDay[day] && GOALS[circle.goalKind].met(byDay[day]);
            return <span key={day} className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-medium ${met ? 'text-white' : day > today ? 'text-zinc-600' : 'text-zinc-500'} ${day === today ? 'ring-1 ring-white/30' : ''}`}
              style={{ background: met ? memberColor(index) : 'rgba(150,140,180,0.12)' }}>{l}</span>;
          })}
        </div>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden">
            <div className="pt-3 flex flex-wrap gap-2">
              {Object.entries(CHEERS).map(([kind, c]) => <Pill key={kind} onClick={() => { setOpen(false); onCheer(m, kind); }}>{c.label}</Pill>)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Invite({ circle }) {
  const [copied, setCopied] = useState(false);
  // On the web the link opens the join screen; the app has no public web address yet, so there the code does the job
  const link = !Capacitor.isNativePlatform() && window.location.protocol === 'https:' ? `${window.location.origin}/circle?code=${circle.code}` : '';
  const text = inviteText(circle, link);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); triggerHaptic('success'); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the code is on screen to type */ }
  };
  const left = MAX_MEMBERS - circle.members.length;
  if (left <= 0) return null;
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between"><Label>Invite</Label><span className="text-[12px] text-zinc-500">{left} {left === 1 ? 'place' : 'places'} left</span></div>
      <p className="mt-2 font-display text-[26px] font-semibold tracking-[0.08em] text-white tabular-nums select-text">{showCode(circle.code)}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Primary onClick={() => { triggerHaptic('light'); window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank'); }}><MessageCircle size={16} />WhatsApp</Primary>
        <Pill onClick={copy} className="!h-12 !rounded-2xl !text-[14px]">{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Copied' : 'Copy invite'}</Pill>
      </div>
    </Panel>
  );
}

function Manage({ circle, run, onLeft }) {
  const me = circle.members.find((m) => m.me);
  const [name, setName] = useState(me.name);
  const [share, setShare] = useState(me.shares);
  const [title, setTitle] = useState(circle.name);
  const [kind, setKind] = useState(circle.goalKind);
  const [days, setDays] = useState(circle.goalDays);
  const [confirm, setConfirm] = useState(null);
  const others = circle.members.filter((m) => !m.me);
  const save = () => run(async () => {
    const a = await updateMembership(circle.id, name, share);
    return a.error || !circle.mine ? a : editCircle(circle.id, title, kind, days);
  }, 'Saved');
  return (
    <Panel className="p-5 space-y-5">
      {circle.mine && (<>
        <label className="block space-y-2"><Label>Circle name</Label><input className={field} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={30} /></label>
        <div className="space-y-2"><Label>Weekly goal</Label>
          <div className="flex flex-wrap gap-2 pt-1">{Object.entries(GOALS).map(([k, g]) => <Pill key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={kind === k ? '!bg-white !text-black' : ''}>{g.label}</Pill>)}</div>
          <div className="flex items-center justify-between pt-1"><span className="text-[13.5px] text-zinc-300">Days each, every week</span>
            <span className="flex items-center gap-3"><Pill aria-label="Fewer days" disabled={days <= 1} onClick={() => setDays(days - 1)}>−</Pill><b className="w-4 text-center text-white tabular-nums">{days}</b><Pill aria-label="More days" disabled={days >= 7} onClick={() => setDays(days + 1)}>+</Pill></span></div>
        </div>
      </>)}
      <label className="block space-y-2"><Label>Your name here</Label><input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={24} /></label>
      <div><Label>What this circle can see</Label><ShareChoices value={share} onChange={setShare} /></div>
      <Primary onClick={save} disabled={!name.trim() || !title.trim()} className="w-full">Save</Primary>
      {circle.mine && others.length > 0 && (
        <div className="pt-1 border-t border-white/[0.07]">
          {others.map((m) => (
            <div key={m.id} className="flex items-center justify-between py-2.5"><span className="text-[14px] text-zinc-300">{m.name}</span>
              <Pill onClick={() => (confirm === m.id ? run(() => removeMember(circle.id, m.id), `${m.name} was removed, and the invite code changed`) : setConfirm(m.id))} className={confirm === m.id ? '!text-rose-300' : ''}><UserMinus size={13} />{confirm === m.id ? 'Tap again to remove' : 'Remove'}</Pill></div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        {circle.mine && <Pill onClick={() => run(() => renewCode(circle.id), 'New code made. The old one no longer works')}><RefreshCw size={13} />New invite code</Pill>}
        <Pill className="!text-rose-300" onClick={() => (confirm === 'leave' ? run(() => leaveCircle(circle.id), null).then((ok) => ok && onLeft()) : setConfirm('leave'))}>{confirm === 'leave' ? 'Tap again to leave' : 'Leave circle'}</Pill>
      </div>
    </Panel>
  );
}

export default function Circle() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const linkCode = params.get('code') || '';
  const reopenOnboarding = useStore((s) => s.reopenOnboarding);
  const { signedIn, userName, circles, error, refresh } = useCircles();
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(Boolean(linkCode));
  const [managing, setManaging] = useState(false);
  const [note, setNote] = useState(null);
  const today = getLocalTodayDate();
  const circle = circles?.find((c) => c.id === openId) || circles?.[0];

  const noteTimer = useRef(null);
  const say = (text, bad = false) => { clearTimeout(noteTimer.current); setNote({ text, bad }); noteTimer.current = setTimeout(() => setNote(null), 3500); };
  const run = async (fn, done) => {
    const res = await fn();
    if (res.error) { say(res.error.text, true); return false; }
    await refresh();
    if (done) { triggerHaptic('success'); say(done); }
    return true;
  };
  const entered = async (id) => { await refresh(); await refresh(); setOpenId(id); setAdding(false); setParams({}, { replace: true }); };

  return (
    <div className="max-w-xl mx-auto space-y-4 pb-6">
      <header className="flex items-center gap-3 pt-1">
        <button type="button" aria-label="Back to Arena" onClick={() => navigate('/arena')} className="w-10 h-10 -ml-1 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200 cursor-pointer active:scale-95"><ArrowLeft size={18} /></button>
        <h1 className="flex-1 min-w-0 truncate font-display text-[24px] font-semibold tracking-tight text-white">{circle && !adding ? circle.name : 'Family Circle'}</h1>
        {circle && !adding && <button type="button" aria-label="Circle settings" aria-pressed={managing} onClick={() => { triggerHaptic('light'); setManaging((v) => !v); }} className={`w-10 h-10 rounded-full border border-white/[0.1] flex items-center justify-center cursor-pointer active:scale-95 ${managing ? 'bg-white text-black' : 'bg-white/[0.06] text-zinc-200'}`}><Settings2 size={17} /></button>}
      </header>

      {circles?.length > 0 && !adding && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {circles.length > 1 && circles.map((c) => <Pill key={c.id} aria-pressed={c.id === circle.id} onClick={() => { triggerHaptic('light'); setOpenId(c.id); setManaging(false); }} className={`shrink-0 ${c.id === circle.id ? '!bg-white !text-black' : ''}`}>{c.name}</Pill>)}
          {circles.length < 5 && <Pill className="shrink-0" onClick={() => { setAdding(true); setManaging(false); }}><Plus size={14} />Another circle</Pill>}
        </div>
      )}

      {note && <p role="status" className={`text-[13px] ${note.bad ? 'text-amber-400' : 'text-emerald-400'}`}>{note.text}</p>}
      {signedIn && error && (error.off || circles) && <Problem>{error.off ? error.text : 'Showing what was last loaded. You seem to be offline.'}</Problem>}

      {!signedIn ? (
        <Panel className="p-6 text-center">
          <h2 className="text-[18px] font-semibold text-white">Better together</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-zinc-400">See whether Amma has eaten and Appa has had his water, and send a cheer. Everyone chooses what they share. Sign in so your family can find you.</p>
          <Primary className="mt-5 w-full" onClick={reopenOnboarding}>Sign in</Primary>
        </Panel>
      ) : adding || circles?.length === 0 ? (
        error?.off ? null : <Enter defaultName={userName.split(' ')[0]} code={linkCode} onDone={entered} onCancel={circles?.length ? () => setAdding(false) : null} />
      ) : !circle ? (
        error ? (error.off ? null : <Panel className="p-6 text-center"><p className="text-[13.5px] text-zinc-400">{error.text}</p><Pill className="mt-4" onClick={refresh}><RefreshCw size={13} />Try again</Pill></Panel>)
          : <p className="py-10 text-center text-[13px] text-zinc-500">Loading your circle</p>
      ) : managing ? (
        <Manage key={circle.id} circle={circle} run={run} onLeft={() => { setManaging(false); setOpenId(null); }} />
      ) : (<>
        {circle.cheers.length > 0 && (
          <Panel as="div" className="px-5 py-4 space-y-1.5">{circle.cheers.slice(0, 3).map((c) => <p key={c.from + c.at} className="flex items-center gap-2 text-[13.5px] text-zinc-300"><Hand size={14} className="text-emerald-400 shrink-0" /><span><b className="font-semibold text-white">{c.from}</b> {CHEERS[c.kind]?.got}</span></p>)}</Panel>
        )}
        <Week circle={circle} today={today} />
        <Panel className="divide-y divide-white/[0.07]">
          {circle.members.map((m, i) => <Member key={m.id} m={m} index={i} circle={circle} today={today} onCheer={(to, kind) => run(() => sendCheer(circle.id, to.id, kind), `Sent to ${to.name}`)} />)}
        </Panel>
        <Invite circle={circle} />
      </>)}
    </div>
  );
}
