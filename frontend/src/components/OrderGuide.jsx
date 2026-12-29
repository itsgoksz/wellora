import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { nativeWellora } from '../utils/api';
import { useStore } from '../store/useStore';
import { useBackClose } from '../utils/backStack';

const KEY = 'wellora_order_guide_seen';
export const orderGuideSeen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } };

function Mock({ good }) {
  const card = (hl) => (
    <div className={`rounded-lg p-1.5 ${hl ? 'bg-white ring-2 ring-emerald-400' : 'bg-white/90'}`}>
      <div className="h-1.5 w-2/3 rounded bg-zinc-800 mb-1" />
      <div className="h-1 w-1/2 rounded bg-zinc-400 mb-1" />
      <div className="h-1 w-3/4 rounded bg-zinc-300" />
    </div>
  );
  return (
    <div className="w-[104px] rounded-xl bg-zinc-800 p-1.5 space-y-1.5 border border-white/10">
      {good ? card(true) : (<>{card(false)}{card(false)}{card(false)}{card(false)}</>)}
    </div>
  );
}

/** First-time sheet: how to screenshot an order so Wellora can read it. onContinue runs inside the tap. */
export default function OrderGuide({ onContinue, onCancel }) {
  useBackClose(true, onCancel);
  const go = () => { markSeen(); onContinue(); };
  const light = useStore((s) => s.theme) === 'light';
  const [native, setNative] = useState(false);
  const act = useRef({});
  act.current = { go, cancel: onCancel };
  // iPhone: the same native glass sheet as Quick Log
  useEffect(() => {
    if (!['ios', 'android'].includes(Capacitor.getPlatform?.()) || !nativeWellora?.presentActionSheet) return undefined;
    let handle; let alive = true;
    Promise.resolve(nativeWellora.addListener('actionSheet', (e) => (e.type === 'close' ? act.current.cancel() : e.id === 'go' ? act.current.go() : null))).then((h) => { handle = h; });
    nativeWellora.presentActionSheet({ vm: {
      light, title: 'Swiggy / Zomato order',
      groups: [
        [
          { id: 's1', static: true, symbol: 'camera.viewfinder', title: 'Screenshot your order', sub: 'Open it in Swiggy or Zomato and take a screenshot' },
          { id: 's2', static: true, symbol: 'photo.on.rectangle', title: 'Pick that screenshot', sub: 'Read on your phone, never uploaded' },
          { id: 's3', static: true, symbol: 'crop', title: 'Crop to one order', sub: 'The Reorder tab works too: crop to one restaurant' },
        ],
        [{ id: 'go', style: 'primary', title: 'Choose screenshot' }],
      ],
    } }).then((r) => { if (alive) setNative(!!r?.ok); }).catch(() => {});
    return () => { alive = false; handle?.remove?.(); nativeWellora.dismissActionSheet?.().catch(() => {}); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (native) return null;
  return createPortal(
    <div className="fixed inset-0 z-[250] bg-black/70 flex items-end justify-center" onClick={onCancel}>
      <div className="glass-sheet glass-sheet-neutral w-full max-w-lg rounded-t-[32px] bg-[#121218] border-t border-white/12 p-6 space-y-4" style={{ paddingBottom: 'max(calc(var(--sai-bottom) + 16px), 24px)' }} onClick={(e) => e.stopPropagation()}>
        <div className="w-12 h-1 rounded-full bg-white/20 mx-auto -mt-2" />
        <div>
          <h3 className="font-display text-lg font-semibold text-white">Log a Swiggy or Zomato order</h3>
          <p className="text-xs text-zinc-400 mt-0.5">Takes three taps. Your screenshot is read on your phone and never uploaded.</p>
        </div>
        <ol className="space-y-2 text-[13px] text-zinc-300 list-decimal list-inside">
          <li>Open the order in Swiggy or Zomato and take a screenshot.</li>
          <li>Pick that screenshot here.</li>
          <li>Crop it so only the order you ate is inside the box.</li>
        </ol>
        <div className="flex items-start justify-center gap-6">
          <div className="text-center space-y-1.5"><Mock good /><div className="text-[11px] text-emerald-300 font-semibold">One order, cropped</div></div>
          <div className="text-center space-y-1.5"><Mock /><div className="text-[11px] text-zinc-500 font-semibold">Whole list is harder</div></div>
        </div>
        <p className="text-[11px] text-zinc-500">The Reorder tab works too: crop to one restaurant and tap the dishes you ate.</p>
        <button onClick={go} className="w-full py-3.5 rounded-2xl text-white text-sm font-bold" style={{ background: 'linear-gradient(180deg,#4a2c8a,#34206a)' }}>Choose screenshot</button>
      </div>
    </div>,
    document.body,
  );
}
