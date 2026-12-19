// One true reminder state (release review M02). Worked out from real state only: this medicine's own switch,
// the phone's notification permission, whether this phone rings, and the next dose time. Pure.
import { t } from '../../design/strings';
import { clock, isoWeekday, shortDate, weekdayName } from '../medicines/medicineFormat';
import type { ReminderPermission } from '../../services/reminders/permission';

export type ReminderStateKind = 'off' | 'blocked' | 'otherPhone' | 'next';

export interface ReminderStateInput {
  /** The course's own `remindersOn`. */
  remindersOn: boolean;
  /** Notification permission now; null while it is being read (never guessed as blocked). */
  permission: ReminderPermission | null;
  /** This phone rings; null while unknown (counts as on, as the engine does). */
  onThisPhone: boolean | null;
  /** The schedule's dose times, 'HH:mm'. */
  times: readonly string[];
  /** Now on this phone, 'HH:mm'. */
  nowHhmm: string;
  /** The real upcoming doses, the same ones "Next 3 doses" shows. With them, a next dose on another day names its date. */
  doses?: readonly { date: string; time: string }[];
  /** Today, 'YYYY-MM-DD' on this phone. Needed with `doses`. */
  today?: string;
}

export interface ReminderState {
  kind: ReminderStateKind;
  text: string;
}

/** The first dose time after now today, else the first time tomorrow. Null with no times. */
export function nextSlotTime(times: readonly string[], nowHhmm: string): string | null {
  const sorted = [...times].sort();
  if (sorted.length === 0) return null;
  return sorted.find((x) => x > nowHhmm) ?? (sorted[0] as string);
}

/** Null when there is nothing true to say (no times and alerts on). */
export function reminderState(i: ReminderStateInput): ReminderState | null {
  if (!i.remindersOn) return { kind: 'off', text: t('rs.off') };
  if (i.permission === 'blocked') return { kind: 'blocked', text: t('rs.blocked') };
  if (i.onThisPhone === false) return { kind: 'otherPhone', text: t('rs.otherPhone') };
  if (i.doses && i.today) {
    const today = i.today;
    const dose = [...i.doses]
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .find((d) => d.date > today || (d.date === today && d.time > i.nowHhmm));
    if (dose && dose.date !== today) {
      return { kind: 'next', text: t('rs.nextOn', { day: weekdayName(isoWeekday(dose.date)), date: shortDate(dose.date, today), time: clock(dose.time) }) };
    }
    if (dose) return { kind: 'next', text: t('rs.next', { time: clock(dose.time) }) };
  }
  const next = nextSlotTime(i.times, i.nowHhmm);
  return next ? { kind: 'next', text: t('rs.next', { time: clock(next) }) } : null;
}
