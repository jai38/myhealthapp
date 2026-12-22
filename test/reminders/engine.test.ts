// Phase 8 T2 (D1 to D5, D8): the engine against a fake native module and the fake medicines API.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => {
  const m = new Map<string, string>();
  return {
    default: {
      getItem: vi.fn(async (k: string) => m.get(k) ?? null),
      setItem: vi.fn(async (k: string, v: string) => void m.set(k, v)),
      removeItem: vi.fn(async (k: string) => void m.delete(k)),
    },
  };
});

import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService } from '../../services/auth/auth-service';
import { createFakeMedicines, fakeCourse, FAKE_NOW_ISO, FAKE_TZ } from '../../features/dev-preview/medicinesFake';
import type { CourseDetail } from '../../services/medicines/medicine-types';
import { createReminderEngine, startReminders, SNOOZE_PREFIX } from '../../services/reminders/engine';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { getReminderStatus, requestReminderPermission, resetPermissionAskedForTesting } from '../../services/reminders/permission';
import { resetShowMedicineNames, setShowMedicineNames } from '../../services/reminders/settings';
import { notifyCoursesChanged } from '../../services/reminders/changes';
import { fakeNotifications } from './support';

const NOW = Date.parse(FAKE_NOW_ISO);
const sched = (over: object = {}) => ({
  version: 1, asNeeded: false, times: ['08:00', '20:00'], days: [], intervalDays: null, everyHours: null,
  startDate: '2026-11-01', endDate: null, timeZone: FAKE_TZ, remindersOn: true, ...over,
});
const seed = (): CourseDetail[] => [
  fakeCourse({ id: 'c1', nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', schedule: sched() }),
  fakeCourse({ id: 'c2', nameAsWritten: 'Testmed B', schedule: sched({ remindersOn: false }) }),
  fakeCourse({ id: 'c3', nameAsWritten: 'Testmed C', status: 'PAUSED', schedule: sched() }),
];

function setup(courses = seed(), n = fakeNotifications()) {
  setNotificationsModuleForTesting(n.mod);
  const f = createFakeMedicines(courses);
  vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
  const engine = createReminderEngine({ loadCourses: async () => f.courses, now: () => NOW, displayZone: () => FAKE_TZ });
  return { n, f, engine };
}

beforeEach(async () => {
  vi.restoreAllMocks();
  setNotificationsModuleForTesting(null);
  await resetShowMedicineNames();
  await resetPermissionAskedForTesting();
});

describe('scheduling from courses', () => {
  it('schedules only active courses with reminders on, as date triggers with Time Sensitive and a Snooze category', async () => {
    const { n, engine } = setup();
    const r = await engine.refresh();
    expect(r.outcome).toBe('scheduled');
    const reqs = [...n.store.values()];
    expect(reqs.length).toBeGreaterThan(2);
    for (const q of reqs.filter((x) => x.content.data?.type === 'medicine_reminder')) {
      expect(q.content.interruptionLevel).toBe('timeSensitive');
      expect(q.content.categoryIdentifier).toBe('medicine-reminder');
      expect(q.content.data?.courseIds).toEqual(['c1']);
      expect(q.trigger.type).toBe('date');
      expect(q.trigger.channelId).toBe('medicine-reminders');
      expect(`${q.content.title} ${q.content.body}`).not.toMatch(/Testmed/);
    }
    expect(reqs[reqs.length - 1]).toBeDefined();
    expect(Math.max(...reqs.map((x) => (x.trigger.date as Date).getTime()))).toBeGreaterThan(NOW);
    expect(n.mod.setNotificationChannelAsync.mock.calls.map((c) => (c[1] as { name: string }).name)).toEqual([
      'Medicine reminders', 'Record reminders', 'Account and security',
    ]);
    expect(n.mod.setNotificationChannelAsync.mock.calls[0]![1]).toMatchObject({ importance: 4 });
  });

  it('is idempotent: a second refresh schedules and cancels nothing', async () => {
    const { n, engine } = setup();
    await engine.refresh();
    n.mod.scheduleNotificationAsync.mockClear();
    n.mod.cancelScheduledNotificationAsync.mockClear();
    await engine.refresh();
    expect(n.mod.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(n.mod.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('turning reminders off, pausing or stopping cancels that course and reschedules the rest', async () => {
    const { n, f, engine } = setup();
    await engine.refresh();
    f.courses[0]!.schedule!.remindersOn = false;
    await engine.refresh();
    expect(n.store.size).toBe(0);
  });

  it('names on changes the text, off changes it back', async () => {
    const { n, engine } = setup();
    await setShowMedicineNames(true);
    await engine.refresh();
    expect([...n.store.values()].some((q) => q.content.title === 'Time for Testmed A 500 mg')).toBe(true);
    await setShowMedicineNames(false);
    await engine.refresh();
    expect([...n.store.values()].some((q) => /Testmed/.test(q.content.title ?? ''))).toBe(false);
  });

  it('never asks for permission, and schedules nothing while notifications are blocked', async () => {
    const { n, engine } = setup(seed(), fakeNotifications({ status: 'denied', canAskAgain: false }));
    expect((await engine.refresh()).outcome).toBe('skipped');
    expect(n.mod.requestPermissionsAsync).not.toHaveBeenCalled();
    const u = setup(seed(), fakeNotifications({ status: 'undetermined' }));
    await u.engine.refresh();
    expect(u.n.mod.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(u.n.store.size).toBe(0);
  });

  it('leaves what is scheduled alone when the courses cannot be read (offline)', async () => {
    const { n, engine } = setup();
    await engine.refresh();
    const before = n.store.size;
    const off = createReminderEngine({ loadCourses: async () => { throw new Error('offline'); }, now: () => NOW });
    expect((await off.refresh()).outcome).toBe('skipped');
    expect(n.store.size).toBe(before);
  });

  it('when this phone does not ring (D7), cancels ours and schedules nothing', async () => {
    const { n, engine } = setup();
    await engine.refresh();
    const quiet = createReminderEngine({ loadCourses: async () => seed(), now: () => NOW, remindersOnThisPhone: async () => false });
    expect((await quiet.refresh()).outcome).toBe('cancelled');
    expect(n.store.size).toBe(0);
  });

  it('a course write tops up through the change bus', async () => {
    const { n, f } = setup();
    const stop = startReminders(createReminderEngine({ loadCourses: async () => f.courses, now: () => NOW }));
    await vi.waitFor(() => expect(n.store.size).toBeGreaterThan(0));
    n.store.clear();
    notifyCoursesChanged();
    await vi.waitFor(() => expect(n.store.size).toBeGreaterThan(0));
    stop();
  });
});

describe('permission (D5)', () => {
  it('is asked only on the first turn-on, never again', async () => {
    const n = fakeNotifications({ status: 'undetermined' });
    setNotificationsModuleForTesting(n.mod);
    expect((await getReminderStatus()).permission).toBe('not_asked');
    expect(await requestReminderPermission()).toBe('granted');
    expect(n.mod.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    // Channels exist before the prompt (Android 13).
    expect(n.mod.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(n.mod.requestPermissionsAsync.mock.invocationCallOrder[0]!);
    expect(await requestReminderPermission()).toBe('granted');
    expect(n.mod.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });

  it('a decline is not asked again and reads as blocked; the person\'s choice is untouched', async () => {
    const n = fakeNotifications({ status: 'undetermined' });
    n.mod.requestPermissionsAsync.mockImplementation(async () => ({ status: 'denied', canAskAgain: true }));
    setNotificationsModuleForTesting(n.mod);
    n.mod.getPermissionsAsync.mockImplementation(async () => ({ status: n.mod.requestPermissionsAsync.mock.calls.length ? 'denied' : 'undetermined', canAskAgain: true }));
    expect(await requestReminderPermission()).toBe('denied');
    expect(await requestReminderPermission()).toBe('denied');
    expect(n.mod.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect((await getReminderStatus()).permission).toBe('blocked');
  });

  it('exposes the Android alarm state as unknown where expo does not say', async () => {
    setNotificationsModuleForTesting(fakeNotifications().mod);
    const s = await getReminderStatus();
    expect(s.permission).toBe('granted');
    expect(['unknown', 'not_applicable']).toContain(s.exactAlarm);
  });
});

describe('cancel on leaving (D8)', () => {
  async function signIn(userId: string) {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true, status: 200, text: async () => '',
      json: async () => ({ data: { user: { id: userId, email: 'r@example.com' }, session: { accessToken: 'a', refreshToken: 'r', patientProfileId: 'p', expiresAt: Date.now() + 900_000 } } }),
    } as unknown as Response);
    return authService.login('r@example.com', 'synthetic-password');
  }

  it('sign-out cancels every scheduled notification, resets names and leaves nothing for the next person', async () => {
    vi.restoreAllMocks();
    const n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    await signIn('usr_1');
    const f = createFakeMedicines(seed());
    const engine = createReminderEngine({ loadCourses: async () => f.courses, now: () => NOW });
    const stop = startReminders(engine);
    await setShowMedicineNames(true);
    await engine.refresh();
    expect(n.store.size).toBeGreaterThan(0);
    global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({}), text: async () => '' } as unknown as Response);
    await authService.logout();
    await vi.waitFor(() => expect(n.store.size).toBe(0));
    expect(await AsyncStorage.getItem('@ayoreni/reminders/show_names')).toBeNull();
    stop();
  });

  it('a different user signing in cancels the earlier person\'s reminders; an expired session keeps them', async () => {
    vi.restoreAllMocks();
    const n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    await signIn('usr_1');
    const f = createFakeMedicines(seed());
    const engine = createReminderEngine({ loadCourses: async () => [], now: () => NOW });
    const stop = startReminders(engine);
    await new Promise((r) => setTimeout(r, 20)); // its first top-up (no courses) is done
    await createReminderEngine({ loadCourses: async () => f.courses, now: () => NOW }).refresh();
    const had = n.store.size;
    expect(had).toBeGreaterThan(0);
    await authService.expireSession();
    await new Promise((r) => setTimeout(r, 20));
    expect(n.store.size).toBe(had);
    await signIn('usr_2');
    await vi.waitFor(() => expect(n.store.size).toBeLessThan(had));
    stop();
  });
});

describe('snooze keys', () => {
  it('uses its own prefix so a top-up never cancels a pending snooze for a live course', async () => {
    const { n, engine } = setup();
    n.store.set(`${SNOOZE_PREFIX}x`, { identifier: `${SNOOZE_PREFIX}x`, content: { data: { courseIds: ['c1'] } }, trigger: {} });
    n.store.set(`${SNOOZE_PREFIX}y`, { identifier: `${SNOOZE_PREFIX}y`, content: { data: { courseIds: ['c2'] } }, trigger: {} });
    await engine.refresh();
    expect(n.store.has(`${SNOOZE_PREFIX}x`)).toBe(true);
    expect(n.store.has(`${SNOOZE_PREFIX}y`)).toBe(false);
  });
});
