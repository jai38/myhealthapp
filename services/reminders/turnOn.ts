// Phase 8 T3 (D5, D7): what happens when the person first turns a reminder on (M03, M02, Screen B): this phone
// takes the "rings here" role if no other phone has it, then the system permission prompt shows (once).
import { claimRemindersOnThisPhone } from './device';
import { requestReminderPermission, type PermissionResult } from './permission';
import { notifyCoursesChanged } from './changes';
import { offerExactAlarm } from './exactAlarm';

/** Claims first and waits, so the engine's next top-up already sees this phone as on. Never throws. */
export async function turnOnReminders(): Promise<PermissionResult> {
  await claimRemindersOnThisPhone();
  const result = await requestReminderPermission();
  if (result === 'granted') {
    // The save that led here may have topped up before this phone was claimed.
    notifyCoursesChanged();
    await offerExactAlarm();
  }
  return result;
}
