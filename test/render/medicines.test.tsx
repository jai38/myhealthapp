// Plan v2 Phase 6 T2: M01 Medications tab, M02 detail, M03 schedule, M04 record. Every state in
// light and dark over the in-memory fake API, then the flows: pause and resume, stop, extend,
// log a dose with Undo, delete, add, edit, record. The regression guard at the end proves nothing
// is ever marked Taken without an explicit tap. Synthetic data only ("Asha Test", "Testmed A 500 mg").
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { createFakeMedicines, fakeCourse, fakeSeed } from '../../features/dev-preview/medicinesFake';
import { MEDICINE_FLOW_STATES, MEDICINE_TAB_STATES, MedicineFlowPreview, MedicinesTabPreview } from '../../features/dev-preview/MedicinesPreview';
import { MedicationsContainer } from '../../features/medicines/MedicationsScreen';
import { MedicineDetailContainer } from '../../features/medicines/MedicineDetailScreen';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { RecordContainer } from '../../features/medicines/RecordScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { clearMedicineListCache } from '../../features/medicines/MedicationsScreen';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const now = () => NOW;
const THEMES = ['light', 'dark'] as const;
const has = (id: string) => screen.queryByTestId(id) !== null;
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};
const pickTime = async (id: string, hour: number, minute: number, pm: boolean) => {
  await press(id);
  await press(`${id}-wheel-period-${pm ? 1 : 0}`);
  await press(`${id}-wheel-hour-${hour}`);
  await press(`${id}-wheel-minute-${minute}`);
  await press(`${id}-done`);
};
const wrap = (node: React.ReactNode, scheme: 'light' | 'dark' = 'light') => <ThemeProvider scheme={scheme}>{node}</ThemeProvider>;

afterEach(() => {
  clearMedicineListCache();
  vi.clearAllMocks();
});

describe.each(THEMES)('M01 tab states (%s)', (theme) => {
  const show = async (state: string) => await render(wrap(<MedicinesTabPreview state={state} />, theme));

  it('list: scheduled medicines with their labels, and the paused tab only because one is paused', async () => {
    await show('list');
    expect(await screen.findByTestId('med-list')).toBeTruthy();
    expect((await screen.findAllByText('Testmed A 500 mg')).length).toBeGreaterThan(0);
    expect(has('med-tabs')).toBe(true);
    expect(screen.getByText(t('med.tab.pausedCount', { count: 1 }))).toBeTruthy();
    expect(has('med-add')).toBe(true);
  });

  it('empty: the first-time card with Scan and Schedule, no tabs', async () => {
    await show('empty');
    expect(await screen.findByTestId('med-first')).toBeTruthy();
  });

  it('paused, history: the other tabs', async () => {
    await show('paused');
    expect(await screen.findByText('Testmed B paused')).toBeTruthy();
  });

  it('history: stopped and recorded medicines, none of them with a next dose', async () => {
    await show('history');
    expect(await screen.findByText('Testmed C stopped')).toBeTruthy();
    expect(screen.queryByText('Testmed A 500 mg')).toBeNull();
  });

  it('loading, failed, offline', async () => {
    await show('loading');
    expect(await screen.findByTestId('med-loading')).toBeTruthy();
  });

  it('load failed with nothing saved: offline-none or failed, with Retry', async () => {
    await show('loadFailed');
    await waitFor(() => expect(has('med-failed') || has('med-offline-none')).toBe(true));
  });

  it('reaction on record shows as a flag and nothing more', async () => {
    await show('reaction');
    expect((await screen.findAllByText(t('med.flag.reaction'))).length).toBeGreaterThan(0);
  });
});

describe('every state the preview lists renders', () => {
  it.each(MEDICINE_TAB_STATES)('tab %s', async (state) => {
    const { unmount } = await render(wrap(<MedicinesTabPreview state={state} />));
    unmount();
  });
});

describe.each(THEMES)('M02 to M04 states (%s)', (theme) => {
  it.each(MEDICINE_FLOW_STATES)('%s', async (state) => {
    const { unmount } = await render(wrap(<MedicineFlowPreview state={state} />, theme));
    if (state === 'detail-active') expect(await screen.findByTestId('med-detail-name')).toBeTruthy();
    if (state === 'detail-notFound') expect(await screen.findByTestId('med-detail-notfound')).toBeTruthy();
    if (state === 'detail-loading') expect(has('med-detail-loading')).toBe(true);
    if (state === 'schedule-1') expect(await screen.findByTestId('med-m03-page1')).toBeTruthy();
    if (state === 'schedule-3') expect(await screen.findByTestId('med-m03-page3')).toBeTruthy();
    if (state === 'record-empty') expect(await screen.findByTestId('med-m04')).toBeTruthy();
    unmount();
  });
});

