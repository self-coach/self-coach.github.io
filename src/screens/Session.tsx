import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, saveState, todayISO, todayWeekday, WEEKDAYS, computeStreak, isoWeekKey } from '../lib/store';
import { nav } from '../lib/router';
import { vib } from '../lib/share';
import { themeVars, slotsFor } from './RoutineHome';
import Anim from './Anim';
import type { Descriptor, Exercise } from '../lib/types';

interface Step { phaseId: string; phaseName: string; ex: Exercise; }

const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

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

function nextSessionLabel(r: Descriptor): string | null {
  const st = loadState(r.id);
  const slots = slotsFor(r, st);
  const startIdx = WEEKDAYS.indexOf(todayWeekday());
  for (let off = 1; off <= 7; off++) {
    const d = WEEKDAYS[(startIdx + off) % 7];
    const sl = slots.filter(s => s.days.includes(d));
    if (sl.length) {
      const names = sl.flatMap(s => s.phases)
        .map(pid => r.phases.find(p => p.id === pid)?.name ?? pid).join(' + ');
      return (off === 1 ? 'Tomorrow' : DAY_FULL[(startIdx + off) % 7]) + ' · ' + names;
    }
  }
  return null;
}

function RingTimer(props: { remaining: number; total: number; running: boolean; label?: string }) {
  const R = 104, C = 2 * Math.PI * R;
  const frac = () => props.total > 0 ? props.remaining / props.total : 0;
  return (
    <div class={'timer-xl' + (props.running ? ' running' : '')}>
      <svg width="240" height="240">
        <circle cx="120" cy="120" r={R} fill="none" stroke="color-mix(in srgb, var(--text-dim) 25%, transparent)" stroke-width="8" />
        <circle cx="120" cy="120" r={R} fill="none" stroke="var(--accent)" stroke-width="8"
          stroke-linecap="round" stroke-dasharray={String(C)} stroke-dashoffset={String(C * (1 - frac()))}
          style={{ transition: 'stroke-dashoffset .35s linear' }} />
      </svg>
      <div class="t">
        <div class="num">{props.remaining}</div>
        <div class="sub">{props.label ?? 'seconds'}</div>
      </div>
    </div>
  );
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
  const [totalSec, setTotalSec] = createSignal(0);
  const [running, setRunning] = createSignal(false);
  const [started, setStarted] = createSignal(false); // current round timer was started at least once
  const [repsDone, setRepsDone] = createSignal(0);
  const [setsDone, setSetsDone] = createSignal(0);
  const [checkedIn, setCheckedIn] = createSignal<string | null>(null);
  const [startedAt, setStartedAt] = createSignal<number | null>(null);
  const [roundsDone, setRoundsDone] = createSignal(0);
  const [finalStreak, setFinalStreak] = createSignal(0);
  let iv: number | undefined;

  const step = createMemo(() => steps[idx()]);

  function workSecs(ex: Exercise) {
    const [lo, hi] = ex.dose.sec!;
    let s = Math.round(lo + (hi - lo) * Math.min(level, 3) / 3);
    if (deload) s = Math.max(10, Math.round(s / 2));
    return s;
  }
  function totalRounds(ex: Exercise) {
    const d = ex.dose;
    let n = d.type === 'time' ? (Array.isArray(d.rounds) ? d.rounds[0] : (d.rounds ?? 3)) : (d.sets ?? 3);
    if (deload) n = Math.max(d.type === 'time' ? 1 : 2, n - 1);
    return n;
  }

  function clear() { window.clearInterval(iv); setRunning(false); }

  function startTimer(secs: number, onEnd: () => void) {
    clear();
    setTotalSec(secs);
    setRemaining(secs);
    setRunning(true);
    setStarted(true);
    iv = window.setInterval(() => {
      setRemaining(v => {
        if (v <= 1) { clear(); onEnd(); return 0; }
        return v - 1;
      });
    }, 1000);
  }

  function beginWork() {
    if (!startedAt()) setStartedAt(Date.now());
    startTimer(workSecs(step().ex), endWorkRound);
  }

  function endWorkRound() {
    clear();
    vib(40);
    setStarted(false);
    setRoundsDone(n => n + 1);
    const s = step();
    const total = totalRounds(s.ex);
    if (round() + 1 >= total) { nextExercise(); return; }
    setRound(round() + 1);
    setMode('rest');
    startTimer(s.ex.dose.restSec ?? 45, () => { setMode('work'); setStarted(false); });
  }

  function repSetDone() {
    if (!startedAt()) setStartedAt(Date.now());
    vib(40);
    setRoundsDone(n => n + 1);
    const s = step();
    const total = totalRounds(s.ex);
    setRepsDone(0);
    if (setsDone() + 1 >= total) { nextExercise(); return; }
    setSetsDone(setsDone() + 1);
    setMode('rest');
    startTimer(s.ex.dose.restSec ?? 60, () => { setMode('work'); setStarted(false); });
  }

  function nextExercise() {
    clear();
    setRound(0); setSetsDone(0); setRepsDone(0); setMode('work'); setStarted(false);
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
      st.deloadWeeks = Array.from(new Set([...(st.deloadWeeks ?? []), isoWeekKey(new Date())]));
    }
    saveState(r.id, st);
    vib([30, 60, 30]);
    setFinalStreak(computeStreak(st));
    setCheckedIn(id);
    setMode('done');
  }

  onCleanup(clear);

  const elapsed = () => {
    if (!startedAt()) return '0:00';
    const s = Math.round((Date.now() - startedAt()!) / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" aria-label={'Back to ' + r.name} onClick={() => nav('r', r.id)}>‹ {r.name}</button>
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
            <span class="pill accent">{doseText(step().ex, deload, level)}</span>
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

        <Show when={mode() === 'work' && step().ex.dose.type === 'time'}>
          <RingTimer remaining={remaining() || workSecs(step().ex)} total={totalSec() || workSecs(step().ex)}
            running={running()} label={'round ' + (round() + 1) + ' of ' + totalRounds(step().ex)} />
          <div class="dots">
            <For each={Array.from({ length: totalRounds(step().ex) })}>{(_, i) => <span class={'dot' + (i() < round() ? ' done' : i() === round() ? ' current' : '')} />}</For>
          </div>
        </Show>

        <Show when={mode() === 'rest'}>
          <RingTimer remaining={remaining()} total={totalSec()} running={running()} label="rest" />
          <p class="caption center">Next up: {step().ex.name} — round {round() + 1}</p>
        </Show>

        <Show when={mode() === 'work' && step().ex.dose.type === 'reps'}>
          <div class="counter">
            <button aria-label="One rep less" onClick={() => setRepsDone(Math.max(0, repsDone() - 1))}>−</button>
            <span class="val">{repsDone()}</span>
            <button aria-label="One rep more" onClick={() => setRepsDone(repsDone() + 1)}>+</button>
          </div>
          <p class="caption center">set {setsDone() + 1} of {totalRounds(step().ex)} · lower {step().ex.dose.downSec}s, up normal speed</p>
          <div class="dots">
            <For each={Array.from({ length: totalRounds(step().ex) })}>{(_, i) => <span class={'dot' + (i() < setsDone() ? ' done' : i() === setsDone() ? ' current' : '')} />}</For>
          </div>
        </Show>

        <div class="controls-bar">
          <Show when={mode() === 'work' && step().ex.dose.type === 'time'}>
            <Show when={!running()}>
              <button class="btn" onClick={beginWork}>{started() ? 'Resume round ' + (round() + 1) : 'Start round ' + (round() + 1)}</button>
            </Show>
            <Show when={running()}>
              <button class="btn secondary" onClick={clear}>Pause</button>
            </Show>
            <div class="quiet">
              <button onClick={endWorkRound}>Skip round</button>
              <button onClick={nextExercise}>Skip exercise</button>
            </div>
          </Show>
          <Show when={mode() === 'work' && step().ex.dose.type === 'reps'}>
            <button class="btn" onClick={repSetDone}>Set {setsDone() + 1} done</button>
            <div class="quiet">
              <button onClick={nextExercise}>Skip exercise</button>
            </div>
          </Show>
          <Show when={mode() === 'rest'}>
            <button class="btn" onClick={() => { clear(); setMode('work'); setStarted(false); }}>Skip rest</button>
          </Show>
        </div>
      </Show>

      <Show when={mode() === 'checkin'}>
        <h1 class="large-title" style={{ 'font-size': '28px' }}>Body check</h1>
        <p class="dim">How did that feel? Your coach uses this to adjust next week.</p>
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
        <div class="celebrate">
          <div class="c-ring" />
          <div class="c-check">✓</div>
        </div>
        <h1 class="large-title center" style={{ 'font-size': '28px' }}>Session done</h1>
        <p class="dim center">Steady habits beat heroic weeks.</p>
        <div class="card">
          <div class="summary-row"><span class="caption">Time</span><span class="v">{elapsed()}</span></div>
          <div class="summary-row"><span class="caption">Rounds completed</span><span class="v">{roundsDone()}</span></div>
          <div class="summary-row"><span class="caption">Consistency streak</span><span class="v">🔥 {finalStreak()} week{finalStreak() === 1 ? '' : 's'}</span></div>
          <Show when={nextSessionLabel(r)}>
            <div class="summary-row"><span class="caption">Next</span><span class="v">{nextSessionLabel(r)}</span></div>
          </Show>
        </div>
        <Show when={checkedIn() === 'sharp'}>
          <div class="card" style={{ border: '1px solid var(--danger)' }}>
            <p class="caption">{r.safety.deload.note} Your streak is frozen, not broken.</p>
          </div>
        </Show>
        <button class="btn" onClick={() => nav('r', r.id)}>Back to program</button>
      </Show>
    </div>
  );
}
