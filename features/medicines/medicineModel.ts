// Pure model for the Medications tab (M01) and Medication details (M02). No React, no clock reads.
// Words come from ST-01 v1.1. Dose status is worked out on the server (D2); here it is only mapped to
// the existing doseStatusDisplay. Nothing here ever makes a dose Taken (rules 14, 15).
import {
  courseStatusDisplay,
  doseStatusDisplay,
  type DoseDisplayState,
  type StatusDisplay,
} from '../../design/status';
import { t } from '../../design/strings';
import type { Course, CourseDetail, Dose, IntakeEntry, Schedule } from '../../services/medicines/medicine-types';
import {
  addDays,
  clock,
  daysBetween,
  dateInZone,
  hhmmInZone,
  isoWeekday,
  anyZoneDiffers,
  nextWhen,
  shownDoseTime,
  shownScheduleTime,
  shortDate,
  shownTimesLine,
  weekdayName,
  whenWord,
  wallClockToMs,
} from './medicineFormat';

export const SEE_ALL_LIMIT = 3;

export function courseMeta(c: Pick<Course, 'strength' | 'form'>): string {
  return [c.strength, c.form].filter((x): x is string => !!x && x.trim().length > 0).join(' · ');
}

/** Search over the name as written (rule 12: never the guessed normalized name). */
export function matchesSearch(c: Pick<Course, 'nameAsWritten'>, q: string): boolean {
  const needle = q.trim().toLowerCase();
  return needle === '' || c.nameAsWritten.toLowerCase().includes(needle);
}

/** True when a course's next dose or schedule times are in a zone other than the phone's (one list note, not a second time per row). */
export function courseZoneDiffers(c: Pick<Course, 'status' | 'nextDose' | 'schedule'>, today: string, deviceZone: string): boolean {
  if (c.nextDose && anyZoneDiffers([shownDoseTime(c.nextDose, deviceZone)])) return true;
  const s = c.schedule;
  return !!s && !s.asNeeded && s.times.some((x) => shownScheduleTime(x, s.timeZone, deviceZone, today).differs);
}

/** "Next: 8:00 PM" for an active scheduled course; null when it has no next dose. */
export function nextLine(c: Course, today: string, deviceZone: string): string | null {
  if (c.status !== 'ACTIVE' || !c.nextDose) return null;
  return t('med.row.next', { when: nextWhen(c.nextDose, today, deviceZone) });
}

export function endsLine(c: Course, today: string): string | null {
  const end = c.schedule?.endDate;
  if (c.status !== 'ACTIVE' || !end) return null;
  return t('med.row.ends', { date: shortDate(end, today) });
}

export function pausedLine(c: Course, today: string): string | null {
  if (c.status !== 'PAUSED') return null;
  return t('med.row.pausedSince', { date: c.pausedSince ? shortDate(c.pausedSince, today) : '' }).trim();
}

/** The date a History row sits under: its latest activity. */
export function activityDate(c: Course, timeZone: string): string {
  if (c.lastTakenAt) return dateInZone(new Date(c.lastTakenAt).getTime(), timeZone);
  if (c.stoppedOn) return c.stoppedOn;
  if (c.completedOn) return c.completedOn;
  if (c.schedule?.endDate && c.status === 'COMPLETED') return c.schedule.endDate;
  return dateInZone(new Date(c.updatedAt).getTime(), timeZone);
}

/**
 * The line under a "Prescribed, not started" row (M01 v1.1 §5B). The course carries no doctor name or
 * prescription date yet (a ui-needs row), so only the day it was saved is shown: nothing is made up.
 */
export function notStartedLine(c: Course, today: string, timeZone: string): string {
  const day = dateInZone(new Date(c.createdAt).getTime(), timeZone);
  return t(c.source === 'PRESCRIBED' ? 'med.history.notStartedFromRx' : 'med.history.notStartedSaved', { date: shortDate(day, today) });
}

