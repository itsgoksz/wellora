import { COOKING_STYLES } from './indianPortions';
import { hasEstimatedFibre } from './fibreNote';
import { useStore } from '../store/useStore';
import { triggerHaptic } from './haptics';

export const ACCOMPANIMENTS = [
  { name: 'Coconut Chutney', cal: 65, p: 1.2, c: 3.2, f: 5.5, fb: 1.2, unit: 'small katori (2 tbsp)' },
  { name: 'Sambar (South Indian Vegetable)', cal: 85, p: 4.0, c: 13.5, f: 1.8, fb: 3.2, unit: 'medium katori' },
  { name: 'Tomato Onion Chutney', cal: 38, p: 0.9, c: 5.0, f: 1.6, fb: 0.9, unit: 'small katori (2 tbsp)' },
  { name: 'Idli Podi with Ghee', cal: 80, p: 1.8, c: 4.2, f: 6.5, fb: 1.0, unit: 'tablespoon' },
];

const SLOTS = { breakfast: 'Breakfast', morning_snack: 'AM snack', lunch: 'Lunch', evening_snack: 'PM snack', dinner: 'Dinner' };

/** The plain description the native iPhone food sheet draws. All numbers come from the page. */
export function buildFoodSheetVm({ food, sheet, selectedUnit, servings, curry, cookingStyle, mealType, submitting }) {
  const { calculated, units } = sheet;
  const estFibre = hasEstimatedFibre(food?.food_name);
  const noSize = !food.portions && (food.serving_unit || '').trim().toLowerCase() === 'serving' && !food.barcode;
  const community = food?.source === 'openfoodfacts';
  const official = Boolean(food?.official) || food?.source === 'official_chain';
  const est = !official && food?.is_verified === false;
  return {
    light: useStore.getState().theme === 'light',
    badge: community ? 'Community data' : official ? 'Verified' : est ? 'Estimated' : 'Wellora database',
    badgeTone: community ? 'community' : est ? 'est' : 'ok',
    title: food.food_name,
    subtitle: sheet.subtitle,
    kcal: String(calculated.calories),
    qtyLabel: sheet.qtyLabel,
    macros: [
      { l: 'Protein', v: `${calculated.protein}g`, c: 'protein' },
      { l: 'Carbs', v: `${calculated.carbs}g`, c: 'carbs' },
      { l: 'Fat', v: `${calculated.fats}g`, c: 'fat' },
      { l: 'Fibre', v: `${estFibre ? '~' : ''}${Math.round((calculated.fibre || 0) * 10) / 10}g`, c: 'fibre' },
    ],
    notes: [
      ...(estFibre ? ["~ Fibre is an estimate, as Subway doesn't publish it. Everything else is from Subway India's own nutrition chart."] : []),
      ...(noSize ? ["Portion size isn't specified for this entry, so check the amount against what you ate."] : []),
    ],
    units: units.map((u) => ({ key: u.key, label: u.label })),
    activeUnit: selectedUnit,
    qty: String(servings),
    qtySuffix: sheet.suffix,
    qtyTitle: sheet.suffix === '×' ? (units.length ? 'Quantity' : 'Cups') : 'Amount',
    mix: sheet.rows,
    styles: curry ? COOKING_STYLES.map((st) => ({ key: st.key, label: st.label.split(' / ')[0] })) : [],
    activeStyle: cookingStyle,
    styleSub: (COOKING_STYLES.find((st) => st.key === cookingStyle)?.sub || '').split('(')[0],
    sides: /dosa|idli|vada|appam|uthappam|pongal/i.test(food.food_name) ? ACCOMPANIMENTS.map((x) => ({ name: x.name.replace(' (South Indian Vegetable)', ''), cal: x.cal })) : [],
    slots: Object.entries(SLOTS).map(([key, label]) => ({ key, label })),
    activeSlot: mealType === 'snack' ? 'evening_snack' : mealType,
    logLabel: `Log ${calculated.calories} kcal`,
    submitting: !!submitting,
  };
}

/** Maps a tap from the native sheet onto the page's own state setters. */
export function handleFoodSheetEvent(e, c) {
  if (e.type === 'close') c.close();
  else if (e.type === 'unit') { triggerHaptic('light'); c.setSelectedUnit(e.key); }
  else if (e.type === 'step') c.setServings((v) => Math.max(c.step, Math.round((v + e.dir * c.step) * 100) / 100));
  else if (e.type === 'qty') c.setServings(Math.min(999, Math.round(e.value * 100) / 100));
  else if (e.type === 'mix') { triggerHaptic('light'); c.changeDrink({ row: e.row, key: e.key, dir: e.dir }); }
  else if (e.type === 'style') c.setCookingStyle(e.key);
  else if (e.type === 'side') { const x = ACCOMPANIMENTS[Number(e.key)]; if (x) c.addSide({ food_name: x.name, calories: x.cal, protein: x.p, carbs: x.c, fats: x.f, fibre: x.fb, serving_unit: x.unit }); }
  else if (e.type === 'slot') c.setMealType(e.key);
  else if (e.type === 'log') c.log();
  else if (e.type === 'report') c.report?.();
}
