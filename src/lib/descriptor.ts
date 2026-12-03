import type { Descriptor, RoutineMeta } from './types';

const descModules = import.meta.glob('../data/routines/*/descriptor.json', { eager: true, import: 'default' }) as Record<string, Descriptor>;
import manifestJson from '../data/routines/manifest.json';

const manifest = manifestJson as RoutineMeta[];

export function listRoutines(): Descriptor[] {
  return manifest
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(m => descModules['../data/routines/' + m.id + '/descriptor.json'])
    .filter(Boolean);
}

export function getRoutine(id: string): Descriptor | undefined {
  return descModules['../data/routines/' + id + '/descriptor.json'];
}
