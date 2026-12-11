// D12: "Reminders can't reach you", worked out on this phone and never stored on the server. The bell adds 1 to its
// count when it applies, and the Notifications list shows it first. The Today card hides for 7 days when the
// person taps Not Now; this item does not: it stays until the problem is fixed. A read that fails is
// "unknown", which shows nothing: a failed read must never invent a problem.
import type { MedicinesApi } from '../../services/medicines/medicines-service';
import { getReminderStatus, phonesSignedIn, remindersOnThisPhone, todayCardReason } from '../../services/reminders';
import type { TodayCardReason } from '../../services/reminders';
import { listedCourses, onCount } from '../notifications/notificationsModel';

export type PhoneProblemReader = () => Promise<TodayCardReason | null>;

export function createPhoneProblemReader(api: Pick<MedicinesApi, 'listCourses'>): PhoneProblemReader {
  return async () => {
    try {
      const [status, phoneCount, thisPhoneOn, list] = await Promise.all([
        getReminderStatus(),
        phonesSignedIn(),
        remindersOnThisPhone(),
        api.listCourses('scheduled', 'all'),
      ]);
      return todayCardReason({
        status,
        anyRemindersOn: onCount(listedCourses(list.courses)) > 0,
        remindersOnThisPhone: thisPhoneOn ?? true,
        phoneCount,
      });
    } catch {
      return null;
    }
  };
}
