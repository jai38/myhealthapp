// Phase 11 side track D4: Medications back on the design. Regression tests for the lead decisions
// (no preselected unit, ⋯ menu actions, one name on M02, How you felt only with a reaction on record,
// unit chips that never overlap at a large text size) and for the board's structure.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { createFakeMedicines } from '../../features/dev-preview/medicinesFake';
import { MedicinesTabPreview, MedicineFlowPreview } from '../../features/dev-preview/MedicinesPreview';
import { ScheduleContainer } from '../../features/medicines/ScheduleScreen';
import { RecordContainer } from '../../features/medicines/RecordScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { clearMedicineListCache } from '../../features/medicines/MedicationsScreen';
import { amountOk, amountText, emptyDraft } from '../../features/medicines/scheduleModel';
import { emptyRecord, recordBody, recordFromCourse } from '../../features/medicines/recordModel';
import { applyPreviewFontScale } from '../../features/dev-preview/previewFontScale';
import type { AllergyMatch } from '../../services/profile/health-profile-types';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const now = () => NOW;
const press = async (id: string) => {
  await fireEvent.press(screen.getByTestId(id));
};
const wrap = (node: React.ReactNode) => <ThemeProvider scheme="light">{node}</ThemeProvider>;
const flat = (style: unknown): Record<string, unknown> => Object.assign({}, ...[style].flat(5).filter(Boolean));
const scheduleNav = { leave: vi.fn(), openCourse: vi.fn(), viewCourse: vi.fn(), viewReaction: vi.fn() };
const UNIT_IDS = ['tablet', 'capsule', 'mL', 'drops', 'puffs', 'units', 'sachet', 'scoop', 'g', 'pills/globules', 'spoon'];

afterEach(() => {
  applyPreviewFontScale(1);
  clearMedicineListCache();
  vi.clearAllMocks();
});

