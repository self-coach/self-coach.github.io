import { For, Show, createMemo, createSignal } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, todayISO, todayWeekday, WEEKDAYS, computeStreak, doneDaysThisWeek, isoWeekKey } from '../lib/store';
import { nav } from '../lib/router';
import { shareOrCopy, routineShareUrl } from '../lib/share';
import Tip from './Tip';
import type { Descriptor } from '../lib/types';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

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

export default function RoutineHome(props: { id: string }) {
  const r = getRoutine(props.id)!;
  const [st] = createSignal(loadState(r.id));
  const [shared, setShared] = createSignal(false);
  async function share() {
    const res = await shareOrCopy(r.name + ' — Self Coach', r.tagline, routineShareUrl(r.id));
    if (res === 'copied') { setShared(true); setTimeout(() => setShared(false), 2500); }
  }
  const JTBD_TIPS: Record<string, string> = {
    joints: 'For your joints: never push into sharp pain — deload early, it freezes your streak, never breaks it.',
    grip: 'For grip: squeeze every hold 10% harder than comfortable — the forearm carryover is huge.',
    injury: 'For injury-proofing: the slow lowering phase is your best friend. Never skip it.',
    curious: 'New here? Consistency beats intensity — calm sessions, every week.',
  };
  const today = todayWeekday();
  const slots = createMemo(() => slotsFor(r, st()));
  const todayPhases = createMemo(() =>
    slots().filter(s => s.days.includes(today)).flatMap(s => s.phases)
  );
  const todayTime = createMemo(() => slots().find(s => s.days.includes(today))?.time ?? '18:00');
  const tier = createMemo(() =>
    st().level === null ? null : r.assessment.tiers.find(t => t.level === st().level)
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
        const when = off === 1 ? 'Tomorrow' : DAY_FULL[(startIdx + off) % 7];
        return when + ' · ' + names + ' · ' + sl[0].time;
      }
    }
    return null;
  });

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" aria-label="Back to programs" onClick={() => nav()}>‹ Programs</button>
        <button class="back" style={{ 'margin-left': 'auto' }} aria-label="Share this routine" onClick={share}>
          {shared() ? 'Copied ✓' : 'Share'}
        </button>
      </div>
      <h1 class="large-title">{r.name}</h1>
      <p class="dim">{r.tagline}</p>

      <Show when={deload()}>
        <div class="card" style={{ border: '1px solid var(--danger)' }}>
          <div class="headline" style={{ color: '#ff6b5e' }}>Deload week</div>
          <p class="caption">{r.safety.deload.note} (until {st().deloadUntil}) — your streak is frozen, not broken.</p>
        </div>
      </Show>

      <Show
        when={st().level !== null}
        fallback={
          <div class="card hero">
            <div class="headline">First: the {r.assessment.testName} test</div>
            <p class="caption">60 seconds to find your level. Your whole plan adapts to it.</p>
            <button class="btn" onClick={() => nav('r', r.id, 'assess')}>Take the test</button>
          </div>
        }
      >
        <Show
          when={todayPhases().length > 0}
          fallback={
            <div class="card hero">
              <div class="caption">Today</div>
              <div class="headline">Rest day</div>
              <p class="caption">Tendons rebuild on rest days.{nextSession() ? ' ' + nextSession() + '.' : ''}</p>
              <div class="hero-meta">
                <WeekRing done={doneThisWeek()} planned={plannedDays()} />
                <div>
                  <div class={'streak' + (streak() > 0 ? ' lit' : '') + (streak() >= 4 ? ' gold' : '')}>
                    <span class="flame">🔥</span> {streak()} week{streak() === 1 ? '' : 's'}
                  </div>
                  <div class="caption">consistency streak</div>
                </div>
              </div>
            </div>
          }
        >
          <div class="card hero">
            <div class="caption">Today · {todayTime()}</div>
            <div class="headline">{todayPhases().map(phaseName).join(' + ')}</div>
            <div class="hero-meta">
              <WeekRing done={doneThisWeek()} planned={plannedDays()} />
              <div>
                <div class={'streak' + (streak() > 0 ? ' lit' : '') + (streak() >= 4 ? ' gold' : '')}>
                  <span class="flame">🔥</span> {streak()} week{streak() === 1 ? '' : 's'}
                </div>
                <div class="caption">{r.schedule.sessionMin[0]}–{r.schedule.sessionMin[1]} min session</div>
              </div>
            </div>
            <Show
              when={!doneToday()}
              fallback={<>
                <button class="btn" disabled>Done today ✓</button>
                <div class="quiet" style={{ 'text-align': 'center' }}>
                  <button class="btn ghost" style={{ width: 'auto', display: 'inline-block' }}
                    onClick={() => nav('r', r.id, 'session', 'today')}>Train again</button>
                </div>
              </>}
            >
              <button class="btn" onClick={() => nav('r', r.id, 'session', 'today')}>Start session</button>
            </Show>
          </div>
        </Show>

        <div class="card">
          <div class="row">
            <div>
              <div class="headline">{tier()?.label}</div>
              <div class="caption">Best hang: {st().hangBest}s · level {st().level}</div>
            </div>
            <Show when={retestDue() !== null}>
              <span class={'pill ' + (retestDue()! <= 0 ? 'warn' : 'accent')}>
                {retestDue()! <= 0 ? 'Retest due!' : 'Retest in ' + retestDue() + 'd'}
              </span>
            </Show>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button class="btn ghost" onClick={() => nav('r', r.id, 'assess')}>Retake test</button>
            <button class="btn ghost" onClick={() => nav('r', r.id, 'progress')}>Progress</button>
          </div>
        </div>
      </Show>

      <h2 class="title2">This week</h2>
      <div class="week">
        <For each={WEEKDAYS}>
          {(d, i) => {
            const marks = () => slots().filter(s => s.days.includes(d))
              .map(s => s.phases.map(p => phaseName(p)[0]).join('')).join('·');
            return (
              <div class={'day' + (d === today ? ' today' : '')}>
                {DAY_LABELS[i()]}
                <span class="mark">{marks() || '·'}</span>
              </div>
            );
          }}
        </For>
      </div>

      <button class="btn secondary" onClick={() => nav('r', r.id, 'schedule')}>
        Schedule &amp; calendar{st().remindersSetAt ? ' · reminders set ✓' : ''}
      </button>
      <Tip id={'phone-' + r.id}>Prop your phone where you can see it during holds — the ring timer is readable from arm's length.</Tip>

      <Show when={r.tips?.length || st().jtbd}>
        <h2 class="title2">Coach tips</h2>
        <div class="card">
          <Show when={st().jtbd && JTBD_TIPS[st().jtbd!]}>
            <p class="caption" style={{ margin: '6px 0', color: 'var(--accent)' }}>• {JTBD_TIPS[st().jtbd!]}</p>
          </Show>
          <For each={r.tips}>{(t) => <p class="caption" style={{ margin: '6px 0' }}>• {t}</p>}</For>
        </div>
      </Show>
    </div>
  );
}
