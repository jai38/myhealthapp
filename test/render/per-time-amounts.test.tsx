// Plan v2 Phase 8 T5 (app), D14 "one medicine, several doses": per-time amounts on M03, M02, Today and S-RX-04 4B in
// light and dark; the reminder switches that use PATCH /courses/:id/reminders and never the schedule PUT; the
// when-needed rule; and the regression guards (an amount is never invented, parsed or converted; nothing writes an
// intake; reminders never carry an amount). Synthetic data only.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { t } from '../../design/strings';
import { createFakeMedicines, fakeCourse, FAKE_NOW_ISO, FAKE_TZ } from '../../features/dev-preview/medicinesFake';
import { MedicineFlowPreview, AMOUNTS_COURSE } from '../../features/dev-preview/MedicinesPreview';
import { ReconcilePreview, reconcileFor, reconcileNav } from '../../features/dev-preview/ReconcilePreview';
import { todayFake } from '../../features/dev-preview/todayFixtures';
import { installPreviewApi } from '../../features/dev-preview/previewApi';
import { previewScenario } from '../../features/dev-preview/fixtures';
import { clearTodayCache } from '../../features/today/useToday';
import HomeScreen from '../../features/today/HomeScreen';
import { MedicineDetailContainer } from '../../features/medicines/MedicineDetailScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { MedicineRemindersContainer, type NotificationsNav } from '../../features/notifications/NotificationsScreen';
import ReconcileFlow, { clearReconcileCache } from '../../features/reconcile/ReconcileFlow';
import { createFakeReconcile } from '../../features/dev-preview/reconcileFake';
import { setDeviceRemindersSource } from '../../services/reminders/device';
import { setNotificationsModuleForTesting } from '../../services/reminders/native';
import { resetPermissionAskedForTesting } from '../../services/reminders/permission';
import { resetShowMedicineNames } from '../../services/reminders/settings';
import { setCheckReminderSink } from '../../services/reminders/checkReminder';
import { planSlots, type ReminderCourse } from '../../services/reminders/slots';
import type { ScheduleInput } from '../../services/medicines/medicine-types';
import { fakeNotifications } from '../reminders/support';

const THEMES: ThemeName[] = ['light', 'dark'];
const NOW = Date.parse(FAKE_NOW_ISO);
const now = () => NOW;
const DAY = '2026-11-06';
const wrap = (theme: ThemeName, node: React.ReactElement) => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;
const re = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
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
const has = (id: string) => screen.queryByTestId(id) !== null;
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const m03nav = () => ({ leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn() });
const noIntakeCalls = (f: ReturnType<typeof createFakeMedicines>) => expect(f.calls.filter((c) => /ntake/.test(c.method))).toEqual([]);
const sched = (over: object = {}) => ({
  version: 1, asNeeded: false, times: ['08:00', '21:00'], days: [], intervalDays: null, everyHours: null,
  startDate: '2026-11-01', endDate: null, timeZone: FAKE_TZ, remindersOn: false, ...over,
});

let n: ReturnType<typeof fakeNotifications>;
beforeEach(async () => {
  await AsyncStorage.clear();
  await resetPermissionAskedForTesting();
  await resetShowMedicineNames();
  setDeviceRemindersSource(null);
  setCheckReminderSink(null);
  n = fakeNotifications();
  setNotificationsModuleForTesting(n.mod);
  clearTodayCache();
});
afterEach(() => {
  cleanup();
  setNotificationsModuleForTesting(null);
  clearReconcileCache();
  vi.clearAllMocks();
});

// ---- M03 and M02 -----------------------------------------------------------------------------------

