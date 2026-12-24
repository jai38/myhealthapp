// Phase v2-6 T3: the pure Today and S07 model over GET /today. Regression tests for rules 14 and 15:
// nothing becomes Taken or Missed by itself, a future time is refused, and Not confirmed stays Not confirmed.
import { describe, expect, it } from 'vitest';
import { doseStatusDisplay } from '../design/status';
import type { Dose, Today } from '../services/medicines/medicine-types';
import { todayFake, todayWorld } from '../features/dev-preview/todayFixtures';
import {
  EMPTY_DRAFT,
  buildDoseUpdate,
  canOpenDoseUpdate,
  canRecordEarly,
  pickTodayNotice,
  EARLY_RECORD_WINDOW_MS,
  canSave,
  doseKey,
  doseState,
  heroModel,
  markTakenBody,
  markTakenDose,
  recomputeHero,
  todayScreenState,
  withDose,
} from '../features/today/todayModel';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const fmt = (d: Date) => d.toISOString();
const get = () => todayFake('returning').api.getToday('Asia/Kolkata');
const find = (t: Today, status: Dose['status']) => t.groups.flatMap((g) => g.doses).find((d) => d.status === status) as Dose;

describe('Today status words', () => {
  it('Not confirmed reads "Not confirmed", never Taken and never Missed', async () => {
    const today = await get();
    const nc = find(today, 'NOT_CONFIRMED');
    const shown = doseStatusDisplay(doseState(nc), fmt)!;
    expect(shown.labelKey).toBe('status.notConfirmed');
    expect(doseState(nc).kind).toBe('notConfirmed');
  });

  it('only a recorded entry makes Taken, Skipped or Missed', () => {
    const base = { courseId: 'c', scheduledDate: 'd', scheduledTime: '08:00' } as Dose;
    expect(doseState({ ...base, status: 'TAKEN', entry: { id: 'e', status: 'taken', actualAt: '2026-11-06T08:05:00+05:30', skipReason: null } } as Dose).kind).toBe('taken');
    expect(doseState({ ...base, status: 'SKIPPED' } as Dose).kind).toBe('skipped');
    expect(doseState({ ...base, status: 'MISSED' } as Dose).kind).toBe('missedByUser');
  });

  it('a Taken dose with no recorded time says so; no time is made up', () => {
    const d = { status: 'TAKEN', entry: null, scheduledAt: '2026-11-06T02:30:00Z' } as Dose;
    expect(doseStatusDisplay(doseState(d), fmt)!.labelKey).toBe('status.takenTimeUnknown');
  });
});

describe('Mark as Taken and S07 only act on a dose waiting for an answer', () => {
  it('offers S07 for Due now and Not confirmed, never Upcoming or recorded doses', async () => {
    const today = await get();
    for (const d of today.groups.flatMap((g) => g.doses)) {
      expect(canOpenDoseUpdate(d)).toBe(d.status === 'DUE_NOW' || d.status === 'NOT_CONFIRMED');
    }
  });

  it('Mark as Taken goes on the earliest Due now dose only, and sends no time', async () => {
    const today = await get();
    const d = markTakenDose(today)!;
    expect(d.status).toBe('DUE_NOW');
    expect(markTakenBody(d)).toEqual({ status: 'taken', scheduledDate: d.scheduledDate, scheduledTime: d.scheduledTime, scheduledAt: d.scheduledAt });
    expect(Object.keys(markTakenBody(d))).not.toContain('actualAt');
    expect(markTakenDose({ ...today, groups: [] })).toBeNull();
  });
});

