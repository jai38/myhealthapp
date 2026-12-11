// Plan v2 Phase 8 D14 (RX-MAT-13), the app's pure rules: a per-time amount is kept as typed, sent only for picked
// times, never parsed or converted, and never invented. A null amount stays null. Synthetic data only.
import { describe, expect, it } from 'vitest';
import { fakeCourse } from '../features/dev-preview/medicinesFake';
import {
  amountsMap,
  draftFromCourse,
  draftIsDirty,
  emptyDraft,
  scheduleInput,
  timesValue,
  withAddedSlot,
  withAmount,
  withoutSlot,
  type ScheduleDraft,
} from '../features/medicines/scheduleModel';
import { doseAmount } from '../features/today/todayModel';
import { draftLine, newTrackingDraft } from '../features/reconcile/reconcileModel';
import { fakeLine } from '../features/dev-preview/reconcileFake';
import { DoseSchema, ScheduleSchema } from '../services/medicines/medicine-types';

const T = (hour: number, minute = 0) => ({ hour, minute });
const base = (over: Partial<ScheduleDraft> = {}): ScheduleDraft => ({ ...emptyDraft('2026-11-06'), kind: 'medicine', name: 'Testmed A', amount: '1', times: [T(8), T(21)], amounts: ['', ''], ...over });

describe('scheduleInput amounts', () => {
  it('sends none when no amount is typed, and the schedule is otherwise unchanged', () => {
    const out = scheduleInput(base(), 'Asia/Kolkata');
    expect(out.amounts).toBeUndefined();
    expect('amounts' in out).toBe(false);
    expect(out.times).toEqual(['08:00', '21:00']);
  });

  it('keys each typed amount by its time, exactly as typed (no parsing, no conversion)', () => {
    const out = scheduleInput(base({ amounts: ['1 tablet', '  ½ tablet '] }), 'Asia/Kolkata');
    expect(out.amounts).toEqual({ '08:00': '1 tablet', '21:00': '½ tablet' });
    const odd = scheduleInput(base({ amounts: ['1-2 tablets', 'half a tablet'] }), 'Asia/Kolkata');
    expect(odd.amounts).toEqual({ '08:00': '1-2 tablets', '21:00': 'half a tablet' });
  });

  it('a time with no amount gets no key: the medicine\'s own amount applies', () => {
    expect(scheduleInput(base({ amounts: ['', '½ tablet'] }), 'Asia/Kolkata').amounts).toEqual({ '21:00': '½ tablet' });
  });

  it('only keys that are picked times: an empty slot never sends an amount', () => {
    const out = scheduleInput(base({ times: [T(8), null], amounts: ['1 tablet', '½ tablet'] }), 'Asia/Kolkata');
    expect(out.amounts).toEqual({ '08:00': '1 tablet' });
    expect(Object.keys(out.amounts ?? {}).every((k) => out.times?.includes(k))).toBe(true);
  });

  it('keys follow the sorted times even when slots were picked out of order', () => {
    const out = scheduleInput(base({ times: [T(21), T(8)], amounts: ['½ tablet', '1 tablet'] }), 'Asia/Kolkata');
    expect(out.times).toEqual(['08:00', '21:00']);
    expect(out.amounts).toEqual({ '21:00': '½ tablet', '08:00': '1 tablet' });
  });

  it('never for every-few-hours or when-needed (the server refuses it)', () => {
    const hours = base({ how: 'hours', hoursFrom: T(6), hoursTo: T(0), amounts: ['1 tablet', '½ tablet'] });
    expect(scheduleInput(hours, 'Asia/Kolkata').amounts).toBeUndefined();
    const needed = base({ how: 'whenNeeded', amounts: ['1 tablet', '½ tablet'] });
    expect(scheduleInput(needed, 'Asia/Kolkata').amounts).toBeUndefined();
    expect(amountsMap(hours)).toBeUndefined();
  });

  it('keeps an amount to 100 characters at most', () => {
    const out = scheduleInput(base({ amounts: ['x'.repeat(130), ''] }), 'Asia/Kolkata');
    expect(out.amounts?.['08:00']).toHaveLength(100);
  });

  it('when-needed never carries remindersOn: true', () => {
    expect(scheduleInput(base({ how: 'whenNeeded', remindersOn: true }), 'Asia/Kolkata').remindersOn).toBe(false);
  });
});

describe('draft slots keep their own amount', () => {
  it('adding and removing a time moves the amounts with their times', () => {
    let d = base({ times: [T(8), T(14), T(21)], amounts: ['1 tablet', '', '½ tablet'] });
    d = { ...d, ...withoutSlot(d, 1) };
    expect(d.times).toEqual([T(8), T(21)]);
    expect(d.amounts).toEqual(['1 tablet', '½ tablet']);
    d = { ...d, ...withAddedSlot(d) };
    expect(d.times).toEqual([T(8), T(21), null]);
    expect(d.amounts).toEqual(['1 tablet', '½ tablet', '']);
    d = { ...d, amounts: withAmount(d, 2, '2 tablets') };
    expect(d.amounts[2]).toBe('2 tablets');
  });

  it('a shorter amounts list (an older draft) is padded with empty, never with a guess', () => {
    const d = base({ amounts: [] });
    expect(withAmount(d, 1, '½ tablet')).toEqual(['', '½ tablet']);
    expect(withAddedSlot(d).amounts).toEqual(['', '', '']);
  });

  it('typing only an amount makes the draft dirty', () => {
    expect(draftIsDirty({ ...emptyDraft('2026-11-06'), amounts: ['½ tablet'] }, '2026-11-06')).toBe(true);
  });
});

