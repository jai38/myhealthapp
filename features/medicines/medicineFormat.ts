// Dates and times for the medicine screens. Pure: no React, no clock reads (`nowMs` is always a
// parameter). Schedule times are wall-clock 'HH:mm' in the schedule's own time zone (D3). A dose is SHOWN at the
// moment it is due in the phone's zone, because that is when the reminder rings (D7, `shownDoseTime`): Today, S07,
// Medications and Medicine details all use it, so they cannot disagree. When the phone's zone differs from the
// schedule's, the schedule's own wall-clock time follows as a quiet note ("7:30 AM India time"). "Today" is the
// date in the zone the app asks with.
import type { PartialDate } from '../../design/components/Inputs/partialDate';
import { formatTime12 } from '../../design/components/Inputs/time';
import { t, type StringKey } from '../../design/strings';
import type { NextDose } from '../../services/medicines/medicine-types';

const FALLBACK_ZONE = 'Asia/Kolkata';

/** The phone's IANA zone, sent when scheduling and as ?timeZone= (D3). */
export function deviceTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && zone.length > 0 ? zone : FALLBACK_ZONE;
  } catch {
    return FALLBACK_ZONE;
  }
}

function partsIn(ms: number, timeZone: string): Record<string, string> {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const out: Record<string, string> = {};
  for (const p of fmt.formatToParts(new Date(ms))) out[p.type] = p.value;
  return out;
}

