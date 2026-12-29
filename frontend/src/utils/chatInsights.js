import { MEAL_SLOTS, slotOf, slotLabel } from './mealSlots';
/**
 * Everyday questions about your own logs, answered on the device from what you have logged.
 * "what was my breakfast", "how many steps", "how was my week", "compare with yesterday", "did I eat enough",
 * "which has more protein, egg or paneer" and so on. Nothing here guesses a number: every figure comes from
 * the meals, water, steps or plan passed in.
 *
 *   deps = { plan, todayStr, selectedDate, getMeals(date), getWaterMl(date), getActivity(date), resolveFood }
 */

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shiftDay = (dateStr, n) => { const [y, m, d] = dateStr.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
const r = (n) => Math.round(Number(n) || 0);
const tot = (meals, k) => r(meals.reduce((a, m) => a + (Number(m[k]) || 0), 0));
const nameOf = (m) => (m.items && m.items.length > 1 ? m.items.map((i) => i.name).filter(Boolean).join(', ') : m.meal_name || m.name || 'Meal');
const clean = (s) => String(s || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

const SLOT_RX = [
  ['breakfast', /\bbreakfast\b/], ['lunch', /\blunch\b/], ['dinner', /\b(?:dinner|supper)\b/],
  ['morning_snack', /\bmorning\s+snacks?\b/], ['evening_snack', /\b(?:evening\s+snacks?|tea\s*time|snacks?)\b/],
];
const slotIn = (text) => (SLOT_RX.find(([, rx]) => rx.test(text)) || [])[0] || null;

export const QUESTION_START = /^(?:how|what|why|when|where|which|who|am|are|is|can|could|should|shall|will|would|do|does|did|have|has|was|were|explain|show|tell|give|check|list|compare|any)\b/;
export function looksLikeQuestion(text) {
  const t = String(text || '').toLowerCase().trim();
  return /\?\s*$/.test(t) || QUESTION_START.test(t);
}

function slotAnswer(slot, text, deps) {
  const day = deps.dateLabel || 'today';
  const meals = (deps.meals || []).filter((m) => slotOf(m) === slot);
  const nice = slotLabel(slot).toLowerCase();
  const yesNo = /^(?:did|have|has|was|were)\b/.test(text) && /\b(?:eat|have|had|log|logged|skip|skipped|miss|missed)\b/.test(text);
  if (!meals.length) {
    return yesNo || /\bwhat\b/.test(text)
      ? `You have not logged ${nice} ${day === 'today' ? 'today' : day} yet.${day === 'today' ? ` Tell me what you had, like "had 2 idlis for ${nice}".` : ''}`
      : `Nothing logged for ${nice} ${day === 'today' ? 'today' : day}.`;
  }
  const kcal = tot(meals, 'calories');
  if (/\b(?:calories?|kcal|how\s+(?:much|many))\b/.test(text) && !/\bwhat\b/.test(text)) {
    return `**${slotLabel(slot)}** ${day === 'today' ? 'today' : day}: **${kcal} kcal**, ${tot(meals, 'protein')} g protein, ${tot(meals, 'carbs')} g carbs, ${tot(meals, 'fats')} g fats.`;
  }
  const lines = meals.flatMap((m) => (m.items && m.items.length > 1
    ? m.items.map((i) => `• ${clean(i.name)}: **${r(i.calories)} kcal**`)
    : [`• ${clean(nameOf(m))}: **${r(m.calories)} kcal**`]));
  const budget = deps.plan ? Math.round(deps.plan.dailyCalorieTarget * ({ breakfast: 0.25, morning_snack: 0.1, lunch: 0.3, evening_snack: 0.1, dinner: 0.25 }[slot] || 0.2)) : 0;
  const note = !budget ? ''
    : kcal < budget * 0.7 ? `A light ${nice}, so there's more room later.`
    : kcal <= budget * 1.15 ? `Right about where ${nice} should be.`
    : `Bigger than your usual ${nice}. Keeping the next meal lighter will balance it.`;
  return [`**Your ${nice} ${day === 'today' ? 'today' : day}: ${kcal} kcal**, ${tot(meals, 'protein')} g protein`, lines.join('\n\n'), note].filter(Boolean).join('\n\n');
}

function dayTotals(deps, date) {
  const meals = deps.getMeals ? deps.getMeals(date) : [];
  return { date, meals, kcal: tot(meals, 'calories'), p: tot(meals, 'protein'), c: tot(meals, 'carbs'), f: tot(meals, 'fats') };
}

function weekAnswer(text, deps) {
  const today = deps.todayStr;
  const days = Array.from({ length: 7 }, (_, i) => dayTotals(deps, shiftDay(today, -i)));
  const logged = days.filter((d) => d.meals.length);
  if (!logged.length) return 'You have no meals logged in the last 7 days yet. Log a few and I can tell you how your week is going.';
  const avg = (k) => Math.round(logged.reduce((a, d) => a + d[k], 0) / logged.length);
  const target = deps.plan?.dailyCalorieTarget;
  const pt = deps.plan?.macros?.proteinG;
  const best = [...logged].sort((a, b) => Math.abs(a.kcal - (target || a.kcal)) - Math.abs(b.kcal - (target || b.kcal)))[0];
  const high = [...logged].sort((a, b) => b.kcal - a.kcal)[0];
  const nice = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' });
  const onTarget = target ? logged.filter((d) => Math.abs(d.kcal - target) <= target * 0.1).length : 0;
  const proteinHit = pt ? logged.filter((d) => d.p >= pt * 0.9).length : 0;
  const lines = [
    `• Days logged: **${logged.length} of 7**`,
    `• Average: **${avg('kcal')} kcal**${target ? ` (target ${target})` : ''}, **${avg('p')} g** protein`,
  ];
  if (target) lines.push(`• Within 10% of your calorie target: **${onTarget}** ${onTarget === 1 ? 'day' : 'days'}`);
  if (pt) lines.push(`• Protein goal reached: **${proteinHit}** ${proteinHit === 1 ? 'day' : 'days'}`);
  lines.push(`• Closest to target: **${nice(best.date)}** (${best.kcal} kcal)`, `• Biggest day: **${nice(high.date)}** (${high.kcal} kcal)`);
  const avgK = avg('kcal');
  const verdict = !target ? '' : avgK > target * 1.1 ? '\n\nYou are averaging **above** your target. A small trim most days would bring it back.' : avgK < target * 0.8 ? '\n\nYou are averaging well **below** your target. Under-eating makes the plan harder to keep, so make sure you are logging everything.' : '\n\nYour average is **close to your target**. Nice consistency.';
  return `**Your last 7 days**\n\n${lines.join('\n')}${verdict}`;
}

function compareAnswer(text, deps) {
  const today = deps.todayStr;
  const a = dayTotals(deps, today);
  const b = dayTotals(deps, shiftDay(today, /\bday\s+before\b/.test(text) ? -2 : -1));
  const bl = /\bday\s+before\b/.test(text) ? 'the day before yesterday' : 'yesterday';
  if (!b.meals.length) return `I have nothing logged for ${bl} to compare with.`;
  if (!a.meals.length) return `You have not logged anything today yet. ${bl[0].toUpperCase() + bl.slice(1)} you had **${b.kcal} kcal** and **${b.p} g** protein.`;
  const d = (x, y, u) => { const v = x - y; return v === 0 ? 'same' : `${v > 0 ? '+' : ''}${v} ${u}`; };
  return `**Today vs ${bl}**\n\n• Calories: **${a.kcal}** vs ${b.kcal} (${d(a.kcal, b.kcal, 'kcal')})\n• Protein: **${a.p} g** vs ${b.p} g (${d(a.p, b.p, 'g')})\n• Carbs: **${a.c} g** vs ${b.c} g (${d(a.c, b.c, 'g')})\n• Fats: **${a.f} g** vs ${b.f} g (${d(a.f, b.f, 'g')})`;
}

const MACRO_PICK = { protein: ['protein', 'protein'], carbs: ['carbs', 'carbs'], carb: ['carbs', 'carbs'], fat: ['fats', 'fat'], fats: ['fats', 'fat'], fibre: ['fibre', 'fibre'], fiber: ['fibre', 'fibre'], calories: ['calories', 'calories'], calorie: ['calories', 'calories'], kcal: ['calories', 'calories'] };

function topSources(text, deps) {
  const word = (text.match(/\b(protein|carbs?|fats?|fibre|fiber|calories?|kcal)\b/) || [])[1];
  if (!word) return null;
  const [key, label] = MACRO_PICK[word];
  const meals = deps.meals || [];
  const rows = [];
  for (const m of meals) {
    if (m.items && m.items.length > 1) for (const it of m.items) rows.push({ n: clean(it.name), v: Number(key === 'calories' ? it.calories : key === 'fats' ? (it.fat ?? it.fats) : it[key]) || 0 });
    else rows.push({ n: clean(nameOf(m)), v: Number(m[key]) || 0 });
  }
  const top = rows.filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 3);
  const day = deps.dateLabel || 'today';
  if (!top.length) return `Nothing logged ${day === 'today' ? 'today' : day} has any ${label} yet.`;
  const unit = key === 'calories' ? 'kcal' : 'g';
  return `**Most ${label} ${day === 'today' ? 'today' : day}**\n\n${top.map((x, i) => `${i + 1}. ${x.n}: **${r(x.v)} ${unit}**`).join('\n')}`;
}

function activityAnswer(text, deps) {
  const date = deps.date || deps.todayStr;
  const a = deps.getActivity ? deps.getActivity(date) : null;
  if (!a || (!a.steps && !a.active_calories && !a.distance_km)) {
    return `I do not have any steps or activity for ${date === deps.todayStr ? 'today' : 'that day'} yet. Connect a watch or Apple Health / Health Connect, or turn on step counting on the Home screen.`;
  }
  const lines = [];
  if (a.steps) lines.push(`• Steps: **${r(a.steps).toLocaleString('en-US')}**`);
  if (a.distance_km) lines.push(`• Distance: **${a.distance_km} km**`);
  if (a.active_calories) lines.push(`• Active burn: **${r(a.active_calories)} kcal**`);
  if (a.sleep_hours) lines.push(`• Sleep: **${a.sleep_hours} h**`);
  if (a.resting_heart_rate) lines.push(`• Resting heart rate: **${r(a.resting_heart_rate)} bpm**`);
  const verdict = a.steps >= 8000 ? '\n\nYou have passed the 8,000-step mark. Well done.' : a.steps ? `\n\n${(8000 - a.steps).toLocaleString('en-US')} steps to reach 8,000.` : '';
  return `**Your activity ${date === deps.todayStr ? 'today' : 'that day'}**\n\n${lines.join('\n')}${verdict}`;
}

function waterAnswer(deps) {
  const target = deps.plan?.waterTargetMl || 2800;
  const ml = deps.getWaterMl ? deps.getWaterMl(deps.date || deps.todayStr) : 0;
  const pct = Math.round((ml / target) * 100);
  const left = Math.max(0, target - ml);
  return `**Hydration**\n\n• Logged: **${ml} ml** of ${target} ml (${pct}%)\n• ${left > 0 ? `Left: **${left} ml**, about ${Math.ceil(left / 250)} glasses` : 'Goal reached'}`;
}

function enoughAnswer(text, deps) {
  const plan = deps.plan;
  const meals = deps.meals || [];
  if (!plan) return null;
  const eaten = tot(meals, 'calories');
  const target = plan.dailyCalorieTarget;
  const pEaten = tot(meals, 'protein');
  const pt = plan.macros.proteinG;
  if (!meals.length) return `You have not logged any food ${deps.dateLabel === 'today' || !deps.dateLabel ? 'today' : deps.dateLabel} yet, so I cannot tell. Your target is **${target} kcal** and **${pt} g** protein.`;
  const isToday = !deps.dateLabel || deps.dateLabel === 'today';
  const hour = new Date().getHours() + new Date().getMinutes() / 60;
  const expected = isToday ? Math.min(1, Math.max(0.08, (hour - 6) / 16)) : 1;
  const pace = eaten / (target * expected);
  let verdict;
  if (!isToday) verdict = eaten > target * 1.1 ? `You went **${eaten - target} kcal over** that day.` : eaten < target * 0.85 ? `You finished **${target - eaten} kcal under** that day.` : 'You landed close to your target.';
  else if (eaten > target) verdict = `You are **${eaten - target} kcal over** your budget for today.`;
  else if (pace > 1.25) verdict = `You are eating a bit **ahead of pace** for this time of day, with ${target - eaten} kcal left.`;
  else if (pace < 0.6) verdict = `You are **behind** on food for this time of day. You still have **${target - eaten} kcal** to eat, so do not skip your next meal.`;
  else verdict = `You are **on pace**, with **${target - eaten} kcal** left.`;
  const pv = pEaten >= pt ? `Protein: **${pEaten} g**, goal reached.` : `Protein: **${pEaten} of ${pt} g**, ${pt - pEaten} g to go.`;
  return `${verdict}\n\n• Calories: **${eaten} of ${target} kcal**\n• ${pv}`;
}

function countAnswer(deps) {
  const meals = deps.meals || [];
  const day = deps.dateLabel || 'today';
  if (!meals.length) return `You have not logged any meals ${day === 'today' ? 'today' : day} yet.`;
  const slots = MEAL_SLOTS.filter((s) => meals.some((m) => slotOf(m) === s.key)).map((s) => s.label.toLowerCase());
  return `You have logged **${meals.length}** ${meals.length === 1 ? 'entry' : 'entries'} ${day === 'today' ? 'today' : day}, across ${slots.join(', ')}, adding up to **${tot(meals, 'calories')} kcal**.`;
}

function lastMealAnswer(deps) {
  const meals = [...(deps.getMeals ? deps.getMeals(deps.todayStr) : [])].filter((m) => m.created_at).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  if (!meals.length) return 'You have not logged anything today yet.';
  const m = meals[0];
  const t = new Date(m.created_at);
  const mins = Math.round((Date.now() - t.getTime()) / 60000);
  const ago = mins < 2 ? 'just now' : mins < 90 ? `${mins} minutes ago` : `${Math.round(mins / 60)} hours ago`;
  return `You last logged **${clean(nameOf(m))}** at **${t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}** (${ago}).`;
}

function streakAnswer(deps) {
  const has = (i) => (deps.getMeals(shiftDay(deps.todayStr, -i)) || []).length > 0;
  let total = 0;
  for (let i = 0; i < 60; i += 1) if (has(i)) total += 1;
  // A streak keeps going if today is not logged yet but yesterday was
  const start = has(0) ? 0 : 1;
  let s = 0;
  for (let i = start; i < 60 && has(i); i += 1) s += 1;
  return s ? `You are on a **${s}-day** logging streak${start ? ' (log something today to keep it going)' : ''}. You have logged on **${total}** of the last 60 days.` : 'You have not logged in the last two days. Log a meal today to start a new streak.';
}

function foodVs(text, deps) {
  if (!deps.resolveFood) return null;
  // Drop the lead-in ("which has more protein,") and read "A or B" / "A vs B" from what is left
  const tail = text.replace(/^(?:compare\s+)?(?:(?:which|what)\b.*?\b(?:protein|carbs?|fats?|fibre|fiber|calories?|kcal|healthier|better)\b\s*(?:,|:|\bin\b|\bbetween\b)?\s*)?/, '');
  const m = tail.match(/^(?:an?\s+|the\s+)?([a-z][a-z ]{1,24}?)\s+(?:or|vs\.?|versus)\s+(?:an?\s+|the\s+)?([a-z][a-z ]{1,24}?)\s*\??$/);
  if (!m) return null;
  const nameB = m[m.length - 1].trim();
  const nameA = m[m.length - 2].trim();
  const a = deps.resolveFood(nameA)?.item;
  const b = deps.resolveFood(nameB)?.item;
  if (!a || !b || a === b) return null;
  const word = (text.match(/\b(protein|carbs?|fats?|fibre|fiber|calories?|kcal)\b/) || [])[1];
  const row = (it) => `• **${clean(it.n)}** (${it.u || 'per serving'}): ${r(it.cal)} kcal, ${it.p} g protein, ${it.c} g carbs, ${it.f} g fat`;
  let pick = '';
  if (word) {
    const key = { protein: 'p', carb: 'c', carbs: 'c', fat: 'f', fats: 'f', fibre: 'fb', fiber: 'fb', calorie: 'cal', calories: 'cal', kcal: 'cal' }[word];
    const va = Number(a[key]) || 0; const vb = Number(b[key]) || 0;
    const lowWanted = /\b(?:less|lower|fewer|lighter)\b/.test(text);
    const win = (lowWanted ? va < vb : va > vb) ? a : b;
    pick = va === vb ? `\n\nThey are the same for ${word}.` : `\n\n**${clean(win.n)}** has ${lowWanted ? 'less' : 'more'} ${word}. Note the portions differ, so compare per serving as shown.`;
  }
  return `**${clean(a.n)} vs ${clean(b.n)}**\n\n${row(a)}\n${row(b)}${pick}`;
}

export function helpReply() {
  return `I can log your food and answer questions about your day. Try:\n\n• "had 2 idlis and a coffee" to log\n• "what was my breakfast" or "what did I eat yesterday"\n• "how much protein left" or "did I eat enough"\n• "how many steps today" or "how much water"\n• "how was my week" or "compare with yesterday"\n• "which has more protein, egg or paneer"\n• "can I eat a pizza" or "why is my protein so high"\n• "suggest a high protein dinner"`;
}

/** Returns a reply string, or null when the message is not one of these questions. */
export function answerInsight(text, deps) {
  const t = String(text || '').toLowerCase().replace(/[’]/g, "'").trim();
  if (!t) return null;
  const q = looksLikeQuestion(t);

  if (/^(?:help|what\s+can\s+you\s+do|what\s+do\s+you\s+do|how\s+do\s+(?:i|you)\s+use\s+(?:this|you)|how\s+does\s+this\s+work|commands?)\??$/.test(t)) return helpReply();
  if (/^(?:thanks?|thank\s+you|thx|ty|cool|great|awesome|nice|ok(?:ay)?)[.!\s]*$/.test(t)) return 'Happy to help. Just tell me when you eat something.';
  if (/^(?:hi|hello|hey|yo|good\s+(?:morning|afternoon|evening))[.!\s]*$/.test(t)) return 'Hi! What have you eaten today? You can say it the way you would to a friend, like "2 idlis and a coffee".';

  if (!q) return null;

  const vs = foodVs(t, deps);
  if (vs) return vs;

  // Steps, distance, burn, sleep
  if (/\b(?:steps?|walked|walk|distance|how\s+far|burn(?:ed|t)?|active|sleep|slept|heart\s*rate|workout|exercise)\b/.test(t) && !/\b(?:eat|ate|food|meal|breakfast|lunch|dinner)\b/.test(t)) return activityAnswer(t, deps);

  // Water
  if (/\b(?:water|hydrat\w*|drink|drank|fluids?)\b/.test(t) && !/\b(?:eat|food|meal)\b/.test(t)) return waterAnswer(deps);

  // Week / averages / streak / compare
  if (/\b(?:this\s+week|last\s+week|past\s+week|last\s+7\s+days|week(?:ly)?|average|avg)\b/.test(t)) return weekAnswer(t, deps);
  if (/\b(?:streak|how\s+many\s+days\s+(?:have\s+i|did\s+i)\s+(?:log|logged|track|tracked))\b/.test(t)) return streakAnswer(deps);
  if (/\b(?:compare|compared|versus|vs\.?|than\s+yesterday|from\s+yesterday|since\s+yesterday|like\s+yesterday)\b/.test(t) && /\b(?:yesterday|today|day\s+before)\b/.test(t)) return compareAnswer(t, deps);
  if (/\b(?:more|less|fewer|better|worse|higher|lower)\s+(?:\w+\s+)?than\s+(?:yesterday|usual|normal)\b/.test(t) || /\bdid\s+i\s+eat\s+(?:more|less)\b/.test(t)) return compareAnswer(t, deps);

  // Which food gave the most...
  if (/\b(?:most|highest|top|biggest|best)\b/.test(t) && /\b(?:protein|carbs?|fats?|fibre|fiber|calories?|kcal)\b/.test(t) && /\b(?:food|meal|item|thing|source|dish|eat|ate|had|gave|give|from)\b/.test(t)) return topSources(t, deps);

  // Meal slot questions: "what was my breakfast", "did I have lunch", "dinner calories"
  const slot = slotIn(t);
  if (slot && !/\b(?:suggest|recommend|idea|options?|should\s+i|what\s+(?:can|could|to)\s+i|usual|same\s+as|repeat|copy)\b/.test(t)) return slotAnswer(slot, t, deps);

  // Counts and times
  if (/\bhow\s+many\s+(?:meals?|entries|items|things|times)\b/.test(t)) return countAnswer(deps);
  if (/\bwhen\s+(?:did\s+i|was\s+my)\s+(?:last|latest)\b|\blast\s+time\s+i\s+(?:ate|had|ate)\b/.test(t)) return lastMealAnswer(deps);

  // "Am I eating enough / too much / on pace", "how is my day going"
  if (/\b(?:eating|eaten|ate)\s+(?:enough|too\s+(?:much|little)|well|right)\b|\b(?:enough|too\s+much|too\s+little)\s+(?:food|calories?|today)\b|\bhow(?:'s|\s+is|\s+was)\s+(?:my|the)\s+(?:day|today|eating|diet|intake)\b|\bhow\s+am\s+i\s+(?:doing|eating)\s+today\b|\bam\s+i\s+(?:on\s+(?:pace|track)\s+today|over|under)\b/.test(t)) return enoughAnswer(t, deps);

  return null;
}
