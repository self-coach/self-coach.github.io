#!/usr/bin/env node
// Zero-dependency validator for Self Coach routine packs.
// Runs in CI on every PR and locally via `npm run validate`.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'src/data/routines');
const animDir = join(root, 'src/assets/exercises');
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

let errors = [];
let checked = 0;
const err = (file, msg) => errors.push(file + ': ' + msg);

function isHex(v) { return typeof v === 'string' && HEX.test(v); }
function isStr(v) { return typeof v === 'string' && v.length > 0; }
function isNum(v) { return typeof v === 'number' && Number.isFinite(v); }
function isRange(v) { return Array.isArray(v) && v.length === 2 && v.every(isNum) && v[0] <= v[1]; }

const icons = JSON.parse(readFileSync(join(root, 'src/data/icons.json'), 'utf8')).icons;
const ICON_NAMES = Object.keys(icons);
const GLYPHS = ['dead-hang', 'pushup-hold', 'wall-press', 'eccentric', 'pogo-hop', 'rest'];
const SAFE_IMAGE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;
const MAX_IMAGE_B64 = 280000;

const manifest = JSON.parse(readFileSync(join(dataDir, 'manifest.json'), 'utf8'));
if (!Array.isArray(manifest)) err('manifest.json', 'must be an array');
const orders = new Set();
for (const m of manifest) {
  if (!KEBAB.test(m.id ?? '')) err('manifest.json', 'bad id: ' + JSON.stringify(m.id));
  if (!Number.isInteger(m.order)) err('manifest.json', m.id + ': order must be an integer');
  if (orders.has(m.order)) err('manifest.json', 'duplicate order ' + m.order);
  orders.add(m.order);
  if (!existsSync(join(dataDir, m.id, 'descriptor.json')))
    err('manifest.json', m.id + ': missing src/data/routines/' + m.id + '/descriptor.json');
}

