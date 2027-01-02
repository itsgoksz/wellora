import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarbellIcon, CheckIcon, MoonIcon, PlayIcon, SmileyMehIcon, StopIcon } from '@phosphor-icons/react';
import { useStore } from '../../store/useStore';
import { triggerHaptic } from '../../utils/haptics';
import { pepTalk } from '../../utils/gymEngine';
import TreatGlyph from '../TreatGlyph';
import Barbell, { DayPlate } from './Barbell';
import Medal from './Medal';
import { Panel, Pill, Primary } from './kit';

/** The one thing to press on the card. `aside` sits quietly at the far end, such as the time. */
function Go({ icon: Icon, aside, children, ...rest }) {
  return (
    <button type="button" className="relative w-full h-[54px] px-6 rounded-full flex items-center justify-center gap-2.5 text-[16px] font-semibold tracking-[-0.01em] cursor-pointer active:scale-[0.985] active:brightness-95 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-400"
      style={{ background: '#ff8a3c', color: '#1d0d02' }} {...rest}>
      {Icon && <Icon size={20} weight="fill" />}{children}
      {aside && <span className="absolute right-6 text-[13px] font-medium tabular-nums" style={{ color: 'rgba(29,13,2,0.62)' }}>{aside}</span>}
    </button>
  );
}

/** The quieter answers, joined into one control. */
function Quiet({ items }) {
  return (
    <div className="flex h-12 rounded-full bg-white/[0.07] overflow-hidden divide-x divide-white/[0.08]">
      {items.map(({ label, icon: Icon, onClick }) => (
        <button key={label} type="button" onClick={onClick} className="flex-1 flex items-center justify-center gap-2 text-[14px] font-medium text-zinc-200 cursor-pointer hover:bg-white/[0.05] active:bg-white/[0.1] transition-colors">
          {Icon && <Icon size={17} weight="fill" className="text-zinc-400" />}{label}
        </button>
      ))}
    </div>
  );
}

const clock = (sec) => `${Math.floor(sec / 3600) ? `${Math.floor(sec / 3600)}:` : ''}${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
const niceTime = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };

function Live({ live, onFinish, onCancel }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const sec = Math.max(0, Math.floor(((live.endedAt || now) - live.startedAt) / 1000));
  const early = sec < 600;
  return (
    <div className="px-5 pb-5 text-center">
      <p className="font-display text-[52px] leading-none font-semibold text-white tabular-nums">{clock(sec)}</p>
      <p className="mt-2 text-[13px] text-zinc-400">{early ? `You're in. ${Math.ceil((600 - sec) / 60)} min until the 10-minute deal is done.` : 'Ten minutes done. The rest is yours to choose.'}</p>
      <Primary className="mt-5 w-full h-[54px] rounded-full text-[16px]" onClick={onFinish}><StopIcon size={17} weight="fill" />Finish workout</Primary>
      <button type="button" onClick={onCancel} className="mt-1 h-10 px-4 text-[12.5px] text-zinc-500 cursor-pointer">Discard</button>
    </div>
  );
}

