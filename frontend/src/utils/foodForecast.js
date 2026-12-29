/**
 * "What happens if I eat this for 4 days?" answered from the user's own plan.
 *
 * The app does the arithmetic, never a language model, so the same question always gets the same numbers.
 * Pure module: the plan, food lookup and exercise credit are passed in.
 */

const KCAL_PER_KG_FAT = 7700;
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const NUM = '(\\d+|one|two|three|four|five|six|seven|eight|nine|ten)';
const num = (s) => WORDS[s] || parseInt(s, 10);
const n0 = (v) => Math.round(v).toLocaleString('en-US');
const kg = (kcal) => (kcal / KCAL_PER_KG_FAT).toFixed(Math.abs(kcal) < 770 ? 2 : 1);
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;

let last = null; // the food being discussed, for "what if I have half?"
export function resetForecast() { last = null; }

const clean = (raw) => raw.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').replace(/[?!.]+$/, '').trim();

export function readDays(t) {
  let m = t.match(new RegExp(`\\b${NUM} (days?|weeks?|months?)\\b`));
  if (m) return Math.min(60, num(m[1]) * (m[2][0] === 'w' ? 7 : m[2][0] === 'm' ? 30 : 1));
  if (/\bfor (a|the|this|the whole|a whole|the entire) week\b|\bweek ?long\b|\b(every ?day|daily|each day) (this|next|for a) week\b|\ball week\b/.test(t)) return 7;
  if (/\bfor (a|the|this|a whole) month\b|\ball month\b/.test(t)) return 30;
  if (/\bevery ?day\b|\bdaily\b|\beach day\b/.test(t)) return 7;
  return null;
}

function readPortion(t) {
  if (/\bquarter\b/.test(t)) return 0.25;
  if (/\bhalf (of )?(a |an |the |it|that|portion|one)|\bhalf$|\bhalf (for|every|daily|a day)\b|\bhalf portion\b/.test(t)) return 0.5;
  const m = t.match(new RegExp(`\\b(?:eat|have|having|eating|take) ${NUM} (?!days?\\b|weeks?\\b|months?\\b|kcal|cal)`));
  if (m) return Math.min(10, num(m[1]));
  if (/\bdouble\b|\btwice a day\b/.test(t)) return 2;
  return null;
}

const readBurn = (t) => {
  const m = t.match(/\bburn(?:ing|t|ed)?\b[^.]*?\b(\d{2,4}) ?(?:k?cals?|calories)\b/);
  return m ? Math.min(3000, parseInt(m[1], 10)) : null;
};

const STOP = '(?= for\\b| every\\b| daily\\b| each\\b| in a row\\b| a day\\b| per day\\b| today\\b| tonight\\b| this\\b| next\\b| all\\b| and\\b| but\\b| if\\b| on top\\b| will\\b|,|\\.|\\?|$| (?:\\d+|one|two|three|four|five|six|seven) (?:days?|weeks?))';

function readFood(t) {
  const m = t.match(new RegExp(`\\b(?:eat|eating|ate|have|having|take|taking|order|drink|drinking) (.+?)${STOP}`))
    || t.match(/\b(?:will|would|does|can|is) (.+?) (?:make me|affect|ruin|stall|spoil|slow|going to)\b/);
  if (!m) return null;
  return m[1]
    .replace(/^(?:we |i )/, '')
    .replace(new RegExp(`^(?:(?:half|a quarter)(?: of)?|double|${NUM}(?! ?k?cal))(?: |$)`), '')
    .replace(/^(?:a |an |the |some |portion of )+/, '')
    .trim();
}

const NOT_FOOD = /^(?:it|that|this|them|one|the same|same)?$/;
const NOT_A_DISH = /\b(?:less|more|nothing|only|protein|carbs?|fats?|fibre|water|breakfast|lunch|dinner|meals?)\b|^\d+ ?(?:k?cals?|calories)(?: a day| daily)?$/;

/** Returns { reply } for a what-if about eating something, or null when the message is about anything else. */
export function forecastFood(raw, deps) {
  const t = clean(raw);
  if (!deps?.plan || /\b\d+(\.\d+)? ?(kg|kilos?)\b/.test(t)) return null;
  const fresh = last && Date.now() - last.ts < 10 * 60 * 1000;
  const days = readDays(t);
  const portion = readPortion(t);
  const burn = readBurn(t);
  const hypothetical = /\bwhat (?:will |would )?happens?\b|\bwhat if\b|\bif (?:i|we) (?:eat|have|had|ate|take|drink|order)\b|\bmake me (?:fat|gain|put on)\b|\b(?:affect|ruin|stall|spoil)\b.*\b(?:cut|diet|progress|weight|goal)\b/.test(t)
    || (days && /^(?:can|could|may|should) (?:i|we) (?:eat|have|drink)\b/.test(t));
  const followUp = fresh && t.split(' ').length <= 16 && (days || portion || burn)
    // a follow-up must read like one: anything that says what was eaten is a log, not a what-if
    && !/\b(?:had|ate|log(?:ged)?)\b/.test(t)
    && /^(?:(?:and|what|how|ok|okay|but|also|if)\b|i (?:also )?(?:burn|work|exercise)\b|for (?:a |the )?\w+ (?:days?|weeks?|month)$|half(?: a)?(?: portion| of it| instead)?$)/.test(t);
  if (!hypothetical && !followUp) return null;

  let phrase = readFood(t);
  let item = null;
  if (phrase == null || NOT_FOOD.test(phrase)) {
    if (!fresh) return null;
    item = last.item;
  } else {
    const own = phrase.match(/(\d{2,4}) ?(?:k?cals?|calories?)/);
    if (NOT_A_DISH.test(phrase)) return null;
    if (own) item = { n: phrase.replace(own[0], '').trim() || 'that food', cal: parseInt(own[1], 10), p: null, u: 'as you described it' };
    else item = deps.resolveFood?.(phrase)?.item || null;
    if (!item) return { reply: `I don't have **${phrase}** in my food list. Tell me its calories and I'll work it out, like "what if I eat a 600 kcal ${phrase} for ${plural(days || 4, 'day')}".` };
  }

  const ctx = { item, days: days || (fresh ? last.days : 1), portion: portion || (phrase == null || NOT_FOOD.test(phrase) ? last?.portion : 1) || 1, burn: burn ?? (followUp ? last.burn : null) };
  last = { ...ctx, ts: Date.now() };
  return { reply: describe(ctx, deps) };
}