for (const m of manifest) {
  const file = 'routines/' + m.id + '/descriptor.json';
  const p = join(dataDir, m.id, 'descriptor.json');
  if (!existsSync(p)) continue;
  checked++;
  let d;
  try { d = JSON.parse(readFileSync(p, 'utf8')); }
  catch (e) { err(file, 'invalid JSON: ' + e.message); continue; }

  if (d.id !== m.id) err(file, 'id "' + d.id + '" must equal folder/manifest id "' + m.id + '"');
  if (!Number.isInteger(d.version)) err(file, 'version must be an integer');
  if (!isStr(d.name)) err(file, 'name required');
  if (d.icon !== undefined && !ICON_NAMES.includes(d.icon)) err(file, 'icon must be a catalog icon name (see src/data/icons.json)');
  if (!isStr(d.tagline) || d.tagline.length > 80) err(file, 'tagline required (<= 80 chars)');

  const t = d.theme ?? {};
  for (const k of ['bg', 'surface', 'accent', 'accentDim', 'danger', 'text', 'textDim'])
    if (!isHex(t[k])) err(file, 'theme.' + k + ' must be #rrggbb hex');
  if (t.hint !== undefined && !isHex(t.hint)) err(file, 'theme.hint must be #rrggbb hex');

  const a = d.assessment ?? {};
  if (!isStr(a.test) || !KEBAB.test(a.test)) err(file, 'assessment.test must be kebab-case');
  if (!isStr(a.testName)) err(file, 'assessment.testName required');
  if (!Array.isArray(a.instructions) || a.instructions.length < 1) err(file, 'assessment.instructions needs >= 1 line');
  if (!Number.isInteger(a.retestWeeks) || a.retestWeeks < 1) err(file, 'assessment.retestWeeks must be a positive int');
  if (a.mode !== undefined && !['timer', 'manual'].includes(a.mode)) err(file, 'assessment.mode must be timer or manual');
  if (a.unit !== undefined && !isStr(a.unit)) err(file, 'assessment.unit must be a string');
  if (!Array.isArray(a.tiers) || a.tiers.length < 2) err(file, 'assessment.tiers needs >= 2 tiers');
  else {
    let prev = -Infinity;
    a.tiers.forEach((tier, i) => {
      if (!isNum(tier.max)) err(file, 'tiers[' + i + '].max must be a number');
      if (tier.max <= prev) err(file, 'tiers must be ascending by max');
      prev = tier.max;
      if (!isStr(tier.label)) err(file, 'tiers[' + i + '].label required');
      if (!Number.isInteger(tier.level)) err(file, 'tiers[' + i + '].level must be an int');
    });
  }

  const phaseIds = new Set();
  for (const [pi, ph] of (d.phases ?? []).entries()) {
    if (!KEBAB.test(ph.id ?? '')) err(file, 'phases[' + pi + '].id must be kebab-case');
    if (phaseIds.has(ph.id)) err(file, 'duplicate phase id ' + ph.id);
    phaseIds.add(ph.id);
    if (!isStr(ph.name)) err(file, 'phase ' + ph.id + ': name required');
    if (!Array.isArray(ph.exercises) || ph.exercises.length < 1) err(file, 'phase ' + ph.id + ': needs >= 1 exercise');
    for (const [ei, ex] of (ph.exercises ?? []).entries()) {
      const at = 'exercise ' + (ex.id ?? pi + '.' + ei);
      if (!KEBAB.test(ex.id ?? '')) err(file, at + ': id must be kebab-case');
      if (!isStr(ex.name)) err(file, at + ': name required');
      if (!Array.isArray(ex.cues) || ex.cues.length < 1) err(file, at + ': needs >= 1 cue');
      const dose = ex.dose ?? {};
      if (dose.type === 'time') {
        if (!isRange(dose.sec) && !(Array.isArray(dose.pace) && dose.pace.length)) err(file, at + ': dose needs sec [lo,hi] or a pace');
        if (dose.sec !== undefined && !isRange(dose.sec)) err(file, at + ': dose.sec must be [lo,hi]');
        if (!(isNum(dose.rounds) || isRange(dose.rounds))) err(file, at + ': dose.rounds must be n or [lo,hi]');
        if (dose.pace !== undefined) {
          if (!Array.isArray(dose.pace) || !dose.pace.length) err(file, at + ': dose.pace must be a non-empty array');
          else for (const p of dose.pace)
            if (!isStr(p.label) || !isNum(p.sec) || p.sec <= 0) err(file, at + ': pace entries need label + sec > 0');
        }
      } else if (dose.type === 'reps') {
        if (!isNum(dose.sets)) err(file, at + ': dose.sets required');
        if (!isRange(dose.reps)) err(file, at + ': dose.reps must be [lo,hi]');
      } else err(file, at + ': dose.type must be "time" or "reps"');
      if (ex.animation && ex.image) err(file, at + ': use either animation or image, not both');
      if (ex.animation) {
        if (ex.animation.startsWith('icon:')) {
          if (!ICON_NAMES.includes(ex.animation.slice(5)))
            err(file, at + ': unknown icon "' + ex.animation + '" — see src/data/icons.json');
        } else if (GLYPHS.includes(ex.animation)) {
          // built-in premium glyph, fine
        } else if (!KEBAB.test(ex.animation)) {
          err(file, at + ': animation name must be kebab-case, icon:<name>, or a glyph');
        } else if (!existsSync(join(animDir, ex.animation + '.svg'))) {
          err(file, at + ': missing src/assets/exercises/' + ex.animation + '.svg');
        }
      }
      if (ex.image) {
        if (typeof ex.image !== 'string' || !SAFE_IMAGE.test(ex.image))
          err(file, at + ': image must be data:image/(png|jpeg|webp|gif);base64 (no SVG data URIs)');
        else if (ex.image.length > MAX_IMAGE_B64)
          err(file, at + ': image too large (max ~200KB decoded)');
      }
    }
  }
  if (phaseIds.size === 0) err(file, 'needs >= 1 phase');

  const s = d.schedule ?? {};
  if (!Array.isArray(s.slots) || s.slots.length < 1) err(file, 'schedule.slots needs >= 1 slot');
  else for (const [si, slot] of s.slots.entries()) {
    if (!Array.isArray(slot.days) || slot.days.some(dd => !WEEKDAYS.includes(dd)))
      err(file, 'slots[' + si + '].days must use ' + WEEKDAYS.join('/'));
    if (!Array.isArray(slot.phases) || slot.phases.some(pid => !phaseIds.has(pid)))
      err(file, 'slots[' + si + '].phases must reference declared phase ids');
  }
  if (!isRange(s.sessionMin)) err(file, 'schedule.sessionMin must be [lo,hi]');

  const sf = d.safety ?? {};
  if (!Array.isArray(sf.checkIn) || sf.checkIn.length < 1) err(file, 'safety.checkIn needs >= 1 option');
  else for (const [ci, c] of sf.checkIn.entries())
    if (!isStr(c.id) || !isStr(c.label) || !['ok', 'warn', 'stop'].includes(c.tone))
      err(file, 'safety.checkIn[' + ci + '] needs id, label, tone in ok/warn/stop');
  if (!isNum(sf.deload?.weeks) || !isStr(sf.deload?.note)) err(file, 'safety.deload needs weeks + note');
}

if (errors.length) {
  console.error('x ' + errors.length + ' problem(s) in routine packs:\n');
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('ok ' + checked + ' routine pack(s) valid');
