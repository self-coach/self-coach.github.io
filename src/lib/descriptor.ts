import type { Descriptor, RoutineMeta } from './types';
import { loadCustomRoutines, isCustomRoutine as isCustom } from './customRoutines';

const descModules = import.meta.glob('../data/routines/*/descriptor.json', { eager: true, import: 'default' }) as Record<string, Descriptor>;
import manifestJson from '../data/routines/manifest.json';

const manifest = manifestJson as RoutineMeta[];

/** Bundled routines first (manifest order), then imported ones (import order). */
export function listRoutines(): Descriptor[] {
  const bundled = manifest
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(m => descModules['../data/routines/' + m.id + '/descriptor.json'])
    .filter(Boolean);
  const bundledIds = new Set(bundled.map(d => d.id));
  const custom = loadCustomRoutines().filter(d => !bundledIds.has(d.id));
  return [...bundled, ...custom];
}

export function getRoutine(id: string): Descriptor | undefined {
  const bundled = descModules['../data/routines/' + id + '/descriptor.json'];
  if (bundled) return bundled;
  return loadCustomRoutines().find(d => d.id === id);
}

export const isCustomRoutine = isCustom;
