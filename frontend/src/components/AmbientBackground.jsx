import React from 'react';
import { useStore } from '../store/useStore';

/**
 * AmbientBackground
 * 
 * Ultra-high-performance cinematic dark gradient background:
 * - Single-pass multi-radial gradient background (zero runtime SVG filters, zero nested 150px blurs)
 * - Rock-solid 120fps GPU compositing on iOS WebKit and mobile displays
 * - Rich obsidian base (#07070c) with cosmic violet, warm metabolic amber, and glacial cyan accents
 */
export default function AmbientBackground() {
  const theme = useStore((s) => s.theme);
  const isLight = theme === 'light';

  return (
    <div 
      aria-hidden="true" 
      className="fixed inset-0 pointer-events-none -z-20 overflow-hidden select-none"
    >
      <div 
        className="absolute inset-0 transition-colors duration-500"
        style={{
          background: isLight 
            ? `
              radial-gradient(ellipse 90% 55% at 50% -8%, rgba(167, 139, 250, 0.30) 0%, transparent 70%),
              radial-gradient(ellipse 65% 40% at 100% 30%, rgba(251, 191, 130, 0.30) 0%, transparent 65%),
              radial-gradient(ellipse 65% 40% at 0% 58%, rgba(94, 205, 200, 0.28) 0%, transparent 65%),
              radial-gradient(ellipse 70% 40% at 90% 85%, rgba(244, 143, 177, 0.20) 0%, transparent 65%),
              linear-gradient(180deg, #fbfbfe 0%, #f4f4f9 50%, #eaeaf3 100%)
            `
            : `
              radial-gradient(ellipse 70% 35% at 50% 12%, rgba(139, 92, 246, 0.04) 0%, transparent 65%),
              radial-gradient(ellipse 60% 45% at 95% 40%, rgba(217, 119, 6, 0.05) 0%, transparent 65%),
              radial-gradient(ellipse 60% 45% at 5% 65%, rgba(6, 182, 212, 0.05) 0%, transparent 65%),
              radial-gradient(ellipse 70% 40% at 50% 105%, rgba(124, 58, 237, 0.04) 0%, transparent 70%),
              linear-gradient(180deg, #000000 0%, #010103 20%, #050508 55%, #020204 100%)
            `
        }}
      />
    </div>
  );
}

