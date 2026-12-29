import { registerPlugin, Capacitor } from '@capacitor/core';

let nativeWellora = null;
try {
  nativeWellora = registerPlugin('Wellora');
} catch {
  // Running in standard browser
}

export { nativeWellora };


/**
 * The Mac/dev FastAPI server is a DEVELOPER tool, not part of the product. Real users run entirely on
 * the device + Supabase. A server base URL exists only if it was set explicitly: under Developer settings, or with
 * VITE_API_BASE when running `npm run dev`. Otherwise this returns '' and localFetch() fails fast.
 * It is never assumed: the dev server keeps one shared test user, so a new guest would see that history as their own.
 */
export const getApiBase = () => {
  if (typeof window === 'undefined') return '';
  const saved = localStorage.getItem('wellora_api_base');
  if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  return (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');
};

export const hasLocalBackend = () => Boolean(getApiBase());

/** fetch() against the dev server. Rejects immediately (no network wait) when no dev server is configured. */
export const localFetch = (path, init) => {
  const base = getApiBase();
  if (!base) return Promise.reject(new Error('no-local-backend'));
  return fetch(`${base}${path}`, init);
};

export const isDevMode = () => Boolean(import.meta.env.DEV) || (typeof window !== 'undefined' && localStorage.getItem('wellora_dev_mode') === '1');

export const setApiBase = async (url) => {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  localStorage.setItem('wellora_api_base', cleanUrl);
  if (nativeWellora?.setBackendUrl) {
    try {
      await nativeWellora.setBackendUrl({ url: cleanUrl });
    } catch (err) {
      console.warn('[Wellora] Could not sync backend URL to iOS:', err);
    }
  }
};

export const syncNativeBackendUrl = async () => {
  if (nativeWellora?.getBackendUrl) {
    try {
      const res = await nativeWellora.getBackendUrl();
      // Only developers carry a server URL; never copy a native default into a real user's settings.
      if (isDevMode() && res?.url && !res.url.includes('192.168.1.100')) {
        const currentSaved = localStorage.getItem('wellora_api_base');
        if (!currentSaved || currentSaved.includes('192.168.1.100')) {
          localStorage.setItem('wellora_api_base', res.url);
        }
      }
    } catch {
      // Ignored in non-native environments
    }
  }
};
