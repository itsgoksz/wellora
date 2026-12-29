// Detailed duotone illustrations for treats (32px grid): soft tinted fills under a fine 1.2 line.
// Kinds are chosen from the treat name; everything draws in currentColor so it follows the card state.
import { treatKind } from '../utils/treatKinds';

const F = { fill: 'currentColor', fillOpacity: 0.14, stroke: 'none' };

const ART = {
  iced: (
    <>
      <path d="M9 12h14l-1.6 14.2a2 2 0 0 1-2 1.8h-6.8a2 2 0 0 1-2-1.8Z" {...F} />
      <path d="M9 12h14l-1.6 14.2a2 2 0 0 1-2 1.8h-6.8a2 2 0 0 1-2-1.8Z" />
      <path d="M8 12h16M10 9.4a6 3 0 0 1 12 0V12" />
      <path d="M17.5 9.4 19.6 3.5l2.4.7" />
      <path d="M10.2 17.5h11.6" strokeOpacity=".5" />
      <rect x="12" y="19.2" width="3.6" height="3.6" rx=".8" transform="rotate(-12 13.8 21)" strokeOpacity=".7" />
      <rect x="16.2" y="21.4" width="3.2" height="3.2" rx=".8" transform="rotate(10 17.8 23)" strokeOpacity=".7" />
    </>
  ),
  hot: (
    <>
      <path d="M6 13h16v6.5a6.5 6.5 0 0 1-6.5 6.5h-3A6.5 6.5 0 0 1 6 19.5Z" {...F} />
      <path d="M6 13h16v6.5a6.5 6.5 0 0 1-6.5 6.5h-3A6.5 6.5 0 0 1 6 19.5Z" />
      <path d="M22 15h1.6a3.2 3.2 0 0 1 0 6.4H21.4" />
      <path d="M3.5 28.5h21" />
      <path d="M10 9.5c0-1.6 1.4-1.8 1.4-3.4M14.4 9.5c0-1.6 1.4-1.8 1.4-3.4M18.8 9.5c0-1.6 1.4-1.8 1.4-3.4" strokeOpacity=".65" />
      <path d="M8.5 16.2h11" strokeOpacity=".4" />
    </>
  ),
  frozen: (
    <>
      <path d="M10 15.5 16 29l6-13.5Z" {...F} />
      <path d="M10 15.5 16 29l6-13.5Z" />
      <path d="M10.9 17.5 18 24.6M12.7 21.5l4.6 4.6M21.1 17.5 14 24.6M19.3 21.5l-4.6 4.6" strokeOpacity=".45" />
      <path d="M9 15.5a7 7 0 0 1 14 0Z" {...F} />
      <path d="M9 15.5a7 7 0 0 1 14 0Z" />
      <path d="M11 9.4a5 4.4 0 0 1 10 0" />
      <circle cx="16" cy="3.8" r="1.7" />
    </>
  ),
  chocolate: (
    <>
      <rect x="6" y="9" width="20" height="16" rx="2.4" {...F} />
      <rect x="6" y="9" width="20" height="16" rx="2.4" />
      <path d="M12.7 9v16M19.3 9v16M6 14.3h20M6 19.7h20" strokeOpacity=".55" />
      <path d="M9 12.2h.01M9 22h.01" strokeWidth="1.8" strokeOpacity=".6" />
    </>
  ),
  cake: (
    <>
      <path d="M5 24.5V16l22-5.5V24.5Z" {...F} />
      <path d="M5 24.5V16l22-5.5V24.5Z" />
      <path d="M5 16l22-5.5" strokeOpacity=".0" />
      <path d="M5 20.2c3.6 0 3.6 2.2 7.2 2.2s3.6-2.2 7.2-2.2 3.6 2.2 7.6 2.2" strokeOpacity=".6" />
      <path d="M5 24.5h22" />
      <path d="M11 14.4V9.8M16 13.2V8.6M21 12V7.4" strokeOpacity=".7" />
      <path d="M11 8.2c.9-1 .9-1.7 0-2.6-.9.9-.9 1.6 0 2.6ZM16 7c.9-1 .9-1.7 0-2.6-.9.9-.9 1.6 0 2.6ZM21 5.8c.9-1 .9-1.7 0-2.6-.9.9-.9 1.6 0 2.6Z" />
    </>
  ),
  burger: (
    <>
      <path d="M5.5 14.2a10.5 8.5 0 0 1 21 0Z" {...F} />
      <path d="M5.5 14.2a10.5 8.5 0 0 1 21 0Z" />
      <path d="M11 8.4l.9.7M16 6.6v1.2M21 8.4l-.9.7M13.6 11l.6.9M18.4 11l-.6.9" strokeOpacity=".6" />
      <path d="M4.8 17.4c1.9 1.2 3.4-1.2 5.6 0s3.4-1.2 5.6 0 3.4-1.2 5.6 0 3.4-1.2 5.6 0" />
      <rect x="4.8" y="19.4" width="22.4" height="3" rx="1.5" {...F} />
      <rect x="4.8" y="19.4" width="22.4" height="3" rx="1.5" />
      <path d="M6 25h20a0 0 0 0 1 0 0v.4a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3Z" />
    </>
  ),
  savory: (
    <>
      <path d="M16 5 28 26H4Z" {...F} />
      <path d="M16 5 28 26H4Z" strokeLinejoin="round" />
      <path d="M10 21.6l6-10.4 6 10.4" strokeOpacity=".45" />
      <path d="M8.2 26.4l3-1.4 2.6 1.4 2.8-1.4 2.8 1.4 2.6-1.4 3 1.4" />
      <circle cx="16" cy="17" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  bowl: (
    <>
      <path d="M4 15.5h24a12 12 0 0 1-12 12 12 12 0 0 1-12-12Z" {...F} />
      <path d="M4 15.5h24a12 12 0 0 1-12 12 12 12 0 0 1-12-12Z" />
      <path d="M10.5 29h11" />
      <path d="M8 15.5c.8-3.4 3.8-4.6 8-4.6s7.2 1.2 8 4.6" strokeOpacity=".6" />
      <path d="M12.5 8.6c0-1.4 1.2-1.6 1.2-3.2M17 8.6c0-1.4 1.2-1.6 1.2-3.2" strokeOpacity=".65" />
      <path d="M20.5 3.6 25 12" strokeOpacity=".7" /><path d="M23.2 3 27 11" strokeOpacity=".7" />
    </>
  ),
  crunch: (
    <>
      <path d="M8 8.5h16l1.8 19.5H6.2Z" {...F} />
      <path d="M8 8.5h16l1.8 19.5H6.2Z" />
      <path d="M7.4 8.5l1.2-3.6M10.4 8.5l.8-3.6M13.4 8.5l.4-3.6M16.4 8.5l.0-3.6M19.4 8.5l-.4-3.6M22.4 8.5l-.8-3.6" strokeOpacity=".7" />
      <path d="M6.8 5h18.4" />
      <path d="M11.5 17.5c1.4-2 5-2.6 8.6-.8-.6 2.6-3.6 5-7 4.4-1.4-.4-1.8-2.2-1.6-3.6Z" strokeOpacity=".8" />
    </>
  ),
  bite: (
    <>
      <circle cx="16" cy="16" r="11" {...F} />
      <circle cx="16" cy="16" r="11" />
      <circle cx="16" cy="16" r="6.4" strokeOpacity=".45" />
      <path d="M12.6 13.2h.01M18.8 12.2h.01M17 19.6h.01M12.4 18.8h.01" strokeWidth="2.2" />
    </>
  ),
};

export default function TreatGlyph({ name, size = 28, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {ART[treatKind(name)]}
    </svg>
  );
}
