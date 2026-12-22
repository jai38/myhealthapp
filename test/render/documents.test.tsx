// R-DOC-01 Documents and R-DOC-02 Record detail (Plan v2 Phase 4 T3): every state in light and
// dark, then the screens over a fake records API: search, rename, delete with Undo, the viewer
// and a page link that has run out. Synthetic data only ("Asha Test"); no network, no files.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Linking, StyleSheet } from 'react-native';
import { themes } from '../../design/tokens';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { LibraryPreview } from '../../features/dev-preview/RecordsLibraryPreview';
import { DETAIL_IMAGES, DETAIL_PDF, RECORDS, RECORDS_UNREAD, fixtureHealthRecordsApi } from '../../features/dev-preview/recordsFixtures';
import { DocumentsScreen, PendingDeleteToast, RecordDetailScreen } from '../../features/recordsLibrary/RecordsContainers';
import { PendingDeleteStore } from '../../features/recordsLibrary/pendingDelete';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { ApiError } from '../../services/api/client';
import type { HealthRecordsApi } from '../../services/records/health-records-service';
import { renderPreview } from './support/renderPreview';

const THEMES = ['light', 'dark'] as const;
const id = (s: string) => screen.getByTestId(s);
const absent = (s: string) => expect(screen.queryByTestId(s)).toBeNull();
const nav = { openRecord: vi.fn(), addRecord: vi.fn(), back: vi.fn() };

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe.each(THEMES)('R-DOC-01 Documents states (%s)', (theme) => {
  const show = (state: string) => render(<LibraryPreview state={state} theme={theme} />);

  it('grouped by document month, newest month first, "Date unknown" last, each row Unverified, never "Not read yet"', async () => {
    await show('rdoc-grouped');
    const titles = screen.getAllByRole('header').map((h) => h.props.children);
    expect(titles).toEqual(expect.arrayContaining(['November 2026', 'October 2026', 'Date unknown']));
    expect(titles.indexOf('November 2026')).toBeLessThan(titles.indexOf('October 2026'));
    expect(titles.indexOf('Date unknown')).toBe(titles.length - 1 - titles.slice().reverse().findIndex((x) => x === 'Date unknown'));
    for (const r of RECORDS) expect(id(`doc-row-${r.id}-status`)).toHaveTextContent('Unverified');
    expect(screen.queryByText('Not read yet')).toBeNull();
    expect(id('doc-row-rec-pdf')).toHaveProp('accessibilityLabel', 'Asha Test discharge summary. 3 Nov 2026 · PDF · 4 pages. Unverified.');
    expect(id('records-add')).toBeTruthy();
  });

  it('date unknown: no document date, so one "Date unknown" group; the upload date is never the date', async () => {
    await show('rdoc-date-unknown');
    expect(id('rdoc-group-unknown')).toBeTruthy();
    expect(screen.getByText('Date unknown')).toBeTruthy();
    absent('rdoc-group-2026-11');
    // Never the upload date in a title (R-DOC-01 §4, AT-R01-12): an untyped record is plain "Health record".
    expect(screen.getAllByText('Health record')).toHaveLength(2);
    expect(screen.queryByText(/10 Dec 2026/)).toBeNull();
  });

  it('loading: placeholders, no rows', async () => {
    await show('rdoc-loading');
    expect(id('rdoc-loading')).toBeTruthy();
    absent('doc-row-rec-new');
  });

  it('empty: the first-time message and Add Health Record, no search', async () => {
    await show('rdoc-empty');
    expect(screen.getByText('Your documents will appear here')).toBeTruthy();
    expect(screen.getByText(/Add a prescription, report or any health record/)).toBeTruthy();
    expect(id('rdoc-empty-action')).toHaveProp('accessibilityLabel', 'Add Health Record');
    absent('rdoc-search');
    absent('records-add');
  });

  it('search: the count line and only matching titles', async () => {
    await show('rdoc-search');
    expect(id('rdoc-search-count')).toHaveTextContent(/1 result for “blood”/);
    expect(id('doc-row-rec-lab')).toBeTruthy();
    absent('doc-row-rec-pdf');
    expect(id('rdoc-search-cancel')).toBeTruthy();
    absent('records-add');
  });

  it('no results: says so and offers Clear', async () => {
    await show('rdoc-search-none');
    expect(id('rdoc-search-empty')).toHaveTextContent(/No documents match “thyroid”\./);
    expect(id('rdoc-clear-search')).toBeTruthy();
  });

  it('error: the message with Retry, no rows', async () => {
    await show('rdoc-failed');
    expect(id('rdoc-failed')).toHaveTextContent(/Your documents didn’t load\. Check your connection and try again\./);
    expect(id('rdoc-retry')).toBeTruthy();
    absent('doc-row-rec-new');
  });

  it('offline with a list: the saved-on-this-phone line over the rows', async () => {
    await show('rdoc-offline');
    expect(id('rdoc-offline')).toHaveTextContent(/You’re offline · showing records saved on this phone\./);
    expect(id('doc-row-rec-new')).toBeTruthy();
  });

  it('offline with nothing loaded: says so with Retry', async () => {
    await show('rdoc-offline-none');
    expect(id('rdoc-offline-none')).toHaveTextContent(/You’re offline\. Connect to the internet to see your documents\./);
    expect(id('rdoc-retry')).toBeTruthy();
  });

  it('a delete that failed: the record is back and the list says so', async () => {
    await show('rdoc-delete-failed');
    expect(id('rdoc-delete-failed')).toHaveTextContent(/The record wasn’t deleted\. It’s back in your list\./);
  });
});

