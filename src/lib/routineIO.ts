import type { Descriptor } from './types';
import { validateDescriptor } from './validate';
import { upsertCustomRoutine, loadCustomRoutines } from './customRoutines';
import { listRoutines } from './descriptor';

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** Export one routine as pretty JSON. */
export function exportRoutine(d: Descriptor) {
  download(d.id + '.json', JSON.stringify(d, null, 2), 'application/json');
}

/** Export all routines (built-in + imported) as JSONL: one descriptor per line. */
export function exportAllRoutines() {
  const all = listRoutines();
  download('self-coach-routines.jsonl', all.map(d => JSON.stringify(d)).join('\n') + '\n', 'application/x-ndjson');
}

export interface ImportResult {
  added: string[];
  replaced: string[];
  errors: string[];
}

/** Parse .json (object or array) or .jsonl (one descriptor per line), validate, import. */
export async function importRoutinesFile(file: File): Promise<ImportResult> {
  const text = await file.text();
  const res: ImportResult = { added: [], replaced: [], errors: [] };
  let candidates: any[] = [];

  const trimmed = text.trim();
  if (!trimmed) { res.errors.push('file is empty'); return res; }

  try {
    const parsed = JSON.parse(trimmed);
    candidates = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    // JSONL: parse line by line
    const lines = trimmed.split(/\r?\n/).filter(l => l.trim());
    let bad = 0;
    for (const [i, line] of lines.entries()) {
      try { candidates.push(JSON.parse(line)); }
      catch { bad++; res.errors.push('line ' + (i + 1) + ': invalid JSON'); }
    }
    if (!candidates.length && !bad) res.errors.push('no routines found in file');
  }

  for (const c of candidates) {
    const problems = validateDescriptor(c);
    if (problems.length) {
      res.errors.push((c?.id ?? c?.name ?? 'routine') + ': ' + problems.slice(0, 3).join('; ') + (problems.length > 3 ? ' (+' + (problems.length - 3) + ' more)' : ''));
      continue;
    }
    const outcome = upsertCustomRoutine(c as Descriptor);
    (outcome === 'added' ? res.added : res.replaced).push(c.id);
  }
  return res;
}

export function exportableCount(): number {
  return listRoutines().length + loadCustomRoutines().length;
}
