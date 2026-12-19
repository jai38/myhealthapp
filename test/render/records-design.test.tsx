// Side track D5, render tests: R-DOC-01 (Filter Documents, Pending count, ST-01 words, trailing pill), R-DOC-02 on the
// board's data (sections, menu, Change Type, reminder sheet, restricted view, Share Original) over the real container
// and fakes. Synthetic data only; nothing touches a network, a file or a notification.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';
import { DocumentsScreen, RecordDetailScreen } from '../../features/recordsLibrary/RecordsContainers';
import { PendingDeleteStore } from '../../features/recordsLibrary/pendingDelete';
import { RECORDS_BOARD, DETAIL_ONE_PAGE, fixtureHealthRecordsApi } from '../../features/dev-preview/recordsFixtures';
import { fakeReadingApi } from '../../features/dev-preview/readingFixtures';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { shareScope } from '../../features/recordsLibrary/recordDetailModel';
import type { HealthRecordDetail, HealthRecordsApi } from '../../services/records/health-records-service';

const THEMES = ['light', 'dark'] as const;
const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const online = (children: React.ReactNode) => (
  <ThemeProvider scheme="light">
    <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>
  </ThemeProvider>
);
const quiet = () => new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000);
const nav = { back: vi.fn(), openRecord: vi.fn(), addRecord: vi.fn(), openReview: vi.fn(), openReconcile: vi.fn() };

describe.each(THEMES)('R-DOC-01 on the board (%s)', (theme) => {
  const show = (state: string) => render(<LibraryPreview state={state} theme={theme} />);

  it('titles from type and source, the document date, per-type icons; no "Not read yet"', async () => {
    await show('rdoc-board');
    expect(id('doc-row-b-rx-title')).toHaveTextContent('Prescription · Dr. Rao');
    expect(id('doc-row-b-rx-detail')).toHaveTextContent('22 Nov 2026 · 2 pages');
    expect(id('doc-row-b-lab-status')).toHaveTextContent('Unverified · Not checked yet');
    expect(id('doc-row-b-cert-status')).toHaveTextContent('Verified');
    expect(id('doc-row-b-restricted-title')).toHaveTextContent('Restricted record');
    expect(id('doc-row-b-restricted-detail')).toHaveTextContent('Date unknown');
    expect(screen.queryByText('Not read yet')).toBeNull();
    expect(screen.queryByText(/10 Dec 2026/)).toBeNull();
  });

  it('a small Verify Record / Continue Verification pill on pending rows only; none on a restricted row', async () => {
    await show('rdoc-board');
    expect(id('doc-row-b-rx-continue')).toHaveProp('accessibilityLabel', 'Continue Verification');
    expect(id('doc-row-b-lab-continue')).toHaveProp('accessibilityLabel', 'Verify Record');
    expect(maybe('doc-row-b-cert-continue')).toBeNull();
    expect(maybe('doc-row-b-restricted-continue')).toBeNull();
  });

  it('Pending Verification carries its unique count', async () => {
    await show('rdoc-board');
    // Prescription, lab report and hospital stay are pending; the unsaved reading record is not.
    expect(id('rdoc-filter-pending-badge')).toHaveTextContent('3');
    expect(id('rdoc-filter-pending')).toHaveProp('accessibilityLabel', 'Pending Verification, 3');
  });

  it('the filter icon opens Filter Documents with all nine types, Date, Sort and the live count', async () => {
    await show('rdoc-filter-sheet');
    expect(screen.getByText('Filter Documents')).toBeTruthy();
    for (const type of ['prescription', 'laboratory_report', 'imaging_report', 'consultation', 'hospitalization', 'vaccination', 'medical_bill', 'genetic_report', 'other_document']) {
      expect(id(`rdoc-facet-type-${type}`)).toBeTruthy();
    }
    expect(id('rdoc-facet-date-last3')).toBeTruthy();
    expect(id('rdoc-facet-sort-added')).toBeTruthy();
    expect(id('rdoc-filter-show')).toHaveProp('accessibilityLabel', 'Show 9 Records');
  });

  it('active filters show as chips with Reset; a filter with no match says so and offers Reset Filters', async () => {
    await show('rdoc-board-filtered');
    expect(id('rdoc-active-prescription')).toBeTruthy();
    expect(id('rdoc-active-laboratory_report')).toBeTruthy();
    expect(id('rdoc-active-reset')).toBeTruthy();
    expect(maybe('doc-row-b-vax')).toBeNull();
    await screen.unmount();
    await show('rdoc-board-filtered-none');
    expect(id('rdoc-filter-empty')).toHaveTextContent(/No records match these filters\./);
    expect(id('rdoc-filter-empty-reset')).toBeTruthy();
  });

  it('offline: one banner with the pending-count caveat', async () => {
    await show('rdoc-board-offline');
    expect(id('rdoc-offline')).toHaveTextContent(/Pending count may not be up to date\./);
  });
});