describe('Documents screen over the API', () => {
  const online = (children: React.ReactNode, status: 'online' | 'offline' = 'online') => (
    <ConnectivityContext.Provider value={{ status, refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>
  );
  const quietStore = () => new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000);

  it('loads the list, searches by title and opens a record', async () => {
    await render(online(<DocumentsScreen nav={nav} api={fixtureHealthRecordsApi({ records: RECORDS_UNREAD })} store={quietStore()} />));
    expect(await screen.findByTestId('doc-row-rec-lab')).toBeTruthy();
    await fireEvent.press(id('rdoc-search'));
    await fireEvent.changeText(id('rdoc-search-input-input'), 'discharge');
    expect(id('rdoc-search-count')).toHaveTextContent(/1 result for “discharge”/);
    absent('doc-row-rec-lab');
    await fireEvent.press(id('doc-row-rec-pdf'));
    expect(nav.openRecord).toHaveBeenCalledWith('rec-pdf');
    await fireEvent.changeText(id('rdoc-search-input-input'), 'nothing like it');
    expect(id('rdoc-search-empty')).toBeTruthy();
    await fireEvent.press(id('rdoc-clear-search'));
    expect(id('doc-row-rec-lab')).toBeTruthy();
    await fireEvent.press(id('rdoc-search-cancel'));
    absent('rdoc-search-input-input');
  });

  it('error, then Retry loads the list', async () => {
    const listRecordsPage = vi.fn().mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'down')).mockResolvedValue({ records: RECORDS_UNREAD, nextCursor: null });
    const api = { listRecordsPage } as unknown as HealthRecordsApi;
    await render(online(<DocumentsScreen nav={nav} api={api} store={quietStore()} />));
    expect(await screen.findByTestId('rdoc-failed')).toBeTruthy();
    await fireEvent.press(id('rdoc-retry'));
    expect(await screen.findByTestId('doc-row-rec-new')).toBeTruthy();
    expect(listRecordsPage).toHaveBeenCalledTimes(2);
  });

  it('offline before anything loaded: the offline note, not a spinner', async () => {
    const api = fixtureHealthRecordsApi({ fail: true });
    await render(online(<DocumentsScreen nav={nav} api={api} store={quietStore()} />, 'offline'));
    expect(await screen.findByTestId('rdoc-offline-none')).toBeTruthy();
  });

  it('a record waiting out its Undo window is hidden; Undo brings it back', async () => {
    const store = quietStore();
    await render(online(<><DocumentsScreen nav={nav} api={fixtureHealthRecordsApi({ records: RECORDS_UNREAD })} store={store} /><PendingDeleteToast store={store} /></>));
    expect(await screen.findByTestId('doc-row-rec-lab')).toBeTruthy();
    await act(async () => store.start('rec-lab'));
    absent('doc-row-rec-lab');
    expect(id('records-deleted-toast')).toHaveTextContent(/Record deleted/);
    await fireEvent.press(id('records-deleted-toast-undo'));
    expect(id('doc-row-rec-lab')).toBeTruthy();
    absent('records-deleted-toast');
  });
});

