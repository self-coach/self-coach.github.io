export interface RoutineState {
  level: number | null;
  hangBest: number | null;
  lastRetest: string | null;
  schedule: { days: string[]; time: string }[] | null; // per descriptor slot index
  sessionMin: number | null;
  completed: Record<string, string[]>; // ISO date -> phase ids done
  deloadUntil: string | null;
  checkIns: Record<string, string>;    // ISO date -> checkIn id
}

const blank = (): RoutineState => ({
  level: null, hangBest: null, lastRetest: null,
  schedule: null, sessionMin: null,
  completed: {}, deloadUntil: null, checkIns: {},
});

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

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const todayWeekday = () => WEEKDAYS[(new Date().getDay() + 6) % 7];
