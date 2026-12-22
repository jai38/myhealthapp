// Phase 8 T3 (D13): the optional "finish checking this record" reminder (S-RX-05 opt-in, R-DOC-02).
// - Off unless the person sets it by hand. One per record, 9:00 AM by default. Never set by the app itself.
// - Scheduled on this phone only, on the "Record reminders" channel. The text is always generic: "You have a
//   record to finish checking". No record name, doctor, result or value is ever in it (rule 8).
// - The server field (`checkReminderAt`, `PUT` and `DELETE /records/:id/check-reminder`) comes from backend T1.
//   server.ts connects the sink to `PUT` and `DELETE /records/:id/check-reminder`. Without a sink the reminder
//   lives on this phone only.
// - It is cancelled when the record is fully checked or deleted (cancelCheckReminder).
import { t } from '../../design/strings';
import { noteProfileReminder } from '../notifications/profile-notifications';
import { CHANNEL_RECORD, ensureSetup, getNotifications } from './native';
import { getReminderStatus, requestReminderPermission } from './permission';

export const CHECK_PREFIX = 'ayo-chk-';
export const TYPE_RECORD_REMINDER = 'record_reminder';
export const DEFAULT_HOUR = 9;
export const DEFAULT_MINUTE = 0;

export interface CheckReminderSink {
  /** The server stores the reminder time on the record. `at` is an ISO instant. */
  put(recordId: string, at: string): Promise<void>;
  remove(recordId: string): Promise<void>;
}

let sink: CheckReminderSink | null = null;

export function setCheckReminderSink(next: CheckReminderSink | null): void {
  sink = next;
}

export function checkReminderId(recordId: string): string {
  return `${CHECK_PREFIX}${recordId}`;
}

/** The next 9:00 AM (local) strictly after `nowMs`: today if it is still ahead, else tomorrow. */
export function defaultCheckReminderAt(nowMs: number): Date {
  const d = new Date(nowMs);
  d.setHours(DEFAULT_HOUR, DEFAULT_MINUTE, 0, 0);
  if (d.getTime() <= nowMs) d.setDate(d.getDate() + 1);
  return d;
}

/** "today" or "tomorrow" for the helper line, from the chosen time. */
export function reminderDayWord(at: Date, nowMs: number): 'today' | 'tomorrow' {
  return new Date(nowMs).toDateString() === at.toDateString() ? 'today' : 'tomorrow';
}

export type SetCheckReminderResult = 'set' | 'notifications_off' | 'failed';

/**
 * Sets the reminder for one record. Asks for notification permission the first time (like the medicine
 * switches). A refused permission sets nothing and says so, so the screen can warn instead of pretending.
 */
export async function setCheckReminder(recordId: string, at: Date, opts: { keepAnyway?: boolean } = {}): Promise<SetCheckReminderResult> {
  const N = getNotifications();
  if (!N || typeof N.scheduleNotificationAsync !== 'function') return 'failed';
  try {
    let status = await getReminderStatus();
    if (status.permission === 'not_asked') {
      await requestReminderPermission();
      status = await getReminderStatus();
    }
    if (status.permission !== 'granted') {
      // "Keep Anyway" (R-DOC-02 §6): the person keeps the reminder although this phone can't ring. Only the server
      // time is stored, so the in-app feed can show it when it is due.
      if (!opts.keepAnyway) return 'notifications_off';
      try {
        await sink?.put(recordId, at.toISOString());
      } catch {
        return 'failed';
      }
      return 'set';
    }
    await ensureSetup();
    await N.cancelScheduledNotificationAsync?.(checkReminderId(recordId));
    const types = N.SchedulableTriggerInputTypes ?? { DATE: 'date' };
    await N.scheduleNotificationAsync({
      identifier: checkReminderId(recordId),
      content: {
        title: t('pn.rec.notification'),
        sound: 'default',
        // The id only (rule 8). A tap opens the record, after app unlock.
        data: { type: TYPE_RECORD_REMINDER, recordId },
        interruptionLevel: 'active',
      },
      trigger: { type: types.DATE ?? 'date', date: at, channelId: CHANNEL_RECORD },
    });
    await noteProfileReminder(checkReminderId(recordId)).catch(() => {});
    // The server copy is best effort: the phone still rings if it fails.
    try {
      await sink?.put(recordId, at.toISOString());
    } catch {
      // ignore
    }
    return 'set';
  } catch {
    return 'failed';
  }
}

/** Takes only this phone's notification away (the record was checked or deleted; the server already cleared or will). */
export async function cancelLocalCheckReminder(recordId: string): Promise<void> {
  try {
    await getNotifications()?.cancelScheduledNotificationAsync?.(checkReminderId(recordId));
  } catch {
    // ignore
  }
}

/**
 * Shows and restores the reminder for a record. `serverAt` is the record's `checkReminderAt`. A time still ahead
 * that this phone is not holding (a new phone, a reinstall) is scheduled again here, without calling the server.
 * Returns when this phone will ring, or null.
 */
export async function syncCheckReminder(recordId: string, serverAt: string | null | undefined, nowMs: number): Promise<Date | null> {
  const local = await readCheckReminder(recordId, nowMs);
  if (local && local.getTime() > nowMs) return local;
  const at = serverAt ? new Date(serverAt) : null;
  if (!at || Number.isNaN(at.getTime()) || at.getTime() <= nowMs) return null;
  const status = await getReminderStatus();
  if (status.permission !== 'granted') return at; // still the person's reminder; it cannot ring until notifications are on
  const N = getNotifications();
  try {
    await ensureSetup();
    const types = N?.SchedulableTriggerInputTypes ?? { DATE: 'date' };
    await N?.scheduleNotificationAsync({
      identifier: checkReminderId(recordId),
      content: { title: t('pn.rec.notification'), sound: 'default', data: { type: TYPE_RECORD_REMINDER, recordId }, interruptionLevel: 'active' },
      trigger: { type: types.DATE ?? 'date', date: at, channelId: CHANNEL_RECORD },
    });
    await noteProfileReminder(checkReminderId(recordId)).catch(() => {});
  } catch {
    // Shown anyway; the next open tries again.
  }
  return at;
}

/** Removes the reminder (the person removed it, or the record was checked or deleted). Never throws. */
export async function cancelCheckReminder(recordId: string): Promise<void> {
  const N = getNotifications();
  try {
    await N?.cancelScheduledNotificationAsync?.(checkReminderId(recordId));
  } catch {
    // ignore
  }
  try {
    await sink?.remove(recordId);
  } catch {
    // ignore
  }
}

/** When this phone will ring for the record, or null. Reads what is scheduled here. */
export async function readCheckReminder(recordId: string, nowMs: number): Promise<Date | null> {
  const N = getNotifications();
  if (!N || typeof N.getAllScheduledNotificationsAsync !== 'function') return null;
  try {
    const all = (await N.getAllScheduledNotificationsAsync()) as Array<{ identifier: string; trigger?: { value?: number | string; date?: number | string | Date } }>;
    const hit = all.find((n) => n.identifier === checkReminderId(recordId));
    const raw = hit?.trigger?.date ?? hit?.trigger?.value;
    if (raw === undefined) return hit ? new Date(nowMs) : null;
    const when = new Date(raw instanceof Date ? raw.getTime() : typeof raw === 'number' ? (raw < 1e12 ? raw * 1000 : raw) : raw);
    return Number.isNaN(when.getTime()) ? null : when;
  } catch {
    return null;
  }
}
