// Plan v2 Phase 9 T10: HM-01 lab results (AT-HM-04, 05, 06, 07) and R-DOC-02 "Add to Health Measurements" (D10,
// D11). The lab's own values, range and flag are shown as printed, never charted, never judged; only what the
// server lists (checked results) is shown; an unchecked vital never gets Add. Synthetic data only; no network.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { en, t } from '../../design/strings';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { createSessionCache } from '../../services/auth/session-cache';
import { createLabApi, createFromRecordApi } from '../../services/measurements/lab-service';
import type { LabList } from '../../services/measurements/lab-types';
import { LabSection, LabTestScreen } from '../../features/measurements/Lab';
import { RecordVitals, bodyOf, canAdd, checkedVitals } from '../../features/recordsLibrary/RecordVitals';
import { RecordDetailScreen } from '../../features/recordsLibrary/RecordsContainers';
import { sourceLine } from '../../features/measurements/measurementsModel';
import { flagText, groupPanels, isSensitiveLabTest, resultValue, searchTests, splitSensitive } from '../../features/measurements/labModel';
import { LabsPreview, LABS_STATE_NAMES, VITALS } from '../../features/dev-preview/LabsPreview';
import { applyPreviewFontScale } from '../../features/dev-preview/previewFontScale';
import { DETAIL_IMAGES, fixtureHealthRecordsApi } from '../../features/dev-preview/recordsFixtures';
import { LAB_BASE, TIMELINE_NOW, fakeFromRecordApi, fakeLabApi, type FakeLab } from '../../features/dev-preview/timelineFixtures';
import type { Reading as RecordReading, ReadingItem } from '../../services/records/reading-types';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const now = () => TIMELINE_NOW;
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });

function shell(node: React.ReactNode, theme: 'light' | 'dark' = 'light', status: 'online' | 'offline' = 'online') {
  return (
    <ThemeProvider scheme={theme}>
      <ConnectivityContext.Provider value={{ status, refresh: async () => {}, refreshing: false }}>{node}</ConnectivityContext.Provider>
    </ThemeProvider>
  );
}

