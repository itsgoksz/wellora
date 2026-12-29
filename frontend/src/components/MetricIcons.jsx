// Refined 24px line icons (1.5 stroke, round caps) for the nutrition and hydration metrics.
const ART = {
  energy: (
    <>
      <path d="M12.2 3.2c.4 2.6-.9 3.9-2.3 5.3C8.5 9.9 7 11.4 7 14a5 5 0 0 0 10 0c0-2-.9-3.4-2-4.6-.3 1.2-.9 1.9-1.7 2.2.5-2.9-.2-6.1-1.1-8.4Z" />
      <path d="M12 20.4c-1.5 0-2.6-1-2.6-2.4 0-1.2.8-2 1.6-2.8.3-.3.6-.7.7-1.2.9.7 2.9 2 2.9 4 0 1.4-1.1 2.4-2.6 2.4Z" strokeOpacity=".55" />
    </>
  ),
  protein: (
    <>
      <circle cx="7" cy="8" r="2.4" /><circle cx="17" cy="8" r="2.4" /><circle cx="12" cy="17" r="2.4" />
      <path d="M9 9.2l1.6 4.4M15 9.2l-1.6 4.4M9.4 8h5.2" strokeOpacity=".6" />
    </>
  ),
  carbs: (
    <>
      <path d="M12 21V8" />
      <path d="M12 8c-2.6-.2-3.8-1.6-3.8-3.6 2.6.1 3.8 1.5 3.8 3.6Zm0 0c2.6-.2 3.8-1.6 3.8-3.6-2.6.1-3.8 1.5-3.8 3.6Z" />
      <path d="M12 13c-2.6-.2-3.8-1.6-3.8-3.6 2.6.1 3.8 1.5 3.8 3.6Zm0 0c2.6-.2 3.8-1.6 3.8-3.6-2.6.1-3.8 1.5-3.8 3.6Z" />
      <path d="M12 18c-2.6-.2-3.8-1.6-3.8-3.6 2.6.1 3.8 1.5 3.8 3.6Zm0 0c2.6-.2 3.8-1.6 3.8-3.6-2.6.1-3.8 1.5-3.8 3.6Z" />
    </>
  ),
  fats: (
    <>
      <path d="M12 3.5s5.6 5.6 5.6 9.7a5.6 5.6 0 0 1-11.2 0C6.4 9.1 12 3.5 12 3.5Z" />
      <path d="M9.2 13.4a2.8 2.8 0 0 0 2.2 2.6" strokeOpacity=".6" />
    </>
  ),
  fibre: (
    <>
      <path d="M5 19C4.2 11 9 5 19 4.6c.4 9.6-5.6 14.8-14 14.4Z" />
      <path d="M5 19c3.4-3.8 6.6-6.6 10.4-9" strokeOpacity=".6" />
    </>
  ),
  water: (
    <>
      <path d="M12 3.5s6 6.1 6 10.3a6 6 0 0 1-12 0C6 9.6 12 3.5 12 3.5Z" />
      <path d="M8.6 14.2c1 .8 2 .8 3 0s2-.8 3 0" strokeOpacity=".6" />
    </>
  ),
  score: (
    <>
      <circle cx="12" cy="12" r="8" strokeOpacity=".35" />
      <path d="M12 4a8 8 0 0 1 7.6 5.5" /><path d="M8.6 12.4l2.4 2.4 4.4-4.8" />
    </>
  ),
  burn: (
    <>
      <path d="M13 3 6 13.2h5.2L10.6 21 18 10.4h-5.4Z" />
    </>
  ),
};

export default function MetricIcon({ name, size = 18, color = 'currentColor', className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {ART[name]}
    </svg>
  );
}
