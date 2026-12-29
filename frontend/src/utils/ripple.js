/**
 * Android Material ripple: a circle grows from the touch point and fades, clipped to the pressed button. It is drawn in
 * a separate fixed overlay, so it never changes the button's own layout, overflow or shadows.
 */
export function initRipple() {
  if (typeof document === 'undefined' || !document.documentElement.classList.contains('lg-android')) return;
  if (!document.getElementById('wl-ripple-css')) {
    const st = document.createElement('style');
    st.id = 'wl-ripple-css';
    st.textContent = '@keyframes wlRipple{from{transform:scale(0);opacity:.34}to{transform:scale(1);opacity:0}}';
    document.head.appendChild(st);
  }
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = e.target?.closest?.('button, [role="button"], a[href], summary');
    if (!el || el.disabled || el.hasAttribute('data-no-ripple') || el.closest('[data-no-ripple]')) return;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24 || (r.width > window.innerWidth * 0.98 && r.height > window.innerHeight * 0.5)) return;
    const cs = getComputedStyle(el);
    const dark = !document.documentElement.classList.contains('light');
    const box = document.createElement('div');
    box.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius};overflow:hidden;pointer-events:none;z-index:2147483000;`;
    const size = Math.hypot(Math.max(e.clientX - r.left, r.right - e.clientX), Math.max(e.clientY - r.top, r.bottom - e.clientY)) * 2;
    const dot = document.createElement('div');
    dot.style.cssText = `position:absolute;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;background:${dark ? '#fff' : '#3a2a7a'};opacity:0;animation:wlRipple 520ms cubic-bezier(.2,.6,.3,1) forwards;`;
    box.appendChild(dot);
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 560);
  }, { passive: true, capture: true });
}