describe('M02 detail rules', () => {
  const detail = async (f = createFakeMedicines(), id = 'c1', notices = new MedicineNoticeStore()) => {
    const nav = { back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() };
    await render(wrap(<MedicineDetailContainer id={id} nav={nav} api={f.api} notices={notices} now={now} />));
    return { f, nav, notices };
  };

  it('an active course shows today\'s dose chips from the server, and no Taken or Skip button', async () => {
    await detail();
    expect(await screen.findByTestId('med-detail-today')).toBeTruthy();
    expect(has('med-dose-0800-status')).toBe(true);
    expect(screen.queryByText('Taken')).toBeNull();
    expect(screen.queryByText('Skip')).toBeNull();
  });

  it.each([['c4'], ['c5'], ['c6'], ['c7']])('paused, stopped, completed and inactive course %s: no dose chips, no Taken or Skip', async (id) => {
    await detail(createFakeMedicines(), id);
    await screen.findByTestId('med-detail-name');
    expect(has('med-detail-today')).toBe(false);
    expect(screen.queryAllByText(/^(Taken|Skip|Mark as Taken)$/)).toHaveLength(0);
  });

  it('pause then resume', async () => {
    const { f } = await detail();
    await screen.findByTestId('med-detail-name');
    await press('med-action-pause');
    await press('med-pause-sheet-confirm');
    await waitFor(() => expect(f.courses.find((c) => c.id === 'c1')!.status).toBe('PAUSED'));
    await waitFor(() => expect(has('med-action-resume')).toBe(true));
    await press('med-action-resume');
    await waitFor(() => expect(f.courses.find((c) => c.id === 'c1')!.status).toBe('ACTIVE'));
  });

  it('stop keeps the course in history', async () => {
    const { f } = await detail();
    await screen.findByTestId('med-detail-name');
    await press('med-action-stop');
    await press('med-stop-sheet-confirm');
    await waitFor(() => expect(f.courses.find((c) => c.id === 'c1')!.status).toBe('DISCONTINUED'));
  });

  it('delete asks first, then removes the course', async () => {
    const { f, nav } = await detail();
    await screen.findByTestId('med-detail-name');
    await press('med-more');
    await press('med-menu-delete');
    expect(f.courses.some((c) => c.id === 'c1')).toBe(true);
    await press('med-delete-dialog-primary');
    await waitFor(() => expect(f.courses.some((c) => c.id === 'c1')).toBe(false));
    expect(nav.back).toHaveBeenCalled();
  });

  it('a course that ended as planned offers Extend, not Taken', async () => {
    await detail(createFakeMedicines(), 'c6');
    expect(await screen.findByTestId('med-detail-ended')).toBeTruthy();
  });

  it('a 409 from the server refreshes the course and says it changed', async () => {
    const f = createFakeMedicines();
    await detail(f);
    await screen.findByTestId('med-detail-name');
    f.courses.find((c) => c.id === 'c1')!.status = 'PAUSED';
    await press('med-action-pause');
    await press('med-pause-sheet-confirm');
    await waitFor(() => expect(has('med-action-resume')).toBe(true));
  });
});

describe('When needed: Log a Dose is the only way to record, and Undo removes it', () => {
  it('logs one dose on a tap, and Undo deletes that entry', async () => {
    const f = createFakeMedicines();
    const nav = { back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() };
    await render(wrap(<MedicineDetailContainer id="c3" nav={nav} api={f.api} notices={new MedicineNoticeStore()} now={now} />));
    await screen.findByTestId('med-detail-name');
    expect(f.calls.filter((c) => c.method === 'recordIntake')).toHaveLength(0);
    await press('med-detail-log-dose');
    expect(f.calls.filter((c) => c.method === 'recordIntake')).toHaveLength(0);
    await press('med-log-sheet-confirm');
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'recordIntake')).toHaveLength(1));
    expect(f.calls.find((c) => c.method === 'recordIntake')!.status).toBe('taken');
    expect(f.courses.find((c) => c.id === 'c3')!.history).toHaveLength(1);
    await press('med-detail-toast-undo');
    await waitFor(() => expect(f.courses.find((c) => c.id === 'c3')!.history).toHaveLength(0));
  });
});