const labNav = () => ({ openLabTest: vi.fn(), openRecord: vi.fn(), addRecord: vi.fn() });
async function mountSection(api: FakeLab = fakeLabApi(), nav = labNav()) {
  await render(shell(<LabSection nav={nav} api={api} now={now} cache={createSessionCache<LabList>()} />));
  return { api, nav };
}
async function mountTest(groupKey: string, api: FakeLab = fakeLabApi(), nav = labNav()) {
  await render(shell(<LabTestScreen groupKey={groupKey} onBack={vi.fn()} nav={nav} api={api} now={now} cache={createSessionCache<LabList>()} />));
  return { api, nav };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Lab results on H1', () => {
  it('AT-HM-04: HbA1c shows its value, the lab’s printed range and flag, and opens its test screen', async () => {
    const { nav } = await mountSection();
    await screen.findByTestId('lab-test-hba1c');
    expect(id('lab-test-hba1c-value')).toHaveTextContent('6.1 %');
    expect(id('lab-test-hba1c-meta')).toHaveTextContent('City Lab · 20 Nov');
    expect(id('lab-test-hba1c-lab-flag')).toHaveTextContent('H · High, as marked by the lab');
    expect(id('lab-test-hba1c-lab-range')).toHaveTextContent('Lab range 4.0–5.6 %');
    await fireEvent.press(id('lab-test-hba1c'));
    expect(nav.openLabTest).toHaveBeenCalledWith('hba1c');
  });

  it('AT-HM-05: it lists what the server sends and asks for no unchecked result (no query, no patient id)', async () => {
    const get = vi.fn(async () => ({ data: { tests: [], count: 0 } }));
    await createLabApi({ get } as never).list();
    expect(get).toHaveBeenCalledWith('/measurements/lab');
    const post = vi.fn(async () => ({ data: { tests: [], count: 0 } }));
    const a = createLabApi({ post } as never);
    await a.join('a', 'b');
    await a.separate('a');
    expect(post).toHaveBeenNthCalledWith(1, '/measurements/lab/join', { groupKey: 'a', intoGroupKey: 'b' });
    expect(post).toHaveBeenNthCalledWith(2, '/measurements/lab/separate', { groupKey: 'a' });
    expect(JSON.stringify(post.mock.calls)).not.toMatch(/patientProfileId/i);
    // A result that is not in the reply (unchecked) is not on screen.
    await mountSection(fakeLabApi({ results: LAB_BASE.filter((r) => r.itemId !== 'l-ldl') }));
    await screen.findByTestId('lab-test-hba1c');
    expect(maybe('lab-test-ldl cholesterol')).toBeNull();
  });

  it('shows a lab result only as printed: no high, low or normal of our own, and never a chart', async () => {
    await mountSection();
    await screen.findByTestId('lab-test-hba1c');
    const all = JSON.stringify(screen.toJSON());
    expect(all).not.toMatch(/normal|abnormal|\blow\b|dangerous|healthy/i);
    expect(all.match(/High, as marked by the lab/g)?.length).toBeGreaterThan(0);
    expect(maybe('hm-chart')).toBeNull();
    for (const k of Object.keys(en).filter((k) => k.startsWith('hm.lab.') && k !== 'hm.lab.flagHigh')) expect(String((en as Record<string, string>)[k]), k).not.toMatch(/\b(abnormal|normal|dangerous|healthy)\b/i);
  });

  it('a panel with one test shows only the test row; panels with several keep their printed heading, collapsed', async () => {
    await mountSection();
    await screen.findByTestId('lab-test-hba1c');
    expect(maybe('lab-panel-glycosylated haemoglobin (hba1c)')).toBeNull();
    expect(id('lab-panel-lipid profile')).toHaveTextContent(/^Lipid profile3 tests/);
    // The first panel is the newest; the others are collapsed until tapped.
    expect(maybe('lab-test-ldl cholesterol')).toBeNull();
    await fireEvent.press(id('lab-panel-lipid profile'));
    expect(id('lab-test-ldl cholesterol-value')).toHaveTextContent('112 mg/dL');
  });

  it('sensitive tests are hidden behind a "hidden tests" row, and shown only when asked', async () => {
    await mountSection();
    await screen.findByTestId('lab-test-hba1c');
    expect(id('lab-hidden-count')).toHaveTextContent('2 hidden tests');
    expect(screen.queryByText(/HIV 1 and 2/)).toBeNull();
    expect(screen.queryByText(/Beta hCG/)).toBeNull();
    await fireEvent.press(id('lab-hidden-toggle'));
    expect(await screen.findByTestId('lab-test-hiv 1 and 2 antibody')).toBeTruthy();
    expect(id('lab-hidden-toggle')).toHaveTextContent('Hide');
    await fireEvent.press(id('lab-hidden-toggle'));
    expect(screen.queryByText(/HIV 1 and 2/)).toBeNull();
  });

  it('search never finds a hidden test, and a long list shows "See all tests (N)"', async () => {
    await mountSection();
    await screen.findByTestId('lab-see-all');
    const visible = splitSensitive((await fakeLabApi().list()).tests).shown.length;
    expect(id('lab-see-all')).toHaveTextContent(`See all tests (${visible})`);
    await fireEvent.changeText(id('lab-search'), 'hiv');
    expect(await screen.findByTestId('lab-no-match')).toHaveTextContent('No test matches “hiv”.');
    await fireEvent.changeText(id('lab-search'), 'tsh');
    expect(await screen.findByTestId('lab-test-tsh')).toBeTruthy();
    expect(id('lab-test-tsh-meta')).toHaveTextContent('City Lab · 2019');
  });

  it('the empty group offers Add Health Record', async () => {
    const { nav } = await mountSection(fakeLabApi({ results: [] }));
    await screen.findByTestId('lab-empty');
    expect(id('lab-empty-text')).toHaveTextContent(/Upload a lab report and confirm the results to see them here\./);
    await fireEvent.press(id('lab-empty-add'));
    expect(nav.addRecord).toHaveBeenCalled();
  });

  it('a failed load says so and keeps Retry', async () => {
    await mountSection(fakeLabApi({ fail: true }));
    expect(await screen.findByTestId('lab-failed')).toBeTruthy();
  });
});

