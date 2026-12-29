import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { applyDrag, toNatural } from '../utils/cropMath';
import { nativeWellora } from '../utils/api';

const toDataUrl = (file) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file); });

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const POS = {
  nw: 'left-0 top-0', n: 'left-1/2 top-0', ne: 'right-0 top-0', e: 'right-0 top-1/2',
  se: 'right-0 bottom-0', s: 'left-1/2 bottom-0', sw: 'left-0 bottom-0', w: 'left-0 top-1/2',
};

/** Lets the user crop a screenshot down to the one order they want. Calls onDone(File) or onCancel(). */
export default function ImageCropper({ file, onDone, onCancel }) {
  const [url, setUrl] = useState(null);
  const [size, setSize] = useState(null); // displayed { w, h }
  const [rect, setRect] = useState(null);
  const imgRef = useRef(null);
  const drag = useRef(null);
  const [nativeFailed, setNativeFailed] = useState(false);
  const useNative = ['ios', 'android'].includes(Capacitor.getPlatform?.()) && typeof nativeWellora?.cropImage === 'function' && !nativeFailed;

  // iPhone and Android: the cropper is a native screen (large touch targets, exact alignment); this component draws nothing
  useEffect(() => {
    if (!file || !useNative) return undefined;
    let alive = true;
    (async () => {
      try {
        const res = await nativeWellora.cropImage({ base64: await toDataUrl(file) });
        if (!alive) return;
        if (!res?.ok) { setNativeFailed(true); return; }
        if (res.cancelled) { onCancel(); return; }
        if (!res.base64) { onDone(file); return; }
        const blob = await (await fetch(`data:image/png;base64,${res.base64}`)).blob();
        onDone(new File([blob], 'order-crop.png', { type: 'image/png' }));
      } catch { if (alive) setNativeFailed(true); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, useNative]);

  // keep the crop box glued to the picture if the picture's displayed size changes after it loads (layout settles, rotation)
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !url || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      const next = { w: el.clientWidth, h: el.clientHeight };
      setSize((prev) => {
        if (!prev || !next.w || (Math.abs(prev.w - next.w) < 1 && Math.abs(prev.h - next.h) < 1)) return prev || next;
        setRect((r) => (r ? { x: r.x * next.w / prev.w, y: r.y * next.h / prev.h, w: r.w * next.w / prev.w, h: r.h * next.h / prev.h } : r));
        return next;
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [url]);

  useEffect(() => {
    if (!file) return undefined;
    const u = URL.createObjectURL(file);
    setUrl(u);
    setRect(null);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const onLoad = () => {
    const el = imgRef.current;
    if (!el) return;
    const s = { w: el.clientWidth, h: el.clientHeight };
    setSize(s);
    setRect({ x: 0, y: 0, w: s.w, h: s.h });
  };

  const start = (handle) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { handle, x: e.clientX, y: e.clientY, rect };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || !size) return;
    setRect(applyDrag(d.rect, d.handle, e.clientX - d.x, e.clientY - d.y, size));
  };
  const end = () => { drag.current = null; };

  const full = !!(rect && size && rect.w >= size.w - 1 && rect.h >= size.h - 1);
  const confirm = () => {
    if (full) { onDone(file); return; } // untouched crop: read the original
    const el = imgRef.current;
    const r = toNatural(rect, el.clientWidth, el.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = r.w;
    canvas.height = r.h;
    canvas.getContext('2d').drawImage(el, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    canvas.toBlob((blob) => {
      if (!blob) { onDone(file); return; }
      onDone(new File([blob], 'order-crop.png', { type: 'image/png' }));
    }, 'image/png');
  };

  if (!file || useNative) return null;

  return createPortal(
    <div className="fixed inset-0 z-[300] bg-black flex flex-col" style={{ paddingTop: 'var(--sai-top)', paddingBottom: 'var(--sai-bottom)' }}>
      <div className="px-5 pt-4 pb-2">
        <h3 className="font-display text-lg font-semibold text-white">Crop to your order</h3>
        <p className="text-xs text-zinc-400">Drag the edges so only the order you ate is inside the box.</p>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center px-5 py-2 overflow-hidden">
        <div className="relative inline-block max-h-full select-none touch-none" onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          {url && <img ref={imgRef} src={url} onLoad={onLoad} alt="" draggable={false} className="block max-h-[68vh] max-w-full" />}
          {rect && (
            <>
              <div className="absolute inset-0 pointer-events-none bg-black/60" style={{ clipPath: `polygon(0 0,100% 0,100% 100%,0 100%,0 0,${rect.x}px ${rect.y}px,${rect.x}px ${rect.y + rect.h}px,${rect.x + rect.w}px ${rect.y + rect.h}px,${rect.x + rect.w}px ${rect.y}px,${rect.x}px ${rect.y}px)` }} />
              <div onPointerDown={start('move')} className="absolute border-2 border-violet-300 rounded-sm cursor-move" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
                {HANDLES.map((h) => (
                  <div key={h} onPointerDown={start(h)} className={`absolute ${POS[h]} -translate-x-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center`}>
                    <div className="w-3.5 h-3.5 rounded-full bg-violet-300 border-2 border-[#1b1233]" />
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="px-5 pb-5 pt-2 flex gap-3">
        <button onClick={onCancel} className="flex-1 py-3 rounded-2xl bg-white/10 text-zinc-200 text-sm font-semibold">Cancel</button>
        <button onClick={confirm} disabled={!rect} className="flex-[2] py-3 rounded-2xl text-white text-sm font-bold disabled:opacity-40" style={{ background: 'linear-gradient(180deg,#4a2c8a,#34206a)' }}>
          {full ? 'Use whole screenshot' : 'Use this crop'}
        </button>
      </div>
    </div>,
    document.body,
  );
}
