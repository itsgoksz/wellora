// The food list is the heaviest part of the app. It is left out of the opening screen and fetched right after it appears,
// so the first search or typed meal is still instant.
export function warmUpApp() {
  const load = async () => {
    try {
      const { flushMissedSearches } = await import('./missedSearches');
      flushMissedSearches();
      await import('../pages/Search');
    } catch { /* fetched again when a food screen opens */ }
  };
  // iPhone web views have no requestIdleCallback
  const idle = window.requestIdleCallback ? () => window.requestIdleCallback(load, { timeout: 2000 }) : load;
  const timer = setTimeout(idle, 1200);
  return () => clearTimeout(timer);
}