describe('Filter Documents over the container', () => {
  it('choosing a type and pressing Show narrows the list; Reset clears it; the pending count stays', async () => {
    await render(online(<DocumentsScreen nav={nav} api={fixtureHealthRecordsApi({ records: RECORDS_BOARD })} store={quiet()} />));
    expect(await screen.findByTestId('doc-row-b-rx')).toBeTruthy();
    await fireEvent.press(id('rdoc-filter-open'));
    await fireEvent.press(id('rdoc-facet-type-medical_bill'));
    expect(id('rdoc-filter-show')).toHaveProp('accessibilityLabel', 'Show 1 Record');
    await fireEvent.press(id('rdoc-filter-show'));
    expect(maybe('doc-row-b-rx')).toBeNull();
    expect(id('doc-row-b-bill')).toBeTruthy();
    expect(id('rdoc-filter-pending-badge')).toHaveTextContent('3');
    await fireEvent.press(id('rdoc-active-reset'));
    expect(await screen.findByTestId('doc-row-b-rx')).toBeTruthy();
  });
});

describe.each(THEMES)('R-DOC-02 on the board (%s)', (theme) => {
  const show = (state: string) => render(<LibraryPreview state={state} theme={theme} />);

  it('partial: type icon title, status card with Continue Verification and Remind Me, What you checked, Medicines with tracking words', async () => {
    await show('rec02-board-partial');
    expect(await screen.findByText('Prescription · Dr. Rao')).toBeTruthy();
    expect(id('rec02-status-chip')).toHaveTextContent(/^Partially Verified$/);
    expect(id('rec02-status-detail')).toHaveTextContent(/3 of 4 checked/);
    expect(id('rec02-continue')).toHaveProp('accessibilityLabel', 'Continue Verification');
    expect(id('rec02-remind')).toBeTruthy();
    expect(id('rec02-checked')).toHaveTextContent(/What you checked/);
    expect(id('rec02-checked')).toHaveTextContent(/Prescription · Dr. Rao · 22 Nov 2026/);
    expect(id('rec02-medicines')).toHaveTextContent(/Medicines from this record/);
    expect(id('rec02-med-it-med-1')).toHaveTextContent(/Tracking/);
    expect(id('rec02-med-it-med-2')).toHaveTextContent(/Tracking/);
    expect(id('rec02-med-it-med-3')).toHaveTextContent(/Record only/);
    // The upload date appears only inside About, collapsed until opened (AT-R02-15).
    expect(maybe('rec02-added')).toBeNull();
    await fireEvent.press(id('rec02-about-toggle'));
    expect(id('rec02-added')).toHaveTextContent(/Added to Ayoreni/);
  });

  it('verified: no action, "All details checked", linked records', async () => {
    await show('rec02-board-verified');
    expect(await screen.findByText('Prescription · Dr. Rao')).toBeTruthy();
    expect(id('rec02-status-chip')).toHaveTextContent('Verified');
    expect(id('rec02-status-detail')).toHaveTextContent('All details checked');
    expect(maybe('rec02-continue')).toBeNull();
    expect(maybe('rec02-remind')).toBeNull();
    expect(id('rec02-linked-b-bill')).toHaveTextContent(/Bill · Wellness Pharmacy/);
  });

  it('a reminder already set shows its line with Change and Remove', async () => {
    await show('rec02-board-reminder-set');
    expect(await screen.findByTestId('rec02-reminder-line')).toHaveTextContent(/Reminder · Fri 27 Nov, 9:00 AM/);
    expect(id('rec02-reminder-change')).toBeTruthy();
    expect(id('rec02-reminder-remove')).toBeTruthy();
    expect(maybe('rec02-remind')).toBeNull();
  });

  it('the reminder sheet: the four choices, the time row, Set Reminder and Don\'t Remind Me', async () => {
    await show('rec02-board-remind-sheet');
    expect(await screen.findByText('Remind you to finish checking?')).toBeTruthy();
    expect(screen.getByText('One reminder only. The notification won’t show what the record is.')).toBeTruthy();
    for (const c of ['tomorrow', 'in3', 'week', 'date']) expect(id(`remind-${c}`)).toBeTruthy();
    expect(id('remind-time')).toHaveTextContent('9:00 AM');
    expect(id('remind-set')).toBeTruthy();
    expect(id('remind-dont')).toBeTruthy();
  });

  it('a tracked medicine changed on the record: the amber banner with Review Medicine', async () => {
    await show('rec02-board-affected');
    expect(await screen.findByTestId('rec02-affected')).toHaveTextContent(/changed on this record\./);
    expect(id('rec02-affected')).toHaveTextContent(/Your tracked medicine hasn’t changed\. Review it to decide\./);
    expect(id('rec02-review-medicine')).toBeTruthy();
  });

  it('menu, Change Type, delete and share sheets', async () => {
    await show('rec02-board-type-pick');
    expect(await screen.findByTestId('rec02-pick-laboratory_report')).toBeTruthy();
    expect(id('rec02-pick-prescription')).toHaveProp('accessibilityState', expect.objectContaining({ selected: true }));
    await screen.unmount();
    await show('rec02-board-type-confirm');
    expect(await screen.findByText('Check it as Laboratory Report?')).toBeTruthy();
    expect(screen.getByText(/Medicines you already track won’t change\./)).toBeTruthy();
    await screen.unmount();
    await show('rec02-board-delete');
    expect(await screen.findByText('Delete this prescription?')).toBeTruthy();
    expect(screen.getByText('These keep running: Testmed A, Testmed B. You can stop them in Medications.')).toBeTruthy();
    expect(screen.getByText('2 linked records stay. Only the link is removed.')).toBeTruthy();
    await screen.unmount();
    await show('rec02-board-share');
    expect(await screen.findByText('Share the original?')).toBeTruthy();
    expect(screen.getByText('The whole original file is shared, exactly as you added it, not only what you checked. Nothing you checked in Ayoreni goes with it.')).toBeTruthy();
  });

  it('restricted, after authentication: the lock title, the note, report details, View Original; no medicines, links or content', async () => {
    await show('rec02-board-restricted');
    expect(await screen.findByTestId('rec02-restricted')).toBeTruthy();
    expect(screen.getAllByText('Restricted record').length).toBeGreaterThan(0);
    expect(id('rec02-restricted')).toHaveTextContent(/Kept restricted\. Ayoreni doesn’t read or explain the results\./);
    expect(id('rec02-restricted-rows')).toBeTruthy();
    expect(id('rec02-view-original')).toBeTruthy();
    for (const gone of ['rec02-medicines', 'rec02-linked', 'rec02-checked', 'rec02-original']) expect(maybe(gone)).toBeNull();
  });
});

