// The body outline shared by the Home dial and the Arena level card.
// Figure geometry. The left half is drawn once and mirrored about x=50, so the body is exactly symmetric.
export const MIRROR = 'matrix(-1 0 0 1 100 0)';
export const mirrorD = (d) => d.replace(/([MLQCHVZ])([^MLQCHVZ]*)/g, (_, c, args) => {
  if (c === 'Z') return 'Z';
  const n = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if (c === 'V') return `V${n[0]}`;
  if (c === 'H') return `H${+(100 - n[0]).toFixed(2)}`;
  return c + n.map((v, i) => (i % 2 === 0 ? +(100 - v).toFixed(2) : v)).join(' ');
});
export const ARM = 'M30 39C26 40 23.5 44 23 50L20.8 68Q19.8 78 19 85L17 99Q16 105.5 17.4 109.5Q18.5 113 20.8 112Q23 111 23.3 107L24.8 96Q26.2 86 27.6 78L30.6 58Q31.6 48 30 39Z';
export const LEG = 'M34 105Q32.6 112 34 121L35.2 141Q36 151 37.2 158Q38.4 168 37.8 178L37.2 192Q36.8 198 35 201.6Q32.4 205.4 33 208.6Q33.8 211 38 211L47.8 211Q49.8 210.4 49 206L48.4 192Q48 180 48.6 168Q49.2 154 49.3 141Q49.4 126 49.3 108Z';
export const TORSO = 'M44.5 31C39 33 33 35 30 39Q28.6 42 29.6 48C30.6 58 32.6 66 33.6 76Q34.4 84 34 90C33.6 96 32.8 102 33.6 108Q35 114 40 116L50 117.5L60 116Q65 114 66.4 108C67.2 102 66.4 96 66 90Q65.6 84 66.4 76C67.4 66 69.4 58 70.4 48Q71.4 42 70 39C67 35 61 33 55.5 31Q50 34 44.5 31Z';
export const HEAD = 'M50 2.5C57 2.5 60.2 8 59.6 14C59.1 19 56.6 23.5 53.4 25.2L46.6 25.2C43.4 23.5 40.9 19 40.4 14C39.8 8 43 2.5 50 2.5Z';
