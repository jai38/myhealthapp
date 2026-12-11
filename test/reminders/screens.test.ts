// Phase 8 T3: the rules behind PR-05 (Screens A to C, the Today card, the test reminder, the record-checking
// reminder) and the server wiring from backend T1. Synthetic data only.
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

import { ApiError } from '../../services/api/client';
import { fakeCourse, FAKE_TZ } from '../../features/dev-preview/medicinesFake';
import {
  helpItems,
  isListed,
  medicinesSubtitle,
  reminderToggleInput,
  settingsRowSubtitle,
  type ListedCourse,
} from '../../features/notifications/notificationsModel';
import { deliveryProblem, todayCardReason } from '../../services/reminders/problem';
import { TODAY_CARD_HIDE_MS, dismissTodayCard, isDismissed, readTodayCardDismissed, resetTodayCardDismissal } from '../../services/reminders/dismissal';
import { CHANNEL_ACCOUNT, CHANNEL_RECORD, setNotificationsModuleForTesting } from '../../services/reminders/native';
import { resetPermissionAskedForTesting } from '../../services/reminders/permission';
import { resetShowMedicineNames, setShowMedicineNames } from '../../services/reminders/settings';
import { TYPE_TEST, sendTestReminder, testReminderText } from '../../services/reminders/testReminder';
import {
  cancelCheckReminder,
  defaultCheckReminderAt,
  readCheckReminder,
  setCheckReminder,
  setCheckReminderSink,
  syncCheckReminder,
} from '../../services/reminders/checkReminder';
import { createDeviceRemindersSource, connectReminderServer } from '../../services/reminders/server';
import { canSetRemindersOnThisPhone, setDeviceRemindersSource, setPushTokenSink, remindersOnThisPhone } from '../../services/reminders/device';
import { turnOnReminders } from '../../services/reminders/turnOn';
import { fakeNotifications } from './support';

