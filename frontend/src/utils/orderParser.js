import { fixOcrDigits } from './ocrFix';
/**
 * orderParser.js
 *
 * Turns pasted Swiggy / Zomato order text (order confirmation, order details, "share order" text,
 * email receipts) into { restaurant, platform, items: [{ raw, qty, name, variant, notes }] }.
 * Pure and dependency-free so it can be unit-tested in Node.
 */

const PRICE = String.raw`(?:₹|Rs\.?|INR)\s*\d[\d,]*(?:\.\d+)?`;

// Lines that are bill/summary/UI chrome, never food.
const NOISE_RE = new RegExp(
  '^(' +
    [
      'order\\s*(?:id|no|number|#|summary|details|placed|confirmed|status)?',
      'items?\\b', 'bill\\b', 'item\\s*total', 'sub\\s*-?total', 'delivery', 'platform', 'packag', 'taxes?', 'gst', 'cgst', 'sgst',
      'discount', 'coupon', 'offer', 'tip\\b', 'grand\\s*total', 'total', 'amount', 'paid', 'payment', 'savings?', 'you\\s*saved',
      'address', 'deliver(?:ed|y)?\\s*(?:to|at|by)', 'date', 'time', 'rate\\b', 'help', 're-?order', 'track', 'invoice', 'thank',
      'call\\b', 'phone', 'mobile', 'contact', 'cutlery', 'instructions?', 'ordered\\s*on', 'placed\\s*(?:on|at)', 'status',
      'swiggy\\s*one', 'zomato\\s*gold', 'surge', 'rain', 'handling', 'convenience', 'fee\\b', 'charges?', 'round(?:ing)?\\s*off',
      'view\\s*(?:bill|details|receipt|menu)', 'download', 'share', 'support', 'need\\s*help',
      'delivered\\b', 'flash\\s*sale', 'eligible', 'add\\s*items?', 'cooking', 'edit\\b', 'add\\s*more', 'add\\s*a\\s*note', 'special\\b', 'free\\b', 'claim\\b', 'added\\b', 'pay\\s*using', 'place\\s*order', 'lazypay', 'zomato\\s*money', 'cancel', 'repeat', 'rate\\s*order', 'get\\s*help',
    ].join('|') +
    ')',
  'i'
);

const RESTAURANT_RE = /^(?:order(?:ed)?\s+from|restaurant|from|your\s+order\s+from|order\s+at)\s*[:\-–]?\s*(.+)$/i;
const NOTE_RE = /^(?:\+|add[\s-]*ons?|extras?|customi[sz]ations?|size|variant|choice|options?|toppings?|crust|base|sauce|spice|spicy)\s*[:\-]?\s*(.*)$/i;

const stripEmoji = (s) =>
  s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/[•●▪■◆▶►·]/g, ' ');

function clean(s) {
  return s
    .replace(/[×✕✖]/g, 'x')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–•*#:]+|[\s\-–:]+$/g, '')
    .trim();
}

const PRICE_ANYWHERE_RE = new RegExp(String.raw`\s*${PRICE}\s*(?:/-)?`, 'gi');
const HAS_PRICE_RE = new RegExp(PRICE, 'i');

function stripPrice(s) {
  // prices can sit anywhere: "Item ₹249", "Item ₹59 x 2", "Item x 2 ₹498"
  return s.replace(PRICE_ANYWHERE_RE, ' ').replace(/\s+/g, ' ').trim();
}

function splitVariant(name) {
  // "Classic Smash Burger (Regular)" -> name + variant ; keep "(6 pcs)" etc. in variant
  const m = name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (m && m[1]) return { name: m[1].trim(), variant: m[2].trim() };
  return { name: name.trim(), variant: '' };
}

// OCR leaves debris: ₹ read as a letter ("F295"), icons read as trailing "Q" / "EE" / "[D".
function cleanOcrTail(line) {
  // Row-grouped OCR joins columns with two spaces: "1 x Veggie Seagal  ·295" -> drop a trailing numeric column
  const cols = line.split(/ {2,}/);
  if (cols.length > 1 && /^[^A-Za-z0-9]{0,2}[A-Za-z]?\s?\d[\d.,]*$/.test(cols[cols.length - 1].trim())) {
    line = cols.slice(0, -1).join(' ');
  }
  // In "N x Item" rows a trailing bare number is the price whose ₹ sign was dropped or read as a dot ("Veggie Seagal 295")
  if (!HAS_PRICE_RE.test(line) && /^\d{1,2}\s*[x×]\s+[A-Za-z]/i.test(line)) line = line.replace(/\s+\d{2,4}(?:\.\d+)?$/, '');
  return line
    .replace(/\s+[^\w\s₹]{1,2}\d{2,4}(?:\.\d+)?$/, '') // "·295"
    .replace(/\s+[A-Za-z%]\d{2,4}(?:\.\d+)?$/, '')
    .replace(/\s+(?:\[?[A-Z]\]?|([A-Z])\1)$/, '')
    .trim();
}

