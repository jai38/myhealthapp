// Release review R1 (19 Dec 2026): M01 no silent daily fallback, M02 one reminder state, M05 recorded is not taken.
// Pure rules. Synthetic data only.
import { describe, expect, it } from 'vitest';
import { fakeLine } from '../features/dev-preview/reconcileFake';
import { cannotTrack, dayPattern, lineActions, newTrackingDraft, trackingMissing } from '../features/reconcile/reconcileModel';
import { emptyDraft, nextDoses, scheduleInput } from '../features/medicines/scheduleModel';
import { isoToPartial } from '../features/medicines/medicineFormat';
import { nextSlotTime, reminderState } from '../features/notifications/reminderState';

const TODAY = '2026-12-19';
const field = (value: string) => ({ value, asWritten: value, state: 'confirmed' });
const lineWith = (frequency: string, extra: Record<string, unknown> = {}) =>
  fakeLine({ lineId: 'x', fields: { name: field('Testmed A'), strength: field('500 mg'), form: field('tablet'), frequency: field(frequency), ...extra }, allowedDecisions: ['track', 'change', 'record_only', 'decide_later'] });

describe('M01: a non-daily prescription never becomes a daily course', () => {
  it('"once every Monday" starts with no day chosen, and Track stays off', () => {
    const line = lineWith('once every Monday');
    expect(dayPattern(line.fields)).toBe('choose');
    const d = newTrackingDraft(line, TODAY);
    expect(d.how).toBe('weekdays');
    expect(d.weekdays).toEqual([]);
    d.times = [{ hour: 8, minute: 0 }];
    expect(trackingMissing(d, TODAY)).not.toBeNull();
    // Once a day is picked it can be added, and it goes out as that day, not as every day.
    d.weekdays = [1];
    expect(trackingMissing(d, TODAY)).toBeNull();
    expect(scheduleInput(d, 'Asia/Kolkata').days).toEqual([1]);
  });

  it('weekly, monthly, alternate and every-N-days wording all ask for a choice; plain daily wording does not', () => {
    for (const f of ['once a week', 'alternate days', 'every other day', 'every 3 days', 'as directed']) expect(dayPattern(lineWith(f).fields)).toBe('choose');
    for (const f of ['twice a day', '1-0-1', 'every 8 hours']) expect(dayPattern(lineWith(f).fields)).toBe('daily');
    expect(newTrackingDraft(lineWith('twice a day'), TODAY).how).toBe('daily');
  });

  it('alternate days previews 21, 23 and 25 Dec', () => {
    const d = { ...emptyDraft(TODAY), how: 'interval' as const, intervalDays: 2, times: [{ hour: 8, minute: 0 }], start: isoToPartial('2026-12-21') };
    expect(nextDoses(d, TODAY)).toEqual([
      { date: '2026-12-21', time: '08:00' },
      { date: '2026-12-23', time: '08:00' },
      { date: '2026-12-25', time: '08:00' },
    ]);
    expect(scheduleInput(d, 'Asia/Kolkata').intervalDays).toBe(2);
  });

  it('a Monday-only schedule previews Mondays; an incomplete draft previews nothing', () => {
    const d = { ...emptyDraft(TODAY), how: 'weekdays' as const, weekdays: [1], times: [{ hour: 9, minute: 0 }], start: isoToPartial(TODAY) };
    expect(nextDoses(d, TODAY).map((x) => x.date)).toEqual(['2026-12-21', '2026-12-28', '2027-01-04']);
    expect(nextDoses({ ...d, weekdays: [] }, TODAY)).toEqual([]);
    expect(nextDoses({ ...d, times: [null] }, TODAY)).toEqual([]);
  });

  it('a changing dose offers no course: only Record Only and Decide Later, and no schedule is built', () => {
    const line = lineWith('2 tablets twice a day then 1 tablet once a day');
    expect(dayPattern(line.fields)).toBe('unsupported');
    expect(cannotTrack(line)).toBe(true);
    expect(lineActions(line).map((a) => a.decision)).toEqual(['record_only', 'decide_later']);
    const taper = lineWith('twice a day', { instructions: field('reduce the dose gradually') });
    expect(lineActions(taper).map((a) => a.decision)).toEqual(['record_only', 'decide_later']);
  });
});

describe('M02: one true reminder state', () => {
  const base = { remindersOn: true, permission: 'granted' as const, onThisPhone: true as boolean | null, times: ['08:00', '20:00'], nowHhmm: '07:00' };
  it('next alert on this phone, with the D7 time', () => {
    expect(reminderState(base)).toEqual({ kind: 'next', text: 'Next alert on this phone · 8:00 AM' });
    expect(reminderState({ ...base, nowHhmm: '09:00' })?.text).toBe('Next alert on this phone · 8:00 PM');
    expect(nextSlotTime(['08:00', '20:00'], '21:00')).toBe('08:00');
  });
  it('a weekly or every-few-days medicine names the real next dose date, from the same dates as "Next 3 doses"', () => {
    const doses = [{ date: '2026-12-21', time: '08:00' }, { date: '2026-12-28', time: '08:00' }];
    const text = reminderState({ ...base, times: ['08:00'], doses, today: '2026-12-19' })?.text;
    expect(text).toMatch(/^Next alert on this phone · .*21 Dec, 8:00 AM$/);
    // Today, later: the time alone. Today, already passed: the next dose's own date.
    expect(reminderState({ ...base, times: ['20:00'], doses: [{ date: '2026-12-19', time: '20:00' }], today: '2026-12-19' })?.text).toBe('Next alert on this phone · 8:00 PM');
    expect(reminderState({ ...base, nowHhmm: '09:00', times: ['08:00'], doses: [{ date: '2026-12-19', time: '08:00' }, ...doses], today: '2026-12-19' })?.text).toMatch(/21 Dec, 8:00 AM$/);
  });
  it('alerts off for this medicine', () => {
    expect(reminderState({ ...base, remindersOn: false })).toEqual({ kind: 'off', text: 'Alerts off for this medicine' });
  });
  it('notifications blocked', () => {
    expect(reminderState({ ...base, permission: 'blocked' })).toEqual({ kind: 'blocked', text: 'Notifications are blocked · Open Settings' });
  });
  it('rings on the other phone', () => {
    expect(reminderState({ ...base, onThisPhone: false })).toEqual({ kind: 'otherPhone', text: 'Rings on your other phone' });
  });
  it('unknown permission or phone is never shown as a problem; no times says nothing', () => {
    expect(reminderState({ ...base, permission: null, onThisPhone: null })?.kind).toBe('next');
    expect(reminderState({ ...base, times: [] })).toBeNull();
  });
});
