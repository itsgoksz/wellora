import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PlayIcon } from '@phosphor-icons/react';
import { useStore } from '../../store/useStore';
import { triggerHaptic } from '../../utils/haptics';
import { LEVEL_KEYS, LEVEL_PARTS, METALS, metalTones } from '../../utils/gymEngine';
import { chapterNow } from '../../utils/gymJourney';
import AllTime from './AllTime';
import BodyMap from './BodyMap';
import CheckIn, { SeasonTrack } from './CheckIn';
import Medal from './Medal';
import SeasonReplay from './SeasonReplay';
import { Panel, Segments } from './kit';

const STATE = {
  resting: { label: 'Just worked', tones: ['#ffc08a', '#f58232', '#a8470c'] },
  ready: { label: 'Ready', tones: ['#8ff0c4', '#28b67f', '#0d6646'] },
  due: { label: 'Due', tones: ['#cdbcff', '#8d6bf0', '#4d2fa8'] },
  new: { label: 'Not yet', tones: null },
};
const VIEWS = [{ key: 'metal', label: 'Season' }, { key: 'rest', label: 'Recovery' }, { key: 'all', label: 'All time' }];
const SEEN = 'wellora_replay_seen';
const seenReplay = () => { try { return localStorage.getItem(SEEN); } catch { return null; } };

