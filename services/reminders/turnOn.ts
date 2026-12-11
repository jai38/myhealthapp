// Phase 8 T3 (D5, D7): what happens when the person first turns a reminder on (M03, M02, Screen B): this phone
// takes the "rings here" role if no other phone has it, then the system permission prompt shows (once).
import { claimRemindersOnThisPhone } from './device';
import { requestReminderPermission, type PermissionResult } from './permission';

/** Claims first and waits, so the engine's next top-up already sees this phone as on. Never throws. */
export async function turnOnReminders(): Promise<PermissionResult> {
  await claimRemindersOnThisPhone();
  return requestReminderPermission();
}
