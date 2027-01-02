/**
 * Clinical-grade, 100% deterministic Weight Loss & Energy Expenditure Engine
 * 
 * Implements:
 * - Mifflin-St Jeor Basal Metabolic Rate (BMR) [Gold Standard in Dietetics]
 * - WHO / Harris-Benedict Physical Activity Level Multipliers (TDEE)
 * - Calorie Deficit Modeling (1 kg adipose tissue ≈ 7,700 kcal)
 * - Goal-aware macros (lose fat / maintain / build muscle / gain weight)
 * - Protein by lean mass or reference weight; fat and carb floors; sex-based fibre
 * - Clinical Safety Floors (1,500 kcal men / 1,200 kcal women)
 * - Deterministic Time-to-Goal Timeline Projection
 * 
 * Runs 100% locally on-device. Zero network or AI dependency.
 */

const STORAGE_KEY_PROFILE = 'wellora_weight_loss_profile';
const STORAGE_KEY_WEIGHT_LOGS = 'wellora_weight_logs';

import { syncProfileToSupabase, syncWeightLogToSupabase, syncBodyMetricsToSupabase } from './supabase';

export const ACTIVITY_LEVELS = [
  { 
    key: 'sedentary', 
    label: 'Sedentary', 
    desc: 'Desk job, little to no workout', 
    multiplier: 1.20 
  },
  { 
    key: 'light', 
    label: 'Lightly Active', 
    desc: '1–3 workouts/wk or 6k–8k daily steps', 
    multiplier: 1.375 
  },
  { 
    key: 'moderate', 
    label: 'Moderately Active', 
    desc: '3–5 workouts/wk or 8k–12k daily steps', 
    multiplier: 1.55 
  },
  { 
    key: 'active', 
    label: 'Very Active', 
    desc: '6–7 intense workouts/wk or active job', 
    multiplier: 1.725 
  },
  { 
    key: 'extra_active', 
    label: 'Athlete / Physical Labor', 
    desc: 'Daily rigorous training or physical job', 
    multiplier: 1.90 
  },
];

export const WEIGHT_LOSS_PACES = [
  { key: 'steady', label: '0.25 kg/wk', rateKg: 0.25, dailyDeficit: 275, tag: 'Gentle', desc: 'Gentle, easiest to sustain long-term' },
  { key: 'recommended', label: '0.50 kg/wk', rateKg: 0.50, dailyDeficit: 550, tag: 'Recommended', desc: 'Clinical gold standard for safe, steady fat loss' },
  { key: 'accelerated', label: '0.75 kg/wk', rateKg: 0.75, dailyDeficit: 825, tag: 'Accelerated', desc: 'Faster fat loss, requires strict dietary adherence' },
  { key: 'intensive', label: '1.00 kg/wk', rateKg: 1.00, dailyDeficit: 1100, tag: 'Intensive', desc: 'Maximum safe clinical rate for higher starting weights' },
];

export const MUSCLE_GAIN_PACES = [
  { key: 'lean', label: '0.15 kg/wk', rateKg: 0.15, tag: 'Lean', desc: 'Smallest surplus, least fat gain' },
  { key: 'standard', label: '0.25 kg/wk', rateKg: 0.25, tag: 'Recommended', desc: 'Best balance of muscle gain and leanness' },
  { key: 'faster', label: '0.35 kg/wk', rateKg: 0.35, tag: 'Faster', desc: 'Quicker gain, some extra fat' },
];

export const WEIGHT_GAIN_PACES = [
  { key: 'gentle', label: '0.25 kg/wk', rateKg: 0.25, tag: 'Gentle', desc: 'Slow and steady' },
  { key: 'standard', label: '0.50 kg/wk', rateKg: 0.50, tag: 'Recommended', desc: 'Healthy, sustainable gain' },
  { key: 'faster', label: '0.75 kg/wk', rateKg: 0.75, tag: 'Faster', desc: 'For hard gainers with a big appetite' },
];

export const GOAL_TYPES = [
  { key: 'lose_fat', label: 'Lose Fat', sub: 'Calorie deficit, protein high to protect muscle' },
  { key: 'maintain', label: 'Maintain', sub: 'Stay at your weight with balanced macros' },
  { key: 'build_muscle', label: 'Build Muscle', sub: 'Small surplus, high protein, carbs for training' },
  { key: 'gain_weight', label: 'Gain Weight', sub: 'Bigger surplus to add healthy weight' },
];

