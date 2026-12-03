import { For, Show, createMemo, createSignal } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, todayISO, todayWeekday, WEEKDAYS, computeStreak, doneDaysThisWeek } from '../lib/store';
import { nav } from '../lib/router';
import { shareOrCopy, routineShareUrl } from '../lib/share';
import { t, dayLabels, dayFull } from '../lib/i18n';
import { addMyRoutine, isMyRoutine } from '../lib/myRoutines';
import { isCustomRoutine } from '../lib/descriptor';
import Tip from './Tip';
import type { Descriptor } from '../lib/types';

export function themeVars(r: Descriptor) {
  const x = r.theme;
  return {
    '--bg': x.bg, '--surface': x.surface, '--accent': x.accent,
    '--accent-dim': x.accentDim, '--danger': x.danger,
    '--hint': x.hint ?? x.accent, '--text': x.text, '--text-dim': x.textDim,
  } as any;
}

export function slotsFor(r: Descriptor, st: ReturnType<typeof loadState>) {
  return r.schedule.slots.map((s, i) => ({
    days: st.schedule?.[i]?.days ?? s.days,
    time: st.schedule?.[i]?.time ?? '18:00',
    phases: s.phases,
  }));
}

function WeekRing(props: { done: number; planned: number }) {
  const R = 26, C = 2 * Math.PI * R;
  const frac = () => props.planned > 0 ? Math.min(1, props.done / props.planned) : 0;
  return (
    <div class="ring-wrap">
      <svg width="64" height="64">
        <circle cx="32" cy="32" r={R} fill="none" stroke="color-mix(in srgb, var(--text-dim) 25%, transparent)" stroke-width="6" />
        <circle cx="32" cy="32" r={R} fill="none" stroke="var(--accent)" stroke-width="6"
          stroke-linecap="round" stroke-dasharray={String(C)} stroke-dashoffset={String(C * (1 - frac()))}
          style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div class="ring-label">{props.done}/{props.planned}</div>
    </div>
  );
}

const JTBD_KEYS: Record<string, 'jtbd.joints' | 'jtbd.grip' | 'jtbd.injury' | 'jtbd.curious'> = {
  joints: 'jtbd.joints', grip: 'jtbd.grip', injury: 'jtbd.injury', curious: 'jtbd.curious',
};

