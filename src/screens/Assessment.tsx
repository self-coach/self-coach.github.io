import { For, Show, createSignal, onCleanup } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, saveState, todayISO } from '../lib/store';
import { nav } from '../lib/router';
import { themeVars } from './RoutineHome';

export default function Assessment(props: { id: string }) {
  const r = getRoutine(props.id)!;
  const [running, setRunning] = createSignal(false);
  const [tenths, setTenths] = createSignal(0);
  const [result, setResult] = createSignal<number | null>(null);
  let iv: number | undefined;

  function start() {
    setResult(null);
    setTenths(0);
    setRunning(true);
    iv = window.setInterval(() => setTenths(t => t + 1), 100);
  }
  function stop() {
    window.clearInterval(iv);
    setRunning(false);
    const secs = Math.round(tenths() / 10);
    setResult(secs);
    const st = loadState(r.id);
    const tier = r.assessment.tiers.find(t => secs < t.max) ?? r.assessment.tiers[r.assessment.tiers.length - 1];
    st.level = tier.level;
    st.hangBest = Math.max(st.hangBest ?? 0, secs);
    st.lastRetest = todayISO();
    saveState(r.id, st);
  }
  onCleanup(() => window.clearInterval(iv));

  const tierOf = (secs: number) => r.assessment.tiers.find(t => secs < t.max);

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" onClick={() => nav('r', r.id)}>‹ {r.name}</button>
      </div>
      <h1 class="large-title">{r.assessment.testName} test</h1>

      <Show when={result() === null}>
        <div class="card">
          <For each={r.assessment.instructions}>{(i) => <p class="caption" style={{ margin: '6px 0' }}>• {i}</p>}</For>
        </div>
        <div class={'timer' + (running() ? ' running' : '')}>
          {(tenths() / 10).toFixed(1)}s
        </div>
        <Show when={!running()} fallback={<button class="btn danger" onClick={stop}>Feet down — stop</button>}>
          <button class="btn" onClick={start}>Feet off the ground — start</button>
        </Show>
      </Show>

      <Show when={result() !== null}>
        <div class="big-emoji">💪</div>
        <div class="timer running">{result()}s</div>
        <div class="card center">
          <div class="headline" style={{ color: 'var(--accent)' }}>{tierOf(result()!)?.label}</div>
          <p class="caption">Level {tierOf(result()!)?.level} — your sessions are tuned to this. Retest every {r.assessment.retestWeeks} weeks and watch the clock climb.</p>
        </div>
        <button class="btn" onClick={() => nav('r', r.id)}>Back to program</button>
      </Show>
    </div>
  );
}
