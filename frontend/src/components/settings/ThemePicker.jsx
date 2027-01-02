import { Check } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { triggerHaptic } from '../../utils/haptics';

const LIGHT = { page: '#f3eefc', card: '#ffffff', line: '#cfc4ea', edge: 'rgba(110,90,160,0.25)' };
const DARK = { page: '#0d0b16', card: '#1e1a2e', line: '#4a4266', edge: 'rgba(255,255,255,0.14)' };

/** A tiny home screen in one look. */
function Screen({ look, clip }) {
  return (
    <span className="absolute inset-0 flex flex-col gap-1.5 p-2.5" style={{ background: look.page, clipPath: clip }}>
      <span className="w-7 h-1.5 rounded-full" style={{ background: look.line }} />
      <span className="flex-1 rounded-lg flex items-center justify-center" style={{ background: look.card }}>
        <span className="w-6 h-6 rounded-full border-[3px]" style={{ borderColor: '#8b5cf6', borderRightColor: look.line }} />
      </span>
      <span className="h-3 rounded-md" style={{ background: look.card }} />
      <span className="h-3 rounded-md" style={{ background: look.card }} />
    </span>
  );
}

export default function ThemePicker() {
  const choice = useStore((s) => s.themeChoice);
  const setChoice = useStore((s) => s.setThemeChoice);
  const options = [['device', 'Device'], ['light', 'Light'], ['dark', 'Dark']];
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3">
      {options.map(([key, label]) => {
        const on = choice === key;
        return (
          <button key={key} type="button" role="radio" aria-checked={on} onClick={() => { triggerHaptic('light'); setChoice(key); }} className="cursor-pointer active:scale-[0.97] transition-transform">
            <span className="relative block h-[104px] rounded-[18px] overflow-hidden" style={{ boxShadow: on ? '0 0 0 2.5px #8b5cf6' : `0 0 0 1px ${key === 'dark' ? DARK.edge : LIGHT.edge}` }}>
              <Screen look={key === 'dark' ? DARK : LIGHT} />
              {key === 'device' && <Screen look={DARK} clip="polygon(100% 0, 100% 100%, 0 100%)" />}
              {on && <span className="absolute right-2 bottom-2 w-5 h-5 rounded-full flex items-center justify-center" style={{ background: '#8b5cf6', color: '#fff' }}><Check size={12} strokeWidth={3.2} /></span>}
            </span>
            <span className={`mt-2 block text-[13px] ${on ? 'font-semibold text-white' : 'text-zinc-400'}`}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
