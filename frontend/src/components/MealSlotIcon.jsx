// Hand-drawn line icons for the five meal slots (one consistent 24px grid, 1.7 stroke).
const P = {
  breakfast: (
    <>
      <path d="M3 16h18" /><path d="M6 16a6 6 0 0 1 12 0" /><path d="M12 6v2.2M5.2 9.2l1.5 1.4M18.8 9.2l-1.5 1.4" />
    </>
  ),
  morning_snack: (
    <>
      <path d="M5 9h11v4.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 13.5Z" /><path d="M16 10.5h1.2a2.3 2.3 0 0 1 0 4.6H15.6" /><path d="M8.5 5.5c0 1 .8 1.2.8 2.2M11.8 5.5c0 1 .8 1.2.8 2.2" />
    </>
  ),
  lunch: (
    <>
      <circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="3.6" />
    </>
  ),
  evening_snack: (
    <>
      <path d="M4 12h13v1.6A4.4 4.4 0 0 1 12.6 18H8.4A4.4 4.4 0 0 1 4 13.6Z" /><path d="M17 13h.8a2 2 0 0 0 0-4H17" /><path d="M2.5 20h16" />
    </>
  ),
  dinner: <path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z" />,
  water: <path d="M12 3.5s6 6.1 6 10.3a6 6 0 0 1-12 0C6 9.6 12 3.5 12 3.5Z" />,
};

export default function MealSlotIcon({ slot, size = 18, className = '', soft = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={soft ? 'currentColor' : 'none'} fillOpacity={soft ? 0.16 : undefined} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {P[slot] || P.lunch}
    </svg>
  );
}
