// PR-05 containers (Phase 8 T3): Screen A Notifications, Screen B Medicine reminders, Screen C Reminders not
// arriving?. They own the reads and writes; the views are stateless. Nothing here marks a dose or writes an
// intake (rules 14 and 15), and no medicine name is logged.
import { EXACT_ALARM_OFF_BY_DEFAULT_API } from '../../services/reminders/exactAlarm';
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Linking, Platform } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { t } from '../../design/strings';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { useConnectivity } from '../../services/network/useConnectivity';
import { sendTestReminder, setShowMedicineNames, useShowMedicineNames } from '../../services/reminders';
import { allowStepRevision, openAllowStep, subscribeAllowStep } from '../../services/reminders/allowStep';
import { MedicineRemindersView } from './MedicineRemindersView';
import { NotificationsView } from './NotificationsView';
import { ReminderHelpView } from './ReminderHelpView';
import { helpItems, previewCourse, type HelpAction } from './notificationsModel';
import { withAyoreniOpenedUi } from '../../services/security/app-lock';
import { useReminderStatus, usePhoneCount, useScheduledCourses, useThisPhoneReminders } from './useReminderData';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { useFamilyApi } from '../family/FamilyApiContext';
import { useLockScreenNames } from '../family/useLockScreenNames';

type Api = Pick<MedicinesApi, 'listCourses' | 'setReminders'>;

export interface NotificationsNav {
  back: () => void;
  openMedicines: () => void;
  openHelp: () => void;
  openMedicine: (id: string) => void;
  addMedicine: () => void;
  checkSchedule: () => void;
}

export function useNotificationsNav(): NotificationsNav {
  const router = useRouter();
  return {
    back: () => (router.canGoBack() ? router.back() : router.replace('/')),
    openMedicines: () => router.push('/medicine-reminders'),
    openHelp: () => router.push('/reminders-help'),
    openMedicine: (id) => router.push({ pathname: '/medicine/[id]', params: { id } }),
    addMedicine: () => router.push('/medicine/schedule'),
    checkSchedule: () => router.push('/medications'),
  };
}

import { allowExactAlarms } from './ExactAlarmPrompt';
const openPhoneSettings = () => void withAyoreniOpenedUi(() => Linking.openSettings()).catch(() => {});
const platformOf = (): 'ios' | 'android' => (Platform.OS === 'android' ? 'android' : 'ios');

/**
 * Reloads when the screen comes back into focus (after Screen B or M02), but not on the first focus.
 *
 * NAV-01 (30 Dec 2026): the focus effect must not depend on `reload`. Screen A passed a new arrow on every render, so
 * the effect ran again after every render while focused, reloaded, set state, rendered, and ran again: the page froze
 * as soon as it was focused a second time (opening it by a push, or coming back to it). The latest `reload` is kept in
 * a ref and the effect runs only on focus.
 */
export function useReloadOnFocus(reload: () => void | Promise<void>) {
  const first = useRef(true);
  const latest = useRef(reload);
  latest.current = reload;
  useFocusEffect(
    useCallback(() => {
      if (!first.current) void latest.current();
      first.current = false;
    }, []),
  );
}

// ---- Screen A ---------------------------------------------------------------------------------------

