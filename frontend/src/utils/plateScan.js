import { supabase } from './supabase';
import { compressImageFileToBase64 } from './nutritionOcr';
import { resolveFood } from './offlineNlu';

const MESSAGES = {
  not_signed_in: 'Please sign in to scan a plate.',
  daily_limit: "You've used all of today's plate scans. They reset tomorrow, and you can still search or type what you ate.",
  no_food: "I couldn't spot any food in that photo. Try a closer, well-lit shot of the plate.",
  bad_image: "That photo couldn't be read. Try taking it again.",
  scan_failed: "The plate scan didn't work this time, so nothing was logged. Please try again, or type what you ate.",
  offline: 'You seem to be offline. Plate scan needs a connection, but you can still search or type what you ate.',
};

/** Prefer our own verified nutrition for a dish when it is sized per serving; otherwise keep the model's estimate. */
function enrich(item) {
  let hit = null;
  try { hit = resolveFood(item.name); } catch { hit = null; }
  const food = hit && !hit.approx ? hit.item : null;
  const perServing = food && food.unit && !/\b(g|ml)\b/i.test(String(food.unit)) && Number(food.cal) > 0;
  if (perServing) {
    return {
      ...item,
      name: food.name || item.name,
      unit: food.unit,
      cal: Math.round(food.cal),
      p: Number(food.p) || 0,
      c: Number(food.c) || 0,
      f: Number(food.f) || 0,
      source: 'database',
    };
  }
  return { ...item, source: 'estimate' };
}

/**
 * Sends a meal photo to the scan-plate edge function. Never invents a plate: on any failure the caller
 * gets { ok:false, message } and nothing is logged.
 */
export async function scanPlatePhoto(file) {
  const { data: sess } = supabase ? await supabase.auth.getSession() : { data: null };
  if (!sess?.session) return { ok: false, code: 'not_signed_in', message: MESSAGES.not_signed_in };
  let image;
  try {
    image = await compressImageFileToBase64(file, 1024);
  } catch {
    return { ok: false, code: 'bad_image', message: MESSAGES.bad_image };
  }
  try {
    const { data, error } = await supabase.functions.invoke('scan-plate', { body: { image_base64: image } });
    if (error) {
      let code = 'scan_failed';
      try { code = (await error.context.json())?.error || code; } catch { /* network-level failure */ }
      if (error.name === 'FunctionsFetchError') code = 'offline';
      return { ok: false, code, message: MESSAGES[code] || MESSAGES.scan_failed };
    }
    const items = (data?.items || []).map(enrich);
    if (!items.length) return { ok: false, code: 'no_food', message: MESSAGES.no_food };
    const tot = (k) => Math.round(items.reduce((s, it) => s + it[k] * it.qty, 0) * 10) / 10;
    return {
      ok: true,
      remaining: data.remaining,
      plate: {
        plateName: data.plateName,
        confidence: data.confidence,
        items,
        total_calories: Math.round(tot('cal')),
        total_protein: tot('p'),
        total_carbs: tot('c'),
        total_fats: tot('f'),
        is_fallback: false,
      },
    };
  } catch {
    return { ok: false, code: 'offline', message: MESSAGES.offline };
  }
}
