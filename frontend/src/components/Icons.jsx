import React from 'react';

/**
 * Wellora Bespoke Vector Iconography System
 * Handcrafted vector glyphs designed with biomorphic gradients, 
 * light refraction, and tactile skeuomorphic accents. No cheap generic emojis.
 */

// ── BEVERAGE EMBLEMS ──
export function IconGlacialWater({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <defs>
        <linearGradient id="gw_grad" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#67e8f9" />
          <stop offset="0.6" stopColor="#06b6d4" />
          <stop offset="1" stopColor="#0369a1" />
        </linearGradient>
        <linearGradient id="gw_spec" x1="10" y1="4" x2="14" y2="10" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5C12 2.5 5 11.2 5 16C5 19.866 8.134 23 12 23C15.866 23 19 19.866 19 16C19 11.2 12 2.5 12 2.5Z"
        fill="url(#gw_grad)"
      />
      {/* Specular highlight */}
      <path
        d="M10 7C9.5 9 8 13.5 8 16"
        stroke="url(#gw_spec)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="15" cy="17" r="1.2" fill="#e0f2fe" opacity="0.6" />
    </svg>
  );
}

export function IconTenderCoconut({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <defs>
        <radialGradient id="coco_radial" cx="40%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#f0fdfa" />
          <stop offset="70%" stopColor="#ccfbf1" />
          <stop offset="100%" stopColor="#99f6e4" />
        </radialGradient>
        <linearGradient id="coco_husk" x1="2" y1="2" x2="22" y2="22">
          <stop stopColor="#0d9488" />
          <stop offset="1" stopColor="#042f2e" />
        </linearGradient>
      </defs>
      {/* Outer Shell */}
      <circle cx="12" cy="12" r="9.5" fill="url(#coco_husk)" stroke="#14b8a6" strokeWidth="1.2" />
      {/* Inner Kernel Flesh */}
      <circle cx="12" cy="12" r="6.8" fill="url(#coco_radial)" />
      {/* Coconut Water Well */}
      <circle cx="12" cy="12" r="4.2" fill="#5eead4" fillOpacity="0.45" stroke="#2dd4bf" strokeWidth="0.8" />
      {/* Mineral sparkle */}
      <circle cx="10" cy="10" r="1" fill="#ffffff" opacity="0.85" />
    </svg>
  );
}

export function IconMatchaTea({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <defs>
        <linearGradient id="tea_bowl" x1="2" y1="8" x2="22" y2="20">
          <stop stopColor="#1f2937" />
          <stop offset="1" stopColor="#111827" />
        </linearGradient>
        <linearGradient id="matcha_fluid" x1="5" y1="10" x2="19" y2="10">
          <stop stopColor="#34d399" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      {/* Steam curves */}
      <path d="M9 3C9 4 10 5 9 6" stroke="#6ee7b7" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      <path d="M14 2C14 3.5 15 4.5 14 6" stroke="#6ee7b7" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      {/* Ceramic Chawan Bowl */}
      <path d="M3 8H21C21 14.5 17 19 12 19C7 19 3 14.5 3 8Z" fill="url(#tea_bowl)" stroke="#374151" strokeWidth="1.2" />
      {/* Frothy Green Matcha Liquid */}
      <ellipse cx="12" cy="9.5" rx="7.5" ry="2.2" fill="url(#matcha_fluid)" />
      <circle cx="10" cy="9.2" r="0.6" fill="#ecfdf5" opacity="0.8" />
      <circle cx="14" cy="9.6" r="0.8" fill="#a7f3d0" opacity="0.9" />
      {/* Base Foot */}
      <rect x="9.5" y="19" width="5" height="1.8" rx="0.9" fill="#374151" />
    </svg>
  );
}