describe.each(THEMES)('M03 per-time amounts (%s)', (theme) => {
  const show = async (state: string) => await render(wrap(theme, <MedicineFlowPreview state={state} />));

  it('Edit Schedule: each time has an optional amount field, filled from what is stored, else with the medicine\'s amount', async () => {
    await show('schedule-amounts');
    await screen.findByTestId('med-m03-page2');
    // Owner's phone feedback: never empty when the medicine has an amount; 8:00 has none of its own.
    expect(screen.getByTestId('med-time-amount-0-input').props.value).toBe('1 tablet');
    expect(screen.getByTestId('med-time-amount-1-input').props.value).toBe('½ tablet');
    expect(screen.getByTestId('med-time-amount-0')).toHaveTextContent(re(t('med.m03.timeAmount', { n: 1 })));
    expect(screen.getByTestId('med-time-amount-0')).toHaveTextContent(re(t('med.m03.timeAmountHelper')));
    // A time with its own amount says so, and how to go back to the medicine's.
    expect(screen.getByTestId('med-time-amount-1')).toHaveTextContent(re(t('med.m03.timeAmountOwnHelper')));
  });

  it('a new schedule opened on page 2 with no amount typed yet leaves the time amount empty', async () => {
    await show('schedule-2');
    await screen.findByTestId('med-m03-page2');
    expect(screen.getByTestId('med-time-amount-0-input').props.value).toBe('');
  });

  it('every-few-hours has no per-time amount fields', async () => {
    await show('schedule-amounts');
    await screen.findByTestId('med-m03-page2');
    await press('med-howoften');
    await press('med-how-hours');
    await press('med-how-apply');
    await waitFor(() => expect(has('med-time-amount-0')).toBe(false));
  });

  it('the Review page shows the amount beside its time, as typed', async () => {
    await show('schedule-amounts');
    await screen.findByTestId('med-m03-page2');
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    expect(screen.getByText(/8:00 AM · 9:00 PM \(½ tablet\)/)).toBeTruthy();
  });
});

