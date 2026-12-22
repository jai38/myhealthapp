// T3 hardening (Dec 2026): reminder scheduling at the edges. Reminders are prompts only (rules 14, 15).
// A failing test names a finding in docs/testing/hardening-2026-12/t3/findings.md (the id is in the test name).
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

import { authService } from '../../services/auth/auth-service';
import { fakeCourse } from '../../features/dev-preview/medicinesFake';
import { createReminderEngine, handleReminderResponse, resetHandledResponsesForTesting, SNOOZE_PREFIX, TYPE_DOSE } from '../../services/reminders/engine';
import { ACTION_SNOOZE, setNotificationsModuleForTesting } from '../../services/reminders/native';
import { courseInstants, planSlots, SLOT_PREFIX, type ReminderCourse } from '../../services/reminders/slots';
import { fakeNotifications } from '../reminders/support';

const sched = (over: object = {}) => ({
  version: 1, asNeeded: false, times: ['08:00'], days: [], intervalDays: null, everyHours: null,
  startDate: '2026-01-01', endDate: null, timeZone: 'Asia/Kolkata', remindersOn: true, ...over,
});
const course = (id: string, over: object = {}): ReminderCourse => fakeCourse({ id, nameAsWritten: `Testmed ${id}`, schedule: sched(over) }) as never;
const iso = (ms: number) => new Date(ms).toISOString();

beforeEach(() => {
  vi.restoreAllMocks();
  setNotificationsModuleForTesting(null);
  resetHandledResponsesForTesting();
});

describe('time zones and daylight saving (passing: kept as regressions)', () => {
  it('a course set up in London keeps ringing at 08:00 London time across both clock changes', () => {
    const c = course('uk', { timeZone: 'Europe/London' });
    // Spring forward 28 Mar 2027, fall back 31 Oct 2027.
    const spring = courseInstants(c, Date.parse('2027-03-27T00:00:00Z'), Date.parse('2027-03-29T23:00:00Z')).map(iso);
    expect(spring).toEqual(['2027-03-27T08:00:00.000Z', '2027-03-28T07:00:00.000Z', '2027-03-29T07:00:00.000Z']);
    const autumn = courseInstants(c, Date.parse('2027-10-30T00:00:00Z'), Date.parse('2027-11-01T23:00:00Z')).map(iso);
    expect(autumn).toEqual(['2027-10-30T07:00:00.000Z', '2027-10-31T08:00:00.000Z', '2027-11-01T08:00:00.000Z']);
  });

  it('a dose at a wall-clock time that does not exist (02:30 on the spring-forward night) still rings once that day', () => {
    const c = course('gap', { timeZone: 'Europe/London', times: ['01:30'] });
    const day = courseInstants(c, Date.parse('2027-03-28T00:00:00Z'), Date.parse('2027-03-28T23:59:00Z'));
    expect(day).toHaveLength(1);
  });

  it('a dose in the repeated hour (01:30 on the fall-back night) rings once, not twice', () => {
    const c = course('fold', { timeZone: 'Europe/London', times: ['01:30'] });
    const day = courseInstants(c, Date.parse('2027-10-31T00:00:00Z'), Date.parse('2027-10-31T23:59:00Z'));
    expect(day).toHaveLength(1);
  });

  it('an Indian schedule rings at the same instant wherever the phone is: the plan does not depend on the phone zone', () => {
    const now = Date.parse('2026-12-22T00:00:00Z');
    const a = planSlots([course('in')], { now, showNames: false, displayZone: 'Asia/Kolkata' }).slots.filter((s) => s.type === 'dose').map((s) => s.at);
    const b = planSlots([course('in')], { now, showNames: false, displayZone: 'America/New_York' }).slots.filter((s) => s.type === 'dose').map((s) => s.at);
    expect(a).toEqual(b);
    expect(iso(a[0]!)).toBe('2026-12-22T02:30:00.000Z'); // 08:00 IST
  });

  it('midnight: 24:00 and 00:00 of the next day are one slot, and a 23:59 dose is not skipped at the day change', () => {
    const now = Date.parse('2026-12-22T18:25:00Z'); // 23:55 IST
    const plan = planSlots([course('m', { times: ['23:59', '24:00', '00:01'] })], { now, showNames: false, displayZone: 'Asia/Kolkata' });
    expect(plan.slots.slice(0, 3).map((s) => iso(s.at))).toEqual(['2026-12-22T18:29:00.000Z', '2026-12-22T18:30:00.000Z', '2026-12-22T18:31:00.000Z']);
  });

  it('100 medicines at 3 times a day stay within 60 notifications and end with the keep-going notice', () => {
    const many = Array.from({ length: 100 }, (_, i) => course(`c${i}`, { times: ['08:00', '14:00', '21:00'] }));
    const plan = planSlots(many, { now: Date.parse('2026-12-22T00:00:00Z'), showNames: true, displayZone: 'Asia/Kolkata' });
    expect(plan.slots.length).toBeLessThanOrEqual(60);
    expect(plan.slots.filter((s) => s.id.startsWith(SLOT_PREFIX)).length).toBe(plan.slots.length);
  });
});

