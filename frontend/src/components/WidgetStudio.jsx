import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ImagePlus, Minus, Plus, Trash2 } from 'lucide-react';
import { nativeWellora } from '../utils/api';
import { triggerHaptic } from '../utils/haptics';

// Keep these colours in step with WidgetArt.java (Android) and StepsWidget.swift (iPhone)
const THEMES = [
  { id: 'midnight', name: 'Midnight', from: '#1c1933', to: '#08070f', accent: '#a78bfa' },
  { id: 'violet', name: 'Violet', from: '#8b5cf6', to: '#3b0f8c', accent: '#ffffff' },
  { id: 'ocean', name: 'Ocean', from: '#0ea5e9', to: '#0b2a6b', accent: '#a5f3fc' },
  { id: 'sunset', name: 'Sunset', from: '#fb7185', to: '#6d1f7e', accent: '#ffe4b5' },
  { id: 'forest', name: 'Forest', from: '#10b981', to: '#053b2e', accent: '#d1fae5' },
  { id: 'light', name: 'Pearl', from: '#ffffff', to: '#e9e4f8', accent: '#7c3aed' },
];
const STYLES = [['ring', 'Ring'], ['bar', 'Bar'], ['minimal', 'Minimal']];
const DEFAULTS = { theme: 'midnight', color: '#334155', style: 'ring', goal: 6000 };
const SAMPLE = 4280;

const load = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('wellora_widget_style')) }; } catch { return DEFAULTS; } };
const darken = (hex) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.4).toString(16).padStart(2, '0')).join('')}`;

const hslToHex = (h, l) => {
  const a = 0.62 * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
};

/** A centre-cropped square JPEG, small enough for a widget to draw. */
const shrink = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const side = Math.min(img.width, img.height);
    const out = Math.min(700, side);
    const canvas = document.createElement('canvas');
    canvas.width = out; canvas.height = out;
    canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
    URL.revokeObjectURL(url);
    resolve(canvas.toDataURL('image/jpeg', 0.82));
  };
  img.onerror = reject;
  img.src = url;
});

function Preview({ cfg, photo }) {
  const isPhoto = cfg.theme === 'photo' && photo;
  const t = THEMES.find((x) => x.id === cfg.theme) || (cfg.theme === 'custom' ? { from: cfg.color, to: darken(cfg.color), accent: '#ffffff' } : isPhoto ? { accent: '#ffffff' } : THEMES[0]);
  const ink = cfg.theme === 'light' ? '#1b1630' : '#ffffff';
  const progress = Math.min(1, SAMPLE / cfg.goal);
  const count = SAMPLE.toLocaleString();
  const goal = `of ${cfg.goal.toLocaleString()}`;
  const background = isPhoto ? `linear-gradient(180deg, rgba(0,0,0,0.2), rgba(0,0,0,0.75)), url(${photo}) center/cover` : `linear-gradient(145deg, ${t.from}, ${t.to})`;
  return (
    <div className="w-44 h-44 mx-auto rounded-[34px] p-4 flex flex-col shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7)]" style={{ background, color: ink }} aria-label="Widget preview">
      {cfg.style === 'ring' && (
        <div className="relative flex-1 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full -rotate-90">
            <circle cx="50" cy="50" r="44" fill="none" stroke={ink} strokeOpacity="0.16" strokeWidth="8" />
            <circle cx="50" cy="50" r="44" fill="none" stroke={t.accent} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${progress * 276.5} 276.5`} />
          </svg>
          <div className="text-center leading-none">
            <div className="text-[30px] font-bold tracking-tight">{count}</div>
            <div className="text-[9px] font-semibold tracking-[0.2em] opacity-60 mt-1.5">STEPS</div>
          </div>
        </div>
      )}
      {cfg.style === 'bar' && (
        <>
          <div className="text-[10px] font-bold tracking-[0.18em]" style={{ color: t.accent }}>STEPS</div>
          <div className="flex-1" />
          <div className="text-[40px] font-bold leading-none tracking-tight">{count}</div>
          <div className="h-1.5 rounded-full mt-3 overflow-hidden relative">
            <div className="absolute inset-0 opacity-20" style={{ background: ink }} />
            <div className="h-full rounded-full relative" style={{ width: `${progress * 100}%`, background: t.accent }} />
          </div>
          <div className="text-[11px] opacity-60 mt-1.5">{goal}</div>
        </>
      )}
      {cfg.style === 'minimal' && (
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="text-[48px] font-light leading-none tracking-tighter">{count}</div>
          <div className="w-6 h-0.5 rounded-full my-3" style={{ background: t.accent }} />
          <div className="text-[11px] opacity-60">steps today</div>
        </div>
      )}
    </div>
  );
}

