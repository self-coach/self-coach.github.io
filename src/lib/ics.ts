import type { Descriptor } from './types';
import { deepLink } from './router';

const WD_ICS: Record<string, string> = {
  mon: 'MO', tue: 'TU', wed: 'WE', thu: 'TH', fri: 'FR', sat: 'SA', sun: 'SU',
};

function esc(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\,').replace(/\n/g, '\\n');
}

function stamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export interface CalEvent {
  uid: string; summary: string; description: string; url: string;
  start: Date; durationMin: number; rrule: string;
}

function vevent(e: CalEvent) {
  const end = new Date(e.start.getTime() + e.durationMin * 60000);
  return [
    'BEGIN:VEVENT',
    'UID:' + e.uid,
    'DTSTAMP:' + stamp(new Date()),
    'DTSTART:' + stamp(e.start),
    'DTEND:' + stamp(end),
    'SUMMARY:' + esc(e.summary),
    'DESCRIPTION:' + esc(e.description),
    'URL:' + e.url,
    'RRULE:' + e.rrule,
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + esc(e.summary),
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');
}

export function buildICS(events: CalEvent[], name: string) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Self Coach//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:' + esc(name),
    ...events.map(vevent),
    'END:VCALENDAR',
  ].join('\r\n');
}

/** Next Date matching weekday (mon..sun) at hh:mm */
export function nextOccurrence(day: string, hhmm: string) {
  const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const target = days.indexOf(day);
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  let add = (target - d.getDay() + 7) % 7;
  if (add === 0 && d.getTime() < Date.now()) add = 7;
  d.setDate(d.getDate() + add);
  return d;
}

export function routineEvents(desc: Descriptor, schedule: { days: string[]; time: string }[], sessionMin: number, retestWeeks: number): CalEvent[] {
  const evts: CalEvent[] = [];
  schedule.forEach((slot, i) => {
    if (!slot.days.length) return;
    const phaseNames = desc.schedule.slots[i].phases
      .map(pid => desc.phases.find(p => p.id === pid)?.name ?? pid).join(' + ');
    const start = nextOccurrence(slot.days[0], slot.time);
    evts.push({
      uid: desc.id + '-slot' + i + '@selfcoach',
      summary: 'Self Coach · ' + desc.name + ' — ' + phaseNames,
      description: 'Open your session: ' + deepLink('r', desc.id, 'session', 'today'),
      url: deepLink('r', desc.id, 'session', 'today'),
      start,
      durationMin: sessionMin,
      rrule: 'FREQ=WEEKLY;BYDAY=' + slot.days.map(d => WD_ICS[d]).join(','),
    });
  });
  const firstTime = schedule[0]?.time ?? '18:00';
  const retestStart = new Date(Date.now() + retestWeeks * 7 * 86400000);
  const [h, m] = firstTime.split(':').map(Number);
  retestStart.setHours(h, m, 0, 0);
  evts.push({
    uid: desc.id + '-retest@selfcoach',
    summary: 'Self Coach · ' + desc.name + ' — Retest: ' + desc.assessment.testName,
    description: '4-week benchmark retest. Open: ' + deepLink('r', desc.id, 'assess'),
    url: deepLink('r', desc.id, 'assess'),
    start: retestStart,
    durationMin: 10,
    rrule: 'FREQ=WEEKLY;INTERVAL=' + retestWeeks,
  });
  return evts;
}

export function downloadICS(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
