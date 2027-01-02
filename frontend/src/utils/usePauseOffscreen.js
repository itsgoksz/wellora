import { useEffect, useRef } from 'react';

/** Ref for a block whose endless animations should stop while it is scrolled out of view. */
export function usePauseOffscreen() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      el.classList.toggle('cc-paused', !entries[entries.length - 1].isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}
