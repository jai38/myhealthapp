// PR-05 (Phase 8 T3): the pure rules behind Notifications Screens A to C, the Today card and the Settings
// row. No React, no clock, no storage. Nothing here names a result or writes a dose (rules 14 and 15).
import { t } from '../../design/strings';
import type { Course, Schedule, ScheduleInput } from '../../services/medicines/medicine-types';
import type { ReminderPermission, ReminderStatus } from '../../services/reminders/permission';
import { deliveryProblem, type ReminderProblem } from '../../services/reminders/problem';
import { shownTimesLine } from '../medicines/medicineFormat';

/** A course the reminder screens list: active and on a schedule with times (PR-05 section 3). */
export type ListedCourse = Pick<Course, 'id' | 'nameAsWritten' | 'strength' | 'status' | 'whenNeeded' | 'schedule'>;

export function isListed(c: ListedCourse): boolean {
  return c.status === 'ACTIVE' && !c.whenNeeded && c.schedule !== null && !c.schedule.asNeeded;
}

export function listedCourses(courses: readonly ListedCourse[]): ListedCourse[] {
  return courses.filter(isListed);
}

export function onCount(courses: readonly ListedCourse[]): number {
  return courses.filter((c) => c.schedule?.remindersOn).length;
}

/** "On for 3 of 5 medicines" / "Off for all medicines" / "No medicines with a schedule yet". */
export function medicinesSubtitle(courses: readonly ListedCourse[] | null): string {
  if (courses === null) return t('pn.medicines.loading');
  const total = courses.length;
  if (total === 0) return t('pn.medicines.none');
  const on = onCount(courses);
  if (on === 0) return t('pn.medicines.off');
  return t(total === 1 ? 'pn.medicines.onOne' : 'pn.medicines.on', { on, total });
}

export type Tone = 'plain' | 'amber';

/** The Settings row's second line (PR-01): the lock-screen names setting, or amber when blocked. */
export function settingsRowSubtitle(permission: ReminderPermission | null, namesShown: boolean): { text: string; tone: Tone } {
  if (permission === 'blocked') return { text: t('pn.settings.blocked'), tone: 'amber' };
  return { text: t(namesShown ? 'pn.settings.namesShown' : 'pn.settings.namesHidden'), tone: 'plain' };
}

/** Screen B's times line: "8:00 AM · 8:00 PM", or "Every 6 hours" for an every-few-hours medicine. */
export function timesLine(s: Schedule, zones?: { deviceZone: string; today: string }): string {
  if (s.everyHours) return t('pn.b.hours', { n: s.everyHours.hours });
  return shownTimesLine(s.times, zones ? s.timeZone : null, zones?.deviceZone, zones?.today ?? '');
}

export function isEveryHours(s: Schedule | null): s is Schedule & { everyHours: NonNullable<Schedule['everyHours']> } {
  return Boolean(s?.everyHours);
}

/** "Every dose" or "First dose of the day". Absent means every dose (D6). */
export function everyHoursLabel(s: Schedule): string {
  return t(s.everyHoursReminder === 'first_dose' ? 'pn.b.firstDose' : 'pn.b.everyDose');
}

/**
 * The reminder switches use PATCH /courses/:id/reminders (api.md, Phase 8), never the schedule PUT: it changes the
 * current version in place, so times, days, dates and per-time amounts are untouched and no version is added.
 * A when-needed medicine has no reminders, so it never gets `remindersOn: true` (the server answers 400); null here.
 */
export function remindersBody(on: boolean, s: Pick<Schedule, 'asNeeded'> | null, whenNeeded = false): { remindersOn: boolean } | null {
  if (on && (whenNeeded || s === null || s.asNeeded)) return null;
  return { remindersOn: on };
}

/** Whether a medicine can have reminders at all: scheduled at set times, not when-needed. */
export function canHaveReminders(c: { whenNeeded?: boolean; schedule: Pick<Schedule, 'asNeeded'> | null }): boolean {
  return !c.whenNeeded && c.schedule !== null && !c.schedule.asNeeded;
}

