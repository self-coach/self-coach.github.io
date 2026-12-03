import { For, createSignal } from 'solid-js';
import { getRoutine } from '../lib/descriptor';
import { loadState, saveState, WEEKDAYS } from '../lib/store';
import { nav } from '../lib/router';
import { t, dayLabels } from '../lib/i18n';
import { themeVars, slotsFor } from './RoutineHome';
import { buildICS, downloadICS, routineEvents } from '../lib/ics';

export default function Schedule(props: { id: string }) {
  const r = getRoutine(props.id)!;
  const st0 = loadState(r.id);
  const init = slotsFor(r, st0).map(s => ({ days: [...s.days], time: s.time }));
  const [slots, setSlots] = createSignal(init);
  const [mins, setMins] = createSignal(st0.sessionMin ?? r.schedule.sessionMin[0]);
  const [exported, setExported] = createSignal(false);

  // Solid 2.0: signal writes are not guaranteed readable synchronously in the
  // same handler — persist takes the next value explicitly.
  function persist(nextSlots: { days: string[]; time: string }[], nextMins: number) {
    const st = loadState(r.id);
    st.schedule = nextSlots.map(s => ({ days: s.days, time: s.time }));
    st.sessionMin = nextMins;
    saveState(r.id, st);
  }

  function toggleDay(i: number, d: string) {
    const next = slots().map((s, j) => j !== i ? s : ({
      ...s,
      days: s.days.includes(d) ? s.days.filter(x => x !== d) : [...s.days, d],
    }));
    setSlots(next);
    persist(next, mins());
  }

  function setTime(i: number, t: string) {
    const next = slots().map((s, j) => j !== i ? s : ({ ...s, time: t }));
    setSlots(next);
    persist(next, mins());
  }

  function exportICS() {
    persist(slots(), mins());
    const evts = routineEvents(r, slots(), mins(), r.assessment.retestWeeks);
    downloadICS('self-coach-' + r.id + '.ics', buildICS(evts, 'Self Coach · ' + r.name));
    const st = loadState(r.id);
    st.remindersSetAt = new Date().toISOString().slice(0, 10);
    saveState(r.id, st);
    setExported(true);
  }

  const phaseName = (pid: string) => r.phases.find(p => p.id === pid)?.name ?? pid;

  return (
    <div style={themeVars(r)}>
      <div class="navbar">
        <button class="back" aria-label={t('common.back')} onClick={() => nav('r', r.id)}>‹ {r.name}</button>
      </div>
      <h1 class="large-title">{t('sched.title')}</h1>
      <p class="dim">{t('sched.sub')}</p>

      <For each={slots()}>
        {(slot, i) => (
          <div class="card">
            <div class="headline">{r.schedule.slots[i()].phases.map(phaseName).join(' + ')}</div>
            <div class="week">
              <For each={WEEKDAYS}>
                {(d, di) => (
                  <div
                    class={'day tappable' + (slot.days.includes(d) ? ' selected' : '')}
                    onClick={() => toggleDay(i(), d)}
                  >{dayLabels()[di()]}</div>
                )}
              </For>
            </div>
            <div class="row">
              <span class="caption">{t('sched.reminderTime')}</span>
              <input type="time" value={slot.time} onChange={(e) => setTime(i(), e.currentTarget.value)} />
            </div>
          </div>
        )}
      </For>

      <div class="card">
        <div class="row">
          <span class="caption">{t('sched.sessionLen')}</span>
          <input type="number" min="5" max="90" value={mins()} onInput={(e) => { const v = parseInt(e.currentTarget.value) || r.schedule.sessionMin[0]; setMins(v); persist(slots(), v); }} style={{ width: '90px' }} />
        </div>
      </div>

      <button class="btn" onClick={exportICS}>{t('sched.export')}</button>
      <p class="caption center">{t('sched.explain', { n: r.assessment.retestWeeks })}</p>
      {exported() && <p class="caption center" style={{ color: 'var(--accent)' }}>{t('sched.done')}</p>}
    </div>
  );
}
