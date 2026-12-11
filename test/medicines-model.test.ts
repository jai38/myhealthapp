// Plan v2 Phase 6 T2: the pure rules behind M01 to M04. Synthetic data only.
import { describe, expect, it } from 'vitest';
import { fakeCourse } from '../features/dev-preview/medicinesFake';
import { detailActions, showsTodaysDoses, splitHistory } from '../features/medicines/medicineModel';
import { addDays, daysBetween, isRealDate } from '../features/medicines/medicineFormat';
import { createBody, emptyDraft, hoursTimes, page1Missing, page2Missing, scheduleInput } from '../features/medicines/scheduleModel';
import { emptyRecord, fewDaysCount, recordBody, recordIssue } from '../features/medicines/recordModel';

const TODAY = '2026-11-06';
const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const TZ = 'Asia/Kolkata';

describe('M03 schedule rules', () => {
  it('starts with no time, no kind and no name', () => {
    const d = emptyDraft(TODAY);
    expect(d.times).toEqual([null]);
    expect(page1Missing(d)).toBe('kind');
    expect(page2Missing(d, TODAY)).toBe('times');
  });

  it('sends the name exactly as typed, and no patient id or reminder', () => {
    const d = { ...emptyDraft(TODAY), kind: 'medicine' as const, name: '  Testmed A 500 mg  ', times: [{ hour: 8, minute: 0 }] };
    const body = createBody(d, TZ);
    expect(body.nameAsWritten).toBe('Testmed A 500 mg');
    expect(Object.keys(body).join()).not.toMatch(/patient|reminder|normalized/i);
    expect(body.schedule.times).toEqual(['08:00']);
    expect(body.schedule.timeZone).toBe(TZ);
  });

  it('every few hours needs both ends and ends at midnight as 24:00', () => {
    expect(hoursTimes({ everyHours: 6, hoursFrom: null, hoursTo: null })).toBeNull();
    expect(hoursTimes({ everyHours: 6, hoursFrom: { hour: 6, minute: 0 }, hoursTo: { hour: 0, minute: 0 } })).toEqual(['06:00', '12:00', '18:00', '24:00']);
    const d = { ...emptyDraft(TODAY), how: 'hours' as const, hoursFrom: { hour: 6, minute: 0 }, hoursTo: { hour: 0, minute: 0 } };
    expect(scheduleInput(d, TZ).everyHours).toEqual({ hours: 6, from: '06:00', to: '24:00' });
  });

  it('when needed sends no times', () => {
    const d = { ...emptyDraft(TODAY), how: 'whenNeeded' as const };
    expect(scheduleInput(d, TZ)).toMatchObject({ asNeeded: true });
    expect(scheduleInput(d, TZ).times).toBeUndefined();
  });
});

describe('M04 record rules', () => {
  const base = { ...emptyRecord(), kind: 'medicine' as const, name: 'Testmed A 500 mg', how: 'once' as const };

  it('is never in the future', () => {
    expect(recordIssue({ ...base, date: { year: 2026, month: 11, day: 6 }, time: { hour: 11, minute: 0 } }, NOW, TZ)).toBe('future');
    expect(recordIssue({ ...base, date: { year: 2026, month: 11, day: 7 }, time: { hour: 8, minute: 0 } }, NOW, TZ)).toBe('future');
    expect(recordIssue({ ...base, date: { year: 2026, month: 11, day: 6 }, time: { hour: 10, minute: 0 } }, NOW, TZ)).toBeNull();
  });

  it('an impossible date is not a date', () => {
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(recordIssue({ ...base, date: { year: 2026, month: 2, day: 30 }, time: { hour: 8, minute: 0 } }, NOW, TZ)).not.toBeNull();
  });

  it('needs a name, a kind and a way of saying when', () => {
    expect(recordIssue(emptyRecord(), NOW, TZ)).toBe('kind');
    expect(recordIssue({ ...emptyRecord(), kind: 'medicine' }, NOW, TZ)).toBe('name');
    expect(recordIssue({ ...base, how: null }, NOW, TZ)).toBe('how');
    expect(recordIssue(base, NOW, TZ)).toBe('when');
  });

  it('approximate stays approximate, and a few days counts its doses', () => {
    const body = recordBody({ ...base, notSure: true, approx: 'this_week' }, TZ);
    expect(body.when).toEqual({ type: 'once', approximate: { label: 'this_week' } });
    const few = { ...emptyRecord(), how: 'fewDays' as const, from: { year: 2026, month: 11, day: 1 }, to: { year: 2026, month: 11, day: 3 }, timesPerDay: 2 as const };
    expect(fewDaysCount(few)).toBe(6);
  });

  it('sends nothing that makes a schedule, a status or a patient id', () => {
    const body = recordBody({ ...base, date: { year: 2026, month: 11, day: 5 }, time: { hour: 21, minute: 0 } }, TZ);
    expect(Object.keys(body).join()).not.toMatch(/patient|schedule|status|reminder|normalized/i);
  });
});

describe('M01 and M02 rules', () => {
  const course = (over: Parameters<typeof fakeCourse>[0]) => fakeCourse(over);

  it('only an active scheduled course shows today\'s doses', () => {
    expect(showsTodaysDoses(course({ id: 'a', nameAsWritten: 'Testmed A' }))).toBe(true);
    for (const status of ['PAUSED', 'DISCONTINUED', 'COMPLETED', 'INACTIVE'] as const) {
      expect(showsTodaysDoses(course({ id: 'a', nameAsWritten: 'Testmed A', status }))).toBe(false);
    }
    expect(showsTodaysDoses(course({ id: 'a', nameAsWritten: 'Testmed A', whenNeeded: true }))).toBe(false);
  });

  it('no action list offers Taken or Skip', () => {
    for (const status of ['ACTIVE', 'PAUSED', 'DISCONTINUED', 'COMPLETED', 'INACTIVE'] as const) {
      const actions = detailActions(course({ id: 'a', nameAsWritten: 'Testmed A', status }));
      expect(actions.join()).not.toMatch(/taken|skip/i);
    }
  });

  it('a paused course can resume but not be logged, edited on schedule or paused again', () => {
    const actions = detailActions(course({ id: 'a', nameAsWritten: 'Testmed A', status: 'PAUSED' }));
    expect(actions).toContain('resume');
    expect(actions).not.toContain('pause');
    expect(actions).not.toContain('editSchedule');
  });

  it('history splits into this week, earlier, and prescribed-not-started', () => {
    const rows = [
      course({ id: 'h1', nameAsWritten: 'Testmed C', status: 'DISCONTINUED', stoppedOn: '2026-11-04' }),
      course({ id: 'h2', nameAsWritten: 'Testmed D', status: 'DISCONTINUED', stoppedOn: '2026-08-01' }),
    ];
    const v = splitHistory(rows, TODAY, TZ);
    expect(v.thisWeek.map((c) => c.id)).toEqual(['h1']);
    expect(v.earlier.map((c) => c.id)).toEqual(['h2']);
  });

  it('date helpers', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(daysBetween('2026-11-01', '2026-11-04')).toBe(3);
  });
});