// ---- Screen C -----------------------------------------------------------------------------------------

export type HelpAction = 'openSettings' | 'turnOn' | 'battery';
export interface HelpItem {
  id: 'notifications' | 'alarms' | 'phone' | 'battery' | 'focus';
  kind: 'check' | 'guidance';
  ok: boolean;
  title: string;
  body?: string;
  action?: HelpAction;
}

export interface HelpInput {
  platform: 'ios' | 'android';
  status: ReminderStatus;
  /** More than one phone is signed in. */
  morePhones: boolean;
  remindersOnThisPhone: boolean;
  ringingPhone: string | null;
}

/** Failing checks first, then guidance, then passing checks (PR-05 v1.2). Order inside a group is the spec's. */
export function helpItems(i: HelpInput): HelpItem[] {
  const items: HelpItem[] = [];
  const p = i.status.permission;
  if (p === 'granted') items.push({ id: 'notifications', kind: 'check', ok: true, title: t('pn.c.notifOk') });
  else if (p === 'blocked') items.push({ id: 'notifications', kind: 'check', ok: false, title: t('pn.c.notifOff'), body: t('pn.c.notifOffBody'), action: 'openSettings' });
  else items.push({ id: 'notifications', kind: 'check', ok: false, title: t('pn.c.notifNotAsked'), body: t('pn.c.notifNotAskedBody') });

  if (i.platform === 'android') {
    const a = i.status.exactAlarm;
    if (a === 'allowed') items.push({ id: 'alarms', kind: 'check', ok: true, title: t('pn.c.alarmsOk') });
    else if (a === 'blocked') items.push({ id: 'alarms', kind: 'check', ok: false, title: t('pn.c.alarmsOff'), body: t('pn.c.alarmsOffBody'), action: 'openSettings' });
    // Unknown: say what to check, never claim it is on or off.
    else items.push({ id: 'alarms', kind: 'guidance', ok: false, title: t('pn.c.alarmsCheck'), body: t('pn.c.alarmsCheckBody'), action: 'openSettings' });
  }

  if (i.morePhones) {
    if (i.remindersOnThisPhone) items.push({ id: 'phone', kind: 'check', ok: true, title: t('pn.c.phoneOk') });
    else {
      items.push({
        id: 'phone',
        kind: 'check',
        ok: false,
        title: t('pn.c.phoneOff'),
        body: i.ringingPhone ? t('pn.c.phoneOffBody', { phone: i.ringingPhone }) : t('pn.c.phoneOffOther'),
        action: 'turnOn',
      });
    }
  }

  if (i.platform === 'android') items.push({ id: 'battery', kind: 'guidance', ok: false, title: t('pn.c.battery'), body: t('pn.c.batteryBody'), action: 'battery' });
  else items.push({ id: 'focus', kind: 'guidance', ok: false, title: t('pn.c.focus'), body: t('pn.c.focusBody'), action: 'openSettings' });

  const rank = (x: HelpItem) => (x.kind === 'check' && !x.ok ? 0 : x.kind === 'guidance' ? 1 : 2);
  return items.map((x, n) => ({ x, n })).sort((a, b) => rank(a.x) - rank(b.x) || a.n - b.n).map((e) => e.x);
}

// ---- Screen A -----------------------------------------------------------------------------------------

export interface ScreenAState {
  problem: ReminderProblem | null;
  /** The Send a Test Reminder row is hidden while the problem card shows. */
  showTest: boolean;
}

export function screenAState(status: ReminderStatus | null): ScreenAState {
  const problem = status ? deliveryProblem(status) : null;
  return { problem, showTest: problem === null };
}

/** The first medicine with reminders on (else the first listed): used for the names-on preview and the test. */
export function previewCourse(courses: readonly ListedCourse[] | null): ListedCourse | null {
  if (!courses || courses.length === 0) return null;
  return courses.find((c) => c.schedule?.remindersOn) ?? courses[0] ?? null;
}