/** 'YYYY-MM-DD' of an instant in a zone. */
export function dateInZone(ms: number, timeZone: string): string {
  const p = partsIn(ms, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** The clock time of an instant in a zone, 'HH:mm'. */
export function hhmmInZone(ms: number, timeZone: string): string {
  const p = partsIn(ms, timeZone);
  return `${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}

/** The instant a wall-clock date and 'HH:mm' (or '24:00') is, in a zone. */
export function wallClockToMs(date: string, hhmmValue: string, timeZone: string): number | null {
  const d = parseDate(date);
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmmValue);
  if (!d || !m) return null;
  const asUtc = Date.UTC(d.y, d.m - 1, d.d, Number(m[1]), Number(m[2]));
  // The zone's offset at (about) that moment, then once more at the corrected moment (daylight saving edges).
  let guess = asUtc;
  for (let i = 0; i < 2; i++) guess = asUtc - offsetMinutesAt(guess, timeZone) * 60_000;
  return guess;
}

/** A zone's offset from UTC at an instant, in minutes (+330 for India). */
export function offsetMinutesAt(ms: number, timeZone: string): number {
  const p = partsIn(ms, timeZone);
  const wall = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), p.hour === '24' ? 0 : Number(p.hour), Number(p.minute));
  return Math.round((wall - Math.floor(ms / 60_000) * 60_000) / 60_000);
}

/** "India time" for +05:30 or Asia/Kolkata; "UTC+4" or "UTC-3:30" for any other offset. */
export function zoneLabel(offsetMinutes: number, ianaZone?: string | null): string {
  if (ianaZone === 'Asia/Kolkata' || (!ianaZone && offsetMinutes === 330)) return t('time.zone.india');
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(offsetMinutes);
  const h = Math.floor(abs / 60);
  const mm = abs % 60;
  return t('time.zone.utc', { offset: `${sign}${h}${mm ? `:${String(mm).padStart(2, '0')}` : ''}` });
}

/** The one way a time of a dose or a schedule is shown (D7): the phone's clock, and a note when the schedule's differs. */
export interface ShownTime {
  /** "2:00 AM", in the phone's zone: when the reminder rings. */
  time: string;
  /** 'YYYY-MM-DD' of that moment in the phone's zone. */
  date: string;
  /** "7:30 AM India time" when the schedule's zone differs from the phone's, else null. */
  note: string | null;
}

/** Joins a shown time and its note for one line: "2:00 AM (7:30 AM India time)". */
export function timeWithNote(shown: Pick<ShownTime, 'time' | 'note'>): string {
  return shown.note ? t('time.withNote', { time: shown.time, note: shown.note }) : shown.time;
}

/**
 * A dose at the moment it is due, in the phone's zone, with the schedule's own wall-clock time as a note when the two
 * zones differ. `scheduledDate`/`scheduledTime` are the schedule's wall clock; `scheduledAt` is the instant.
 * Never changes which dose it is or its status (rules 14 and 15).
 */
export function shownDoseTime(
  dose: { scheduledDate: string; scheduledTime: string; scheduledAt: string },
  deviceZone: string,
  scheduleZone?: string | null,
): ShownTime {
  const ms = Date.parse(dose.scheduledAt);
  if (Number.isNaN(ms)) return { time: clock(dose.scheduledTime), date: dose.scheduledDate, note: null };
  const time = hhmmInZone(ms, deviceZone);
  const date = dateInZone(ms, deviceZone);
  const wallMs = wallClockToMs(dose.scheduledDate, dose.scheduledTime, 'UTC');
  const scheduleOffset = wallMs === null ? null : Math.round((wallMs - ms) / 60_000);
  const deviceOffset = offsetMinutesAt(ms, deviceZone);
  const differs = scheduleOffset !== null && scheduleOffset !== deviceOffset;
  const wall = dose.scheduledTime === '24:00' ? '00:00' : dose.scheduledTime;
  const note = differs ? t('time.note', { time: clock(wall), zone: zoneLabel(scheduleOffset, scheduleZone) }) : null;
  return { time: clock(time), date, note };
}

/**
 * A schedule's own wall-clock time ("07:30" in its zone) on a given day, shown in the phone's zone. The day matters
 * only for daylight saving. Same note rule as `shownDoseTime`.
 */
export function shownScheduleTime(hhmmValue: string, scheduleZone: string, deviceZone: string, onDate: string): ShownTime {
  const ms = wallClockToMs(onDate, hhmmValue, scheduleZone);
  if (ms === null) return { time: clock(hhmmValue), date: onDate, note: null };
  const shownHhmm = hhmmInZone(ms, deviceZone);
  const differs = offsetMinutesAt(ms, scheduleZone) !== offsetMinutesAt(ms, deviceZone);
  const note = differs ? t('time.note', { time: clock(hhmmValue), zone: zoneLabel(offsetMinutesAt(ms, scheduleZone), scheduleZone) }) : null;
  return { time: clock(shownHhmm), date: dateInZone(ms, deviceZone), note };
}

/** A schedule's times joined for one line, each shown in the phone's zone (one formatter, D8). Raw wall clock when no zone is known. */
export function shownTimesLine(times: readonly string[], scheduleZone: string | null | undefined, deviceZone: string | null | undefined, onDate: string): string {
  if (!scheduleZone || !deviceZone) return times.map(clock).join(' · ');
  return times.map((x) => timeWithNote(shownScheduleTime(x, scheduleZone, deviceZone, onDate))).join(' · ');
}

export function parseDate(date: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

export function addDays(date: string, n: number): string {
  const p = parseDate(date);
  if (!p) return date;
  return new Date(Date.UTC(p.y, p.m - 1, p.d + n)).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const a = parseDate(from);
  const b = parseDate(to);
  if (!a || !b) return 0;
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
}

/** ISO weekday of a 'YYYY-MM-DD': 1 Monday to 7 Sunday. */
export function isoWeekday(date: string): number {
  const p = parseDate(date);
  if (!p) return 1;
  const js = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  return js === 0 ? 7 : js;
}

export function weekdayName(n: number): string {
  return t(`med.weekday.${n}` as StringKey);
}

/** '8:00 PM' from 'HH:mm'. '24:00' is midnight ending its date: '12:00 AM'. */
export function clock(hhmmValue: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmmValue);
  if (!m) return hhmmValue;
  const hour = Number(m[1]) % 24;
  return formatTime12({ hour, minute: Number(m[2]) }, t('time.am'), t('time.pm'));
}

export function hhmm(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** '23 Nov', with the year when it is not the year of `today`. */
export function shortDate(date: string, today: string): string {
  const p = parseDate(date);
  if (!p) return date;
  const month = t(`month.${p.m}` as StringKey);
  const base = `${p.d} ${month}`;
  const todayYear = parseDate(today)?.y;
  return todayYear === p.y ? base : `${base} ${p.y}`;
}

/** 'Jan 2025' from 'YYYY-MM'. */
export function monthYear(month: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) return month;
  return `${t(`month.${Number(m[2])}` as StringKey)} ${m[1]}`;
}

/** 'today', 'yesterday', a weekday within the last 6 days, else '2 Nov'. */
export function whenWord(date: string, today: string): string {
  const diff = daysBetween(date, today);
  if (diff === 0) return t('med.when.today');
  if (diff === 1) return t('med.when.yesterday');
  if (diff > 1 && diff < 7) return weekdayName(isoWeekday(date));
  return shortDate(date, today);
}

/** The next dose line: "8:00 PM", "tomorrow, 8:00 AM", "Sun, 9:00 AM", "12 Dec, 9:00 AM". */
export function nextWhen(next: NextDose, today: string, deviceZone: string): string {
  const shown = shownDoseTime(next, deviceZone);
  const time = timeWithNote(shown);
  const diff = daysBetween(today, shown.date);
  if (diff <= 0) return time;
  if (diff === 1) return t('med.row.nextTomorrow', { time });
  const day = diff < 7 ? weekdayName(isoWeekday(shown.date)) : shortDate(shown.date, today);
  return t('med.row.nextDay', { day, time });
}

export function partialToIso(d: PartialDate | null): string | null {
  if (!d || d.month === undefined || d.day === undefined) return null;
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

export function isoToPartial(date: string): PartialDate | null {
  const p = parseDate(date);
  return p ? { year: p.y, month: p.m, day: p.d } : null;
}

/** Whether 'YYYY-MM-DD' is a real calendar date. */
export function isRealDate(date: string): boolean {
  const p = parseDate(date);
  if (!p) return false;
  const back = new Date(Date.UTC(p.y, p.m - 1, p.d));
  return back.getUTCFullYear() === p.y && back.getUTCMonth() === p.m - 1 && back.getUTCDate() === p.d;
}
