import { For, Show, createMemo, createSignal } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, isoWeekKey } from '../lib/store';
import { nav } from '../lib/router';
import { t } from '../lib/i18n';
import { themeVars } from './RoutineHome';

export default function Progress(props: { id: string }) {
  const r = getRoutine(props.id)!;
  const [st] = createSignal(loadState(r.id));

  const history = createMemo(() => st().hangHistory ?? []);
  const best = createMemo(() => st().hangBest ?? 0);

  // sparkline geometry
  const spark = createMemo(() => {
    const h = history();
    if (h.length < 2) return null;
    const W = 320, HGT = 90, pad = 10;
    const max = Math.max(...h.map(p => p.s), 1);
    const pts = h.map((p, i) => {
      const x = pad + (i * (W - 2 * pad)) / (h.length - 1);
      const y = HGT - pad - ((p.s / max) * (HGT - 2 * pad));
      return [x, y] as const;
    });
    return { W, H: HGT, path: pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '), pts };
  });

  // last 8 ISO weeks session counts
  const weeks = createMemo(() => {
    const counts = new Map<string, number>();
    for (const date of Object.keys(st().completed)) {
      const k = isoWeekKey(new Date(date + 'T12:00:00'));
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const out: { label: string; n: number }[] = [];
    const cursor = new Date();
    for (let i = 0; i < 8; i++) {
      const k = isoWeekKey(cursor);
      out.unshift({ label: k.slice(5), n: counts.get(k) ?? 0 });
      cursor.setDate(cursor.getDate() - 7);
    }
    return out;
  });
  const maxWeek = createMemo(() => Math.max(...weeks().map(w => w.n), 1));

  const retestDue = createMemo(() => {
    if (!st().lastRetest) return null;
    const due = new Date(st().lastRetest!);
    due.setDate(due.getDate() + r.assessment.retestWeeks * 7);
    return Math.ceil((due.getTime() - Date.now()) / 86400000);
  });

  const totalSessions = createMemo(() => Object.keys(st().completed).length);

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" aria-label={t('common.back')} onClick={() => nav('r', r.id)}>‹ {r.name}</button>
      </div>
      <h1 class="large-title">{t('prog.title')}</h1>

      <div class="card center">
        <div class="caption">{t('prog.best', { test: r.assessment.testName })}</div>
        <div class="timer running" style={{ 'font-size': '72px', margin: '4px 0' }}>{best()}s</div>
        <Show when={retestDue() !== null}>
          <span class={'pill ' + (retestDue()! <= 0 ? 'warn' : 'accent')}>
            {retestDue()! <= 0 ? t('prog.retestDue') : t('prog.retestIn', { n: retestDue()! })}
          </span>
        </Show>
      </div>

      <Show when={spark()}>
        <h2 class="title2">{t('prog.history', { test: r.assessment.testName })}</h2>
        <div class="card">
          <svg viewBox={'0 0 ' + spark()!.W + ' ' + spark()!.H} style={{ width: '100%' }} role="img"
            aria-label={r.assessment.testName + ' history sparkline'}>
            <path d={spark()!.path} fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
            <For each={spark()!.pts}>{(p) => <circle cx={String(p[0])} cy={String(p[1])} r="4" fill="var(--accent)" />}</For>
          </svg>
          <p class="caption">{t('prog.tests', { n: history().length, s: history()[history().length - 1]?.s ?? 0, d: history()[history().length - 1]?.d ?? '' })}</p>
        </div>
      </Show>

      <h2 class="title2">{t('prog.sessionsPerWeek')}</h2>
      <div class="card">
        <div class="bars" role="img" aria-label="Sessions per week bar chart">
          <For each={weeks()}>
            {(w) => (
              <div class="bar-col">
                <div class="bar" style={{ height: Math.max(6, (w.n / maxWeek()) * 90) + 'px', opacity: w.n ? 1 : 0.25 }} />
                <div class="bar-n">{w.n || ''}</div>
                <div class="bar-l">{w.label}</div>
              </div>
            )}
          </For>
        </div>
        <p class="caption">{t('prog.total', { n: totalSessions() })}</p>
      </div>

      <button class="btn ghost" onClick={() => nav('r', r.id, 'assess')}>{t('prog.retake')}</button>
    </div>
  );
}
