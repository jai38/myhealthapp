// Phase 8 T2 (D1, D2): the reminder slot model. Pure: no React, no clock reads, no native module.
// From the person's courses it works out which notifications the phone should have scheduled, as data.
// Only ACTIVE courses whose current schedule has `remindersOn: true` make a slot. Doses at the same
// minute share one slot (D2). The phone holds at most 60 notifications, the last being the keep-going
// notification, and looks 4 days ahead, whichever ends first (D1).
//
// Schedule times are wall-clock times in `schedule.timeZone` (api.md, D3) and are turned into instants
// there, so a reminder rings when the dose's own time comes. Nothing here reads or writes a dose: a
// reminder is only ever a prompt (rules 14 and 15). Amounts are never part of the text.
import { t } from '../../design/strings';
import type { Course } from '../medicines/medicine-types';

export const MAX_SCHEDULED = 60;
export const HORIZON_DAYS = 4;
/** How far past the window we look for the dose that the keep-going notification stands in for. */
const LOOKAHEAD_DAYS = 35;
const MINUTE = 60_000;
const DAY = 86_400_000;

export type EveryHoursReminder = 'every_dose' | 'first_dose';

/** The part of a course the slot model reads. */
export type ReminderCourse = Pick<Course, 'id' | 'status' | 'nameAsWritten' | 'strength'> & {
  schedule:
    | (Pick<
        NonNullable<Course['schedule']>,
        'asNeeded' | 'times' | 'days' | 'intervalDays' | 'everyHours' | 'startDate' | 'endDate' | 'timeZone' | 'remindersOn'
      > & { everyHoursReminder?: EveryHoursReminder | null })
    | null;
};

export interface ReminderSlot {
  /** Stable for the same instant and the same text, so scheduling again changes nothing. */
  id: string;
  type: 'dose' | 'keepGoing';
  /** The instant it rings, as milliseconds, always on a whole minute. */
  at: number;
  title: string;
  /** Empty when the text has no second line. */
  body: string;
  /** Course ids in the group. Ids only, never names; empty for keep-going. */
  courseIds: string[];
}

export interface SlotPlan {
  slots: ReminderSlot[];
  /** The last instant the person is covered to; null when no slot was made. */
  coveredUntil: number | null;
}

export interface PlanOptions {
  now: number;
  showNames: boolean;
  /** The zone used to write the date in the keep-going text. The phone's own zone. */
  displayZone: string;
  maxScheduled?: number;
  horizonDays?: number;
  /** `${courseId}|${instant}` of doses already recorded: they are not reminded (T5-12). */
  recorded?: ReadonlySet<string>;
}

// ---- Wall clock to instant -----------------------------------------------------------------------

function zoneParts(ms: number, timeZone: string): { y: number; mo: number; d: number; h: number; mi: number } {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const o: Record<string, number> = {};
  for (const p of fmt.formatToParts(new Date(ms))) if (p.type !== 'literal') o[p.type] = Number(p.value);
  return { y: o.year!, mo: o.month!, d: o.day!, h: o.hour === 24 ? 0 : o.hour!, mi: o.minute! };
}

/** The offset of a zone from UTC at an instant, in milliseconds. */
function offsetAt(ms: number, timeZone: string): number {
  const p = zoneParts(ms, timeZone);
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) - Math.floor(ms / MINUTE) * MINUTE;
}

/** The instant a wall-clock time reads in a zone. Null when the zone is unknown. */
export function instantOf(date: string, hour: number, minute: number, timeZone: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hour, minute);
  try {
    let guess = wall - offsetAt(wall, timeZone);
    // A second pass settles it where the offset changes between the guess and the answer.
    guess = wall - offsetAt(guess, timeZone);
    return guess;
  } catch {
    return null;
  }
}

