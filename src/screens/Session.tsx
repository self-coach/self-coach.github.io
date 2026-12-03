import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, saveState, todayISO, todayWeekday, WEEKDAYS, computeStreak, isoWeekKey } from '../lib/store';
import { nav } from '../lib/router';
import { vib } from '../lib/share';
import { t, dayFull } from '../lib/i18n';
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
    return t('session.doseRounds', { s: secs, r: rounds });
  }
  let sets = d.sets ?? 3;
  let reps = d.reps ? d.reps[0] : 5;
  if (deload) sets = Math.max(2, sets - 1);
  return d.downSec
    ? t('session.doseReps', { sets, reps, sec: d.downSec })
    : t('session.doseRepsPlain', { sets, reps });
}

export function stepsForToday(r: Descriptor): Step[] {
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
      return (off === 1 ? t('home.tomorrow') : dayFull()[(startIdx + off) % 7]) + ' · ' + names;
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
        <div class="sub">{props.label ?? t('session.seconds')}</div>
      </div>
    </div>
  );
}

export default function Session(props: { id: string; day: string }) {
  const r = getRoutine(props.id)!;
  const st0 = loadState(r.id);
  const deload = !!(st0.deloadUntil && st0.deloadUntil >= todayISO());
  const level = st0.level ?? 0;
  const steps = stepsForToday(r);

  const [idx, setIdx] = createSignal(0);
  const [round, setRound] = createSignal(0);
  const [mode, setMode] = createSignal<'work' | 'rest' | 'checkin' | 'done'>('work');
  const [remaining, setRemaining] = createSignal(0);
  const [totalSec, setTotalSec] = createSignal(0);
  const [running, setRunning] = createSignal(false);
  const [started, setStarted] = createSignal(false);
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
        <button class="back" aria-label={t('common.back')} onClick={() => nav('r', r.id)}>‹ {r.name}</button>
      </div>

      <Show when={steps.length === 0}>
        <div class="card"><div class="headline">{t('session.restDay')}</div><p class="caption">{t('session.nothingToday')}</p></div>
      </Show>

      <Show when={steps.length > 0 && (mode() === 'work' || mode() === 'rest')}>
        <p class="caption">{step().phaseName} · {t('session.step', { a: idx() + 1, b: steps.length })}</p>
        <h1 class="large-title" style={{ 'font-size': '28px' }}>{step().ex.name}</h1>

        <Show when={step().ex.alt}><p class="caption">{step().ex.alt}</p></Show>

        <div class="step">
          <Anim name={mode() === 'rest' ? 'rest' : step().ex.animation}
            image={mode() === 'rest' ? undefined : step().ex.image} />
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
            running={running()} label={t('session.round', { a: round() + 1, b: totalRounds(step().ex) })} />
          <div class="dots">
            <For each={Array.from({ length: totalRounds(step().ex) })}>{(_, i) => <span class={'dot' + (i() < round() ? ' done' : i() === round() ? ' current' : '')} />}</For>
          </div>
        </Show>

        <Show when={mode() === 'rest'}>
          <RingTimer remaining={remaining()} total={totalSec()} running={running()} label={t('session.rest')} />
          <p class="caption center">{t('session.nextUp', { name: step().ex.name, n: round() + 1 })}</p>
        </Show>

        <Show when={mode() === 'work' && step().ex.dose.type === 'reps'}>
          <div class="counter">
            <button aria-label={t('session.repLess')} onClick={() => setRepsDone(Math.max(0, repsDone() - 1))}>−</button>
            <span class="val">{repsDone()}</span>
            <button aria-label={t('session.repMore')} onClick={() => setRepsDone(repsDone() + 1)}>+</button>
          </div>
          <p class="caption center">{t('session.setOf', { a: setsDone() + 1, b: totalRounds(step().ex), s: step().ex.dose.downSec ?? 0 })}</p>
          <div class="dots">
            <For each={Array.from({ length: totalRounds(step().ex) })}>{(_, i) => <span class={'dot' + (i() < setsDone() ? ' done' : i() === setsDone() ? ' current' : '')} />}</For>
          </div>
        </Show>

        <div class="controls-bar">
          <Show when={mode() === 'work' && step().ex.dose.type === 'time'}>
            <Show when={!running()}>
              <button class="btn" onClick={beginWork}>{started() ? t('session.resumeRound', { n: round() + 1 }) : t('session.startRound', { n: round() + 1 })}</button>
            </Show>
            <Show when={running()}>
              <button class="btn secondary" onClick={clear}>{t('session.pause')}</button>
            </Show>
            <div class="quiet">
              <button onClick={endWorkRound}>{t('session.skipRound')}</button>
              <button onClick={nextExercise}>{t('session.skipExercise')}</button>
            </div>
          </Show>
          <Show when={mode() === 'work' && step().ex.dose.type === 'reps'}>
            <button class="btn" onClick={repSetDone}>{t('session.setDone', { n: setsDone() + 1 })}</button>
            <div class="quiet">
              <button onClick={nextExercise}>{t('session.skipExercise')}</button>
            </div>
          </Show>
          <Show when={mode() === 'rest'}>
            <button class="btn" onClick={() => { clear(); setMode('work'); setStarted(false); }}>{t('session.skipRest')}</button>
          </Show>
        </div>
      </Show>

      <Show when={mode() === 'checkin'}>
        <h1 class="large-title" style={{ 'font-size': '28px' }}>{t('session.bodyCheck')}</h1>
        <p class="dim">{t('session.bodyCheckSub')}</p>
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
        <h1 class="large-title center" style={{ 'font-size': '28px' }}>{t('session.done')}</h1>
        <p class="dim center">{t('session.doneSub')}</p>
        <div class="card">
          <div class="summary-row"><span class="caption">{t('session.time')}</span><span class="v">{elapsed()}</span></div>
          <div class="summary-row"><span class="caption">{t('session.roundsDone')}</span><span class="v">{roundsDone()}</span></div>
          <div class="summary-row"><span class="caption">{t('session.streak')}</span><span class="v">{t('home.streakWeeks', { n: finalStreak() })}</span></div>
          <Show when={nextSessionLabel(r)}>
            <div class="summary-row"><span class="caption">{t('session.next')}</span><span class="v">{nextSessionLabel(r)}</span></div>
          </Show>
        </div>
        <Show when={checkedIn() === 'sharp'}>
          <div class="card" style={{ border: '1px solid var(--danger)' }}>
            <p class="caption">{r.safety.deload.note} {t('home.deloadSuffix')}</p>
          </div>
        </Show>
        <button class="btn" onClick={() => nav('r', r.id)}>{t('session.backToProgram')}</button>
      </Show>
    </div>
  );
}
