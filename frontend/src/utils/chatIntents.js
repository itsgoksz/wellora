import { isSuggestionRequest } from './mealSuggester';
import { answerInsight } from './chatInsights';
/**
 * Plan-aware question answering for the offline chat.
 *
 * Instead of matching exact phrases, a message is normalised (spelling fixed against a small vocabulary),
 * scored for intent, and answered from the user's own plan and logs. Every number comes from the plan
 * engine, never from guesswork. Short-term memory lets "and carbs?" follow "how much protein?".
 *
 * Pure module: all data is passed in through `deps`, so it can be tested without the app.
 *   deps = { profile, plan, meals, weightHistory, resolveFood, calc, activityLabel }
 */

// ── Vocabulary: canonical word -> variants (and typos) ──
const SYN = {
  protein: ['protein', 'proteins', 'protien', 'proteen', 'protine', 'prot', 'whey'],
  carbs: ['carb', 'carbs', 'carbohydrate', 'carbohydrates', 'carbo', 'carbos'],
  fats: ['fat', 'fats', 'fatty', 'lipids'],
  fibre: ['fibre', 'fiber', 'fibres', 'fibers'],
  calories: ['calorie', 'calories', 'kcal', 'kcals', 'cal', 'cals'],
  water: ['water', 'hydration', 'hydrate', 'fluid', 'fluids'],
};
const CANON = {};
for (const [k, list] of Object.entries(SYN)) for (const w of list) CANON[w] = k;
const FUZZY_KEYS = Object.keys(CANON).filter((w) => w.length >= 5);