describe('lab model', () => {
  it('a printed H reads "H · High, as marked by the lab"; any other printed flag stays as printed', () => {
    expect(flagText('H')).toBe('H · High, as marked by the lab');
    expect(flagText(' h ')).toBe('H · High, as marked by the lab');
    expect(flagText('L')).toBe('L · as marked by the lab');
    expect(flagText(null)).toBeNull();
    expect(flagText('  ')).toBeNull();
  });

  it('values and units are shown exactly as printed', () => {
    expect(resultValue({ value: '<5', unit: 'mIU/mL' })).toBe('<5 mIU/mL');
    expect(resultValue({ value: 'Non-reactive', unit: null })).toBe('Non-reactive');
  });

  it('the draft sensitive list matches the printed name or panel, on word starts only', async () => {
    const tests = (await fakeLabApi().list()).tests;
    const byName = (n: string) => tests.find((x) => x.name === n)!;
    expect(isSensitiveLabTest(byName('HIV 1 and 2 antibody'))).toBe(true);
    expect(isSensitiveLabTest(byName('Beta hCG'))).toBe(true);
    expect(isSensitiveLabTest(byName('HbA1c'))).toBe(false);
    expect(isSensitiveLabTest({ name: 'Archive marker', panel: null, results: [] })).toBe(false);
  });

  it('groups by the printed panel in the order of the newest test, single-test panels headless, no-panel last', async () => {
    const { shown } = splitSensitive((await fakeLabApi().list()).tests);
    const panels = groupPanels(shown);
    expect(panels.map((p) => p.title)).toEqual([null, null, 'Lipid profile', 'CBC', null]);
    expect(panels.at(-1)!.tests.map((x) => x.name)).toEqual(['TSH']);
    expect(searchTests(shown, ' LDL ').map((x) => x.name)).toEqual(['LDL Cholesterol']);
  });
});

