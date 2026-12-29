import { useEffect, useRef } from 'react';

/**
 * Android Back gesture: the top popup closes first, then the page goes back, then the app exits.
 * Popups register a close function while they are open (see useBackClose).
 */
const stack = [];

export function registerBack(fn) {
  const entry = { fn };
  stack.push(entry);
  return () => { const i = stack.indexOf(entry); if (i >= 0) stack.splice(i, 1); };
}

/** Closes the top popup. Returns true when something was closed. */
export function handleBack() {
  const top = stack[stack.length - 1];
  if (!top) return false;
  try { top.fn(); } catch { /* a popup that fails to close must not trap the user */ }
  return true;
}

/** While `active` is true, the Back gesture calls `onClose`. */
export function useBackClose(active, onClose) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!active) return undefined;
    return registerBack(() => ref.current && ref.current());
  }, [active]);
}
