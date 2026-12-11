// Phase 8 T2: the reminder engine's public surface. T3 (Screens A to C, the Today card) and the M03 and M02
// switches use only this file.
export { requestReminderPermission, getReminderStatus, canNotify } from './permission';
export type { ReminderStatus, ReminderPermission, ExactAlarm, PermissionResult } from './permission';
export { useShowMedicineNames, setShowMedicineNames, showMedicineNames } from './settings';
export { reminderEngine, startReminders, registerReminderResponses } from './engine';
export { notifyCoursesChanged } from './changes';
export { setDeviceRemindersSource, setPushTokenSink, remindersOnThisPhone } from './device';
export type { DeviceRemindersSource, PushTokenSink } from './device';
export { cancelEverything } from './native';
export { planSlots } from './slots';
export type { ReminderSlot, SlotPlan, EveryHoursReminder } from './slots';