export default function RoutineHome(props: { id: string }) {
  const r = getRoutine(props.id)!;
  const [st] = createSignal(loadState(r.id));
  const [shared, setShared] = createSignal(false);
  const [inLibrary, setInLibrary] = createSignal(isMyRoutine(r.id) || isCustomRoutine(r.id));
  async function share() {
    const res = await shareOrCopy(r.name + ' — Self Coach', r.tagline, routineShareUrl(r.id));
    if (res === 'copied') setShared(true), setTimeout(() => setShared(false), 2500);
  }
  const today = todayWeekday();
  const slots = createMemo(() => slotsFor(r, st()));
  const todayPhases = createMemo(() =>
    slots().filter(s => s.days.includes(today)).flatMap(s => s.phases)
  );
  const todayTime = createMemo(() => slots().find(s => s.days.includes(today))?.time ?? '18:00');
  const tier = createMemo(() =>
    st().level === null ? null : r.assessment.tiers.find(x => x.level === st().level)
  );
  const retestDue = createMemo(() => {
    if (!st().lastRetest) return null;
    const due = new Date(st().lastRetest!);
    due.setDate(due.getDate() + r.assessment.retestWeeks * 7);
    return Math.ceil((due.getTime() - Date.now()) / 86400000);
  });
  const deload = createMemo(() => st().deloadUntil && st().deloadUntil! >= todayISO());
  const phaseName = (pid: string) => r.phases.find(p => p.id === pid)?.name ?? pid;
  const streak = createMemo(() => computeStreak(st()));
  const plannedDays = createMemo(() => new Set(slots().flatMap(s => s.days)).size);
  const doneThisWeek = createMemo(() => {
    const planned = new Set(slots().flatMap(s => s.days));
    return new Set(doneDaysThisWeek(st()).filter(d => planned.has(d))).size;
  });
  const doneToday = createMemo(() => (st().completed[todayISO()]?.length ?? 0) > 0);

  const nextSession = createMemo(() => {
    const startIdx = WEEKDAYS.indexOf(today);
    for (let off = 1; off <= 7; off++) {
      const d = WEEKDAYS[(startIdx + off) % 7];
      const sl = slots().filter(s => s.days.includes(d));
      if (sl.length) {
        const names = sl.flatMap(s => s.phases).map(phaseName).join(' + ');
        const when = off === 1 ? t('home.tomorrow') : dayFull()[(startIdx + off) % 7];
        return when + ' · ' + names + ' · ' + sl[0].time;
      }
    }
    return null;
  });

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" aria-label={t('common.back')} onClick={() => nav()}>‹ Self Coach</button>
        <button class="back" style={{ 'margin-left': 'auto' }} aria-label={t('common.share')} onClick={share}>
          {shared() ? t('common.copied') : t('common.share')}
        </button>
      </div>
      <h1 class="large-title">{r.name}</h1>
      <p class="dim">{r.tagline}</p>

      <Show when={!inLibrary()}>
        <div class="card hero">
          <div class="headline">{t('home.addTitle')}</div>
          <button class="btn" onClick={() => { addMyRoutine(r.id); setInLibrary(true); }}>{t('home.addToMine')}</button>
        </div>
      </Show>

      <Show when={deload()}>
        <div class="card" style={{ border: '1px solid var(--danger)' }}>
          <div class="headline" style={{ color: '#ff6b5e' }}>{t('home.deload')}</div>
          <p class="caption">{r.safety.deload.note} {t('home.deloadSuffix')}</p>
        </div>
      </Show>

      <Show
        when={st().level !== null}
        fallback={
          <div class="card hero">
            <div class="headline">{t('home.firstTest', { test: r.assessment.testName })}</div>
            <p class="caption">{t('home.firstTestSub')}</p>
            <button class="btn" onClick={() => nav('r', r.id, 'assess')}>{t('home.takeTest')}</button>
          </div>
        }
      >
        <Show
          when={todayPhases().length > 0}
          fallback={
            <div class="card hero">
              <div class="caption">{t('home.today')}</div>
              <div class="headline">{t('home.restDay')}</div>
              <p class="caption">{t('home.restSub')}{nextSession() ? ' ' + nextSession() + '.' : ''}</p>
              <div class="hero-meta">
                <WeekRing done={doneThisWeek()} planned={plannedDays()} />
                <div>
                  <div class={'streak' + (streak() > 0 ? ' lit' : '') + (streak() >= 4 ? ' gold' : '')}>
                    {t('home.streakWeeks', { n: streak() })}
                  </div>
                  <div class="caption">{t('home.streak')}</div>
                </div>
              </div>
            </div>
          }
        >
          <div class="card hero">
            <div class="caption">{t('home.today')} · {todayTime()}</div>
            <div class="headline">{todayPhases().map(phaseName).join(' + ')}</div>
            <div class="hero-meta">
              <WeekRing done={doneThisWeek()} planned={plannedDays()} />
              <div>
                <div class={'streak' + (streak() > 0 ? ' lit' : '') + (streak() >= 4 ? ' gold' : '')}>
                  {t('home.streakWeeks', { n: streak() })}
                </div>
                <div class="caption">{t('home.sessionMin', { a: r.schedule.sessionMin[0], b: r.schedule.sessionMin[1] })}</div>
              </div>
            </div>
            <Show
              when={!doneToday()}
              fallback={<>
                <button class="btn" disabled>{t('home.doneToday')}</button>
                <div style={{ 'text-align': 'center' }}>
                  <button class="btn ghost" style={{ width: 'auto', display: 'inline-block' }}
                    onClick={() => nav('r', r.id, 'session', 'today')}>{t('home.trainAgain')}</button>
                </div>
              </>}
            >
              <button class="btn" onClick={() => nav('r', r.id, 'session', 'today')}>{t('home.startSession')}</button>
            </Show>
          </div>
        </Show>

        <div class="card">
          <div class="row">
            <div>
              <div class="headline">{tier()?.label}</div>
              <div class="caption">{t('home.bestHang', { s: st().hangBest ?? 0, l: st().level ?? 0 })}</div>
            </div>
            <Show when={retestDue() !== null}>
              <span class={'pill ' + (retestDue()! <= 0 ? 'warn' : 'accent')}>
                {retestDue()! <= 0 ? t('home.retestDue') : t('home.retestIn', { n: retestDue()! })}
              </span>
            </Show>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button class="btn ghost" onClick={() => nav('r', r.id, 'assess')}>{t('home.retake')}</button>
            <button class="btn ghost" onClick={() => nav('r', r.id, 'progress')}>{t('home.progress')}</button>
          </div>
        </div>
      </Show>

      <h2 class="title2">{t('home.thisWeek')}</h2>
      <div class="week">
        <For each={WEEKDAYS}>
          {(d, i) => {
            const marks = () => slots().filter(s => s.days.includes(d))
              .map(s => s.phases.map(p => phaseName(p)[0]).join('')).join('·');
            return (
              <div class={'day' + (d === today ? ' today' : '')}>
                {dayLabels()[i()]}
                <span class="mark">{marks() || '·'}</span>
              </div>
            );
          }}
        </For>
      </div>

      <button class="btn secondary" onClick={() => nav('r', r.id, 'schedule')}>
        {t('home.schedule')}{st().remindersSetAt ? t('home.remindersSet') : ''}
      </button>
      <Tip id={'phone-' + r.id}>{t('home.tipPhone')}</Tip>

      <Show when={(r.tips?.length ?? 0) > 0 || st().jtbd}>
        <h2 class="title2">{t('home.coachTips')}</h2>
        <div class="card">
          <Show when={st().jtbd && JTBD_KEYS[st().jtbd!]}>
            <p class="caption" style={{ margin: '6px 0', color: 'var(--accent)' }}>• {t(JTBD_KEYS[st().jtbd!])}</p>
          </Show>
          <For each={r.tips}>{(x) => <p class="caption" style={{ margin: '6px 0' }}>• {x}</p>}</For>
        </div>
      </Show>
    </div>
  );
}