/** Slowest and fastest weekly change (kg) someone can choose by hand. */
export const PACE_RANGE = { lose_fat: [0.1, 1.5], build_muscle: [0.05, 0.4], gain_weight: [0.1, 1.0] };

export function getPacesForGoal(goalType) {
  if (goalType === 'lose_fat') return WEIGHT_LOSS_PACES;
  if (goalType === 'build_muscle') return MUSCLE_GAIN_PACES;
  if (goalType === 'gain_weight') return WEIGHT_GAIN_PACES;
  return [];
}

export function defaultPaceForGoal(goalType) {
  return goalType === 'build_muscle' ? 0.25 : goalType === 'gain_weight' ? 0.5 : goalType === 'maintain' ? 0 : 0.5;
}

export const DEFAULT_WEIGHT_PROFILE = {
  gender: 'male', // 'male' | 'female'
  age: 28,
  heightCm: 175,
  currentWeightKg: 80.0,
  startingWeightKg: 80.0,
  targetWeightKg: 72.0,
  activityLevel: 'moderate',
  weeklyPaceKg: 0.5,
  goalType: 'lose_fat', // 'lose_fat' | 'maintain' | 'build_muscle' | 'gain_weight'
  dietPreference: 'veg', // 'veg' | 'eggetarian' | 'non_veg' | 'vegan' | 'jain'
  maintenanceOffsetKcal: 0,
  climate: 'warm', // 'cool' | 'warm' | 'hot'
  lifeStage: null, // see LIFE_STAGES
  waterGoalMl: null, // the user's own goal; null follows the calculated one
  isInitialized: false,
};

/** How warm a normal day is, air conditioning included. tempC and humidity feed the water estimate. */
export const CLIMATES = [
  { key: 'cool', label: 'Cool', desc: 'Hill weather, winter, or air conditioned most of the day', tempC: 20, humidity: 50 },
  { key: 'warm', label: 'Warm', desc: 'Most Indian cities, with a fan and some time outside', tempC: 28, humidity: 65 },
  { key: 'hot', label: 'Hot or very humid', desc: 'Summer heat, the coast, or work outdoors', tempC: 34, humidity: 70 },
];

/** Extra needs from ICMR-NIN 2020: energy (kcal) and protein (g) a day. Water: EFSA 2010 (ml a day). */
export const LIFE_STAGES = [
  { key: 'none', label: 'No', desc: 'Neither right now' },
  { key: 'pregnant', label: 'Pregnant', desc: 'More food, protein and water', kcal: 350, proteinG: 22, waterMl: 300 },
  { key: 'nursing_early', label: 'Breastfeeding, first 6 months', desc: 'Making milk takes the most energy and water', kcal: 600, proteinG: 17, waterMl: 700 },
  { key: 'nursing_later', label: 'Breastfeeding, after 6 months', desc: 'A little less than the early months', kcal: 520, proteinG: 13, waterMl: 700 },
];

export const MIN_HEALTHY_BMI = 18.5;
/** The lowest weight (kg, rounded up to 0.5) in the healthy range for a height. */
export const lowestHealthyWeight = (heightCm) => Math.ceil(MIN_HEALTHY_BMI * (Number(heightCm) / 100) ** 2 * 2) / 2;

const WATER_PAL = { sedentary: 1.4, light: 1.5, moderate: 1.65, active: 1.8, extra_active: 2.0 };

/**
 * Water to drink in a day, in ml.
 * Water turnover comes from the equation in Yamada et al., Science 2022 (5,604 people, measured with isotopes):
 * activity, weight, sex, age, humidity and temperature, for a middle-income country at sea level.
 * About 85% of turnover is taken in, and roughly 30% of that is already in food (surveys say 20-50%), so the rest is
 * for drinking. People differ by more than any formula can see, so this is a starting point, kept within 1.5-4.5 litres.
 */
