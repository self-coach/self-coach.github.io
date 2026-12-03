import { For, Show, createMemo, createSignal } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, todayISO, todayWeekday, WEEKDAYS } from '../lib/store';
import { nav } from '../lib/router';
import type { Descriptor } from '../lib/types';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function themeVars(r: Descriptor) {
  const t = r.theme;
  return {
    '--bg': t.bg, '--surface': t.surface, '--accent': t.accent,
    '--accent-dim': t.accentDim, '--danger': t.danger,
    '--hint': t.hint ?? t.accent, '--text': t.text, '--text-dim': t.textDim,
  } as any;
}

export function slotsFor(r: Descriptor, st: ReturnType<typeof loadState>) {
  return r.schedule.slots.map((s, i) => ({
    days: st.schedule?.[i]?.days ?? s.days,
    time: st.schedule?.[i]?.time ?? '18:00',
    phases: s.phases,
  }));
}

export default function RoutineHome(props: { id: string }) {
  const r = getRoutine(props.id)!;
  const [st] = createSignal(loadState(r.id));
  const today = todayWeekday();
  const slots = createMemo(() => slotsFor(r, st()));
  const todayPhases = createMemo(() =>
    slots().filter(s => s.days.includes(today)).flatMap(s => s.phases)
  );
  const tier = createMemo(() =>
    st().level === null ? null : r.assessment.tiers.find(t => t.level === st().level)
  );
  const retestDue = createMemo(() => {
    if (!st().lastRetest) return null;
    const due = new Date(st().lastRetest!);
    due.setDate(due.getDate() + r.assessment.retestWeeks * 7);
    const days = Math.ceil((due.getTime() - Date.now()) / 86400000);
    return days;
  });
  const deload = createMemo(() => st().deloadUntil && st().deloadUntil! >= todayISO());
  const phaseName = (pid: string) => r.phases.find(p => p.id === pid)?.name ?? pid;

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" onClick={() => nav()}>‹ Programs</button>
      </div>
      <h1 class="large-title">{r.name}</h1>
      <p class="dim">{r.tagline}</p>

      <Show when={deload()}>
        <div class="card" style={{ border: '1px solid var(--danger)' }}>
          <div class="headline" style={{ color: '#ff6b5e' }}>Deload week</div>
          <p class="caption">{r.safety.deload.note} (until {st().deloadUntil})</p>
        </div>
      </Show>

      <Show
        when={st().level !== null}
        fallback={
          <div class="card">
            <div class="headline">First: the {r.assessment.testName} test</div>
            <p class="caption">60 seconds to find your level. Everything adapts to it.</p>
            <button class="btn" onClick={() => nav('r', r.id, 'assess')}>Take the test</button>
          </div>
        }
      >
        <div class="card">
          <div class="row">
            <div>
              <div class="headline">{tier()?.label}</div>
              <div class="caption">Best hang: {st().hangBest}s · level {st().level}</div>
            </div>
            <div>
              <Show when={retestDue() !== null}>
                <span class={'pill ' + (retestDue()! <= 0 ? 'warn' : 'accent')}>
                  {retestDue()! <= 0 ? 'Retest due!' : 'Retest in ' + retestDue() + 'd'}
                </span>
              </Show>
            </div>
          </div>
          <button class="btn ghost" onClick={() => nav('r', r.id, 'assess')}>Retake the test</button>
        </div>
      </Show>

      <h2 class="title2">Today</h2>
      <Show
        when={todayPhases().length > 0}
        fallback={<div class="card"><div class="headline">Rest day</div><p class="caption">Tendons rebuild on rest days. Sleep well.</p></div>}
      >
        <div class="card">
          <div class="headline">{todayPhases().map(phaseName).join(' + ')}</div>
          <p class="caption">{r.schedule.sessionMin[0]}–{r.schedule.sessionMin[1]} min · {st().completed[todayISO()]?.length ? 'Done today ✓' : 'Not done yet'}</p>
          <button class="btn" onClick={() => nav('r', r.id, 'session', 'today')}>Start session</button>
        </div>
      </Show>

      <h2 class="title2">This week</h2>
      <div class="week">
        <For each={WEEKDAYS}>
          {(d, i) => {
            const daySlots = () => slots().filter(s => s.days.includes(d));
            const marks = () => daySlots().map(s => s.phases.map(p => phaseName(p)[0]).join('')).join('·');
            return (
              <div class={'day' + (d === today ? ' today' : '')}>
                {DAY_LABELS[i()]}
                <span class="mark">{marks() || '·'}</span>
              </div>
            );
          }}
        </For>
      </div>

      <button class="btn secondary" onClick={() => nav('r', r.id, 'schedule')}>Schedule &amp; calendar</button>

      <Show when={r.tips?.length}>
        <h2 class="title2">Coach tips</h2>
        <div class="card">
          <For each={r.tips}>{(t) => <p class="caption" style={{ margin: '6px 0' }}>• {t}</p>}</For>
        </div>
      </Show>
    </div>
  );
}