describe('Edit Schedule starts from the stored amounts', () => {
  const stored = (amounts?: Record<string, string>) => fakeCourse({ id: 'c', nameAsWritten: 'Testmed A', schedule: { ...fakeCourse({ id: 'x', nameAsWritten: 'x' }).schedule!, times: ['08:00', '21:00'], amounts } });

  it('reads each time\'s amount, and leaves the rest empty', () => {
    const d = draftFromCourse(stored({ '21:00': '½ tablet' }), '2026-11-06');
    expect(d.amounts).toEqual(['', '½ tablet']);
    expect(scheduleInput(d, 'Asia/Kolkata').amounts).toEqual({ '21:00': '½ tablet' });
  });

  it('an older server sends no amounts: the draft has none and sends none', () => {
    const d = draftFromCourse(stored(undefined), '2026-11-06');
    expect(d.amounts).toEqual(['', '']);
    expect(scheduleInput(d, 'Asia/Kolkata').amounts).toBeUndefined();
  });

  it('a schedule from the server reads amounts, defaulting to none', () => {
    const s = ScheduleSchema.parse({ version: 1, asNeeded: false, times: ['08:00'], startDate: '2026-11-06', timeZone: 'Asia/Kolkata', amounts: { '08:00': '1 tablet' } });
    expect(s.amounts).toEqual({ '08:00': '1 tablet' });
    expect(ScheduleSchema.parse({ version: 1, asNeeded: false, times: [], startDate: '2026-11-06', timeZone: 'Asia/Kolkata' }).amounts).toBeUndefined();
  });
});

describe('the review page and 4D show an amount as typed', () => {
  it('beside its time, only when one was typed', () => {
    expect(timesValue(base({ amounts: ['1 tablet', '½ tablet'] }))).toBe('8:00 AM (1 tablet) · 9:00 PM (½ tablet)');
    expect(timesValue(base())).toBe('8:00 AM · 9:00 PM');
    expect(draftLine(base({ amounts: ['', '½ tablet'] }))).toMatch(/½ tablet at 9:00 PM/);
    expect(draftLine(base())).not.toMatch(/ at \d/);
  });
});

describe('S-RX-04 4B never guesses an amount per time', () => {
  it('starts with empty amounts even when the prescription amount reads like several doses', () => {
    const line = fakeLine({
      lineId: 'm1',
      fields: {
        name: { value: 'Testmed A', asWritten: 'Testmed A', state: 'confirmed' },
        amount: { value: '1 tablet morning, ½ tablet night', asWritten: '1 tablet morning, ½ tablet night', state: 'confirmed' },
        frequency: { value: 'twice a day', asWritten: 'twice a day', state: 'confirmed' },
      },
    });
    const d = newTrackingDraft(line, '2026-11-06');
    expect(d.times).toEqual([null, null]);
    expect(d.amounts).toEqual(['', '']);
    expect(scheduleInput({ ...d, times: [T(8), T(21)] }, 'Asia/Kolkata').amounts).toBeUndefined();
  });
});

describe('a dose\'s amount is never invented', () => {
  const dose = (over: Record<string, unknown>) =>
    DoseSchema.parse({ courseId: 'c', nameAsWritten: 'Testmed A', kind: 'medicine', scheduledDate: '2026-11-06', scheduledTime: '08:00', scheduledAt: '2026-11-06T02:30:00.000Z', displayTime: '08:00', group: 'morning', status: 'UPCOMING', ...over });

  it('the server\'s amount for that time is shown as sent', () => {
    expect(doseAmount(dose({ amount: '½ tablet', amountPerDose: '1 tablet' }))).toBe('½ tablet');
  });

  it('a time with no amount of its own shows the course amount', () => {
    expect(doseAmount(dose({ amount: null, amountPerDose: '1 tablet' }))).toBe('1 tablet');
    expect(doseAmount(dose({ amountPerDose: '1 tablet' }))).toBe('1 tablet');
  });

  it('a null amount stays null when the course has none: nothing is shown', () => {
    expect(doseAmount(dose({ amount: null, amountPerDose: null }))).toBeNull();
    expect(doseAmount(dose({}))).toBeNull();
    expect(dose({ amount: null }).amount).toBeNull();
  });

  it('is never parsed or converted', () => {
    expect(doseAmount(dose({ amount: '1½ tablets, crushed' }))).toBe('1½ tablets, crushed');
  });
});
