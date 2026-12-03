const KEY = 'selfcoach:myRoutines';

/** Catalog routine ids the user has added to their library. */
export function loadMyRoutines(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return migrate();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function save(ids: string[]) {
  localStorage.setItem(KEY, JSON.stringify([...new Set(ids)]));
}

/** One-time migration: users from before the catalog era keep their routines —
 *  any catalog id that already has progress state is auto-added. */
function migrate(): string[] {
  const seeded: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith('selfcoach:') && !k.startsWith('selfcoach:my') && !k.startsWith('selfcoach:custom') && k !== 'selfcoach:lang' && k !== 'selfcoach:tips') {
        seeded.push(k.slice('selfcoach:'.length));
      }
    }
  } catch { /* ignore */ }
  save(seeded);
  return seeded;
}

export function addMyRoutine(id: string) {
  save([...loadMyRoutines(), id]);
}

export function removeMyRoutine(id: string) {
  save(loadMyRoutines().filter(x => x !== id));
}

export function isMyRoutine(id: string): boolean {
  return loadMyRoutines().includes(id);
}
