export interface Theme {
  bg: string; surface: string; accent: string; accentDim: string;
  danger: string; hint?: string; text: string; textDim: string;
}

export interface PacePhase { label: string; sec: number; }

export interface Dose {
  type: 'time' | 'reps';
  sec?: [number, number];      // per-round seconds range (time); optional when pace+rounds
  rounds?: number | [number, number];
  pace?: PacePhase[];          // guided phases per round (breathe 4-7-8...) or looping when sec is set
  sets?: number;               // reps
  reps?: [number, number];
  downSec?: number;            // eccentric tempo
  restSec?: number;
}

export interface Exercise {
  id: string; name: string; alt?: string;
  cues: string[];
  dose: Dose;
  ladder?: string[];
  animation?: string;          // glyph key, or 'icon:<lucide-name>'
  image?: string;              // data:image/(png|jpeg|webp|gif);base64,... (mutually exclusive with animation)
  variants?: string[];         // e.g. pull-up / push-up / squat
}

export interface Phase { id: string; name: string; blurb: string; exercises: Exercise[]; }

export interface Slot { days: string[]; phases: string[]; }

export interface Tier { max: number; label: string; level: number; }

export interface Descriptor {
  id: string; version: number;
  name: string; tagline: string;
  icon?: string;               // lucide icon name for the routine's card visual
  source?: { video?: string };
  theme: Theme;
  assessment: {
    test: string; testName: string; instructions: string[]; tiers: Tier[]; retestWeeks: number;
    mode?: 'timer' | 'manual';   // timer = live stopwatch (hang); manual = user enters a number measured outside the app
    unit?: string;               // manual mode: unit shown next to the input ('min', '/10', 'bpm')
    startLabel?: string; stopLabel?: string;
  };
  phases: Phase[];
  schedule: { slots: Slot[]; sessionMin: [number, number] };
  safety: { checkIn: { id: string; label: string; tone: 'ok' | 'warn' | 'stop' }[]; deload: { weeks: number; note: string } };
  tips?: string[];
  i18n?: Record<string, RoutineI18n>;
}

export interface RoutineI18n {
  name?: string; tagline?: string;
  assessment?: { testName?: string; instructions?: string[]; startLabel?: string; stopLabel?: string; tiers?: string[] };
  phases?: Record<string, { name?: string; blurb?: string; exercises?: Record<string, { name?: string; alt?: string; cues?: string[]; ladder?: string[]; variants?: string[]; pace?: string[] }> }>;
  safety?: { checkIn?: Record<string, string>; deloadNote?: string };
  tips?: string[];
}

export interface RoutineMeta { id: string; order: number; }
