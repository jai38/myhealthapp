// Phase 8 T2: the reminder engine's public surface. T3 (Screens A to C, the Today card) and the M03 and M02
// switches use only this file.
export { requestReminderPermission, getReminderStatus, canNotify } from './permission';
export type { ReminderStatus, ReminderPermission, ExactAlarm, PermissionResult } from './permission';
export { useShowMedicineNames, setShowMedicineNames, showMedicineNames } from './settings';
export { reminderEngine, startReminders, registerReminderResponses } from './engine';
export { notifyCoursesChanged } from './changes';
export {
  setDeviceRemindersSource,
  setPushTokenSink,
  remindersOnThisPhone,
  canSetRemindersOnThisPhone,
  setRemindersOnThisPhone,
  ringingPhoneName,
  phonesSignedIn,
  claimRemindersOnThisPhone,
} from './device';
export { turnOnReminders } from './turnOn';
export { openAllowStep, declinedAllowStep, needsAllowStep, runAllowStep, saveAllowAnswer, subscribeAllowStep, allowStepRevision } from './allowStep';
export { openExactAlarmSettings, exactAlarmPromptVisible, subscribeExactAlarmPrompt, closeExactAlarmPrompt } from './exactAlarm';
export { connectReminderServer } from './server';
export { deliveryProblem, todayCardReason } from './problem';
export type { ReminderProblem, TodayCardInput, TodayCardReason } from './problem';
export { dismissTodayCard, readTodayCardDismissed, resetTodayCardDismissal, isDismissed, TODAY_CARD_HIDE_MS } from './dismissal';
export { sendTestReminder, testReminderText } from './testReminder';
export type { TestReminderResult } from './testReminder';
export {
  setCheckReminder,
  cancelCheckReminder,
  readCheckReminder,
  syncCheckReminder,
  cancelLocalCheckReminder,
  defaultCheckReminderAt,
  reminderDayWord,
  setCheckReminderSink,
} from './checkReminder';
export type { CheckReminderSink, SetCheckReminderResult } from './checkReminder';
export { displayName } from './slots';
export type { DeviceRemindersSource, PushTokenSink } from './device';
export { cancelEverything } from './native';
export { planSlots } from './slots';
export type { ReminderSlot, SlotPlan, EveryHoursReminder } from './slots';
