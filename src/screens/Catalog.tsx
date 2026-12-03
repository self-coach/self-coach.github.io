import { For, Show, createSignal } from 'solid-js';
import { catalogRoutines } from '../lib/descriptor';
import { addMyRoutine, isMyRoutine } from '../lib/myRoutines';
import { nav } from '../lib/router';
import { t, currentLang } from '../lib/i18n';
import type { Descriptor } from '../lib/types';

export default function Catalog() {
  const [version, setVersion] = createSignal(0);
  const [toast, setToast] = createSignal<string | null>(null);
  let toastTimer: number | undefined;
  const catalog = () => { currentLang(); return catalogRoutines(); };

  function showToast(msg: string) {
    window.clearTimeout(toastTimer);
    setToast(msg);
    toastTimer = window.setTimeout(() => setToast(null), 2500);
  }

  function add(r: Descriptor) {
    addMyRoutine(r.id);
    setVersion(v => v + 1);
    showToast(t('toast.added', { name: r.name }));
  }

  const daysPerWeek = (r: Descriptor) => new Set(r.schedule.slots.flatMap(s => s.days)).size;

  return (
    <div>
      <div class="navbar">
        <button class="back" aria-label={t('common.back')} onClick={() => nav()}>‹ Self Coach</button>
      </div>
      <h1 class="large-title">{t('catalog.title')}</h1>
      <p class="dim">{t('catalog.sub')}</p>

      <For each={catalog()}>
        {(r) => {
          const added = () => { version(); return isMyRoutine(r.id); }; // version() FIRST — no short-circuit
          return (
          <div class="card routine-card" style={{ '--accent': r.theme.accent } as any}>
            <div class="routine-dot" style={{ background: r.theme.accent, color: '#111' }}
              onClick={() => nav('r', r.id)}>{r.name.charAt(0)}</div>
            <div style={{ 'min-width': 0, flex: 1 }} onClick={() => nav('r', r.id)}>
              <div class="headline">{r.name}</div>
              <div class="caption">{r.tagline}</div>
              <div class="card-meta">
                <span class="meta-pill">{t('catalog.meta', { d: daysPerWeek(r), a: r.schedule.sessionMin[0], b: r.schedule.sessionMin[1] })}</span>
              </div>
            </div>
            <Show
              when={!added()}
              fallback={<span class="meta-pill accent" style={{ 'flex-shrink': 0 }}>{t('catalog.added')}</span>}
            >
              <button class="btn" style={{ width: 'auto', margin: 0, padding: '10px 22px', 'flex-shrink': 0 }}
                onClick={() => add(r)}>{t('catalog.add')}</button>
            </Show>
          </div>
          );
        }}
      </For>

      <p class="caption center" style={{ 'margin-top': '18px' }}>{t('catalog.more')}</p>

      <Show when={toast()}>
        <div class="toast" role="status">{toast()}</div>
      </Show>
    </div>
  );
}