function editDistance1(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (a.length < b.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function canonToken(t) {
  if (CANON[t]) return CANON[t];
  if (t.length >= 5) {
    const hit = FUZZY_KEYS.find((k) => editDistance1(t, k));
    if (hit) return CANON[hit];
  }
  return null;
}

/** Normalised text plus the macro / topic words found in it. */
function analyse(raw) {
  const text = raw.toLowerCase().replace(/[’']/g, "'").replace(/\bwhat's\b/g, 'what is').replace(/\bwhats\b/g, 'what is').replace(/\bhow's\b/g, 'how is').replace(/\bit's\b/g, 'it is').replace(/\bi'm\b/g, 'i am').replace(/\bdon't\b/g, 'do not').trim();
  const tokens = text.replace(/[^a-z0-9.\s/-]/g, ' ').split(/\s+/).filter(Boolean);
  const topics = [];
  for (const t of tokens) {
    const c = canonToken(t);
    if (c && !topics.includes(c)) topics.push(c);
  }
  return { text, tokens, topics, macro: topics.find((t) => t !== 'water') || null, hasWater: topics.includes('water') };
}

// ── Which day is the user asking about? ──
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// "on 19th", "on the 19th december", "dec 19", "19 dec", "on 19/12"
const CAL_PHRASES = [
  { re: new RegExp('\\b(?:on\\s+|for\\s+|from\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MONTH_RE + '\\b(?:\\s+(\\d{4}))?', 'i'), day: 1, month: 2, year: 3 },
  { re: new RegExp('\\b(?:on\\s+|for\\s+|from\\s+)?' + MONTH_RE + '\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?', 'i'), day: 2, month: 1, year: 3 },
  { re: /\b(?:on|for|from|the)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i, day: 1 },
  { re: /\bon\s+(\d{1,2})[/-](\d{1,2})\b/i, day: 1, monthNum: 2 },
];

/** A calendar date named in the text ("19th", "dec 19"), as YYYY-MM-DD, or null. Never a future day. */
export function parseCalendarDate(text, todayStr) {
  const today = new Date(todayStr + 'T00:00:00');
  for (const p of CAL_PHRASES) {
    const m = text.match(p.re);
    if (!m) continue;
    const day = parseInt(m[p.day], 10);
    let month = today.getMonth();
    let year = today.getFullYear();
    let monthGiven = false;
    if (p.month) { month = MONTHS.indexOf(m[p.month].slice(0, 3).toLowerCase()); monthGiven = true; }
    if (p.monthNum) { month = parseInt(m[p.monthNum], 10) - 1; monthGiven = true; }
    if (p.year && m[p.year]) year = parseInt(m[p.year], 10);
    if (month < 0 || month > 11 || day < 1 || day > 31) continue;
    let d = new Date(year, month, day);
    if (d.getMonth() !== month) continue; // 31 Feb and the like
    if (d > today) {
      if (monthGiven && !(p.year && m[p.year])) d = new Date(year - 1, month, day);
      else if (!monthGiven) d = new Date(year, month - 1, day);
      if (d > today || d.getDate() !== day) continue;
    }
    return ymd(d);
  }
  return null;
}

/** The text without any date phrase in it, so the rest can be read as food. */
export function stripDatePhrases(text) {
  let out = text;
  for (const p of CAL_PHRASES) out = out.replace(new RegExp(p.re.source, 'gi'), ' ');
  return out.replace(/\b(?:on|last)\s+(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi, ' ').replace(/\s+/g, ' ').trim();
}

/** Reads "yesterday", "on monday", "3 days ago", "on 19th" from the text; falls back to the day open on the dashboard. */
export function resolveDateRef(text, selectedDate, todayStr) {
  const today = new Date(todayStr + 'T00:00:00');
  const shift = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return d; };
  let d = null;
  if (/\bday\s+before\s+yesterday\b/.test(text)) d = shift(2);
  else if (/\byesterday\b|\blast\s+night\b/.test(text)) d = shift(1);
  else if (/\b(\d+)\s+days?\s+ago\b/.test(text)) d = shift(parseInt(text.match(/\b(\d+)\s+days?\s+ago\b/)[1], 10));
  else if (/\b(?:today|tonight|this\s+morning)\b/.test(text)) d = today;
  else if (parseCalendarDate(text, todayStr)) d = new Date(parseCalendarDate(text, todayStr) + 'T00:00:00');
  else {
    const dm = text.match(new RegExp('\\b(?:on\\s+|last\\s+)?(' + DAYS.join('|') + ')\\b'));
    if (dm) { const idx = DAYS.indexOf(dm[1]); let back = (today.getDay() - idx + 7) % 7; if (back === 0) back = 7; d = shift(back); }
  }
  const implied = !d;
  const date = d ? ymd(d) : (selectedDate || todayStr);
  const diff = Math.round((today - new Date(date + 'T00:00:00')) / 86400000);
  const label = diff === 0 ? 'today' : diff === 1 ? 'yesterday' : new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  const short = new Date(date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const note = diff === 0 ? '' : `_Showing ${diff === 1 ? 'yesterday' : new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' })}, ${short}${implied ? ', the day open on your dashboard' : ''}_\n\n`;
  return { date, label, isToday: diff === 0, note };
}

// ── Short-term memory for follow-ups ──
let memory = { intent: null, ts: 0 };
const remember = (intent) => { memory = { intent, ts: Date.now() }; };
export function resetChatMemory() { memory = { intent: null, ts: 0 }; }

const LOGGING_START = /^(?:i\s+)?(?:had|ate|have|eaten|drank|took|just\s+had|just\s+ate|log|add|record|track|note)\b/;
const QUESTION_START = /^(?:how|what|why|when|where|which|who|am|are|is|can|could|should|shall|will|would|do|does|did|explain|show|tell|give|check|any|so|and|ok|okay|also|but)\b/;

const round = (n) => Math.round(n);
const sum = (meals, k) => round(meals.reduce((a, m) => a + (Number(m[k]) || 0), 0));
const LABEL = { protein: 'Protein', carbs: 'Carbs', fats: 'Fats', fibre: 'Fibre' };
const TARGET_KEY = { protein: 'proteinG', carbs: 'carbsG', fats: 'fatsG', fibre: 'fibreG' };
const MEAL_KEY = { protein: 'protein', carbs: 'carbs', fats: 'fats', fibre: 'fibre' };

function goalWords(plan) {
  const g = plan.goalType;
  return g === 'lose_fat' ? 'fat loss' : g === 'build_muscle' ? 'muscle gain' : g === 'gain_weight' ? 'weight gain' : 'maintenance';
}

// ── Answer builders ──
function macroStatus(macro, d) {
  const { plan, meals } = d;
  if (macro === 'calories') {
    const eaten = sum(meals, 'calories');
    const left = plan.dailyCalorieTarget - eaten;
    return `**Calories**\n\n• Target: **${plan.dailyCalorieTarget} kcal** (${goalWords(plan)})\n• Eaten: **${eaten} kcal**\n• ${left >= 0 ? `Left: **${left} kcal**` : `Over by: **${-left} kcal**`}`;
  }
  const t = plan.macros[TARGET_KEY[macro]];
  const eaten = sum(meals, MEAL_KEY[macro]);
  const left = t - eaten;
  let note = '';
  if (macro === 'protein' && left > 0 && (!d.dateLabel || d.dateLabel === 'today')) note = `\n\nTip: ${left > 40 ? 'spread it over your remaining meals, about ' + Math.ceil(left / 2) + ' g each for two meals' : 'one protein-rich item should do it'}.`;
  if ((macro === 'fats' || macro === 'carbs') && left < 0) note = `\n\nYou are over by ${-left} g. One day over is fine; it is the weekly average that counts.`;
  return `**${LABEL[macro]}**\n\n• Target: **${t} g**\n• Eaten: **${eaten} g**\n• ${left >= 0 ? `Left: **${left} g**` : `Over by: **${-left} g**`}${note}`;
}

function explain(macro, d) {
  const { plan, profile, activityLabel } = d;
  const r = plan.rationale || {};
  const k = plan.dailyCalorieTarget;
  const m = plan.macros;
  if (macro === 'calories' || !macro) {
    const base = `Your body burns about **${plan.bmr} kcal** at rest. Times your activity level (${activityLabel || profile.activityLevel}, ×${plan.activityMultiplier}) that gives a maintenance of **${plan.tdee} kcal**${r.calibrationKcal ? `, including a ${r.calibrationKcal > 0 ? '+' : ''}${r.calibrationKcal} kcal adjustment learned from your own weight and food logs` : ''}.`;
    let goal;
    if (plan.goalType === 'lose_fat') goal = `For fat loss at **${plan.effectiveWeeklyLossKg} kg/week** we subtract **${plan.dailyDeficit} kcal**, giving **${k} kcal**.${plan.isFloorEnforced ? ` (Raised to the safety floor of ${plan.safetyFloor} kcal.)` : ''}`;
    else if (plan.goalType === 'maintain') goal = `For maintenance you eat that amount: **${k} kcal**.`;
    else goal = `For ${goalWords(plan)} we add **${plan.dailySurplus} kcal**, giving **${k} kcal**.`;
    return `**How your calories are worked out**\n\n${base}\n\n${goal}`;
  }
  if (macro === 'protein') {
    const why = plan.goalType === 'lose_fat' ? 'Protein stays high in a deficit to protect your muscle.' : plan.goalType === 'maintain' ? 'This keeps the muscle you have.' : 'This gives your muscles what they need to grow.';
    return `**Why ${m.proteinG} g protein**\n\n• ${r.proteinPerKg} g per kg of your ${r.proteinBasis} (${r.proteinBasisKg} kg) = **${m.proteinG} g**\n• That is ${r.proteinPct}% of your calories\n\n${why}${r.proteinBasis === 'lean mass' ? ' It is based on your lean mass from your scale, so it follows your body composition.' : ''}`;
  }
  if (macro === 'carbs') {
    const rem = k - m.proteinG * 4 - m.fatsG * 9;
    return `**Why ${m.carbsG} g carbs**\n\nCarbs are what is left after protein and fats:\n\n• ${k} kcal − ${m.proteinG * 4} (protein) − ${m.fatsG * 9} (fats) = ${rem} kcal\n• ${rem} ÷ 4 = **${m.carbsG} g** (${r.carbsPct}% of calories)\n\nIf this feels high, your calorie budget is driven by maintenance, and that depends on the activity level you chose (${activityLabel || profile.activityLevel}). If your weight is not moving after two weeks, try one level lower.`;
  }
  if (macro === 'fats') {
    return `**Why ${m.fatsG} g fats**\n\n• About ${r.fatsPct}% of your calories, never below 0.6 g per kg of body weight or 20% of calories\n• Fats keep hormones and vitamin absorption healthy, so we do not cut them to the bone.`;
  }
  if (macro === 'fibre') {
    return `**Why ${m.fibreG} g fibre**\n\n14 g per 1,000 kcal eaten, with a minimum of 25 g (women) or 30 g (men) and a maximum of 45 g.`;
  }
  return null;
}

function whatIfPace(pace, d) {
  const { profile, plan, calc } = d;
  const goalType = plan.requestedGoalType || plan.goalType;
  if (goalType === 'maintain') return `You are on a maintenance plan, so there is no weekly pace. Change your goal in the plan screen to try ${pace} kg/week.`;
  const p2 = calc({ ...profile, weeklyPaceKg: pace, goalType });
  const diff = p2.dailyCalorieTarget - plan.dailyCalorieTarget;
  const verb = goalType === 'lose_fat' ? 'losing' : 'gaining';
  const eff = goalType === 'lose_fat' ? p2.effectiveWeeklyLossKg : p2.effectiveWeeklyGainKg;
  let out = `**${verb[0].toUpperCase() + verb.slice(1)} ${pace} kg/week**\n\n• Calories: **${p2.dailyCalorieTarget} kcal/day** (${diff === 0 ? 'same as now' : (diff > 0 ? '+' : '') + diff + ' vs now'})\n• Protein: **${p2.macros.proteinG} g**, carbs **${p2.macros.carbsG} g**, fats **${p2.macros.fatsG} g**`;
  if (Math.abs(eff - pace) > 0.03) out += `\n• Realistic pace with safe limits: **${eff} kg/week**`;
  if (goalType === 'lose_fat' && p2.paceExceedsSafe) out += `\n\nHeads-up: at your body fat level, ${pace} kg/week will probably cost some muscle as well as fat. About **${p2.safeMaxPaceKg} kg/week** or slower keeps muscle.`;
  else if (goalType === 'lose_fat') out += `\n\nThis pace should keep your muscle.`;
  out += `\n\nOpen your plan and use "Custom pace" to apply it.`;
  return out;
}

function foodCheck(name, d) {
  const { plan, meals, resolveFood } = d;
  const hit = resolveFood ? resolveFood(name) : null;
  const it = hit?.item;
  if (!it) return null;
  const eaten = sum(meals, 'calories');
  const left = plan.dailyCalorieTarget - eaten;
  const pLeft = plan.macros.proteinG - sum(meals, 'protein');
  const kcal = round(it.cal);
  let verdict;
  let after = '';
  if (left <= 0) verdict = `**Maybe not today.** You've already used your budget, so this would put you ${kcal} kcal over.`;
  else if (kcal > left) verdict = `**Better to have half.** A full one is ${kcal - left} kcal more than the ${left} kcal you have left.`;
  else {
    verdict = kcal > left * 0.6 ? '**Yes, though it\'s a big share of what\'s left.**' : '**Yes, go for it.**';
    after = `You'd still have **${(left - kcal).toLocaleString('en-US')} kcal** left today.`;
  }
  const prot = it.p >= 15 && pLeft > 0 ? `It also gives ${round(it.p)} g of the ${pLeft} g protein you still need.` : '';
  return [verdict, `${foodName(it).replace(/\s*\([^)]*\)/g, '')}, ${foodUnit(it)}: **${kcal} kcal**.`, `${it.p} g protein · ${it.c} g carbs · ${it.f} g fat`, after, prot, `Say "had ${name}" and I'll log it.`].filter(Boolean).join('\n\n');
}

// "how many calories do chicken skewers have", "how much protein in paneer tikka", "calories in a banana"
const NUTRIENT_WORD = { calories: 'cal', calorie: 'cal', kcal: 'cal', protein: 'p', carbs: 'c', carb: 'c', fats: 'f', fat: 'f', fibre: 'fb', fiber: 'fb' };
const foodName = (it) => it.n || it.name || '';
const foodUnit = (it) => it.u || it.unit || 'per serving';
function foodFacts(text, d) {
  const m = text.match(/^(?:how\s+(?:many|much)|what(?:'s|\s+is|\s+are)(?:\s+the)?)\s+(calories?|kcal|protein|carbs?|fats?|fibre|fiber)\s+(?:are\s+|is\s+)?(?:(?:does|do|in|of|for|has|have|there\s+in|are\s+in)\b)?\s*(?:a\s+|an\s+|the\s+|some\s+|one\s+|1\s+)?(.+?)\s*(?:have|has|contain|contains|got|there)?\??$/);
  if (!m) return null;
  const food = m[2].replace(/\s+(?:have|has|contain|contains|got)$/, '').trim();
  if (!food || /^(?:my|i|me|today|yesterday|left|remaining|should|do\s+i|did\s+i|am\s+i|the\s+day|this|that|it)\b/.test(food) || /\b(?:left|remaining|should\s+i|today|yesterday|so\s+far|target|goal|eaten|need)\b/.test(food)) return null;
  const hit = d.resolveFood ? d.resolveFood(food) : null;
  const it = hit?.item;
  if (!it) return null;
  const key = NUTRIENT_WORD[m[1]];
  const unit = foodUnit(it);
  const lead = key === 'cal' ? `**${round(it.cal)} kcal**` : `**${round(it[key] * 10) / 10} g ${m[1].replace(/s$/, '').replace('calorie', 'calorie')}**`;
  const others = [`${round(it.cal)} kcal`, `${it.p} g protein`, `${it.c} g carbs`, `${it.f} g fat`].join(' · ');
  return `**${foodName(it)}** has ${lead} (${unit}).\n\n${others}\n\nSay "had ${food}" to log it, or ask "can I eat ${food}" to see if it fits your day.`;
}

function progress(d) {
  const { plan, profile, weightHistory } = d;
  const pr = plan.progress;
  const logs = (weightHistory || []).filter((w) => w.date).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const lines = [`• Current: **${profile.currentWeightKg} kg**`, `• Target: **${profile.targetWeightKg} kg**`];
  if (plan.goalType === 'maintain') lines.push('• Plan: hold your weight steady');
  else if (plan.goalType === 'lose_fat') lines.push(`• To go: **${pr.kgToLose} kg**, about **${plan.effectiveWeeklyLossKg} kg/week** (${pr.targetDateFormatted})`);
  else lines.push(`• To go: **${pr.kgToGain} kg**, about **${plan.effectiveWeeklyGainKg} kg/week** (${pr.targetDateFormatted})`);
  let verdict = '';
  if (logs.length >= 2) {
    const last = logs[logs.length - 1];
    const cutoff = new Date(last.date).getTime() - 28 * 86400000;
    const win = logs.filter((l) => new Date(l.date).getTime() >= cutoff);
    const first = win[0];
    const days = (new Date(last.date) - new Date(first.date)) / 86400000;
    if (win.length >= 2 && days >= 5) {
      const perWeek = ((last.weightKg - first.weightKg) / days) * 7;
      lines.push(`• Recent trend: **${perWeek > 0 ? '+' : ''}${perWeek.toFixed(2)} kg/week** over ${Math.round(days)} days`);
      const expected = plan.goalType === 'lose_fat' ? -plan.effectiveWeeklyLossKg : plan.goalType === 'maintain' ? 0 : plan.effectiveWeeklyGainKg;
      const gap = perWeek - expected;
      if (Math.abs(gap) <= 0.15) verdict = '\n\nYou are **on track**. Keep going.';
      else if (plan.goalType === 'lose_fat' && gap < 0) verdict = '\n\nYou are losing **faster** than planned. Watch your strength; if it dips, eat a little more to protect muscle.';
      else if (plan.goalType === 'lose_fat') verdict = '\n\nYou are losing **slower** than planned. Check your logging for missed items, or lower your activity level in the plan if it was set high.';
      else if (plan.goalType === 'maintain') verdict = gap > 0 ? '\n\nYour weight is drifting **up**. A small calorie trim would bring it back.' : '\n\nYour weight is drifting **down**. A little more food would hold it steady.';
      else verdict = gap > 0 ? '\n\nYou are gaining **faster** than planned, which may add extra fat. A small trim could help.' : '\n\nYou are gaining **slower** than planned. Add a snack or about 150 kcal a day.';
    }
  }
  if (!verdict) verdict = '\n\nLog your weight a few times a week and I can tell you how the trend compares with your plan.';
  return `**Your progress**\n\n${lines.join('\n')}${verdict}`;
}

function planSummary(d) {
  const { plan } = d;
  const m = plan.macros;
  return `**Your plan: ${goalWords(plan)}**\n\n• Calories: **${plan.dailyCalorieTarget} kcal** (maintenance ${plan.tdee})\n• Protein **${m.proteinG} g** • Carbs **${m.carbsG} g** • Fats **${m.fatsG} g** • Fibre **${m.fibreG} g**\n• Water: **${plan.waterTargetMl} ml**\n\nAsk "why is my protein ${m.proteinG} g" or "what if I lose 0.4 kg a week" for details.`;
}

function mealHistory(text, d) {
  const meals = d.meals || [];
  if (!meals.length) return `You have not logged any meals ${d.dateLabel || 'today'} yet.` + (d.dateLabel && d.dateLabel !== 'today' ? '' : ' Tell me what you ate, like "2 idlis and a coffee".') + '';
  const day = d.dateLabel || 'today';
  const name = (m) => m.meal_name || m.name || 'Meal';
  const line = (m) => `• ${name(m)}: **${round(m.calories || 0)} kcal**, ${round(m.protein || 0)} g protein`;
  const sorted = [...meals].sort((a, b) => (b.calories || 0) - (a.calories || 0));
  if (/heaviest|biggest|largest|highest|most/.test(text)) return `**Your biggest meal ${day}**\n\n${line(sorted[0])}\n\nThat is ${round(((sorted[0].calories || 0) / Math.max(1, sum(meals, 'calories'))) * 100)}% of that day's calories.`;
  if (/lightest|smallest|lowest/.test(text)) return `**Your lightest meal ${day}**\n\n${line(sorted[sorted.length - 1])}`;
  if (/\blast|latest\b/.test(text)) return `**Your last logged meal**\n\n${line(meals[meals.length - 1])}`;
  if (/\bfirst\b/.test(text)) return `**Your first meal today**\n\n${line(meals[0])}`;
  return `**Eaten ${day}** (${sum(meals, 'calories')} kcal)\n\n${meals.map(line).join('\n')}`;
}

function bmrInfo(d) {
  const { plan } = d;
  return `**Your energy numbers**\n\n• Resting (BMR): **${plan.bmr} kcal**\n• Maintenance (resting + daily activity): **${plan.tdee} kcal**\n• Your target: **${plan.dailyCalorieTarget} kcal**`;
}

function muscleInfo(d) {
  const { plan } = d;
  if (plan.goalType === 'lose_fat') {
    const safe = plan.safeMaxPaceKg;
    return `**Keeping muscle while losing fat**\n\n• Your pace is **${plan.effectiveWeeklyLossKg} kg/week**${safe != null ? `, and about **${safe} kg/week** or slower is the muscle-safe range for you` : ''}.\n• Protein is **${plan.macros.proteinG} g**, set high on purpose.\n• Keep lifting at the same intensity, sleep 7+ hours, and eat a bit more if your lifts drop for two weeks.`;
  }
  if (plan.goalType === 'maintain') return `On maintenance your protein is **${plan.macros.proteinG} g**, which holds the muscle you have. Keep training and you will keep it.`;
  return `For ${goalWords(plan)} your protein is **${plan.macros.proteinG} g** with a **${plan.dailySurplus} kcal** surplus. Train with progressive overload so the extra food becomes muscle.`;
}

/**
 * Try to answer a plan/body/food question. Returns { type: 'plan_info', reply } or null if the
 * message is not one of these (so logging and food parsing carry on as before).
 */

export function answerQuestion(raw, deps0) {
  if (!deps0?.plan) return null;
  if (isSuggestionRequest(raw)) return null;
  const a = analyse(raw);
  // Use the day being asked about (or the day open on the dashboard), not always today
  let deps = deps0;
  let dayNote = '';
  if (deps0.getMeals) {
    const ref = resolveDateRef(a.text, deps0.selectedDate, deps0.todayStr);
    deps = { ...deps0, meals: deps0.getMeals(ref.date), dateLabel: ref.label, date: ref.date };
    dayNote = ref.note;
    // Everyday questions about the day's logs, steps, water, the week and food comparisons
    const insight = answerInsight(a.text, deps);
    if (insight) return { type: 'plan_info', reply: insight };
  }
  const out = answerQuestionInner(raw, a, deps);
  if (out && dayNote && !/^\*\*(?:How|Your (?:plan|energy)|Why|Keeping|Losing|Gaining)/.test(out.reply)) out.reply = dayNote + out.reply;
  return out;
}

function answerQuestionInner(raw, a, deps) {
  const { text } = a;
  if (!text || LOGGING_START.test(text) && !/\?/.test(text)) return null;

  const isQuestion = /\?/.test(text) || QUESTION_START.test(text);
  const fresh = Date.now() - memory.ts < 5 * 60 * 1000;
  const reply = (intent, body) => (body ? (remember(intent), { type: 'plan_info', reply: body }) : null);

  // 1. What-if pace: "what if I lose 0.75 kg a week", "can I do 0.4kg per week"
  const paceM = text.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilo|kilos)\s*(?:a|per|\/|each|every)?\s*(?:week|wk|w)\b/);
  if (paceM && (isQuestion || /\b(?:if|try|switch|change|set)\b/.test(text)) && !/\b(?:i\s+)?(?:lost|gained|weigh|weighed)\b/.test(text)) {
    const pace = parseFloat(paceM[1]);
    if (pace > 0 && pace <= 1.5) return reply('pace', whatIfPace(pace, deps));
  }

  // 2. Food check: "can I eat a pizza", "is biryani ok for me", "should I have ice cream"
  const foodM = text.match(/^(?:so\s+)?(?:can|could|may|should|shall)\s+i\s+(?:eat|have|take|order|get|try)\s+(?:a\s+|an\s+|some\s+|one\s+|the\s+|my\s+)?(.+?)\s*(?:today|tonight|now|then|too|as well)?\??$/)
    || text.match(/^(?:is|are)\s+(?:a\s+|an\s+|some\s+|the\s+)?(.+?)\s+(?:ok|okay|fine|good|alright|allowed|bad)\b.*$/)
    || text.match(/^(?:will|would|does)\s+(?:a\s+|an\s+|some\s+|the\s+)?(.+?)\s+(?:fit|work)\b.*$/);
  if (foodM && !/^(?:my\s+)/.test(foodM[1]) && !analyse(foodM[1]).macro) {
    const body = foodCheck(foodM[1].trim(), deps);
    if (body) return reply('food', body);
  }

  // 3. Explain / why: "why is my carb target so high", "how did you calculate my protein", "explain my plan"
  const wantsWhy = /\b(?:why|explain|how\s+(?:did|do|is|are)\s+(?:you|we|it|my|the)?.*(?:calculat\w*|work\s+out|come\s+up|decid\w*|set|get)|(?:so|too|this|that)\s+(?:high|low|much|little|big|small)|reasoning|reason)\b/.test(text);
  if (wantsWhy && (a.macro || /\b(?:plan|target|goal|budget|numbers|calculation)\b/.test(text))) {
    return reply('explain', explain(a.macro, deps));
  }

  // 3b. Meal history: "what was my heaviest meal", "what did I eat today", "what was my last meal"
  if (/\b(?:heaviest|biggest|largest|highest|most\s+(?:calorie|caloric)|lightest|smallest|lowest|last|latest|first)\s+(?:calorie\s+|calorie-dense\s+)?(?:meal|food|item|thing)/.test(text)
    || /\bwhat\s+(?:did\s+i|have\s+i)\s+(?:eat|eaten|had|have)\b/.test(text) || /\b(?:my\s+meals?|meals?\s+(?:today|so\s+far))\b/.test(text) && isQuestion) {
    return reply('meals', mealHistory(text, deps));
  }

  // 4. Muscle: "will I lose muscle", "am I losing muscle", "how do I keep my muscle"
  if (/\bmuscles?\b/.test(text) && isQuestion) return reply('muscle', muscleInfo(deps));

  // 5. BMR / maintenance / metabolism
  if (/\b(?:bmr|tdee|maintenance|metabolism|metabolic|resting)\b/.test(text) && isQuestion) return reply('bmr', bmrInfo(deps));

  // 6. Progress / on track / when will I reach
  if (/\b(?:on\s+track|progress|how\s+am\s+i\s+doing|am\s+i\s+(?:doing|making|losing|gaining)|when\s+(?:will|do|can)\s+i\s+(?:reach|hit|get|be)|how\s+long|trend|goal\s+weight|target\s+weight|weight\s+goal)\b/.test(text) && !a.macro) {
    return reply('progress', progress(deps));
  }

  // 7. Plan summary: "what is my plan", "what are my targets", "my macros"
  if (/\b(?:my\s+plan|my\s+targets?|my\s+macros?|my\s+goals?|which\s+plan|what\s+plan|daily\s+targets?)\b/.test(text) && isQuestion && !a.macro) {
    return reply('summary', planSummary(deps));
  }
  if (/^(?:my\s+)?(?:macros?|targets?|plan)\??$/.test(text)) return reply('summary', planSummary(deps));

  // "calories in a banana" is a food lookup, handled by the parser
  if (/\b(?:calories?|kcal|protein|carbs?|fats?|fibre|fiber|macros?)\s+(?:are\s+|is\s+)?(?:in|of|for)\s+\w/.test(text)) return null;

  // 7b. Facts about a food, not about your day
  { const body = foodFacts(text, deps); if (body) return reply('foodfacts', body); }

  // 8. Macro / calorie status: "how much protein should I eat", "carbs left", "did I get enough fibre"
  const statusCue = /\b(?:how\s+much|how\s+many|should|need|target|goal|limit|budget|left|remaining|so\s+far|eaten|have\s+i|did\s+i|enough|more|status|total|today|am\s+i|over|under|short)\b/.test(text);
  if (a.macro && a.tokens.length <= 4 && fresh && memory.intent === 'explain' && !statusCue && a.tokens.every((tk) => canonToken(tk) || ['and', 'what', 'about', 'my', 'the', 'then', 'also'].includes(tk))) return reply('explain', explain(a.macro, deps));
  if (a.macro && (isQuestion || statusCue) && !a.hasWater) {
    return reply('status:' + a.macro, macroStatus(a.macro, deps));
  }

  // 9. Follow-ups: "and carbs?", "what about fats", bare "fibre"
  const followM = text.match(/^(?:and|what\s+about|how\s+about|ok(?:ay)?\s+and|also|then)?\s*(?:my\s+|the\s+)?(.+?)\??$/);
  const BARE_OK = new Set(['and', 'what', 'about', 'how', 'my', 'the', 'ok', 'okay', 'also', 'then', 'target', 'goal', 'left', 'intake', 'today', 'is', 'for']);
  const onlyMacro = a.tokens.every((tk) => canonToken(tk) || BARE_OK.has(tk));
  if (followM && a.macro && a.tokens.length <= 4 && onlyMacro) {
    if (fresh && memory.intent === 'explain') return reply('explain', explain(a.macro, deps));
    return reply('status:' + a.macro, macroStatus(a.macro, deps));
  }

  return null;
}
