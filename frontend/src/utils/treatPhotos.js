// Treat photography. Lookup order: the user's own photo (kept only on this device), a photo made for that exact treat,
// then one photo per kind of treat, and finally the line icon (when this returns null).
import { treatKind } from './treatKinds';

// scale zooms the 16:9 photo into the round dial; pos is the object-position that keeps the subject centred.
const SPECIFIC = [
  [/pani\s*puri|golgappa|puchka/i, { src: '/treats/pani-puri.webp', scale: 1.55, pos: '50% 50%' }],
  [/cake\s*fudge|fudge|corner\s*house/i, { src: '/treats/cake-fudge.webp', scale: 1.2, pos: '50% 38%' }],
];

// Per-kind framing for the round crop of each 16:9 photo.
const KIND_FRAME = {
  iced: { scale: 1.02, pos: '50% 50%' },
  hot: { scale: 1.3, pos: '50% 55%' },
  frozen: { scale: 1.02, pos: '50% 40%' },
  chocolate: { scale: 1.25, pos: '50% 55%' },
  cake: { scale: 1.4, pos: '50% 55%' },
  burger: { scale: 1.3, pos: '50% 50%' },
  savory: { scale: 1.35, pos: '50% 55%' },
  bowl: { scale: 1.4, pos: '50% 50%' },
  crunch: { scale: 1.05, pos: '35% 50%' },
  bite: { scale: 1.6, pos: '50% 60%' },
};
export const PHOTO_KINDS = ['iced', 'hot', 'frozen', 'chocolate', 'cake', 'burger', 'savory', 'bowl', 'crunch', 'bite'];

const key = (id) => `wellora_treat_photo_${id}`;

export function getUserTreatPhoto(id) {
  if (!id) return null;
  try { return localStorage.getItem(key(id)) || null; } catch { return null; }
}

export function removeUserTreatPhoto(id) {
  try { localStorage.removeItem(key(id)); } catch { /* ignore */ }
}

/** Crop to a centred square, shrink to 640px and store as a JPEG data URL on this device only. */
export function saveUserTreatPhoto(id, file) {
  return new Promise((resolve, reject) => {
    if (!id || !file || !/^image\//.test(file.type)) { reject(new Error('Pick an image file')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const out = Math.min(640, side);
        const cv = document.createElement('canvas');
        cv.width = out; cv.height = out;
        cv.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
        const data = cv.toDataURL('image/jpeg', 0.82);
        localStorage.setItem(key(id), data);
        resolve(data);
      } catch (e) { reject(e); } finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo')); };
    img.src = url;
  });
}

/** What to show in the dial for a treat: { src, scale, pos, own } or null for the line icon. */
export function treatPhoto(name = '', id = null, ownSrc = null) {
  const mine = ownSrc || getUserTreatPhoto(id);
  if (mine) return { src: mine, scale: 1, pos: '50% 50%', own: true };
  const hit = SPECIFIC.find(([re]) => re.test(String(name)));
  if (hit) return hit[1];
  const kind = treatKind(name);
  return PHOTO_KINDS.includes(kind) ? { src: `/treats/type-${kind}.webp`, ...KIND_FRAME[kind] } : null;
}