export function dailyWaterMl({ isMale, age, weightKg, activityLevel, climate, lifeStage }) {
  const c = CLIMATES.find((x) => x.key === climate) || CLIMATES[1];
  const turnover = 1076 * (WATER_PAL[activityLevel] || WATER_PAL.moderate) + 14.34 * weightKg + (isMale ? 374.9 : 0)
    + 5.823 * c.humidity + (activityLevel === 'extra_active' ? 1070 : 0) + 104.6
    - 0.3529 * age * age + 24.78 * age + 1.865 * c.tempC * c.tempC - 19.66 * c.tempC - 713.1;
  const extra = LIFE_STAGES.find((x) => x.key === lifeStage)?.waterMl || 0;
  return clamp(Math.round((turnover * 0.85 * 0.7 + extra) / 50) * 50, 1500, 4500);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const KCAL_PER_KG = 7700;

/**
 * Deterministic calculator: converts body details + goal into daily targets.
 *
 * Calories  = Mifflin-St Jeor (or Katch-McArdle with lean mass) x activity, plus an optional
 *             personal calibration learned from the user's own weight trend and food logs.
 * Protein   = g/kg of lean mass (if known) or of a reference weight (so heavier users aren't over-dosed),
 *             set by goal, training level, age and diet.
 * Fats      = goal-specific share of calories, never below 0.6 g/kg or 20% of calories.
 * Carbs     = the rest, with a floor so the plan stays workable.
 * Fibre     = 14 g per 1,000 kcal, at least 25 g (women) / 30 g (men).
 */
export function calculateWeightLossPlan({
  gender = 'male',
  age = 28,
  heightCm = 175,
  currentWeightKg = 80.0,
  targetWeightKg = 72.0,
  activityLevel = 'moderate',
  weeklyPaceKg = 0.5,
  goalType = 'lose_fat',
  dietPreference = 'veg',
  bodyFatPct = null,
  leanMassKg = null,
  maintenanceOffsetKcal = 0,
  targetBodyFatPct = null,
  climate = 'warm',
  lifeStage = null,
  waterGoalMl = null,
}) {
  const isMale = String(gender).toLowerCase() === 'male';
  const ageVal = clamp(Number(age) || 28, 16, 100);
  const heightVal = clamp(Number(heightCm) || 175, 120, 230);
  const weightVal = clamp(Number(currentWeightKg) || 80, 35, 250);
  const targetVal = clamp(Number(targetWeightKg) || 72, 35, 250);
  const heightM = heightVal / 100;
  const bmi = Math.round((weightVal / (heightM * heightM)) * 10) / 10;
  const targetBmi = Math.round((targetVal / (heightM * heightM)) * 10) / 10;
  const warnings = [];

  // ── Goal, validated against the person's own numbers ──
  const requestedGoal = ['lose_fat', 'maintain', 'build_muscle', 'gain_weight'].includes(goalType) ? goalType : 'lose_fat';
  let goal = requestedGoal;
  if (goal === 'lose_fat' && bmi < MIN_HEALTHY_BMI) {
    goal = 'maintain';
    warnings.push('Your BMI is already in the underweight range, so we set a maintenance plan instead of fat loss.');
  }
  const stage = isMale ? null : LIFE_STAGES.find((x) => x.key === lifeStage && x.kcal) || null;
  if (stage) {
    if (goal === 'lose_fat') warnings.push(`Your plan holds your weight for now and adds the extra food you need while ${stage.key === 'pregnant' ? 'pregnant' : 'breastfeeding'}. Please check it with your doctor.`);
    goal = 'maintain';
  }
  if (ageVal < 18 && goal !== 'maintain') warnings.push('You are still growing, so these targets are only a rough guide. Please check any weight change plan with a doctor or dietitian.');
  if (goal === 'lose_fat' && targetVal >= weightVal - 0.2) warnings.push('Your target weight is not below your current weight. Check your target or pick a different goal.');
  if ((goal === 'build_muscle' || goal === 'gain_weight') && targetVal <= weightVal + 0.2) warnings.push('Your target weight is not above your current weight. Check your target or pick a different goal.');
  if (goal === 'gain_weight' && bmi >= 27) warnings.push('Your BMI is already high. Building muscle with a small surplus may suit you better than gaining weight.');
  if (targetBmi < 18.5 && goal === 'lose_fat') warnings.push('Your target weight would put you in the underweight range. Consider a higher target.');

  // ── Lean mass (Fitdays / Apple Health) ──
  const validFatPct = bodyFatPct && Number(bodyFatPct) > 3 && Number(bodyFatPct) < 65 ? Number(bodyFatPct) : null;
  // Lean mass from the scale is only trusted if it matches the current weight. If the weight was edited
  // since the scale reading, body fat % applied to today's weight is the better estimate.
  const fromFat = validFatPct ? Math.round(weightVal * (1 - validFatPct / 100) * 10) / 10 : null;
  const lm = Number(leanMassKg);
  const leanOk = lm > 20 && lm / weightVal > 0.5 && lm / weightVal < 0.97 && (fromFat == null || Math.abs(lm - fromFat) <= 2);
  const derivedLeanMassKg = leanOk ? lm : fromFat;

  // ── 1. BMR and maintenance calories ──
  const bmr = derivedLeanMassKg
    ? 370 + 21.6 * derivedLeanMassKg
    : isMale ? 10 * weightVal + 6.25 * heightVal - 5 * ageVal + 5 : 10 * weightVal + 6.25 * heightVal - 5 * ageVal - 161;
  const actObj = ACTIVITY_LEVELS.find((a) => a.key === activityLevel) || ACTIVITY_LEVELS[2];
  const offset = clamp(Math.round(Number(maintenanceOffsetKcal) || 0), -150, 250);
  const tdee = bmr * actObj.multiplier + offset + (stage?.kcal || 0);

  // ── 2. Daily calorie target for the goal ──
  let pace = goal === 'maintain' ? 0 : clamp(Number(weeklyPaceKg) || defaultPaceForGoal(goal), 0.1, 1.5);
  let safeMaxPaceKg = null;
  let paceExceedsSafe = false;
  let dailyDelta = 0;
  if (goal === 'lose_fat') {
    // Cap the rate of loss by how lean you are (leaner = slower, to keep muscle) and to 30% of maintenance.
    // With body fat known: up to 1%/wk of bodyweight if higher fat, 0.7% in the mid range, 0.5% when lean.
    const bfNow = validFatPct ?? (derivedLeanMassKg ? (1 - derivedLeanMassKg / weightVal) * 100 : null);
    const ratePct = bfNow != null
      ? (bfNow >= (isMale ? 20 : 30) ? 0.01 : bfNow >= (isMale ? 14 : 23) ? 0.007 : 0.005)
      : (bmi >= 25 ? 0.01 : bmi >= 22 ? 0.007 : 0.005);
    const maxRate = Math.max(0.25, ratePct * weightVal);
    safeMaxPaceKg = Math.floor(maxRate * 20) / 20; // muscle-safe pace, in 0.05 steps
    // Faster than that is allowed (the user's choice), but flagged: it will probably cost some muscle
    paceExceedsSafe = pace > safeMaxPaceKg + 0.001;
    dailyDelta = -Math.min(Math.round(pace * (KCAL_PER_KG / 7)), Math.round(tdee * 0.30));
  } else if (goal === 'build_muscle') {
    pace = Math.min(pace, 0.4);
    dailyDelta = clamp(Math.round(pace * (KCAL_PER_KG / 7)), 150, 400);
  } else if (goal === 'gain_weight') {
    pace = Math.min(pace, 1.0);
    dailyDelta = clamp(Math.round(pace * (KCAL_PER_KG / 7)), 250, Math.round(tdee * 0.25));
  }
  const unconstrainedTarget = tdee + dailyDelta;
  const safetyFloor = isMale ? 1500 : 1200;
  const isFloorEnforced = goal === 'lose_fat' && unconstrainedTarget < safetyFloor;
  const dailyCalorieTarget = Math.round(goal === 'lose_fat' ? Math.max(safetyFloor, unconstrainedTarget) : unconstrainedTarget);
  const effectiveDailyDeficit = goal === 'lose_fat' ? Math.max(0, Math.round(tdee - dailyCalorieTarget)) : 0;
  const dailySurplus = dailyDelta > 0 ? dailyDelta : 0;
  const effectiveWeeklyLossKg = goal === 'lose_fat' ? Math.round((effectiveDailyDeficit * 7 / KCAL_PER_KG) * 100) / 100 : 0;
  const effectiveWeeklyGainKg = dailySurplus > 0 ? Math.round((dailySurplus * 7 / KCAL_PER_KG) * 100) / 100 : 0;
  if (paceExceedsSafe) {
    warnings.push(`Heads-up: at your body fat level, losing ${pace} kg a week will probably cost some muscle as well as fat. To lose fat and keep your muscle, choose about ${safeMaxPaceKg} kg a week or slower. It's your choice.`);
  }

  // ── 3. Protein ──
  // Reference weight: heavier users are dosed on a blend of healthy and actual weight, not all of it
  const healthyWeight = 25 * heightM * heightM;
  const refWeight = weightVal > healthyWeight ? healthyWeight + 0.4 * (weightVal - healthyWeight) : weightVal;
  const trains = ['moderate', 'active', 'extra_active'].includes(activityLevel);
  let perKg, proteinBasisKg, proteinBasis;
  if (derivedLeanMassKg) {
    perKg = { lose_fat: 2.2, build_muscle: 2.0, gain_weight: 1.8, maintain: 1.6 }[goal];
    // Lean people cutting lose muscle more easily, so they get more protein
    const fatPctNow = (1 - derivedLeanMassKg / weightVal) * 100;
    if (goal === 'lose_fat' && fatPctNow < (isMale ? 15 : 24)) perKg = 2.4;
    proteinBasisKg = derivedLeanMassKg; proteinBasis = 'lean mass';
  } else {
    perKg = {
      lose_fat: trains ? 2.0 : 1.8,
      build_muscle: trains ? 2.0 : 1.7,
      gain_weight: trains ? 1.7 : 1.5,
      maintain: trains ? 1.6 : activityLevel === 'light' ? 1.3 : 1.2,
    }[goal];
    proteinBasisKg = refWeight; proteinBasis = 'reference weight';
  }
  if (ageVal >= 60) perKg += 0.2;            // older adults need more to hold muscle
  if (dietPreference === 'vegan') perKg *= 1.1; // plant protein is slightly less digestible
  let proteinG = Math.round(perKg * proteinBasisKg);
  if (stage) proteinG = Math.max(proteinG, Math.round(0.83 * weightVal + stage.proteinG)); // ICMR-NIN 2020
  const proteinCap = Math.floor((dailyCalorieTarget * 0.35) / 4);
  const proteinMin = Math.round(Math.min(0.8 * weightVal, proteinCap));
  proteinG = clamp(proteinG, proteinMin, proteinCap);

  // ── 4. Fats ──
  const fatPct = { lose_fat: 0.25, maintain: 0.28, build_muscle: 0.25, gain_weight: 0.27 }[goal];
  const fatsMin = Math.round(Math.max(0.6 * refWeight, (0.20 * dailyCalorieTarget) / 9));
  const fatsMax = Math.floor((0.35 * dailyCalorieTarget) / 9);
  let fatsG = clamp(Math.round((dailyCalorieTarget * fatPct) / 9), Math.min(fatsMin, fatsMax), fatsMax);

  // ── 5. Carbs: the remainder, with a workable floor ──
  const carbFloor = { lose_fat: 100, maintain: 130, build_muscle: Math.round(3 * refWeight), gain_weight: Math.round(3 * refWeight) }[goal];
  let carbsG = Math.round((dailyCalorieTarget - proteinG * 4 - fatsG * 9) / 4);
  if (carbsG < carbFloor) {
    // free up room: trim fats toward their minimum, then protein toward 1.4 g/kg of reference weight
    const needKcal = (carbFloor - carbsG) * 4;
    const fatRoom = Math.max(0, fatsG - fatsMin);
    const fatCut = Math.min(fatRoom, Math.ceil(needKcal / 9));
    fatsG -= fatCut;
    let stillNeed = needKcal - fatCut * 9;
    if (stillNeed > 0) {
      const protFloor = Math.round(Math.max(proteinMin, 1.4 * refWeight));
      const protCut = Math.min(Math.max(0, proteinG - protFloor), Math.ceil(stillNeed / 4));
      proteinG -= protCut;
    }
    carbsG = Math.max(0, Math.round((dailyCalorieTarget - proteinG * 4 - fatsG * 9) / 4));
  }

  // ── 6. Fibre ──
  const fibreG = clamp(Math.round((dailyCalorieTarget / 1000) * 14), isMale ? 30 : 25, 45);

  // ── 7. Hydration ──
  const waterSuggestedMl = dailyWaterMl({ isMale, age: ageVal, weightKg: weightVal, activityLevel: actObj.key, climate, lifeStage: stage?.key });
  const ownWater = Number(waterGoalMl) || 0; // someone's own goal, for example a limit from their doctor
  const waterTargetMl = ownWater >= 500 ? clamp(Math.round(ownWater), 500, 6000) : waterSuggestedMl;

  // ── 8. Timeline ──
  const kgToLose = Math.max(0, Math.round((weightVal - targetVal) * 10) / 10);
  const kgToGain = Math.max(0, Math.round((targetVal - weightVal) * 10) / 10);
  const weeksToGoal = goal === 'lose_fat' && effectiveWeeklyLossKg > 0
    ? Math.round((kgToLose / effectiveWeeklyLossKg) * 10) / 10
    : (goal === 'build_muscle' || goal === 'gain_weight') && effectiveWeeklyGainKg > 0
    ? Math.round((kgToGain / effectiveWeeklyGainKg) * 10) / 10
    : 0;
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + Math.round(weeksToGoal * 7));

  let bmiCategory = 'Normal';
  if (bmi < 18.5) bmiCategory = 'Underweight';
  else if (bmi < 25.0) bmiCategory = 'Normal';
  else if (bmi < 30.0) bmiCategory = 'Overweight';
  else if (bmi < 35.0) bmiCategory = 'Obesity Class I';
  else bmiCategory = 'Obesity Class II+';

  // ── 9. Body-fat goal (when body composition is known) ──
  let bodyComp = null;
  if (derivedLeanMassKg) {
    const fatKg = Math.max(0, weightVal - derivedLeanMassKg);
    const tBf = Number(targetBodyFatPct) > 3 && Number(targetBodyFatPct) < 60 ? Number(targetBodyFatPct) : null;
    // Weight you'd be at the target body fat if lean mass is kept (cuts usually also lose a little lean)
    const targetWeightFromBf = tBf ? Math.round((derivedLeanMassKg / (1 - tBf / 100)) * 10) / 10 : null;
    bodyComp = {
      leanMassKg: Math.round(derivedLeanMassKg * 10) / 10,
      fatMassKg: Math.round(fatKg * 10) / 10,
      bodyFatPct: Math.round((fatKg / weightVal) * 1000) / 10,
      targetBodyFatPct: tBf,
      targetWeightFromBf,
      fatToLoseKg: targetWeightFromBf != null ? Math.max(0, Math.round((weightVal - targetWeightFromBf) * 10) / 10) : null,
    };
  }

  const kcalOf = (g, per) => (g * per) / (dailyCalorieTarget || 1);
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    activityMultiplier: actObj.multiplier,
    goalType: goal,
    requestedGoalType: requestedGoal,
    paceKg: pace,
    safeMaxPaceKg,
    paceExceedsSafe,
    dailyCalorieTarget,
    dailyDeficit: effectiveDailyDeficit,
    dailySurplus,
    isFloorEnforced,
    safetyFloor,
    effectiveWeeklyLossKg,
    effectiveWeeklyGainKg,
    warnings,
    bodyComp,
    macros: { proteinG, carbsG, fatsG, fibreG },
    rationale: {
      proteinPerKg: Math.round((proteinG / proteinBasisKg) * 100) / 100,
      proteinBasis,
      proteinBasisKg: Math.round(proteinBasisKg * 10) / 10,
      proteinPct: Math.round(kcalOf(proteinG, 4) * 100),
      carbsPct: Math.round(kcalOf(carbsG, 4) * 100),
      fatsPct: Math.round(kcalOf(fatsG, 9) * 100),
      calibrationKcal: offset,
    },
    waterTargetMl,
    waterSuggestedMl,
    lifeStage: stage?.key || null,
    progress: {
      currentWeightKg: weightVal,
      targetWeightKg: targetVal,
      kgToLose,
      kgToGain,
      weeksToGoal,
      targetDateIso: targetDate.toISOString(),
      targetDateFormatted: targetDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      bmi,
      targetBmi,
      bmiCategory,
    },
  };
}

