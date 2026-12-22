// The "Allow reminders" step: when it shows, what it asks and in which order, what is scheduled after Allow, and
// what a "no" leaves behind. Synthetic data only; nothing here may write a dose (rules 14 and 15).
import fs from 'node:fs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { declinedAllowStep, needsAllowStep, runAllowStep, saveAllowAnswer } from '../../services/reminders/allowStep';
import { claimRemindersOnThisPhone, setDeviceRemindersSource, setPhoneOffByChoice } from '../../services/reminders/device';
import { createReminderEngine } from '../../services/reminders/engine';
import { EXACT_ALARM_ASKED_KEY } from '../../services/reminders/exactAlarm';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { resetPermissionAskedForTesting } from '../../services/reminders/permission';
import { todayCardReason } from '../../services/reminders/problem';
import { authService } from '../../services/auth/auth-service';
import { fakeNotifications } from './support';

vi.mock('@react-native-async-storage/async-storage', () => {
  const m = new Map<string, string>();
  return {
    default: {
      getItem: async (k: string) => m.get(k) ?? null,
      setItem: async (k: string, v: string) => void m.set(k, v),
      removeItem: async (k: string) => void m.delete(k),
      clear: async () => m.clear(),
      getAllKeys: async () => [...m.keys()],
      multiRemove: async (ks: string[]) => ks.forEach((k) => m.delete(k)),
    },
  };
});

const ANDROID_14 = { os: 'android', version: 34 };
const course = {
  id: 'a',
  status: 'ACTIVE' as const,
  nameAsWritten: 'Testmed A',
  strength: '500 mg',
  schedule: { asNeeded: false, times: ['08:00'], days: [], intervalDays: null, everyHours: null, startDate: '2026-12-01', endDate: null, timeZone: 'Asia/Kolkata', remindersOn: true },
};

let n: ReturnType<typeof fakeNotifications>;
const use = (opts: Parameters<typeof fakeNotifications>[0]) => {
  n = fakeNotifications(opts);
  setNotificationsModuleForTesting(n.mod);
};
beforeEach(async () => {
  await AsyncStorage.clear();
  await resetPermissionAskedForTesting();
  setDeviceRemindersSource(null);
  use({ status: 'undetermined' });
  vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
});
afterEach(() => {
  setNotificationsModuleForTesting(null);
  vi.restoreAllMocks();
});

describe('when the step shows', () => {
  it('shows while notifications are not allowed, once per person, and never on the web', async () => {
    expect(await needsAllowStep('u1', ANDROID_14)).toBe(true);
    expect(await needsAllowStep('u1', { os: 'web', version: undefined })).toBe(false);
    await saveAllowAnswer('u1', 'declined');
    expect(await needsAllowStep('u1', ANDROID_14)).toBe(false);
    expect(await needsAllowStep('u2', ANDROID_14)).toBe(true); // another person is asked
  });

  it('with notifications allowed, still shows on Android 14 until "Alarms & reminders" was offered', async () => {
    use({ status: 'granted' });
    expect(await needsAllowStep('u1', ANDROID_14)).toBe(true);
    expect(await needsAllowStep('u1', { os: 'android', version: 33 })).toBe(false);
    await AsyncStorage.setItem(EXACT_ALARM_ASKED_KEY, '1');
    expect(await needsAllowStep('u1', ANDROID_14)).toBe(false);
  });
});

describe('Allow', () => {
  it('asks for notifications, then the alarm page, then schedules every active medicine', async () => {
    const order: string[] = [];
    n.mod.requestPermissionsAsync.mockImplementation(async () => {
      order.push('notifications');
      n.setStatus('granted');
      return { status: 'granted', canAskAgain: true };
    });
    setDeviceRemindersSource({ isOn: async () => true, claim: async () => void order.push('claim') });
    const engine = createReminderEngine({
      loadCourses: async () => [course],
      loadRecorded: async () => [],
      now: () => Date.parse('2026-12-22T00:00:00Z'),
      userId: () => 'u1',
    });
    const answer = await runAllowStep('u1', ANDROID_14, {
      openAlarmPage: async () => void order.push('alarms'),
      schedule: () => engine.refresh(),
    });
    expect(answer).toBe('allowed');
    expect(order).toEqual(['notifications', 'claim', 'alarms']);
    expect([...n.store.values()].some((r) => r.content.data?.type === 'medicine_reminder')).toBe(true);
    expect(await AsyncStorage.getItem(EXACT_ALARM_ASKED_KEY)).toBe('1'); // the old one-time dialog does not ask again
    // The medicine channel is high importance, with sound and vibration.
    expect(n.mod.setNotificationChannelAsync).toHaveBeenCalledWith('medicine-reminders', expect.objectContaining({ importance: 4, sound: 'default', enableVibrate: true }));
  });

  it('opens the app settings when the phone will not ask again', async () => {
    use({ status: 'denied', canAskAgain: false });
    const openAppSettings = vi.fn(async () => n.setStatus('granted'));
    expect(await runAllowStep('u1', ANDROID_14, { openAppSettings, openAlarmPage: async () => {} })).toBe('allowed');
    expect(openAppSettings).toHaveBeenCalled();
    expect(n.mod.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('a refusal schedules nothing, is remembered, and Today offers it again', async () => {
    n.mod.requestPermissionsAsync.mockResolvedValue({ status: 'denied', canAskAgain: true });
    const openAlarmPage = vi.fn(async () => {});
    const schedule = vi.fn(async () => {});
    expect(await runAllowStep('u1', ANDROID_14, { openAlarmPage, schedule })).toBe('declined');
    expect(openAlarmPage).not.toHaveBeenCalled();
    expect(schedule).not.toHaveBeenCalled();
    expect(await declinedAllowStep('u1')).toBe(true);
    const status = { permission: 'blocked' as const, exactAlarm: 'unknown' as const };
    const base = { status, anyRemindersOn: false, remindersOnThisPhone: true, phoneCount: 1 };
    expect(todayCardReason({ ...base, declinedAllow: true })).toBe('not_allowed');
    expect(todayCardReason({ ...base, declinedAllow: true, status: { ...status, permission: 'granted' } })).toBeNull();
  });
});

describe('turning reminders off stays off', () => {
  it('does not claim the phone again after the person turned it off', async () => {
    const claim = vi.fn(async () => {});
    setDeviceRemindersSource({ isOn: async () => false, claim });
    await setPhoneOffByChoice(true);
    await claimRemindersOnThisPhone();
    expect(claim).not.toHaveBeenCalled();
    await setPhoneOffByChoice(false);
    await claimRemindersOnThisPhone();
    expect(claim).toHaveBeenCalledOnce();
  });
});

describe('placement and rules', () => {
  const read = (f: string) => fs.readFileSync(f, 'utf8');
  it('is mounted over sign-up (before the profile) and over the signed-in app, inside app lock', () => {
    const layout = read('app/_layout.tsx');
    expect(layout).toContain("{gate === 'onboarding' ? <AllowRemindersGate userId={session?.userId ?? null} /> : null}");
    const signedIn = layout.slice(layout.indexOf('<AppLockGate>'), layout.indexOf('</AppLockGate>'));
    expect(signedIn).toContain('<AllowRemindersGate');
  });
  it('touches no dose, intake or course write (rules 11, 14, 15)', () => {
    for (const f of ['services/reminders/allowStep.ts', 'features/notifications/AllowReminders.tsx']) {
      expect(read(f)).not.toMatch(/intake|markTaken|recordDose|setReminders|createCourse/i);
    }
  });
});