/** Before, during and after the gym. `act` changes today's answer: going, lazy, rest, clear, start, finish, discard, plan. */
export default function GymHero({ gym, plan, intent, live, isToday, dateLabel, nextLabel, act }) {
  const light = useStore((s) => s.theme) === 'light';
  const { today: day } = gym;
  const planned = gym.week.find((d) => d.isToday)?.planned;
  const status = intent?.status;
  const lazy = intent?.mood === 'lazy';
  const setUp = plan.days.length > 0 || gym.total > 0;
  if (!isToday && !day) return null;

  const plateOf = (d) => gym.week.filter((x) => x.done && x.date < d.date).length; // the plate that day put on the bar
  const filled = Math.min(1, gym.thisWeek / gym.goal); // the lamp warms up as the week fills
  const mode = live && !live.endedAt ? 'live' : day ? 'done' : !setUp ? 'invite' : status === 'rest' ? 'rest' : status === 'going' ? 'going' : lazy ? 'lazy' : 'open';
  const title = {
    live: 'Workout running',
    done: gym.justReached ? `Gym day number ${gym.justReached}` : day?.lazy ? 'You went anyway' : isToday ? 'Done for today' : `Trained on ${dateLabel}`,
    invite: 'Do you go to the gym?',
    rest: 'Resting today',
    going: `See you at ${niceTime(plan.time)}`,
    lazy: 'Fair. Try the 10-minute deal',
    open: gym.rowDays >= 6 ? 'Maybe take today off' : planned || !plan.days.length ? 'Gym today?' : 'No gym planned today',
  }[mode];
  const text = {
    live: '',
    done: [day?.focus, day?.minutes ? `${day.minutes} min` : '', day?.kcal ? `${day.kcal} kcal` : ''].filter(Boolean).join(' · '),
    invite: 'Pick your gym days. Arena will help you show up, and track what it builds.',
    rest: 'Rest is part of training. Your week is still on the bar.',
    going: pepTalk({ gym, mood: intent?.mood, splitLabel: nextLabel }),
    lazy: pepTalk({ gym, mood: 'lazy' }),
    open: pepTalk({ gym, splitLabel: nextLabel }),
  }[mode];

  return (
    <Panel aria-label="Gym" className="select-none">
      {/* one lamp above the bar, and the floor it stands on */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[270px] pointer-events-none" style={{ background: light
        ? 'radial-gradient(70% 75% at 50% 0%, rgba(255,190,120,0.42), transparent 72%)'
        : `radial-gradient(46% 78% at 50% -6%, rgba(255,214,160,${0.2 + 0.12 * filled}), transparent 70%), radial-gradient(75% 70% at 50% 34%, rgba(251,130,40,${0.13 + 0.16 * filled}), transparent 72%)` }} />
      <div className="relative">
        {mode !== 'invite' && (
          <div className="flex items-start justify-between px-5 pt-5">
            <p className="flex items-baseline gap-1.5"><span className="font-display text-[34px] leading-none font-semibold text-white tabular-nums">{gym.thisWeek}</span><span className="text-[13px] text-zinc-400">of {gym.goal} this week</span></p>
            {gym.run > 0 && <p className="flex items-center gap-2 pt-1.5 text-[13px] text-zinc-400"><DayPlate index={0} size={22} /><span><b className="font-semibold text-white tabular-nums">{gym.run}</b> full {gym.run === 1 ? 'week' : 'weeks in a row'}</span></p>}
          </div>
        )}
        {mode !== 'invite' && <div className="px-3 pt-3"><Barbell done={gym.thisWeek} goal={gym.goal} light={light} /></div>}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={mode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }} aria-live="polite">
            <div className={`px-5 pb-4 text-center ${mode === 'invite' ? 'pt-5' : 'pt-0'}`}>
              {mode !== 'live' && <h2 className="font-display text-[26px] leading-tight font-semibold tracking-tight text-white">{title}</h2>}
              {text && <p className="mt-1.5 text-[13px] leading-snug text-zinc-400 max-w-[34ch] mx-auto">{text}</p>}
            </div>

            {mode === 'live' && <Live live={live} onFinish={() => act('finish')} onCancel={() => act('discard')} />}

            {mode === 'open' && (
              <div className="px-5 pb-5 space-y-2.5">
                <Go icon={BarbellIcon} aside={plan.days.length ? niceTime(plan.time) : null} onClick={() => act('going')}>I'm going</Go>
                <Quiet items={[{ label: 'Not feeling it', icon: SmileyMehIcon, onClick: () => act('lazy') }, { label: 'Rest day', icon: MoonIcon, onClick: () => act('rest') }]} />
              </div>
            )}
            {mode === 'lazy' && (
              <div className="px-5 pb-5 space-y-2.5">
                <Go icon={BarbellIcon} onClick={() => act('going')}>OK, 10 minutes</Go>
                <Quiet items={[{ label: 'Rest today, guilt-free', icon: MoonIcon, onClick: () => act('rest') }]} />
              </div>
            )}
            {mode === 'going' && (
              <div className="px-5 pb-5 space-y-2.5">
                <Go icon={PlayIcon} onClick={() => act('start')}>I'm here, start</Go>
                <button type="button" onClick={() => act('clear')} className="w-full h-9 text-[13px] text-zinc-500 cursor-pointer">Change my mind</button>
              </div>
            )}
            {mode === 'rest' && <div className="px-5 pb-5"><Quiet items={[{ label: "Actually, I'll go", icon: BarbellIcon, onClick: () => act('clear') }]} /></div>}
            {mode === 'invite' && (
              <div className="px-5 pb-5 space-y-1.5">
                <Go onClick={() => act('plan')}>Pick my days</Go>
                <button type="button" onClick={() => act('dismiss')} className="w-full h-9 text-[12.5px] text-zinc-500 cursor-pointer">Not for me</button>
              </div>
            )}
            {mode === 'done' && (day.pr || gym.upgrades.length > 0) && (
              <div className="px-5 pb-5 -mt-1 flex flex-wrap justify-center gap-1.5">
                {gym.upgrades.map((u, i) => (
                  <motion.span key={u.tier + u.text} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 17, delay: 0.25 + i * 0.1 }}
                    className="min-h-9 py-1.5 pl-2.5 pr-3.5 rounded-[18px] inline-flex items-center gap-2 text-left text-[13px] leading-snug font-semibold text-white bg-white/[0.08]"><Medal tier={u.tier} size={18} /><span>{u.text}</span></motion.span>
                ))}
                {day.pr && <span className="h-8 px-3 rounded-full inline-flex items-center text-[12.5px] font-medium text-amber-300 bg-white/[0.05]">Best lift: {day.pr}</span>}
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {mode !== 'invite' && (
          <div className="grid grid-cols-7 px-3.5 py-4 border-t border-white/[0.07]">
            {gym.week.map((d) => (
              <div key={d.date} className="flex flex-col items-center gap-1.5">
                <span className="relative w-[34px] h-[34px] flex items-center justify-center">
                  {d.done ? (
                    <motion.span initial={{ scale: 0.4, rotate: -70, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 16, delay: 0.15 + plateOf(d) * 0.11 }}><DayPlate index={plateOf(d)} /></motion.span>
                  ) : (
                    <span className={`w-[30px] h-[30px] rounded-full border ${d.planned && (d.future || d.isToday) ? 'border-dashed border-orange-400/60' : 'border-white/[0.1]'} ${d.isToday ? 'gym-today' : ''}`} />
                  )}
                </span>
                <span className={`text-[11px] ${d.isToday ? 'text-white font-semibold' : 'text-zinc-500'}`}>{d.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}

/** The honest answer to "can I have a treat tonight?" */
export function TreatNight({ verdict, onHave, onMore }) {
  const [busy, setBusy] = useState(false);
  if (!verdict) return null;
  const { pick, title, text, enjoyed } = verdict;
  return (
    <Panel aria-label="Treat tonight" className="select-none px-5 py-5">
      <div className="flex items-start gap-4">
        <span className="w-14 h-14 rounded-2xl shrink-0 flex items-center justify-center" style={{ background: 'rgba(232,201,138,0.13)' }}><TreatGlyph name={pick?.name || title} size={32} className="text-[#e8c98a]" /></span>
        <div className="flex-1 min-w-0">
          <h3 className="text-[16px] font-semibold text-white leading-snug">{title}</h3>
          <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-400">{text}</p>
        </div>
        {enjoyed && <CheckIcon size={18} weight="bold" className="text-emerald-400 shrink-0 mt-0.5" />}
      </div>
      {!enjoyed && (
        <div className="mt-4 flex gap-2">
          {pick && <Primary className="flex-1 min-w-0 h-11" disabled={busy} onClick={async () => { triggerHaptic('success'); setBusy(true); try { await onHave(pick); } finally { setBusy(false); } }}><span className="truncate">Log {pick.name}</span></Primary>}
          <Pill className={`h-11 ${pick ? '' : 'flex-1'}`} onClick={onMore}>{pick ? 'Pick another' : 'See my treats'}</Pill>
        </div>
      )}
    </Panel>
  );
}

