// Barcode hygiene shared by the live scanner, photo scan and lookup.

/** GS1 check digit (EAN-8, UPC-A, EAN-13, GTIN-14). */
export function hasValidCheckDigit(code) {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop();
  let sum = 0;
  digits.reverse().forEach((d, i) => { sum += d * (i % 2 === 0 ? 3 : 1); });
  return (10 - (sum % 10)) % 10 === check;
}

/** Expands a 8-digit UPC-E to its 12-digit UPC-A form. */
export function upcEToUpcA(upce) {
  if (!/^[01]\d{7}$/.test(upce)) return null;
  const ns = upce[0], d = upce.slice(1, 7), chk = upce[7];
  const last = d[5];
  let body;
  if (last === '0' || last === '1' || last === '2') body = `${d.slice(0, 2)}${last}0000${d.slice(2, 5)}`;
  else if (last === '3') body = `${d.slice(0, 3)}00000${d.slice(3, 5)}`;
  else if (last === '4') body = `${d.slice(0, 4)}00000${d[4]}`;
  else body = `${d.slice(0, 5)}0000${last}`;
  return `${ns}${body}${chk}`;
}

/** Everything the same product may be stored as: UPC-A, EAN-13 with a leading 0, GTIN-14, UPC-E expansion. */
export function codeVariants(raw) {
  const code = String(raw || '').replace(/\s+/g, '');
  const out = new Set([code]);
  if (/^\d+$/.test(code)) {
    if (code.length === 8) { const a = upcEToUpcA(code); if (a) { out.add(a); out.add(`0${a}`); } }
    if (code.length === 12) out.add(`0${code}`);
    if (code.length === 13 && code.startsWith('0')) out.add(code.slice(1));
    if (code.length === 14 && code.startsWith('0')) { out.add(code.slice(1)); if (code[1] === '0') out.add(code.slice(2)); }
  }
  return [...out];
}

/** True when a decoded value is a plausible product barcode (a misread usually fails the check digit). */
export function isProductBarcode(code) {
  return hasValidCheckDigit(String(code || '').trim());
}

// Manufacturer prefixes we are sure about; used only as a hint, never to pick a product.
const PREFIX_HINTS = [
  ['7622', 'Cadbury / Mondelez'],
  ['8901058', 'Nestlé India'],
  ['8901063', 'Britannia'],
  ['8901030', 'Hindustan Unilever'],
  ['8901725', 'ITC'],
];
export function brandHintForBarcode(code) {
  const c = String(code || '');
  const hit = PREFIX_HINTS.find(([p]) => c.startsWith(p));
  return hit ? hit[1] : null;
}
