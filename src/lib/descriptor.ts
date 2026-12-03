import type { Descriptor, RoutineMeta } from './types';
import { loadCustomRoutines, isCustomRoutine as isCustom } from './customRoutines';
import { loadMyRoutines } from './myRoutines';

const descModules = import.meta.glob('../data/routines/*/descriptor.json', { eager: true, import: 'default' }) as Record<string, Descriptor>;
import manifestJson from '../data/routines/manifest.json';

const manifest = manifestJson as RoutineMeta[];

/** All routines shipped with the app (the catalog), in manifest order. */
export function catalogRoutines(): Descriptor[] {
  return manifest
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(m => descModules['../data/routines/' + m.id + '/descriptor.json'])
    .filter(Boolean);
}

/** The user's library: catalog routines they added + imported custom ones. */
export function listRoutines(): Descriptor[] {
  const mine = new Set(loadMyRoutines());
  const added = catalogRoutines().filter(d => mine.has(d.id));
  const addedIds = new Set(added.map(d => d.id));
  const custom = loadCustomRoutines().filter(d => !addedIds.has(d.id));
  return [...added, ...custom];
}

export function getRoutine(id: string): Descriptor | undefined {
  const bundled = descModules['../data/routines/' + id + '/descriptor.json'];
  if (bundled) return bundled;
  return loadCustomRoutines().find(d => d.id === id);
}

export const isCustomRoutine = isCustom;