describe('M03 saves per-time amounts', () => {
  const edit = async (f: ReturnType<typeof createFakeMedicines>, id = 'c1') => {
    const n = m03nav();
    await render(wrap('light', <ScheduleContainer mode="edit" courseId={id} nav={n} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    await screen.findByTestId('med-m03-page2');
    return n;
  };

  it('sends schedule.amounts for the times that have one, as typed, and the course amount is left alone', async () => {
    const f = createFakeMedicines();
    const nv = await edit(f);
    await fireEvent.changeText(screen.getByTestId('med-time-amount-0-input'), '1 tablet');
    await fireEvent.changeText(screen.getByTestId('med-time-amount-1-input'), ' ½ tablet ');
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(nv.leave).toHaveBeenCalled());
    const sent = f.scheduleBodies.at(-1)!;
    expect(sent.times).toEqual(['08:00', '20:00']);
    // '1 tablet' is the medicine's own amount, so it is not sent again as an amount for 8:00.
    expect(sent.amounts).toEqual({ '20:00': '½ tablet' });
    expect(f.courses.find((c) => c.id === 'c1')!.amountPerDose).toBe('1 tablet');
    noIntakeCalls(f);
  });

  it('with no amount typed, the body has no amounts key at all', async () => {
    const f = createFakeMedicines();
    const nv = await edit(f);
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(nv.leave).toHaveBeenCalled());
    expect('amounts' in f.scheduleBodies.at(-1)!).toBe(false);
  });

  it('removing a time takes its amount with it, and adding one shows the medicine\'s amount', async () => {
    const f = createFakeMedicines([fakeCourse({ id: 'c8', nameAsWritten: 'Testmed F', amountPerDose: '1 tablet', schedule: sched({ amounts: { '08:00': '1 tablet', '21:00': '½ tablet' } }) as never })]);
    const nv = await edit(f, 'c8');
    await press('med-time-remove-0');
    expect(screen.getByTestId('med-time-amount-0-input').props.value).toBe('½ tablet');
    await press('med-time-add');
    expect(screen.getByTestId('med-time-amount-1-input').props.value).toBe('1 tablet');
    expect(nv.leave).not.toHaveBeenCalled();
  });

  it('owner feedback: Add pre-fills every time with the amount from page 1, follows a change to it, and clearing keeps the medicine\'s amount', async () => {
    const f = createFakeMedicines([]);
    const nv = m03nav();
    await render(wrap('light', <ScheduleContainer mode="add" nav={nv} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    await screen.findByTestId('med-m03-page1');
    await press('med-kind-medicine');
    await fireEvent.changeText(screen.getByTestId('med-name'), 'Testmed A 500 mg');
    await fireEvent.changeText(screen.getByTestId('med-amount-field'), '1 tablet');
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page2');
    expect(screen.getByTestId('med-time-amount-0-input').props.value).toBe('1 tablet');
    await press('med-time-add');
    expect(screen.getByTestId('med-time-amount-1-input').props.value).toBe('1 tablet');
    // Clearing while typing shows the empty field; once the field is left, the medicine's amount shows again.
    await fireEvent.changeText(screen.getByTestId('med-time-amount-1-input'), '');
    expect(screen.getByTestId('med-time-amount-1-input').props.value).toBe('');
    await fireEvent(screen.getByTestId('med-time-amount-1-input'), 'blur');
    expect(screen.getByTestId('med-time-amount-1-input').props.value).toBe('1 tablet');
    await pickTime('med-time-0', 8, 0, false);
    await pickTime('med-time-1', 9, 0, true);
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'createCourse')).toHaveLength(1));
    const sent = f.scheduleBodies.at(-1)!;
    expect(sent.times).toEqual(['08:00', '21:00']);
    // Both times take the medicine's own amount: nothing per time is stored.
    expect('amounts' in sent).toBe(false);
    expect(f.courses[0]!.amountPerDose).toBe('1 tablet');
    noIntakeCalls(f);
  });

  it('owner feedback: with no amount on page 1, the time amount stays empty (nothing is guessed)', async () => {
    const f = createFakeMedicines([fakeCourse({ id: 'z', nameAsWritten: 'Testmed Z', amountPerDose: null, schedule: sched() as never })]);
    await edit(f, 'z');
    expect(screen.getByTestId('med-time-amount-0-input').props.value).toBe('');
    expect(screen.getByTestId('med-time-amount-0')).toHaveTextContent(re(t('med.m03.timeAmountEmptyHelper')));
  });

  it('a when-needed medicine has no reminders switch, and sends no amounts and remindersOn false', async () => {
    const f = createFakeMedicines();
    const nv = await edit(f);
    await fireEvent.changeText(screen.getByTestId('med-time-amount-0-input'), '1 tablet');
    await press('med-reminders');
    await press('med-howoften');
    await press('med-how-whenNeeded');
    await press('med-how-apply');
    await waitFor(() => expect(has('med-reminders')).toBe(false));
    expect(has('med-reminders-note')).toBe(false);
    expect(has('med-time-amount-0')).toBe(false);
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(nv.leave).toHaveBeenCalled());
    const sent = f.scheduleBodies.at(-1)!;
    expect(sent.asNeeded).toBe(true);
    expect(sent.remindersOn).toBe(false);
    expect('amounts' in sent).toBe(false);
  });

  it('Add: a new medicine sends the amounts for its picked times only', async () => {
    const f = createFakeMedicines([]);
    const nv = m03nav();
    await render(wrap('light', <ScheduleContainer mode="add" nav={nv} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    await screen.findByTestId('med-m03-page1');
    await press('med-kind-medicine');
    await fireEvent.changeText(screen.getByTestId('med-name'), 'Testmed A 500 mg');
    await fireEvent.changeText(screen.getByTestId('med-amount-field'), '1 tablet');
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page2');
    await pickTime('med-time-0', 8, 30, false);
    await press('med-time-add');
    await fireEvent.changeText(screen.getByTestId('med-time-amount-0-input'), '1 tablet');
    await fireEvent.changeText(screen.getByTestId('med-time-amount-1-input'), '½ tablet'); // the second time is not picked
    await pickTime('med-time-1', 9, 0, true);
    await press('med-m03-next');
    await screen.findByTestId('med-m03-page3');
    await press('med-m03-confirm');
    await waitFor(() => expect(f.calls.filter((c) => c.method === 'createCourse')).toHaveLength(1));
    const sent = f.scheduleBodies.at(-1)!;
    expect(sent.times).toEqual(['08:30', '21:00']);
    expect(sent.amounts).toEqual({ '21:00': '½ tablet' });
    expect(Object.keys(f.courses[0]!)).not.toContain('patientProfileId');
  });
});