function dateIn(ms: number, timeZone: string): string {
  const p = zoneParts(ms, timeZone);
  return `${p.y}-${String(p.mo).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

function addDays(date: string, n: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)!;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + n)).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  const f = /^(\d{4})-(\d{2})-(\d{2})$/.exec(from)!;
  const g = /^(\d{4})-(\d{2})-(\d{2})$/.exec(to)!;
  return Math.round((Date.UTC(+g[1]!, +g[2]! - 1, +g[3]!) - Date.UTC(+f[1]!, +f[2]! - 1, +f[3]!)) / DAY);
}

/** ISO weekday of a date, 1 Monday to 7 Sunday. */
function isoWeekday(date: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)!;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
  return d === 0 ? 7 : d;
}

// ---- One course's dose instants -------------------------------------------------------------------

function parseTime(time: string): { h: number; m: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (mi > 59 || h > 24 || (h === 24 && mi !== 0)) return null;
  return { h, m: mi };
}

/** True when this course should ring at all: ACTIVE, with a timed schedule and the person's switch on. */
export function remindsAt(c: ReminderCourse): boolean {
  return c.status === 'ACTIVE' && !!c.schedule && c.schedule.remindersOn === true && !c.schedule.asNeeded && c.schedule.times.length > 0;
}

/** The times of the day a course rings at. Every few hours may ring at the first dose only. */
export function ringTimes(c: ReminderCourse): string[] {
  const s = c.schedule;
  if (!s) return [];
  const times = [...s.times].sort();
  if (s.everyHours && s.everyHoursReminder === 'first_dose') return times.slice(0, 1);
  return times;
}

/** Every instant a course rings at from `from` (inclusive) to `until` (inclusive), ascending. */
export function courseInstants(c: ReminderCourse, from: number, until: number): number[] {
  if (!remindsAt(c)) return [];
  const s = c.schedule!;
  const zone = s.timeZone;
  const times = ringTimes(c);
  const out: number[] = [];
  let date: string;
  let last: string;
  try {
    // One day either side: a 24:00 dose belongs to the date it ends, and the zone may be ahead of or behind the phone.
    date = addDays(dateIn(from, zone), -1);
    last = addDays(dateIn(until, zone), 1);
  } catch {
    return [];
  }
  for (; date <= last; date = addDays(date, 1)) {
    if (date < s.startDate) continue;
    if (s.endDate && date > s.endDate) break;
    if (s.days.length > 0 && !s.days.includes(isoWeekday(date))) continue;
    if (s.intervalDays && s.intervalDays > 1 && daysBetween(s.startDate, date) % s.intervalDays !== 0) continue;
    for (const time of times) {
      const p = parseTime(time);
      if (!p) continue;
      // '24:00' is midnight ending its date: the next day's 00:00.
      const at = p.h === 24 ? instantOf(addDays(date, 1), 0, 0, zone) : instantOf(date, p.h, p.m, zone);
      if (at !== null && at >= from && at <= until) out.push(at);
    }
  }
  return out.sort((a, b) => a - b);
}

// ---- Text -----------------------------------------------------------------------------------------

/** Name and strength as the Medications list shows them. A strength already in the name is not repeated. */
export function displayName(c: Pick<ReminderCourse, 'nameAsWritten' | 'strength'>): string {
  const name = c.nameAsWritten.trim();
  const strength = c.strength?.trim();
  if (!strength || name.toLowerCase().includes(strength.toLowerCase())) return name;
  return `${name} ${strength}`;
}

export function doseText(group: ReminderCourse[], showNames: boolean): { title: string; body: string } {
  if (!showNames) {
    return {
      title: t(group.length > 1 ? 'reminders.dose.titleMany' : 'reminders.dose.titleOne'),
      body: t('reminders.dose.bodyGeneric'),
    };
  }
  const names = group.map(displayName).sort((a, b) => a.localeCompare(b));
  return {
    title: t('reminders.dose.titleNamed', { name: names[0]! }),
    body: names.length > 1 ? t('reminders.dose.bodyMore', { count: names.length - 1 }) : '',
  };
}

function shortDateIn(ms: number, zone: string): string {
  const p = zoneParts(ms, zone);
  return `${p.d} ${t(`month.${p.mo}` as Parameters<typeof t>[0])}`;
}

/** A short stable hash, so a slot whose text changed gets a new id and is scheduled again. */
function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export const SLOT_PREFIX = 'ayo-rem-';

function slotId(type: ReminderSlot['type'], at: number, title: string, body: string, ids: string[]): string {
  return `${SLOT_PREFIX}${type === 'keepGoing' ? 'keep' : 'dose'}-${Math.floor(at / MINUTE)}-${hash(`${title}|${body}|${ids.join(',')}`)}`;
}

// ---- The plan -------------------------------------------------------------------------------------

/**
 * The notifications the phone should hold, soonest first. At most `maxScheduled` (60) and nothing past
 * `horizonDays` (4) from `now`; the last is the keep-going notification whenever more doses lie beyond.
 * It rings at the time of the first dose that was left out, so the person is told as reminders stop.
 */
export function planSlots(courses: ReadonlyArray<ReminderCourse>, opts: PlanOptions): SlotPlan {
  const max = opts.maxScheduled ?? MAX_SCHEDULED;
  const horizon = opts.now + (opts.horizonDays ?? HORIZON_DAYS) * DAY;
  const start = Math.ceil(opts.now / MINUTE) * MINUTE + MINUTE; // never the minute we are in
  const eligible = courses.filter(remindsAt);

  // Group by minute over the window and a day beyond it; the long look-ahead only when that holds no dose left out
  // (T3-32: with many medicines, expanding 35 days on every top-up is slow).
  const groupUntil = (until: number) => {
    const groups = new Map<number, ReminderCourse[]>();
    for (const c of eligible) {
      for (const at of courseInstants(c, start, until)) {
        if (opts.recorded?.has(`${c.id}|${at}`)) continue;
        const list = groups.get(at);
        if (list) {
          if (!list.includes(c)) list.push(c);
        } else groups.set(at, [c]);
      }
    }
    return { groups, times: [...groups.keys()].sort((a, b) => a - b) };
  };
  let { groups, times } = groupUntil(horizon + DAY);
  if (!times.some((at) => at > horizon) && times.length < max) ({ groups, times } = groupUntil(opts.now + LOOKAHEAD_DAYS * DAY));

  const inWindow = times.filter((at) => at <= horizon).slice(0, Math.max(0, max - 1));
  // `times` is sorted and `inWindow` is its prefix, so the first one left out is the next.
  const next = times[inWindow.length];
  const slots: ReminderSlot[] = inWindow.map((at) => {
    const group = groups.get(at)!;
    const { title, body } = doseText(group, opts.showNames);
    const courseIds = group.map((c) => c.id).sort();
    return { id: slotId('dose', at, title, body, courseIds), type: 'dose', at, title, body, courseIds };
  });

  const coveredUntil = inWindow.length > 0 ? inWindow[inWindow.length - 1]! : null;
  if (next !== undefined) {
    // More doses lie beyond what we hold: end with the keep-going notification at that dose's time.
    const title = t('reminders.keepGoing.title');
    const body = t('reminders.keepGoing.body', { date: shortDateIn(coveredUntil ?? opts.now, opts.displayZone) });
    slots.push({ id: slotId('keepGoing', next, title, body, []), type: 'keepGoing', at: next, title, body, courseIds: [] });
  }
  return { slots, coveredUntil };
}