/** The second line of a History row (M01 v1.1 §5A). Only what the course really holds. */
export function historyLine(c: Course, today: string, timeZone: string): string {
  if (c.whenNeeded) {
    if (c.lastTakenAt) {
      const d = dateInZone(new Date(c.lastTakenAt).getTime(), timeZone);
      return t('med.history.whenNeededLast', { when: whenWord(d, today) });
    }
    return t('med.history.whenNeeded');
  }
  if (c.status === 'DISCONTINUED') {
    return t('med.history.stoppedOn', { date: c.stoppedOn ? shortDate(c.stoppedOn, today) : '' }).trim();
  }
  if (c.source === 'RECORDED') {
    if (c.takenCount > 1) {
      if (c.lastTakenAt) {
        const d = dateInZone(new Date(c.lastTakenAt).getTime(), timeZone);
        return t('med.history.takenTimes', { count: c.takenCount, when: whenWord(d, today) });
      }
      return t('med.history.takenTimesNoWhen', { count: c.takenCount });
    }
    if (c.lastTakenAt) {
      const ms = new Date(c.lastTakenAt).getTime();
      const d = dateInZone(ms, timeZone);
      if (d === today) return t('med.history.takenToday', { time: clock(hhmmInZone(ms, timeZone)) });
      return t('med.history.takenOn', { when: whenWord(d, today) });
    }
    // The entry has no exact time (a day, an approximate date or a period): only the day it was
    // recorded is known to the list, so that is all it says. M02 shows the dates the person gave.
    return t('med.history.recordedOn', { date: shortDate(activityDate(c, timeZone), today) });
  }
  if (c.status === 'COMPLETED') {
    const d = c.completedOn ?? c.schedule?.endDate ?? null;
    return d ? t('med.history.completedOn', { date: shortDate(d, today) }) : t('med.history.completedPlain');
  }
  return courseStatusLabel(c);
}

function courseStatusLabel(c: Course): string {
  return t(courseStatusDisplay(c.status).labelKey);
}

export interface HistoryView {
  thisWeek: Course[];
  earlier: Course[];
  notStarted: Course[];
}

/** Splits History: "This week" in full (7 days incl. today), then older, newest first; prescribed-not-started apart. */
export function splitHistory(courses: readonly Course[], today: string, timeZone: string): HistoryView {
  const taken = courses.filter((c) => c.historySection !== 'prescribed_not_started');
  const notStarted = courses.filter((c) => c.historySection === 'prescribed_not_started');
  const dated = taken
    .map((c) => ({ c, d: activityDate(c, timeZone) }))
    .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  const thisWeek = dated.filter((x) => daysBetween(x.d, today) < 7).map((x) => x.c);
  const earlier = dated.filter((x) => daysBetween(x.d, today) >= 7).map((x) => x.c);
  return { thisWeek, earlier, notStarted };
}

// ---- Doses and entries -------------------------------------------------------------------------

/**
 * A server dose as the existing display state. The status is the server's (D2); nothing here
 * infers one from a clock or a notification. A TAKEN dose carries the person's own actual time.
 */
export function doseDisplayState(dose: Dose): DoseDisplayState {
  switch (dose.status) {
    case 'UPCOMING':
      return { kind: 'upcoming', scheduledAt: new Date(dose.scheduledAt) };
    case 'DUE_NOW':
      return { kind: 'dueNow' };
    case 'TAKEN':
      return { kind: 'taken', takenAt: new Date(dose.entry?.actualAt ?? dose.scheduledAt) };
    case 'SKIPPED':
      return { kind: 'skipped' };
    case 'MISSED':
      return { kind: 'missedByUser' };
    case 'NOT_CONFIRMED':
      return { kind: 'notConfirmed', scheduledAt: new Date(dose.scheduledAt) };
    default: {
      const unhandled: never = dose.status;
      return unhandled;
    }
  }
}

export function doseChipDisplay(dose: Dose, formatTime: (d: Date) => string): StatusDisplay | null {
  return doseStatusDisplay(doseDisplayState(dose), formatTime);
}

