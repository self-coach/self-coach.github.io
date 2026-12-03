import type { Descriptor, RoutineMeta } from './types';
import { loadCustomRoutines, isCustomRoutine as isCustom } from './customRoutines';
import { loadMyRoutines } from './myRoutines';
import { currentLang } from './i18n';

const descModules = import.meta.glob('../data/routines/*/descriptor.json', { eager: true, import: 'default' }) as Record<string, Descriptor>;
import manifestJson from '../data/routines/manifest.json';

const manifest = manifestJson as RoutineMeta[];

/** Apply the current language's content overrides (i18n block) onto a copy. */
export function localize(d: Descriptor): Descriptor {
  const o = d.i18n?.[currentLang()];
  if (!o) return d;
  const c: Descriptor = JSON.parse(JSON.stringify(d));
  if (o.name) c.name = o.name;
  if (o.tagline) c.tagline = o.tagline;
  if (o.assessment) {
    const a = o.assessment;
    if (a.testName) c.assessment.testName = a.testName;
    if (a.instructions) c.assessment.instructions = a.instructions;
    if (a.startLabel) c.assessment.startLabel = a.startLabel;
    if (a.stopLabel) c.assessment.stopLabel = a.stopLabel;
    if (a.tiers) c.assessment.tiers = c.assessment.tiers.map((t, i) => ({ ...t, label: a.tiers![i] ?? t.label }));
  }
  if (o.phases) for (const ph of c.phases) {
    const po = o.phases[ph.id];
    if (!po) continue;
    if (po.name) ph.name = po.name;
    if (po.blurb) ph.blurb = po.blurb;
    if (po.exercises) for (const ex of ph.exercises) {
      const eo = po.exercises[ex.id];
      if (!eo) continue;
      if (eo.name) ex.name = eo.name;
      if (eo.alt) ex.alt = eo.alt;
      if (eo.cues) ex.cues = eo.cues;
      if (eo.ladder) ex.ladder = eo.ladder;
      if (eo.variants) ex.variants = eo.variants;
      if (eo.pace && ex.dose.pace) ex.dose.pace = ex.dose.pace.map((p, i) => ({ ...p, label: eo.pace![i] ?? p.label }));
    }
  }
  if (o.safety) {
    if (o.safety.checkIn) c.safety.checkIn = c.safety.checkIn.map(ci => ({ ...ci, label: o.safety!.checkIn![ci.id] ?? ci.label }));
    if (o.safety.deloadNote) c.safety.deload.note = o.safety.deloadNote;
  }
  if (o.tips) c.tips = o.tips;
  return c;
}

/** All routines shipped with the app (the catalog), localized, in manifest order. */
export function catalogRoutines(): Descriptor[] {
  return manifest
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(m => descModules['../data/routines/' + m.id + '/descriptor.json'])
    .filter(Boolean)
    .map(localize);
}

/** The user's library: catalog routines they added + imported custom ones. */
export function listRoutines(): Descriptor[] {
  const mine = new Set(loadMyRoutines());
  const added = catalogRoutines().filter(d => mine.has(d.id));
  const addedIds = new Set(added.map(d => d.id));
  const custom = loadCustomRoutines().filter(d => !addedIds.has(d.id)).map(localize);
  return [...added, ...custom];
}

export function getRoutine(id: string): Descriptor | undefined {
  const bundled = descModules['../data/routines/' + id + '/descriptor.json'];
  if (bundled) return localize(bundled);
  const custom = loadCustomRoutines().find(d => d.id === id);
  return custom ? localize(custom) : undefined;
}

export const isCustomRoutine = isCustom;
