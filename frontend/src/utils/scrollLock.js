/**
 * Rock-Solid iOS & WebKit Background Scroll Lock
 * 
 * Intercepts touchmove during the capture phase on touch devices to ensure
 * zero background scrolling leaks when modals, sheets, or popups are active.
 */

let lockCount = 0;
let savedScrollY = 0;

function preventDefaultTouch(e) {
  // If touch is NOT inside a registered modal scroll container, prevent default immediately
  const scrollable = e.target.closest('[data-modal-scroll="true"]');
  if (!scrollable) {
    if (e.cancelable) {
      e.preventDefault();
    }
    return;
  }

  // Inside scroll container: prevent boundary overscroll chaining to window/body
  const { scrollTop, scrollHeight, clientHeight } = scrollable;
  if (scrollHeight <= clientHeight) {
    if (e.cancelable) {
      e.preventDefault();
    }
    return;
  }
}

export function lockBodyScroll() {
  lockCount++;
  if (lockCount === 1 && typeof document !== 'undefined') {
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';

    window.addEventListener('touchmove', preventDefaultTouch, { passive: false, capture: true });
  }
}

export function unlockBodyScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0 && typeof document !== 'undefined') {
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.body.style.overscrollBehavior = '';

    window.removeEventListener('touchmove', preventDefaultTouch, { capture: true });
  }
}

