import { For } from 'solid-js';
import { listRoutines } from '../lib/descriptor';
import { nav } from '../lib/router';

export default function Menu() {
  const routines = listRoutines();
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
      <p class="footer caption">Self Coach · Apache-2.0 · routines are descriptor-driven content packs</p>
    </div>
  );
}