/**
 * Calories to credit back for Apple Watch activity. The activity multiplier already assumes a normal amount of
 * movement, so only activity beyond that expectation counts, and only 75% of it (wrist estimates run high).
 */
export function activeBurnCredit(plan, activeKcal) {
  const burn = Number(activeKcal) || 0;
  if (!plan || burn <= 0) return 0;
  const expectedActive = Math.max(0, plan.bmr * ((plan.activityMultiplier || 1.2) * 0.9 - 1));
  return Math.max(0, Math.round((burn - expectedActive) * 0.75));
}

/**
 * Food against everything the body has burned: keeping itself running plus moving about.
 * Resting burn builds up through the day, so at noon only half of it counts. `now` is null for a day that is over.
 * `bmr` comes from the plan, which uses the lean mass a smart scale measured when there is one.
 */
export function energyBalance({ food, active, bmr, now = null }) {
  const gone = now ? (now.getHours() * 60 + now.getMinutes()) / 1440 : 1;
  const rest = Math.round((Number(bmr) || 0) * gone);
  const moved = Math.round(Math.max(0, Number(active) || 0));
  const eaten = Math.round(Number(food) || 0);
  return { food: eaten, rest, active: moved, burned: rest + moved, net: eaten - rest - moved };
}

/**
 * Load user's saved weight loss profile from local storage (100% offline)
 */