export function IconSpecialtyRoast({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <defs>
        <linearGradient id="coffee_grad" x1="3" y1="3" x2="21" y2="21">
          <stop stopColor="#b45309" />
          <stop offset="0.6" stopColor="#78350f" />
          <stop offset="1" stopColor="#451a03" />
        </linearGradient>
      </defs>
      {/* Ergonomic Cup */}
      <path d="M4 8H17V15C17 18 14 20 10.5 20C7 20 4 18 4 15V8Z" fill="url(#coffee_grad)" stroke="#d97706" strokeWidth="1.2" />
      {/* Cup Handle */}
      <path d="M17 10H19.5C20.88 10 22 11.12 22 12.5C22 13.88 20.88 15 19.5 15H17" stroke="#d97706" strokeWidth="1.5" strokeLinecap="round" />
      {/* Warm Crema Top */}
      <ellipse cx="10.5" cy="8.5" rx="5.5" ry="1.5" fill="#f59e0b" />
      {/* Crema swirl */}
      <path d="M8 8.5C9.5 8 11.5 9 13 8.5" stroke="#fef3c7" strokeWidth="0.8" strokeLinecap="round" />
      {/* Steam lines */}
      <path d="M8 3C8 4.2 9 5 8 6" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
      <path d="M13 2.5C13 3.8 14 4.5 13 5.5" stroke="#fbbf24" strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

export function IconCellularElectrolytes({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <defs>
        <linearGradient id="electro_grad" x1="2" y1="2" x2="22" y2="22">
          <stop stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      {/* Hexagonal Ion Lattice */}
      <polygon points="12,2 20.5,7 20.5,17 12,22 3.5,17 3.5,7" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.4" opacity="0.6" />
      {/* High-Voltage Ionic Core Bolt */}
      <path d="M13 5L6.5 13.5H12.5L11 19.5L18 10.5H12.5L13 5Z" fill="url(#electro_grad)" stroke="#bae6fd" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

// ── TACTILE PHYSICAL GLASSWARE VESSELS ──

export function IconCeramicCup({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <defs>
        <linearGradient id="cup_body" x1="8" y1="8" x2="24" y2="26">
          <stop stopColor="#27272a" />
          <stop offset="1" stopColor="#18181b" />
        </linearGradient>
      </defs>
      {/* Lowball Glass / Ceramic Cup */}
      <path
        d="M8 8H24L22.5 22C22.2 24.5 20.2 26.5 17.7 26.5H14.3C11.8 26.5 9.8 24.5 9.5 22L8 8Z"
        fill="url(#cup_body)"
        stroke="#52525b"
        strokeWidth="1.4"
      />
      {/* Liquid level indicator line (200ml) */}
      <path d="M10 18H22" stroke="#06b6d4" strokeWidth="1.6" strokeLinecap="round" />
      {/* Specular edge sheen */}
      <path d="M10 9L11 22" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" opacity="0.3" />
      {/* Rim highlight */}
      <ellipse cx="16" cy="8" rx="8" ry="1.8" fill="#3f3f46" stroke="#71717a" strokeWidth="1" />
    </svg>
  );
}

export function IconWellnessMug({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <defs>
        <linearGradient id="mug_body" x1="6" y1="8" x2="22" y2="25">
          <stop stopColor="#27272a" />
          <stop offset="1" stopColor="#18181b" />
        </linearGradient>
      </defs>
      {/* Ceramic Handle */}
      <path
        d="M21 11H25C26.6 11 28 12.4 28 14V17C28 18.6 26.6 20 25 20H21"
        stroke="#71717a"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Mug Body */}
      <rect x="7" y="8" width="15" height="17" rx="3.5" fill="url(#mug_body)" stroke="#52525b" strokeWidth="1.4" />
      {/* Net fill bar (350ml) */}
      <path d="M9 16H20" stroke="#06b6d4" strokeWidth="1.8" strokeLinecap="round" />
      {/* Gloss reflection */}
      <line x1="9" y1="10" x2="9" y2="22" stroke="#ffffff" strokeWidth="1" opacity="0.3" strokeLinecap="round" />
    </svg>
  );
}

export function IconGlassCanteen({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <defs>
        <linearGradient id="canteen_glass" x1="8" y1="6" x2="24" y2="28">
          <stop stopColor="#1e293b" />
          <stop offset="1" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      {/* Cap & Spout */}
      <rect x="13" y="3" width="6" height="3" rx="1" fill="#71717a" stroke="#a1a1aa" strokeWidth="1" />
      {/* Neck */}
      <path d="M12 6H20V8H12V6Z" fill="#334155" />
      {/* Canteen Body */}
      <path
        d="M10 8H22L21 26C20.9 27.5 19.5 28.5 18 28.5H14C12.5 28.5 11.1 27.5 11 26L10 8Z"
        fill="url(#canteen_glass)"
        stroke="#38bdf8"
        strokeWidth="1.4"
      />
      {/* Volume ticks */}
      <line x1="12" y1="13" x2="15" y2="13" stroke="#38bdf8" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
      <line x1="12" y1="17" x2="16" y2="17" stroke="#38bdf8" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
      <line x1="12" y1="21" x2="15" y2="21" stroke="#38bdf8" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />
      {/* Water fill level (500ml) */}
      <path d="M11.5 15H20.5" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconSportsFlask({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <defs>
        <linearGradient id="flask_body" x1="8" y1="5" x2="24" y2="28">
          <stop stopColor="#18181b" />
          <stop offset="1" stopColor="#09090b" />
        </linearGradient>
      </defs>
      {/* Rugged Loop Cap */}
      <path d="M14 2H18C19 2 19.5 2.8 19.5 3.5V5H12.5V3.5C12.5 2.8 13 2 14 2Z" fill="#a855f7" stroke="#c084fc" strokeWidth="1" />
      {/* Flask Body */}
      <rect x="9" y="6" width="14" height="22" rx="3.5" fill="url(#flask_body)" stroke="#a855f7" strokeWidth="1.4" />
      {/* Silicone Grip Ridges */}
      <line x1="11" y1="12" x2="21" y2="12" stroke="#581c87" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="11" y1="15" x2="21" y2="15" stroke="#581c87" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="11" y1="18" x2="21" y2="18" stroke="#581c87" strokeWidth="1.8" strokeLinecap="round" />
      {/* Endurance Fill (750ml) */}
      <path d="M11 10H21" stroke="#c084fc" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ── MACRONUTRIENT BIOMARKER EMBLEMS (Apple SF-Grade Minimalist) ──

export function IconMacroProtein({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M5 6v8M15 6v8M3 8v4M17 8v4M5 10h10" />
    </svg>
  );
}

export function IconMacroCarbs({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M10 17V3" />
      <path d="M10 5L7 7M10 5L13 7" />
      <path d="M10 9L6 11.5M10 9L14 11.5" />
      <path d="M10 13L7 15M10 13L13 15" />
    </svg>
  );
}

export function IconMacroFats({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M10 3C10 3 5 9 5 13C5 15.8 7.2 18 10 18C12.8 18 15 15.8 15 13C15 9 10 3 10 3Z" fill="currentColor" fillOpacity={0.15} />
    </svg>
  );
}

export function IconMacroFibre({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 16C4 16 5 5 16 4C16 4 15 15 4 16Z" fill="currentColor" fillOpacity={0.15} />
      <path d="M4 16L11 9" />
    </svg>
  );
}

// ── VITALITY & STREAK FLAME EMBLEM ──

export function IconVitalityFlame({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className}>
      <defs>
        <linearGradient id="flame_outer" x1="10" y1="2" x2="10" y2="19">
          <stop stopColor="#f59e0b" />
          <stop offset="1" stopColor="#dc2626" />
        </linearGradient>
        <linearGradient id="flame_core" x1="10" y1="8" x2="10" y2="18">
          <stop stopColor="#fef08a" />
          <stop offset="1" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <path
        d="M10 2C10 2 13.5 5.5 13.5 9C13.5 10.2 12.8 11.2 12 11.8C12 10 11 8.5 9.5 8C9.5 9.8 8.8 11.2 7.5 12C6.5 11.2 6 9.8 6 8.5C4 10.5 3 13 4.5 15.5C5.8 17.8 8.2 19 10.5 19C14.5 19 17 15.8 17 11.8C17 7 10 2 10 2Z"
        fill="url(#flame_outer)"
      />
      <path
        d="M10 10C10 10 11.8 12 11.8 14C11.8 15.5 10.8 17 9.5 17C8.2 17 7.5 15.8 7.5 14.5C7.5 13 8.8 11.8 10 10Z"
        fill="url(#flame_core)"
      />
    </svg>
  );
}

// ── BIOMETRIC INTELLIGENCE MODULE GLYPHS ──

export function IconSleepWave({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className}>
      <path d="M14 3C11 3 9 5 9 8C9 11 11 13 14 13C12.5 14.5 10 15 8 15C4.5 15 2 12.5 2 9C2 5.5 4.5 3 8 3C10 3 12 3.5 14 3Z" fill="#a78bfa" fillOpacity="0.3" stroke="#a78bfa" strokeWidth="1.4" />
      <path d="M12 16C13.5 15.5 15 16.5 16.5 16C18 15.5 19 16.5 20 16" stroke="#c084fc" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

export function IconHeartSinus({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className}>
      <path d="M2 10.5H5.5L7 7L10 14.5L12 9L13.5 11.5H18" stroke="#fb7185" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="14.5" r="1.5" fill="#f43f5e" />
    </svg>
  );
}

export function IconActivityVelocity({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className}>
      <path d="M13 3L6 11H12L8 18L17 9H11L13 3Z" fill="rgba(251, 146, 60, 0.25)" stroke="#fb923c" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function IconRecoveryShield({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className}>
      <path d="M10 2L3.5 5V9.5C3.5 14 6.5 17.5 10 18.5C13.5 17.5 16.5 14 16.5 9.5V5L10 2Z" fill="rgba(52, 211, 153, 0.2)" stroke="#34d399" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M7 10L9 12L13 8" stroke="#6ee7b7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ── APPLE WATCH & WEARABLE TELEMETRY GLYPHS ──

export function IconAppleWatch({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <defs>
        <linearGradient id="aw_case" x1="5" y1="4" x2="19" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3f3f46" />
          <stop offset="0.5" stopColor="#27272a" />
          <stop offset="1" stopColor="#18181b" />
        </linearGradient>
        <linearGradient id="aw_strap" x1="12" y1="0" x2="12" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f97316" />
          <stop offset="1" stopColor="#ea580c" />
        </linearGradient>
        <linearGradient id="aw_screen" x1="8" y1="7" x2="16" y2="17" gradientUnits="userSpaceOnUse">
          <stop stopColor="#09090b" />
          <stop offset="1" stopColor="#000000" />
        </linearGradient>
      </defs>
      {/* Top strap */}
      <path d="M8 2H16V5H8V2Z" fill="url(#aw_strap)" rx="1.5" />
      {/* Bottom strap */}
      <path d="M8 19H16V22H8V19Z" fill="url(#aw_strap)" rx="1.5" />
      {/* Watch case */}
      <rect x="5.5" y="4.5" width="13" height="15" rx="4" fill="url(#aw_case)" stroke="#52525b" strokeWidth="0.8" />
      {/* Digital Crown */}
      <rect x="18.5" y="7.5" width="1.5" height="3.5" rx="0.75" fill="#f97316" />
      {/* Side Button */}
      <rect x="18.5" y="12.5" width="1.2" height="3.5" rx="0.6" fill="#71717a" />
      {/* Screen */}
      <rect x="7" y="6" width="10" height="12" rx="2.5" fill="url(#aw_screen)" />
      {/* Screen activity ring glint */}
      <circle cx="12" cy="12" r="3.2" stroke="#fa2d48" strokeWidth="1" strokeDasharray="14 6" strokeLinecap="round" />
      <circle cx="12" cy="12" r="2" stroke="#a1f52b" strokeWidth="0.9" strokeDasharray="9 4" strokeLinecap="round" />
    </svg>
  );
}

export function IconActivityRings({ className = "w-5 h-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      {/* Outer Move Ring (Red) */}
      <circle cx="12" cy="12" r="9" stroke="rgba(250, 45, 72, 0.2)" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="9" stroke="#fa2d48" strokeWidth="2.2" strokeDasharray="42 20" strokeLinecap="round" transform="rotate(-90 12 12)" />
      {/* Middle Exercise Ring (Green) */}
      <circle cx="12" cy="12" r="6.4" stroke="rgba(161, 245, 43, 0.2)" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="6.4" stroke="#a1f52b" strokeWidth="2.2" strokeDasharray="30 15" strokeLinecap="round" transform="rotate(-90 12 12)" />
      {/* Inner Stand Ring (Cyan) */}
      <circle cx="12" cy="12" r="3.8" stroke="rgba(0, 240, 255, 0.2)" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="3.8" stroke="#00f0ff" strokeWidth="2.2" strokeDasharray="18 10" strokeLinecap="round" transform="rotate(-90 12 12)" />
    </svg>
  );
}

export function IconWatchSteps({ className = "w-4 h-4" }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className}>
      <path d="M4 14C4 11.5 5.5 8 8 7C9.5 6.5 10 8 9 9.5C8 11 8 13.5 8 15C8 16 7 16.5 5.5 16.5C4.5 16.5 4 15.5 4 14Z" fill="rgba(6, 182, 212, 0.25)" stroke="#06b6d4" strokeWidth="1.3" />
      <path d="M11 9C11 6.5 12.5 3 15 2C16.5 1.5 17 3 16 4.5C15 6 15 8.5 15 10C15 11 14 11.5 12.5 11.5C11.5 11.5 11 10.5 11 9Z" fill="rgba(6, 182, 212, 0.4)" stroke="#22d3ee" strokeWidth="1.3" />
    </svg>
  );
}

// ── BESPOKE NON-GENERIC SYSTEM & NAVIGATION EMBLEMS (Apple SF-Grade Minimalist) ──

/**
 * IconCompanionApple / IconCuteBot:
 * Apple SF Symbols-grade Minimalist Wellness Companion Glyph.
 * Sleek dialogue silhouette, ergonomic side audio nodes, clean minimalist eyes, and sweet gentle smile.
 * Engineered for maximum legibility, zero visual clutter, and warm personal presence.
 */
export function IconCompanionApple({ size = 24, active = false, className = "" }) {
  return (
    <svg 
      viewBox="0 0 24 24" 
      width={size} 
      height={size} 
      fill="none" 
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id="apple_companion_grad" x1="4" y1="4" x2="20" y2="20">
          <stop stopColor="#818cf8" />
          <stop offset="0.6" stopColor="#a855f7" />
          <stop offset="1" stopColor="#c084fc" />
        </linearGradient>
      </defs>
      {/* Side Acoustic Nodes / Cushions */}
      <rect 
        x="1.6" 
        y="9.2" 
        width="2" 
        height="5.4" 
        rx="1" 
        fill={active ? "url(#apple_companion_grad)" : "currentColor"} 
        stroke="none" 
      />
      <rect 
        x="20.4" 
        y="9.2" 
        width="2" 
        height="5.4" 
        rx="1" 
        fill={active ? "url(#apple_companion_grad)" : "currentColor"} 
        stroke="none" 
      />
      {/* Sleek Dialogue Silhouette */}
      <path 
        d="M12 4C7.3 4 4.2 7.3 4.2 11.5c0 2.2 1 4.2 2.7 5.4l-.8 2.8c-.2.5.3 1 .8.7l3.4-1.8c.8.2 1.6.4 2.5.4 4.7 0 7.8-3.3 7.8-7.5S16.7 4 12 4z"
        fill={active ? "rgba(168, 85, 247, 0.22)" : "none"}
        stroke={active ? "#c084fc" : "currentColor"}
      />
      {/* Minimalist Warm Eyes */}
      <circle 
        cx="9.2" 
        cy="11.4" 
        r="1.25" 
        fill={active ? "#ffffff" : "currentColor"} 
        stroke="none" 
      />
      <circle 
        cx="14.8" 
        cy="11.4" 
        r="1.25" 
        fill={active ? "#ffffff" : "currentColor"} 
        stroke="none" 
      />
      {/* Friendly Gentle Smile */}
      <path 
        d="M10.2 14.1c.6.7 2.4.7 3 0" 
        stroke={active ? "#ffffff" : "currentColor"} 
        strokeWidth={1.7} 
      />
    </svg>
  );
}

// Backward-compatible alias for existing imports
export const IconCuteBot = IconCompanionApple;

/**
 * IconTodayRings:
 * Apple Fitness-grade Concentric Vitality Rings.
 * Outer Move/Energy ring, middle Cadence/Target ring, and inner Cellular Core.
 * Universally recognized symbol of daily activity, rhythm, and vitality.
 */
export function IconTodayRings({ size = 24, active = false, className = "" }) {
  return (
    <svg 
      viewBox="0 0 24 24" 
      width={size} 
      height={size} 
      fill="none" 
      stroke="currentColor" 
      strokeWidth={2}
      strokeLinecap="round"
      className={className}
      style={{ overflow: 'visible' }}
    >
      {/* Outer Ring: Daily Energy / Movement */}
      <circle 
        cx="12" 
        cy="12" 
        r="8.75" 
        opacity={active ? 1 : 0.85} 
      />
      {/* Middle Ring: Rhythm / Cadence */}
      <circle 
        cx="12" 
        cy="12" 
        r="5.75" 
        opacity={active ? 0.95 : 0.65} 
      />
      {/* Inner Core: Cellular Vitality */}
      <circle 
        cx="12" 
        cy="12" 
        r="2.75" 
        fill={active ? "currentColor" : "none"} 
      />
    </svg>
  );
}

// Backward-compatible alias for existing imports
export const IconDailyRhythm = IconTodayRings;

/**
 * IconSettingsApple:
 * Apple SF Symbols Precision 6-Tooth Mechanical Gear (gearshape).
 * Swiss horological precision, balanced aperture, and rounded teeth.
 * Replaces generic AI sliders and cartoon cogs.
 */
export function IconSettingsApple({ size = 24, active = false, className = "" }) {
  return (
    <svg 
      viewBox="0 0 24 24" 
      width={size} 
      height={size} 
      fill="none" 
      stroke="currentColor" 
      strokeWidth={2} 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
      style={{ overflow: 'visible' }}
    >
      <circle 
        cx="12" 
        cy="12" 
        r="3" 
        fill={active ? "currentColor" : "none"} 
      />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

// Backward-compatible alias for existing imports
export const IconTactileSettings = IconSettingsApple;

/**
 * IconSearchApple:
 * Apple SF Symbols Clean Precision Magnifying Glass.
 */
export function IconSearchApple({ size = 24, active = false, className = "" }) {
  return (
    <svg 
      viewBox="0 0 24 24" 
      width={size} 
      height={size} 
      fill="none" 
      stroke="currentColor" 
      strokeWidth={2} 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="16.5" y1="16.5" x2="21" y2="21" strokeWidth={2.4} />
    </svg>
  );
}

// ── SEGMENTED FILTER MICRO-GLYPHS ──

export function IconToggleAll({ className = "w-3.5 h-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className}>
      <rect x="2" y="2" width="5" height="5" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9" y="2" width="5" height="5" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
      <rect x="2" y="9" width="5" height="5" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
      <rect x="9" y="9" width="5" height="5" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function IconToggleEnergy({ className = "w-3.5 h-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className}>
      <path 
        d="M8 1.5C8 1.5 10.5 4 10.5 7C10.5 8 9.8 8.8 9.2 9.2C9.2 7.8 8.5 6.8 7.5 6.2C7.5 7.5 7 8.5 6 9C5.2 8.5 4.8 7.5 4.8 6.5C3.2 8 2.5 10 3.5 12C4.5 13.8 6.5 14.8 8.5 14.8C11.5 14.8 13.5 12.2 13.5 9C13.5 5.5 8 1.5 8 1.5Z" 
        fill="currentColor" 
        opacity="0.85"
      />
    </svg>
  );
}

export function IconToggleWater({ className = "w-3.5 h-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className}>
      <path 
        d="M8 2C8 2 3.5 7.8 3.5 11C3.5 13.5 5.5 15.2 8 15.2C10.5 15.2 12.5 13.5 12.5 11C12.5 7.8 8 2 8 2Z" 
        fill="currentColor" 
        opacity="0.85"
      />
    </svg>
  );
}

export function IconToggleMeals({ className = "w-3.5 h-3.5" }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className}>
      <path d="M2 5.5C2 10.2 5.2 13.2 8 13.2C10.8 13.2 14 10.2 14 5.5H2Z" stroke="currentColor" strokeWidth="1.4" />
      <line x1="1.5" y1="5.5" x2="14.5" y2="5.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M6 13.2V14.5H10V13.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M6 2.5C6 3.5 6.8 4 6.8 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      <path d="M9.5 2C9.5 3.2 10.2 4 10.2 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}
