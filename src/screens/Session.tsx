import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, saveState, todayISO, todayWeekday } from '../lib/store';
import { nav } from '../lib/router';
import { themeVars, slotsFor } from './RoutineHome';
import Anim from './Anim';
import type { Descriptor, Exercise } from '../lib/types';

interface Step { phaseId: string; phaseName: string; ex: Exercise; }

function doseText(ex: Exercise, deload: boolean, level: number): string {
  const d = ex.dose;
  if (d.type === 'time') {
    let [lo, hi] = d.sec!;
    let secs = Math.round(lo + (hi - lo) * Math.min(level, 3) / 3);
    let rounds = Array.isArray(d.rounds) ? d.rounds[0] : (d.rounds ?? 3);
    if (deload) { secs = Math.max(10, Math.round(secs / 2)); rounds = Math.max(1, rounds - 1); }
    return secs + 's × ' + rounds + ' rounds';
  }
  let sets = d.sets ?? 3;
  let reps = d.reps ? d.reps[0] : 5;
  if (deload) sets = Math.max(2, sets - 1);
  return sets + ' × ' + reps + (d.downSec ? ' · ' + d.downSec + 's down' : '');
}

export function stepsForToday(r: Descriptor, deload: boolean): Step[] {
  const st = loadState(r.id);
  const today = todayWeekday();
  const phaseIds = slotsFor(r, st).filter(s => s.days.includes(today)).flatMap(s => s.phases);
  const seen = new Set<string>();
  const steps: Step[] = [];
  for (const pid of phaseIds) {
    if (seen.has(pid)) continue;
    seen.add(pid);
    const ph = r.phases.find(p => p.id === pid);
    if (!ph) continue;
    for (const ex of ph.exercises) steps.push({ phaseId: pid, phaseName: ph.name, ex });
  }
  return steps;
}

