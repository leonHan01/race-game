import { showroomPaths } from './showroom-catalog';

const storageKey = 'dustline-showroom-flags';
const known = new Set(showroomPaths.map(path => path.model.id));
let sessionFlags: Set<string> | undefined;

// Store one ID per displayed model, independent of its paint and of garage order.
export function showroomFlags() {
  if (sessionFlags) return new Set(sessionFlags);
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(ids)) return new Set<string>(ids.filter(id => known.has(id)));
  } catch { /* Storage may be disabled or contain an invalid record. */ }
  return new Set<string>();
}

export function saveShowroomFlags(flags: Set<string>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...flags]));
    sessionFlags = undefined;
    return true;
  } catch {
    sessionFlags = new Set(flags);
    return false;
  }
}
