/**
 * Invariants 14 and 15 on the Phase 8 reminder engine. Delivery, dismissal, snooze and tap never call any
 * intake API and never change a dose. Ported from the old engine's suites and kept strict: the engine is
 * given a spy over the whole medicines API, and every notification event is fired at it.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import path from 'path';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn(async () => undefined) },
}));

import { authService } from '../../services/auth/auth-service';
import { createFakeMedicines, fakeCourse, FAKE_NOW_ISO, FAKE_TZ } from '../../features/dev-preview/medicinesFake';
import { createReminderEngine, handleReminderResponse, registerReminderResponses, resetHandledResponsesForTesting, SNOOZE_PREFIX } from '../../services/reminders/engine';
import { configureForegroundHandler, setNotificationsModuleForTesting } from '../../services/reminders/native';
import { fakeNotifications, response } from '../reminders/support';

const NOW = Date.parse(FAKE_NOW_ISO);
const DEFAULT = 'expo.modules.notifications.actions.DEFAULT';
const DISMISS = 'expo.modules.notifications.actions.DISMISS';
const dose = { type: 'medicine_reminder', courseIds: ['c1'] };

describe('Invariant: reminder events never mark a dose Taken and call no intake API', () => {
  let n: ReturnType<typeof fakeNotifications>;
  let f: ReturnType<typeof createFakeMedicines>;
  let opened: number;
  const snapshot = () => JSON.stringify(f.courses);
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const writes = () => f.calls.filter((c) => /intake|Intake|create|edit|pause|resume|stop|complete|extend|delete|record/.test(c.method));

  beforeEach(() => {
    vi.restoreAllMocks();
    resetHandledResponsesForTesting();
    n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    f = createFakeMedicines([
      fakeCourse({
        id: 'c1',
        nameAsWritten: 'Testmed A 500 mg',
        schedule: { version: 1, asNeeded: false, times: ['08:00', '20:00'], days: [], intervalDays: null, everyHours: null, startDate: '2026-11-01', endDate: null, timeZone: FAKE_TZ, remindersOn: true },
      }),
    ]);
    opened = 0;
  });

  it('scheduling and topping up only read: no write call reaches the medicines API', async () => {
    const engine = createReminderEngine({
      loadCourses: async () => (await f.api.listCourses('scheduled', 'all')).courses,
      now: () => NOW,
    });
    const before = snapshot();
    await engine.refresh();
    await engine.refresh();
    await engine.cancelAll();
    expect(f.calls.map((c) => c.method)).toEqual(['listCourses', 'listCourses']);
    expect(writes()).toEqual([]);
    expect(snapshot()).toBe(before);
  });

  it.each([
    ['a tap', DEFAULT, dose],
    ['a dismiss', DISMISS, dose],
    ['Snooze 15 min', 'SNOOZE', dose],
    ['an action literally named TAKEN', 'TAKEN', dose],
    ['an action literally named SKIP', 'SKIP', dose],
    ['a payload that asks for Taken', DEFAULT, { ...dose, action: 'TAKEN', status: 'TAKEN' }],
    ['a payload naming a course and dose', DEFAULT, { ...dose, courseId: 'c1', scheduledDate: '2026-11-06', scheduledTime: '08:00' }],
    ['the keep-going notification', DEFAULT, { type: 'keep_going', courseIds: [] }],
    ['a payload that is not ours', DEFAULT, { medicationId: 'x' }],
    ['no payload', DEFAULT, null],
    ['a tap on the test reminder', DEFAULT, { type: 'test_reminder' }],
    ['a dismiss of the test reminder', DISMISS, { type: 'test_reminder' }],
  ])('%s writes nothing', async (_l, action, data) => {
    const before = snapshot();
    await handleReminderResponse(response(action, data, undefined, `id-${_l}`), () => void opened++);
    await tick();
    expect(f.calls).toEqual([]);
    expect(f.intakeBodies).toEqual([]);
    expect(snapshot()).toBe(before);
  });

  it('a tap opens Today; a snooze and a dismiss do not open anything', async () => {
    await handleReminderResponse(response(DEFAULT, dose, undefined, 'a'), () => void opened++);
    expect(opened).toBe(1);
    await handleReminderResponse(response('SNOOZE', dose, undefined, 'b'), () => void opened++);
    await handleReminderResponse(response(DISMISS, dose, undefined, 'c'), () => void opened++);
    expect(opened).toBe(1);
  });

  it('Snooze schedules the same group once, 15 minutes on, with the same text and no intake', async () => {
    await handleReminderResponse(response('SNOOZE', dose, { title: 'Time for Testmed A 500 mg', body: '' }, 's1'), () => {});
    expect(n.mod.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    const q = [...n.store.values()][0]!;
    expect(q.identifier.startsWith(SNOOZE_PREFIX)).toBe(true);
    expect(q.trigger).toMatchObject({ type: 'timeInterval', seconds: 900, repeats: false });
    expect(q.content.title).toBe('Time for Testmed A 500 mg');
    expect(q.content.data?.courseIds).toEqual(['c1']);
    // The same response delivered twice (listener and cold start) snoozes once.
    await handleReminderResponse(response('SNOOZE', dose, { title: 'x' }, 's1'), () => {});
    expect(n.mod.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(f.calls).toEqual([]);
  });

  it('the real listener, including a cold start from a tap, writes nothing', async () => {
    n.mod.getLastNotificationResponseAsync.mockResolvedValue(response(DEFAULT, dose, undefined, 'cold') as never);
    const stop = registerReminderResponses(() => void opened++);
    await tick();
    expect(opened).toBe(1);
    n.fire(response('SNOOZE', dose, undefined, 'live'));
    await tick();
    expect(f.calls).toEqual([]);
    stop();
  });

  it('the foreground handler returns display options only, with no app-icon badge', async () => {
    let handler: { handleNotification: (x: unknown) => Promise<Record<string, boolean>> } | undefined;
    n.mod.setNotificationHandler.mockImplementation((h: never) => void (handler = h));
    setNotificationsModuleForTesting(n.mod);
    configureForegroundHandler();
    const before = snapshot();
    const b = await handler!.handleNotification({ request: { identifier: 'n', content: { data: { status: 'TAKEN' } } } });
    expect(b).toEqual({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false });
    expect(snapshot()).toBe(before);
    expect(f.calls).toEqual([]);
  });

  it('the reminder code has no path to an intake or a dose status', () => {
    const dir = path.resolve(__dirname, '../../services/reminders');
    for (const file of fs.readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
      const code = fs.readFileSync(path.join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(code, `${file} must not record or delete intakes`).not.toMatch(/recordIntake|deleteIntake|\/intakes|recordAction|recordDoseAction|medicationStore|medicationService/);
      expect(code, `${file} must not mention TAKEN`).not.toMatch(/\bTAKEN\b/i);
      expect(code, `${file} must not send a patient id`).not.toMatch(/patientProfileId/);
      expect(code, `${file} must not log`).not.toMatch(/console\./);
    }
  });

  it('the medicines service wrapper tops up on a course write and not on an intake', async () => {
    const { createMedicinesApi } = await import('../../services/medicines/medicines-service');
    const { onCoursesChanged } = await import('../../services/reminders/changes');
    const calls: string[] = [];
    const course = { data: JSON.parse(JSON.stringify(fakeCourse({ id: 'c1', nameAsWritten: 'Testmed A' }))) };
    const client = { get: async () => course, post: async () => course, put: async () => course, patch: async () => course, delete: async () => undefined } as never;
    const off = onCoursesChanged(() => calls.push('changed'));
    const api = createMedicinesApi(client);
    await api.editSchedule('c1', { times: ['08:00'] });
    await api.recordIntake('c1', { status: 'taken' }).catch(() => {});
    await api.getCourse('c1', 'Asia/Kolkata');
    off();
    expect(calls).toEqual(['changed']);
  });
});
