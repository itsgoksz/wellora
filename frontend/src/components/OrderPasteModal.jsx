import MealSlotPicker from './MealSlotPicker';
import { defaultSlotForNow } from '../utils/mealSlots';
import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ImagePlus, Minus, Plus, Trash2, Loader2 } from 'lucide-react';
import { parseOrderText } from '../utils/orderParser';
import { splitOrderHistory, looksLikeMenuList, parseReorderList } from '../utils/orderHistory';
import { matchOrder, matchOrderItem, isOfficial } from '../utils/orderMatcher';
import { readOrderScreenshot, ocrInfo } from '../utils/orderOcr';
import { logMealOffline, getLocalTodayDate } from '../utils/offlineStore';
import { rememberFood } from '../utils/foodSearch';
import { triggerHaptic } from '../utils/haptics';
import { useBackClose } from '../utils/backStack';

const guessMealType = () => defaultSlotForNow();

export default function OrderPasteModal({ isOpen, onClose, onMealLogged, dateStr, file, onRepick }) {
  useBackClose(isOpen, onClose);
  const [rows, setRows] = useState(null); // null while reading
  const [groups, setGroups] = useState([]); // reviewed restaurants: [{ key, restaurant, platform, mealType, placedOn }]
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState('reading'); // 'reading' | 'review' | 'error'
  const [progress, setProgress] = useState(0);
  const [diag, setDiag] = useState('');
  const [orders, setOrders] = useState([]); // choices: history orders ({kind:'order'}) or reorder-list restaurants ({kind:'menu'})
  const [picked, setPicked] = useState({}); // order index -> true, or 'orderIdx:itemIdx' -> true
  const [truncated, setTruncated] = useState(false);

  const close = () => { setRows(null); setPhase('reading'); setProgress(0); onClose(); };

  // A screenshot arrives from the search screen: read it, parse it, match it.
  useEffect(() => {
    if (!isOpen || !file) return;
    let cancelled = false;
    (async () => {
      setPhase('reading');
      setRows(null);
      setProgress(0);
      try {
        const text = await readOrderScreenshot(file, (p) => !cancelled && setProgress(p));
        if (cancelled) return;
        setDiag(`${ocrInfo.error}${ocrInfo.engine || 'none'} OCR, ${ocrInfo.chars} chars`);
        setPicked({});
        if (looksLikeMenuList(text)) {
          const lists = parseReorderList(text);
          if (!lists.length) { setRows([]); setPhase('error'); return; }
          setOrders(lists.map((g) => ({ kind: 'menu', restaurant: g.restaurant, items: g.items })));
          setPhase('choose');
          return;
        }
        const history = splitOrderHistory(text);
        if (history.length >= 2) { setOrders(history.map((o) => ({ kind: 'order', ...o }))); setPhase('choose'); return; }
        setTruncated(false);
        const parsed = parseOrderText(text);
        if (!parsed.items.length) { setRows([]); setPhase('error'); return; }
        const matched = await matchOrder(parsed);
        if (cancelled) return;
        setGroups([{ key: 0, restaurant: parsed.restaurant, platform: parsed.platform, mealType: guessMealType() }]);
        setRows(matched.map((m, i) => ({ id: i, gk: 0, qty: m.item.qty || 1, name: m.item.name, ...m })));
        setPhase('review');
      } catch (e) {
        if (!cancelled) { setDiag(`${ocrInfo.error}${ocrInfo.engine || 'none'} OCR failed: ${e?.message || e}`); setPhase('error'); }
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen, file]);

  const toggle = (k) => setPicked((p) => ({ ...p, [k]: !p[k] }));
  const pickedCount = Object.values(picked).filter(Boolean).length;

  // Each chosen order / restaurant becomes its own section, logged as its own entries.
  const confirmChoice = async () => {
    setPhase('reading');
    const nextGroups = [];
    const nextRows = [];
    let id = 0;
    let anyCut = false;
    for (let oi = 0; oi < orders.length; oi += 1) {
      const o = orders[oi];
      const items = o.kind === 'order'
        ? (picked[oi] ? o.items : [])
        : o.items.filter((_, ii) => picked[`${oi}:${ii}`]).map((it) => ({ raw: it.name, qty: 1, name: it.name, variant: '', notes: [] }));
      if (!items.length) continue;
      if (o.truncated) anyCut = true;
      const gk = nextGroups.length;
      nextGroups.push({ key: gk, restaurant: o.restaurant, platform: null, placedOn: o.placedOn || '', mealType: guessMealType() });
      const matched = await matchOrder({ restaurant: o.restaurant, items });
      matched.forEach((m) => { nextRows.push({ id: id++, gk, qty: m.item.qty || 1, name: m.item.name, ...m }); });
    }
    setTruncated(anyCut);
    setGroups(nextGroups);
    setRows(nextRows);
    setPhase('review');
  };

  const renameItem = async (id, newName) => {
    const name = newName.trim();
    const row = rows.find((x) => x.id === id);
    if (!name || !row || name === row.item.name) return;
    const m = await matchOrderItem({ ...row.item, name }, groups[row.gk]?.restaurant);
    setRows((r) => r.map((x) => (x.id === id ? { ...x, item: m.item, status: m.status, pick: m.pick, alternatives: m.alternatives } : x)));
  };

  const patch = (id, fn) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...fn(x) } : x)));

  const totals = useMemo(() => (rows || []).reduce((t, r) => ({
    cal: t.cal + (r.pick.calories || 0) * r.qty,
    p: t.p + (r.pick.protein || 0) * r.qty,
  }), { cal: 0, p: 0 }), [rows]);

  const logAll = async () => {
    setBusy(true);
    const date = dateStr || getLocalTodayDate();
    for (const r of rows) {
      const k = r.qty;
      const f = r.pick;
      const g = groups[r.gk] || {};
      rememberFood(f); // estimates too, so searching the restaurant finds everything you've ordered from it
      await logMealOffline({
        mealName: `${k > 1 ? `${k} × ` : ''}${f.food_name}${g.restaurant && !f.food_name.toLowerCase().includes(g.restaurant.toLowerCase()) ? ` · ${g.restaurant}` : ''}`,
        calories: (f.calories || 0) * k,
        protein: (f.protein || 0) * k,
        carbs: (f.carbs || 0) * k,
        fats: (f.fats || 0) * k,
        fibre: (f.fibre || 0) * k,
        mealType: g.mealType || guessMealType(),
        dateStr: date,
      });
    }
    triggerHaptic('success');
    window.dispatchEvent(new CustomEvent('wellora:dataUpdated'));
    onMealLogged?.();
    setBusy(false);
    close();
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center bg-black/70"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div onClick={(e) => e.stopPropagation()}
            initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }}
            style={{ paddingBottom: 'max(1.25rem, var(--sai-bottom))' }}
            className="glass-sheet glass-sheet-neutral w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl bg-zinc-950 border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-white font-bold flex items-center gap-2"><ImagePlus size={18} className="text-amber-400" />Your Swiggy / Zomato order</h2>
              <button onClick={close} className="p-2 text-zinc-400 hover:text-white"><X size={18} /></button>
            </div>

            {phase === 'reading' ? (
              <div className="py-10 flex flex-col items-center gap-3 text-sm text-zinc-300">
                <Loader2 size={22} className="animate-spin text-amber-400" />
                <div>Reading your screenshot… {progress > 0 ? `${Math.round(progress * 100)}%` : ''}</div>
                <div className="text-[10px] text-zinc-600">Read on your device. Never uploaded.</div>
              </div>
            ) : phase === 'choose' ? (
              <div className="space-y-3">
                <p className="text-sm text-zinc-300">
                  {orders[0]?.kind === 'menu'
                    ? 'This is a list of restaurants and dishes you have ordered before. Tap what you actually ate. Each restaurant is logged on its own.'
                    : `This screenshot has ${orders.length} orders. Tap each one you ate. Each is logged on its own.`}
                </p>
                <div className="space-y-2">
                  {orders.map((o, oi) => (o.kind === 'order' ? (
                    <button key={oi} onClick={() => toggle(oi)} className={`w-full text-left rounded-2xl border p-3 transition-colors ${picked[oi] ? 'bg-emerald-500/10 border-emerald-400/40' : 'bg-white/[0.04] border-white/[0.08]'}`}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm text-white font-semibold truncate">{o.restaurant || 'Order'}</span>
                        <span className="text-[11px] text-zinc-500 shrink-0">{o.placedOn}{o.total ? ` · ₹${o.total}` : ''}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">{o.items.map((it) => `${it.qty > 1 ? `${it.qty}× ` : ''}${it.name}`).join(', ')}</div>
                    </button>
                  ) : (
                    <div key={oi} className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-2">
                      <div className="text-sm text-white font-semibold">{o.restaurant}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {o.items.map((it, ii) => (
                          <button key={ii} onClick={() => toggle(`${oi}:${ii}`)}
                            className={`px-2.5 py-1.5 rounded-xl text-[12px] border transition-colors ${picked[`${oi}:${ii}`] ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-100' : 'bg-white/[0.04] border-white/[0.1] text-zinc-300'}`}>
                            {it.name}{it.price ? <span className="text-zinc-500"> · ₹{it.price}</span> : null}
                          </button>
                        ))}
                      </div>
                    </div>
                  )))}
                </div>
                <button disabled={!pickedCount} onClick={confirmChoice}
                  className="w-full py-3 rounded-2xl bg-emerald-500 text-black text-sm font-bold disabled:opacity-40">
                  {pickedCount ? `Continue with ${pickedCount} selected` : 'Tap what you ate'}
                </button>
              </div>
            ) : phase === 'error' ? (
              <div className="text-sm text-zinc-300 space-y-3">
                <p>Couldn't find any food items in that screenshot. Pick one that shows the item list of your order.</p>
                {diag && <p className="text-[10px] text-zinc-600 break-words">{diag}</p>}
                <button onClick={onRepick} className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-semibold flex items-center gap-2"><ImagePlus size={14} />Choose another screenshot</button>
              </div>
            ) : (
              <>
                {groups.map((g) => (
                  <div key={g.key} className="space-y-2">
                    <div className="text-xs text-zinc-400">
                      {g.restaurant ? <span className="text-zinc-100 font-semibold text-sm">{g.restaurant}</span> : 'Your order'}
                      {g.placedOn ? <span> · {g.placedOn}</span> : null}
                    </div>
                <div className="space-y-2">
                  {rows.filter((r) => r.gk === g.key).map((r) => (
                    <div key={r.id} className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm text-white font-semibold truncate">{r.pick.food_name}</div>
                          <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                            <span className="shrink-0">You ordered:</span>
                            <input
                              defaultValue={r.item.name}
                              key={r.item.name}
                              onBlur={(e) => renameItem(r.id, e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                              className="min-w-0 flex-1 bg-transparent border-b border-dashed border-zinc-700 focus:border-amber-400 text-zinc-300 outline-none"
                              aria-label="Edit item name"
                            />
                            {r.item.variant ? <span className="shrink-0">({r.item.variant})</span> : null}
                          </div>
                        </div>
                        <button onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))} className="p-1 text-zinc-500 hover:text-rose-400"><Trash2 size={14} /></button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border ${r.status === 'matched' ? (isOfficial(r.pick) ? 'border-sky-500/40 text-sky-300 bg-sky-500/10' : 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10') : 'border-amber-500/30 text-amber-300 bg-amber-500/10'}`}>
                          {r.status === 'matched' ? (isOfficial(r.pick) ? 'Official data' : r.pick.source === 'openfoodfacts' ? 'Community data' : 'Matched') : `Estimated · ${r.pick.basis}`}
                        </span>
                        <div className="flex items-center gap-2">
                          <button onClick={() => patch(r.id, (x) => ({ qty: Math.max(1, x.qty - 1) }))} className="p-1 rounded-lg bg-white/10 text-white"><Minus size={12} /></button>
                          <span className="text-sm text-white w-5 text-center">{r.qty}</span>
                          <button onClick={() => patch(r.id, (x) => ({ qty: x.qty + 1 }))} className="p-1 rounded-lg bg-white/10 text-white"><Plus size={12} /></button>
                          <span className="text-xs text-zinc-300 w-16 text-right">{Math.round((r.pick.calories || 0) * r.qty)} kcal</span>
                        </div>
                      </div>
                      {r.alternatives.length > 0 && (
                        <select
                          value={r.status === 'matched' ? r.pick.food_name : ''}
                          onChange={(e) => {
                            const alt = r.alternatives.find((a) => a.food_name === e.target.value);
                            if (alt) patch(r.id, () => ({ pick: alt, status: 'matched' }));
                          }}
                          className="w-full rounded-xl bg-zinc-900 border border-white/10 text-xs text-zinc-300 p-2">
                          <option value="" disabled>{r.status === 'matched' ? '' : 'Pick a closer match…'}</option>
                          {r.alternatives.map((a) => (
                            <option key={a.food_name} value={a.food_name}>{a.food_name} · {Math.round(a.calories)} kcal</option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
                {truncated && (
                  <p className="text-[11px] text-amber-300/80">Some item names or add-ons are cut off in this screenshot. Open the order for the full list if the details matter.</p>
                )}
                    <MealSlotPicker value={g.mealType} onChange={(v) => setGroups((gs) => gs.map((x) => (x.key === g.key ? { ...x, mealType: v } : x)))} accent="amber" />
                  </div>
                ))}
                {rows.some((r) => r.status !== 'matched') && (
                  <p className="text-[11px] text-amber-300/80">Estimated items use typical restaurant portions. Pick a closer match above if one fits, or adjust after logging.</p>
                )}
                <button disabled={busy || !rows.length} onClick={logAll}
                  className="w-full py-3 rounded-2xl bg-emerald-500 text-black text-sm font-bold disabled:opacity-40">
                  Log all · {Math.round(totals.cal)} kcal
                </button>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
