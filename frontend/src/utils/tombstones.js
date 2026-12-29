/**
 * Records ids the user deleted, so a deleted log can't be resurrected by a cloud pull,
 * a queued sync, or an in-flight upload that finishes after the delete.
 */
const KEY = 'wellora_deleted_ids';
const TTL_MS = 45 * 24 * 60 * 60 * 1000;

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function markDeleted(id) {
  if (id == null) return;
  try {
    const now = Date.now();
    const all = read();
    all[String(id)] = now;
    for (const k of Object.keys(all)) if (now - all[k] > TTL_MS) delete all[k];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // best effort
  }
}

export function isDeleted(id) {
  return id != null && Object.prototype.hasOwnProperty.call(read(), String(id));
}
