// Dates and times for the medicine screens. Pure: no React, no clock reads (`nowMs` is always a
// parameter). Schedule times are wall-clock 'HH:mm' in the schedule's own time zone (D3), so they are
// formatted as written and never converted. "Today" is the date in the zone the app asks with.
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
export function nextWhen(next: NextDose, today: string): string {
  const time = clock(next.scheduledTime);
  const diff = daysBetween(today, next.scheduledDate);
  if (diff <= 0) return time;
  if (diff === 1) return t('med.row.nextTomorrow', { time });
  const day = diff < 7 ? weekdayName(isoWeekday(next.scheduledDate)) : shortDate(next.scheduledDate, today);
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
