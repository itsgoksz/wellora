// "Add this dish" requests. Sent to the same review queue as food corrections (food_reports); nothing is added automatically.
// No account details are included, only the dish name and an optional note typed by the user.
import { supabase } from './supabase';

const KEY = 'wellora_dish_requests_v1';
const norm = (n) => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ');
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch { return []; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v.slice(-100))); } catch { /* storage full */ } };

export function hasRequestedDish(name) {
  return read().some((r) => r.key === norm(name));
}

async function send(r) {
  if (!supabase) return false;
  try {
    const { error } = await supabase.from('food_reports').insert({
      food_name: r.name,
      corrected: { request: true },
      note: `DISH REQUEST${r.note ? `: ${r.note}` : ''}`,
      reported_at: r.at,
    });
    return !error;
  } catch {
    return false;
  }
}

/** Records the request on this device and tries to send it (plus any earlier ones that were not sent). */
export async function requestDish(name, note = '') {
  const clean = String(name || '').trim().slice(0, 80);
  if (clean.length < 2) return { ok: false };
  const list = read();
  if (!list.some((r) => r.key === norm(clean))) list.push({ key: norm(clean), name: clean, note: String(note || '').trim().slice(0, 200), at: new Date().toISOString(), sent: false });
  for (const r of list) { if (!r.sent && (await send(r))) r.sent = true; }
  write(list);
  return { ok: true, sent: list.find((r) => r.key === norm(clean))?.sent ?? false };
}