/** Whether today's dose chips show: only an active, scheduled course (ST-01, AT-ST-08). */
export function showsTodaysDoses(c: Pick<CourseDetail, 'status' | 'whenNeeded' | 'schedule'>): boolean {
  return c.status === 'ACTIVE' && !c.whenNeeded && c.schedule !== null;
}

/**
 * T03-01: the dose a history entry answers, so it can be changed. Only a scheduled entry with an exact time:
 * a dose with no time of its own, or one the person gave only roughly, gets no made-up time (rule 13).
 */
export function doseFromEntry(
  course: { id: string; nameAsWritten: string; kind: Dose['kind']; strength: string | null; form: string | null; amountPerDose: string | null },
  e: IntakeEntry,
  zone: string,
): Dose | null {
  if (!e.scheduledDate || !e.scheduledTime || e.precision !== 'exact') return null;
  const at = e.scheduledAt ? Date.parse(e.scheduledAt) : wallClockToMs(e.scheduledDate, e.scheduledTime, zone);
  if (at === null) return null;
  const hour = Number(e.scheduledTime.slice(0, 2));
  return {
    courseId: course.id,
    nameAsWritten: course.nameAsWritten,
    kind: course.kind,
    strength: course.strength,
    form: course.form,
    amountPerDose: course.amountPerDose,
    scheduledDate: e.scheduledDate,
    scheduledTime: e.scheduledTime,
    scheduledAt: new Date(at).toISOString(),
    displayTime: e.scheduledTime,
    group: hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening',
    status: e.status === 'taken' ? 'TAKEN' : e.status === 'skipped' ? 'SKIPPED' : 'MISSED',
    entry: { id: e.id, status: e.status, actualAt: e.actualAt, skipReason: e.skipReason },
  };
}

export interface EntryRow {
  id: string;
  /** "8:00 AM" and a date word. */
  primary: string;
  secondary?: string;
  display: StatusDisplay;
}

/** One history chip row (M02). Words: taken, skipped, missed, with the dates the person gave. */
export function entryRow(e: IntakeEntry, today: string, timeZone: string, formatTime: (d: Date) => string): EntryRow {
  const scheduled = e.scheduledDate && e.scheduledTime;
  let primary: string;
  if (scheduled) {
    primary = t('med.entry.dose', { date: whenWord(e.scheduledDate as string, today), time: clock(e.scheduledTime as string) });
  } else if (e.precision === 'exact' && e.actualAt) {
    const ms = new Date(e.actualAt).getTime();
    primary = t('med.entry.dose', { date: whenWord(dateInZone(ms, timeZone), today), time: clock(hhmmInZone(ms, timeZone)) });
  } else if (e.rangeFrom && e.rangeTo && e.rangeFrom !== e.rangeTo) {
    primary = t('med.entry.range', { from: shortDate(e.rangeFrom, today), to: shortDate(e.rangeTo, today) });
  } else if (e.rangeFrom) {
    primary = shortDate(e.rangeFrom, today);
  } else {
    primary = whenWord(dateInZone(new Date(e.occurredAt).getTime(), timeZone), today);
  }

  if (e.status === 'skipped') {
    return {
      id: e.id,
      primary,
      secondary: e.skipReason ? t(`med.entry.reason.${e.skipReason}`) : undefined,
      display: doseStatusDisplay({ kind: 'skipped' }, formatTime) as StatusDisplay,
    };
  }
  if (e.status === 'missed') {
    return { id: e.id, primary, display: doseStatusDisplay({ kind: 'missedByUser' }, formatTime) as StatusDisplay };
  }
  // Taken. A dose with an exact time says it; anything else says what the person gave, and
  // "approx." where it is approximate. No time is ever made up.
  let display: StatusDisplay;
  if (e.precision === 'exact' && e.actualAt) {
    display = doseStatusDisplay({ kind: 'taken', takenAt: new Date(e.actualAt) }, formatTime) as StatusDisplay;
    return { id: e.id, primary, secondary: scheduled ? undefined : t('med.detail.doseLoggedByYou'), display };
  }
  const when =
    e.rangeFrom && e.rangeTo && e.rangeFrom !== e.rangeTo
      ? t('med.entry.range', { from: shortDate(e.rangeFrom, today), to: shortDate(e.rangeTo, today) })
      : e.rangeFrom
        ? shortDate(e.rangeFrom, today)
        : '';
  display = {
    labelKey: e.approximate ? 'med.entry.takenApprox' : 'med.entry.takenUnknownTime',
    labelParams: e.approximate ? { when } : undefined,
    tone: 'success',
    variant: 'soft',
    icon: 'checkmark-circle',
  };
  return { id: e.id, primary, secondary: t('med.entry.recordedByYou'), display };
}