function describe({ item, days, portion, burn }, { plan, profile, activeBurnCredit }) {
  const each = Math.round(item.cal * portion);
  const total = each * days;
  const target = plan.dailyCalorieTarget;
  const deficit = plan.goalType === 'lose_fat' ? Math.max(0, plan.tdee - target) : 0;
  const name = (item.n || item.name || 'that').replace(/\s*\([^)]*\)/g, '');
  const size = portion === 0.5 ? 'half of ' : portion === 0.25 ? 'a quarter of ' : portion > 1 ? `${portion} × ` : '';
  const title = `${size}${name}`;
  const out = [`**${title[0].toUpperCase()}${title.slice(1)}${days > 1 ? ` for ${days} days` : ''} = ${n0(total)} kcal**`, `That's ${n0(each)} kcal${days > 1 ? ' a day' : ''}${portion === 1 ? '' : ` (${portion} of ${item.u || item.unit || '1 serving'})`}, out of your daily ${n0(target)}.`];

  // Exercise counts only above what the budget already assumes
  const credit = burn && activeBurnCredit ? activeBurnCredit(plan, burn) : 0;
  const extra = Math.max(0, total - credit * days);
  const span = days > 1 ? `those ${days} days` : 'that day';

  let top;
  if (plan.goalType === 'lose_fat' && deficit > 0) {
    const planned = deficit * days;
    const lost = extra / deficit;
    top = extra === 0
      ? 'your extra exercise covers it, so your cut stays on track.'
      : extra >= planned
        ? `it cancels ${span === 'that day' ? 'the day' : 'the'}${days > 1 ? ` ${days} days` : ''} of fat loss${extra - planned >= 77 ? ` and adds about **${kg(extra - planned)} kg** of fat` : ''}. Your goal moves back about **${plural(Math.max(1, Math.round(lost)), 'day')}**.`
        : `you still lose fat, about **${kg(planned - extra)} kg** instead of ${kg(planned)} kg over ${span}. Your goal moves back about **${plural(Math.max(1, Math.round(lost)), 'day')}**.`;
  } else if (plan.goalType === 'maintain') {
    top = `about **${kg(extra)} kg** of weight gain over ${span}.`;
  } else {
    top = `about **${kg(extra)} kg** more gain than planned over ${span}, mostly fat.`;
  }
  out.push('', `**On top of your usual food:** ${top}`);

  const left = target - each;
  if (left < target * 0.4) {
    out.push(`**Inside your budget:** it would leave only ${n0(Math.max(0, left))} kcal for everything else that day, too little to eat properly. ${portion > 0.5 ? 'A smaller portion is the better choice.' : 'Have it less often.'}`);
  } else {
    out.push(`**Inside your budget:** no setback. Eat it and keep the rest of the day to **${n0(left)} kcal**.`);
  }
  if (portion === 1 && days >= 1) out.push(`**Half a portion:** ${n0(Math.round(item.cal / 2))} kcal${days > 1 ? `, ${n0(Math.round(item.cal / 2) * days)} over ${days} days` : ''}.`);

  const goalProtein = plan.macros?.proteinG;
  if (item.p != null && goalProtein && each >= 200 && item.p * portion * 4 < each * 0.15) {
    out.push('', `It gives only **${Math.round(item.p * portion)} g protein** of your ${goalProtein} g, so build the other meals around protein.`);
  }
  if (burn) {
    out.push('', credit > 0
      ? `Your budget already assumes your usual activity. Of the ${n0(burn)} kcal you burn${days > 1 ? ' each day' : ''}, about **${n0(credit)} kcal** counts as extra, and I have allowed for that above.`
      : `Your budget already assumes about that much activity, so the ${n0(burn)} kcal you burn does not pay for this a second time.`);
  } else if (extra > 0) {
    const perMin = 0.0525 * (profile?.currentWeightKg || 65); // brisk walking, above resting
    out.push('', `To burn one off instead: about **${n0(each / perMin)} minutes** of brisk walking on top of your usual day.`);
  }
  if (days >= 2) out.push('', 'The scale may read higher for a few days from water. That part is not fat.');
  // the chat only breaks lines on a blank one
  return out.filter(Boolean).join('\n\n');
}