describe.each(THEMES)('R-DOC-02 Record detail states (%s)', (theme) => {
  const show = (state: string) => render(<LibraryPreview state={state} theme={theme} />);

  it('photos: the title, the page strip, an Unverified card, About with date and pages, no verification', async () => {
    await show('rec02-images');
    expect(screen.getByText('Health record')).toBeTruthy();
    expect(screen.queryByText(/10 Dec 2026/)).toBeNull();
    for (const n of [1, 2, 3]) expect(id(`rec02-page-${n}`)).toHaveProp('accessibilityLabel', `Page ${n} of 3. Opens the viewer.`);
    expect(id('rec02-status')).toHaveTextContent(/Unverified/);
    expect(id('rec02-status')).not.toHaveTextContent(/Not read yet/);
    await fireEvent.press(id('rec02-about-toggle'));
    expect(id('rec02-added')).toHaveTextContent(/Added to Ayoreni 10 Dec 2026 · 3 pages/);
    expect(id('rec02-more')).toBeTruthy();
    for (const gone of ['rec02-verify', 'rec02-checked', 'rec02-linked', 'rec02-history']) absent(gone);
  });

  it('PDF: one tile with its page count and Open PDF, no strip', async () => {
    await show('rec02-pdf');
    expect(id('rec02-pdf')).toHaveTextContent(/PDF · 4 pages/);
    expect(id('rec02-pdf-open')).toBeTruthy();
    absent('rec02-strip');
  });

  it('PDF that would not open: says so', async () => {
    await show('rec02-pdf-failed');
    expect(id('rec02-pdf-failed')).toHaveTextContent(/The PDF didn’t open\. Try again\./);
  });

  it('pages still loading and one that failed (tap to try again)', async () => {
    await show('rec02-thumbs-loading');
    expect(id('rec02-page-1')).toHaveProp('accessibilityLabel', 'Page 1 is loading');
    await screen.unmount();
    await show('rec02-thumb-failed');
    expect(id('rec02-page-2')).toHaveProp('accessibilityLabel', 'Page 2 didn’t load. Tap to try again.');
  });

  it('loading, error with Retry, and not found with a way back', async () => {
    await show('rec02-loading');
    expect(id('rec02-loading')).toBeTruthy();
    await screen.unmount();
    await show('rec02-failed');
    expect(id('rec02-failed')).toHaveTextContent(/This record didn’t load\. Check your connection and try again\./);
    expect(id('rec02-retry')).toBeTruthy();
    await screen.unmount();
    await show('rec02-not-found');
    expect(id('rec02-not-found')).toHaveTextContent(/This record isn’t available\./);
    expect(id('rec02-back-to-docs')).toBeTruthy();
  });

  it('⋯ menu: Change Type, Share Original, Save to Files and Delete Record, then the app\'s Rename', async () => {
    await show('rec02-menu');
    expect(id('rec02-change-type')).toHaveProp('accessibilityLabel', 'Change Type');
    expect(id('rec02-share')).toHaveProp('accessibilityLabel', 'Share Original');
    expect(id('rec02-save')).toHaveProp('accessibilityLabel', 'Save to Files');
    expect(id('rec02-delete')).toHaveProp('accessibilityLabel', 'Delete Record');
    expect(id('rec02-rename')).toHaveProp('accessibilityLabel', 'Rename');
  });

  it('rename sheet, with the problem when the title is empty', async () => {
    await show('rec02-rename');
    expect(id('rec02-rename-input-input').props.value).toBe('Health record · 10 Dec 2026');
    await screen.unmount();
    await show('rec02-rename-error');
    expect(screen.getByText('Enter a title.')).toBeTruthy();
  });

  it('delete asks first: "Delete this record?" with Delete and Cancel', async () => {
    await show('rec02-delete');
    expect(screen.getByText('Delete this record?')).toBeTruthy();
    expect(screen.getByText('The original and everything you checked will be removed from Ayoreni.')).toBeTruthy();
  });

  it('viewer: full-screen over the record, page count, rotate, pager', async () => {
    await show('rec02-viewer');
    expect(await screen.findByTestId('viewer-page')).toBeTruthy();
    expect(id('viewer-count')).toHaveTextContent('Page 2 of 3');
    expect(id('viewer-rotate')).toBeTruthy();
    expect(id('viewer-close')).toBeTruthy();
  });

  it('PDF viewer: the same viewer, drawn on bg.viewer, page 2 of 4 from the render route', async () => {
    await show('rec02-viewer-pdf');
    expect(await screen.findByTestId('viewer-page')).toBeTruthy();
    expect(id('viewer-count')).toHaveTextContent('Page 2 of 4');
    expect(StyleSheet.flatten(id('viewer-backdrop').props.style).backgroundColor).toBe(themes[theme].color.bg.viewer);
  });

  it('PDF viewer: a page that cannot be drawn says so, with Retry', async () => {
    await show('rec02-viewer-pdf-failed');
    expect(await screen.findByTestId('viewer-failed')).toBeTruthy();
    expect(id('viewer-retry')).toBeTruthy();
  });
});