// ---- Schedule summary -------------------------------------------------------------------------

/** `zones` shows the times in the phone's zone (D8); without it they read as the schedule's own wall clock. */
export function scheduleSummary(s: Schedule | null, zones?: { deviceZone: string; today: string }): string {
  if (!s) return '';
  if (s.asNeeded) return t('med.m03.often.whenNeeded');
  if (s.everyHours) {
    return t('med.m03.often.hoursValue', { n: s.everyHours.hours, from: clock(s.everyHours.from), to: clock(s.everyHours.to) });
  }
  const times = shownTimesLine(s.times, zones ? s.timeZone : null, zones?.deviceZone, zones?.today ?? '');
  if (s.intervalDays) return `${t('med.m03.often.intervalValue', { n: s.intervalDays })} · ${times}`;
  if (s.days.length > 0) {
    const days = [...s.days].sort().map(weekdayName).join(', ');
    return `${t('med.m03.often.weekdaysValue', { days })} · ${times}`;
  }
  return `${t('med.m03.often.daily')} · ${times}`;
}

// ---- Which actions M02 offers --------------------------------------------------------------------

export type DetailAction =
  | 'logDose'
  | 'editDetails'
  | 'editSchedule'
  | 'pause'
  | 'resume'
  | 'stop'
  | 'complete'
  | 'extend'
  | 'newCourse'
  | 'startTaking'
  | 'recordAnother'
  | 'scheduleInstead'
  | 'iTookThis'
  | 'delete';

/**
 * The Manage actions for a course by its server status. Only the actions the server accepts are
 * offered (api.md 409 rules). Paused, stopped and finished courses offer no dose actions at all.
 */
export function detailActions(c: Pick<CourseDetail, 'status' | 'whenNeeded' | 'schedule' | 'source' | 'endedAsPlanned'> & { reactionOnRecord?: boolean }): DetailAction[] {
  const scheduled = c.schedule !== null && !c.whenNeeded;
  switch (c.status) {
    case 'ACTIVE':
      return [
        ...(c.whenNeeded ? (['logDose'] as DetailAction[]) : []),
        'editDetails',
        'editSchedule',
        'pause',
        'complete',
        'stop',
        'delete',
      ];
    case 'PAUSED':
      return ['resume', 'editDetails', 'complete', 'stop', 'delete'];
    case 'DISCONTINUED':
      return ['newCourse', 'editDetails', 'delete'];
    case 'COMPLETED':
      if (c.source === 'RECORDED') return ['recordAnother', 'scheduleInstead', 'editDetails', 'delete'];
      return [...(scheduled ? (['extend'] as DetailAction[]) : []), 'newCourse', 'editDetails', 'delete'];
    case 'INACTIVE':
      // Start Taking is the one explicit action that makes it Active (rule 11). With a reaction on record it is not
      // offered until the clinical gate decides (M02 §8): the screen says to talk to a doctor or pharmacist instead.
      return [...(c.reactionOnRecord ? [] : (['startTaking'] as DetailAction[])), 'iTookThis', 'editDetails', 'delete'];
    default: {
      const unhandled: never = c.status;
      return unhandled;
    }
  }
}

/** Today's date in the zone the app asks with. */
export function todayFor(nowMs: number, timeZone: string): string {
  return dateInZone(nowMs, timeZone);
}

export { addDays, isoWeekday };
