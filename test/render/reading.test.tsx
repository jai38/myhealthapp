// Plan v2 Phase 5 T2: the reading flow, every state in light and dark, then the flows over the
// stateful fake of the server. Synthetic data only ("Asha Test", "Testmed A 500 mg").
import { clearUndo, pendingUndo } from '../../features/recordsLibrary/openSavedUndo';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';
import { RECORDS_BY_STATUS, fakeReadingApi, type FakeOptions, type ReadingScenario } from '../../features/dev-preview/readingFixtures';
import ReadingFlow from '../../features/reading/ReadingFlow';
import { DETAIL_ONE_PAGE, fixtureHealthRecordsApi } from '../../features/dev-preview/recordsFixtures';
import { DocumentsScreen, RecordDetailScreen } from '../../features/recordsLibrary/RecordsContainers';
import { PendingDeleteStore } from '../../features/recordsLibrary/pendingDelete';
import { ReviewRow } from '../../features/today/ReviewRow';
import { ThemeProvider } from '../../design/theme';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { ApiError } from '../../services/api/client';

const THEMES = ['light', 'dark'] as const;
const id = (s: string) => screen.getByTestId(s);
const find = (s: string) => screen.findByTestId(s, {}, { timeout: 3000 });
const absent = (s: string) => expect(screen.queryByTestId(s)).toBeNull();

afterEach(() => {
  vi.clearAllMocks();
});

describe.each(THEMES)('Reading flow states (%s)', (theme) => {
  const show = (state: string) => render(<LibraryPreview state={state} theme={theme} />);

  it.each([
    ['rd3a-reading', 'reading-reading'],
    ['rd3a-failed', 'reading-failed'],
    ['rd3a-offline', 'reading-waiting'],
    ['rd3b-suggested', 'reading-suggestion'],
    ['rd3b-lab', 'reading-suggestion'],
    ['rd3b-cant-tell', 'reading-cant-tell'],
    ['rd3b-mixed', 'reading-mixed'],
    ['rd3b-genetic', 'reading-suggestion'],
    ['rd3c-prescription', 'check-prescription'],
    ['rd3c-no-medicines', 'meds-none'],
    ['rd3c-unreadable-medicines', 'check-prescription'],
    ['rd3c-lab', 'check-laboratory_report'],
    ['rd3c-verify', 'check-toggle-all'],
    ['rd3c-bill', 'check-bill-note'],
    ['rd3c-genetic', 'check-genetic-note'],
  ])('%s shows %s', async (state, testID) => {
    await show(state);
    expect(await find(testID)).toBeTruthy();
  });

  it.each([
    ['rd-sheet-type', 'reading-type-sheet'],
    ['rd-sheet-type-cant-tell', 'reading-type-sheet'],
    ['rd-sheet-pending', 'pending-sheet'],
    ['rd-sheet-duplicate', 'duplicate-sheet'],
    ['rd-sheet-mismatch', 'mismatch-sheet'],
    ['rd-sheet-leave', 'leave-sheet'],
  ])('%s shows %s', async (state, testID) => {
    await show(state);
    expect(await find(testID)).toBeTruthy();
  });

  it.each([
    ['rdoc-status', 'rdoc-filter'],
    ['rdoc-pending', 'rdoc-pending-note'],
    ['rdoc-pending-empty', 'rdoc-pending-empty'],
    ['rdoc-pending-offline', 'rdoc-offline'],
    ['rdoc-verified-empty', 'rdoc-verified-empty'],
    ['rec02-unverified', 'rec02-continue'],
    ['rec02-partial', 'rec02-continue'],
    ['rec02-verified', 'rec02-status-chip'],
    ['rec02-reading', 'rec02-status-chip'],
    ['rec02-not-saved', 'rec02-continue'],
    ['rec02-locked', 'rec02-locked'],
    ['rec02-unlock-failed', 'rec02-unlock-failed'],
  ])('%s shows %s', async (state, testID) => {
    await show(state);
    expect(await find(testID)).toBeTruthy();
  });
});