export default function Session(props: { id: string; day: string }) {
  const r = getRoutine(props.id)!;
  const st0 = loadState(r.id);
  const deload = !!(st0.deloadUntil && st0.deloadUntil >= todayISO());
  const level = st0.level ?? 0;
  const steps = stepsForToday(r, deload);

  const [idx, setIdx] = createSignal(0);
  const [round, setRound] = createSignal(0);
  const [mode, setMode] = createSignal<'work' | 'rest' | 'checkin' | 'done'>('work');
  const [remaining, setRemaining] = createSignal(0);
  const [running, setRunning] = createSignal(false);
  const [repsDone, setRepsDone] = createSignal(0);
  const [setsDone, setSetsDone] = createSignal(0);
  const [checkedIn, setCheckedIn] = createSignal<string | null>(null);
  let iv: number | undefined;

  const step = createMemo(() => steps[idx()]);
  const levelFor = (ex: Exercise) => level;
  const isDeloaded = deload;

  function workSecs(ex: Exercise) {
    const [lo, hi] = ex.dose.sec!;
    let s = Math.round(lo + (hi - lo) * Math.min(levelFor(ex), 3) / 3);
    if (isDeloaded) s = Math.max(10, Math.round(s / 2));
    return s;
  }
  function totalRounds(ex: Exercise) {
    const d = ex.dose;
    let n = d.type === 'time' ? (Array.isArray(d.rounds) ? d.rounds[0] : (d.rounds ?? 3)) : (d.sets ?? 3);
    if (isDeloaded) n = Math.max(d.type === 'time' ? 1 : 2, n - 1);
    return n;
  }

  function clear() { window.clearInterval(iv); setRunning(false); }

  function startTimer(secs: number, onEnd: () => void) {
    clear();
    setRemaining(secs);
    setRunning(true);
    iv = window.setInterval(() => {
      setRemaining(v => {
        if (v <= 1) { clear(); onEnd(); return 0; }
        return v - 1;
      });
    }, 1000);
  }

  function beginWork() {
    const s = step();
    if (s.ex.dose.type === 'time') startTimer(workSecs(s.ex), endWorkRound);
  }

  function endWorkRound() {
    const s = step();
    const total = totalRounds(s.ex);
    if (round() + 1 >= total) { nextExercise(); return; }
    setRound(round() + 1);
    setMode('rest');
    startTimer(s.ex.dose.restSec ?? 45, () => { setMode('work'); });
  }

  function repSetDone() {
    const s = step();
    const total = totalRounds(s.ex);
    setRepsDone(0);
    if (setsDone() + 1 >= total) { nextExercise(); return; }
    setSetsDone(setsDone() + 1);
    setMode('rest');
    startTimer(s.ex.dose.restSec ?? 60, () => setMode('work'));
  }

  function nextExercise() {
    clear();
    setRound(0); setSetsDone(0); setRepsDone(0); setMode('work');
    if (idx() + 1 >= steps.length) { setMode('checkin'); return; }
    setIdx(idx() + 1);
  }

  function checkIn(id: string) {
    const st = loadState(r.id);
    const today = todayISO();
    st.checkIns[today] = id;
    st.completed[today] = Array.from(new Set([...(st.completed[today] ?? []), ...steps.map(s => s.phaseId)]));
    if (id === 'sharp') {
      const until = new Date();
      until.setDate(until.getDate() + r.safety.deload.weeks * 7);
      st.deloadUntil = until.toISOString().slice(0, 10);
    }
    saveState(r.id, st);
    setCheckedIn(id);
    setMode('done');
  }

  onCleanup(clear);

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" onClick={() => nav('r', r.id)}>‹ {r.name}</button>
      </div>

      <Show when={steps.length === 0}>
        <div class="card"><div class="headline">Rest day</div><p class="caption">Nothing scheduled today.</p></div>
      </Show>

      <Show when={steps.length > 0 && (mode() === 'work' || mode() === 'rest')}>
        <p class="caption">{step().phaseName} · step {idx() + 1} of {steps.length}</p>
        <h1 class="large-title" style={{ 'font-size': '28px' }}>{step().ex.name}</h1>

        <Show when={step().ex.alt}><p class="caption">{step().ex.alt}</p></Show>

        <div class="step">
          <Anim name={mode() === 'rest' ? 'rest' : step().ex.animation} />
          <div>
            <span class="pill accent">{doseText(step().ex, isDeloaded, level)}</span>
            <Show when={step().ex.variants}>
              <div style={{ margin: '6px 0' }}>
                <For each={step().ex.variants}>{(v) => <span class="pill">{v}</span>}</For>
              </div>
            </Show>
            <ul class="cues">
              <For each={step().ex.cues}>{(c) => <li>{c}</li>}</For>
            </ul>
          </div>
        </div>

        <Show when={mode() === 'work'}>
          <Show when={step().ex.dose.type === 'time'}>
            <div class={'timer' + (running() ? ' running' : '')}>{remaining() || workSecs(step().ex)}s</div>
            <div class="dots">
              <For each={Array.from({ length: totalRounds(step().ex) })}>{(_, i) => <span class={'dot' + (i() < round() ? ' done' : i() === round() ? ' current' : '')} />}</For>
            </div>
            <Show when={!running()} fallback={<button class="btn secondary" onClick={clear}>Pause</button>}>
              <button class="btn" onClick={beginWork}>{round() > 0 || remaining() ? 'Resume round ' + (round() + 1) : 'Start round 1'}</button>
              <button class="btn ghost" onClick={endWorkRound}>Skip round</button>
            </Show>
          </Show>
          <Show when={step().ex.dose.type === 'reps'}>
            <div class="counter">
              <button onClick={() => setRepsDone(Math.max(0, repsDone() - 1))}>−</button>
              <span class="val">{repsDone()}</span>
              <button onClick={() => setRepsDone(repsDone() + 1)}>+</button>
            </div>
            <p class="caption center">set {setsDone() + 1} of {totalRounds(step().ex)} · lower {step().ex.dose.downSec}s, up normal speed</p>
            <div class="dots">
              <For each={Array.from({ length: totalRounds(step().ex) })}>{(_, i) => <span class={'dot' + (i() < setsDone() ? ' done' : i() === setsDone() ? ' current' : '')} />}</For>
            </div>
            <button class="btn" onClick={repSetDone}>Set {setsDone() + 1} done</button>
          </Show>
        </Show>

        <Show when={mode() === 'rest'}>
          <div class="timer running">{remaining()}s</div>
          <p class="caption center">Rest. Breathe. Next round coming.</p>
          <button class="btn secondary" onClick={() => { clear(); setMode('work'); }}>Skip rest</button>
        </Show>
      </Show>

      <Show when={mode() === 'checkin'}>
        <h1 class="large-title" style={{ 'font-size': '28px' }}>Body check</h1>
        <p class="dim">How did that feel? Be honest — tendons love steady, hate surprises.</p>
        <For each={r.safety.checkIn}>
          {(c) => (
            <button
              class={'btn ' + (c.tone === 'stop' ? 'danger' : c.tone === 'warn' ? 'secondary' : '')}
              onClick={() => checkIn(c.id)}
            >{c.label}</button>
          )}
        </For>
      </Show>

      <Show when={mode() === 'done'}>
        <div class="big-emoji">✅</div>
        <h1 class="large-title center" style={{ 'font-size': '28px' }}>Session done</h1>
        <p class="dim center">Steady habits beat heroic weeks.</p>
        <Show when={checkedIn() === 'sharp'}>
          <div class="card" style={{ border: '1px solid var(--danger)' }}>
            <p class="caption">{r.safety.deload.note}</p>
          </div>
        </Show>
        <button class="btn" onClick={() => nav('r', r.id)}>Back to program</button>
      </Show>
    </div>
  );
}
