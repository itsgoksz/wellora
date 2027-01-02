/**
 * Keeps the page still while any popup (a full-screen fixed overlay) is open.
 * Touches inside a scrollable part of the popup still scroll it; touches anywhere else are ignored.
 */
let locked = false;
let queued = false;

function isPopup(el) {
  const cs = getComputedStyle(el);
  if (cs.position !== 'fixed' || cs.pointerEvents === 'none' || cs.display === 'none' || cs.visibility === 'hidden') return false;
  if (parseFloat(cs.opacity) < 0.05 || (parseInt(cs.zIndex, 10) || 0) < 50) return false;
  return el.offsetWidth >= window.innerWidth * 0.9 && el.offsetHeight >= window.innerHeight * 0.85;
}

function scrollableInside(target, root) {
  for (let el = target; el && el !== document.body; el = el.parentElement) {
    if (el.nodeType !== 1) continue;
    const oy = getComputedStyle(el).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return true;
    if (el === root) break;
  }
  return false;
}

function onTouchMove(e) {
  if (e.target.type === 'range') return; // dragging a slider, not the page
  const root = e.target.closest && [...document.querySelectorAll('.fixed')].find((n) => n.contains(e.target) && isPopup(n));
  if (root && scrollableInside(e.target, root)) return;
  if (e.cancelable) e.preventDefault();
}

function check() {
  queued = false;
  const open = [...document.querySelectorAll('.fixed')].some(isPopup);
  if (open === locked) return;
  locked = open;
  document.documentElement.classList.toggle('popup-open', open);
  if (open) window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
  else window.removeEventListener('touchmove', onTouchMove, { capture: true });
}

export function initPopupScrollLock() {
  if (typeof document === 'undefined') return;
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
  schedule();
}
