// Phase 8 T3 (D12, PR-05 section 2 and 4a): is something stopping reminders reaching this phone? Worked out on
// the phone, never stored on the server. Pure rules here; the screens read the phone and pass it in.
import type { ReminderStatus } from './permission';

export type ReminderProblem = 'notifications_off' | 'alarms_off';

/**
 * The delivery problem Screen A shows as its amber card. An unknown alarm state shows nothing: it is better
 * to say nothing than to guess (the card would claim something we cannot check).
 */
export function deliveryProblem(status: ReminderStatus): ReminderProblem | null {
  if (status.permission === 'blocked') return 'notifications_off';
  if (status.exactAlarm === 'blocked') return 'alarms_off';
  return null;
}

export interface TodayCardInput {
  status: ReminderStatus;
  /** At least one active medicine has `remindersOn`. */
  anyRemindersOn: boolean;
  /** Reminders on this phone, as the server has it. */
  remindersOnThisPhone: boolean;
  /** How many phones are signed in, or null when that could not be read. */
  phoneCount: number | null;
  /** The person said no on the "Allow reminders" step. */
  declinedAllow?: boolean;
}

export type TodayCardReason = 'not_allowed' | 'notifications_off' | 'phone_off';

/**
 * D12: reminders are on for a medicine, and either notifications are blocked or this is the only phone and
 * its reminders are off. Notifications not yet asked is not a problem (nothing was turned on that failed).
 */
export function todayCardReason(i: TodayCardInput): TodayCardReason | null {
  // Said no at sign-in: offer it again, also before the first medicine is added.
  if (i.declinedAllow && i.status.permission !== 'granted') return 'not_allowed';
  if (!i.anyRemindersOn) return null;
  if (i.status.permission === 'blocked') return 'notifications_off';
  if (i.phoneCount === 1 && !i.remindersOnThisPhone) return 'phone_off';
  return null;
}