describe('T3-12 a snoozed reminder after the dose was recorded', () => {
  it('the engine offers a way to drop the snooze once the person records the dose', async () => {
    const n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    // The person snoozes the 08:00 reminder...
    await handleReminderResponse(
      { actionIdentifier: ACTION_SNOOZE, notification: { date: 1, request: { identifier: `ayo-rem-dose-${Date.parse('2026-12-22T02:30:00Z') / 60000}-x`, content: { title: 'Time for Testmed A', data: { type: TYPE_DOSE, courseIds: ['c1'] } } } } },
      () => undefined,
    );
    expect([...n.store.keys()].some((k) => k.startsWith(SNOOZE_PREFIX))).toBe(true);
    // ...then opens the app and marks the dose Taken. A top-up runs.
    const at = Date.parse('2026-12-22T02:30:00Z');
    const snooze = [...n.store.values()].find((r) => r.identifier.startsWith(SNOOZE_PREFIX))!;
    expect(snooze.content.data).toMatchObject({ doseAt: at });
    const deps = { loadCourses: async () => [course('c1')] as never, now: () => Date.parse('2026-12-22T02:35:00Z'), displayZone: () => 'Asia/Kolkata' };
    // Not recorded yet: the snooze stays (a prompt is never dropped on a guess).
    await createReminderEngine({ ...deps, loadRecorded: async () => [] }).refresh();
    expect(n.store.has(snooze.identifier)).toBe(true);
    await createReminderEngine({ ...deps, loadRecorded: async () => [{ courseId: 'c1', at }] }).refresh();
    expect(n.store.has(snooze.identifier)).toBe(false);
  });
});

describe('T5-12 a dose recorded early is not reminded', () => {
  it('the 08:00 dose recorded at 07:40 makes no 08:00 slot, and the next day still does', () => {
    const now = Date.parse('2026-12-22T02:10:00Z');
    const at = Date.parse('2026-12-22T02:30:00Z');
    const opts = { now, showNames: false, displayZone: 'Asia/Kolkata' };
    expect(planSlots([course('c1')], opts).slots[0]!.at).toBe(at);
    expect(planSlots([course('c1')], { ...opts, recorded: new Set([`c1|${at}`]) }).slots[0]!.at).toBe(at + 86_400_000);
  });
});

describe('T3-13 another person signs in after the last session expired', () => {
  it('the last person’s reminders do not stay when the new person’s medicines cannot be read yet', async () => {
    const n = fakeNotifications();
    setNotificationsModuleForTesting(n.mod);
    vi.spyOn(authService, 'isAuthenticated').mockReturnValue(true);
    // Person A's reminders (named) are on the phone; A's session then expired, which keeps them (P8 D8).
    const a = createReminderEngine({ loadCourses: async () => [course('a1')] as never, now: () => Date.parse('2026-12-22T00:00:00Z'), displayZone: () => 'Asia/Kolkata', showNames: () => true, userId: () => 'usr_t3_a' });
    await a.refresh();
    const before = n.store.size;
    expect(before).toBeGreaterThan(0);
    // Person B signs in on the same phone. B is still in sign-up (403 PROFILE_INCOMPLETE) or offline: GET /courses fails.
    const b = createReminderEngine({
      loadCourses: async () => {
        throw new Error('403');
      },
      now: () => Date.parse('2026-12-22T00:05:00Z'),
      displayZone: () => 'Asia/Kolkata',
      userId: () => 'usr_t3_b',
    });
    const r = await b.refresh();
    // startReminders() does not cancel either: its "switched" test needs the old user id, which the expiry already cleared.
    expect(r.outcome).toBe('skipped');
    expect(n.store.size).toBe(0);
  });
});
