import { For, Show, createSignal } from 'solid-js';
import { listRoutines, isCustomRoutine } from '../lib/descriptor';
import { loadState, computeStreak } from '../lib/store';
import { nav } from '../lib/router';
import { canPromptInstall, isInstalled, isIOS, promptInstall } from '../lib/install';
import { shareOrCopy, appShareUrl, routineShareUrl } from '../lib/share';
import { exportRoutine, exportAllRoutines, importRoutinesFile } from '../lib/routineIO';
import { deleteCustomRoutine } from '../lib/customRoutines';
import type { Descriptor } from '../lib/types';

export default function Menu() {
  const [routines, setRoutines] = createSignal<Descriptor[]>(listRoutines());
  const [toast, setToast] = createSignal<string | null>(null);
  const [sheetFor, setSheetFor] = createSignal<Descriptor | null>(null);
  const [installState, setInstallState] = createSignal<'idle' | 'done'>('idle');
  let fileInput: HTMLInputElement | undefined;
  let toastTimer: number | undefined;

  function showToast(msg: string) {
    window.clearTimeout(toastTimer);
    setToast(msg);
    toastTimer = window.setTimeout(() => setToast(null), 3000);
  }

  async function shareApp() {
    const r = await shareOrCopy('Self Coach', 'Coach-crafted routines — free, no account', appShareUrl());
    if (r === 'copied') showToast('Link copied ✓');
  }

  async function onImportFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const res = await importRoutinesFile(file);
    setRoutines(listRoutines());
    const parts: string[] = [];
    if (res.added.length) parts.push(res.added.length + ' imported ✓');
    if (res.replaced.length) parts.push(res.replaced.length + ' updated');
    if (res.errors.length) parts.push(res.errors.length + ' skipped');
    showToast(parts.join(' · ') || 'Nothing imported');
    if (res.errors.length) console.warn('import errors:', res.errors);
  }

  function cardMeta(r: Descriptor) {
    const st = loadState(r.id);
    const tier = st.level !== null ? r.assessment.tiers.find(t => t.level === st.level) : null;
    const streak = computeStreak(st);
    return { tier, streak, started: st.level !== null };
  }

  return (
    <div>
      <h1 class="large-title">Self Coach</h1>
      <p class="dim">Pick a program. Train a little, every week.</p>

      <div class="section-label">Your programs</div>
      <For each={routines()}>
        {(r) => {
          const meta = () => cardMeta(r);
          return (
            <div class="card tappable routine-card" style={{ '--accent': r.theme.accent } as any}
              onClick={() => nav('r', r.id)}>
              <div class="routine-dot" style={{ background: r.theme.accent, color: '#111' }}>
                {r.name.charAt(0)}
              </div>
              <div style={{ 'min-width': 0 }}>
                <div class="headline">{r.name}</div>
                <Show
                  when={meta().started}
                  fallback={<div class="caption">{r.tagline}</div>}
                >
                  <div class="card-meta">
                    <span class="meta-pill accent">{meta().tier?.label}</span>
                    <Show when={meta().streak > 0}>
                      <span class="meta-pill">🔥 {meta().streak}w</span>
                    </Show>
                  </div>
                </Show>
              </div>
              <button class="card-more" aria-label={'Options for ' + r.name}
                onClick={(e) => { e.stopPropagation(); setSheetFor(r); }}>⋯</button>
            </div>
          );
        }}
      </For>

      <div class="section-label">Add routines</div>
      <div class="card tappable routine-card" onClick={() => nav('create')} style={{ border: '1px dashed var(--sep)' }}>
        <div class="routine-dot" style={{ background: 'var(--surface2)', color: 'var(--text)' }}>✨</div>
        <div>
          <div class="headline">Create with AI</div>
          <div class="caption">From a video, a blog post, or your own method</div>
        </div>
        <div class="chevron">›</div>
      </div>
      <div class="card tappable routine-card" onClick={() => fileInput?.click()} style={{ border: '1px dashed var(--sep)' }}>
        <div class="routine-dot" style={{ background: 'var(--surface2)', color: 'var(--text)' }}>⤓</div>
        <div>
          <div class="headline">Import routines</div>
          <div class="caption">A routine file (.json) or a bundle (.jsonl) — saved on this device</div>
        </div>
        <div class="chevron">›</div>
      </div>
      <input ref={fileInput} type="file" accept=".json,.jsonl,application/json" style={{ display: 'none' }}
        onChange={onImportFile} aria-label="Import routine file" />

      <Show when={!isInstalled() && (canPromptInstall() || isIOS())}>
        <>
          <div class="section-label">Get the app</div>
          <div class="card">
            <Show when={canPromptInstall()}>
              <p class="caption">One tap — works offline, opens like a native app.</p>
              <button class="btn" onClick={async () => { if (await promptInstall()) setInstallState('done'); }}>
                {installState() === 'done' ? 'Installed ✓' : 'Install Self Coach'}
              </button>
            </Show>
            <Show when={!canPromptInstall() && isIOS()}>
              <p class="install-note">Tap <b>Share</b> (the square with an arrow) then <b>Add to Home Screen</b> — works offline, opens like a native app.</p>
            </Show>
          </div>
        </>
      </Show>

      <div class="section-label">More</div>
      <div class="card" style={{ padding: '4px 18px' }}>
        <button class="sheet-btn" style={{ 'text-align': 'left', padding: '14px 0' }} onClick={shareApp}>
          Share Self Coach
        </button>
        <button class="sheet-btn" style={{ 'text-align': 'left', padding: '14px 0' }}
          onClick={() => { exportAllRoutines(); showToast('All routines exported (.jsonl) ✓'); }}>
          Export all routines (.jsonl)
        </button>
      </div>

      <p class="footer caption">Self Coach · Apache-2.0 · routines are descriptor-driven content packs</p>

      <Show when={sheetFor()}>
        {(r) => (
          <>
            <div class="sheet-overlay" onClick={() => setSheetFor(null)} />
            <div class="sheet" role="dialog" aria-label={'Options for ' + r().name}>
              <div class="sheet-group">
                <div class="sheet-title">{r().name}</div>
                <button class="sheet-btn" onClick={async () => {
                  const res = await shareOrCopy(r().name + ' — Self Coach', r().tagline, routineShareUrl(r().id));
                  setSheetFor(null);
                  if (res === 'copied') showToast('Link copied ✓');
                }}>Share</button>
                <button class="sheet-btn" onClick={() => {
                  exportRoutine(r());
                  setSheetFor(null);
                  showToast('Exported ' + r().id + '.json ✓');
                }}>Export (.json)</button>
                <Show when={isCustomRoutine(r().id)}>
                  <button class="sheet-btn danger" onClick={() => {
                    deleteCustomRoutine(r().id);
                    setRoutines(listRoutines());
                    setSheetFor(null);
                    showToast('Deleted ' + r().name);
                  }}>Delete from this device</button>
                </Show>
              </div>
              <div class="sheet-group">
                <button class="sheet-btn" onClick={() => setSheetFor(null)}>Cancel</button>
              </div>
            </div>
          </>
        )}
      </Show>

      <Show when={toast()}>
        <div class="toast" role="status">{toast()}</div>
      </Show>
    </div>
  );
}