describe('Record detail screen over the API', () => {
  const baseApi = (over: Partial<HealthRecordsApi> = {}): HealthRecordsApi => ({ ...fixtureHealthRecordsApi(), ...over });
  const open = (api: HealthRecordsApi, store = new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000), extra: Partial<React.ComponentProps<typeof RecordDetailScreen>> = {}) =>
    render(<RecordDetailScreen id="rec-new" nav={nav} api={api} store={store} onDeleted={vi.fn()} {...extra} />);

  it('loads the record and one signed link per page, never a stored one', async () => {
    const pageSignedUrl = vi.fn(fixtureHealthRecordsApi().pageSignedUrl);
    await open(baseApi({ pageSignedUrl }));
    expect(await screen.findByTestId('rec02-page-1-image')).toBeTruthy();
    expect(pageSignedUrl).toHaveBeenCalledTimes(3);
    expect(pageSignedUrl.mock.calls[0]).toEqual(['rec-new', 'page-1']);
    expect(id('rec02-page-1-image').props.cachePolicy).toBe('none');
  });

  it('a record that is not there (missing, deleted, someone else’s) is the same not-found state', async () => {
    await open(baseApi({ getRecord: vi.fn().mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'x')) }));
    expect(await screen.findByTestId('rec02-not-found')).toBeTruthy();
  });

  it('a load error offers Retry, and Retry loads it', async () => {
    const getRecord = vi.fn().mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'down')).mockResolvedValue(DETAIL_IMAGES);
    await open(baseApi({ getRecord }));
    await fireEvent.press(await screen.findByTestId('rec02-retry'));
    expect(await screen.findByTestId('rec02-strip')).toBeTruthy();
  });

  it('tapping a page opens the viewer at that page; the pager and Rotate work; Close leaves', async () => {
    await open(baseApi());
    await fireEvent.press(await screen.findByTestId('rec02-page-2'));
    expect(await screen.findByTestId('viewer-page')).toBeTruthy();
    expect(id('viewer-count')).toHaveTextContent('Page 2 of 3');
    expect(id('viewer-page-box').props.style.transform).toEqual(expect.arrayContaining([{ rotate: '0deg' }]));
    await fireEvent.press(id('viewer-rotate'));
    expect(id('viewer-page-box').props.style.transform).toEqual(expect.arrayContaining([{ rotate: '90deg' }]));
    await fireEvent.press(id('viewer-next'));
    expect(id('viewer-count')).toHaveTextContent('Page 3 of 3');
    await waitFor(() => expect(id('viewer-page')).toBeTruthy());
    expect(id('viewer-page-box').props.style.transform).toEqual(expect.arrayContaining([{ rotate: '0deg' }]));
    await fireEvent.press(id('viewer-prev'));
    expect(id('viewer-count')).toHaveTextContent('Page 2 of 3');
    expect(id('viewer-page-box').props.style.transform).toEqual(expect.arrayContaining([{ rotate: '90deg' }]));
    await fireEvent.press(id('viewer-close'));
    absent('viewer-page');
  });

  it('a page link that has run out is fetched again, once, then Retry', async () => {
    const pageSignedUrl = vi.fn(fixtureHealthRecordsApi().pageSignedUrl);
    await open(baseApi({ pageSignedUrl }));
    await fireEvent.press(await screen.findByTestId('rec02-page-1'));
    const image = await screen.findByTestId('viewer-page-image');
    const before = pageSignedUrl.mock.calls.length;
    const firstUri = image.props.source.uri;
    await fireEvent(image, 'error');
    await waitFor(() => expect(pageSignedUrl.mock.calls.length).toBe(before + 1));
    await waitFor(() => expect(screen.getByTestId('viewer-page-image').props.source.uri).not.toBe(firstUri));
    // It fails again: no endless loop, a retry button instead.
    await fireEvent(screen.getByTestId('viewer-page-image'), 'error');
    expect(await screen.findByTestId('viewer-failed')).toBeTruthy();
    await fireEvent.press(id('viewer-retry'));
    await waitFor(() => expect(screen.getByTestId('viewer-page-image')).toBeTruthy());
  });

  it('a PDF opens in the in-app viewer, page by page through the render route, with no openURL', async () => {
    const openURL = vi.spyOn(Linking, 'openURL');
    const pageRenderUrl = vi.fn(fixtureHealthRecordsApi().pageRenderUrl);
    const pageSignedUrl = vi.fn(fixtureHealthRecordsApi().pageSignedUrl);
    await render(<RecordDetailScreen id="rec-pdf" nav={nav} api={baseApi({ getRecord: vi.fn(async () => DETAIL_PDF), pageRenderUrl, pageSignedUrl })} onDeleted={vi.fn()} />);
    await fireEvent.press(await screen.findByTestId('rec02-pdf-open'));
    expect(await screen.findByTestId('viewer-page-image')).toBeTruthy();
    expect(id('viewer-count')).toHaveTextContent('Page 1 of 4');
    expect(pageRenderUrl).toHaveBeenCalledWith('rec-pdf', 'page-1', 1);
    // The image is drawn from a signed link and kept nowhere (D17).
    expect(id('viewer-page-image').props.cachePolicy).toBe('none');
    expect(String(id('viewer-page-image').props.source.uri)).toContain('data:image/svg+xml');
    expect(pageSignedUrl).not.toHaveBeenCalled();
    expect(openURL).not.toHaveBeenCalled();
    await fireEvent.press(id('viewer-next'));
    await waitFor(() => expect(pageRenderUrl).toHaveBeenCalledWith('rec-pdf', 'page-1', 2));
    expect(id('viewer-count')).toHaveTextContent('Page 2 of 4');
    expect(openURL).not.toHaveBeenCalled();
  });

  it('a PDF page whose link has run out is fetched again, once, then offers Retry', async () => {
    const pageRenderUrl = vi.fn(fixtureHealthRecordsApi().pageRenderUrl);
    await render(<RecordDetailScreen id="rec-pdf" nav={nav} api={baseApi({ getRecord: vi.fn(async () => DETAIL_PDF), pageRenderUrl })} onDeleted={vi.fn()} />);
    await fireEvent.press(await screen.findByTestId('rec02-pdf-open'));
    const image = await screen.findByTestId('viewer-page-image');
    const firstUri = image.props.source.uri;
    expect(pageRenderUrl).toHaveBeenCalledTimes(1);
    await fireEvent(image, 'error');
    await waitFor(() => expect(pageRenderUrl).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByTestId('viewer-page-image').props.source.uri).not.toBe(firstUri));
    await fireEvent(screen.getByTestId('viewer-page-image'), 'error');
    expect(await screen.findByTestId('viewer-failed')).toBeTruthy();
    await fireEvent.press(id('viewer-retry'));
    await waitFor(() => expect(pageRenderUrl).toHaveBeenCalledTimes(3));
  });

  it('a PDF page that cannot be drawn (503) shows the viewer failed state with Retry', async () => {
    const pageRenderUrl = vi.fn(async () => {
      throw new ApiError(503, 'RENDER_UNAVAILABLE', 'down');
    });
    await render(<RecordDetailScreen id="rec-pdf" nav={nav} api={baseApi({ getRecord: vi.fn(async () => DETAIL_PDF), pageRenderUrl })} onDeleted={vi.fn()} />);
    await fireEvent.press(await screen.findByTestId('rec02-pdf-open'));
    expect(await screen.findByTestId('viewer-failed')).toBeTruthy();
    expect(id('viewer-retry')).toBeTruthy();
  });

  it('a split record opens only its own pages of the PDF', async () => {
    const pageRenderUrl = vi.fn(fixtureHealthRecordsApi().pageRenderUrl);
    const split = { ...DETAIL_PDF, pageCount: 2, pages: [{ ...DETAIL_PDF.pages[0]!, pdfPageFrom: 3, pdfPageTo: 4 }] };
    await render(<RecordDetailScreen id="rec-pdf" nav={nav} api={baseApi({ getRecord: vi.fn(async () => split), pageRenderUrl })} onDeleted={vi.fn()} />);
    await fireEvent.press(await screen.findByTestId('rec02-pdf-open'));
    await screen.findByTestId('viewer-page-image');
    expect(id('viewer-count')).toHaveTextContent('Page 1 of 2');
    expect(pageRenderUrl).toHaveBeenCalledWith('rec-pdf', 'page-1', 3);
  });

  it('rename: sends the trimmed title and shows the new one; an empty title sends nothing', async () => {
    const renameRecord = vi.fn(async (_i: string, title: string) => ({ ...DETAIL_IMAGES, title, titleIsDefault: false }));
    await open(baseApi({ renameRecord }));
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-rename'));
    await fireEvent.changeText(id('rec02-rename-input-input'), '   ');
    await fireEvent.press(id('rec02-rename-sheet-confirm'));
    expect(screen.getByText('Enter a title.')).toBeTruthy();
    expect(renameRecord).not.toHaveBeenCalled();
    await fireEvent.changeText(id('rec02-rename-input-input'), '  Asha Test blood report  ');
    await fireEvent.press(id('rec02-rename-sheet-confirm'));
    await waitFor(() => expect(renameRecord).toHaveBeenCalledWith('rec-new', 'Asha Test blood report'));
    expect(await screen.findByText('Asha Test blood report')).toBeTruthy();
    absent('rec02-rename-sheet');
  });

  it('rename that fails keeps the sheet open and says so', async () => {
    await open(baseApi({ renameRecord: vi.fn().mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'down')) }));
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-rename'));
    await fireEvent.changeText(id('rec02-rename-input-input'), 'Asha Test report');
    await fireEvent.press(id('rec02-rename-sheet-confirm'));
    expect(await screen.findByText('The new title wasn’t saved. Try again.')).toBeTruthy();
    expect(id('rec02-rename-sheet')).toBeTruthy();
  });

  it('delete: confirm, leave at once, and DELETE goes out only after the 5 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const deleteRecord = vi.fn(async () => {});
    const store = new PendingDeleteStore({ deleteRecord }, 5000);
    const onDeleted = vi.fn();
    await open(baseApi(), store, { onDeleted });
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-delete'));
    await fireEvent.press(id('rec02-delete-confirm'));
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(store.getState().pendingId).toBe('rec-new');
    await act(async () => void (await vi.advanceTimersByTimeAsync(4900)));
    expect(deleteRecord).not.toHaveBeenCalled();
    await act(async () => void (await vi.advanceTimersByTimeAsync(200)));
    expect(deleteRecord).toHaveBeenCalledWith('rec-new');
  });

  it('delete then Undo inside the window: nothing is ever sent', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const deleteRecord = vi.fn(async () => {});
    const store = new PendingDeleteStore({ deleteRecord }, 5000);
    await open(baseApi(), store);
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-delete'));
    await fireEvent.press(id('rec02-delete-confirm'));
    store.undo();
    await act(async () => void (await vi.advanceTimersByTimeAsync(10000)));
    expect(deleteRecord).not.toHaveBeenCalled();
  });

  it('cancelling the delete question sends nothing and starts no window', async () => {
    const store = new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000);
    await open(baseApi(), store);
    await fireEvent.press(await screen.findByTestId('rec02-more'));
    await fireEvent.press(id('rec02-delete'));
    await fireEvent.press(id('rec02-delete-cancel'));
    expect(store.getState().pendingId).toBeNull();
  });
});