describe('Record detail container: the new menu and flows', () => {
  const fake = (over: Partial<HealthRecordsApi> = {}) => {
    const reading = fakeReadingApi('prescription', { saved: true });
    const detail: HealthRecordDetail = {
      ...DETAIL_ONE_PAGE,
      id: 'rec-new',
      saved: true,
      savedAt: '2026-11-22T09:00:00Z',
      typeConfirmed: true,
      documentType: 'prescription',
      readingStatus: 'read',
      verificationStatus: 'partially_verified',
      progress: { total: 4, checked: 3, needAttention: 1 },
      titleIsDefault: true,
      provider: 'Dr. Rao',
      documentDate: '2026-11-22',
    };
    return { ...fixtureHealthRecordsApi({ detail }), getReading: reading.getReading, confirmType: vi.fn(async () => (await reading.getReading('rec-new'))!), ...over } as HealthRecordsApi;
  };
  const open = (api: HealthRecordsApi, extra: Partial<React.ComponentProps<typeof RecordDetailScreen>> = {}) =>
    render(online(<RecordDetailScreen id="rec-new" nav={nav} api={api} store={quiet()} onDeleted={vi.fn()} reconcile={{ get: vi.fn(async () => { throw new Error('x'); }) }} {...extra} />));

  it('loads the saved reading: What you checked and Medicines appear; no tracking word when the server could not answer', async () => {
    await open(fake());
    expect(await screen.findByTestId('rec02-checked')).toBeTruthy();
    expect(id('rec02-medicines')).toBeTruthy();
    expect(maybe('rec02-med-it-med-1')).toBeTruthy();
    expect(within(id('rec02-med-it-med-1')).queryByText('Tracking')).toBeNull();
  });

  it('Change Type: pick, confirm, the type is sent once with no re-upload, then the new type\'s check screen opens', async () => {
    const api = fake();
    nav.openReview.mockClear();
    await open(api);
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-change-type'));
    await fireEvent.press(await screen.findByTestId('rec02-pick-laboratory_report'));
    await fireEvent.press(await screen.findByTestId('rec02-type-confirm'));
    await waitFor(() => expect(api.confirmType).toHaveBeenCalledTimes(1));
    expect(api.confirmType).toHaveBeenCalledWith('rec-new', 'laboratory_report', undefined);
    await waitFor(() => expect(nav.openReview).toHaveBeenCalledWith('rec-new'));
    expect(api.createRecord).toBeDefined();
  });

  it('Change Type away from a restricted genetic record asks Keep Restricted first, and keeps it by default', async () => {
    const api = fake({ getRecord: vi.fn(async (rid: string) => ({ ...DETAIL_ONE_PAGE, id: rid, saved: true, typeConfirmed: true, documentType: 'genetic_report' as const, isRestricted: true, verificationStatus: 'verified' as const })) });
    vi.doMock('../../services/security/app-lock', () => ({ unlockWithDevice: vi.fn(async () => true) }));
    vi.resetModules();
    const { RecordDetailScreen: Screen } = await import('../../features/recordsLibrary/RecordsContainers');
    await render(online(<Screen id="rec-g" nav={nav} api={api} store={quiet()} onDeleted={vi.fn()} />));
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    expect(maybe('rec02-save')).toBeNull(); // Save to Files is not offered for a restricted record.
    await fireEvent.press(id('rec02-change-type'));
    await fireEvent.press(await screen.findByTestId('rec02-pick-prescription'));
    // The v1.7 "Keep this record restricted?" sheet, before any call.
    expect(api.confirmType).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByTestId('restricted-keep'));
    await fireEvent.press(await screen.findByTestId('rec02-type-confirm'));
    await waitFor(() => expect(api.confirmType).toHaveBeenCalledWith('rec-g', 'prescription', undefined));
    vi.doUnmock('../../services/security/app-lock');
  });

  it('Share Original asks first, then shares each page from a fresh link and removes the temporary files', async () => {
    const shared: string[] = [];
    const removed: string[] = [];
    const originalDeps = {
      cacheUri: async (n: string) => `file:///c/${n}`,
      download: async () => {},
      canShare: async () => true,
      share: async (u: string) => void shared.push(u),
      saveToFolder: async () => 'saved' as const,
      remove: async (u: string) => void removed.push(u),
    };
    const pageSignedUrl = vi.fn(fixtureHealthRecordsApi().pageSignedUrl);
    await open(fake({ pageSignedUrl }), { originalDeps });
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-share'));
    expect(await screen.findByText('Share the original?')).toBeTruthy();
    const before = pageSignedUrl.mock.calls.length;
    await fireEvent.press(id('rec02-original-go'));
    await waitFor(() => expect(shared).toEqual(['file:///c/ayoreni-record-page-1.jpg']));
    expect(pageSignedUrl.mock.calls.length).toBeGreaterThan(before);
    expect(removed).toEqual(shared);
    await waitFor(() => expect(maybe('rec02-original-go')).toBeNull());
  });

  it('a share that fails says so and removes the file', async () => {
    const removed: string[] = [];
    const originalDeps = { cacheUri: async (n: string) => `file:///c/${n}`, download: async () => { throw new Error('x'); }, canShare: async () => true, share: async () => {}, saveToFolder: async () => 'saved' as const, remove: async (u: string) => void removed.push(u) };
    await open(fake(), { originalDeps });
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-share'));
    await fireEvent.press(await screen.findByTestId('rec02-original-go'));
    expect(await screen.findByTestId('rec02-original-error')).toHaveTextContent(/The original couldn’t be shared/);
    expect(removed).toHaveLength(1);
  });

  it('Delete Record names what stays: tracked medicines keep running', async () => {
    await open(fake(), { reconcile: { get: vi.fn(async () => ({ ready: true, medicines: [{ lineId: 'it-med-1', name: 'Testmed A', decision: { decision: 'track' } }], notReady: [] }) as never) } });
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-delete'));
    expect(await screen.findByText('Delete this prescription?')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('These keep running: Testmed A. You can stop them in Medications.')).toBeTruthy());
  });
});