const sched = (over: object = {}) => ({
  version: 1, asNeeded: false, times: ['08:00', '20:00'], days: [], intervalDays: null, everyHours: null,
  startDate: '2026-11-01', endDate: null, timeZone: FAKE_TZ, remindersOn: true, ...over,
});
const course = (over: object = {}, id = 'c1'): ListedCourse =>
  fakeCourse({ id, nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', schedule: sched(over) as never });

beforeEach(async () => {
  setNotificationsModuleForTesting(null);
  setDeviceRemindersSource(null);
  setPushTokenSink(null);
  setCheckReminderSink(null);
  await resetPermissionAskedForTesting();
  await resetShowMedicineNames();
});

describe('channels', () => {
  it('the account channel id matches the one the server sends pushes on', () => {
    expect(CHANNEL_ACCOUNT).toBe('account_security');
    expect(CHANNEL_RECORD).toBe('record-reminders');
  });
});

describe('Screen A problems (AT-PR5-01, AT-PR5-10)', () => {
  it('blocked notifications and blocked alarms are problems; unknown and not asked are not', () => {
    expect(deliveryProblem({ permission: 'blocked', exactAlarm: 'unknown' })).toBe('notifications_off');
    expect(deliveryProblem({ permission: 'granted', exactAlarm: 'blocked' })).toBe('alarms_off');
    expect(deliveryProblem({ permission: 'granted', exactAlarm: 'unknown' })).toBeNull();
    expect(deliveryProblem({ permission: 'not_asked', exactAlarm: 'unknown' })).toBeNull();
    expect(deliveryProblem({ permission: 'granted', exactAlarm: 'allowed' })).toBeNull();
  });

  it('the Settings row says what the names setting is, and amber when blocked', () => {
    expect(settingsRowSubtitle('granted', false)).toEqual({ text: 'Medicine names hidden on lock screen', tone: 'plain' });
    expect(settingsRowSubtitle('not_asked', true)).toEqual({ text: 'Medicine names shown on lock screen', tone: 'plain' });
    expect(settingsRowSubtitle('blocked', true)).toEqual({ text: 'Off for Ayoreni on this phone', tone: 'amber' });
  });

  it('counts the medicines with reminders on, and lists only active scheduled ones (AT-PR5-05)', () => {
    const list = [course({}, 'a'), course({ remindersOn: false }, 'b'), course({}, 'c')];
    expect(medicinesSubtitle(list)).toBe('On for 2 of 3 medicines');
    expect(medicinesSubtitle([course({ remindersOn: false })])).toBe('Off for all medicines');
    expect(medicinesSubtitle([course()])).toBe('On for 1 of 1 medicine');
    expect(medicinesSubtitle([])).toBe('No medicines with a schedule yet');
    const paused = fakeCourse({ id: 'p', nameAsWritten: 'Testmed P', status: 'PAUSED', schedule: sched() as never });
    const needed = fakeCourse({ id: 'n', nameAsWritten: 'Testmed N', whenNeeded: true, schedule: sched({ asNeeded: true, times: [] }) as never });
    expect(isListed(paused)).toBe(false);
    expect(isListed(needed)).toBe(false);
    expect(isListed(course())).toBe(true);
  });
});

describe('the schedule edit that turns a reminder on or off', () => {
  it('sends the stored schedule unchanged: times, days, interval, end date and zone; no start date', () => {
    const s = course({ times: ['08:00', '20:00'], days: [1, 3], endDate: '2026-12-01', remindersOn: false }).schedule!;
    expect(reminderToggleInput(s, true)).toEqual({ timeZone: FAKE_TZ, remindersOn: true, endDate: '2026-12-01', times: ['08:00', '20:00'], days: [1, 3] });
    const i = course({ times: ['09:00'], intervalDays: 2 }).schedule!;
    expect(reminderToggleInput(i, false)).toEqual({ timeZone: FAKE_TZ, remindersOn: false, times: ['09:00'], intervalDays: 2 });
  });

  it('every few hours sends from and to, never the worked-out times, and keeps a first-dose choice', () => {
    const h = course({ times: ['06:00', '12:00', '18:00', '24:00'], everyHours: { hours: 6, from: '06:00', to: '24:00' }, everyHoursReminder: 'first_dose' }).schedule!;
    const out = reminderToggleInput(h, true);
    expect(out.everyHours).toEqual({ hours: 6, from: '06:00', to: '24:00' });
    expect(out.times).toBeUndefined();
    expect(out.everyHoursReminder).toBe('first_dose');
    // Nothing the server did not send is added.
    expect(reminderToggleInput(course({ everyHours: { hours: 6, from: '06:00', to: '24:00' } }).schedule!, true).everyHoursReminder).toBeUndefined();
  });
});

describe('Screen C order (PR-05 v1.2)', () => {
  const ids = (x: ReturnType<typeof helpItems>) => x.map((i) => i.id);
  it('failing checks first, then guidance, then passing checks', () => {
    const items = helpItems({ platform: 'android', status: { permission: 'blocked', exactAlarm: 'blocked' }, morePhones: true, remindersOnThisPhone: false, ringingPhone: 'iPhone 15' });
    expect(ids(items)).toEqual(['notifications', 'alarms', 'phone', 'battery']);
    const mixed = helpItems({ platform: 'android', status: { permission: 'granted', exactAlarm: 'blocked' }, morePhones: false, remindersOnThisPhone: true, ringingPhone: null });
    expect(ids(mixed)).toEqual(['alarms', 'battery', 'notifications']);
  });
  it('an unknown alarm state is guidance, never a pass or a fail', () => {
    const items = helpItems({ platform: 'android', status: { permission: 'granted', exactAlarm: 'unknown' }, morePhones: false, remindersOnThisPhone: true, ringingPhone: null });
    expect(items.find((i) => i.id === 'alarms')).toMatchObject({ kind: 'guidance', ok: false });
  });
  it('the phone row shows only with more than one phone, and names the ringing phone', () => {
    const one = helpItems({ platform: 'ios', status: { permission: 'granted', exactAlarm: 'not_applicable' }, morePhones: false, remindersOnThisPhone: false, ringingPhone: null });
    expect(ids(one)).not.toContain('phone');
    const two = helpItems({ platform: 'ios', status: { permission: 'granted', exactAlarm: 'not_applicable' }, morePhones: true, remindersOnThisPhone: false, ringingPhone: 'iPhone 15' });
    expect(two[0]).toMatchObject({ id: 'phone', ok: false, body: 'They ring on iPhone 15.', action: 'turnOn' });
    expect(ids(two)).toContain('focus');
  });
});

describe('Today card (D12)', () => {
  const ok = { permission: 'granted', exactAlarm: 'unknown' } as const;
  const blocked = { permission: 'blocked', exactAlarm: 'unknown' } as const;
  it('needs a medicine with reminders on, then a blocked phone, or the only phone being off', () => {
    expect(todayCardReason({ status: blocked, anyRemindersOn: false, remindersOnThisPhone: true, phoneCount: 1 })).toBeNull();
    expect(todayCardReason({ status: blocked, anyRemindersOn: true, remindersOnThisPhone: true, phoneCount: 1 })).toBe('notifications_off');
    expect(todayCardReason({ status: ok, anyRemindersOn: true, remindersOnThisPhone: false, phoneCount: 1 })).toBe('phone_off');
    // With a second phone ringing, this phone being off is its own choice (AT-PR5-12), not a problem.
    expect(todayCardReason({ status: ok, anyRemindersOn: true, remindersOnThisPhone: false, phoneCount: 2 })).toBeNull();
    expect(todayCardReason({ status: ok, anyRemindersOn: true, remindersOnThisPhone: false, phoneCount: null })).toBeNull();
    expect(todayCardReason({ status: { permission: 'not_asked', exactAlarm: 'unknown' }, anyRemindersOn: true, remindersOnThisPhone: true, phoneCount: 1 })).toBeNull();
  });

  it('Not Now hides it for 7 days on this phone, then it returns', async () => {
    const t0 = Date.parse('2026-11-06T10:00:00Z');
    expect(await readTodayCardDismissed(t0)).toBe(false);
    await dismissTodayCard(t0);
    expect(await readTodayCardDismissed(t0 + TODAY_CARD_HIDE_MS - 1)).toBe(true);
    expect(await readTodayCardDismissed(t0 + TODAY_CARD_HIDE_MS)).toBe(false);
    await resetTodayCardDismissal();
    expect(await readTodayCardDismissed(t0 + 1000)).toBe(false);
    expect(isDismissed('not a number', t0)).toBe(false);
  });
});

describe('Send a Test Reminder (AT-PR5-07)', () => {
  const med = { nameAsWritten: 'Testmed A 500 mg', strength: '500 mg' };
  it('real format with (test); names only when the person turned them on', () => {
    expect(testReminderText(med, false)).toEqual({ title: 'Time for your medicine (test)', body: 'Open Ayoreni to see which ones' });
    expect(testReminderText(med, true).title).toBe('Time for Testmed A 500 mg (test)');
    expect(testReminderText(null, true).title).toBe('Time for your medicine (test)');
  });

  it('schedules one local notification about 5 s ahead, no Snooze, no course ids, no dose', async () => {
    const n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    expect(await sendTestReminder(med)).toBe('sent');
    const [req] = [...n.store.values()];
    expect(req!.content.title).toBe('Time for your medicine (test)');
    expect(req!.trigger).toMatchObject({ type: 'timeInterval', seconds: 5, repeats: false, channelId: 'medicine-reminders' });
    expect(req!.content.data).toEqual({ type: TYPE_TEST });
    expect(req!.content.categoryIdentifier).toBeUndefined();
    await setShowMedicineNames(true);
    await sendTestReminder(med);
    expect([...n.store.values()].some((r) => r.content.title === 'Time for Testmed A 500 mg (test)')).toBe(true);
  });

  it('is blocked, and sends nothing, when notifications are off', async () => {
    const n = fakeNotifications({ status: 'denied', canAskAgain: false });
    setNotificationsModuleForTesting(n.mod);
    expect(await sendTestReminder(med)).toBe('blocked');
    expect(n.store.size).toBe(0);
  });
});

describe('record-checking reminder (D13)', () => {
  const NOW = Date.parse('2026-11-06T10:30:00+05:30');
  it('defaults to the next 9:00 AM', () => {
    const early = defaultCheckReminderAt(new Date(2026, 10, 6, 7, 0).getTime());
    expect([early.getDate(), early.getHours(), early.getMinutes()]).toEqual([6, 9, 0]);
    const late = defaultCheckReminderAt(new Date(2026, 10, 6, 10, 30).getTime());
    expect([late.getDate(), late.getHours()]).toEqual([7, 9]);
  });

  it('schedules a generic notification on the Record reminders channel and tells the server', async () => {
    const n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    const put = vi.fn(async () => undefined);
    const remove = vi.fn(async () => undefined);
    setCheckReminderSink({ put, remove });
    const at = new Date(NOW + 3_600_000);
    expect(await setCheckReminder('rec-1', at)).toBe('set');
    const req = n.store.get('ayo-chk-rec-1')!;
    expect(req.content.title).toBe('You have a record to finish checking');
    expect(req.content.body).toBeUndefined();
    expect(req.content.data).toEqual({ type: 'record_reminder', recordId: 'rec-1' });
    expect(req.trigger).toMatchObject({ channelId: 'record-reminders' });
    expect(put).toHaveBeenCalledWith('rec-1', at.toISOString());
    expect((await readCheckReminder('rec-1', NOW))?.getTime()).toBe(at.getTime());
    await cancelCheckReminder('rec-1');
    expect(n.store.size).toBe(0);
    expect(remove).toHaveBeenCalledWith('rec-1');
  });

  it('says so when notifications are off and sets nothing', async () => {
    const n = fakeNotifications({ status: 'denied', canAskAgain: false });
    setNotificationsModuleForTesting(n.mod);
    expect(await setCheckReminder('rec-1', new Date(NOW + 1000))).toBe('notifications_off');
    expect(n.store.size).toBe(0);
  });

  it('puts back a server time this phone does not hold, only while it is ahead', async () => {
    const n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    const future = new Date(NOW + 86_400_000).toISOString();
    expect((await syncCheckReminder('rec-2', future, NOW))?.toISOString()).toBe(future);
    expect(n.store.has('ayo-chk-rec-2')).toBe(true);
    expect(await syncCheckReminder('rec-3', new Date(NOW - 1000).toISOString(), NOW)).toBeNull();
    expect(await syncCheckReminder('rec-4', null, NOW)).toBeNull();
  });
});

describe('server wiring (backend T1)', () => {
  const reply = (over: object = {}) => ({ data: { remindersEnabled: false, phonesSignedIn: 2, ringsOn: { id: 'd2', name: 'Asha Test phone', model: 'iPhone 15', current: false }, ...over } });

  it('reads this phone, names the phone that rings, and writes exactly the documented bodies', async () => {
    const get = vi.fn(async () => reply());
    const put = vi.fn(async () => reply());
    const src = createDeviceRemindersSource({ get, put } as never);
    expect(await src.isOn()).toBe(false);
    expect(await src.phonesSignedIn?.()).toBe(2);
    expect(await src.ringingPhoneName?.()).toBe('iPhone 15');
    await src.setOn?.(true);
    await src.claim?.();
    expect(put.mock.calls).toEqual([
      ['/auth/devices/current/reminders', { enabled: true }],
      ['/auth/devices/current/reminders', { useDefault: true }],
    ]);
    expect(get).toHaveBeenCalledWith('/auth/devices/current/reminders');
  });

  it('ringsOn this phone names nothing, and a 404 means not available (rings here), not an error', async () => {
    const own = createDeviceRemindersSource({ get: vi.fn(async () => reply({ remindersEnabled: true, ringsOn: { id: 'd1', name: 'x', model: null, current: true } })), put: vi.fn() } as never);
    expect(await own.ringingPhoneName?.()).toBeNull();
    const gone = createDeviceRemindersSource({ get: vi.fn(async () => { throw new ApiError(404, 'NOT_FOUND', 'no'); }), put: vi.fn(async () => { throw new ApiError(404, 'NOT_FOUND', 'no'); }) } as never);
    expect(await gone.isOn()).toBe(true);
    expect(await gone.phonesSignedIn?.()).toBeNull();
    await expect(gone.setOn?.(false)).resolves.toBeUndefined();
  });

  it('a failed read counts as on for the engine', async () => {
    setDeviceRemindersSource(createDeviceRemindersSource({ get: vi.fn(async () => { throw new Error('offline'); }), put: vi.fn() } as never));
    expect(await remindersOnThisPhone()).toBe(true);
    expect(canSetRemindersOnThisPhone()).toBe(true);
  });

  it('claims the phone before asking for permission on a first turn-on', async () => {
    const order: string[] = [];
    setDeviceRemindersSource({ isOn: async () => true, claim: async () => void order.push('claim') });
    const n = fakeNotifications({ status: 'undetermined' });
    n.mod.requestPermissionsAsync.mockImplementation(async () => {
      order.push('prompt');
      return { status: 'granted', canAskAgain: true };
    });
    setNotificationsModuleForTesting(n.mod);
    await turnOnReminders();
    expect(order).toEqual(['claim', 'prompt']);
  });

  it('connects the push token and check-reminder routes, treating 404 as not available', async () => {
    const put = vi.fn(async () => ({}));
    const del = vi.fn(async () => ({}));
    connectReminderServer({ get: vi.fn(), put, delete: del } as never);
    const dev = await import('../../services/reminders/device');
    // The sink is what registerPushToken and removePushToken call.
    await dev.removePushToken();
    expect(del).toHaveBeenCalledWith('/auth/devices/current/push-token');
    const n = fakeNotifications();
    (n.mod as Record<string, unknown>).getExpoPushTokenAsync = vi.fn(async () => ({ data: 'ExponentPushToken[abc]' }));
    setNotificationsModuleForTesting(n.mod);
    await dev.registerPushToken({ platform: 'ios', projectId: 'p' });
    expect(put).toHaveBeenCalledWith('/auth/devices/current/push-token', { token: 'ExponentPushToken[abc]', platform: 'ios' });
    await setCheckReminder('rec-9', new Date(Date.now() + 3_600_000));
    expect(put).toHaveBeenCalledWith('/records/rec-9/check-reminder', { at: expect.any(String) });
    await cancelCheckReminder('rec-9');
    expect(del).toHaveBeenCalledWith('/records/rec-9/check-reminder');
    // A 409 (already checked) and a 404 never throw out of the sink.
    connectReminderServer({ get: vi.fn(), put: vi.fn(async () => { throw new ApiError(409, 'RECORD_ALREADY_CHECKED', 'x'); }), delete: vi.fn(async () => { throw new ApiError(404, 'NOT_FOUND', 'x'); }) } as never);
    expect(await setCheckReminder('rec-9', new Date(Date.now() + 3_600_000))).toBe('set');
    await expect(dev.removePushToken()).resolves.toBeUndefined();
  });
});