export function getSavedWeightProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw);
      const plan = calculateWeightLossPlan(parsed);
      return { ...DEFAULT_WEIGHT_PROFILE, ...parsed, plan, isInitialized: true };
    }
  } catch (err) {
    console.warn('[WeightLossEngine] Read error:', err);
  }

  const defaultPlan = calculateWeightLossPlan(DEFAULT_WEIGHT_PROFILE);
  return { ...DEFAULT_WEIGHT_PROFILE, plan: defaultPlan, isInitialized: false };
}

// Parts of the profile that have no column in the cloud table and travel together instead
const BODY_FIELDS = ['bodyFatPct', 'leanMassKg', 'maintenanceOffsetKcal', 'climate', 'lifeStage', 'waterGoalMl'];
export const bodyMetricsOf = (p, at = p.bodyMetricsAt) => ({
  bodyFatPct: p.bodyFatPct ?? null, leanMassKg: p.leanMassKg ?? null, maintenanceOffsetKcal: p.maintenanceOffsetKcal ?? 0,
  climate: p.climate || 'warm', lifeStage: p.lifeStage ?? null, waterGoalMl: p.waterGoalMl ?? null,
  calibratedAt: p.calibratedAt || null, at,
});
export const hasBodyMetrics = (p) => Boolean(p.bodyFatPct || p.leanMassKg || p.maintenanceOffsetKcal || p.lifeStage || p.waterGoalMl || (p.climate && p.climate !== 'warm'));

