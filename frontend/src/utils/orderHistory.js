import { parseOrderText } from './orderParser';

/**
 * Screenshots of an order HISTORY list (several order cards) or of a menu / reorder list are not a single order.
 * Treating them as one would silently log the wrong food, so we detect both and ask the user instead.
 */

const PLACED_RE = /order\s*placed\s*on\s+(\d{1,2}\s+[A-Za-z]{3,9})[^0-9]{0,3}([0-9: ]*[AP]M)?/i;
const FOOTER_RE = /^(?:delivered|rate\b|re-?order|cancelled|rated)/i;
const LOCATION_RE = /^[A-Za-z0-9 .'&\-/()]+,\s*[A-Za-z ]{3,}$/;

/** A restaurant menu, offers list or Zomato "Reorder" tab: lots of delivery times and "+" add buttons. */
export function looksLikeMenuList(text = '') {
  const t = String(text);
  const times = (t.match(/\b\d{2}-\d{2}\s*mins?\b/gi) || []).length;
  const chrome = (t.match(/benefits|not available at the moment|&\s*\d+\s*more|\d+%\s*off|items at\s*₹?\s*\d+/gi) || []).length;
  return times >= 2 || (times >= 1 && chrome >= 2) || (/\breorder\b/i.test(t.split('\n').slice(0, 4).join(' ')) && chrome >= 2);
}

const num = (s) => parseFloat(String(s).replace(/,/g, ''));

/** Splits an order-history screenshot into its orders. Returns [] when the text is a single order. */
export function splitOrderHistory(text = '') {
  const lines = String(text).split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const placed = [];
  lines.forEach((l, i) => { if (PLACED_RE.test(l)) placed.push(i); });
  if (placed.length < 2) return [];

  const orders = [];
  for (const i of placed) {
    // Walk up to the card's "View menu" line; everything between it and "Order placed" is the item list.
    let j = i - 1;
    const body = [];
    while (j >= 0 && !/view\s*menu/i.test(lines[j]) && !FOOTER_RE.test(lines[j])) { body.unshift(lines[j]); j -= 1; }
    let restaurant = '';
    if (j >= 0 && /view\s*menu/i.test(lines[j])) {
      let k = j - 1;
      if (k >= 0 && LOCATION_RE.test(lines[k])) k -= 1; // "Jayanagar, Bangalore"
      if (k >= 0 && !PLACED_RE.test(lines[k]) && !FOOTER_RE.test(lines[k])) restaurant = lines[k].replace(/^[^A-Za-z0-9]+/, '');
    }
    const m = lines[i].match(PLACED_RE);
    const price = (lines[i].match(/(\d[\d,]*\.\d{2})/) || [])[1];
    const truncated = body.some((l) => /(…|\.\.\.)$/.test(l));
    const parsed = parseOrderText([restaurant ? `Order from ${restaurant}` : '', ...body].filter(Boolean).join('\n'));
    if (!parsed.items.length) continue;
    orders.push({
      restaurant: parsed.restaurant || restaurant,
      placedOn: `${m[1]}${m[2] ? `, ${m[2].trim()}` : ''}`,
      total: price ? num(price) : null,
      items: parsed.items,
      truncated,
      parsed,
    });
  }
  return orders;
}

// ── Zomato "Reorder" tab / restaurant lists: each card is a restaurant with dishes you have ordered before ──
const HEADER_RE = /^(.{2,60}?)\s*[•·●.]?\s*(\d{1,2})\s*-\s*(\d{1,2})\s*mi/i;
const CHROME_RE = /^(?:re-?order|search by|favourites?|price\b|&\s*\d+\s*more|\d+%\s*off|.*\bbenefits\b|items\s+at|.*\bupto\b|.*\boff\s+above\b|free\s+delivery|ad\b)/i;
const PRICE_ONLY_RE = /^[₹Rs.\s]*\d[\d,]*(?:\.\d+)?(?:\s+[₹Rs.\s]*\d[\d,]*(?:\.\d+)?)?$/;

/** Restaurants and the dishes listed under each. Nothing is assumed eaten: the user picks. */
export function parseReorderList(text = '') {
  const lines = String(text).split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const groups = [];
  let cur = null;
  let unavailable = false;
  for (const raw of lines) {
    const line = raw.replace(/^[^A-Za-z0-9₹(]+/, '').replace(/\s*[+＋]\s*$/, '').replace(/\s+[Q|]$/, '').trim();
    if (!line) continue;
    const h = line.match(HEADER_RE);
    if (h) {
      cur = { restaurant: h[1].replace(/\s*(?:…|\.\.\.)$/, '…').trim(), items: [] };
      groups.push(cur);
      unavailable = false;
      continue;
    }
    if (!cur) continue;
    if (/not\s+available\s+at\s+the\s+moment/i.test(line)) { unavailable = true; continue; }
    if (unavailable || CHROME_RE.test(line) || CHROME_RE.test(raw) || /^\d+\s*more$/i.test(line)) continue;
    if (PRICE_ONLY_RE.test(line)) {
      const last = cur.items[cur.items.length - 1];
      if (last && last.price == null) last.price = parseFloat(line.replace(/[^\d.]/g, ' ').trim().split(/\s+/)[0]);
      continue;
    }
    if (/[A-Za-z]{3,}/.test(line) && line.length <= 90) {
      const priced = line.match(/^(.*?)\s*[₹Rs.]*\s*(\d{2,4})$/);
      cur.items.push({ name: (priced && /[A-Za-z]/.test(priced[1]) ? priced[1] : line).trim(), price: priced ? parseFloat(priced[2]) : null });
    }
  }
  return groups.filter((g) => g.items.length);
}
