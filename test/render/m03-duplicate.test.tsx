// Release review M03: adding a medicine that matches an active one (same name, form and strength) is a choice,
// never a silent copy; a comparison that fails says so and waits for the person. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { createFakeMedicines, fakeCourse } from '../../features/dev-preview/medicinesFake';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { clearMedicineListCache } from '../../features/medicines/MedicationsScreen';
import { emptyDraft, mergeNewTimes } from '../../features/medicines/scheduleModel';
import { sameMedicineCourse } from '../../features/medicines/recordModel';
import { ApiError } from '../../services/api/client';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const nav = { leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn(), viewReaction: vi.fn() };
const wrap = (node: React.ReactNode) => <ThemeProvider scheme="light">{node}</ThemeProvider>;
const press = async (id: string) => fireEvent.press(await screen.findByTestId(id));
const existing = () => fakeCourse({ id: 'c-a', nameAsWritten: 'Testmed A 500 mg', amountPerDose: '1 tablet', schedule: { ...fakeCourse({ id: 'x', nameAsWritten: 'x' }).schedule!, times: ['08:00'], days: [], intervalDays: null } });
const draft = (over = {}) => ({ ...emptyDraft('2026-11-06'), kind: 'medicine' as const, name: 'Testmed A 500 mg', amount: '1', unit: 'tablet' as const, times: [{ hour: 20, minute: 0 }], amounts: [''], ...over });
const mount = (f: ReturnType<typeof createFakeMedicines>, d = draft()) =>
  render(wrap(<ScheduleContainer mode="add" nav={nav} api={f.api} notices={new MedicineNoticeStore()} now={() => NOW} firstName="Asha" initialPage={3} initialDraft={d} />));
const confirmOff = () => screen.getByTestId('med-m03-confirm').props.accessibilityState?.disabled === true;

afterEach(async () => {
  await cleanup();
  clearMedicineListCache();
  vi.clearAllMocks();
});

describe('same medicine, pure', () => {
  const c = existing();
  it('matches only an ACTIVE course with the same name, form and strength', () => {
    expect(sameMedicineCourse([c], { name: ' testmed a 500 mg ', form: null, strength: null })?.id).toBe('c-a');
    expect(sameMedicineCourse([c], { name: 'Testmed A 500 mg', form: 'Tablet', strength: null })).toBeNull();
    expect(sameMedicineCourse([c], { name: 'Testmed A 500 mg', form: null, strength: '500 mg' })).toBeNull();
    expect(sameMedicineCourse([{ ...c, status: 'PAUSED' }], { name: 'Testmed A 500 mg', form: null, strength: null })).toBeNull();
  });
  it('merges a new time into the same cadence, keeps the end date, and refuses other cadences', () => {
    const d = fakeCourse({ id: 'c-a', nameAsWritten: 'Testmed A 500 mg', amountPerDose: '1 tablet', schedule: { ...existing().schedule!, times: ['08:00'], endDate: '2026-12-01' } });
    const ok = mergeNewTimes(d, draft(), '2026-11-06', 'Asia/Kolkata');
    expect(ok).toMatchObject({ ok: true, input: { times: ['08:00', '20:00'], endDate: '2026-12-01' } });
    expect(mergeNewTimes(d, draft({ how: 'weekdays', weekdays: [1] }), '2026-11-06', 'Asia/Kolkata')).toEqual({ ok: false, reason: 'cadence' });
    expect(mergeNewTimes(d, draft({ times: [{ hour: 8, minute: 0 }] }), '2026-11-06', 'Asia/Kolkata')).toEqual({ ok: false, reason: 'sameTimes' });
    expect(mergeNewTimes(d, draft({ times: [null] }), '2026-11-06', 'Asia/Kolkata')).toEqual({ ok: false, reason: 'noTimes' });
  });
});

describe('the Review page', () => {
  it('shows the choice, holds Confirm until one is picked, and never makes a silent copy', async () => {
    const f = createFakeMedicines([existing()]);
    await mount(f);
    expect(await screen.findByTestId('med-dup-match')).toBeTruthy();
    expect(screen.getByTestId('med-dup-choice-addTime')).toHaveProp('accessibilityLabel', 'Add a Time to the Existing Medicine');
    expect(screen.getByTestId('med-dup-choice-separate')).toHaveProp('accessibilityLabel', 'Keep as a Separate Medicine');
    expect(confirmOff()).toBe(true);
    await fireEvent.press(screen.getByTestId('med-m03-confirm'));
    expect(f.courses).toHaveLength(1);
    expect(f.calls.some((x) => x.method === 'createCourse' || x.method === 'editSchedule')).toBe(false);
  });

  it('Add a Time sends PUT /courses/:id/schedule with both times and makes no new course', async () => {
    const f = createFakeMedicines([existing()]);
    await mount(f);
    await press('med-dup-choice-addTime');
    await waitFor(() => expect(confirmOff()).toBe(false));
    await press('med-m03-confirm');
    await waitFor(() => expect(f.scheduleBodies).toHaveLength(1));
    expect(f.scheduleBodies[0]).toMatchObject({ times: ['08:00', '20:00'] });
    expect(f.courses).toHaveLength(1);
    expect(f.calls.some((x) => x.method === 'createCourse')).toBe(false);
    expect(f.ifMatches[0]).toBe('2026-11-01T08:00:00.000Z');
    await waitFor(() => expect(nav.openCourse).toHaveBeenCalledWith('c-a'));
  });

  it('Keep as a Separate Medicine creates a second course only after that choice', async () => {
    const f = createFakeMedicines([existing()]);
    await mount(f);
    await press('med-dup-choice-separate');
    await press('med-m03-confirm');
    await waitFor(() => expect(f.courses).toHaveLength(2));
  });

  it('a different cadence cannot join: Add a Time is off, with the reason', async () => {
    const f = createFakeMedicines([existing()]);
    await mount(f, draft({ how: 'weekdays', weekdays: [1, 3] }));
    await screen.findByTestId('med-dup-match');
    expect(screen.getByTestId('med-dup-choice-addTime').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('med-dup-hint-addTime')).toHaveTextContent(/repeats the same way/);
  });

  it('a failed comparison says so and waits for the person’s tick', async () => {
    const f = createFakeMedicines([existing()]);
    f.failWith = new ApiError(500, 'SERVER', 'x');
    await mount(f);
    expect(await screen.findByTestId('med-dup-failed')).toHaveTextContent(/couldn’t check whether you already take this medicine/);
    expect(confirmOff()).toBe(true);
    f.failWith = null;
    await press('med-dup-retry');
    await screen.findByTestId('med-dup-match');
  });

  it('a failed comparison can be accepted with the tick', async () => {
    const f = createFakeMedicines([]);
    f.failWith = new ApiError(500, 'SERVER', 'x');
    await mount(f);
    await screen.findByTestId('med-dup-failed');
    f.failWith = null;
    await press('med-dup-ack');
    await waitFor(() => expect(confirmOff()).toBe(false));
    await press('med-m03-confirm');
    await waitFor(() => expect(f.courses).toHaveLength(1));
  });

  it('no match: the usual note and no choice', async () => {
    const f = createFakeMedicines([]);
    await mount(f);
    await screen.findByTestId('med-dup-none');
    expect(screen.queryByTestId('med-dup-match')).toBeNull();
    expect(confirmOff()).toBe(false);
  });
});