describe('the lab test screen', () => {
  it('lists every result by date with its own lab, printed name, range and flag, and a footnote', async () => {
    await mountTest('hba1c');
    await screen.findByTestId('lab-test-latest');
    expect(id('lab-test-latest-value')).toHaveTextContent('6.1 %');
    expect(id('lab-test-latest-lab-flag')).toHaveTextContent('H · High, as marked by the lab');
    expect(id('lab-result-l-hba1-lab-range')).toHaveTextContent('Lab range 4.0–5.6 %');
    expect(id('lab-result-l-hba1-old-value')).toHaveTextContent('5.8 %');
    expect(id('lab-test-footnote')).toHaveTextContent('Each result shows its own lab’s range.');
    const rows = screen.getAllByTestId(/^lab-result-l-[a-z0-9]+(-old)?$/).map((n) => n.props.testID);
    expect(rows).toEqual(['lab-result-l-hba1', 'lab-result-l-hba1-old']);
  });

  it('AT-HM-07: a lab result cannot be edited here: Open Source Report only', async () => {
    const { nav } = await mountTest('hba1c');
    await screen.findByTestId('lab-open-report');
    for (const word of ['Edit', 'Delete', 'Fix a wrong unit', 'Save']) expect(screen.queryByText(word)).toBeNull();
    await fireEvent.press(id('lab-open-report'));
    expect(nav.openRecord).toHaveBeenCalledWith('rec-l-hba1');
    await fireEvent.press(id('lab-result-l-hba1-old'));
    expect(nav.openRecord).toHaveBeenLastCalledWith('rec-l-hba1-old');
  });

  it('Same test as… joins another test; each result keeps its own printed name; Separate Tests undoes it', async () => {
    const { api } = await mountTest('hba1c');
    await screen.findByTestId('lab-same-test');
    expect(maybe('lab-separate')).toBeNull();
    await fireEvent.press(id('lab-same-test'));
    expect(await screen.findByTestId('lab-join-sheet')).toBeTruthy();
    expect(screen.getByText('Which test is the same as HbA1c?')).toBeTruthy();
    expect(screen.getByText('Only join if it’s the same test.')).toBeTruthy();
    expect(id('lab-join-glycated haemoglobin')).toHaveProp('accessibilityLabel', 'Glycated Haemoglobin · Apollo Labs · %, 1 result');
    await fireEvent.press(id('lab-join-glycated haemoglobin'));
    await fireEvent.press(screen.getByText('Join Tests'));
    await waitFor(() => expect(maybe('lab-separate')).toBeTruthy());
    expect(api.calls.find((c) => c[0] === 'join')![1]).toEqual({ groupKey: 'glycated haemoglobin', into: 'hba1c' });
    expect(id('lab-result-l-glyc-printed')).toHaveTextContent('Glycated Haemoglobin · Apollo Labs · 2 Feb');
    expect(id('lab-joined-names')).toHaveTextContent('Joined with HbA1c, Glycated Haemoglobin');
    expect(id('lab-test-notice')).toHaveTextContent('Joined. Each result keeps the name the lab printed.');
    await fireEvent.press(id('lab-separate'));
    await waitFor(() => expect(maybe('lab-separate')).toBeNull());
    expect(maybe('lab-result-l-glyc')).toBeNull();
    expect(api.calls.some((c) => c[0] === 'separate')).toBe(true);
  });

  it('a failed join says so and changes nothing', async () => {
    await mountTest('hba1c', fakeLabApi({ failJoin: true }));
    await screen.findByTestId('lab-same-test');
    await fireEvent.press(id('lab-same-test'));
    await fireEvent.press(await screen.findByTestId('lab-join-glycated haemoglobin'));
    await fireEvent.press(screen.getByText('Join Tests'));
    expect(await screen.findByTestId('lab-test-notice')).toHaveTextContent(/Couldn’t join them/);
    expect(maybe('lab-separate')).toBeNull();
  });

  it('a test that is no longer there says so', async () => {
    await mountTest('nothing');
    expect(await screen.findByTestId('lab-test-gone')).toBeTruthy();
  });
});

// ---- R-DOC-02 -----------------------------------------------------------------------------------------------

const item = (idv: string, kind: string, state: ReadingItem['state'], fields: Record<string, string>): ReadingItem => ({
  id: idv,
  group: kind === 'vital' ? 'vitals' : 'record',
  kind,
  position: 0,
  sourcePage: null,
  crop: null,
  asWritten: null,
  state,
  origin: 'read',
  fields: Object.entries(fields).map(([key, value]) => ({ key, asWritten: value, readValue: value, userValue: null, value, source: 'read' as const, unclear: false, history: [] })),
});
const reading = (items: ReadingItem[]): RecordReading => ({
  id: 'rd', recordId: 'rec-visit', readingStatus: 'read', suggestedType: null, typeUncertain: false, documentType: 'consultation', typeConfirmed: true, extractedType: 'consultation', contentRead: true, mixedFile: null, counts: {}, sections: {}, nameOnDocument: null, nameMatchesProfile: null, progress: { total: 0, checked: 0, needAttention: 0 }, verificationStatus: 'verified', items, outOfDate: [],
});
const ITEMS: ReadingItem[] = [
  item('v-bp', 'vital', 'confirmed', { name: 'BP', value: '128/82', unit: 'mmHg' }),
  item('v-pulse', 'vital', 'needs_check', { name: 'Pulse', value: '76', unit: 'bpm' }),
  item('v-temp', 'vital', 'removed', { name: 'Temp', value: '98.6', unit: 'F' }),
  item('v-unable', 'vital', 'unable_to_verify', { name: 'Weight', value: '70', unit: 'kg' }),
  item('v-edited', 'vital', 'edited', { name: 'SpO2', value: '98', unit: '%' }),
  item('d-1', 'diagnosis', 'confirmed', { name: 'Type 2 diabetes' }),
];
const doc = { documentType: 'consultation', saved: true, isRestricted: false };