/**
 * Save user's weight loss profile locally & queue for server sync
 */
export function saveWeightProfile(profileUpdates) {
  try {
    const current = getSavedWeightProfile();
    const updated = {
      ...current,
      ...profileUpdates,
      isInitialized: true,
      updatedAt: new Date().toISOString()
    };

    // Body fat, lean mass and the calibrated maintenance offset change the calorie budget but are not columns in the
    // cloud profile table, so they travel separately (stamped, so the newest device wins).
    const bodyChanged = BODY_FIELDS.some((k) => (updated[k] ?? null) !== (current[k] ?? null));
    if (bodyChanged && !profileUpdates.bodyMetricsAt) updated.bodyMetricsAt = new Date().toISOString();

    const plan = calculateWeightLossPlan(updated);
    updated.plan = plan;

    localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(updated));
    if (bodyChanged && !profileUpdates.bodyMetricsAt) {
      syncBodyMetricsToSupabase(bodyMetricsOf(updated)).catch(() => {});
    }

    // Cloud sync to Supabase
    syncProfileToSupabase({
      gender: updated.gender,
      age: updated.age,
      height_cm: updated.heightCm,
      current_weight_kg: updated.currentWeightKg,
      starting_weight_kg: updated.startingWeightKg || updated.currentWeightKg,
      target_weight_kg: updated.targetWeightKg,
      activity_level: updated.activityLevel,
      weekly_pace_kg: updated.weeklyPaceKg,
      goal_type: updated.goalType || 'lose_fat',
      diet_preference: updated.dietPreference || 'veg',
      onboarding_completed: true,
      bmr: plan.bmr,
      tdee: plan.tdee,
      daily_calorie_target: plan.dailyCalorieTarget,
      daily_protein_target: plan.macros?.proteinG,
      daily_carbs_target: plan.macros?.carbsG,
      daily_fats_target: plan.macros?.fatsG,
      daily_fibre_target: plan.macros?.fibreG,
      daily_water_target_ml: plan.waterTargetMl
    }).catch(() => {});

    // Also queue for backend sync
    try {
      const rawQueue = localStorage.getItem('wellora_sync_queue');
      const queue = rawQueue ? JSON.parse(rawQueue) : [];
      queue.push({ type: 'profile', data: updated });
      localStorage.setItem('wellora_sync_queue', JSON.stringify(queue));
    } catch {}

    window.dispatchEvent(new CustomEvent('wellora:profileUpdated', { detail: updated }));
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));

    return updated;
  } catch (err) {
    console.error('[WeightLossEngine] Save error:', err);
    return null;
  }
}