export default function WidgetStudio() {
  const [cfg, setCfg] = useState(load);
  const [photo, setPhoto] = useState(() => localStorage.getItem('wellora_widget_photo') || '');
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const [hue, setHue] = useState(215);
  const [light, setLight] = useState(40);

  const push = (next, nextPhoto) => {
    nativeWellora?.setWidgetStyle?.({ config: JSON.stringify(next), ...(nextPhoto === undefined ? {} : { photo: nextPhoto }) })
      .then(() => setError(''))
      .catch(() => setError('Could not update the widget. Please update the app and try again.'));
  };
  // a reinstall or restore can leave the native side empty: send what this screen shows
  useEffect(() => { push(load(), localStorage.getItem('wellora_widget_photo') || undefined); }, []);

  if (!Capacitor.isNativePlatform()) return null;

  const update = (patch, nextPhoto) => {
    triggerHaptic('light');
    const next = { ...cfg, ...patch };
    setCfg(next);
    try { localStorage.setItem('wellora_widget_style', JSON.stringify(next)); } catch { /* ignore */ }
    push(next, nextPhoto);
  };

  const choosePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = await shrink(file);
      setPhoto(data);
      try { localStorage.setItem('wellora_widget_photo', data); } catch { /* the widget still gets it */ }
      update({ theme: 'photo' }, data);
    } catch { setError('That photo could not be read. Try another one.'); }
  };

  const removePhoto = () => {
    setPhoto('');
    localStorage.removeItem('wellora_widget_photo');
    update({ theme: 'midnight' }, '');
  };

  const ring = (on) => (on ? 'ring-2 ring-violet-400 ring-offset-2 ring-offset-transparent' : 'ring-1 ring-white/15');

  return (
    <div className="p-4 md:p-5 rounded-[22px] bg-gradient-to-b from-white/[0.04] to-white/[0.015] border border-white/[0.07] space-y-4">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Home screen widgets</h2>
      <p className="text-[12px] leading-relaxed text-zinc-500">
        This sets the look for all your widgets. To give a steps widget its own look,{' '}
        {Capacitor.getPlatform() === 'ios' ? 'long-press it and choose Edit Widget.' : 'tap the pencil in its corner.'}
      </p>
      <Preview cfg={cfg} photo={photo} />

      <div className="flex justify-center gap-2.5">
        {THEMES.map((t) => (
          <button key={t.id} type="button" aria-label={t.name} aria-pressed={cfg.theme === t.id} onClick={() => update({ theme: t.id })}
            className={`w-8 h-8 shrink-0 rounded-full cursor-pointer ${ring(cfg.theme === t.id)}`} style={{ background: `linear-gradient(145deg, ${t.from}, ${t.to})` }} />
        ))}
        <button type="button" aria-label="Your own colour" aria-pressed={cfg.theme === 'custom'} onClick={() => update({ theme: 'custom' })}
          className={`w-8 h-8 shrink-0 rounded-full cursor-pointer ${ring(cfg.theme === 'custom')}`}
          style={{ background: 'conic-gradient(#f43f5e, #f59e0b, #10b981, #0ea5e9, #8b5cf6, #f43f5e)' }} />
      </div>

      {cfg.theme === 'custom' && (
        <div className="space-y-2.5">
          <input type="range" min="0" max="359" value={hue} aria-label="Colour" className="w-full h-3 rounded-full hue-range"
            style={{ background: 'linear-gradient(90deg, #d33, #dd3, #3d3, #3dd, #33d, #d3d, #d33)' }}
            onChange={(e) => { setHue(+e.target.value); update({ color: hslToHex(+e.target.value, light / 100) }); }} />
          <input type="range" min="15" max="70" value={light} aria-label="Shade" className="w-full h-3 rounded-full hue-range"
            style={{ background: `linear-gradient(90deg, ${hslToHex(hue, 0.15)}, ${hslToHex(hue, 0.7)})` }}
            onChange={(e) => { setLight(+e.target.value); update({ color: hslToHex(hue, +e.target.value / 100) }); }} />
        </div>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={() => (photo && cfg.theme !== 'photo' ? update({ theme: 'photo' }) : fileRef.current?.click())}
          className={`flex-1 py-2.5 rounded-xl bg-white/10 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${cfg.theme === 'photo' ? 'ring-1 ring-violet-400' : ''}`}>
          <ImagePlus size={15} />
          {!photo ? 'Use my photo' : cfg.theme === 'photo' ? 'Change photo' : 'Use my photo'}
        </button>
        {photo && (
          <button type="button" aria-label="Remove photo" onClick={removePhoto} className="px-3.5 rounded-xl bg-white/10 text-white cursor-pointer"><Trash2 size={15} /></button>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={choosePhoto} />
      </div>

      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.04]">
        {STYLES.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={cfg.style === id} onClick={() => update({ style: id })}
            className={`py-2 rounded-lg text-xs font-semibold cursor-pointer ${cfg.style === id ? 'bg-violet-600 text-white' : 'text-zinc-400'}`}>{name}</button>
        ))}
      </div>

      <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.025] border border-white/[0.05]">
        <span className="text-xs font-semibold text-white">Daily step goal</span>
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Lower goal" onClick={() => update({ goal: Math.max(1000, cfg.goal - 500) })} className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"><Minus size={14} /></button>
          <span className="text-sm font-semibold text-white tabular-nums w-14 text-center">{cfg.goal.toLocaleString()}</span>
          <button type="button" aria-label="Raise goal" onClick={() => update({ goal: Math.min(50000, cfg.goal + 500) })} className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"><Plus size={14} /></button>
        </div>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}
      <p className="text-xs text-zinc-500 leading-relaxed">Long-press your home screen to add the Wellora steps or meals widget. The meals widget opens breakfast, lunch or dinner ready to log.</p>
    </div>
  );
}