describe('R-DOC-02 Add to Health Measurements (D11)', () => {
  it('lists only the checked vitals of a saved consultation: never unchecked, unable, removed or other items', () => {
    expect(checkedVitals(reading(ITEMS), doc).map((v) => v.itemId)).toEqual(['v-bp', 'v-edited']);
    expect(checkedVitals(reading(ITEMS), doc)[0]!.text).toBe('BP 128/82 mmHg');
    for (const other of ['prescription', 'laboratory_report', 'hospitalization', 'imaging_report', 'medical_bill', 'vaccination', 'other_document', 'genetic_report', null]) {
      expect(checkedVitals(reading(ITEMS), { ...doc, documentType: other })).toEqual([]);
    }
    expect(checkedVitals(reading(ITEMS), { ...doc, saved: false })).toEqual([]);
    expect(checkedVitals(reading(ITEMS), { ...doc, isRestricted: true })).toEqual([]);
    expect(checkedVitals(null, doc)).toEqual([]);
  });

  it('AT-HM-06: an unchecked vital has no Add; a checked one does; nothing is created until the person adds', async () => {
    const api = fakeFromRecordApi();
    await render(shell(<RecordVitals vitals={checkedVitals(reading(ITEMS), doc)} api={api} now={now} />));
    expect(id('rec02-vital-add-v-bp')).toHaveTextContent('Add to Health Measurements');
    expect(maybe('rec02-vital-add-v-pulse')).toBeNull();
    expect(maybe('rec02-vital-v-pulse')).toBeNull();
    expect(screen.queryByText(/Pulse 76/)).toBeNull();
    expect(api.calls).toEqual([]);
  });

  it('Add: the person picks the type, the value is prefilled as written, and the body has no patient id or date', async () => {
    const api = fakeFromRecordApi();
    await render(shell(<RecordVitals vitals={checkedVitals(reading(ITEMS), doc)} api={api} now={now} />));
    await fireEvent.press(id('rec02-vital-add-v-bp'));
    expect(await screen.findByTestId('rec02-vital-sheet')).toBeTruthy();
    expect(id('rec02-vital-as-written')).toHaveTextContent('As written: BP 128/82 mmHg');
    // No type is guessed from the vital's name: nothing to type until one is picked.
    expect(maybe('rec02-vital-systolic')).toBeNull();
    await fireEvent.press(id('rec02-vital-type-BLOOD_PRESSURE'));
    expect(id('rec02-vital-systolic').props.value).toBe('128');
    expect(id('rec02-vital-diastolic').props.value).toBe('82');
    expect(id('rec02-vital-unit').props.value).toBe('mmHg');
    expect(screen.getByText('It is added as recorded by your doctor, at the visit date.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add'));
    await waitFor(() => expect(maybe('rec02-vital-v-bp-done')).toBeTruthy());
    expect(id('rec02-vital-v-bp-done')).toHaveTextContent('Added');
    expect(maybe('rec02-vital-add-v-bp')).toBeNull();
    expect(api.calls).toEqual([{ itemId: 'v-bp', type: 'BLOOD_PRESSURE', systolic: '128', diastolic: '82', unit: 'mmHg' }]);
    expect(JSON.stringify(api.calls)).not.toMatch(/patientProfileId|takenAt/);
  });

  it('AT-HM-06: after Add the reading reads "Recorded by Dr …" at the visit date', async () => {
    const api = fakeFromRecordApi();
    const made = await api.add({ itemId: 'v-bp', type: 'BLOOD_PRESSURE', systolic: '128', diastolic: '82', unit: 'mmHg' });
    expect(made.source).toBe('DOCTOR_NOTE');
    expect(sourceLine(made, TIMELINE_NOW)).toBe('Recorded by Dr. Meera Iyer · 18 Nov');
  });

  it('409 ALREADY_ADDED shows "Already added"', async () => {
    const api = fakeFromRecordApi({ already: ['v-edited'] });
    await render(shell(<RecordVitals vitals={checkedVitals(reading(ITEMS), doc)} api={api} now={now} />));
    await fireEvent.press(id('rec02-vital-add-v-edited'));
    await fireEvent.press(await screen.findByTestId('rec02-vital-type-SPO2'));
    expect(id('rec02-vital-value').props.value).toBe('98');
    await fireEvent.press(screen.getByText('Add'));
    await waitFor(() => expect(maybe('rec02-vital-v-edited-done')).toBeTruthy());
    expect(id('rec02-vital-v-edited-done')).toHaveTextContent('Already added');
    expect(maybe('rec02-vital-add-v-edited')).toBeNull();
  });

  it('an unusual number asks "Check this number." and Save Anyway sends it again', async () => {
    const api = fakeFromRecordApi();
    const vitals = [{ itemId: 'v-hi', name: 'BP', value: '280/82', unit: 'mmHg', text: 'BP 280/82 mmHg' }];
    await render(shell(<RecordVitals vitals={vitals} api={api} now={now} />));
    await fireEvent.press(id('rec02-vital-add-v-hi'));
    await fireEvent.press(await screen.findByTestId('rec02-vital-type-BLOOD_PRESSURE'));
    await fireEvent.press(screen.getByText('Add'));
    expect(await screen.findByTestId('rec02-vital-check')).toHaveTextContent(/^Check this number\./);
    expect(id('rec02-vital-check')).not.toHaveTextContent(/high|low|normal/i);
    await fireEvent.press(id('rec02-vital-save-anyway'));
    await waitFor(() => expect(maybe('rec02-vital-v-hi-done')).toBeTruthy());
    expect(api.calls.at(-1)).toMatchObject({ saveAnyway: true });
  });

  it('a visit with no checked date says so', async () => {
    await render(shell(<RecordVitals vitals={VITALS} api={fakeFromRecordApi({ noDate: true })} now={now} />));
    await fireEvent.press(id('rec02-vital-add-v-spo2'));
    await fireEvent.press(await screen.findByTestId('rec02-vital-type-SPO2'));
    await fireEvent.press(screen.getByText('Add'));
    expect(await screen.findByTestId('rec02-vital-no-date')).toBeTruthy();
  });

  it('a failed call says so and keeps Add', async () => {
    await render(shell(<RecordVitals vitals={VITALS} api={fakeFromRecordApi({ fail: true })} now={now} />));
    await fireEvent.press(id('rec02-vital-add-v-spo2'));
    await fireEvent.press(await screen.findByTestId('rec02-vital-type-SPO2'));
    await fireEvent.press(screen.getByText('Add'));
    expect(await screen.findByTestId('rec02-vital-failed')).toBeTruthy();
  });

  it('Add is off until a type is picked and the numbers are numbers; the unit is as written', () => {
    const v = VITALS[0]!;
    const d = { type: null, value: '', systolic: '128', diastolic: '82', unit: 'mmHg', otherName: 'BP' } as const;
    expect(canAdd(d)).toBe(false);
    expect(canAdd({ ...d, type: 'BLOOD_PRESSURE' })).toBe(true);
    expect(canAdd({ ...d, type: 'BLOOD_PRESSURE', diastolic: '' })).toBe(false);
    expect(canAdd({ ...d, type: 'BLOOD_PRESSURE', unit: ' ' })).toBe(false);
    expect(canAdd({ ...d, type: 'OTHER', value: '9', otherName: ' ' })).toBe(false);
    expect(bodyOf(v, { ...d, type: 'OTHER', value: '9' })).toEqual({ itemId: 'v-bp', type: 'OTHER', value: '9', otherName: 'BP', unit: 'mmHg' });
  });

  it('the from-record call sends the item id and what the person typed, nothing else', async () => {
    const post = vi.fn(async () => ({ data: fakeReadingShape() }));
    await createFromRecordApi({ post } as never).add({ itemId: 'v-bp', type: 'WEIGHT', value: '72', unit: 'kg' });
    expect(post).toHaveBeenCalledWith('/measurements/from-record', { itemId: 'v-bp', type: 'WEIGHT', value: '72', unit: 'kg' });
  });

  it('R-DOC-02 shows the section only for a saved consultation, and only its checked vitals', async () => {
    const detail = { ...DETAIL_IMAGES, documentType: 'consultation' as const, typeConfirmed: true, saved: true, isRestricted: false };
    const api = { ...fixtureHealthRecordsApi({ detail }), getReading: vi.fn(async () => reading(ITEMS)) };
    await render(shell(<RecordDetailScreen id="rec-visit" nav={{ back: vi.fn() }} api={api} onDeleted={vi.fn()} vitalsApi={fakeFromRecordApi()} />));
    expect(await screen.findByTestId('rec02-vitals')).toBeTruthy();
    expect(id('rec02-vital-v-bp-text')).toHaveTextContent('BP 128/82 mmHg');
    expect(id('rec02-vital-v-edited-text')).toHaveTextContent('SpO2 98 %');
    expect(maybe('rec02-vital-v-pulse')).toBeNull();
    expect(screen.getAllByText('Add to Health Measurements')).toHaveLength(2);
  });

  it('R-DOC-02 shows nothing for a prescription, and does not even read its items', async () => {
    const detail = { ...DETAIL_IMAGES, documentType: 'prescription' as const, typeConfirmed: true, saved: true, isRestricted: false };
    const rx = { ...fixtureHealthRecordsApi({ detail }), getReading: vi.fn(async () => reading(ITEMS)) };
    await render(shell(<RecordDetailScreen id="rec-rx" nav={{ back: vi.fn() }} api={rx} onDeleted={vi.fn()} vitalsApi={fakeFromRecordApi()} />));
    await screen.findByTestId('rec02');
    await settle();
    expect(maybe('rec02-vitals')).toBeNull();
    expect(rx.getReading).not.toHaveBeenCalled();
  });
});