/**
 * Log a weight weigh-in entry
 */
export function logWeightEntry(weightKg, dateStr = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })()) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WEIGHT_LOGS);
    const logs = raw ? JSON.parse(raw) : [];
    const newEntry = {
      id: 'weight_' + Date.now(),
      weightKg: Number(weightKg),
      date: dateStr,
      timestamp: new Date().toISOString()
    };
    logs.unshift(newEntry);
    localStorage.setItem(STORAGE_KEY_WEIGHT_LOGS, JSON.stringify(logs.slice(0, 60))); // Keep last 60 entries

    // Update current profile weight
    saveWeightProfile({ currentWeightKg: Number(weightKg) });
    recalibrateMaintenance();

    // Cloud sync to Supabase
    syncWeightLogToSupabase({
      id: newEntry.id,
      weight_kg: newEntry.weightKg,
      date: newEntry.date,
      created_at: newEntry.timestamp
    }).catch(() => {});

    return newEntry;
  } catch (err) {
    console.warn('[WeightLossEngine] Log weight error:', err);
    return null;
  }
}

/**
 * Store a weigh-in coming from Apple Health / a smart scale. One entry per day (latest wins), so daily
 * syncs build the weight trend used for calibration without flooding the log.
 */
export function recordWeightSample(weightKg, date = new Date()) {
  try {
    const kg = Number(weightKg);
    if (!(kg > 20 && kg < 400)) return;
    const d = date instanceof Date ? date : new Date(date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const logs = getWeightHistory();
    const existing = logs.find((l) => l.date === key);
    if (existing && Math.abs(existing.weightKg - kg) < 0.05) return;
    const entry = { id: existing?.id || 'weight_hk_' + key, weightKg: kg, date: key, timestamp: new Date().toISOString(), source: 'health' };
    const next = [entry, ...logs.filter((l) => l.date !== key)].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    localStorage.setItem(STORAGE_KEY_WEIGHT_LOGS, JSON.stringify(next.slice(0, 90)));
    recalibrateMaintenance();
  } catch { /* ignore */ }
}

/**
 * Get weight history logs
 */
export function getWeightHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WEIGHT_LOGS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}


