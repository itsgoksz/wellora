/** The numbers and wording behind the food sheet, shared by Search, the add-meal window and the native iPhone sheet. */
import { calculateIndianMealMacros, COOKING_STYLES, findUnit, getAvailableUnitsForFood, isCookingStyleApplicable, servingsForUnit } from './indianPortions';
import { applyMix, changeMix, drinkName, drinkSpec, mixRows, mixText } from './drinks';

/** Where the sheet starts for a food: its listed portion, one of it, and a drink's usual powder, milk and sugar. */
export function startSheet(food) {
  const units = getAvailableUnitsForFood(food.food_name, food.serving_unit, food);
  return { unit: units[0]?.key || 'serving', servings: 1, mix: drinkSpec(food)?.start || null };
}

/** How big the chosen cup is next to the listed one. */
function cupRatio(food, unitKey) {
  const u = findUnit(food, unitKey);
  return u?.multiplier || 1;
}

export function sheetState({ food, servings, unit, style = 'home', mix }) {
  const spec = drinkSpec(food);
  const parts = spec?.kind === 'parts';
  const u = findUnit(food, unit);
  // sugar and milk are added per cup, however the amount was entered
  const cups = u?.perGram ? 1 : servings;
  const ratio = u?.perGram ? servings * u.multiplier : cupRatio(food, unit);
  const listed = calculateIndianMealMacros(food, servings, unit, style);
  const m = spec ? mix || spec.start : null;
  const calculated = spec ? applyMix(spec, m, listed, cups, ratio) : listed;
  if (parts) calculated.unitLabel = 'Mug';
  return {
    calculated, spec, mix: m, ratio,
    // a drink made from parts has no cup sizes: its size is the milk you pour
    units: parts ? [] : getAvailableUnitsForFood(food.food_name, food.serving_unit, food),
    rows: mixRows(spec, m, ratio),
    step: u?.perGram ? 10 : u?.step || (food.portions && (u?.grams || 100) <= 30 ? 1 : 0.25),
    suffix: u?.perGram ? u.suffix : '×',
    subtitle: parts ? mixText(spec, m) || food.serving_unit : u?.sublabel || food.serving_unit || '1 serving',
    qtyLabel: u?.perGram ? `${servings}${u.suffix}` : `${servings}× ${calculated.unitLabel}`,
  };
}

export const tapMix = (state, event) => changeMix(state.spec, state.mix, event, state.ratio);

/** Switching to grams keeps the amount on screen, switching back returns to one. */
export const servingsAfterUnit = servingsForUnit;

/** The name written to the diary: "2× Idli", "120 g Keema Paratha", "Hot Chocolate (3 tsp powder, 250 ml toned milk)". */
export function sheetTitle({ food, servings, unit, style = 'home', mix }) {
  const u = findUnit(food, unit);
  const { spec, mix: m } = sheetState({ food, servings, unit, style, mix });
  const styled = style !== 'home' && isCookingStyleApplicable(food.food_name, food) ? COOKING_STYLES.find((s) => s.key === style)?.label : '';
  const parts = spec?.kind === 'parts';
  const base = spec && mixText(spec, m) ? drinkName(food.food_name) : food.food_name;
  const lead = u?.perGram ? `${servings}${u.suffix} ` : servings !== 1 ? `${servings}× ` : '';
  const plain = parts || u?.perGram || !u || u.key === 'serving' || u.key === 'piece' || u.key === 'l_base' || u.key === 'p_piece';
  const extra = [plain ? '' : u.label.replace(/\s*\(([^)]*)\)$/, ', $1'), styled, mixText(spec, m)].filter(Boolean).join(', ');
  return `${lead}${base}${extra ? ` (${extra})` : ''}`;
}