export function NotificationsContainer({ nav, api = medicinesApi }: { nav: NotificationsNav; api?: Api }) {
  const { status, refresh } = useReminderStatus();
  const phoneCount = usePhoneCount();
  const phone = useThisPhoneReminders();
  const { courses, reload } = useScheduledCourses(api);
  const namesShown = useShowMedicineNames();
  const { familyEnabled } = useCurrentProfile();
  const lockNames = useLockScreenNames(useFamilyApi(), familyEnabled === true);
  const [confirm, setConfirm] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useReloadOnFocus(() => {
    void reload();
    void refresh();
  });
  // Read the permission again when the "Allow reminders" step closes.
  const allowRevision = useSyncExternalStore(subscribeAllowStep, allowStepRevision, allowStepRevision);
  useEffect(() => void refresh(), [allowRevision, refresh]);

  const preview = previewCourse(courses);
  const onTest = async () => {
    const result = await sendTestReminder(preview);
    if (result === 'sent') setToast(t('pn.test.sent'));
    else setToast(t('pn.test.failed'));
    void refresh();
  };

  return (
    <NotificationsView
      status={status}
      morePhones={(phoneCount ?? 0) > 1}
      thisPhoneOn={phone.on ?? true}
      ringingPhone={phone.ringing}
      canChangePhone={phone.canChange}
      courses={courses}
      namesShown={namesShown}
      previewCourse={preview}
      confirmNames={confirm}
      toast={toast}
      onBack={nav.back}
      onOpenPhoneSettings={openPhoneSettings}
      onPhoneToggle={(on) => void phone.change(on)}
      onAllow={openAllowStep}
      onMedicines={nav.openMedicines}
      onTest={() => void onTest()}
      onHelp={nav.openHelp}
      onCheckAlarms={Platform.OS === 'android' && Number(Platform.Version) >= EXACT_ALARM_OFF_BY_DEFAULT_API ? () => void allowExactAlarms() : undefined}
      // Turning names on asks first (anyone who sees the phone or watch could see the medicines). Off needs no confirm.
      peopleNames={lockNames.on === null || familyEnabled !== true ? undefined : { on: lockNames.on, failed: lockNames.failed, onChange: lockNames.change }}
      onNames={(on) => (on ? setConfirm(true) : void setShowMedicineNames(false))}
      onConfirmShow={() => {
        setConfirm(false);
        void setShowMedicineNames(true);
      }}
      onConfirmKeep={() => setConfirm(false)}
      onHideToast={() => setToast(null)}
    />
  );
}

// ---- Screen B ---------------------------------------------------------------------------------------

export function MedicineRemindersContainer({ nav, api = medicinesApi, reactivated = false }: { nav: NotificationsNav; api?: Api; reactivated?: boolean }) {
  const { load, courses, reload, set, busyId } = useScheduledCourses(api);
  const offline = useConnectivity().status === 'offline';
  const [notice, setNotice] = useState<'saveFailed' | 'conflict' | 'declined' | null>(null);
  const { refresh } = useReminderStatus();
  useReloadOnFocus(reload);
  return (
    <MedicineRemindersView
      load={load}
      courses={courses}
      busyId={busyId}
      reactivated={reactivated}
      offline={offline}
      notice={notice}
      onBack={nav.back}
      onToggle={(course, on) => {
        setNotice(null);
        void set(course, on).then((result) => {
          if (result === 'failed') setNotice('saveFailed');
          else if (result === 'conflict') setNotice('conflict');
          else if (result === 'declined') setNotice('declined');
          void refresh();
        });
      }}
      onOpenMedicine={nav.openMedicine}
      onAdd={nav.addMedicine}
      onRetry={() => void reload()}
      onCheckSchedule={nav.checkSchedule}
    />
  );
}

// ---- Screen C ---------------------------------------------------------------------------------------

export function ReminderHelpContainer({ nav, api = medicinesApi }: { nav: NotificationsNav; api?: Api }) {
  const { status, refresh } = useReminderStatus();
  const phoneCount = usePhoneCount();
  const phone = useThisPhoneReminders();
  const { courses } = useScheduledCourses(api);
  const [toast, setToast] = useState<string | null>(null);
  useReloadOnFocus(refresh);
  const platform = platformOf();

  const items = status
    ? helpItems({ platform, status, morePhones: (phoneCount ?? 0) > 1, remindersOnThisPhone: phone.on ?? true, ringingPhone: phone.ringing })
    : [];
  const onAction = (action: HelpAction) => {
    if (action === 'turnOn') void phone.change(true);
    else if (action === 'alarms') void allowExactAlarms();
    else openPhoneSettings();
  };
  const onTest = async () => {
    const result = await sendTestReminder(previewCourse(courses));
    setToast(t(result === 'sent' ? 'pn.test.sent' : 'pn.test.failed'));
    void refresh();
  };

  return (
    <ReminderHelpView
      items={items}
      showTest={status !== null && status.permission !== 'blocked'}
      toast={toast}
      onBack={nav.back}
      onAction={onAction}
      onTest={() => void onTest()}
      onHideToast={() => setToast(null)}
    />
  );
}
