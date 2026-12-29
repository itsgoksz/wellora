import { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Search, ScanBarcode, Mic, ImagePlus, Droplets, Plus, ArrowUp, Check, Gift, Footprints } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';
import { useBackClose } from '../../utils/backStack';
import { parseAndLogOffline } from '../../utils/offlineNlu';
import Shell, { primaryBtn } from './Shell';

const appear = (i) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.2 + i * 0.22 } });
const panel = 'rounded-[28px] bg-white/[0.04] border border-white/[0.09] p-3.5';

function LogDemo() {
  const rows = [
    [Search, 'Food database', 'Type a dish, pick the portion'],
    [ScanBarcode, 'Scan barcode', 'Point at any packet'],
    [Mic, 'Voice log', 'Just say what you ate'],
    [ImagePlus, 'Order screenshot', 'Swiggy or Zomato'],
    [Droplets, 'Add water', 'One glass, one tap'],
  ];
  return (
    <div className={panel}>
      <div className="space-y-1.5">
        {rows.map(([Icon, title, sub], i) => (
          <motion.div key={title} {...appear(i * 0.6)} className="flex items-center gap-3 rounded-2xl bg-white/[0.05] px-3 py-2">
            <span className="w-8 h-8 rounded-xl bg-white/[0.07] flex items-center justify-center text-violet-200"><Icon size={16} /></span>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-white leading-tight">{title}</span>
              <span className="block text-[11px] text-zinc-500">{sub}</span>
            </span>
          </motion.div>
        ))}
      </div>
      <motion.div className="mx-auto mt-3 w-12 h-12 rounded-full bg-violet-600 flex items-center justify-center text-white shadow-[0_0_30px_-4px_rgba(139,92,246,0.9)]"
        animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 1.8, repeat: Infinity }}>
        <Plus size={24} />
      </motion.div>
      <p className="mt-1.5 text-center text-[11px] text-zinc-500">Everything starts from this button</p>
    </div>
  );
}

function Bubble({ i = 0, mine, children }) {
  return (
    <motion.div {...appear(i)} className={`w-fit max-w-[90%] px-3.5 py-2 rounded-2xl text-[12.5px] leading-relaxed ${mine ? 'ml-auto rounded-br-md bg-violet-600 text-white' : 'rounded-bl-md bg-white/[0.08] text-zinc-100 [&_p+p]:mt-1.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4 [&_strong]:font-semibold'}`}>
      {mine ? children : <ReactMarkdown>{children}</ReactMarkdown>}
    </motion.div>
  );
}

function ChatBox({ children, placeholder }) {
  return (
    <div className={panel}>
      <div className="space-y-2 min-h-[190px]">{children}</div>
      <div className="mt-3 flex items-center gap-2 h-11 pl-4 pr-1.5 rounded-full bg-black/40 border border-white/10">
        <span className="flex-1 text-[12.5px] text-zinc-500">{placeholder}</span>
        <Mic size={16} className="text-zinc-400" />
        <span className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-zinc-950"><ArrowUp size={16} strokeWidth={2.6} /></span>
      </div>
    </div>
  );
}

const LOG = '2 idlis and a coffee for breakfast';
const RECALL = 'what was my breakfast';
const ASKS = ['can I eat a pizza?', 'what if I eat a samosa daily for a month', 'suggest a light dinner'];

/**
 * Runs Wellora's own on-phone chat engine for the demo, against a pretend day holding only that breakfast.
 * Nothing is logged: the engine only reads, and saving a meal is the chat screen's job.
 */
function useRealReplies() {
  return useMemo(() => {
    let meals = [];
    const ctx = { getMeals: () => meals, getWaterMl: () => 0 };
    const ask = (q) => { try { return parseAndLogOffline(q, ctx); } catch { return null; } };
    const logged = ask(LOG);
    if (logged?.type === 'food_log') {
      meals = [{ meal_name: logged.mealName, meal_type: 'breakfast', mealType: 'breakfast', calories: logged.calories, protein: logged.protein, carbs: logged.carbs, fats: logged.fats, fibre: logged.fibre, items: logged.items, created_at: new Date().toISOString() }];
    }
    const recall = ask(RECALL);
    const answers = ASKS.map((q) => ({ q, a: ask(q)?.reply || '' })).filter((x) => x.a);
    return { logged: logged?.reply || '', recall: recall?.reply || '', eaten: logged?.calories || 0, answers };
  }, []);
}

const ChatDemo = ({ replies }) => (
  <ChatBox placeholder='Try "2 idlis and a coffee"'>
    <Bubble i={0} mine>{LOG}</Bubble>
    <Bubble i={2}>{replies.logged}</Bubble>
    <Bubble i={4} mine>{RECALL}</Bubble>
    <Bubble i={6}>{replies.recall}</Bubble>
  </ChatBox>
);

// long answers are shown in part: enough to see the kind of thing Wellora says
const preview = (text) => text.split('\n\n').slice(0, 5).join('\n\n');

function AskDemo({ replies }) {
  const [pick, setPick] = useState(0);
  const chosen = replies.answers[pick] || replies.answers[0];
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap justify-center gap-1.5">
        {replies.answers.map((x, n) => (
          <button key={x.q} type="button" aria-pressed={n === pick} onClick={() => { triggerHaptic('light'); setPick(n); }}
            className={`px-3 py-1.5 rounded-full border text-[11.5px] cursor-pointer active:scale-95 transition ${n === pick ? 'border-violet-400 bg-violet-500/20 text-white' : 'border-white/10 bg-white/[0.04] text-zinc-400'}`}>
            {x.q}
          </button>
        ))}
      </div>
      <ChatBox placeholder="Tap a question above">
        {chosen && (
          <div key={chosen.q} className="space-y-2">
            <Bubble mine>{chosen.q}</Bubble>
            <Bubble i={1}>{preview(chosen.a)}</Bubble>
          </div>
        )}
      </ChatBox>
    </div>
  );
}

