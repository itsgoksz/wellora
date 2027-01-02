import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Capacitor } from '@capacitor/core';
import { nativeWellora } from './api';

const KEY = 'wellora_haptics';
export const hapticsOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setHapticsOn = (on) => { try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch { /* storage is off */ } };

export const triggerHaptic = (style = 'light') => {
  if (!hapticsOn()) return;
  try {
    if (typeof window !== 'undefined') {
      // 1. Native Capacitor Haptics on iOS / Android
      if (window.Capacitor?.isNativePlatform && window.Capacitor.isNativePlatform()) {
        // Android: the system's own haptic effects
        if (Capacitor.getPlatform?.() === 'android' && nativeWellora?.haptic) {
          nativeWellora.haptic({ type: style }).catch(() => {});
          return;
        }
        if (style === 'heavy') {
          Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
        } else if (style === 'medium') {
          Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
        } else if (style === 'success') {
          Haptics.notification({ type: NotificationType.Success }).catch(() => {});
        } else {
          Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
        }
        return;
      }

      // 2. Web Vibration API fallback
      if ('vibrate' in navigator) {
        if (style === 'heavy') navigator.vibrate?.([20, 40, 20]);
        else if (style === 'medium') navigator.vibrate?.(15);
        else if (style === 'success') navigator.vibrate?.([10, 30, 15]);
        else navigator.vibrate?.(8);
      }
    }
  } catch {
    // Silent fallback
  }
};

