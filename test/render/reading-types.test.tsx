// Plan v2 Phase 5 T3: the per-type reviews (S-RX-03 v1.1 to v1.8), every type and its states in
// light and dark, then the flows over the stateful fake of the server. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';
import { fakeReadingApi, type FakeOptions, type ReadingScenario } from '../../features/dev-preview/readingFixtures';
import ReadingFlow from '../../features/reading/ReadingFlow';
import { ThemeProvider } from '../../design/theme';
import { ConnectivityContext } from '../../services/network/useConnectivity';

const THEMES = ['light', 'dark'] as const;
const id = (s: string) => screen.getByTestId(s);
// A screen waits on the fake server, a save and the sheet's slide: a loaded CI machine took longer than 3 s
// (kept-restricted-sheet failed twice there). 10 s is only the ceiling; a passing run still returns at once.
const find = (s: string) => screen.findByTestId(s, {}, { timeout: 10000 });
const absent = (s: string) => expect(screen.queryByTestId(s)).toBeNull();
type Node = { children: Array<Node | string> };
const flat = (n: Node | string): string => (typeof n === 'string' ? n : n.children.map(flat).join(''));
/** The words a screen element shows, as one string: a failed match prints a sentence, not a render tree. */
const text = (s: string): string => flat(id(s) as unknown as Node);

afterEach(() => {
  vi.clearAllMocks();
});

// ---- Every type and state, light and dark ---------------------------------------------------------

describe.each(THEMES)('Per-type reviews (%s)', (theme) => {
  const show = (state: string) => render(<LibraryPreview state={state} theme={theme} />);

  it.each([
    ['rd3c-lab', 'check-laboratory_report', 'results-confirm-clear'],
    ['rd3c-lab-no-results', 'check-laboratory_report', 'results-unreadable'],
    ['rd3c-lab-verify', 'check-laboratory_report', 'check-toggle-all'],
    ['rd3c-imaging', 'check-imaging_report', 'group-impression'],
    ['rd3c-imaging-no-impression', 'check-imaging_report', 'group-impression-empty'],
    ['rd3c-consultation', 'check-consultation', 'group-diagnosis'],
    ['rd3c-hospital', 'check-hospitalization', 'group-warning'],
    ['rd3c-vaccination', 'check-vaccination', 'group-doses'],
    ['rd3c-vaccination-no-doses', 'check-vaccination', 'doses-unreadable'],
    ['rd3c-bill', 'check-medical_bill', 'check-bill-note'],
    ['rd3c-bill-unclear-total', 'check-medical_bill', 'item-it-total-unclear'],
    ['rd3c-genetic', 'check-genetic_report', 'check-genetic-note'],
    ['rd3c-genetic-typed', 'check-genetic_report', 'check-genetic-help'],
    ['rd3c-other', 'check-other_document', 'group-extras'],
    ['rd3c-other-unreadable', 'check-other_document', 'check-unreadable'],
    ['rd3b-vaccination', 'reading-suggestion', 'reading-hint'],
  ])('%s shows %s with %s', async (state, root, marker) => {
    await show(state);
    expect(await find(root === 'reading-suggestion' ? root : 'check-screen')).toBeTruthy();
    if (root !== 'reading-suggestion') expect(id(root)).toBeTruthy();
    expect(id(marker)).toBeTruthy();
    expect(screen.queryByText(/confidence|%\s*sure/i)).toBeNull();
  });

  it('the Kept restricted sheet shows its three rows and Done', async () => {
    await show('rd-sheet-kept-restricted');
    expect(await find('kept-restricted-sheet')).toBeTruthy();
    expect(id('kept-restricted-done')).toBeTruthy();
    expect(screen.getByText('Hidden from your records list and search')).toBeTruthy();
    expect(screen.getByText('Opens only with Face ID or your passcode')).toBeTruthy();
    expect(screen.getByText('Left out of sharing, exports and your emergency card')).toBeTruthy();
  });
});

// ---- Flows over the fake server ---------------------------------------------------------------------

function nav() {
  return { back: vi.fn(), goHome: vi.fn(), openRecord: vi.fn(), openReview: vi.fn() };
}