const metal = (tier) => METALS[tier].label.toLowerCase();
const agoText = (ago) => (ago === 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`);
const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const lower = (k) => LEVEL_PARTS[k].toLowerCase();

function goalLine(body) {
  if (body.next == null) return 'Every muscle is diamond. There is nothing above this.';
  if (body.next === 1) return body.missing.length === 7 ? 'Train a muscle once and it turns from stone to iron.' : `Train ${body.missing.length > 3 ? `the ${body.missing.length} muscles still in stone` : listOf(body.missing.map(lower))} once to wake the whole body.`;
  const n = body.missing.length;
  if (n === 7) return `Every muscle needs ${METALS[body.next].from} gym days to turn ${metal(body.next)}.`;
  return n > 3 ? `${7 - n} of 7 muscles are already ${metal(body.next)} or better.` : `Only ${listOf(body.missing.map(lower))} left to turn ${metal(body.next)}.`;
}

/** Every muscle starts each season as stone and turns to better metal as it is trained. The body is worth what its last muscle is worth. */
export default function MetalCard({ gym, nextLabel, today, plan, checkIns = {}, onCheckIn }) {
  const light = useStore((s) => s.theme) === 'light';
  const [view, setView] = useState('metal');
  const [sel, setSel] = useState(null);
  const [film, setFilm] = useState(null);
  const [seen, setSeen] = useState(seenReplay);
  const { body, muscles, season, lastSeason } = gym;
  const chapter = chapterNow(gym, today);
  const pick = (k) => { triggerHaptic('light'); setSel((c) => (c === k ? null : k)); };
  const play = (s) => {
    triggerHaptic('light');
    setFilm(s);
    if (!s.now) { setSeen(s.key); try { localStorage.setItem(SEEN, s.key); } catch { /* it is offered again next time */ } }
  };
  const all = view === 'all';
  // for the first weeks of a season, the one that just ended is offered until it has been watched
  const premiere = lastSeason && lastSeason.total >= 3 && season.day <= 21 && seen !== lastSeason.key;
  const ends = season.left === 0 ? 'Resets tomorrow' : `Resets in ${season.left + 1} days`;
  const rest = view === 'rest';
  const tones = (k) => (rest ? STATE[muscles[k].state].tones : metalTones(muscles[k].tier, light));
  const glow = metalTones(body.tier, light)[1];
  const m = sel && muscles[sel];
  const due = LEVEL_KEYS.filter((k) => muscles[k].state === 'due');
  const wins = gym.nextWins;
  const times = (n) => `${n} more gym ${n === 1 ? 'day' : 'days'}`;

  let note;
  const lead = !rest && gym.ahead > 0 ? ` You are ${gym.ahead} gym ${gym.ahead === 1 ? 'day' : 'days'} ahead of last season.` : '';
  if (m) {
    note = <><b className="font-semibold text-white">{LEVEL_PARTS[sel]}</b> {m.last ? `trained on ${m.days} ${m.days === 1 ? 'day' : 'days'} this season, last ${agoText(m.ago)}. ` : 'has no gym day yet. '}{m.toNext ? `${times(m.toNext)} to ${metal(m.tier + 1)}.` : 'It cannot go higher.'}</>;
  } else if (rest) {
    note = nextLabel ? <>Up next: <b className="font-semibold text-white">{nextLabel}</b>{due.length ? `. ${LEVEL_PARTS[due[0]]} has waited longest.` : '.'}</> : due.length ? `${listOf(due.map((k) => LEVEL_PARTS[k]))} could use a day soon.` : 'Tap a muscle to see when you last trained it.';
  } else if (!season.total) {
    note = gym.total ? 'A fresh season. Everything you earned before is under All time.' : 'A gym day counts once for every muscle you trained.';
  } else if (wins.length && nextLabel) {
    note = <>Your next <b className="font-semibold text-white">{nextLabel}</b> day turns {[...new Set(wins.map((k) => muscles[k].tier + 1))].map((t) => `${listOf(wins.filter((k) => muscles[k].tier + 1 === t).map(lower))} ${metal(t)}`).join(', and ')}.</>;
  } else {
    const k = gym.closest;
    note = k ? <>Train <b className="font-semibold text-white">{lower(k)}</b> to move up fastest: {times(muscles[k].toNext)} to {metal(muscles[k].tier + 1)}.</> : 'Diamond everywhere. Now it is about keeping the habit.';
  }

  return (
    <Panel aria-label="Muscle progress" className="select-none">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[430px] pointer-events-none transition-opacity duration-500" style={{ opacity: rest || all ? 0 : light ? 0.3 : 0.24, background: `radial-gradient(62% 58% at 50% 52%, ${glow}, transparent 72%)` }} />
      <div className="relative px-5 pt-5 pb-5">
        <div className="mb-5">
          <p className="flex items-center justify-between gap-3 text-[12.5px]"><span className="font-medium text-zinc-200">{season.label} {season.year}</span><span className="text-zinc-400 tabular-nums">{ends}</span></p>
          <SeasonTrack season={season} />
        </div>
        {premiere && (
          <button type="button" onClick={() => play(lastSeason)} className="mb-5 w-full p-3 rounded-[20px] flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform bg-white/[0.07]">
            <Medal tier={lastSeason.tier} size={40} />
            <span className="flex-1 min-w-0"><span className="block text-[14px] font-semibold text-white">Your last season is ready to watch</span><span className="block mt-0.5 text-[12.5px] text-zinc-400">{lastSeason.label}: {METALS[lastSeason.tier].label.toLowerCase()} body, {lastSeason.total} gym days</span></span>
            <span className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: '#ff8a3c', color: '#1d0d02' }}><PlayIcon weight="fill" size={17} /></span>
          </button>
        )}
        <Segments id="muscle-view" items={VIEWS} value={view} onChange={(v) => { triggerHaptic('light'); setSel(null); setView(v); }} className="mb-5 bg-white/[0.05]" />
        {all ? <AllTime gym={gym} onPlay={play} /> : <>
        {!rest && gym.total > 0 && onCheckIn && <CheckIn gym={gym} chapter={chapter} plan={plan} saved={checkIns[chapter.key]} lastSaved={chapter.last && checkIns[chapter.last.key]} onSave={onCheckIn} />}
        <div className="flex items-center gap-3.5">
          <Medal tier={body.tier} size={52} />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-[24px] leading-none font-semibold tracking-tight text-white">{METALS[body.tier].label} body</h3>
            <p className="mt-1.5 text-[12.5px] leading-snug text-zinc-400">{goalLine(body)}</p>
          </div>
          {season.total >= 3 && <button type="button" aria-label="Replay this season" onClick={() => play(season)} className="w-11 h-11 rounded-full bg-white/[0.08] flex items-center justify-center text-zinc-200 cursor-pointer shrink-0 active:scale-95 transition-transform"><PlayIcon weight="fill" size={16} /></button>}
        </div>
        {body.next != null && (
          <div className="mt-4 flex items-center gap-2.5">
            <div className="flex-1 h-2 rounded-full bg-white/[0.08] overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(body.pct)} aria-label={`Towards ${metal(body.next)}`}>
              <motion.div className="h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${Math.max(3, body.pct)}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                style={{ background: `linear-gradient(90deg, ${metalTones(body.tier, light)[1]}, ${METALS[body.next].tones[1]})` }} />
            </div>
            <span className="flex items-center gap-1.5 text-[12px] font-medium text-zinc-300"><Medal tier={body.next} size={18} />{METALS[body.next].label}</span>
          </div>
        )}

        <div className="mt-5 flex justify-center gap-6">
          {['front', 'back'].map((v) => <div key={v} className="w-[43%] max-w-[158px]"><BodyMap view={v} tones={tones} selected={sel} onPick={pick} light={light} label={`${v === 'front' ? 'Front' : 'Back'} of the body`} /></div>)}
        </div>

        <div className="mt-3 h-[58px] flex items-center justify-center">
          {rest ? (
            <div className="flex gap-5 text-[12px] text-zinc-400">{['resting', 'ready', 'due'].map((k) => <span key={k} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: STATE[k].tones[1] }} />{STATE[k].label}</span>)}</div>
          ) : (
            <ol className="w-full grid grid-cols-6" aria-label="Days a muscle needs for each metal">
              {METALS.slice(1).map((x, i) => (
                <li key={x.label} className="flex flex-col items-center text-center"><Medal tier={i + 1} size={20} /><span className="mt-1 text-[11px] leading-tight text-zinc-300">{x.label}</span><span className="text-[10.5px] leading-tight text-zinc-500 tabular-nums">{x.from} {x.from === 1 ? 'day' : 'days'}</span></li>
              ))}
            </ol>
          )}
        </div>

        <p className="mt-4 min-h-[2.7em] flex items-center justify-center text-center text-[13px] leading-snug text-zinc-400" aria-live="polite"><span>{note}{!m && lead}</span></p>

        <div className="mt-3 grid grid-cols-2 gap-x-6 border-t border-white/[0.07] pt-2">
          {LEVEL_KEYS.map((k) => {
            const x = muscles[k];
            const st = STATE[x.state];
            return (
              <button key={k} type="button" aria-pressed={sel === k} onClick={() => pick(k)} aria-label={`${LEVEL_PARTS[k]}, ${METALS[x.tier].label}, ${x.days} days`}
                className={`py-2.5 text-left cursor-pointer transition-opacity ${sel && sel !== k ? 'opacity-40' : ''}`}>
                <span className="flex items-center gap-2 text-[13.5px]">
                  {rest ? <span className="w-[18px] flex justify-center"><span className="w-2.5 h-2.5 rounded-full" style={{ background: st.tones ? st.tones[1] : 'rgba(128,128,140,0.4)' }} /></span> : <Medal tier={x.tier} size={18} />}
                  <span className="flex-1 font-medium text-zinc-200">{LEVEL_PARTS[k]}</span>
                  <span className="text-[12px] text-zinc-500 tabular-nums">{rest ? (x.ago == null ? 'Not yet' : x.ago === 0 ? 'Today' : `${x.ago}d ago`) : x.toNext ? `${x.days}/${METALS[x.tier + 1].from}` : x.days}</span>
                </span>
                {!rest && <span className="mt-2 block h-[4px] rounded-full bg-white/[0.08] overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${x.pct}%`, background: METALS[Math.min(x.tier + 1, METALS.length - 1)].tones[1], transition: 'width .8s cubic-bezier(.16,1,.3,1)' }} /></span>}
              </button>
            );
          })}
        </div>
        </>}
      </div>
      <AnimatePresence>{film && <SeasonReplay key={film.key} season={film} onClose={() => setFilm(null)} />}</AnimatePresence>
    </Panel>
  );
}