// T3-25: a long history comes a page at a time into a virtualised list. Synthetic records only.
describe('Documents paging', () => {
  const online = (children: React.ReactNode) => (
    <ConnectivityContext.Provider value={{ status: 'online', refresh: async () => {}, refreshing: false }}>{children}</ConnectivityContext.Provider>
  );
  const quietStore = () => new PendingDeleteStore({ deleteRecord: vi.fn(async () => {}) }, 5000);
  const record = (n: number) => ({ ...RECORDS_UNREAD[0]!, id: `p${n}`, title: `Testrecord ${n}`, titleIsDefault: false, createdAt: `2026-11-${String(30 - n).padStart(2, '0')}T09:00:00Z` });
  const PAGES: Record<string, { records: ReturnType<typeof record>[]; nextCursor: string | null }> = {
    first: { records: [record(1), record(2)], nextCursor: 'c2' },
    c2: { records: [record(2), record(3)], nextCursor: 'c3' },
    c3: { records: [record(4)], nextCursor: null },
  };
  const paged = () => vi.fn(async (opts?: { cursor?: string | null }) => PAGES[opts?.cursor ?? 'first']!);
  const show = (listRecordsPage: ReturnType<typeof paged>) =>
    render(online(<DocumentsScreen nav={nav} api={{ listRecordsPage }} store={quietStore()} />));
  const end = () => fireEvent(id('rdoc-list'), 'endReached');

  it('loads the next page only when the end is reached, without listing a record twice', async () => {
    const list = paged();
    await show(list);
    expect(await screen.findByTestId('doc-row-p1')).toBeTruthy();
    absent('doc-row-p3');
    expect(list).toHaveBeenCalledTimes(1);
    await end();
    expect(await screen.findByTestId('doc-row-p3')).toBeTruthy();
    expect(screen.getAllByTestId('doc-row-p2')).toHaveLength(1);
    await end();
    expect(await screen.findByTestId('doc-row-p4')).toBeTruthy();
    await end();
    expect(list.mock.calls.map((c) => c[0]?.cursor ?? null)).toEqual([null, 'c2', 'c3']);
  });

  it('search reads every page first, so an old record is found', async () => {
    const list = paged();
    await show(list);
    await screen.findByTestId('doc-row-p1');
    await fireEvent.press(id('rdoc-search'));
    await fireEvent.changeText(id('rdoc-search-input-input'), 'Testrecord 4');
    expect(await screen.findByTestId('doc-row-p4')).toBeTruthy();
    expect(id('rdoc-search-count')).toHaveTextContent(/1 result/);
    expect(list).toHaveBeenCalledTimes(3);
  });

  it('a page that fails never reads as "no match"; Retry finishes the search', async () => {
    let fail = true;
    const list = vi.fn(async (opts?: { cursor?: string | null }) => {
      if (opts?.cursor === 'c2' && fail) throw new ApiError(0, 'NETWORK_ERROR', 'down');
      return PAGES[opts?.cursor ?? 'first']!;
    });
    await show(list);
    await screen.findByTestId('doc-row-p1');
    await fireEvent.press(id('rdoc-search'));
    await fireEvent.changeText(id('rdoc-search-input-input'), 'Testrecord 4');
    expect(await screen.findByTestId('rdoc-more-failed')).toBeTruthy();
    absent('rdoc-search-empty');
    absent('rdoc-search-count');
    fail = false;
    await fireEvent.press(id('rdoc-more-retry'));
    expect(await screen.findByTestId('doc-row-p4')).toBeTruthy();
    absent('rdoc-more-failed');
  });
});