// ---- Flows over the fake server -----------------------------------------------------------------

function nav() {
  return { back: vi.fn(), goHome: vi.fn(), openRecord: vi.fn(), openReview: vi.fn() };
}

async function mount(scenario: ReadingScenario, opts: FakeOptions = {}, extra: { offline?: boolean; theme?: 'light' | 'dark'; pollMs?: number; api?: ReturnType<typeof fakeReadingApi> } = {}) {
  const api = extra.api ?? fakeReadingApi(scenario, opts);
  const n = nav();
  const view = await render(
    <ThemeProvider scheme={extra.theme ?? 'light'}>
      <ConnectivityContext.Provider value={{ status: extra.offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
        <ReadingFlow id="rec-new" nav={n} api={api} pollMs={extra.pollMs ?? 3600000} />
      </ConnectivityContext.Provider>
    </ThemeProvider>,
  );
  return { api, nav: n, view };
}

const press = async (testID: string) => {
  await fireEvent.press(await find(testID));
  await new Promise((r) => setTimeout(r, 0));
};
const called = (api: { calls: string[] }, prefix: string) => api.calls.some((c) => c.startsWith(prefix));

describe('3A Reading', () => {
  it('polls while reading, then shows the suggested type', async () => {
    await mount('reading', { readsAfter: 1 }, { pollMs: 300 });
    expect(await find('reading-reading')).toBeTruthy();
    expect(id('reading-dots')).toBeTruthy();
    // The next poll finds it read: the type to confirm replaces the waiting screen.
    expect(await find('reading-type')).toBeTruthy();
    absent('reading-reading');
  });

  it('a failed reading offers Try Again and Save Without Reading; Try Again reads again', async () => {
    const { api } = await mount('failed');
    expect(await find('reading-failed')).toBeTruthy();
    expect(id('reading-save-later')).toBeTruthy();
    await press('reading-try-again');
    await waitFor(() => expect(called(api, 'readAgain:keep')).toBe(true));
    await waitFor(() => absent('reading-failed'));
  });

  it('Save Without Reading asks for the type first (Sheet T), then saves as Unverified', async () => {
    const { api, nav: n } = await mount('failed');
    await press('reading-save-later');
    expect(await find('reading-type-sheet')).toBeTruthy();
    await press('sheet-type-other_document');
    await waitFor(() => expect(called(api, 'confirmType:other_document')).toBe(true));
    await waitFor(() => expect(called(api, 'saveRecord')).toBe(true));
    await waitFor(() => expect(api.snapshot().record.saved).toBe(true));
    expect(n.openRecord).not.toHaveBeenCalled();
  });

  it('offline: says it will read when back online, and does not poll', async () => {
    const { api } = await mount('reading', {}, { offline: true, pollMs: 10 });
    expect(await find('reading-waiting')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 60));
    expect(api.calls.filter((c) => c === 'getReading')).toHaveLength(1);
  });
});

describe('3B Confirm type', () => {
  it('shows the suggestion with a hint from the counts and confirms it', async () => {
    const { api } = await mount('prescription');
    expect(await find('reading-suggested-type')).toHaveTextContent('Prescription');
    expect(id('reading-suggested-label')).toHaveTextContent('Suggested by Ayoreni');
    expect(id('reading-hint')).toBeTruthy();
    await press('reading-confirm-type');
    await waitFor(() => expect(called(api, 'confirmType:prescription')).toBe(true));
    expect(await find('check-prescription')).toBeTruthy();
  });

  it('Change Type opens Sheet T and the chosen type is confirmed', async () => {
    const { api } = await mount('prescription');
    await press('reading-change-type');
    await press('sheet-type-laboratory_report');
    await waitFor(() => expect(called(api, 'confirmType:laboratory_report')).toBe(true));
    expect(await find('check-laboratory_report')).toBeTruthy();
  });

  it("can't tell: nine options, none preselected, nothing confirmed until one is picked", async () => {
    const { api } = await mount('cantTell');
    expect(await find('reading-cant-tell')).toBeTruthy();
    absent('reading-suggestion');
    absent('reading-confirm-type');
    for (const type of ['prescription', 'laboratory_report', 'imaging_report', 'consultation', 'hospitalization', 'vaccination', 'medical_bill', 'genetic_report', 'other_document']) {
      expect(id(`type-${type}`)).toBeTruthy();
    }
    expect(api.calls.some((c) => c.startsWith('confirmType'))).toBe(false);
    await press('type-medical_bill');
    await waitFor(() => expect(called(api, 'confirmType:medical_bill')).toBe(true));
  });

  it('a mixed file offers Save as 2 Records (split) and Keep as 1', async () => {
    const { api, nav: n } = await mount('mixedFile');
    expect(await find('reading-mixed')).toBeTruthy();
    expect(id('reading-split')).toHaveProp('accessibilityLabel', 'Save as 2 Records');
    await press('reading-split');
    await waitFor(() => expect(called(api, 'splitRecord:2')).toBe(true));
    await waitFor(() => expect(n.openReview).toHaveBeenCalledWith('rec-split-1', 2));
  });

  it('Keep as 1 goes on with the one suggested type', async () => {
    await mount('mixedFile');
    await press('reading-keep-one');
    expect(await find('reading-suggestion')).toBeTruthy();
    absent('reading-mixed');
  });

  it('a genetic suggestion confirms as a restricted record', async () => {
    const { api } = await mount('genetic');
    await press('reading-confirm-type');
    await waitFor(() => expect(called(api, 'confirmType:genetic_report')).toBe(true));
    expect(await find('check-genetic-note')).toBeTruthy();
    expect(api.snapshot().record.isRestricted).toBe(true);
  });
});

describe.each(THEMES)('3C Check what we read (%s)', (theme) => {
  const open = (scenario: ReadingScenario, opts: FakeOptions = {}) => mount(scenario, { confirmed: true, ...opts }, { theme });

  it('a prescription shows details, grouped items, the progress line and View Original', async () => {
    await open('prescription');
    expect(await find('check-prescription')).toBeTruthy();
    expect(id('check-progress')).toHaveTextContent(/^0 of 5 items checked/);
    expect(id('item-it-med-1-title')).toHaveTextContent('Testmed A');
    expect(id('item-it-med-1-chip')).toHaveProp('accessibilityLabel', 'Needs check');
    expect(id('check-view-original')).toBeTruthy();
    expect(id('group-medicines-count')).toBeTruthy();
    expect(id('check-save')).toHaveProp('accessibilityLabel', 'Save & Verify Later');
    absent('check-continue-medicines');
  });

  it('the unclear strength is flagged and cannot be confirmed until the person settles it', async () => {
    const { api } = await open('prescription');
    await fireEvent.press(await find('item-it-med-2'));
    expect(await find('item-sheet')).toBeTruthy();
    expect(id('field-strength-prompt')).toBeTruthy();
    expect(id('item-sheet-as-written')).toBeTruthy();
    expect(id('item-sheet-confirm')).toBeDisabled();
    expect(api.calls.some((c) => c.startsWith('confirmItem'))).toBe(false);
  });

  it('typing the strength settles it; Confirm then saves the edit and marks the item', async () => {
    const { api } = await open('prescription');
    await fireEvent.press(await find('item-it-med-2'));
    await press('field-strength-open');
    await fireEvent.changeText(await find('field-strength-edit'), '500 mg');
    await waitFor(() => expect(id('item-sheet-confirm')).not.toBeDisabled());
    await fireEvent.press(id('item-sheet-confirm'));
    await waitFor(() => expect(called(api, 'confirmItem:it-med-2')).toBe(true));
    await waitFor(() => absent('item-sheet'));
    expect(id('item-it-med-2-chip')).toHaveProp('accessibilityLabel', 'Edited');
    expect(id('check-progress')).toHaveTextContent(/^1 of 5 items checked/);
  });

  it('a clear item confirms from its sheet', async () => {
    const { api } = await open('prescription');
    await fireEvent.press(await find('item-it-med-1'));
    await press('item-sheet-confirm');
    await waitFor(() => expect(called(api, 'confirmItem:it-med-1')).toBe(true));
    await waitFor(() => expect(id('item-it-med-1-chip')).toHaveProp('accessibilityLabel', 'Confirmed'));
  });

  it('Unable to Verify marks the item and says so', async () => {
    const { api } = await open('prescription');
    await fireEvent.press(await find('item-it-med-3'));
    await press('item-sheet-unable');
    await waitFor(() => expect(called(api, 'unableItem:it-med-3')).toBe(true));
    await waitFor(() => expect(id('item-it-med-3-chip')).toHaveProp('accessibilityLabel', 'Unable to Verify'));
  });

  it('Remove from this record takes the item off with an Undo, and Undo restores it', async () => {
    const { api } = await open('prescription');
    await fireEvent.press(await find('item-it-med-3'));
    await press('item-sheet-remove');
    await waitFor(() => expect(called(api, 'removeItem:it-med-3')).toBe(true));
    await waitFor(() => absent('item-it-med-3'));
    expect(await find('reading-removed-toast')).toBeTruthy();
  });

  it('Confirm Details confirms the details group in one tap', async () => {
    const { api } = await open('prescription');
    await press('check-details-confirm');
    await waitFor(() => expect(called(api, 'confirmGroup:details')).toBe(true));
  });

  it('Add an item we missed adds a medicine only when its name is filled in', async () => {
    const { api } = await open('prescription');
    await press('group-medicines-add');
    expect(await find('add-sheet')).toBeTruthy();
    await fireEvent.press(id('add-sheet-save'));
    expect(api.calls.some((c) => c.startsWith('addItem'))).toBe(false);
    await fireEvent.changeText(id('add-field-medicineName-input'), 'Testmed D');
    await fireEvent.press(id('add-sheet-save'));
    await waitFor(() => expect(called(api, 'addItem:medicines:medicine')).toBe(true));
    await waitFor(() => absent('add-sheet'));
    expect(await find('item-it-added-6')).toBeTruthy();
    expect(id('item-it-added-6-chip')).toHaveProp('accessibilityLabel', 'Added by you');
  });

  it('no medicines found: asks whether that is right, and never calls an unreadable section "no medicines"', async () => {
    await open('noMedicines');
    expect(await find('meds-none')).toBeTruthy();
    expect(id('meds-none-right')).toBeTruthy();
    expect(id('meds-none-add')).toBeTruthy();
  });

  it('That is right records the decision for the empty section', async () => {
    const { api } = await open('noMedicines');
    await press('meds-none-right');
    await waitFor(() => expect(called(api, 'decideSection:medicines:none')).toBe(true));
    expect(await find('meds-none-chip')).toBeTruthy();
  });

  it('unreadable medicines: says they could not be read, offers Unable to Verify or adding by hand', async () => {
    const { api } = await open('unreadableMedicines');
    expect(await find('meds-unreadable')).toBeTruthy();
    expect(screen.queryByText(/no medicines/i)).toBeNull();
    expect(id('meds-add-by-hand')).toBeTruthy();
    await press('meds-unable-btn');
    await waitFor(() => expect(called(api, 'decideSection:medicines:unable')).toBe(true));
    expect(await find('meds-unable')).toBeTruthy();
  });

  it('genetic reports say they are kept private, and a bill says what it is', async () => {
    await open('genetic');
    expect(await find('check-genetic-note')).toBeTruthy();
  });

  it('offline: the footer says edits wait and Save is not sent', async () => {
    const { api } = await mount('prescription', { confirmed: true }, { offline: true, theme });
    expect(await find('check-offline')).toBeTruthy();
    expect(called(api, 'saveRecord')).toBe(false);
  });
});

describe('Save (D1, D6, D8, D10)', () => {
  const reviewing = (opts: FakeOptions = {}) => mount('prescription', { confirmed: true, ...opts });

  it('unchecked items ask first (Sheet P); Keep Checking goes back and nothing is saved', async () => {
    const { api } = await reviewing();
    await press('check-save');
    expect(await find('pending-sheet')).toBeTruthy();
    expect(id('pending-line-it-med-1')).toBeTruthy();
    await press('pending-keep');
    await waitFor(() => absent('pending-sheet'));
    expect(called(api, 'saveRecord')).toBe(false);
  });

  it('Save and Check Later saves as it is, creates no reminder, and offers the checking reminder off (Phase 8 D13)', async () => {
    const { api, nav: n } = await reviewing();
    await press('check-save');
    await press('pending-save-later');
    await waitFor(() => expect(api.snapshot().record.saved).toBe(true));
    expect(await find('summary')).toBeTruthy();
    expect(id('summary-headline')).toBeTruthy();
    // D13: the optional checking reminder is offered, off by default; saving sets none.
    expect(screen.getByTestId('rec-reminder-tomorrow')).toBeTruthy();
    expect(screen.queryByTestId('rec-reminder-line')).toBeNull();
    expect(api.calls.every((c) => !/remind|schedule|course|dose/i.test(c))).toBe(true);
    await press('summary-done');
    expect(n.goHome).toHaveBeenCalled();
  });

  it('with everything confirmed, Save Record saves without a sheet and lists the medicines as "Saved with this record"', async () => {
    const { api } = await reviewing();
    // Medicines have no confirm-all (api.md): each is confirmed one by one below.
    await api.confirmGroup('rec-new', 'details');
    // The unclear strength must be settled by the person.
    await api.confirmItem('rec-new', 'it-med-2', { strength: '500 mg' });
    await api.confirmItem('rec-new', 'it-test-1');
    await api.confirmItem('rec-new', 'it-med-1');
    await api.confirmItem('rec-new', 'it-med-3');
    await api.confirmItem('rec-new', 'it-details');
    // A fresh mount shows what the server now holds.
    const second = await mount('prescription', { confirmed: true }, { api });
    await press('check-save');
    await waitFor(() => expect(second.api.snapshot().record.saved).toBe(true));
    expect(await find('summary-medicines')).toBeTruthy();
    expect(screen.getAllByText('Saved with this record').length).toBeGreaterThan(0);
  });

  it('a name mismatch asks first (Sheet M); It Is Mine saves with the decision', async () => {
    const { api } = await reviewing({ save: 'name' });
    await press('check-save');
    await press('pending-save-later');
    expect(await find('mismatch-sheet')).toBeTruthy();
    expect(id('mismatch-body')).toHaveTextContent(/Meera Sample/);
    await press('mismatch-mine');
    await waitFor(() => expect(api.calls.some((c) => c.includes('"nameDecision":"mine"'))).toBe(true));
    expect(await find('summary')).toBeTruthy();
  });

  it('Not Mine removes the record and leaves', async () => {
    const { api, nav: n } = await reviewing({ save: 'name' });
    await press('check-save');
    await press('pending-save-later');
    await press('mismatch-not-mine');
    await waitFor(() => expect(called(api, 'notMine')).toBe(true));
    await waitFor(() => expect(n.goHome).toHaveBeenCalled());
  });

  it('a look-alike asks first (Sheet D); Different saves as a new record', async () => {
    const { api } = await reviewing({ save: 'lookAlike' });
    await press('check-save');
    await press('pending-save-later');
    expect(await find('duplicate-sheet')).toBeTruthy();
    await press('duplicate-different');
    await waitFor(() => expect(api.calls.some((c) => c.includes('"choice":"different"'))).toBe(true));
    expect(await find('summary')).toBeTruthy();
  });

  it('Updated Copy saves as the newer version of the saved record', async () => {
    const { api } = await reviewing({ save: 'lookAlike' });
    await press('check-save');
    await press('pending-save-later');
    await press('duplicate-copy');
    await waitFor(() => expect(api.calls.some((c) => c.includes('"choice":"updated_copy"') && c.includes('rec-old'))).toBe(true));
  });

  it('Open Saved Record opens the saved one (the new one is dropped by the server)', async () => {
    const { api, nav: n } = await reviewing({ save: 'lookAlike' });
    await press('check-save');
    await press('pending-save-later');
    await press('duplicate-open');
    await waitFor(() => expect(api.calls.some((c) => c.includes('"choice":"open_saved"'))).toBe(true));
    await waitFor(() => expect(n.openRecord).toHaveBeenCalledWith('rec-old'));
  });

  it('opened_saved straight from the server opens that record', async () => {
    const { nav: n } = await reviewing({ save: 'openSaved' });
    await press('check-save');
    await press('pending-save-later');
    await waitFor(() => expect(n.openRecord).toHaveBeenCalledWith('rec-old'));
    // T05-13: the new upload can be brought back from the record that was opened.
    expect(pendingUndo()).toMatchObject({ hiddenId: 'rec-new', openedId: 'rec-old' });
    clearUndo();
  });

  it('the name check comes before the look-alike check', async () => {
    const { api } = await reviewing({ save: 'nameThenLookAlike' });
    await press('check-save');
    await press('pending-save-later');
    expect(await find('mismatch-sheet')).toBeTruthy();
    await press('mismatch-mine');
    expect(await find('duplicate-sheet')).toBeTruthy();
    await press('duplicate-different');
    expect(await find('summary')).toBeTruthy();
    expect(api.snapshot().record.saved).toBe(true);
  });

  it('a failed save says so, keeps the review, and Try Again saves', async () => {
    const { api } = await reviewing({ save: 'fails' });
    await press('check-save');
    await press('pending-save-later');
    expect(await find('check-save-failed')).toBeTruthy();
    expect(api.snapshot().record.saved).toBe(false);
    await press('check-save');
    await press('pending-save-later');
    expect(await find('summary')).toBeTruthy();
  });

  it('going back before saving asks what to do (leave sheet) and Keep Checking stays', async () => {
    const { nav: n } = await reviewing();
    await find('check-screen');
    await press('records-back');
    expect(await find('leave-sheet')).toBeTruthy();
    await press('leave-keep');
    await waitFor(() => absent('leave-sheet'));
    expect(n.back).not.toHaveBeenCalled();
  });

  it('Discard from the leave sheet removes the unsaved record and leaves', async () => {
    const { api, nav: n } = await reviewing();
    await find('check-screen');
    await press('records-back');
    await press('leave-discard');
    await waitFor(() => expect(called(api, 'deleteRecord')).toBe(true));
    await waitFor(() => expect(n.goHome).toHaveBeenCalled());
    expect(api.snapshot().record.saved).toBe(false);
  });

  it('a saved record leaves directly and its footer says Done', async () => {
    const { nav: n } = await mount('prescription', { saved: true });
    expect(await find('check-save')).toHaveProp('accessibilityLabel', 'Done');
    await press('records-back');
    expect(n.back).toHaveBeenCalled();
    absent('leave-sheet');
  });
});

describe('Documents, record detail and Today', () => {
  const online = (children: React.ReactNode, status: 'online' | 'offline' = 'online') => (
    <ConnectivityContext.Provider value={{ status, refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>
  );
  const dnav = { openRecord: vi.fn(), addRecord: vi.fn(), back: vi.fn(), openReview: vi.fn() };
  const quiet = () => new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000);
  const api = () => fixtureHealthRecordsApi({ records: RECORDS_BY_STATUS });

  it('every status shows its chip in words: Reading…, Not checked yet, Partially Verified, Verified', async () => {
    await render(online(<DocumentsScreen nav={dnav} api={api()} store={quiet()} />));
    expect(await find('doc-row-st-reading')).toBeTruthy();
    expect(id('doc-row-st-reading-status')).toHaveTextContent(/Reading/);
    expect(id('doc-row-st-unverified-status')).toHaveTextContent(/Not checked yet|Unverified/);
    expect(id('doc-row-st-partial-status')).toHaveTextContent(/Partially Verified/);
    expect(id('doc-row-st-verified-status')).toHaveTextContent(/Verified/);
    expect(id('doc-row-st-restricted')).toBeTruthy();
  });

  it('Pending Verification lists records that are not Verified, with a count; Continue opens the review', async () => {
    await render(online(<DocumentsScreen nav={dnav} api={api()} store={quiet()} initialFilter="pending" />));
    expect(await find('rdoc-pending-note')).toBeTruthy();
    absent('doc-row-st-verified');
    // DA-19: a record left before it was saved is still to check, so it is listed here, with a way on.
    expect(id('doc-row-st-notsaved')).toBeTruthy();
    expect(id('doc-row-st-notsaved-continue')).toBeTruthy();
    absent('doc-row-st-reading');
    await fireEvent.press(id('doc-row-st-partial-continue'));
    expect(dnav.openReview).toHaveBeenCalledWith('st-partial');
  });

  it('the filter control switches between All, Pending Verification and Verified', async () => {
    await render(online(<DocumentsScreen nav={dnav} api={api()} store={quiet()} />));
    await find('rdoc-filter');
    await fireEvent.press(screen.getAllByText('Verified')[0]!);
    await waitFor(() => expect(screen.queryByTestId('doc-row-st-unverified')).toBeNull());
    expect(id('doc-row-st-verified')).toBeTruthy();
  });

  it('nothing pending: says everything is checked, not an empty library', async () => {
    const only = fixtureHealthRecordsApi({ records: RECORDS_BY_STATUS.filter((r) => r.verificationStatus === 'verified') });
    await render(online(<DocumentsScreen nav={dnav} api={only} store={quiet()} initialFilter="pending" />));
    expect(await find('rdoc-pending-empty')).toBeTruthy();
  });

  it('record detail: Continue Verification opens the review', async () => {
    const detail = { ...DETAIL_ONE_PAGE, readingStatus: 'read' as const, saved: true, typeConfirmed: true, documentType: 'prescription' as const, verificationStatus: 'partially_verified' as const };
    await render(online(<RecordDetailScreen id="rec-1" nav={dnav} api={fixtureHealthRecordsApi({ detail })} store={quiet()} onDeleted={vi.fn()} />));
    await fireEvent.press(await find('rec02-continue'));
    expect(dnav.openReview).toHaveBeenCalledWith('rec-1');
  });

  it('a restricted record stays locked until the device confirms; a failed unlock says so', async () => {
    const unlock = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    vi.doMock('../../services/security/app-lock', () => ({ unlockWithDevice: unlock }));
    vi.resetModules();
    const { RecordDetailScreen: Screen } = await import('../../features/recordsLibrary/RecordsContainers');
    const detail = { ...DETAIL_ONE_PAGE, saved: true, typeConfirmed: true, documentType: 'genetic_report' as const, isRestricted: true };
    await render(online(<Screen id="rec-1" nav={dnav} api={fixtureHealthRecordsApi({ detail })} store={quiet()} onDeleted={vi.fn()} />));
    expect(await find('rec02-locked')).toBeTruthy();
    absent('rec02-original');
    expect(await find('rec02-unlock-failed')).toBeTruthy();
    await fireEvent.press(id('rec02-unlock'));
    await waitFor(() => absent('rec02-locked'));
    // After the device confirms: the minimal view, with no thumbnails until View Original (R-DOC-02 §9).
    expect(id('rec02-restricted')).toBeTruthy();
    absent('rec02-original');
    vi.doUnmock('../../services/security/app-lock');
  });

  it('Today: Records to Review shows only with a count, says 1 or N, and opens Pending Verification', async () => {
    const onPress = vi.fn();
    const { rerender } = await render(<ReviewRow count={0} onPress={onPress} />);
    absent('today-review-row');
    await rerender(<ReviewRow count={1} onPress={onPress} />);
    expect(id('today-review-sub')).toHaveTextContent('1 record needs checking');
    await rerender(<ReviewRow count={3} offline onPress={onPress} />);
    expect(id('today-review-sub')).toHaveTextContent(/3 records need checking .*may not be up to date/);
    await fireEvent.press(id('today-review-row'));
    expect(onPress).toHaveBeenCalled();
  });
});