describe.each(THEMES)('M02 shows the amounts (%s)', (theme) => {
  it('the today list shows each dose\'s own amount, and the how-you-take-it card lists them by time', async () => {
    await render(wrap(theme, <MedicineFlowPreview state="detail-amounts" />));
    await screen.findByTestId('med-detail-today');
    expect(screen.getByTestId('med-dose-0800-detail')).toHaveTextContent(re('1 tablet')); // the course's own: nothing typed for 8:00
    expect(screen.getByTestId('med-dose-2100-detail')).toHaveTextContent(re('½ tablet'));
    expect(screen.getByTestId('med-detail-amounts')).toHaveTextContent(re('½ tablet at 9:00 PM'));
    expect(screen.getByTestId('med-detail-amounts')).toHaveTextContent(re('at 8:00 AM'));
  });

  it('a medicine with no amount anywhere shows none, and no amounts row', async () => {
    const f = createFakeMedicines([fakeCourse({ id: 'z', nameAsWritten: 'Testmed Z', amountPerDose: null })]);
    await render(wrap(theme, <MedicineDetailContainer id="z" nav={{ back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={now} />));
    await screen.findByTestId('med-detail-today');
    expect(screen.getByTestId('med-dose-0800-detail')).toHaveTextContent(/^Morning$/);
    expect(has('med-detail-amounts')).toBe(false);
  });
});

// ---- Today -----------------------------------------------------------------------------------------

describe.each(THEMES)('Today shows each dose\'s amount (%s)', (theme) => {
  let restore: (() => void) | null = null;
  beforeEach(() => {
    restore = installPreviewApi(previewScenario('today', 'returning'));
  });
  afterEach(() => {
    restore?.();
    restore = null;
  });

  it('different amounts at different times, the course amount where none was typed, nothing where there is none', async () => {
    const f = todayFake('amounts');
    await render(wrap(theme, <HomeScreen api={f.api} now={now} />));
    await screen.findByTestId('today-hero');
    const row = (id: string) => screen.getByTestId(`today-row-${id}`);
    expect(row(`tm-a-${DAY}-0800`)).toHaveTextContent(re('1 tablet'));
    expect(row(`tm-a-${DAY}-1300`)).toHaveTextContent(re('1½ tablets'));
    expect(row(`tm-a-${DAY}-2100`)).toHaveTextContent(re('½ tablet'));
    // Testmed B: 10:00 has no amount typed, so the course's amount; 22:00 has its own.
    expect(row(`tm-b-${DAY}-1000`)).toHaveTextContent(re('1 tablet'));
    expect(row(`tm-b-${DAY}-2200`)).toHaveTextContent(re('2 tablets'));
    // Testmed C has no amount at all: its row shows the strength and time only.
    expect(row(`tm-c-${DAY}-1400`)).toHaveTextContent(/10 mg · 2:00 PM/);
    expect(row(`tm-c-${DAY}-1400`)).not.toHaveTextContent(/tablet/);
    expect(f.calls.filter((c) => /ntake/.test(c.method))).toEqual([]);
  });
});

// ---- S-RX-04 4B ------------------------------------------------------------------------------------

describe.each(THEMES)('S-RX-04 4B: one medicine, several doses (%s)', (theme) => {
  const toSetup = async () => {
    await render(wrap(theme, <ReconcilePreview state="several-doses" />));
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-track');
    await screen.findByTestId('rx4-setup');
  };

  it('shows the prescription\'s words as written and one amount row per dose slot, all empty', async () => {
    await toSetup();
    expect(screen.getByTestId('rx4-from-amount')).toHaveTextContent(re('1 tablet morning, ½ tablet night'));
    expect(screen.getByTestId('rx4-time-amount-0-input').props.value).toBe('');
    expect(screen.getByTestId('rx4-time-amount-1-input').props.value).toBe('');
    expect(screen.getByTestId('rx4-time-amount-0')).toHaveTextContent(re(t('rx4.b.timeAmountHelper')));
    expect(screen.getByTestId('rx4-time-0')).toBeTruthy();
    expect(screen.getByTestId('rx4-reminders')).toBeTruthy();
  });

  it('what the person types goes to Confirm as schedule.amounts, keyed by the times they picked; no intake is written', async () => {
    const api = reconcileFor('several-doses');
    const meds = createFakeMedicines();
    const nv = { ...reconcileNav, done: vi.fn() };
    await render(wrap(theme, <ReconcileFlow recordId="rec-rx-1" nav={nv} api={api} medicines={meds.api} now={now} />));
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-track');
    await screen.findByTestId('rx4-setup');
    await fireEvent.changeText(screen.getByTestId('rx4-time-0-hour'), '8');
    await fireEvent.changeText(screen.getByTestId('rx4-time-0-minute'), '0');
    await press('rx4-time-0-period-am');
    await fireEvent.changeText(screen.getByTestId('rx4-time-1-hour'), '9');
    await fireEvent.changeText(screen.getByTestId('rx4-time-1-minute'), '0');
    await press('rx4-time-1-period-pm');
    await fireEvent.changeText(screen.getByTestId('rx4-time-amount-0-input'), '1 tablet');
    await fireEvent.changeText(screen.getByTestId('rx4-time-amount-1-input'), '½ tablet');
    await press('rx4-setup-add');
    await press('rx4-review-changes');
    expect(screen.getByText(/½ tablet at 9:00 PM/)).toBeTruthy();
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    const sent = api.calls.filter((c) => c.method === 'confirm');
    expect(sent).toHaveLength(1);
    const d = sent[0]!.decisions!.find((x) => x.lineId === 'm1')!;
    expect(d.decision).toBe('track');
    const schedule = d.schedule as ScheduleInput | undefined;
    expect(schedule?.times).toEqual(['08:00', '21:00']);
    expect(schedule?.amounts).toEqual({ '08:00': '1 tablet', '21:00': '½ tablet' });
    expect(JSON.stringify(sent)).not.toMatch(/patientProfileId/);
    expect(meds.calls.filter((c) => /ntake/.test(c.method))).toEqual([]);
  });

  it('with nothing typed, no amounts are sent', async () => {
    const api = reconcileFor('several-doses');
    const meds = createFakeMedicines();
    await render(wrap(theme, <ReconcileFlow recordId="rec-rx-1" nav={{ ...reconcileNav, done: vi.fn() }} api={api} medicines={meds.api} now={now} />));
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-track');
    await screen.findByTestId('rx4-setup');
    await fireEvent.changeText(screen.getByTestId('rx4-time-0-hour'), '8');
    await fireEvent.changeText(screen.getByTestId('rx4-time-0-minute'), '0');
    await press('rx4-time-0-period-am');
    await fireEvent.changeText(screen.getByTestId('rx4-time-1-hour'), '9');
    await fireEvent.changeText(screen.getByTestId('rx4-time-1-minute'), '0');
    await press('rx4-time-1-period-pm');
    await press('rx4-setup-add');
    await press('rx4-review-changes');
    await press('rx4-confirm-button');
    await screen.findByTestId('rx4-result');
    const d = api.calls.filter((c) => c.method === 'confirm')[0]!.decisions!.find((x) => x.lineId === 'm1')!;
    expect('amounts' in ((d.schedule as ScheduleInput | undefined) ?? {})).toBe(false);
  });

  it('a when-needed line shows no dose rows, no amounts and a disabled reminders switch', async () => {
    const api = reconcileFor('asNeeded');
    await render(wrap(theme, <ReconcileFlow recordId="rec-rx-1" nav={{ ...reconcileNav, done: vi.fn() }} api={api} medicines={createFakeMedicines().api} now={now} />));
    await screen.findByTestId('rx4-card-m1');
    await press('rx4-act-m1-track');
    await screen.findByTestId('rx4-setup');
    expect(has('rx4-time-amount-0')).toBe(false);
    expect(screen.getByTestId('rx4-reminders').props.accessibilityState?.disabled ?? screen.getByTestId('rx4-reminders').props.disabled).toBeTruthy();
  });
});

// ---- Reminder switches: PATCH, never the schedule PUT ----------------------------------------------

const withAmounts = () => [
  fakeCourse({ id: 'a', nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', amountPerDose: '1 tablet', schedule: sched({ amounts: { '08:00': '1 tablet', '21:00': '½ tablet' } }) as never }),
  fakeCourse({ id: 'c', nameAsWritten: 'Testmed C', schedule: sched({ times: ['06:00', '12:00'], everyHours: { hours: 6, from: '06:00', to: '12:00' } }) as never }),
  fakeCourse({ id: 'w', nameAsWritten: 'Testmed W as needed', whenNeeded: true, schedule: sched({ asNeeded: true, times: [] }) as never }),
];
const nnav = (): NotificationsNav => ({ back: vi.fn(), openMedicines: vi.fn(), openHelp: vi.fn(), openMedicine: vi.fn(), addMedicine: vi.fn(), checkSchedule: vi.fn() });

describe.each(THEMES)('the reminder switches use PATCH /courses/:id/reminders (%s)', (theme) => {
  const putCalls = (f: ReturnType<typeof createFakeMedicines>) => f.calls.filter((c) => c.method === 'editSchedule' || c.method === 'createCourse' || c.method === 'newCourse');

  it('PR-05 Screen B: on and off send only the switch, never a schedule PUT, and keep the amounts and the version', async () => {
    const f = createFakeMedicines(withAmounts());
    await render(wrap(theme, <MedicineRemindersContainer nav={nnav()} api={f.api} />));
    await screen.findByTestId('pn-b-list');
    expect(has('pn-b-row-w')).toBe(false); // when-needed: no row, no switch
    await fireEvent(screen.getByTestId('pn-b-switch-a'), 'valueChange', true);
    await waitFor(() => expect(screen.getByTestId('pn-b-switch-a').props.value).toBe(true));
    await fireEvent(screen.getByTestId('pn-b-switch-a'), 'valueChange', false);
    await waitFor(() => expect(screen.getByTestId('pn-b-switch-a').props.value).toBe(false));
    expect(f.reminderBodies).toEqual([{ remindersOn: true }, { remindersOn: false }]);
    expect(putCalls(f)).toEqual([]);
    const c = f.courses.find((x) => x.id === 'a')!;
    expect(c.schedule?.amounts).toEqual({ '08:00': '1 tablet', '21:00': '½ tablet' });
    expect(c.schedule?.version).toBe(1);
    expect(c.schedule?.times).toEqual(['08:00', '21:00']);
    noIntakeCalls(f);
  });

  it('M02: the switch sends only { remindersOn } and the amounts survive', async () => {
    const f = createFakeMedicines(withAmounts());
    await render(wrap(theme, <MedicineDetailContainer id="a" nav={{ back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={now} />));
    await screen.findByTestId('med-detail-reminders-switch');
    await fireEvent(screen.getByTestId('med-detail-reminders-switch'), 'valueChange', true);
    await waitFor(() => expect(f.courses.find((x) => x.id === 'a')!.schedule?.remindersOn).toBe(true));
    expect(f.reminderBodies).toEqual([{ remindersOn: true }]);
    expect(putCalls(f)).toEqual([]);
    expect(f.courses.find((x) => x.id === 'a')!.schedule?.amounts).toEqual({ '08:00': '1 tablet', '21:00': '½ tablet' });
    await tick();
    expect(screen.getByTestId('med-detail-amounts')).toHaveTextContent(re('½ tablet at 9:00 PM'));
  });

  it('M02 "Every dose · Change" sends only { everyHoursReminder }', async () => {
    const f = createFakeMedicines(withAmounts());
    await render(wrap(theme, <MedicineDetailContainer id="c" nav={{ back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={now} />));
    await screen.findByTestId('med-detail-every');
    await press('med-detail-every-change');
    await press('med-detail-every-first_dose');
    await waitFor(() => expect(f.reminderBodies).toEqual([{ everyHoursReminder: 'first_dose' }]));
    expect(putCalls(f)).toEqual([]);
    expect(f.courses.find((x) => x.id === 'c')!.schedule?.everyHours).toEqual({ hours: 6, from: '06:00', to: '12:00' });
  });

  it('a when-needed medicine has no reminder switch in M02, and nothing sends remindersOn: true for it', async () => {
    const f = createFakeMedicines(withAmounts());
    await render(wrap(theme, <MedicineDetailContainer id="w" nav={{ back: vi.fn(), openSchedule: vi.fn(), openRecord: vi.fn(), viewReaction: vi.fn() }} api={f.api} notices={new MedicineNoticeStore()} now={now} />));
    await screen.findByTestId('med-detail-name');
    expect(has('med-detail-reminders-switch')).toBe(false);
    expect(f.reminderBodies).toEqual([]);
  });
});

// ---- Reminders never carry an amount ---------------------------------------------------------------

describe('reminder text never holds an amount', () => {
  it('the planned notifications for a course with per-time amounts name no amount, with names on or off', () => {
    const c = {
      id: 'a',
      status: 'ACTIVE',
      nameAsWritten: 'Testmed A 500 mg',
      strength: '500 mg',
      amountPerDose: '1 tablet',
      schedule: sched({ remindersOn: true, amounts: { '08:00': '1 tablet', '21:00': '½ tablet' } }),
    } as unknown as ReminderCourse;
    for (const showNames of [true, false]) {
      const { slots } = planSlots([c], { now: NOW, showNames, displayZone: FAKE_TZ });
      expect(slots.length).toBeGreaterThan(0);
      expect(JSON.stringify(slots)).not.toMatch(/tablet|½|amount/i);
    }
  });
});
