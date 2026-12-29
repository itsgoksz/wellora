import { MEAL_SLOTS } from '../utils/mealSlots';
import { triggerHaptic } from '../utils/haptics';

const SHORT = { breakfast: 'Breakfast', morning_snack: 'AM snack', lunch: 'Lunch', evening_snack: 'PM snack', dinner: 'Dinner' };

/** Five-slot meal selector: a clean text segmented control, scrolls on very narrow screens. */
export default function MealSlotPicker({ value, onChange, accent = 'white' }) {
  return (
    <div className="flex gap-1 p-1 rounded-2xl bg-white/[0.04] border border-white/[0.06] overflow-x-auto no-scrollbar" role="radiogroup" aria-label="Meal">
      {MEAL_SLOTS.map((s) => {
        const on = value === s.key || (s.key === 'evening_snack' && value === 'snack');
        return (
          <button key={s.key} type="button" role="radio" aria-checked={on}
            onClick={() => { triggerHaptic('light'); onChange(s.key); }}
            className={`flex-1 min-w-[62px] h-10 px-1 rounded-xl flex items-center justify-center text-[12.5px] font-medium transition-all cursor-pointer select-none whitespace-nowrap ${
              on ? (accent === 'amber' ? 'bg-amber-500 text-black font-semibold' : 'bg-white text-zinc-950 font-semibold shadow-sm') : 'text-zinc-400 hover:text-white'
            }`}>
            <span>{SHORT[s.key]}</span>
          </button>
        );
      })}
    </div>
  );
}
