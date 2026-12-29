// Shares labels that a person confirmed, so the next person who scans the same pack finds it.
// Waits on the phone while offline or signed out, and tries again later. Only product details are sent.
import { submitBarcodeToSupabase, confirmBarcodeInSupabase } from './supabase';
import { sharedRow } from './labelEntry';

const KEY = 'wellora_label_shares_v1';
const DONE = 'wellora_label_checks_v1';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full */ } };

export const waitingShares = () => Object.keys(read(KEY)).length;

let running = null;
/** Sends everything that is waiting. A refused row (someone else already added this pack) is dropped, a failed one is kept. */
export function flushLabelShares() {
  running ??= (async () => {
    try {
      for (const [code, row] of Object.entries(read(KEY))) {
        const res = await submitBarcodeToSupabase(row);
        if (res?.retry) break; // offline or signed out: the rest would fail too
        const left = read(KEY);
        if (JSON.stringify(left[code]) === JSON.stringify(row)) { delete left[code]; write(KEY, left); }
      }
    } catch { /* tried again on the next start */ } finally { running = null; }
  })();
  return running;
}

export function shareLabel(barcode, product) {
  const row = sharedRow(barcode, product);
  if (!row) return;
  const all = read(KEY);
  all[row.barcode] = row;
  write(KEY, all);
  flushLabelShares();
}

export const hasCheckedLabel = (barcode) => Boolean(read(DONE)[barcode]);
/** "Matches my pack": one vote per person, counted on the server. */
export async function confirmLabel(barcode) {
  write(DONE, { ...read(DONE), [barcode]: Date.now() });
  return confirmBarcodeInSupabase(barcode);
}

if (typeof window !== 'undefined') window.addEventListener?.('online', () => { flushLabelShares(); });
