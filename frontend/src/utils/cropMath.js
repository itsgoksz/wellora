// Pure geometry for the screenshot cropper. A rect is { x, y, w, h } in the displayed image's pixels.

/** Move or resize `rect` by (dx, dy) from the given handle, staying inside `bounds` ({ w, h }) and at least `min` px. */
export function applyDrag(rect, handle, dx, dy, bounds, min = 48) {
  let { x, y, w, h } = rect;
  if (handle === 'move') {
    x = Math.min(Math.max(0, x + dx), bounds.w - w);
    y = Math.min(Math.max(0, y + dy), bounds.h - h);
    return { x, y, w, h };
  }
  let x1 = x; let y1 = y; let x2 = x + w; let y2 = y + h;
  if (handle.includes('w')) x1 = Math.min(Math.max(0, x1 + dx), x2 - min);
  if (handle.includes('e')) x2 = Math.max(Math.min(bounds.w, x2 + dx), x1 + min);
  if (handle.includes('n')) y1 = Math.min(Math.max(0, y1 + dy), y2 - min);
  if (handle.includes('s')) y2 = Math.max(Math.min(bounds.h, y2 + dy), y1 + min);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** Map a displayed-pixels rect back to the image's own pixels. */
export function toNatural(rect, displayW, naturalW) {
  const k = naturalW / displayW;
  return { x: Math.round(rect.x * k), y: Math.round(rect.y * k), w: Math.max(1, Math.round(rect.w * k)), h: Math.max(1, Math.round(rect.h * k)) };
}
