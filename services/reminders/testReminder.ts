// Phase 8 T3 (PR-05 section 2.4): "Send a Test Reminder". One local notification about 5 seconds from now, in the
// real format with the person's names setting and "(test)" on the title. It is not a dose reminder: no Snooze
// action, no course ids, and nothing is read or written about any dose (rules 14 and 15). The foreground
// handler already shows a banner while Ayoreni is open.
import { t } from '../../design/strings';
import { getReminderStatus, requestReminderPermission } from './permission';
import { CHANNEL_MEDICINE, configureForegroundHandler, ensureSetup, getNotifications } from './native';
import { showMedicineNames } from './settings';
import { displayName, doseText, type ReminderCourse } from './slots';

export const TYPE_TEST = 'test_reminder';
export const TEST_ID_PREFIX = 'ayo-test-';
export const TEST_DELAY_SECONDS = 5;

export type TestReminderResult = 'sent' | 'blocked' | 'failed';

/** The title and body of the test: the real format, with names only when the person turned them on. */
export function testReminderText(course: Pick<ReminderCourse, 'nameAsWritten' | 'strength'> | null, showNames: boolean): { title: string; body: string } {
  const named = showNames && course !== null;
  const group = [course ?? { nameAsWritten: '', strength: null }] as ReminderCourse[];
  const text = doseText(group, named);
  return { title: `${text.title} ${t('pn.test.suffix')}`, body: text.body };
}

/**
 * Sends the test. `firstCourse` is the first medicine the person has a reminder for (for the names-on format),
 * or null; it is used for this one local notification only and never logged.
 */
export async function sendTestReminder(firstCourse: Pick<ReminderCourse, 'nameAsWritten' | 'strength'> | null): Promise<TestReminderResult> {
  const N = getNotifications();
  if (!N || typeof N.scheduleNotificationAsync !== 'function') return 'failed';
  try {
    let status = await getReminderStatus();
    if (status.permission === 'not_asked') {
      await requestReminderPermission();
      status = await getReminderStatus();
    }
    if (status.permission !== 'granted') return 'blocked';
    configureForegroundHandler();
    await ensureSetup();
    const { title, body } = testReminderText(firstCourse && displayName(firstCourse) ? firstCourse : null, showMedicineNames());
    const types = N.SchedulableTriggerInputTypes ?? { TIME_INTERVAL: 'timeInterval' };
    await N.scheduleNotificationAsync({
      identifier: `${TEST_ID_PREFIX}${Date.now().toString(36)}`,
      content: {
        title,
        ...(body ? { body } : {}),
        sound: 'default',
        data: { type: TYPE_TEST },
        interruptionLevel: 'timeSensitive',
      },
      trigger: { type: types.TIME_INTERVAL ?? 'timeInterval', seconds: TEST_DELAY_SECONDS, repeats: false, channelId: CHANNEL_MEDICINE },
    });
    return 'sent';
  } catch {
    return 'failed';
  }
}