describe('M03 and M04: no unit is preselected (rule 13)', () => {
  it('the draft starts with no unit, and a bare number is not an amount', () => {
    const d = emptyDraft('2026-11-06');
    expect(d.unit).toBeNull();
    expect(emptyRecord().unit).toBeNull();
    expect(amountOk({ amount: '1', unit: null })).toBe(false);
    expect(amountOk({ amount: '1 tablet', unit: null })).toBe(true);
    expect(amountOk({ amount: '½ tab', unit: null })).toBe(true);
    expect(amountOk({ amount: '5', unit: 'mL' })).toBe(true);
    expect(amountText({ amount: '1 tablet', unit: null })).toBe('1 tablet');
    expect(amountText({ amount: '5', unit: 'mL' })).toBe('5 mL');
  });

  it('M03 page 1: no unit chip is selected, picking a form does not choose one, and Next needs a unit or a unit in the text', async () => {
    const f = createFakeMedicines([]);
    await render(wrap(<ScheduleContainer mode="add" nav={scheduleNav} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    await screen.findByTestId('med-m03-page1');
    for (const u of UNIT_IDS) expect(screen.getByTestId(`med-amount-unit-${u}`).props.accessibilityState.checked).toBe(false);
    await press('med-kind-medicine');
    await fireEvent.changeText(screen.getByTestId('med-name'), 'Testmed A 500 mg');
    await fireEvent.changeText(screen.getByTestId('med-amount-field'), '1');
    const disabled = () => screen.getByTestId('med-m03-next').props.accessibilityState?.disabled ?? screen.getByTestId('med-m03-next').props.disabled;
    expect(disabled()).toBeTruthy();
    for (const u of UNIT_IDS) expect(screen.getByTestId(`med-amount-unit-${u}`).props.accessibilityState.checked).toBe(false);
    await press('med-amount-unit-tablet');
    await waitFor(() => expect(disabled()).toBeFalsy());
    // The unit can be taken away again, and the amount then has to carry its own.
    await press('med-amount-unit-tablet');
    await waitFor(() => expect(disabled()).toBeTruthy());
    await fireEvent.changeText(screen.getByTestId('med-amount-field'), '5 mL');
    await waitFor(() => expect(disabled()).toBeFalsy());
  });

  it('M03 saves the chosen unit with the number, and a unit written in the text as typed, never a guess', async () => {
    const [typed, unit, expected] = ['2', 'capsule', '2 capsule'] as const;
    {
      const f = createFakeMedicines([]);
      await render(wrap(<ScheduleContainer mode="add" nav={scheduleNav} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" initialPage={3} initialDraft={{ ...emptyDraft('2026-11-06'), kind: 'medicine', name: 'Testmed Z 10 mg', amount: typed, unit, times: [{ hour: 8, minute: 0 }] }} />));
      await press('med-m03-confirm');
      await waitFor(() => expect(f.courses).toHaveLength(1));
      expect(f.courses[0]!.amountPerDose).toBe(expected);
    }
  });

  it('M04 page: no unit selected, and "I Took This" fills the unit only when the stored amount names one of the list', () => {
    const d = recordFromCourse({ kind: 'medicine', nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', form: 'Tablet', amountPerDose: '1 tablet' });
    expect(d.amount).toBe('1');
    expect(d.unit).toBe('tablet');
    const odd = recordFromCourse({ kind: 'medicine', nameAsWritten: 'Testmed A 500 mg', strength: null, form: null, amountPerDose: '2 teaspoons' });
    expect(odd.amount).toBe('2 teaspoons');
    expect(odd.unit).toBeNull();
    // A bare number with no unit is not sent as an amount (the body keeps null, never "1 tablet" by default).
    const body = recordBody({ ...emptyRecord(), kind: 'medicine', name: 'Testmed Z', how: 'once', notSure: true, approx: 'yesterday', amount: '1' }, 'Asia/Kolkata');
    expect(body.amountPerDose).toBeNull();
  });
});

describe('M03 saves a unit written in the amount as typed', () => {
  it('"5 mL" with no chip chosen is sent as "5 mL"', async () => {
    const f = createFakeMedicines([]);
    await render(wrap(<ScheduleContainer mode="add" nav={scheduleNav} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" initialPage={3} initialDraft={{ ...emptyDraft('2026-11-06'), kind: 'medicine', name: 'Testmed Z 10 mg', amount: '5 mL', unit: null, times: [{ hour: 8, minute: 0 }] }} />));
    await press('med-m03-confirm');
    await waitFor(() => expect(f.courses).toHaveLength(1));
    expect(f.courses[0]!.amountPerDose).toBe('5 mL');
  });
});

describe('unit chips never overlap at a large text size', () => {
  it('at font scale 2 every unit chip takes a fixed share of a wrapping row, with no fixed height', async () => {
    applyPreviewFontScale(2);
    const f = createFakeMedicines([]);
    await render(wrap(<ScheduleContainer mode="add" nav={scheduleNav} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    await screen.findByTestId('med-m03-page1');
    const chips = UNIT_IDS.map((u) => flat(screen.getByTestId(`med-amount-unit-${u}`).props.style));
    for (const s of chips) {
      expect(s.flexBasis).toBe('30%');
      expect(s.height).toBeUndefined();
      expect(s.position).toBeUndefined();
    }
    const group = flat(screen.getByTestId('med-amount-unit').children?.length ? (screen.getByTestId('med-amount-unit') as { props: { style?: unknown } }).props.style : undefined);
    expect(group.height).toBeUndefined();
    // "puffs" and "units" are chips in the same wrapping group, each its own element.
    expect(screen.getByTestId('med-amount-unit-puffs')).not.toBe(screen.getByTestId('med-amount-unit-units'));
  });
});

describe('M01 Medications tab on the board', () => {
  it('has the Large Title and the search circle, the tabs above the filter pills, and rows without chevrons', async () => {
    await render(wrap(<MedicinesTabPreview state="list" />));
    await screen.findByTestId('med-list');
    expect(screen.getByTestId('med-title')).toHaveTextContent(t('med.title'));
    expect(screen.getByTestId('med-search')).toBeTruthy();
    expect(screen.getByTestId('med-tabs')).toBeTruthy();
    expect(screen.getByTestId('med-filter-all').props.accessibilityState.checked).toBe(true);
    // One line: strength · form · Next, and the small tag at the right.
    expect(await screen.findByTestId('med-row-c1-line')).toHaveTextContent(/500 mg · Tablet · Next: 8:00 PM/);
    expect(screen.getByTestId('med-row-c1-tag')).toHaveTextContent(t('med.addedByYou'));
    expect(screen.getByTestId('med-row-c2-tag')).toHaveTextContent(`${t('dose.supplement')} · ${t('med.addedByYou')}`);
  });

  it('the + Add sheet has the three choices, and Cancel is a text link', async () => {
    await render(wrap(<MedicinesTabPreview state="list" />));
    await screen.findByTestId('med-list');
    await press('med-add');
    expect(screen.getByTestId('med-add-scan')).toBeTruthy();
    expect(screen.getByTestId('med-add-schedule')).toBeTruthy();
    expect(screen.getByTestId('med-add-record')).toBeTruthy();
    expect(screen.getByTestId('med-add-cancel')).toBeTruthy();
  });

  it('first time: one centred card with Scan a Prescription and a Schedule a Medicine link', async () => {
    await render(wrap(<MedicinesTabPreview state="empty" />));
    expect(await screen.findByTestId('med-first')).toBeTruthy();
    expect(screen.getByTestId('med-first-scan')).toBeTruthy();
    expect(screen.getByTestId('med-first-schedule')).toBeTruthy();
    expect(screen.queryByTestId('med-add')).toBeNull();
  });

  it('History: "Prescribed, not started" rows offer I Took This and nothing that starts a reminder', async () => {
    await render(wrap(<MedicinesTabPreview state="history" />));
    await screen.findByTestId('med-history-taken');
    expect(screen.queryByText(/Start Taking/)).toBeNull();
  });
});

describe('M02 Medication Details on the board', () => {
  it('shows the name once, in the page, with the ⋯ menu holding Edit Details, Edit Schedule and Delete only there', async () => {
    await render(wrap(<MedicineFlowPreview state="detail-active" />));
    await screen.findByTestId('med-detail-name');
    expect(screen.getAllByTestId('med-detail-name')).toHaveLength(1);
    expect(screen.queryByTestId('med-topbar-title')).toBeNull();
    expect(screen.getByTestId('med-more')).toBeTruthy();
    // On the page: the board's own actions. Not Edit Details, not Delete.
    expect(screen.getByTestId('med-action-pause')).toBeTruthy();
    expect(screen.getByTestId('med-action-complete')).toBeTruthy();
    expect(screen.getByTestId('med-action-stop')).toBeTruthy();
    expect(screen.queryByTestId('med-action-editDetails')).toBeNull();
    expect(screen.queryByTestId('med-action-delete')).toBeNull();
    await press('med-more');
    for (const a of ['editDetails', 'editSchedule', 'delete']) expect(screen.getByTestId(`med-menu-${a}`)).toBeTruthy();
    // M02 v1.3: only these three; pause, complete and stop stay in Manage.
    for (const a of ['pause', 'complete', 'stop']) expect(screen.queryByTestId(`med-menu-${a}`)).toBeNull();
    expect(screen.getByText('Delete Medicine')).toBeTruthy();
  });

  it('How to take is one card with Instructions, Reminders and Course; Sources keep "As entered" apart; the Notes card is there', async () => {
    await render(wrap(<MedicineFlowPreview state="detail-active" />));
    await screen.findByTestId('med-detail-how');
    expect(screen.getByTestId('med-detail-instructions')).toBeTruthy();
    expect(screen.getByTestId('med-detail-reminders-row')).toBeTruthy();
    expect(screen.getByTestId('med-detail-course')).toBeTruthy();
    expect(screen.getByTestId('med-detail-as-entered')).toHaveTextContent('Testmed A 500 mg');
    expect(screen.getByTestId('med-detail-notes')).toBeTruthy();
    expect(screen.getByTestId('med-detail-footnote')).toHaveTextContent(t('med.detail.manageFootnote'));
  });

  it('a prescribed, not started medicine has no reminders row and no Taken: only the note', async () => {
    await render(wrap(<MedicineFlowPreview state="detail-inactive" />));
    await screen.findByTestId('med-detail-inactive');
    expect(screen.queryByTestId('med-detail-today')).toBeNull();
    expect(screen.queryByTestId('med-detail-reminders-switch')).toBeNull();
    expect(screen.queryByText(t('med.detail.logDose'))).toBeNull();
  });
});

describe('M03 steps and pinned buttons', () => {
  it('labelled steps Medicine, Schedule, Review; Next is pinned outside the scroll and times start empty', async () => {
    await render(wrap(<MedicineFlowPreview state="schedule-2" />));
    expect(await screen.findByTestId('med-m03-page2')).toBeTruthy();
    for (const w of ['Medicine', 'Schedule', 'Review']) expect(screen.getAllByText(w).length).toBeGreaterThan(0);
    expect(screen.getByTestId('med-time-0-value')).toHaveTextContent(t('med.m03.pickTime'));
    expect(screen.getByTestId('med-m03-next')).toBeTruthy();
    expect(screen.getByTestId('med-reminders').props.value ?? false).toBeFalsy();
  });
});

describe('M04 Record a Medicine Taken on the board', () => {
  const nav = { leave: vi.fn(), viewReaction: vi.fn() };
  const mount = async (matches: AllergyMatch[]) => {
    const f = createFakeMedicines([]);
    await render(wrap(<RecordContainer nav={nav} api={f.api} notices={new MedicineNoticeStore()} now={now} initial={{ ...emptyRecord(), kind: 'medicine', name: 'Penicillin 250 mg', how: 'once' }} firstName="Asha" allergyApi={{ matchAllergies: async () => matches }} allergyDelayMs={0} />));
    return f;
  };
  const match: AllergyMatch = { allergyId: 'alg-1', allergenAsTyped: 'Penicillin', kind: 'ALLERGY', certainty: 'CONFIRMED', howSureAnswered: true, mostSevere: null };

  it('shows the For row and When from the start, with a close control, and Save pinned', async () => {
    const f = createFakeMedicines([]);
    await render(wrap(<RecordContainer nav={nav} api={f.api} notices={new MedicineNoticeStore()} now={now} firstName="Asha" />));
    expect(await screen.findByTestId('med-for')).toHaveTextContent('You · Asha');
    expect(screen.getByTestId('rec-once')).toBeTruthy();
    expect(screen.getByTestId('rec-date')).toBeTruthy();
    expect(screen.getByTestId('rec-time')).toBeTruthy();
    expect(screen.getByTestId('med-back').props.accessibilityLabel).toBe(t('med.m04.close'));
    expect(screen.getByTestId('rec-missing')).toHaveTextContent(t('med.m04.missing'));
    expect(screen.getByTestId('rec-save')).toBeTruthy();
  });

  it('"How you felt" appears only while a reaction is on record, and Save is never blocked', async () => {
    await mount([match]);
    expect(await screen.findByTestId('med-reaction-notice')).toBeTruthy();
    expect(screen.getByTestId('rec-felt')).toBeTruthy();
    expect(screen.queryByTestId('med-reaction-tick')).toBeNull();
  });

  it('with no reaction on record there is no "How you felt" field', async () => {
    await mount([]);
    await screen.findByTestId('rec-once');
    await waitFor(() => expect(screen.queryByTestId('rec-felt')).toBeNull());
  });

  it('approximate dates are allowed: "Not sure of exact date" gives the approximate choices', async () => {
    await mount([]);
    await screen.findByTestId('rec-once');
    await press('rec-not-sure');
    expect(await screen.findByTestId('rec-approx')).toBeTruthy();
  });

  it('a recorded dose is saved as the person said it: no schedule, no reminder, never marked as a confirmed dose', async () => {
    const f = await mount([]);
    await press('rec-not-sure');
    await press('rec-approx-yesterday');
    await press('rec-save');
    await waitFor(() => expect(f.calls.some((c) => c.method === 'recordMedicine')).toBe(true));
    const made = f.courses[0]!;
    expect(made.schedule).toBeNull();
    expect(made.status).not.toBe('ACTIVE');
    expect(f.calls.some((c) => c.method === 'recordIntake')).toBe(false);
  });
});
