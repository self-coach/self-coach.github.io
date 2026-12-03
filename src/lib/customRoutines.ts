import type { Descriptor } from './types';

const KEY = 'selfcoach:customRoutines';

export function loadCustomRoutines(): Descriptor[] {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

export function saveCustomRoutines(list: Descriptor[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function upsertCustomRoutine(d: Descriptor): 'added' | 'replaced' {
  const list = loadCustomRoutines();
  const i = list.findIndex(x => x.id === d.id);
  if (i >= 0) { list[i] = d; saveCustomRoutines(list); return 'replaced'; }
  list.push(d); saveCustomRoutines(list); return 'added';
}

export function deleteCustomRoutine(id: string) {
  saveCustomRoutines(loadCustomRoutines().filter(x => x.id !== id));
  localStorage.removeItem('selfcoach:' + id); // also drop its progress state
}

export function isCustomRoutine(id: string): boolean {
  return loadCustomRoutines().some(x => x.id === id);
}