function OrderDemo() {
  return (
    <div className={`${panel} flex items-center justify-center gap-3 py-6`}>
      <motion.div {...appear(0)} className="w-[112px] rounded-2xl bg-white p-2.5 space-y-2.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-1">
            <div className="h-2 w-4/5 rounded-full bg-zinc-800" />
            <div className="h-1.5 w-1/2 rounded-full bg-zinc-300" />
          </div>
        ))}
        <p className="text-[9px] font-semibold text-zinc-500 text-center pt-1">Your order</p>
      </motion.div>
      <motion.div {...appear(2)}><ChevronRight size={20} className="text-violet-300" /></motion.div>
      <div className="space-y-2 w-[132px]">
        {['Masala dosa', 'Filter coffee', 'Vada'].map((name, i) => (
          <motion.div key={name} {...appear(3 + i)} className="flex items-center gap-2 rounded-xl bg-white/[0.07] px-2.5 py-2 text-[12px] text-zinc-100">
            <Check size={13} className="text-emerald-300 shrink-0" />{name}
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function DayDemo({ budget, replies }) {
  const eaten = replies.eaten;
  const share = Math.round(Math.min(1, eaten / budget) * 100);
  return (
    <div className={`${panel} space-y-2.5`}>
      <motion.div {...appear(0)} className="rounded-2xl bg-white/[0.05] p-3.5">
        <div className="flex items-baseline justify-between">
          <span className="font-display text-[26px] font-bold text-white tabular-nums">{(budget - eaten).toLocaleString()}</span>
          <span className="text-[11.5px] text-zinc-500">kcal left of {budget.toLocaleString()}</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400" initial={{ width: 0 }} animate={{ width: `${share}%` }} transition={{ delay: 0.5, duration: 0.8 }} />
        </div>
      </motion.div>
      <motion.div {...appear(1)} className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-white/[0.05] p-3"><Droplets size={16} className="text-cyan-300" /><p className="mt-1 text-[12px] text-zinc-300">Water, glass by glass</p></div>
        <div className="rounded-2xl bg-white/[0.05] p-3"><Footprints size={16} className="text-emerald-300" /><p className="mt-1 text-[12px] text-zinc-300">Steps, on your home screen too</p></div>
      </motion.div>
      <motion.div {...appear(2)} className="flex items-center gap-3 rounded-2xl bg-amber-400/10 border border-amber-300/20 p-3">
        <Gift size={20} className="text-amber-300 shrink-0" />
        <span className="text-[12.5px] text-amber-50 leading-snug">Move in the Arena to earn treats. They unlock only when you have really burned them off.</span>
      </motion.div>
    </div>
  );
}

const SLIDES = [
  { kicker: 'Log', title: 'Add food in seconds', sub: 'Tap + and choose whichever is quickest.', Demo: LogDemo },
  { kicker: 'Chat', title: 'Or just tell Wellora', sub: 'These are its real replies, worked out on your phone.', Demo: ChatDemo },
  { kicker: 'Ask', title: 'Check before you eat', sub: 'Real answers, using the plan you just made.', Demo: AskDemo },
  { kicker: 'Orders', title: 'Ordered in?', sub: 'Screenshot the order. It is read on your phone and never uploaded.', Demo: OrderDemo },
  { kicker: 'Your day', title: 'See it all, stay on track', sub: 'Calories, water, steps and treats in one place.', Demo: DayDemo },
];

export default function Tour({ budget, onBack, onFinish }) {
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  const go = (n) => { if (n < 0) return onBack(); if (n < SLIDES.length) { triggerHaptic('light'); setI(n); } };
  useBackClose(true, () => go(i - 1));
  const { kicker, title, sub, Demo } = SLIDES[i];
  const replies = useRealReplies();

  return (
    <Shell
      header={(
        <div className="flex items-center justify-between h-11">
          <div className="flex gap-1.5">
            {SLIDES.map((s, n) => (
              <button key={s.kicker} type="button" aria-label={s.title} onClick={() => go(n)} className={`h-1.5 rounded-full transition-all cursor-pointer ${n === i ? 'w-7 bg-violet-400' : 'w-2 bg-white/15'}`} />
            ))}
          </div>
          {!last && <button type="button" onClick={() => go(SLIDES.length - 1)} className="text-[13px] text-zinc-400 cursor-pointer">Skip</button>}
        </div>
      )}
      footer={last ? (
        <div className="space-y-1.5">
          <button type="button" onClick={() => onFinish('/search')} className={primaryBtn}>Log my first meal <ChevronRight size={18} /></button>
          <button type="button" onClick={() => onFinish('/dashboard')} className="w-full py-2.5 text-[13px] text-zinc-400 cursor-pointer">Go to my dashboard</button>
        </div>
      ) : (
        <button type="button" onClick={() => go(i + 1)} className={primaryBtn}>Next <ChevronRight size={18} /></button>
      )}
    >
      <AnimatePresence mode="wait">
        <motion.div key={i} className="my-auto touch-pan-y" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.2 }}
          drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2} onDragEnd={(e, info) => { if (info.offset.x < -60) go(i + 1); else if (info.offset.x > 60 && i > 0) go(i - 1); }}>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-violet-300 uppercase text-center">{kicker}</p>
          <h2 className="mt-1.5 font-display text-[27px] leading-tight font-bold tracking-tight text-white text-center">{title}</h2>
          <p className="mt-1.5 mb-5 text-[13.5px] text-zinc-400 text-center">{sub}</p>
          <Demo budget={budget} replies={replies} />
        </motion.div>
      </AnimatePresence>
    </Shell>
  );
}