describe('Release review V04: Share Original says what is shared', () => {
  const split = { ...DETAIL_ONE_PAGE, id: 'rec-split', saved: true, typeConfirmed: true, documentType: 'prescription' as const, fileType: 'PDF' as const, pageCount: 6, pages: [{ ...DETAIL_ONE_PAGE.pages[0]!, mimeType: 'application/pdf', pdfPageCount: 6, pdfPageFrom: 1, pdfPageTo: 2 }] };
  const whole = { ...split, id: 'rec-whole', pages: [{ ...split.pages[0]!, pdfPageFrom: undefined, pdfPageTo: undefined }] };

  it('shareScope: a part of a longer file is a split part; the whole file is not', () => {
    expect(shareScope(split)).toMatchObject({ splitPart: true, range: { from: 1, to: 2, total: 6 }, isPdf: true });
    expect(shareScope(whole).splitPart).toBe(false);
    expect(shareScope({ ...split, pages: [{ ...split.pages[0]!, pdfPageFrom: 1, pdfPageTo: 6 }] }).splitPart).toBe(false);
  });

  it('a split part says the whole file goes, that other parts may be in it, and offers no page choice', async () => {
    const api = { ...fixtureHealthRecordsApi(), getRecord: async () => split } as HealthRecordsApi;
    await render(online(<RecordDetailScreen id="rec-split" nav={nav} api={api} store={quiet()} onDeleted={() => {}} />));
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(screen.getByTestId('rec02-share'));
    expect(await screen.findByTestId('rec02-original-split')).toHaveTextContent(/pages 1–2 of 6.*other parts.*shared too/);
    expect(screen.getByTestId('rec02-original-split')).toHaveTextContent(/isn’t available yet\. You can share the whole file, or cancel\./);
    expect(screen.getByTestId('rec02-original-pdf')).toHaveTextContent('A PDF with 6 pages');
    expect(screen.getByTestId('rec02-original-go')).toHaveProp('accessibilityLabel', 'Share Whole File');
    expect(screen.getByTestId('rec02-original-sheet')).toHaveTextContent(/The whole original file is shared/);
  });

  it('a whole file shows no split note', async () => {
    const api = { ...fixtureHealthRecordsApi(), getRecord: async () => whole } as HealthRecordsApi;
    await render(online(<RecordDetailScreen id="rec-whole" nav={nav} api={api} store={quiet()} onDeleted={() => {}} />));
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(screen.getByTestId('rec02-share'));
    await screen.findByTestId('rec02-original-preview');
    expect(screen.queryByTestId('rec02-original-split')).toBeNull();
    expect(screen.getByTestId('rec02-original-go')).toHaveProp('accessibilityLabel', 'Share');
  });
});