async function mount(scenario: ReadingScenario, opts: FakeOptions = {}, theme: 'light' | 'dark' = 'light') {
  const api = fakeReadingApi(scenario, { confirmed: true, ...opts });
  const n = nav();
  await render(
    <ThemeProvider scheme={theme}>
      <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
        <ReadingFlow id="rec-new" nav={n} api={api} pollMs={3600000} />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
  return { api, nav: n };
}

const press = async (testID: string) => {
  await fireEvent.press(await find(testID));
  await new Promise((r) => setTimeout(r, 0));
};
const called = (api: { calls: string[] }, prefix: string) => api.calls.some((c) => c.startsWith(prefix));
const chip = (itemId: string) => id(`item-${itemId}-chip`).props.accessibilityLabel;

describe.each(THEMES)('Laboratory report (%s)', (theme) => {
  it('shows the lab’s disclaimer, a results progress line and results under the report’s own headings', async () => {
    await mount('lab', {}, theme);
    expect(await find('check-screen')).toBeTruthy();
    expect(screen.getByText('Check your results')).toBeTruthy();
    expect(text('check-disclaimer')).toBe('These are your lab’s results and ranges. Ayoreni doesn’t interpret them.');
    expect(text('check-progress')).toMatch(/^0 of 6 results checked · 1 needs attention$/);
    expect(text('results-section-0-title')).toBe('Lipid Profile · 3 results');
    expect(text('results-section-1-title')).toBe('Blood Count · 3 results');
    expect(text('item-it-res-1-value')).toBe('250 mg/dL');
    expect(text('item-it-res-1-range')).toBe('Range < 200');
  });

  it('a flag appears only when the report printed one, worded as printed and "from the lab"; none is ever invented', async () => {
    await mount('lab', {}, theme);
    await find('check-screen');
    expect(id('item-it-res-2-flag')).toHaveProp('accessibilityLabel', 'H · from the lab');
    expect(id('item-it-res-5-flag')).toHaveProp('accessibilityLabel', 'HH · from the lab');
    // 250 against "< 200" with no printed flag: the app says nothing of its own.
    absent('item-it-res-1-flag');
    absent('item-it-res-4-flag');
  });

  it('a critical note, a previous printed value and an unclear result are each marked in words', async () => {
    await mount('lab', {}, theme);
    await find('check-screen');
    expect(text('item-it-res-5-critical')).toBeTruthy();
    expect(screen.getByText('Marked critical by the lab')).toBeTruthy();
    expect(text('item-it-res-6-previous')).toBe('Previous (printed): 7.8 %');
    expect(id('item-it-res-3-unclear')).toBeTruthy();
    expect(id('item-it-res-3-chip')).toHaveProp('accessibilityLabel', 'Needs attention');
    expect(text('item-it-res-3-value')).toBe('—');
  });

  it('Confirm 3 Clear Results confirms only the clear ones; flagged, critical and unclear results stay unchecked', async () => {
    const { api } = await mount('lab', {}, theme);
    expect(await find('results-confirm-clear')).toHaveProp('accessibilityLabel', 'Confirm 3 Clear Results');
    expect(await find('results-flagged-note')).toBeTruthy();
    await press('results-confirm-clear');
    await waitFor(() => expect(called(api, 'confirmGroup:results')).toBe(true));
    await waitFor(() => expect(chip('it-res-1')).toBe('Confirmed'));
    expect(chip('it-res-4')).toBe('Confirmed');
    expect(chip('it-res-2')).not.toBe('Confirmed');
    expect(chip('it-res-5')).not.toBe('Confirmed');
    expect(id('results-flagged-note')).toBeTruthy();
    expect(id('item-it-res-3-chip')).toHaveProp('accessibilityLabel', 'Needs attention');
    expect(text('check-progress')).toMatch(/^3 of 6 results checked · 1 needs attention$/);
    absent('results-confirm-clear');
  });

  it('narrative and table blocks keep the lab’s words and confirm as text, or can be marked Unable to Verify', async () => {
    const { api } = await mount('lab', {}, theme);
    expect(await find('item-it-nar-1-title')).toBeTruthy();
    expect(text('item-it-nar-1-title')).toBe('“Synthetic comment as printed by the lab.”');
    expect(text('item-it-tab-1-title')).toMatch(/Testbug/);
    await press('item-it-nar-1-confirm');
    await waitFor(() => expect(called(api, 'confirmItem:it-nar-1')).toBe(true));
    await press('item-it-tab-1-unable');
    await waitFor(() => expect(called(api, 'unableItem:it-tab-1')).toBe(true));
    await waitFor(() => expect(chip('it-tab-1')).toBe('Unable to Verify'));
  });

  it('a result opens its sheet with the previous value, which can be added as a separate result only with its own date', async () => {
    const { api } = await mount('lab', {}, theme);
    await fireEvent.press(await find('item-it-res-6'));
    expect(await find('item-sheet')).toBeTruthy();
    expect(id('item-sheet-add-previous')).toBeTruthy();
    await press('item-sheet-add-previous');
    expect(await find('add-sheet')).toBeTruthy();
    expect(id('add-field-testName-input').props.value).toBe('Test HbA1c');
    expect(id('add-field-result-input').props.value).toBe('7.8 %');
    // Its own date is required: nothing is copied from the other result.
    expect(id('add-sheet-save')).toBeDisabled();
    expect(id('add-sheet-need')).toBeTruthy();
    await fireEvent.changeText(id('add-field-testDate-input'), '2026-05-01');
    await waitFor(() => expect(id('add-sheet-save')).not.toBeDisabled());
    await fireEvent.press(id('add-sheet-save'));
    await waitFor(() => expect(called(api, 'addItem:results:result')).toBe(true));
    await waitFor(() => absent('add-sheet'));
    expect(chip('it-added-10')).toBe('Added by you');
  });

  it('"Add a result we missed" adds under its section, and only when the test name is filled in', async () => {
    const { api } = await mount('lab', {}, theme);
    await press('group-results-add-0');
    expect(await find('add-sheet')).toBeTruthy();
    await fireEvent.press(id('add-sheet-save'));
    expect(called(api, 'addItem')).toBe(false);
    await fireEvent.changeText(id('add-field-testName-input'), 'Testmarker Z');
    await fireEvent.press(id('add-sheet-save'));
    await waitFor(() => expect(called(api, 'addItem:results:result')).toBe(true));
  });

  it('the critical note is shown verbatim in the result sheet with the lab’s own line, and no alert is raised', async () => {
    await mount('lab', {}, theme);
    await fireEvent.press(await find('item-it-res-5'));
    expect(await find('item-sheet-critical')).toBeTruthy();
    expect(screen.getByText('The lab marked this result as critical. Contact your doctor if you haven’t already.')).toBeTruthy();
    expect(screen.getByText('Call the lab at once')).toBeTruthy();
  });

  it('a results section that could not be read is never called "no results"; the person can mark it Unable to Verify', async () => {
    const { api } = await mount('labNoResults', {}, theme);
    expect(await find('results-unreadable')).toBeTruthy();
    expect(screen.queryByText(/no results/i)).toBeNull();
    await press('results-unable-btn');
    await waitFor(() => expect(called(api, 'decideSection:results:unable')).toBe(true));
    expect(await find('results-unable')).toBeTruthy();
  });

  it('with some results unchecked, Save Record asks first and counts results (Sheet P)', async () => {
    await mount('lab', {}, theme);
    await press('check-save');
    expect(await find('pending-sheet')).toBeTruthy();
    expect(text('pending-sheet-body')).toBe('Nothing is checked yet. You can save now and finish later.');
    await press('pending-keep');
  });

  it('Continue Verification shows only what is outstanding and nothing the person already checked', async () => {
    const api = fakeReadingApi('lab', { saved: true });
    for (const n of [1, 2, 4, 5, 6]) await api.confirmItem('rec-new', `it-res-${n}`);
    const n = nav();
    await render(
      <ThemeProvider scheme={theme}>
        <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
          <ReadingFlow id="rec-new" nav={n} api={api} pollMs={3600000} />
        </ConnectivityContext.Provider>
      </ThemeProvider>,
    );
    expect(await find('item-it-res-3')).toBeTruthy();
    absent('item-it-res-1');
    absent('results-confirm-clear');
    await press('check-toggle-all');
    expect(await find('item-it-res-1')).toBeTruthy();
  });
});

describe.each(THEMES)('Imaging report (%s)', (theme) => {
  it('shows the Impression first with its label, Findings folded, and the disclaimer', async () => {
    await mount('imaging', {}, theme);
    expect(await find('check-screen')).toBeTruthy();
    expect(screen.getByText('Check your report')).toBeTruthy();
    expect(text('check-disclaimer')).toBe('This is your report as written. Ayoreni doesn’t interpret it.');
    expect(text('item-it-imp-title')).toBe('“Synthetic impression text as written by the reporting doctor.”');
    expect(text('group-impression-note')).toBe('As written by the reporting doctor');
    expect(text('item-it-imp-caption')).toBe('Written by Dr. Test Iyer · 19 Nov 2026');
    expect(id('group-findings-fold')).toBeTruthy();
    absent('item-it-fin-1');
    expect(text('item-it-rec-title')).toBe('“Follow-up MRI in 6 months”');
  });

  it('Findings expand to the verbatim text, which is optional to confirm', async () => {
    await mount('imaging', {}, theme);
    await fireEvent.press(await find('group-findings-fold-header'));
    expect(await find('item-it-fin-1-title')).toBeTruthy();
    expect(text('item-it-fin-1-title')).toBe('“Synthetic findings paragraph one.”');
  });

  it('Confirm Text on the impression confirms it; the recommendation can be marked Unable to Verify', async () => {
    const { api } = await mount('imaging', {}, theme);
    await press('item-it-imp-confirm');
    await waitFor(() => expect(called(api, 'confirmItem:it-imp')).toBe(true));
    await waitFor(() => expect(chip('it-imp')).toBe('Confirmed'));
    await press('item-it-rec-unable');
    await waitFor(() => expect(chip('it-rec')).toBe('Unable to Verify'));
  });

  it('no impression on the report: says so, offers There Is One, and calls nothing guessed', async () => {
    const { api } = await mount('imagingNoImpression', {}, theme);
    expect(await find('group-impression-empty')).toBeTruthy();
    expect(screen.getByText('No impression on this report')).toBeTruthy();
    await press('group-impression-there-is');
    expect(await find('add-sheet')).toBeTruthy();
    await fireEvent.changeText(id('add-field-text-input'), 'Synthetic impression typed by the person');
    await fireEvent.press(id('add-sheet-save'));
    await waitFor(() => expect(called(api, 'addItem:content:impression')).toBe(true));
  });

  it('no impression: "That’s right" sends the decision for the impression kind and closes the check (T05-03)', async () => {
    const { api } = await mount('imagingNoImpression', {}, theme);
    expect(await find('group-impression-empty')).toBeTruthy();
    expect(text('group-impression-to-check')).toBe('Impression still to check');
    await press('group-impression-none-right');
    await waitFor(() => expect(called(api, 'decideSection:content:none:impression')).toBe(true));
    await waitFor(() => expect(screen.getByText('You confirmed there is no impression')).toBeTruthy());
    absent('group-impression-none-right');
    absent('group-impression-to-check');
  });

  it('the review offers nothing after saving that this phase cannot do: no plan, link or condition step', async () => {
    const { api } = await mount('imaging', {}, theme);
    await press('check-save');
    await press('pending-save-later');
    expect(await find('summary')).toBeTruthy();
    expect(screen.queryByText(/add to my plan|link|condition/i)).toBeNull();
    expect(api.calls.every((c) => !/plan|task|remind|measurement/i.test(c))).toBe(true);
  });
});

describe.each(THEMES)('Consultation (%s)', (theme) => {
  it('shows the groups in order, diagnoses as written, labelled by the doctor, with the prescription’s medicine cards', async () => {
    await mount('consultation', {}, theme);
    expect(await find('check-screen')).toBeTruthy();
    expect(screen.getByText('Check your visit notes')).toBeTruthy();
    expect(text('check-disclaimer')).toBe('These are your doctor’s notes as written. Ayoreni doesn’t interpret them.');
    const order = ['group-diagnosis', 'group-medicines', 'group-tests_followups', 'group-vitals', 'group-notes-fold'];
    for (const g of order) expect(id(g)).toBeTruthy();
    // Abbreviations stay as written; nothing is expanded and no condition is created.
    expect(text('item-it-dx-1-title')).toBe('k/c/o HTN');
    expect(text('item-it-dx-1-caption')).toBe('Written by Dr. Test Rao · 18 Nov 2026');
    expect(screen.queryByText(/hypertension|high blood pressure/i)).toBeNull();
    expect(text('item-it-med-1-title')).toBe('Testmed A');
    expect(text('item-it-med-2-subtitle')).toMatch(/Strength unclear/);
    expect(text('item-it-vit-1-title')).toBe('BP');
    expect(text('item-it-vit-1-subtitle')).toBe('150/90');
  });

  it('an unreadable diagnosis is flagged, never guessed; follow-up and referral keep their words', async () => {
    await mount('consultation', {}, theme);
    expect(await find('item-it-dx-2-chip')).toHaveProp('accessibilityLabel', 'Needs attention');
    expect(text('item-it-dx-2-title')).toBe('T2D?');
    expect(text('item-it-ref-1-title')).toBe('Refer to testology for evaluation');
    expect(text('item-it-fu-1-title')).toBe('Review in 4 weeks');
  });

  it('notes are folded and open to the doctor’s words on demand', async () => {
    await mount('consultation', {}, theme);
    await find('check-screen');
    absent('item-it-note-1');
    await fireEvent.press(id('group-notes-fold-header'));
    expect(await find('item-it-note-1-title')).toBeTruthy();
    expect(text('item-it-note-1-title')).toBe('“Synthetic complaint as written.”');
  });

  it('saving shows the medicines as saved with the record, nothing started', async () => {
    const { api } = await mount('consultation', {}, theme);
    for (const i of ['it-med-1', 'it-dx-1', 'it-vit-1']) await api.confirmItem('rec-new', i);
    await press('check-save');
    await press('pending-save-later');
    expect(await find('summary-medicines')).toBeTruthy();
    expect(screen.getAllByText('Saved with this record').length).toBeGreaterThan(0);
    expect(screen.getByText('Vitals written by the doctor')).toBeTruthy();
    expect(api.calls.every((c) => !/remind|schedule|course|dose|measure/i.test(c))).toBe(true);
  });
});

describe.each(THEMES)('Hospital summary (%s)', (theme) => {
  it('shows stay details, diagnoses with Final as written, procedures, medicines, changes, allergies, follow-ups and warning signs', async () => {
    await mount('hospital', {}, theme);
    expect(await find('check-screen')).toBeTruthy();
    expect(screen.getByText('Check your hospital summary')).toBeTruthy();
    expect(text('check-disclaimer')).toBe('This is your hospital’s summary as written. Ayoreni doesn’t interpret it.');
    expect(text('item-it-hdx-1-title')).toBe('Testitis');
    expect(text('item-it-hdx-1-subtitle')).toBe('Final');
    expect(text('item-it-hdx-1-caption')).toBe('Written by Testville Hospital · 7 Nov 2026');
    expect(text('item-it-proc-1-subtitle')).toBe('5 Nov 2026 · Dr. Test Rao');
    expect(text('item-it-alg-1-title')).toBe('Allergic to Testcillin — rash');
    expect(text('group-medicine_changes-note')).toBe('These change your current medicines. Nothing is changed yet; you’ll decide later.');
    expect(text('item-it-chg-1-title')).toBe('Stop Testmed C');
  });

  it('warning signs are the hospital’s words in their own card, with no alert from the app', async () => {
    await mount('hospital', {}, theme);
    expect(await find('group-warning')).toBeTruthy();
    expect(screen.getByText('Warning signs, as written by the hospital')).toBeTruthy();
    expect(text('item-it-warn-1-title')).toBe('“Come back immediately if fever or bleeding.”');
  });

  it('notes (course, implant) are folded; a medicine change is confirmed one by one, never in a group', async () => {
    const { api } = await mount('hospital', {}, theme);
    await find('check-screen');
    absent('item-it-course-1');
    await fireEvent.press(id('group-notes-fold-header'));
    expect(await find('item-it-impl-1-title')).toBeTruthy();
    await fireEvent.press(id('item-it-chg-1'));
    await press('item-sheet-confirm');
    await waitFor(() => expect(called(api, 'confirmItem:it-chg-1')).toBe(true));
    expect(called(api, 'confirmGroup:medicine_changes')).toBe(false);
  });
});

describe.each(THEMES)('Vaccination record (%s)', (theme) => {
  it('shows doses oldest first, with the dose label, brand and batch as written', async () => {
    await mount('vaccination', {}, theme);
    expect(await find('check-screen')).toBeTruthy();
    expect(screen.getByText('Check your vaccination record')).toBeTruthy();
    expect(text('check-disclaimer')).toBe('This is your vaccination record as written. Ayoreni doesn’t check it against any schedule.');
    expect(text('check-progress')).toMatch(/^0 of 4 doses checked · 1 needs attention$/);
    expect(text('item-it-dose-1-title')).toBe('Testvax');
    expect(text('item-it-dose-1-date')).toBe('14 Jun 2021');
    expect(text('item-it-dose-1-detail')).toBe('Testbrand · TB-77');
    expect(text('item-it-dose-2-date')).toBe('Mar 2019');
  });

  it('flags "Date not written" and "Unclear" with icon and word, and shows no schedule wording', async () => {
    await mount('vaccination', {}, theme);
    await find('check-screen');
    expect(id('item-it-dose-3-flag-dateNotWritten')).toBeTruthy();
    expect(id('item-it-dose-4-flag-unclear')).toBeTruthy();
    expect(screen.getByText('Date not written')).toBeTruthy();
    expect(screen.queryByText(/up to date|overdue|due soon|fully vaccinated|on schedule/i)).toBeNull();
    expect(screen.queryByText(/Next dose due 12 Jan 2027/)).toBeTruthy();
  });

  it('the certificate ID is masked until Show', async () => {
    await mount('vaccination', {}, theme);
    await find('check-screen');
    expect(text('check-details-referenceId-value')).toBe('•••• 7890');
    expect(screen.queryByText('1234567890')).toBeNull();
    await fireEvent.press(id('check-details-referenceId-show'));
    expect(text('check-details-referenceId-value')).toBe('1234567890');
    await fireEvent.press(id('check-details-referenceId-show'));
    expect(text('check-details-referenceId-value')).toBe('•••• 7890');
  });

  it('a dose with no date cannot be confirmed from the card without opening it; its sheet offers Not on the document', async () => {
    const { api } = await mount('vaccination', {}, theme);
    await fireEvent.press(await find('item-it-dose-4'));
    expect(await find('item-sheet')).toBeTruthy();
    expect(id('item-sheet-confirm')).toBeDisabled();
    expect(called(api, 'confirmItem')).toBe(false);
    await press('item-sheet-unable');
    await waitFor(() => expect(chip('it-dose-4')).toBe('Unable to Verify'));
  });

  it('no doses read: asks, never claims "no doses" for an unreadable section, and Save is open until answered', async () => {
    const { api } = await mount('vaccinationNoDoses', {}, theme);
    expect(await find('doses-unreadable')).toBeTruthy();
    expect(screen.queryByText(/no doses on this record/i)).toBeNull();
    await press('check-save');
    expect(await find('pending-sheet')).toBeTruthy();
    expect(id('pending-section-doses')).toBeTruthy();
    await press('pending-keep');
    await press('doses-add-by-hand');
    expect(await find('add-sheet')).toBeTruthy();
    expect(called(api, 'saveRecord')).toBe(false);
  });
});

describe.each(THEMES)('Medical bill (%s)', (theme) => {
  it('states what a bill is, shows the total as printed, other amounts and the payment as a word', async () => {
    await mount('bill', {}, theme);
    expect(await find('check-screen')).toBeTruthy();
    expect(screen.getByText('Check your bill')).toBeTruthy();
    expect(text('check-disclaimer')).toBe('This is a bill as written. It shows charges, not the care you received.');
    expect(text('check-bill-note')).toBeTruthy();
    expect(text('item-it-total-amount')).toBe('₹1,23,450.00');
    expect(text('item-it-paid-amount')).toBe('₹1,00,000.00');
    expect(text('item-it-pay-title')).toBe('UPI');
    // No calculated figure and no medicine action anywhere.
    expect(screen.queryByText(/remaining|difference|add to medicines|track/i)).toBeNull();
  });

  it('the total has its own Confirm; confirming it checks only the total', async () => {
    const { api } = await mount('bill', {}, theme);
    await press('item-it-total-confirm');
    await waitFor(() => expect(called(api, 'confirmItem:it-total')).toBe(true));
    await waitFor(() => expect(chip('it-total')).toBe('Confirmed'));
    absent('item-it-total-confirm');
  });

  it('shows five lines, then Show All; one Confirm All Lines checks every clear line; batch and expiry are small text', async () => {
    const { api } = await mount('bill', {}, theme);
    await find('check-screen');
    expect(id('item-it-line-5')).toBeTruthy();
    absent('item-it-line-6');
    expect(id('lines-show-all')).toHaveProp('accessibilityLabel', 'Show All 7 Lines');
    await press('lines-show-all');
    expect(await find('item-it-line-6')).toBeTruthy();
    expect(text('item-it-line-6-detail')).toBe('Qty 1 · Batch TB-9 · Expiry 2027-05');
    await press('lines-confirm-all');
    await waitFor(() => expect(called(api, 'confirmGroup:lines')).toBe(true));
    await waitFor(() => expect(chip('it-line-7')).toBe('Confirmed'));
    absent('lines-confirm-all');
  });

  it('an unclear total shows "[unclear]" and cannot be confirmed from the card; it opens the sheet instead', async () => {
    const { api } = await mount('billUnclearTotal', {}, theme);
    expect(await find('item-it-total-amount')).toBeTruthy();
    expect(text('item-it-total-amount')).toBe('[unclear]');
    expect(id('item-it-total-unclear')).toBeTruthy();
    await press('item-it-total-confirm');
    expect(await find('item-sheet')).toBeTruthy();
    expect(called(api, 'confirmItem')).toBe(false);
    expect(id('item-sheet-confirm')).toBeDisabled();
  });

  it('a card or UPI id in a payment mode is never shown', async () => {
    const api = fakeReadingApi('bill', { confirmed: true });
    const reading = (await api.getReading('rec-new'))!;
    await api.editItem('rec-new', 'it-pay', { text: 'Card 4111 1111 1111 1111' });
    const n = nav();
    await render(
      <ThemeProvider scheme={theme}>
        <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>
          <ReadingFlow id="rec-new" nav={n} api={api} pollMs={3600000} />
        </ConnectivityContext.Provider>
      </ThemeProvider>,
    );
    expect(await find('item-it-pay-title')).toBeTruthy();
    expect(text('item-it-pay-title')).toBe('Not shown');
    expect(screen.queryByText(/4111/)).toBeNull();
    expect(reading.items.length).toBeGreaterThan(0);
  });

  it('saving a bill offers no medicines step and starts nothing', async () => {
    const { api } = await mount('bill', {}, theme);
    await press('check-save');
    await press('pending-save-later');
    expect(await find('summary')).toBeTruthy();
    absent('summary-medicines');
    absent('summary-meds-none');
    expect(api.calls.every((c) => !/remind|schedule|course|dose/i.test(c))).toBe(true);
  });
});

describe.each(THEMES)('Genetic report, restricted (%s)', (theme) => {
  it('shows the restricted notice, no content, no add rows and the fixed help lines', async () => {
    await mount('genetic', {}, theme);
    expect(await find('check-screen')).toBeTruthy();
    expect(screen.getByText('Check your report details')).toBeTruthy();
    expect(text('check-disclaimer')).toBe('Ayoreni doesn’t read or explain the results. Only the details below are saved.');
    expect(screen.getByText('This is a genetic report.')).toBeTruthy();
    expect(text('check-genetic-stays')).toBe('Results stay only in your original report.');
    expect(text('check-genetic-help')).toBe('If you have questions about this report, ask the doctor or counsellor who ordered it.');
    expect(screen.queryByTestId(/^group-/)).toBeNull();
    expect(screen.queryByText(/result(s)? found|findings|variant/i)).toBeNull();
    expect(id('check-save')).toHaveProp('accessibilityLabel', 'Save Restricted Record');
  });

  it('the details are typed by the person: Confirm Details waits until they are filled in', async () => {
    const { api } = await mount('genetic', {}, theme);
    expect(await find('check-details-confirm')).toBeDisabled();
    expect(id('check-details-need')).toBeTruthy();
    await fireEvent.press(id('check-details-nameOnDocument'));
    expect(await find('item-sheet')).toBeTruthy();
    for (const [key, value] of [['nameOnDocument', 'Asha Test'], ['reportDate', '2026-11-18'], ['laboratory', 'Testgen Lab'], ['testName', 'Test panel']] as const) {
      await press(`field-${key}-open`);
      await fireEvent.changeText(await find(`field-${key}-edit`), value);
    }
    await press('item-sheet-confirm');
    await waitFor(() => expect(called(api, 'confirmItem:it-details')).toBe(true));
    await waitFor(() => expect(id('check-details-chip')).toHaveProp('accessibilityLabel', 'Edited'));
  }, 30000);

  it('saving a verified restricted record shows Kept restricted, then a summary that names nothing', async () => {
    const { api } = await mount('geneticTyped', {}, theme);
    await press('check-details-confirm');
    await waitFor(() => expect(called(api, 'confirmGroup:details')).toBe(true));
    // Save stays disabled until the confirmed details come back and the "blocked" hint clears. Pressing it
    // before that is a no-op, which is what made this test flaky on slow CI runners (since P9).
    await waitFor(() => absent('check-save-blocked'), { timeout: 10000 });
    await press('check-save');
    // The save is asked of the server first; the sheet only opens once it has answered.
    await waitFor(() => expect(called(api, 'saveRecord')).toBe(true), { timeout: 10000 });
    expect(await find('kept-restricted-sheet')).toBeTruthy();
    expect(screen.queryByText(/Test panel|Testgen/)).toBeNull();
    await press('kept-restricted-done');
    await waitFor(() => absent('kept-restricted-sheet'), { timeout: 10000 });
    expect(id('summary')).toBeTruthy();
    expect(screen.getByText('Restricted record saved')).toBeTruthy();
    expect(screen.getByText('Saved to Records · restricted')).toBeTruthy();
    expect(screen.getByText('Details verified')).toBeTruthy();
    expect(screen.queryByText(/Test panel|Testgen|18 Nov/)).toBeNull();
    expect(api.snapshot().record.saved).toBe(true);
  }, 30000);

  it('Sheet P for unchecked details counts details and names no test', async () => {
    await mount('geneticTyped', {}, theme);
    await press('check-save');
    expect(await find('pending-sheet')).toBeTruthy();
    expect(within(id('pending-sheet')).queryByText(/Test panel|Testgen/)).toBeNull();
    expect(id('pending-line-it-details')).toBeTruthy();
  });
});

describe.each(THEMES)('Other document (%s)', (theme) => {
  it('shows details, the document’s own lines in quotes, reference numbers masked, and the text folded', async () => {
    await mount('other', {}, theme);
    expect(await find('check-screen')).toBeTruthy();
    expect(screen.getByText('Check your document')).toBeTruthy();
    expect(text('check-disclaimer')).toBe('This document is kept as written. Ayoreni doesn’t act on what it says.');
    expect(text('check-details-title-value')).toBe('Medical certificate');
    expect(text('check-details-referenceNumber-value')).toBe('••••');
    expect(text('item-it-ex-1-subtitle')).toBe('“from 24 to 28 Nov 2026”');
    expect(text('item-it-ex-2-title')).toBe('Blood group');
    expect(text('item-it-ex-2-subtitle')).toBe('“B+”');
    absent('item-it-content-1');
    await fireEvent.press(id('group-content-fold-header'));
    expect(await find('item-it-content-1-title')).toBeTruthy();
    expect(text('group-content-note')).toBe('Kept as text. Nothing here is added to your medicines or results.');
  });

  it('an unreadable document: a notice, only a title and an optional date, nothing pre-filled, Save held back until it is named', async () => {
    const { api } = await mount('otherUnreadable', {}, theme);
    expect(await find('check-unreadable')).toBeTruthy();
    expect(screen.getByText('Ayoreni couldn’t read this document. You can still keep it. Give it a name so you can find it later.')).toBeTruthy();
    expect(id('check-details-title')).toBeTruthy();
    expect(id('check-details-documentDate')).toBeTruthy();
    absent('check-details-issuer');
    absent('group-extras');
    expect(id('check-save')).toBeDisabled();
    expect(text('check-save-blocked')).toBe('Add a name to save');
    // Give it a name from the one title field.
    await fireEvent.press(id('check-details-title'));
    await press('field-title-open');
    await fireEvent.changeText(await find('field-title-edit'), 'Old clinic letter');
    await press('item-sheet-confirm');
    await waitFor(() => expect(called(api, 'confirmItem:it-details')).toBe(true));
    await waitFor(() => expect(id('check-save')).not.toBeDisabled());
    absent('check-save-blocked');
    await press('check-save');
    await waitFor(() => expect(api.snapshot().record.saved).toBe(true));
    expect(await find('summary')).toBeTruthy();
  });

  it('Save as Other from a document that could not be read lands in the unreadable variant', async () => {
    await mount('unreadableFile', { confirmed: false });
    expect(await find('reading-cant-tell')).toBeTruthy();
    await press('type-other_document');
    expect(await find('check-unreadable')).toBeTruthy();
  });
});

describe('Type changes keep their own review', () => {
  it.each([
    ['laboratory_report', 'check-laboratory_report'],
    ['imaging_report', 'check-imaging_report'],
    ['consultation', 'check-consultation'],
    ['hospitalization', 'check-hospitalization'],
    ['vaccination', 'check-vaccination'],
    ['medical_bill', 'check-medical_bill'],
    ['genetic_report', 'check-genetic_report'],
    ['other_document', 'check-other_document'],
  ])('confirming %s opens %s', async (type, root) => {
    const { api } = await mount('cantTell', { confirmed: false });
    await press(`type-${type}`);
    await waitFor(() => expect(called(api, `confirmType:${type}`)).toBe(true));
    expect(await find(root)).toBeTruthy();
    expect(JSON.stringify(api.calls)).not.toMatch(/patientProfileId/);
  });

  it('a genetic suggestion still asks "Keep restricted?" when the type is changed away', async () => {
    await mount('genetic', { confirmed: true });
    await press('check-change-type');
    await press('sheet-type-laboratory_report');
    expect(await find('restricted-sheet')).toBeTruthy();
  });
});
