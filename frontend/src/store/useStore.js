import { disconnectHevy } from '../utils/hevy';
import { create } from 'zustand'
import { lockBodyScroll, unlockBodyScroll } from '../utils/scrollLock'
import { getActiveUserId, setCachedAuthUserId, signOutUser } from '../utils/supabase'
import { getLocalTodayDate } from '../utils/offlineStore'

const ONBOARDING_KEY = 'wellora_onboarding_done';

// The theme follows the device until someone picks one. index.html reads the same key before the first paint.
// (An older key, 'wellora-theme', had no way back to the device setting, so it is no longer read.)
const THEME_KEY = 'wellora-theme-choice';
const lightQuery = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
const deviceTheme = () => (lightQuery?.matches ? 'light' : 'dark');
const savedThemeChoice = () => {
  try { const t = localStorage.getItem(THEME_KEY); return t === 'light' || t === 'dark' ? t : 'device'; } catch { return 'device'; }
};

const getInitialOnboarding = () => {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(ONBOARDING_KEY) === 'true';
  } catch {
    return false;
  }
};

function mapSessionToUser(session) {
  if (!session?.user) {
    return {
      id: getActiveUserId(),
      name: 'Guest',
      isAnonymous: true,
      email: null,
      phone: null
    };
  }
  const u = session.user;
  return {
    id: u.id,
    name: u.user_metadata?.full_name || u.user_metadata?.name || u.email?.split('@')[0] || u.phone || 'Wellora Member',
    isAnonymous: Boolean(u.is_anonymous),
    email: u.email || null,
    phone: u.phone || null,
    provider: u.app_metadata?.provider || (u.is_anonymous ? 'anonymous' : 'email')
  };
}

export const useStore = create((set, get) => ({
  user: mapSessionToUser(null),
  authSession: null,
  hasCompletedOnboarding: getInitialOnboarding(),

  setUser: (user) => set({ user }),

  setAuthSession: (session) => {
    setCachedAuthUserId(session?.user?.id || null);
    set({
      authSession: session || null,
      user: mapSessionToUser(session)
    });
  },

  completeOnboarding: () => {
    try {
      localStorage.setItem(ONBOARDING_KEY, 'true');
    } catch {}
    set({ hasCompletedOnboarding: true });
  },

  reopenOnboarding: () => {
    set({ hasCompletedOnboarding: false });
  },

  logout: async () => {
    await signOutUser();
    try {
      localStorage.removeItem(ONBOARDING_KEY);
      disconnectHevy(); // the Hevy key and lifts belong to the signed-out person
    } catch {}
    set({
      authSession: null,
      user: mapSessionToUser(null),
      hasCompletedOnboarding: false
    });
  },

  messages: [
    { id: 1, text: "Hi! What have you had to eat or drink today? You can type or speak naturally, like '2 idlis and a coffee'.", sender: "ai" }
  ],
  addMessage: (msg) => set((state) => ({ messages: [...state.messages, msg] })),

  dashboardData: null,
  setDashboardData: (data) => set({ dashboardData: data }),

  selectedDate: (() => {
    const initial = getLocalTodayDate();
    if (typeof window !== 'undefined') window.__WELLORA_SELECTED_DATE__ = initial;
    return initial;
  })(),
  setSelectedDate: (dateStr) => {
    const next = dateStr || getLocalTodayDate();
    if (typeof window !== 'undefined') window.__WELLORA_SELECTED_DATE__ = next;
    set({ selectedDate: next });
  },

  // Theme
  themeChoice: savedThemeChoice(), // 'device' | 'light' | 'dark'
  theme: savedThemeChoice() === 'device' ? deviceTheme() : savedThemeChoice(), // what is on screen
  setThemeChoice: (choice) => {
    try {
      if (choice === 'device') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, choice);
    } catch { /* storage is off: the choice lasts until the app closes */ }
    const theme = choice === 'device' ? deviceTheme() : choice;
    document.documentElement.classList.toggle('light', theme === 'light');
    set({ themeChoice: choice, theme });
  },
  // the quick switch: going back to what the device uses means following the device again
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    get().setThemeChoice(next === deviceTheme() ? 'device' : next);
  },

  // Named Modal / Sheet overlay tracking & rock-solid iOS body scroll lock
  openModals: {},
  setModalOpen: (name, isOpen) => set((state) => {
    const wasOpen = Boolean(state.openModals[name]);
    const isNowOpen = Boolean(isOpen);
    if (wasOpen === isNowOpen) return state;

    const next = { ...state.openModals, [name]: isNowOpen };
    const hadAny = Object.values(state.openModals).some(Boolean);
    const hasAny = Object.values(next).some(Boolean);

    if (!hadAny && hasAny) {
      lockBodyScroll();
    } else if (hadAny && !hasAny) {
      unlockBodyScroll();
    }

    return { openModals: next, activeModalCount: hasAny ? 1 : 0 };
  }),

  // Legacy backwards-compatible helpers
  activeModalCount: 0,
  registerModalOpen: (name = 'default') => get().setModalOpen(name, true),
  registerModalClose: (name = 'default') => get().setModalOpen(name, false),
}))

/** Keeps the theme in step with the device while the app is open. Returns a stop function. */
export function followDeviceTheme() {
  const update = () => {
    const { themeChoice, theme, setThemeChoice } = useStore.getState();
    if (themeChoice === 'device' && theme !== deviceTheme()) setThemeChoice('device');
  };
  const onVisible = () => { if (!document.hidden) update(); }; // it may have changed while the app was in the background
  update();
  lightQuery?.addEventListener?.('change', update);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    lightQuery?.removeEventListener?.('change', update);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