describe('S07 save', () => {
  const dose = { courseId: 'c', scheduledDate: '2026-11-06', scheduledTime: '08:00', scheduledAt: '2026-11-06T08:00:00+05:30' } as Dose;

  it('Save is off until a choice', () => {
    expect(canSave(EMPTY_DRAFT)).toBe(false);
    expect(buildDoseUpdate(EMPTY_DRAFT, dose, NOW)).toBeNull();
  });

  it('Yes, as scheduled / just now / other time', () => {
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took', when: 'scheduled' }, dose, NOW)).toMatchObject({ status: 'taken', actualAt: new Date('2026-11-06T08:00:00+05:30').toISOString() });
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took', when: 'now' }, dose, NOW)).toMatchObject({ actualAt: new Date(NOW).toISOString() });
    const other = new Date('2026-11-06T09:15:00+05:30');
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took', when: 'other', otherTime: other }, dose, NOW)).toMatchObject({ actualAt: other.toISOString() });
  });

  it('a time in the future is refused, never clamped', () => {
    const future = new Date(NOW + 60_000);
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took', when: 'other', otherTime: future }, dose, NOW)).toBeNull();
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took', when: 'other', otherTime: null }, dose, NOW)).toBeNull();
  });

  it('skipped carries the reason; missed only from "No, I missed it"', () => {
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'skipped', reason: 'RAN_OUT' }, dose, NOW)).toEqual({ status: 'skipped', scheduledDate: '2026-11-06', scheduledTime: '08:00', scheduledAt: dose.scheduledAt, skipReason: 'RAN_OUT' });
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'skipped' }, dose, NOW)).toEqual({ status: 'skipped', scheduledDate: '2026-11-06', scheduledTime: '08:00', scheduledAt: dose.scheduledAt });
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'missed' }, dose, NOW)).toMatchObject({ status: 'missed' });
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took' }, dose, NOW)).toMatchObject({ status: 'taken' });
  });
});

describe('hero and ring', () => {
  it('recomputes from the doses: N of M taken, K needs confirming, the next dose', async () => {
    const today = await get();
    expect(today.hero).toMatchObject({ taken: 1, total: 5, needsConfirming: 1, dueNow: 1 });
    const due = find(today, 'DUE_NOW');
    const after = withDose(today, { ...due, status: 'TAKEN', entry: { id: 'e1', status: 'taken', actualAt: '2026-11-06T10:30:00+05:30', skipReason: null } });
    expect(after.hero).toMatchObject({ taken: 2, total: 5, needsConfirming: 1, dueNow: 0 });
    // Undo: the dose goes back and nothing is left Taken.
    const undone = withDose(after, due);
    expect(undone.hero).toEqual(recomputeHero(today));
    expect(undone.hero.taken).toBe(1);
    expect(find(undone, 'DUE_NOW')).toBeTruthy();
  });

  it('all done: a full ring and the words, no confetti; a skipped day is not a full ring of Taken', async () => {
    const today = await todayFake('allDone').api.getToday('Asia/Kolkata');
    expect(today.hero.allDone).toBe(true);
    const state = todayScreenState({ today, failed: false, hasCourses: true });
    expect(state).toBe('allDone');
    expect(heroModel(state, today)).toMatchObject({ headlineKey: 'today.heroAllRecorded', taken: 2, total: 3 });
    expect(heroModel(state, today).lines).toEqual([{ key: 'today.recordedLine', params: { parts: '2 taken, 1 skipped' } }]);
    // Every dose Taken: "All done" is true.
    const allTaken = { ...today, hero: { ...today.hero, taken: today.hero.total } };
    expect(heroModel(state, allTaken).headlineKey).toBe('today.heroAllDone');
  });

  it('the hero never says Missed, and lists the next dose and what needs confirming', async () => {
    const today = await get();
    const model = heroModel('due', today);
    expect(model.lines.map((l) => l.key)).toEqual(['today.heroNext', 'today.heroNeedsConfirming']);
  });
});

