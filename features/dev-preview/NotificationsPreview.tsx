// DEV ONLY. Every state of PR-05 (Phase 8 T3) from the views, with fixed synthetic data (Testmed A 500 mg,
// Asha Test). No backend, no session, no notifications module. /dev/preview/notifications?state=…&theme=dark
import React from 'react';
import { View } from 'react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import type { ReminderStatus } from '../../services/reminders';
import { MedicineRemindersView, type MedicineRemindersViewProps } from '../notifications/MedicineRemindersView';
import { NotificationsView, type NotificationsViewProps } from '../notifications/NotificationsView';
import { ReminderHelpView } from '../notifications/ReminderHelpView';
import { ReminderChips, type FinishReminderApi } from '../notifications/FinishReminder';
import { TodayReminderCardView } from '../notifications/TodayReminderCard';
import { helpItems, type ListedCourse } from '../notifications/notificationsModel';
import { SettingsView } from '../settings/SettingsView';
import { DEFAULT_PREFERENCES } from '../../services/settings/preferences';
import { fakeCourse } from './medicinesFake';

const noop = () => {};
const TZ = 'Asia/Kolkata';
const sched = (times: string[], remindersOn: boolean, over: Record<string, unknown> = {}) => ({
  version: 1, asNeeded: false, times, days: [], intervalDays: null, everyHours: null, startDate: '2026-10-01', endDate: null, timeZone: TZ, remindersOn, ...over,
});

export const PREVIEW_COURSES: ListedCourse[] = [
  fakeCourse({ id: 'a', nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', schedule: sched(['08:00', '20:00'], true) as never }),
  fakeCourse({ id: 'b', nameAsWritten: 'Testmed B', strength: '10 mg', schedule: sched(['21:00'], true) as never }),
  fakeCourse({ id: 'c', nameAsWritten: 'Testmed C', strength: '250 mg', schedule: sched(['06:00', '12:00', '18:00', '24:00'], true, { everyHours: { hours: 6, from: '06:00', to: '24:00' } }) as never }),
  fakeCourse({ id: 'd', nameAsWritten: 'Vitamin D3', strength: '1000 IU', schedule: sched(['08:00'], false) as never }),
  fakeCourse({ id: 'e', nameAsWritten: 'Testmed D', strength: '5 mg', schedule: sched(['14:00'], false) as never }),
];

const OK: ReminderStatus = { permission: 'granted', exactAlarm: 'not_applicable' };
const BLOCKED: ReminderStatus = { permission: 'blocked', exactAlarm: 'not_applicable' };
const LATE: ReminderStatus = { permission: 'granted', exactAlarm: 'blocked' };
const NOW = Date.parse('2026-11-06T10:30:00+05:30');

function screenA(extra: Partial<NotificationsViewProps> = {}) {
  return (
    <NotificationsView
      status={OK}
      morePhones={false}
      thisPhoneOn
      ringingPhone={null}
      canChangePhone
      courses={PREVIEW_COURSES}
      namesShown={false}
      previewCourse={PREVIEW_COURSES[0]!}
      confirmNames={false}
      toast={null}
      onBack={noop}
      onOpenPhoneSettings={noop}
      onPhoneToggle={noop}
      onMedicines={noop}
      onTest={noop}
      onHelp={noop}
      onNames={noop}
      onConfirmShow={noop}
      onConfirmKeep={noop}
      onHideToast={noop}
      {...extra}
    />
  );
}

function screenB(extra: Partial<MedicineRemindersViewProps> = {}) {
  return (
    <MedicineRemindersView
      load="ready"
      courses={PREVIEW_COURSES}
      busyId={null}
      reactivated={false}
      offline={false}
      notice={null}
      onBack={noop}
      onToggle={noop}
      onOpenMedicine={noop}
      onAdd={noop}
      onRetry={noop}
      onCheckSchedule={noop}
      {...extra}
    />
  );
}

function screenC(platform: 'ios' | 'android', status: ReminderStatus, extra: { morePhones?: boolean; phoneOn?: boolean } = {}) {
  return (
    <ReminderHelpView
      items={helpItems({ platform, status, morePhones: Boolean(extra.morePhones), remindersOnThisPhone: extra.phoneOn ?? true, ringingPhone: 'iPhone 15' })}
      showTest={status.permission !== 'blocked'}
      toast={null}
      onBack={noop}
      onAction={noop}
      onTest={noop}
      onHideToast={noop}
    />
  );
}

export const NOTIFICATION_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  // Screen A
  main: () => screenA(),
  blocked: () => screenA({ status: BLOCKED }),
  late: () => screenA({ status: LATE }),
  second: () => screenA({ morePhones: true, thisPhoneOn: false, ringingPhone: 'iPhone 15' }),
  nameson: () => screenA({ namesShown: true }),
  namesconfirm: () => screenA({ confirmNames: true }),
  testsent: () => screenA({ toast: 'Test sent. Check your notifications.' }),
  settingsrow: () => (
    <SettingsView preferences={DEFAULT_PREFERENCES} onHeightUnit={noop} onWeightUnit={noop} onAppearance={noop} onBack={noop} notifications={{ subtitle: 'Off for Ayoreni on this phone', tone: 'amber', onOpen: noop }} />
  ),
  // Screen B
  list: () => screenB(),
  empty: () => screenB({ courses: [] }),
  reactivated: () => screenB({ reactivated: true }),
  loading: () => screenB({ load: 'loading', courses: null }),
  failed: () => screenB({ load: 'failed', courses: null }),
  // Screen C
  'help-android': () => screenC('android', { permission: 'granted', exactAlarm: 'blocked' }),
  'help-android-failing': () => screenC('android', { permission: 'blocked', exactAlarm: 'blocked' }, { morePhones: true, phoneOn: false }),
  'help-iphone': () => screenC('ios', OK),
  // Today card, and the record-checking reminder
  todaycard: () => (
    <View style={{ padding: 16 }}>
      <TodayReminderCardView reason="notifications_off" onFix={noop} onNotNow={noop} />
    </View>
  ),
  recordoptin: () => (
    <View style={{ padding: 16 }}>
      <ReminderChips reminder={fakeReminder(null)} />
    </View>
  ),
  recordset: () => (
    <View style={{ padding: 16 }}>
      <ReminderChips reminder={fakeReminder(new Date('2026-11-07T09:00:00+05:30'))} />
    </View>
  ),
};

const fakeReminder = (at: Date | null): FinishReminderApi => ({ at, nowMs: NOW, openSheet: noop, setQuick: noop, remove: noop, sheet: null });

export const NOTIFICATION_STATE_NAMES = Object.keys(NOTIFICATION_PREVIEW_STATES);

export function NotificationsPreview({ state, theme = 'light' }: { state: string; theme?: ThemeName }) {
  const make = NOTIFICATION_PREVIEW_STATES[state] ?? NOTIFICATION_PREVIEW_STATES.main!;
  return (
    <ThemeProvider scheme={theme}>
      <View style={{ flex: 1 }} testID={`notifications-preview-${state}`}>
        {make()}
      </View>
    </ThemeProvider>
  );
}
