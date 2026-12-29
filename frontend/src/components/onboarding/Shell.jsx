/** Full-screen frame shared by the onboarding screens: soft glow, optional header, scrolling body, pinned footer. */
export default function Shell({ header, footer, children, glow = 'violet' }) {
  return (
    <div className="h-full flex flex-col" style={{ paddingTop: 'calc(var(--sai-top, 0px) + 12px)', paddingBottom: 'calc(var(--sai-bottom, 0px) + 14px)' }}>
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className={`absolute -top-40 left-1/2 -translate-x-1/2 w-[560px] h-[520px] rounded-full blur-[120px] ${glow === 'teal' ? 'bg-teal-500/20' : 'bg-violet-600/25'}`} />
        <div className="absolute -bottom-40 -right-24 w-[420px] h-[420px] rounded-full bg-fuchsia-600/10 blur-[120px]" />
      </div>
      {header && <div className="relative shrink-0 w-full max-w-md mx-auto px-6">{header}</div>}
      <div className="relative flex-1 min-h-0 overflow-y-auto no-scrollbar">
        <div className="min-h-full w-full max-w-md mx-auto px-6 py-4 flex flex-col">{children}</div>
      </div>
      {footer && <div className="relative shrink-0 w-full max-w-md mx-auto px-6 pt-3">{footer}</div>}
    </div>
  );
}

export const primaryBtn = 'w-full h-14 rounded-2xl bg-white text-zinc-950 font-semibold text-[15px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-50';
