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

const endpoint = '/__showroom/satisfied';
const satisfactionKey = 'dustline-showroom-satisfied';
const originalCockpitsKey = 'dustline-showroom-original-cockpits';

// A static preview can have approvals that never reached the project file.
// Resolve the model ID to every paint variant before fitting its cockpit.
export function keepOriginalCockpit(vehicleId: string) {
  if (typeof window === 'undefined') return false;
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(satisfactionKey) ?? '[]');
    const saved = localStorage.getItem(originalCockpitsKey);
    const original: unknown = saved == null ? ids : JSON.parse(saved);
    if (!Array.isArray(ids) || !Array.isArray(original)) return true;
    return ids.some(id => original.includes(id) && showroomPaths.some(({model}) => model.id === id &&
      model.variants.some(({vehicle}) => vehicle.id === vehicleId)));
  } catch { return true; }
}

// Static deployments have no project to write to. Keep those marks separate.
export function satisfactionStore() {
  let project = typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  function parse(ids: unknown) {
    if (!Array.isArray(ids)) throw Error('Invalid satisfaction list');
    return new Set<string>(ids.filter(id => known.has(id)));
  }
  return {
    get project() { return project; },
    async load() {
      if (project) {
        const response = await fetch(endpoint, { cache: 'no-store' });
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          return parse(await response.json());
        }
        if (!response.ok && response.status !== 404) throw Error('Cannot load satisfaction list');
        project = false;
      }
      return parse(JSON.parse(localStorage.getItem(satisfactionKey) ?? '[]'));
    },
    async save(id: string, on: boolean) {
      if (project) {
        const response = await fetch(endpoint + '?id=' + encodeURIComponent(id), {
          method: on ? 'PUT' : 'DELETE', keepalive: true,
        });
        if (!response.ok) throw Error('Cannot update satisfaction list');
        return parse(await response.json());
      }
      const ids = await this.load();
      // Only snapshot pre-existing approvals on an explicit edit. Approving
      // a newly fitted cockpit must not revert it on the next visit.
      const saved = localStorage.getItem(originalCockpitsKey);
      const original = saved == null ? new Set(ids) : parse(JSON.parse(saved));
      if (!on) original.delete(id);
      localStorage.setItem(originalCockpitsKey, JSON.stringify([...original]));
      if (on) ids.add(id);
      else ids.delete(id);
      localStorage.setItem(satisfactionKey, JSON.stringify([...ids]));
      return ids;
    },
  };
}
