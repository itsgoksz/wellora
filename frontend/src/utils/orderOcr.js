/**
 * orderOcr.js — reads text out of an order screenshot, on the device (the image is never uploaded).
 * tesseract.js is lazy-loaded so it costs nothing until someone actually picks a screenshot.
 * Dark-mode screenshots (light text on dark) are inverted first, since OCR works best on dark-on-light.
 */
import { nativeWellora } from './api';

async function prepare(file) {
  const bmp = await createImageBitmap(file);
  const scale = bmp.width < 1200 ? 2 : 1; // small phone screenshots read better upscaled
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width * scale;
  canvas.height = bmp.height * scale;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  let sum = 0;
  const step = 4 * 37;
  let n = 0;
  for (let i = 0; i < d.length; i += step) { sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
  if (sum / n < 110) {
    for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }
    ctx.putImageData(img, 0, 0);
  }
  return canvas;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export const ocrInfo = { engine: '', error: '', chars: 0 };

export async function readOrderScreenshot(file, onProgress) {
  ocrInfo.engine = ''; ocrInfo.error = ''; ocrInfo.chars = 0;
  // 1. Native OCR when the app provides it (Apple Vision on iOS): more accurate and faster, and handles dark mode itself.
  if (nativeWellora?.recognizeText) {
    try {
      const res = await nativeWellora.recognizeText({ base64: await fileToBase64(file) });
      if (res?.text && res.text.trim()) { ocrInfo.engine = 'native'; ocrInfo.chars = res.text.length; return res.text; }
      ocrInfo.error = 'native returned no text; ';
    } catch (e) {
      ocrInfo.error = `native: ${e?.message || e}; `;
      console.warn('[orderOcr] native OCR failed, falling back to web OCR', e);
    }
  }
  // 2. Web / Android fallback: Tesseract in a worker.
  ocrInfo.engine = 'web';
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m) => { if (m.status === 'recognizing text' && onProgress) onProgress(m.progress); },
  });
  try {
    const canvas = await prepare(file);
    const { data } = await worker.recognize(canvas);
    ocrInfo.chars = (data.text || '').length;
    return data.text || '';
  } finally {
    await worker.terminate();
  }
}