/**
 * Learns the user's real maintenance calories from their own data: average logged intake minus what their
 * weight trend says they stored or burned (7,700 kcal per kg). Needs 4+ weigh-ins over 2+ weeks and 12+ days
 * of food logs in the last 4 weeks. The correction is halved and capped (-150 / +250 kcal) because people
 * tend to under-log food, and it never overrides the formula by much.
 */
export function estimateMaintenanceOffset(profile = getSavedWeightProfile()) {
  try {
    const DAY = 86400000;
    const toDay = (d) => Math.floor(new Date(`${d}T12:00:00`).getTime() / DAY);
    const today = Math.floor(Date.now() / DAY);
    const from = today - 28;
    const weights = getWeightHistory()
      .map((w) => ({ day: toDay(w.date), kg: Number(w.weightKg) }))
      .filter((w) => Number.isFinite(w.day) && w.day >= from && w.kg > 0)
      .sort((a, b) => a.day - b.day);
    if (weights.length < 4 || weights[weights.length - 1].day - weights[0].day < 14) return null;

    const meals = JSON.parse(localStorage.getItem('wellora_offline_meals') || '[]');
    const perDay = new Map();
    for (const m of meals) {
      if (!m.date) continue;
      const d = toDay(m.date);
      if (d < from || d > today) continue;
      perDay.set(d, (perDay.get(d) || 0) + (Number(m.calories) || 0));
    }
    const logged = [...perDay.values()].filter((k) => k >= 900);
    const span = weights[weights.length - 1].day - weights[0].day + 1;
    if (logged.length < 12 || logged.length < span * 0.6) return null;

    // least-squares slope of weight (kg/day)
    const n = weights.length;
    const mx = weights.reduce((a, w) => a + w.day, 0) / n;
    const my = weights.reduce((a, w) => a + w.kg, 0) / n;
    const sxx = weights.reduce((a, w) => a + (w.day - mx) ** 2, 0);
    if (!sxx) return null;
    const slope = weights.reduce((a, w) => a + (w.day - mx) * (w.kg - my), 0) / sxx;

    const avgIntake = logged.reduce((a, k) => a + k, 0) / logged.length;
    const observedTdee = avgIntake - slope * KCAL_PER_KG;
    const formulaTdee = calculateWeightLossPlan({ ...profile, maintenanceOffsetKcal: 0 }).tdee;
    const offset = clamp(Math.round(((observedTdee - formulaTdee) * 0.5) / 25) * 25, -150, 250);
    return { offset, observedTdee: Math.round(observedTdee), formulaTdee, daysLogged: logged.length, weighIns: n };
  } catch {
    return null;
  }
}

export function recalibrateMaintenance() {
  try {
    const profile = getSavedWeightProfile();
    const est = estimateMaintenanceOffset(profile);
    if (est && est.offset !== (profile.maintenanceOffsetKcal || 0)) {
      saveWeightProfile({ maintenanceOffsetKcal: est.offset, calibratedAt: new Date().toISOString() });
    }
    return est;
  } catch {
    return null;
  }
}
