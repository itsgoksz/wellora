import foods from '../data/offlineFoodDb.json';

// OCR often reads a letter as a digit inside a word ("Chocol1te" for "Chocolate").
// We try letter swaps for the digit and keep the one that is a real word in our food data.
const SWAPS = { 0: 'o', 1: 'ail', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b' };
let vocab = null;

function getVocab() {
  if (vocab) return vocab;
  vocab = new Set();
  for (const f of foods) for (const w of (f.n || '').toLowerCase().split(/[^a-z]+/)) if (w.length > 2) vocab.add(w);
  return vocab;
}

function candidates(token) {
  let out = [''];
  for (const ch of token) {
    const opts = /\d/.test(ch) ? [...(SWAPS[ch] || ch)] : [ch];
    out = out.flatMap((p) => opts.map((o) => p + o));
    if (out.length > 200) break;
  }
  return out;
}

function applyCase(orig, fixed) {
  if (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase()) return fixed[0].toUpperCase() + fixed.slice(1);
  return fixed;
}

/** Fix letter↔digit slips inside words on one line; leaves "2x", "6pcs", prices and plain words alone. */
export function fixOcrDigits(line) {
  return line.replace(/\b[A-Za-z]+\d+[A-Za-z]+\b/g, (tok) => {
    if (/^\d*x\d*$/i.test(tok)) return tok;
    const v = getVocab();
    const lower = tok.toLowerCase();
    const hit = candidates(lower).find((c) => v.has(c));
    return hit ? applyCase(tok, hit) : tok;
  });
}
