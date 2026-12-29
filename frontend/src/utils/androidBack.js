import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { handleBack } from './backStack';

/** Android Back: close the top popup, else go back one page, else leave the app. */
export function initAndroidBack() {
  if (Capacitor.getPlatform?.() !== 'android') return;
  const home = ['/dashboard', '/', '/chat', '/arena', '/settings'];
  App.addListener('backButton', () => {
    if (handleBack()) return;
    const path = window.location.pathname;
    if (home.includes(path) && path !== '/search') {
      // a tab: Back from Arena/Settings/Companion goes to Home first, Home exits
      if (path !== '/dashboard' && path !== '/') { window.history.length > 1 ? window.history.back() : window.location.assign('/dashboard'); return; }
      App.exitApp();
      return;
    }
    if (window.history.length > 1) window.history.back(); else App.exitApp();
  });
}
