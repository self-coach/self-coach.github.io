import { For, Show, createSignal, onCleanup } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, saveState, todayISO } from '../lib/store';
import { nav } from '../lib/router';
import { t, dayLabels } from '../lib/i18n';
import { themeVars, slotsFor } from './RoutineHome';

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export default function Assessment(props: { id: string }) {
  const r = getRoutine(props.id)!;
  const [running, setRunning] = createSignal(false);
  const [tenths, setTenths] = createSignal(0);
  const [phase, setPhase] = createSignal<'idle' | 'building' | 'revealed'>('idle');
  const [result, setResult] = createSignal<number | null>(null);
  let iv: number | undefined;
  let buildTimeout: number | undefined;

  const startLabel = () => r.assessment.startLabel ?? t('assess.start');
  const stopLabel = () => r.assessment.stopLabel ?? t('assess.stop');

  const isManual = r.assessment.mode === 'manual';
  const [manualVal, setManualVal] = createSignal(0);

  function start() {
    setResult(null);
    setTenths(0);
    setRunning(true);
    iv = window.setInterval(() => setTenths(x => x + 1), 100);
  }
  function stop() {
    window.clearInterval(iv);
    setRunning(false);
    finish(Math.round(tenths() / 10));
  }
  function finish(secs: number) {
    setResult(secs);
    const st = loadState(r.id);
    const tier = r.assessment.tiers.find(x => secs < x.max) ?? r.assessment.tiers[r.assessment.tiers.length - 1];
    st.level = tier.level;
    st.hangBest = Math.max(st.hangBest ?? 0, secs);
    st.lastRetest = todayISO();
    st.hangHistory = [...(st.hangHistory ?? []), { d: todayISO(), s: secs }].slice(-24);
    saveState(r.id, st);
    setPhase('building');
    buildTimeout = window.setTimeout(() => setPhase('revealed'), 1600);
  }
  onCleanup(() => { window.clearInterval(iv); window.clearTimeout(buildTimeout); });

  const tierOf = (secs: number) => r.assessment.tiers.find(x => secs < x.max);
  const marksFor = (d: string) => {
    const st = loadState(r.id);
    return slotsFor(r, st).filter(s => s.days.includes(d))
      .map(s => s.phases.map(pid => (r.phases.find(p => p.id === pid)?.name ?? pid)[0]).join('')).join('·');
  };

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" aria-label={t('common.back')} onClick={() => nav('r', r.id)}>‹ {r.name}</button>
      </div>
      <h1 class="large-title">{t('assess.title', { test: r.assessment.testName })}</h1>

      <Show when={phase() === 'idle'}>
        <div class="card">
          <For each={r.assessment.instructions}>{(i) => <p class="caption" style={{ margin: '6px 0' }}>• {i}</p>}</For>
        </div>
        <Show when={!isManual} fallback={
          <>
            <p class="caption center">{t('assess.yourResult')}{r.assessment.unit ? ' (' + r.assessment.unit + ')' : ''}</p>
            <div class="counter">
              <button aria-label={t('assess.less')} onClick={() => setManualVal(v => Math.max(0, v - 1))}>−</button>
              <input
                class="manual-input"
                type="number" inputmode="numeric" min="0"
                value={manualVal()}
                aria-label={t('assess.yourResult')}
                onInput={(e) => setManualVal(Math.max(0, parseInt(e.currentTarget.value) || 0))}
              />
              <button aria-label={t('assess.more')} onClick={() => setManualVal(v => v + 1)}>+</button>
            </div>
            <button class="btn" onClick={() => finish(manualVal())}>{t('assess.save')}</button>
          </>
        }>
          <div class={'timer' + (running() ? ' running' : '')}>
            {(tenths() / 10).toFixed(1)}s
          </div>
          <Show when={!running()} fallback={<button class="btn danger" onClick={stop}>{stopLabel()}</button>}>
            <button class="btn" onClick={start}>{startLabel()}</button>
          </Show>
        </Show>
      </Show>

      <Show when={phase() === 'building'}>
        <div class="building">
          <div class="pulse" />
          <p class="dim">{t('assess.building')}</p>
        </div>
      </Show>

      <Show when={phase() === 'revealed' && result() !== null}>
        <div class="timer running" style={{ 'font-size': '64px' }}>{result()}s</div>
        <div class="card center">
          <div class="headline" style={{ color: 'var(--accent)' }}>{tierOf(result()!)?.label}</div>
          <p class="caption">{t('assess.level', { l: tierOf(result()!)?.level ?? 0 })}</p>
        </div>
        <h2 class="title2">{t('assess.yourWeek')}</h2>
        <div class="week">
          <For each={WEEKDAYS}>
            {(d, i) => (
              <div class="day">
                {dayLabels()[i()]}
                <span class="mark">{marksFor(d) || '·'}</span>
              </div>
            )}
          </For>
        </div>
        <p class="caption center">{t('assess.retestNote', { n: r.assessment.retestWeeks })}</p>
        <button class="btn" onClick={() => nav('r', r.id, 'schedule')}>{t('assess.setReminders')}</button>
        <button class="btn ghost" onClick={() => nav('r', r.id)}>{t('session.backToProgram')}</button>
      </Show>
    </div>
  );
}