function parseItemLine(line, allowBareQty = true) {
  const noPrice = stripPrice(line);
  const hadPrice = HAS_PRICE_RE.test(line);
  let m;

  // "2 x Classic Burger"  /  "2x Classic Burger"
  if ((m = noPrice.match(/^(\d{1,2})\s*x\s*(.+)$/i))) return { qty: +m[1], rest: m[2] };
  // "Classic Burger x 2"  /  "Classic Burger x2"
  if ((m = noPrice.match(/^(.+?)\s*x\s*(\d{1,2})$/i))) return { qty: +m[2], rest: m[1] };
  // "Classic Burger (Qty: 2)" / "Qty 2 Classic Burger"
  if ((m = noPrice.match(/^(.+?)\s*[\(\[]?\s*qty\s*[:\-]?\s*(\d{1,2})\s*[\)\]]?$/i))) return { qty: +m[2], rest: m[1] };
  if ((m = noPrice.match(/^qty\s*[:\-]?\s*(\d{1,2})\s+(.+)$/i))) return { qty: +m[1], rest: m[2] };
  // "2 Classic Burger" (number then a word) — but not "6 pcs ..." / "2 min"
  if (allowBareQty && (m = noPrice.match(/^(\d{1,2})\s+(?!pcs?\b|pieces?\b|min|km|ml|g\b)([A-Za-z].+)$/i))) return { qty: +m[1], rest: m[2] };
  // price-terminated line with no quantity: "Classic Burger ₹249"
  if (hadPrice && /^[A-Za-z]/.test(noPrice)) return { qty: 1, rest: noPrice };
  return null;
}

// Everything below these headings is upsell / payment chrome, never part of the order.
const STOP_RE = /^(?:special\s*prices|add\s*any\s*one|you\s*may\s*also|complete\s*your\s*meal|zomato\s*money|pay\s*using|bill\s*details|order\s*placed|ordered\s*on|people\s*also|frequently\s*bought)/i;

// Cart layout: "Atomic Dog  - 1 +" then "Edit >  ₹195". The "Edit" row marks the line above it as an item.
function normaliseCart(lines) {
  const STEP = /\s*[-–—−~=_]\s*(\d{1,2})\s*[+t]\s*(?:(?:₹|Rs\.?)?\s*\d[\d,.]*)?\s*$/;
  const out = [];
  for (const l of lines) {
    const only = l.match(/^[-–—−~=_]?\s*(\d{1,2})\s*\+$/);
    if (only) {
      // the stepper can sit below a dropped "Customize" row, so attach it to the last real line
      let at = -1;
      for (let i = out.length - 1; i >= 0 && at < 0; i--) if (out[i].cart) at = i;
      if (at < 0) for (let i = out.length - 1; i >= 0 && at < 0; i--) if (!out[i].drop) at = i;
      if (at >= 0) out[at].qty = +only[1];
      continue;
    }
    if (/^\W{0,2}(?:edit|customi[sz]e)\b/i.test(l)) {
      let prev = null;
      for (let i = out.length - 1; i >= 0; i--) if (!out[i].drop) { prev = out[i]; break; }
      if (prev) prev.cart = true;
      out.push({ text: l, drop: true });
      continue;
    }
    // stepper anywhere in the row ("Chicken Yakitori (6 Skewers) - 1 + ₹369 ₹209"): take its number, drop it and the prices
    const mid = l.match(/\s+[-–—−~=_]\s*(\d{1,2})\s*[+t]\s*(?=$|[₹R7\d])/);
    const m = mid || l.match(STEP);
    if (mid) out.push({ text: l.slice(0, mid.index).trim(), qty: +mid[1] });
    else out.push(m ? { text: l.replace(STEP, '').trim(), qty: +m[1] } : { text: l });
  }
  return out.filter((o) => !o.drop).map((o) => {
    if (!o.cart || /^\d{1,2}\s*[x×]/i.test(o.text)) return o.text;
    // price debris after the dish name: "₹369 ₹209", or OCR reading ₹ as 7 ("7369 7209"), or a lone trailing digit
    const name = o.text
      .replace(/(?:\s+(?:₹|Rs\.?)\s*\d[\d,.]*)+\s*$/i, '')
      .replace(/(?:\s+7\d{2,3})+\s*$/, '')
      .replace(/\s+\d{1,2}\s*$/, '')
      .trim();
    return `${o.qty || 1} x ${name || o.text}`;
  });
}

