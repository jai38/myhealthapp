// Phase 8 tasks 9–12, rendered over the synthetic fixtures with a fake records API (no network):
// R-00 Records home, R-DOC-01 Documents, R-DOC-02 Record detail, S-RX-01/02 capture and upload,
// and the S06 v1.1 "Records to Review" row. Synthetic data only ("Testlab", "Testmed A 500 mg").
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { t } from '../../design/strings';
import { DocumentsScreen, RecordDetailScreen, RecordsHomeScreen, type RecordsNav } from '../../features/recordsLibrary/RecordsContainers';
import { RecordsToReviewRow } from '../../features/recordsLibrary/RecordsToReview';
import { CaptureFlow } from '../../features/capture/CaptureFlow';
import type { UploadDeps } from '../../features/capture/stagedUpload';
import { DETAIL, DETAIL_RESTRICTED, DETAIL_VERIFIED, ROWS, SUMMARY_EMPTY, THREE_PAGES, fixtureRecordsApi } from '../../features/dev-preview/recordsFixtures';
import type { RecordsApi } from '../../services/records/records-service';

const nav = (): RecordsNav & { [k: string]: ReturnType<typeof vi.fn> } =>
  ({ openDocuments: vi.fn(), openRecord: vi.fn(), addRecord: vi.fn(), back: vi.fn() }) as never;

