import { For, Show, createSignal } from 'solid-js';
import { listRoutines, isCustomRoutine } from '../lib/descriptor';
import { loadState, computeStreak, resetState } from '../lib/store';
import { nav } from '../lib/router';
import { canPromptInstall, isInstalled, isIOS, promptInstall } from '../lib/install';
import { shareOrCopy, appShareUrl, routineShareUrl } from '../lib/share';
import { exportRoutine, exportAllRoutines, importRoutinesFile } from '../lib/routineIO';
import { deleteCustomRoutine } from '../lib/customRoutines';
import { isMyRoutine, removeMyRoutine } from '../lib/myRoutines';
import { t, langPref, setLang, currentLang } from '../lib/i18n';
import type { Descriptor } from '../lib/types';

export default function Menu() {
  const [refresh, setRefresh] = createSignal(0);
  const routines = () => { currentLang(); refresh(); return listRoutines(); };
  const [toast, setToast] = createSignal<string | null>(null);
  const [sheetFor, setSheetFor] = createSignal<Descriptor | null>(null);
  const [confirmReset, setConfirmReset] = createSignal(false);
  const [version, setVersion] = createSignal(0);
  const [installState, setInstallState] = createSignal<'idle' | 'done'>('idle');
  let fileInput: HTMLInputElement | undefined;
  let toastTimer: number | undefined;

  function showToast(msg: string) {
    window.clearTimeout(toastTimer);
    setToast(msg);
    toastTimer = window.setTimeout(() => setToast(null), 3000);
  }

  async function shareApp() {
    const r = await shareOrCopy('Self Coach', t('app.tagline'), appShareUrl());
    if (r === 'copied') showToast(t('toast.copied'));
  }

  async function onImportFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const res = await importRoutinesFile(file);
    setRefresh(v => v + 1);
    const parts: string[] = [];
    if (res.added.length) parts.push(t('toast.imported', { n: res.added.length }));
    if (res.replaced.length) parts.push(t('toast.updated', { n: res.replaced.length }));
    if (res.errors.length) parts.push(t('toast.skipped', { n: res.errors.length }));
    showToast(parts.join(' · ') || t('toast.nothing'));
    if (res.errors.length) console.warn('import errors:', res.errors);
  }

  function cardMeta(r: Descriptor) {
    version(); // re-read state after reset
    const st = loadState(r.id);
    const tier = st.level !== null ? r.assessment.tiers.find(x => x.level === st.level) : null;
    return { tier, streak: computeStreak(st), started: st.level !== null };
  }

  const LANGS = [
    { id: 'auto' as const, label: () => t('menu.langAuto') },
    { id: 'en' as const, label: () => 'EN' },
    { id: 'fr' as const, label: () => 'FR' },
  ];

  return (
    <div>
      <h1 class="large-title">Self Coach</h1>
      <p class="dim">{t('app.tagline')}</p>

      <div class="section-label">{t('menu.programs')}</div>
      <Show when={routines().length === 0}>
        <div class="card hero">
          <div class="headline">{t('menu.emptyTitle')}</div>
          <p class="caption">{t('menu.emptySub')}</p>
          <button class="btn" onClick={() => nav('catalog')}>{t('menu.emptyCta')}</button>
        </div>
      </Show>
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
                <Show when={meta().started}
                  fallback={<div class="caption">{r.tagline}</div>}>
                  <div class="card-meta">
                    <span class="meta-pill accent">{meta().tier?.label}</span>
                    <Show when={meta().streak > 0}>
                      <span class="meta-pill">{t('home.streakWeeks', { n: meta().streak })}</span>
                    </Show>
                  </div>
                </Show>
              </div>
              <button class="card-more" aria-label={r.name}
                onClick={(e) => { e.stopPropagation(); setConfirmReset(false); setSheetFor(r); }}>⋯</button>
            </div>
          );
        }}
      </For>

      <div class="section-label">{t('menu.add')}</div>
      <div class="card tappable routine-card" onClick={() => nav('catalog')} style={{ border: '1px dashed var(--sep)' }}>
        <div class="routine-dot" style={{ background: 'var(--surface2)', color: 'var(--text)' }}>▦</div>
        <div>
          <div class="headline">{t('menu.browseCatalog')}</div>
          <div class="caption">{t('menu.browseCatalogSub')}</div>
        </div>
        <div class="chevron">›</div>
      </div>
      <div class="card tappable routine-card" onClick={() => nav('create')} style={{ border: '1px dashed var(--sep)' }}>
        <div class="routine-dot" style={{ background: 'var(--surface2)', color: 'var(--text)' }}>✨</div>
        <div>
          <div class="headline">{t('menu.createAi')}</div>
          <div class="caption">{t('menu.createAiSub')}</div>
        </div>
        <div class="chevron">›</div>
      </div>
      <div class="card tappable routine-card" onClick={() => fileInput?.click()} style={{ border: '1px dashed var(--sep)' }}>
        <div class="routine-dot" style={{ background: 'var(--surface2)', color: 'var(--text)' }}>⤓</div>
        <div>
          <div class="headline">{t('menu.import')}</div>
          <div class="caption">{t('menu.importSub')}</div>
        </div>
        <div class="chevron">›</div>
      </div>
      <input ref={fileInput} type="file" accept=".json,.jsonl,application/json" style={{ display: 'none' }}
        onChange={onImportFile} aria-label={t('menu.import')} />

      <Show when={!isInstalled() && (canPromptInstall() || isIOS())}>
        <>
          <div class="section-label">{t('install.title')}</div>
          <div class="card">
            <Show when={canPromptInstall()}>
              <p class="caption">{t('install.oneTap')}</p>
              <button class="btn" onClick={async () => { if (await promptInstall()) setInstallState('done'); }}>
                {installState() === 'done' ? t('install.done') : t('install.btn')}
              </button>
            </Show>
            <Show when={!canPromptInstall() && isIOS()}>
              <p class="install-note">{t('install.ios')}</p>
            </Show>
          </div>
        </>
      </Show>

      <div class="section-label">{t('menu.more')}</div>
      <div class="card" style={{ padding: '4px 18px' }}>
        <div class="row" style={{ 'border-bottom': '1px solid var(--sep)' }}>
          <span>{t('menu.language')}</span>
          <div class="chips" style={{ margin: 0 }}>
            <For each={LANGS}>
              {(l) => (
                <button class={'chip' + (langPref() === l.id ? ' selected' : '')}
                  style={{ padding: '6px 14px', 'font-size': '14px' }}
                  onClick={() => setLang(l.id)}>{l.label()}</button>
              )}
            </For>
          </div>
        </div>
        <button class="sheet-btn" style={{ 'text-align': 'left', padding: '14px 0' }} onClick={shareApp}>
          {t('menu.share')}
        </button>
        <button class="sheet-btn" style={{ 'text-align': 'left', padding: '14px 0' }}
          onClick={() => { exportAllRoutines(); showToast(t('toast.exportedAll')); }}>
          {t('menu.exportAll')}
        </button>
      </div>

      <p class="footer caption">{t('menu.footer')}</p>

      <Show when={sheetFor()}>
        {(r) => (
          <>
            <div class="sheet-overlay" onClick={() => setSheetFor(null)} />
            <div class="sheet" role="dialog" aria-label={r().name}>
              <Show when={confirmReset()} fallback={<>
              <div class="sheet-group">
                <div class="sheet-title">{r().name}</div>
                <button class="sheet-btn" onClick={async () => {
                  const res = await shareOrCopy(r().name + ' — Self Coach', r().tagline, routineShareUrl(r().id));
                  setSheetFor(null);
                  if (res === 'copied') showToast(t('toast.copied'));
                }}>{t('sheet.share')}</button>
                <button class="sheet-btn" onClick={() => {
                  exportRoutine(r());
                  setSheetFor(null);
                  showToast(t('toast.exported', { id: r().id }));
                }}>{t('sheet.export')}</button>
                <button class="sheet-btn danger" onClick={() => setConfirmReset(true)}>{t('sheet.reset')}</button>
                <Show when={isCustomRoutine(r().id)} fallback={
                  <button class="sheet-btn danger" onClick={() => {
                    removeMyRoutine(r().id);
                    setRefresh(v => v + 1);
                    setVersion(v => v + 1);
                    setSheetFor(null);
                    showToast(t('toast.removed'));
                  }}>{t('sheet.remove')}</button>
                }>
                  <button class="sheet-btn danger" onClick={() => {
                    deleteCustomRoutine(r().id);
                    setRefresh(v => v + 1);
                    setSheetFor(null);
                    showToast(t('toast.deleted', { name: r().name }));
                  }}>{t('sheet.delete')}</button>
                </Show>
              </div>
              <div class="sheet-group">
                <button class="sheet-btn" onClick={() => setSheetFor(null)}>{t('sheet.cancel')}</button>
              </div>
              </>}>
              <div class="sheet-group">
                <div class="sheet-title">{t('sheet.resetTitle', { name: r().name })}</div>
                <div class="sheet-title" style={{ 'padding-top': 0 }}>{t('sheet.resetWarn')}</div>
                <button class="sheet-btn danger" style={{ 'font-weight': '700' }} onClick={() => {
                  resetState(r().id);
                  setVersion(v => v + 1);
                  setSheetFor(null);
                  setConfirmReset(false);
                  showToast(t('toast.reset'));
                }}>{t('sheet.resetBtn')}</button>
              </div>
              <div class="sheet-group">
                <button class="sheet-btn" onClick={() => setConfirmReset(false)}>{t('sheet.cancel')}</button>
              </div>
              </Show>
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
