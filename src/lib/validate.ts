import type { Descriptor } from './types';
import iconsData from '../data/icons.json';

export const ANIMATIONS = ['dead-hang', 'pushup-hold', 'wall-press', 'eccentric', 'pogo-hop', 'rest'];
export const ICON_NAMES = Object.keys((iconsData as { icons: Record<string, string> }).icons);
const SAFE_IMAGE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;
export const MAX_IMAGE_B64 = 280_000; // ~200KB decoded
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const isStr = (v: any) => typeof v === 'string' && v.length > 0;
const isNum = (v: any) => typeof v === 'number' && Number.isFinite(v);
const isRange = (v: any) => Array.isArray(v) && v.length === 2 && v.every(isNum) && v[0] <= v[1];

/** Client-side descriptor validation (mirrors scripts/validate-routines.mjs).
 *  Returns a list of human-readable problems; empty = valid. */
export function validateDescriptor(d: any): string[] {
  const e: string[] = [];
  if (typeof d !== 'object' || d === null) return ['not an object'];
  if (!KEBAB.test(d.id ?? '')) e.push('id must be kebab-case');
  if (!Number.isInteger(d.version)) e.push('version must be an integer');
  if (!isStr(d.name)) e.push('name required');
  if (d.icon !== undefined && !ICON_NAMES.includes(d.icon)) e.push('icon must be a catalog icon name (see src/data/icons.json)');
  if (!isStr(d.tagline) || d.tagline.length > 80) e.push('tagline required (<= 80 chars)');

  const t = d.theme ?? {};
  for (const k of ['bg', 'surface', 'accent', 'accentDim', 'danger', 'text', 'textDim'])
    if (!HEX.test(t[k] ?? '')) e.push('theme.' + k + ' must be #rrggbb');
  if (t.hint !== undefined && !HEX.test(t.hint)) e.push('theme.hint must be #rrggbb');

  const a = d.assessment ?? {};
  if (!isStr(a.test) || !KEBAB.test(a.test)) e.push('assessment.test must be kebab-case');
  if (!isStr(a.testName)) e.push('assessment.testName required');
  if (!Array.isArray(a.instructions) || !a.instructions.length) e.push('assessment.instructions needs >= 1 line');
  if (!Number.isInteger(a.retestWeeks) || a.retestWeeks < 1) e.push('assessment.retestWeeks must be a positive int');
  if (a.mode !== undefined && !['timer', 'manual'].includes(a.mode)) e.push('assessment.mode must be timer or manual');
  if (a.unit !== undefined && !isStr(a.unit)) e.push('assessment.unit must be a string');
  if (!Array.isArray(a.tiers) || a.tiers.length < 2) e.push('assessment.tiers needs >= 2 tiers');
  else {
    let prev = -Infinity;
    for (const [i, tier] of a.tiers.entries()) {
      if (!isNum(tier.max) || tier.max <= prev) e.push('tiers must be ascending by max');
      prev = tier.max;
      if (!isStr(tier.label)) e.push('tiers[' + i + '].label required');
      if (!Number.isInteger(tier.level)) e.push('tiers[' + i + '].level must be an int');
    }
  }

  const phaseIds = new Set<string>();
  if (!Array.isArray(d.phases) || !d.phases.length) e.push('needs >= 1 phase');
  for (const [pi, ph] of (d.phases ?? []).entries()) {
    if (!KEBAB.test(ph.id ?? '')) e.push('phases[' + pi + '].id must be kebab-case');
    phaseIds.add(ph.id);
    if (!isStr(ph.name)) e.push('phase ' + ph.id + ': name required');
    if (!Array.isArray(ph.exercises) || !ph.exercises.length) e.push('phase ' + ph.id + ': needs >= 1 exercise');
    for (const ex of ph.exercises ?? []) {
      const at = 'exercise ' + (ex.id ?? '?');
      if (!KEBAB.test(ex.id ?? '')) e.push(at + ': id must be kebab-case');
      if (!isStr(ex.name)) e.push(at + ': name required');
      if (!Array.isArray(ex.cues) || !ex.cues.length) e.push(at + ': needs >= 1 cue');
      const dose = ex.dose ?? {};
      if (dose.type === 'time') {
        if (!isRange(dose.sec) && !(Array.isArray(dose.pace) && dose.pace.length)) e.push(at + ': dose needs sec [lo,hi] or a pace');
        if (dose.sec !== undefined && !isRange(dose.sec)) e.push(at + ': dose.sec must be [lo,hi]');
        if (!(isNum(dose.rounds) || isRange(dose.rounds))) e.push(at + ': dose.rounds invalid');
        if (dose.pace !== undefined) {
          if (!Array.isArray(dose.pace) || !dose.pace.length) e.push(at + ': dose.pace must be a non-empty array');
          else for (const p of dose.pace)
            if (!isStr(p.label) || !isNum(p.sec) || p.sec <= 0) e.push(at + ': pace entries need label + sec > 0');
        }
      } else if (dose.type === 'reps') {
        if (!isNum(dose.sets)) e.push(at + ': dose.sets required');
        if (!isRange(dose.reps)) e.push(at + ': dose.reps must be [lo,hi]');
      } else e.push(at + ': dose.type must be time or reps');
      if (ex.animation && ex.image) e.push(at + ': use either animation or image, not both');
      if (ex.animation) {
        if (ex.animation.startsWith('icon:')) {
          if (!ICON_NAMES.includes(ex.animation.slice(5)))
            e.push(at + ': unknown icon "' + ex.animation + '" — see src/data/icons.json for the catalog');
        } else if (!ANIMATIONS.includes(ex.animation))
          e.push(at + ': unknown animation "' + ex.animation + '" (glyphs: ' + ANIMATIONS.join(', ') + ', or icon:<name>)');
      }
      if (ex.image) {
        if (typeof ex.image !== 'string' || !SAFE_IMAGE.test(ex.image))
          e.push(at + ': image must be a data:image/(png|jpeg|webp|gif);base64 URI — SVG data URIs are not allowed');
        else if (ex.image.length > MAX_IMAGE_B64)
          e.push(at + ': image too large (' + Math.round(ex.image.length / 1024) + 'KB base64, max ~' + Math.round(MAX_IMAGE_B64 / 1024) + 'KB)');
      }
    }
  }

  const s = d.schedule ?? {};
  if (!Array.isArray(s.slots) || !s.slots.length) e.push('schedule.slots needs >= 1 slot');
  for (const [si, slot] of (s.slots ?? []).entries()) {
    if (!Array.isArray(slot.days) || slot.days.some((dd: string) => !WEEKDAYS.includes(dd)))
      e.push('slots[' + si + '].days invalid');
    if (!Array.isArray(slot.phases) || slot.phases.some((p: string) => !phaseIds.has(p)))
      e.push('slots[' + si + '].phases must reference declared phases');
  }
  if (!isRange(s.sessionMin)) e.push('schedule.sessionMin must be [lo,hi]');

  const sf = d.safety ?? {};
  if (!Array.isArray(sf.checkIn) || !sf.checkIn.length) e.push('safety.checkIn needs >= 1 option');
  for (const c of sf.checkIn ?? [])
    if (!isStr(c.id) || !isStr(c.label) || !['ok', 'warn', 'stop'].includes(c.tone))
      e.push('safety.checkIn entries need id, label, tone in ok/warn/stop');
  if (!isNum(sf.deload?.weeks) || !isStr(sf.deload?.note)) e.push('safety.deload needs weeks + note');
  return e;
}

export function isValidDescriptor(d: any): d is Descriptor {
  return validateDescriptor(d).length === 0;
}
