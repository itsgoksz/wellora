// Crash reporting (Sentry) + product analytics (PostHog). Both are no-ops unless the
// matching env key is set, and are loaded lazily so they never block startup.
// Privacy: events carry names and coarse counts only, never meal text or health values.
const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN;
const PH_KEY = import.meta.env.VITE_POSTHOG_KEY;
const PH_HOST = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';

let sentry = null;
let ph = null;
const queue = [];

export function initTelemetry() {
  if (SENTRY_DSN) {
    import('@sentry/react').then((S) => {
      S.init({ dsn: SENTRY_DSN, tracesSampleRate: 0.05, sendDefaultPii: false });
      sentry = S;
    }).catch(() => {});
  }
  if (PH_KEY) {
    import('posthog-js').then(({ default: posthog }) => {
      posthog.init(PH_KEY, {
        api_host: PH_HOST,
        autocapture: false,
        capture_pageview: false,
        persistence: 'localStorage',
        disable_session_recording: true,
      });
      ph = posthog;
      queue.splice(0).forEach(([n, p]) => posthog.capture(n, p));
    }).catch(() => {});
  }
}

export function track(name, props = {}) {
  if (!PH_KEY) return;
  if (ph) ph.capture(name, props);
  else if (queue.length < 50) queue.push([name, props]);
}

export function reportError(err) {
  try { sentry?.captureException(err); } catch { /* ignore */ }
}
