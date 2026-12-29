import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { nativeWellora } from '../utils/api';

/** True on an iPhone build that has the native glass food sheet. */
export const nativeFoodSheetAvailable = () => Capacitor.getPlatform?.() === 'ios' && typeof nativeWellora?.presentFoodSheet === 'function';

/**
 * Shows the food-log sheet natively (Apple's Liquid Glass). The page keeps all the state: it sends a plain
 * description of the sheet, and the native side sends taps back through `onEvent`.
 * Renders nothing itself.
 */
export default function NativeFoodSheet({ vm, hidden = false, onEvent, onUnavailable }) {
  const handler = useRef(onEvent);
  handler.current = onEvent;
  const vmRef = useRef(vm);
  vmRef.current = vm;
  const shown = useRef(false);
  const json = JSON.stringify(vm);

  useEffect(() => {
    let handle;
    Promise.resolve(nativeWellora.addListener('foodSheet', (e) => handler.current?.(e))).then((h) => { handle = h; });
    return () => { handle?.remove?.(); if (shown.current) nativeWellora.dismissFoodSheet?.().catch(() => {}); shown.current = false; };
  }, []);

  useEffect(() => {
    if (hidden) {
      if (shown.current) { shown.current = false; nativeWellora.dismissFoodSheet().catch(() => {}); }
      return;
    }
    if (!shown.current) {
      shown.current = true;
      nativeWellora.presentFoodSheet({ vm: vmRef.current }).then((r) => { if (!r?.ok) { shown.current = false; onUnavailable?.(); } }).catch(() => { shown.current = false; onUnavailable?.(); });
    } else {
      nativeWellora.updateFoodSheet({ vm: vmRef.current }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json, hidden]);

  return null;
}