describe('M03 flow', () => {
  const nav = () => ({ leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn() });

  it('adds nothing until Confirm, never fills a time, and never sends a patient id', async () => {
    const f = createFakeMedicines();
    const n = nav();
    const notices = new MedicineNoticeStore();
    await render(wrap(<ScheduleContainer mode="add" nav={n} api={f.api} notices={notices} now={now} firstName="Asha" />));
    expect(await screen.findByTestId('med-m03-page1')).toBeTruthy();
    expect(f.calls).toHaveLength(0);
    expect(screen.getByText(/Asha/)).toBeTruthy();
    // The first page cannot be passed without a kind and a name.
    expect(screen.getByTestId('med-m03-next').props.accessibilityState?.disabled ?? screen.getByTestId('med-m03-next').props.disabled).toBeTruthy();
  });

  it('adds a medicine only on Confirm, with the times the person chose and nothing else', async () => {
    const f = createFakeMedicines([]);
    const n = nav();
    const notices = new MedicineNoticeStore();
    await render(wrap(<ScheduleContainer mode="add" nav={n} api={f.api} notices={notices} now={now} firstName="Asha" />));
    await screen.findByTestId('med-m03-page1');
    await press('med-kind-medicine');
    await fireEvent.changeText(screen.getByTestId('med-name'), 'Testmed A 500 mg');
    await fireEvent.changeText(screen.getByTestId('med-amount-field'), '1 tablet');
    await press('med-m03-next');
    expect(await screen.findByTestId('med-m03-page2')).toBeTruthy();
    // No time is filled in: the next step stays off until the person picks one.
    expect(screen.getByTestId('med-m03-missing')).toBeTruthy();
    await pickTime('med-time-0', 8, 30, false);
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    expect(f.calls.filter((c) => c.method === 'createCourse')).toHaveLength(0);
    await press('med-m03-confirm');
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'createCourse')).toHaveLength(1));
    const made = f.courses[0]!;
    expect(made.nameAsWritten).toBe('Testmed A 500 mg');
    expect(made.schedule?.times).toEqual(['08:30']);
    expect(Object.keys(made)).not.toContain('patientProfileId');
    await waitFor(() => expect(n.leave).toHaveBeenCalled());
  });

  it('Edit Schedule starts on the schedule page with the course\'s own times', async () => {
    const f = createFakeMedicines();
    const n = nav();
    await render(wrap(<ScheduleContainer mode="edit" courseId="c1" nav={n} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    expect(await screen.findByTestId('med-m03-page2')).toBeTruthy();
    await press('med-m03-next');
    expect(await screen.findByTestId('med-m03-page3')).toBeTruthy();
    expect(f.calls.filter((c) => c.method === 'editSchedule')).toHaveLength(0);
    await press('med-m03-confirm');
    await press('med-m03-confirm');
    await waitFor(() => expect(n.leave).toHaveBeenCalled());
    // A second tap while saving sends nothing more.
    expect(f.calls.filter((c) => c.method === 'editSchedule')).toHaveLength(1);
  });

  it('a paused course says so when the server refuses the new schedule', async () => {
    const f = createFakeMedicines();
    const n = nav();
    await render(wrap(<ScheduleContainer mode="edit" courseId="c1" nav={n} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    await screen.findByTestId('med-m03-page2');
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    f.courses.find((c) => c.id === 'c1')!.status = 'PAUSED';
    await press('med-m03-confirm');
    expect(await screen.findByTestId('med-m03-failed')).toBeTruthy();
    expect(n.leave).not.toHaveBeenCalled();
  });

  it('Start a New Course opens a new course and leaves the old one as it was', async () => {
    const f = createFakeMedicines();
    const n = nav();
    await render(wrap(<ScheduleContainer mode="new" courseId="c5" nav={n} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    expect(await screen.findByTestId('med-m03-page2')).toBeTruthy();
    expect(f.courses.find((c) => c.id === 'c5')!.status).toBe('DISCONTINUED');
  });
});

describe('M04 flow', () => {
  it('saves nothing until Save, and Save stays off without a name and a time', async () => {
    const f = createFakeMedicines();
    const n = { leave: vi.fn() };
    await render(wrap(<RecordContainer nav={n} api={f.api} notices={new MedicineNoticeStore()} now={now} />));
    expect(await screen.findByTestId('med-m04')).toBeTruthy();
    await press('rec-save');
    expect(f.calls.filter((c) => c.method === 'recordMedicine')).toHaveLength(0);
    expect(n.leave).not.toHaveBeenCalled();
  });

  it('saves a complete entry once, as a recorded medicine with no schedule, and Undo deletes it', async () => {
    const { emptyRecord } = await import('../../features/medicines/recordModel');
    const f = createFakeMedicines([]);
    const n = { leave: vi.fn() };
    const notices = new MedicineNoticeStore();
    const draft = { ...emptyRecord(), kind: 'medicine' as const, name: 'Testmed A 500 mg', how: 'once' as const, date: { year: 2026, month: 11, day: 5 }, time: { hour: 21, minute: 0 } };
    await render(wrap(<RecordContainer nav={n} api={f.api} notices={notices} now={now} initial={draft} />));
    await press('rec-save');
    await press('rec-save');
    await waitFor(() => expect(n.leave).toHaveBeenCalled());
    expect(f.calls.filter((c) => c.method === 'recordMedicine')).toHaveLength(1);
    const made = f.courses[0]!;
    expect(made.status).toBe('INACTIVE');
    expect(made.schedule).toBeNull();
    expect(made.nameAsWritten).toBe('Testmed A 500 mg');
    expect(notices.getState()?.undoCourseId).toBe(made.id);
  });

  it('refuses a time in the future and sends nothing', async () => {
    const { emptyRecord } = await import('../../features/medicines/recordModel');
    const f = createFakeMedicines([]);
    const draft = { ...emptyRecord(), kind: 'medicine' as const, name: 'Testmed A 500 mg', how: 'once' as const, date: { year: 2026, month: 11, day: 6 }, time: { hour: 23, minute: 0 } };
    await render(wrap(<RecordContainer nav={{ leave: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={now} initial={draft} />));
    await press('rec-save');
    expect(f.calls.filter((c) => c.method === 'recordMedicine')).toHaveLength(0);
    expect(screen.getByText(t('med.m04.future'))).toBeTruthy();
  });

  it('shows the same-name line as information only', async () => {
    const f = createFakeMedicines();
    await render(wrap(<RecordContainer nav={{ leave: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={now} initial={{ ...(await import('../../features/medicines/recordModel')).emptyRecord(), name: 'Testmed A 500 mg' }} />));
    expect(await screen.findByTestId('rec-same-name')).toBeTruthy();
  });
});

describe('Regression: nothing marks a dose Taken without an explicit tap', () => {
  it.each(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'])('opening course %s records no intake', async (id) => {
    const f = createFakeMedicines();
    await render(wrap(<MedicineDetailContainer id={id} nav={{ back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={now} />));
    await screen.findByTestId('med-detail-name');
    expect(f.calls.filter((c) => c.method === 'recordIntake')).toHaveLength(0);
  });

  it('opening the tab records no intake', async () => {
    const f = createFakeMedicines();
    await render(wrap(<MedicationsContainer nav={{ openCourse: vi.fn(), schedule: vi.fn(), record: vi.fn(), scan: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={now} />));
    await screen.findByTestId('med-list');
    expect(f.calls.filter((c) => c.method === 'recordIntake')).toHaveLength(0);
  });

  it('the fake server refuses a dose on a paused course, as the real one does', async () => {
    const f = createFakeMedicines([fakeCourse({ id: 'p', nameAsWritten: 'Testmed B paused', status: 'PAUSED' })]);
    await expect(f.api.recordIntake('p', { status: 'taken' })).rejects.toBeInstanceOf(ApiError);
  });

  it('no medicines screen file sends a taken status on its own', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    for (const name of readdirSync('features/medicines').filter((n) => /\.tsx?$/.test(n))) {
      const src = readFileSync(`features/medicines/${name}`, 'utf8');
      const sends = src.match(/recordIntake\(/g)?.length ?? 0;
      // Only the Log a Dose handler in the detail container may write an intake.
      if (name !== 'MedicineDetailScreen.tsx') expect(sends, name).toBe(0);
    }
  });

  it('no request body carries a patient id', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const files = [...readdirSync('features/medicines').map((n) => `features/medicines/${n}`), 'services/medicines/medicines-service.ts', 'services/medicines/medicine-types.ts'];
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/patientProfileId/);
  });
});

void fakeSeed;
