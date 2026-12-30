import { useNavigate } from 'react-router-dom';
import { ChevronRight, Users } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';
import { getLocalTodayDate } from '../../utils/offlineStore';
import { CHEERS, GOALS, circleWeek } from '../../utils/circle';
import { Bar, Panel } from './kit';
import { useCircles } from './useCircles';

const COLORS = ['#8f63f5', '#34c28a', '#e8a13a', '#ef4f74', '#38b6e8', '#ff7a45', '#5aa86a', '#c062d8'];
export const memberColor = (i) => COLORS[i % COLORS.length];

export function Avatar({ name, index, size = 36, ring }) {
  const color = memberColor(index);
  return (
    <span className="shrink-0 rounded-full flex items-center justify-center font-semibold" aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.4, background: `${color}2e`, color, boxShadow: ring ? `0 0 0 2px ${color}` : undefined }}>
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

/** Arena's way in to Family Circle: this week's shared goal, or an invitation to start one. */
export default function CircleCard() {
  const navigate = useNavigate();
  const { circles } = useCircles();
  const circle = circles?.[0];
  const week = circle && circleWeek(circle, getLocalTodayDate());
  const cheer = circles?.flatMap((c) => c.cheers)[0];
  return (
    <Panel as="button" type="button" onClick={() => { triggerHaptic('light'); navigate('/circle'); }} className="w-full text-left p-5 cursor-pointer active:scale-[0.99] transition-transform">
      <span className="flex items-center gap-3">
        {circle ? (
          <span className="flex -space-x-2">{circle.members.slice(0, 4).map((m, i) => <Avatar key={m.id} name={m.name} index={i} size={34} />)}</span>
        ) : (
          <span className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center"><Users size={16} className="text-zinc-300" /></span>
        )}
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-semibold text-white truncate">{circle ? circle.name : 'Family Circle'}</span>
          <span className="block mt-0.5 text-[12px] text-zinc-500 truncate">
            {cheer ? `${cheer.from} ${CHEERS[cheer.kind]?.got}` : circle ? `${GOALS[circle.goalKind].label}, ${circle.goalDays} days each` : 'Keep each other going, with real numbers'}
          </span>
        </span>
        {week && <span className="text-[12.5px] font-semibold text-zinc-300 tabular-nums">{week.got} of {week.need}</span>}
        <ChevronRight size={16} className="text-zinc-500 shrink-0" />
      </span>
      {week && <Bar className="mt-4 h-1.5" pct={week.pct} color="linear-gradient(90deg,#34c28a,#7ee0b4)" />}
    </Panel>
  );
}
