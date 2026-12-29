import { nativeWellora } from './api';
import { parseLabelText } from './labelParser';

/**
 * Downscales an image File to a compact JPEG base64 data URL (max 1280px)
 * so mobile camera photos upload quickly and never crash WKWebView memory.
 */
export async function compressImageFileToBase64(file, maxDim = 1280) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result);
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Failed to decode image'));
    i.src = dataUrl;
  });

  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    if (w > h) {
      h = Math.round((h * maxDim) / w);
      w = maxDim;
    } else {
      w = Math.round((w * maxDim) / h);
      h = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.88);
}

/**
 * Reads a nutrition label photo entirely on the phone (Apple Vision on iOS, ML Kit on Android),
 * then parses the text. Nothing leaves the device. Never fills in numbers it could not read.
 */
export async function scanNutritionLabelPhoto(file) {
  if (!nativeWellora?.recognizeText) {
    return { ok: false, message: 'Reading a photo works in the phone app. Here you can type the numbers.' };
  }
  const image = await compressImageFileToBase64(file, 2000);
  let text = '';
  try {
    const res = await nativeWellora.recognizeText({ base64: image });
    text = res?.text || '';
  } catch {
    return { ok: false, message: 'Could not read that photo. Try a sharper, well-lit close-up of the Nutrition Facts table.' };
  }
  const parsed = parseLabelText(text);
  if (!parsed.ok) {
    return { ok: false, message: 'Could not find a nutrition table in that photo. Try a closer, flatter shot of the table, or type the numbers below.' };
  }
  return {
    ok: true,
    engine: 'on_device_ocr',
    productName: '',
    calories: parsed.calories,
    protein: parsed.protein,
    carbs: parsed.carbs,
    fats: parsed.fats,
    fibre: parsed.fibre,
    basis: parsed.basis,
    basisWeightG: parsed.basisWeightG,
    servingWeightG: parsed.basis === 'serving' ? parsed.basisWeightG : null,
    isPer100g: parsed.basis === 'per100',
    derivedCalories: parsed.derivedCalories,
    atwaterDeltaPct: parsed.atwaterDeltaPct,
    per100: parsed.per100,
    packG: parsed.packG,
    missing: parsed.missing,
  };
}

/**
 * Backup for hard labels: the photo goes to our own Supabase function, which asks a vision model to copy the printed
 * numbers. Only used when the user taps "Try cloud scan"; never automatic, never stored.
 */
export async function scanNutritionLabelCloud(file) {
  const { supabase } = await import('./supabase');
  const { data: sess } = supabase ? await supabase.auth.getSession() : { data: null };
  if (!sess?.session) return { ok: false, message: 'Please sign in to use cloud scan.' };
  const image = await compressImageFileToBase64(file, 1600);
  const { data, error } = await supabase.functions.invoke('read-label', { body: { image_base64: image } });
  if (error) {
    let code = '';
    try { code = (await error.context.json())?.error || ''; } catch { /* offline */ }
    const msg = {
      daily_limit: "You've used today's cloud label scans. Please type the numbers in below.",
      no_label: 'No nutrition table was found in that photo. Try a closer, flatter shot, or type the numbers below.',
    }[code];
    return { ok: false, message: msg || 'Cloud scan is not available right now. Please type the numbers in below.' };
  }
  const protein = data.protein ?? 0;
  const carbs = data.carbs ?? 0;
  const fats = data.fats ?? 0;
  const atwater = Math.round(protein * 4 + carbs * 4 + fats * 9);
  const derived = data.kcal == null;
  const calories = derived ? atwater : Math.round(data.kcal);
  if (!(calories > 0)) return { ok: false, message: 'Could not read the calories. Please type the numbers in below.' };
  return {
    ok: true,
    engine: 'cloud_ocr',
    productName: data.productName || '',
    calories,
    protein,
    carbs,
    fats,
    fibre: data.fibre ?? 0,
    basis: data.basis,
    basisWeightG: data.servingG || null,
    servingWeightG: data.basis === 'serving' ? data.servingG : null,
    isPer100g: data.basis === 'per100',
    derivedCalories: derived,
    atwaterDeltaPct: calories > 0 && atwater > 0 ? Math.round((Math.abs(calories - atwater) / calories) * 100) : 0,
  };
}
