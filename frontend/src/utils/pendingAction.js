// One-shot hand-off between the Quick Log sheet and the page it opens (a photo picked on a tap must survive the navigation).
let pending = null;
export const setPendingAction = (kind, payload = null) => { pending = { kind, payload }; };
export function takePendingAction(kind) {
  if (pending && pending.kind === kind) { const p = pending.payload; pending = null; return { payload: p }; }
  return null;
}
