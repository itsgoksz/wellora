// Arena's saved state as small entries, each with the time it last changed, so two devices can be merged entry by entry
// instead of one overwriting the other. Pure functions only.

const SKIP = new Set(['stamps', 'streak', 'stateVersion']); // worked out again on every device
const SEP = '\u0001';
const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);
const itemId = (x) => (isMap(x) ? x.id ?? x.mealId ?? null : null);
// Same text for the same content, whatever order the keys were written in (the cloud reorders them)
const stable = (v) => JSON.stringify(v, (_, x) => (isMap(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));

/** One day's gym workouts as a list. Older versions stored a single workout per day. */
export function sessionList(value, date) {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value]).filter(Boolean).map((s, i) => (s.id ? s : { ...s, id: `day_${date}${i ? `_${i}` : ''}` }));
}
export const gymSessionsOn = (state, date) => sessionList(state?.gymSessionsByDate?.[date], date);

export function normaliseSessions(state) {
  const byDate = {};
  for (const [d, v] of Object.entries(state?.gymSessionsByDate || {})) { const list = sessionList(v, d); if (list.length) byDate[d] = list; }
  return { ...state, gymSessionsByDate: byDate };
}

/** Every entry with its path. Fields ending in ByDate/ById go one level deeper, and lists of things with ids one more. */
function flatten(state) {
  const out = new Map();
  for (const [field, value] of Object.entries(state || {})) {
    if (SKIP.has(field) || value === undefined) continue;
    if (!/By(Date|Id)$/.test(field) || !isMap(value)) { out.set(field, value); continue; }
    for (const [key, v] of Object.entries(value)) {
      if (v == null) continue;
      if (Array.isArray(v) && v.every((x) => itemId(x) != null)) v.forEach((x) => out.set([field, key, itemId(x)].join(SEP), x));
      else out.set([field, key].join(SEP), v);
    }
  }
  return out;
}

/** Marks what changed between two versions with the time. Removed entries are marked too, so they stay removed. */
export function stampChanges(prev, next, now = Date.now()) {
  const a = flatten(prev);
  const b = flatten(next);
  const stamps = { ...prev?.stamps };
  for (const [path, at] of Object.entries(next?.stamps || {})) stamps[path] = Math.max(at, stamps[path] || 0);
  for (const path of new Set([...a.keys(), ...b.keys()])) if (stable(a.get(path)) !== stable(b.get(path))) stamps[path] = now;
  return { ...next, stamps };
}

/** Joins two copies: the later change to each entry wins, on every device the same way round. */
export function mergeArena(one, two, defaults = {}) {
  const [a, b] = [normaliseSessions(one || {}), normaliseSessions(two || {})];
  const [fa, fb, fd] = [flatten(a), flatten(b), flatten(defaults)];
  const [sa, sb] = [a.stamps || {}, b.stamps || {}];
  const stamps = {};
  const picked = [];
  for (const path of [...new Set([...fa.keys(), ...fb.keys(), ...Object.keys(sa), ...Object.keys(sb)])].sort()) {
    const [ta, tb] = [sa[path] || 0, sb[path] || 0];
    const [va, vb] = [fa.get(path), fb.get(path)];
    let v;
    if (ta !== tb) v = ta > tb ? va : vb;
    else if (va === undefined || vb === undefined) v = va ?? vb;
    else {
      // neither is known to be newer: something the user chose beats an untouched default, then the same fixed order everywhere
      const [ja, jb, jd] = [stable(va), stable(vb), stable(fd.get(path))];
      v = ja === jb ? va : ja === jd ? vb : jb === jd ? va : ja.length !== jb.length ? (ja.length > jb.length ? va : vb) : ja > jb ? va : vb;
    }
    if (ta || tb) stamps[path] = Math.max(ta, tb);
    if (v !== undefined) picked.push([path, v]);
  }
  const out = { stamps };
  const order = (p) => stamps[p] || 0;
  for (const [path, v] of picked.sort((x, y) => order(x[0]) - order(y[0]) || (x[0] < y[0] ? -1 : 1))) {
    const [field, key, id] = path.split(SEP);
    if (key === undefined) out[field] = v;
    else if (id === undefined) (out[field] ??= {})[key] = v;
    else {
      const map = (out[field] ??= {});
      if (!Array.isArray(map[key])) map[key] = [];
      map[key].push(v);
    }
  }
  return out;
}

const forCompare = (s) => { const f = flatten(normaliseSessions(s || {})); return stable({ e: Object.fromEntries(f), t: s?.stamps || {} }); };
export const sameArena = (a, b) => forCompare(a) === forCompare(b);