export function parseOrderText(text = '') {
  const result = { restaurant: '', platform: null, items: [] };
  if (!text || !text.trim()) return result;

  const lower = text.toLowerCase();
  if (/swiggy/.test(lower)) result.platform = 'swiggy';
  else if (/zomato/.test(lower)) result.platform = 'zomato';

  let lines = text
    .split(/\r?\n/)
    .map((l) => clean(fixOcrDigits(stripEmoji(l))))
    .filter(Boolean);
  lines = normaliseCart(lines);

  // If the text uses "N x Item" lines, a bare "8 Name" is OCR debris from a logo, not a quantity.
  const hasXFormat = lines.some((l) => /(?:^|\s)\d{1,2}\s*[x×]\s+[A-Za-z]/i.test(l));
  let restaurantFallback = '';
  let seenItem = false;

  for (let line of lines) {
    // OCR junk: veg/non-veg marker glyphs read as stray characters before the quantity ("© 1 x Veggie Seagal")
    line = line.replace(/^[^A-Za-z0-9₹+]+/, '').replace(/^[A-Za-z0-9]{1,2}\s+(?=\d{1,2}\s*[x×]\s)/, '');
    line = cleanOcrTail(line);
    if (!line) continue;
    if (STOP_RE.test(line) && seenItem) break;
    // Restaurant, explicit
    const rm = line.match(RESTAURANT_RE);
    if (rm && !result.restaurant) {
      result.restaurant = stripPrice(rm[1]).replace(/\s*[,|\-–]\s*(?:[A-Z][a-z]+\s*){1,3}$/, (x) => x).trim();
      continue;
    }

    // Customisation / add-on lines attach to the previous item
    const nm = line.match(NOTE_RE);
    if (nm && seenItem && !/^\d/.test(line)) {
      const last = result.items[result.items.length - 1];
      const note = stripPrice(nm[1] || line.replace(/^\+\s*/, ''));
      if (note) last.notes.push(note);
      continue;
    }

    if (NOISE_RE.test(line) || /^[\s₹Rs.\d,]+$/i.test(line)) continue;

    const item = parseItemLine(line, !hasXFormat);
    if (item) {
      const { name, variant } = splitVariant(clean(item.rest));
      if (name.length >= 2 && /[A-Za-z]/.test(name)) {
        result.items.push({ raw: line, qty: Math.max(1, Math.min(item.qty, 20)), name, variant, notes: [] });
        seenItem = true;
        continue;
      }
    }

    // After an item, a short plain text line with no digits is a customisation ("Cheddar Cheese")
    if (seenItem && /^[A-Za-z][A-Za-z ,&'’+\-]{2,40}$/.test(line) && !/\b(bangalore|bengaluru|nagar|road|street|layout|mumbai|delhi|hyderabad|chennai|pune)\b/i.test(line)) {
      result.items[result.items.length - 1].notes.push(line);
      continue;
    }

    // Before any item: the first plain text line is most likely the restaurant name
    const headerLine = line.replace(/^[A-Za-z0-9]\s+(?=[A-Z])/, '');
    if (!seenItem && !restaurantFallback && /^[A-Za-z]/.test(headerLine) && line.length <= 60 && !HAS_PRICE_RE.test(line) && !/^(swiggy|zomato)$/i.test(line)) {
      restaurantFallback = headerLine;
    }
  }

  if (!result.restaurant) result.restaurant = restaurantFallback;
  result.restaurant = result.restaurant.replace(/\s*\b\d{1,3}\s*[-–]\s*\d{1,3}\s*mins?\b.*$/i, '').replace(/\s*\b\d{1,3}\s*mins?\b.*$/i, '').replace(/\s+/g, ' ').trim();
  return result;
}