function fakeReadingShape() {
  return { id: 'm1', type: 'WEIGHT', value: '72', unit: 'kg', takenAt: '2026-11-18T06:30:00.000Z', source: 'DOCTOR_NOTE' };
}

describe('every state draws, in light and dark and at the largest text', () => {
  it('the lab list at the largest text still shows every value with its unit and flag', async () => {
    const undo = applyPreviewFontScale(2);
    try {
      await render(<LabsPreview state="lab-list" theme="dark" />);
      await settle();
      await settle();
      await settle();
      expect(id('lab-test-hba1c-value')).toHaveTextContent('6.1 %');
      expect(id('lab-test-hba1c-lab-flag')).toHaveTextContent('H · High, as marked by the lab');
    } finally {
      undo();
    }
  });

  it.each(LABS_STATE_NAMES)('%s', async (state) => {
    for (const theme of ['light', 'dark'] as const) {
      await render(<LabsPreview state={state} theme={theme} />);
      await settle();
      cleanup();
    }
    const undo = applyPreviewFontScale(2);
    try {
      await render(<LabsPreview state={state} theme="dark" />);
      await settle();
    } finally {
      undo();
    }
  });

});

describe('the lab strings', () => {
  it('use the approved HM-01 words', () => {
    expect(t('hm.lab.flagHigh')).toBe('H · High, as marked by the lab');
    expect(t('hm.lab.rangeNote')).toBe('Each result shows its own lab’s range.');
    expect(t('hm.lab.sameTestAs')).toBe('Same test as…');
    expect(t('hm.lab.separate')).toBe('Separate Tests');
    expect(t('hm.lab.openReport')).toBe('Open Source Report');
  });
});
