export interface RoutineState {
  level: number | null;
  hangBest: number | null;
  lastRetest: string | null;
  schedule: { days: string[]; time: string }[] | null; // per descriptor slot index
  sessionMin: number | null;
  completed: Record<string, string[]>; // ISO date -> phase ids done
  deloadUntil: string | null;
  deloadWeeks: string[];               // ISO week keys frozen by deload
  checkIns: Record<string, string>;    // ISO date -> checkIn id
  jtbd: string | null;                 // what brings the user here
  hangHistory: { d: string; s: number }[]; // assessment history (date, seconds)
  remindersSetAt: string | null;       // ISO date of last .ics export
}

const blank = (): RoutineState => ({
  level: null, hangBest: null, lastRetest: null,
  schedule: null, sessionMin: null,
  completed: {}, deloadUntil: null, deloadWeeks: [], checkIns: {},
  jtbd: null, hangHistory: [], remindersSetAt: null,
});

// Global (not per-routine) dismissed contextual tips
const TIPS_KEY = 'selfcoach:tips';
export function dismissedTips(): string[] {
  try { return JSON.parse(localStorage.getItem(TIPS_KEY) ?? '[]'); } catch { return []; }
}
export function dismissTip(id: string) {
  localStorage.setItem(TIPS_KEY, JSON.stringify([...new Set([...dismissedTips(), id])]));
}

const key = (id: string) => 'selfcoach:' + id;

export function loadState(id: string): RoutineState {
  try {
    const raw = localStorage.getItem(key(id));
    return raw ? { ...blank(), ...JSON.parse(raw) } : blank();
  } catch { return blank(); }
}

export function saveState(id: string, s: RoutineState) {
  localStorage.setItem(key(id), JSON.stringify(s));
}

/** Wipe all progress for a routine (level, history, streak, schedule) — keeps the routine itself. */
export function resetState(id: string) {
  localStorage.removeItem(key(id));
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const todayWeekday = () => WEEKDAYS[(new Date().getDay() + 6) % 7];

export function isoWeekKey(d: Date): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const ftDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - ftDayNum + 3);
  const week = 1 + Math.round((date.getTime() - firstThursday.getTime()) / (7 * 86400000));
  return date.getUTCFullYear() + '-W' + String(week).padStart(2, '0');
}

/** Weekly-consistency streak: counts consecutive training weeks; the current
 *  week never breaks it (still in progress); deload weeks freeze, not break. */
export function computeStreak(st: RoutineState): number {
  const weeksDone = new Set(Object.keys(st.completed).map(k => isoWeekKey(new Date(k + 'T12:00:00'))));
  const frozen = new Set(st.deloadWeeks ?? []);
  let streak = 0;
  const cursor = new Date();
  if (weeksDone.has(isoWeekKey(cursor))) streak++;
  cursor.setDate(cursor.getDate() - 7);
  for (let i = 0; i < 260; i++) {
    const key = isoWeekKey(cursor);
    if (weeksDone.has(key)) streak++;
    else if (!frozen.has(key)) break;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

/** Days completed within the current ISO week (for the week ring). */
export function doneDaysThisWeek(st: RoutineState): string[] {
  const nowKey = isoWeekKey(new Date());
  return Object.keys(st.completed).filter(k => isoWeekKey(new Date(k + 'T12:00:00')) === nowKey)
    .map(k => WEEKDAYS[(new Date(k + 'T12:00:00').getDay() + 6) % 7]);
}
