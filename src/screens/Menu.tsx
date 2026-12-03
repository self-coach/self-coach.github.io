import { For, Show, createSignal } from 'solid-js';
import { listRoutines } from '../lib/descriptor';
import { nav } from '../lib/router';
import { canPromptInstall, isInstalled, isIOS, promptInstall } from '../lib/install';
import { shareOrCopy, appShareUrl } from '../lib/share';

export default function Menu() {
  const routines = listRoutines();
  const [shared, setShared] = createSignal(false);
  const [installState, setInstallState] = createSignal<'idle' | 'done'>('idle');
  async function share() {
    const r = await shareOrCopy('Self Coach', 'Coach-crafted routines — free, no account', appShareUrl());
    if (r === 'copied') { setShared(true); setTimeout(() => setShared(false), 2500); }
  }
  return (
    <div>
      <h1 class="large-title">Self Coach</h1>
      <p class="dim">Pick a program. Train a little, every week.</p>
      <For each={routines}>
        {(r) => (
          <div
            class="card tappable routine-card"
            style={{ '--accent': r.theme.accent } as any}
            onClick={() => nav('r', r.id)}
          >
            <div class="routine-dot" style={{ background: r.theme.accent, color: '#111' }}>
              {r.name.charAt(0)}
            </div>
            <div>
              <div class="headline">{r.name}</div>
              <div class="caption">{r.tagline}</div>
            </div>
            <div class="chevron">›</div>
          </div>
        )}
      </For>
      <div class="card tappable routine-card" onClick={() => nav('create')} style={{ border: '1px dashed var(--sep)' }}>
        <div class="routine-dot" style={{ background: 'var(--surface2)', color: 'var(--text)' }}>✨</div>
        <div>
          <div class="headline">Create your own routine</div>
          <div class="caption">With your AI assistant — from a video, a blog post, or your own method</div>
        </div>
        <div class="chevron">›</div>
      </div>
      <Show when={!isInstalled() && (canPromptInstall() || isIOS())}>
        <div class="card">
          <div class="headline">Install Self Coach</div>
          <Show when={canPromptInstall()}>
            <p class="caption">One tap — works offline, opens like a native app.</p>
            <button class="btn" onClick={async () => { if (await promptInstall()) setInstallState('done'); }}>
              {installState() === 'done' ? 'Installed ✓' : 'Install app'}
            </button>
          </Show>
          <Show when={!canPromptInstall() && isIOS()}>
            <p class="install-note">Tap <b>Share</b> (the square with an arrow) then <b>Add to Home Screen</b> — works offline, opens like a native app.</p>
          </Show>
        </div>
      </Show>
      <button class="btn ghost" onClick={share}>{shared() ? 'Link copied ✓' : 'Share Self Coach'}</button>
      <p class="footer caption">Self Coach · Apache-2.0 · routines are descriptor-driven content packs</p>
    </div>
  );
}