describe('what reaches Today', () => {
  it('paused, stopped, completed and when-needed courses have no doses', async () => {
    const f = todayFake('returning');
    for (const c of f.courses) expect(c.status).toBe('ACTIVE');
    const nothing = await todayFake('nothingDue').api.getToday('Asia/Kolkata');
    expect(nothing.hero.total).toBe(0);
    expect(todayWorld('nothingDue')[0]!.status).toBe('PAUSED');
    expect(todayScreenState({ today: nothing, failed: false, hasCourses: true })).toBe('nothingDue');
    expect(todayScreenState({ today: nothing, failed: false, hasCourses: false })).toBe('newUser');
  });

  it('screen states: loading, error, a failed refresh keeps the cached day', async () => {
    expect(todayScreenState({ today: null, failed: false, hasCourses: null })).toBe('loading');
    expect(todayScreenState({ today: null, failed: true, hasCourses: null })).toBe('error');
    expect(todayScreenState({ today: await get(), failed: true, hasCourses: true })).toBe('due');
  });

  it('compact every-few-hours rows are not in the groups, and count in the hero', async () => {
    const today = await todayFake('compact').api.getToday('Asia/Kolkata');
    expect(today.compact).toHaveLength(1);
    expect(today.groups.flatMap((g) => g.doses).some((d) => d.courseId === 'tm-h')).toBe(false);
    expect(today.hero.total).toBe(1 + 4 + 1);
    expect(doseKey(today.compact[0]!.doses[0]!)).toBe('tm-h-2026-11-06-0600');
  });
});

// DA-11 (rules 14 and 15): an Upcoming dose can be recorded early, only within the window, and only as the person says.
describe('DA-11: early recording of an Upcoming dose', () => {
  const at = Date.parse('2026-11-06T13:00:00+05:30');
  const up = { courseId: 'c', scheduledDate: '2026-11-06', scheduledTime: '13:00', scheduledAt: new Date(at).toISOString(), status: 'UPCOMING', entry: null } as unknown as Dose;
  it('is allowed within the window before the dose, never further ahead, never for a recorded or due dose', () => {
    expect(canRecordEarly(up, at - 20 * 60_000)).toBe(true);
    expect(canRecordEarly(up, at - EARLY_RECORD_WINDOW_MS)).toBe(true);
    expect(canRecordEarly(up, at - EARLY_RECORD_WINDOW_MS - 60_000)).toBe(false);
    expect(canRecordEarly({ ...up, status: 'DUE_NOW' } as Dose, at - 60_000)).toBe(false);
    expect(canRecordEarly({ ...up, entry: { id: 'e', status: 'taken', actualAt: null, skipReason: null } } as unknown as Dose, at - 60_000)).toBe(false);
  });
  it('records Taken at now (never the scheduled time ahead), Skipped without a time, and never Missed', () => {
    const now = at - 20 * 60_000;
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'took' }, up, now)).toEqual({ status: 'taken', scheduledDate: '2026-11-06', scheduledTime: '13:00', scheduledAt: up.scheduledAt, actualAt: new Date(now).toISOString() });
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'skipped' }, up, now)).toEqual({ status: 'skipped', scheduledDate: '2026-11-06', scheduledTime: '13:00', scheduledAt: up.scheduledAt });
    expect(buildDoseUpdate({ ...EMPTY_DRAFT, choice: 'missed' }, up, now)).toBeNull();
    expect(buildDoseUpdate(EMPTY_DRAFT, up, now)).toBeNull();
  });
});

// DA-09: Today shows at most one notice card, under the doses; the most urgent wins.
describe('DA-09: one notice card at a time', () => {
  it('reminders that cannot reach the phone, then reminders to turn back on, then the recovery code', () => {
    expect(pickTodayNotice({ reminders: true, scheduleBack: true, recovery: true })).toBe('reminders');
    expect(pickTodayNotice({ reminders: false, scheduleBack: true, recovery: true })).toBe('scheduleBack');
    expect(pickTodayNotice({ reminders: false, scheduleBack: false, recovery: true })).toBe('recovery');
    expect(pickTodayNotice({ reminders: false, scheduleBack: false, recovery: false })).toBeNull();
  });
});