describe('R-00 Records home', () => {
  it('shows Documents with its count and the three most recent', async () => {
    const n = nav();
    await render(<RecordsHomeScreen nav={n} api={fixtureRecordsApi()} />);
    await screen.findByTestId('r00-recent');
    expect(screen.getByTestId('r00-documents')).toHaveTextContent(/7 documents/);
    expect(screen.getByTestId('r00-recent-rx1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('r00-documents'));
    expect(n.openDocuments).toHaveBeenCalled();
  });

  it('renders only rows with a working destination: no placeholder sections (owner, 29 Nov)', async () => {
    const n = nav();
    await render(<RecordsHomeScreen nav={n} api={fixtureRecordsApi()} />);
    await screen.findByTestId('r00-recent');
    const sections = screen.getByTestId('r00-sections');
    const rows = within(sections).getAllByRole('button');
    expect(rows.map((r) => r.props.testID)).toEqual(['r00-documents']);
    for (const row of rows) {
      expect(row.props.accessibilityState?.disabled).not.toBe(true);
      expect(typeof row.props.onPress).toBe('function');
    }
    expect(screen.queryByText(/Coming soon/i)).toBeNull();
    for (const gone of ['Medical Timeline', 'Medical Conditions', 'Health Measurements']) expect(screen.queryByText(gone)).toBeNull();
  });

  it('shows the empty card with no recent list', async () => {
    await render(<RecordsHomeScreen nav={nav()} api={fixtureRecordsApi({ summary: SUMMARY_EMPTY })} />);
    await screen.findByTestId('r00-empty');
    expect(screen.queryByTestId('r00-recent')).toBeNull();
  });

  it('offers Try Again when loading fails', async () => {
    await render(<RecordsHomeScreen nav={nav()} api={fixtureRecordsApi({ fail: true })} />);
    await screen.findByTestId('r00-failed');
  });
});

describe('R-DOC-01 Documents', () => {
  it('groups by month, labels the pending filter with its count and filters on tap', async () => {
    await render(<DocumentsScreen nav={nav()} api={fixtureRecordsApi()} searchDelayMs={0} />);
    await screen.findByTestId('doc-row-rx1');
    expect(screen.getByText('November 2026')).toBeTruthy();
    expect(screen.getByTestId('rdoc-filter-pending')).toHaveTextContent('Pending Verification 3');
    await fireEvent.press(screen.getByTestId('rdoc-filter-pending'));
    await waitFor(() => expect(screen.queryByTestId('doc-row-stay1')).toBeNull());
    expect(screen.getByTestId('doc-row-lab1')).toBeTruthy();
  });

  it('shows a restricted record with no type, issuer or values', async () => {
    await render(<DocumentsScreen nav={nav()} api={fixtureRecordsApi()} searchDelayMs={0} />);
    const row = await screen.findByTestId('doc-row-gen1');
    expect(row).toHaveTextContent(/Restricted record/);
    expect(row).not.toHaveTextContent(/Genetic/);
  });

  it('shows the printed bill total as written, never recomputed', async () => {
    await render(<DocumentsScreen nav={nav()} api={fixtureRecordsApi()} searchDelayMs={0} />);
    expect(await screen.findByTestId('doc-row-bill1')).toHaveTextContent(/₹1,23,450/);
  });

  it('says nothing matched and offers Reset when the type filter finds nothing', async () => {
    await render(<DocumentsScreen nav={nav()} api={fixtureRecordsApi({ rows: [ROWS[0]!] })} searchDelayMs={0} />);
    await screen.findByTestId('doc-row-rx1');
    await fireEvent.press(screen.getByTestId('rdoc-filter-verified'));
    await screen.findByTestId('rdoc-empty-verified');
  });
});

describe('R-DOC-02 Record detail', () => {
  const show = async (detail = DETAIL, api?: RecordsApi) => {
    const deleted = vi.fn();
    const openUrl = vi.fn(async () => {});
    await render(<RecordDetailScreen id="rx1" nav={nav()} api={api ?? fixtureRecordsApi({ detail })} openUrl={openUrl} onDeleted={deleted} />);
    return { deleted, openUrl };
  };

  it('shows what was checked with values as written, and a Not checked item as not checked', async () => {
    await show();
    await screen.findByTestId('rec02-checked');
    expect(screen.getByTestId('rec02-item-i3')).toHaveTextContent(/Testmed A 500 mg/);
    expect(screen.getByTestId('rec02-item-i4')).not.toHaveTextContent(/Confirmed/);
    expect(screen.getByTestId('rec02-status')).toHaveTextContent(/Partially Verified/);
  });

  it('opens the original through a short-lived link', async () => {
    const { openUrl } = await show();
    await fireEvent.press(await screen.findByTestId('rec02-view-original'));
    await waitFor(() => expect(openUrl).toHaveBeenCalledWith('https://files.test/original'));
  });

  it('warns about tracked medicines only when there are some, then deletes', async () => {
    const { deleted } = await show();
    await fireEvent.press(await screen.findByTestId('rec02-menu'));
    await fireEvent.press(screen.getByTestId('rec02-delete'));
    expect(screen.getByTestId('rec02-delete-meds')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('rec02-delete-confirm'));
    await waitFor(() => expect(deleted).toHaveBeenCalledWith('rx1'));
  });

  it('leaves the medicines line out for a record with none', async () => {
    await show(DETAIL_VERIFIED);
    await fireEvent.press(await screen.findByTestId('rec02-menu'));
    await fireEvent.press(screen.getByTestId('rec02-delete'));
    expect(screen.queryByTestId('rec02-delete-meds')).toBeNull();
  });

  it('shows a restricted record without its contents', async () => {
    await show(DETAIL_RESTRICTED);
    await screen.findByTestId('rec02-restricted');
    expect(screen.queryByTestId('rec02-checked')).toBeNull();
    expect(screen.queryByText(/Testmed/)).toBeNull();
  });

  it('treats a 404 as not found (another patient’s record looks the same)', async () => {
    await show(DETAIL, fixtureRecordsApi({ detail: null }));
    await screen.findByTestId('rec02-not-found');
  });
});

describe('S-RX-01 / S-RX-02 capture', () => {
  const deps: UploadDeps = {
    readBytes: async () => new Uint8Array([1]),
    sha256: async () => 'ab'.repeat(32),
    buildReadingCopy: async () => new Uint8Array([1, 2]),
    put: async () => {},
  };
  const pickers = {
    takePhoto: vi.fn(async () => ({ kind: 'cancelled' as const })),
    choosePhotos: vi.fn(async () => ({ kind: 'pages' as const, pages: THREE_PAGES.pages })),
    uploadFile: vi.fn(async () => ({ kind: 'cancelled' as const })),
  };

  it('keeps Continue off until a page is picked, then lists the pages', async () => {
    await render(<CaptureFlow name="Asha Test" pickers={pickers as never} uploadDeps={deps} api={fixtureRecordsApi()} openSettings={() => {}} onExit={() => {}} onViewSaved={() => {}} />);
    expect(screen.getByTestId('srx01-continue').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('srx01-photos'));
    await screen.findByTestId('srx01-page-3');
    expect(screen.getByTestId('srx01-count')).toHaveTextContent('3 pages');
    expect(screen.getByTestId('srx01-continue').props.accessibilityState?.disabled).not.toBe(true);
  });

  it('asks before discarding picked pages', async () => {
    const exit = vi.fn();
    await render(<CaptureFlow name="Asha Test" pickers={pickers as never} uploadDeps={deps} api={fixtureRecordsApi()} openSettings={() => {}} onExit={exit} onViewSaved={() => {}} initial={{ step: 'add', selection: THREE_PAGES }} />);
    await fireEvent.press(screen.getByTestId('srx01-back'));
    expect(screen.getByTestId('srx01-discard')).toBeTruthy();
    expect(exit).not.toHaveBeenCalled();
  });

  it('uploads from S-RX-02 and says it is uploaded, not verified', async () => {
    await render(<CaptureFlow name="Asha Test" pickers={pickers as never} uploadDeps={deps} api={fixtureRecordsApi()} openSettings={() => {}} onExit={() => {}} onViewSaved={() => {}} initial={{ step: 'review', selection: THREE_PAGES }} />);
    await fireEvent.press(screen.getByTestId('srx02-continue'));
    const done = await screen.findByTestId('srx02-uploaded');
    expect(done).not.toHaveTextContent(/Verified/);
  });

  it('offers the saved record when the server finds an exact copy', async () => {
    const api = fixtureRecordsApi();
    api.completeStagedUpload = async () => ({
      stagedUploadId: 's1',
      exactCopyOf: { documentId: 'rx1', category: 'PRESCRIPTION', documentDate: '2026-11-21', addedAt: '2026-11-22T09:30:00Z', pageCount: 3, restricted: false },
    });
    const cancel = vi.spyOn(api, 'cancelStagedUpload');
    const viewSaved = vi.fn();
    await render(<CaptureFlow name="Asha Test" pickers={pickers as never} uploadDeps={deps} api={api} openSettings={() => {}} onExit={() => {}} onViewSaved={viewSaved} initial={{ step: 'review', selection: THREE_PAGES }} />);
    await fireEvent.press(screen.getByTestId('srx02-continue'));
    await fireEvent.press(await screen.findByTestId('srx02-dup-view'));
    expect(viewSaved).toHaveBeenCalledWith('rx1');
    expect(cancel).toHaveBeenCalledWith('s1');
  });
});

describe('S06 v1.1 Records to Review row', () => {
  it('shows the count and is hidden at zero', async () => {
    const { rerender } = await render(<RecordsToReviewRow count={3} stale={false} onPress={() => {}} />);
    expect(screen.getByTestId('records-review-row')).toHaveTextContent(/3/);
    await rerender(<RecordsToReviewRow count={0} stale={false} onPress={() => {}} />);
    expect(screen.queryByTestId('records-review-row')).toBeNull();
  });

  it('says the count may be out of date when it could not refresh', async () => {
    await render(<RecordsToReviewRow count={2} stale onPress={() => {}} />);
    expect(screen.getByTestId('records-review-row')).toHaveTextContent(new RegExp(t('records.mayBeStale')));
  });
});
