// Phase 8 records library: display rules, the draft API client (backend issue #15) and the dev
// switch. Synthetic rows only.
//
// Clinical and privacy rules covered here:
//   - The upload date is never a document's date: undated rows go under "Date unknown".
//   - A bill total is the printed figure, regrouped for reading, never recomputed or rounded.
//   - A restricted record shows no type, issuer or title, and no extra.
//   - No patient id is ever sent; replies that don't match are refused.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../services/api/client';
import { createRecordsApi, documentQueryString } from '../services/records/records-service';
import type { DocumentRow } from '../services/records/records-types';
import { isRecordsLibraryEnabled } from '../services/config/recordsLibrary';
import {
  documentsCountText,
  extraText,
  formatAddedAt,
  formatPrintedRupees,
  formatRange,
  groupRows,
  pendingAction,
  reviewRowSubtitle,
  rowA11y,
  rowDetail,
  rowTitle,
  statusView,
} from '../features/recordsLibrary/recordsModel';

const row = (over: Partial<DocumentRow> = {}): DocumentRow => ({
  id: 'd1',
  restricted: false,
  category: 'PRESCRIPTION',
  issuer: 'Testclinic',
  personTitle: null,
  documentDate: '2026-11-21',
  documentDateEnd: null,
  addedAt: '2026-11-22T10:00:00Z',
  status: 'VERIFIED',
  checkedCount: 4,
  totalCount: 4,
  extra: null,
  marker: null,
  ...over,
});

describe('row titles and details', () => {
  it('builds "Type · Issuer", or the type alone, or the person’s own title for Other', () => {
    expect(rowTitle(row())).toBe('Prescription · Testclinic');
    expect(rowTitle(row({ category: 'LAB_REPORT', issuer: null }))).toBe('Lab Report');
    expect(rowTitle(row({ category: 'OTHER', personTitle: 'Fitness certificate' }))).toBe('Fitness certificate');
    expect(rowTitle(row({ category: 'OTHER', personTitle: '  ' }))).toBe('Other Document · Testclinic');
  });

  it('shows a restricted record as "Restricted record" with its date only', () => {
    const r = row({ restricted: true, category: null, issuer: null, extra: { kind: 'RESULT_COUNT', count: 3 } });
    expect(rowTitle(r)).toBe('Restricted record');
    expect(rowDetail(r)).toBe('21 Nov 2026');
    expect(rowA11y(r)).not.toMatch(/Prescription|Testclinic|results/);
  });

  it('never uses the upload date as the document date', () => {
    const r = row({ documentDate: null });
    expect(rowDetail(r)).toBe('Date unknown');
    expect(rowDetail(r)).not.toContain('22 Nov');
  });

  it('writes stay ranges', () => {
    expect(formatRange('2026-11-03', '2026-11-07')).toBe('3–7 Nov 2026');
    expect(formatRange('2026-10-30', '2026-11-02')).toBe('30 Oct – 2 Nov 2026');
    expect(formatRange('2025-12-30', '2026-01-02')).toBe('30 Dec 2025 – 2 Jan 2026');
    expect(formatRange('2026-11-03', null)).toBe('3 Nov 2026');
    expect(formatRange(null, '2026-11-07')).toBeNull();
  });

  it('adds one extra: doses, results or the printed bill total', () => {
    expect(rowDetail(row({ category: 'VACCINATION', extra: { kind: 'DOSE_COUNT', count: 3 } }))).toBe('21 Nov 2026 · 3 doses');
    expect(extraText({ kind: 'DOSE_COUNT', count: 1 })).toBe('1 dose');
    expect(extraText({ kind: 'RESULT_COUNT', count: 12 })).toBe('12 results');
    expect(extraText({ kind: 'BILL_TOTAL', printedTotal: '123450.00' })).toBe('₹1,23,450');
  });

  it('regroups a printed total without recomputing or rounding it', () => {
    expect(formatPrintedRupees('123450.00')).toBe('₹1,23,450');
    expect(formatPrintedRupees('99.5')).toBe('₹99.50');
    expect(formatPrintedRupees('12345678.99')).toBe('₹1,23,45,678.99');
    expect(formatPrintedRupees('999')).toBe('₹999');
    expect(formatPrintedRupees('0.05')).toBe('₹0.05');
    expect(formatPrintedRupees('1,000')).toBeNull();
  });

  it('labels the added date only as a date, from its timestamp', () => {
    expect(formatAddedAt('2026-11-22T10:00:00')).toBe('22 Nov 2026');
    expect(formatAddedAt('not a date')).toBeNull();
  });
});

describe('status', () => {
  it('is a word and an icon, with progress or "Not checked yet"', () => {
    expect(statusView(row())).toMatchObject({ label: 'Verified', icon: 'checkmark-circle', detail: null });
    expect(statusView(row({ status: 'PARTIALLY_VERIFIED', checkedCount: 3 }))).toMatchObject({ label: 'Partially Verified', detail: '3 of 4 checked' });
    expect(statusView(row({ status: 'UNVERIFIED', checkedCount: 0 }))).toMatchObject({ label: 'Unverified', detail: 'Not checked yet' });
  });

  it('hides progress counts on a restricted record', () => {
    expect(statusView(row({ restricted: true, status: 'PARTIALLY_VERIFIED', checkedCount: 1 })).detail).toBeNull();
  });

  it('offers Verify or Continue on pending rows only', () => {
    expect(pendingAction('UNVERIFIED')).toBe('verify');
    expect(pendingAction('PARTIALLY_VERIFIED')).toBe('continue');
    expect(pendingAction('VERIFIED')).toBeNull();
  });
});

describe('grouping', () => {
  const rows = [
    row({ id: 'a', documentDate: '2026-10-02' }),
    row({ id: 'b', documentDate: null }),
    row({ id: 'c', documentDate: '2026-11-21' }),
    row({ id: 'd', documentDate: '2026-11-03' }),
  ];

  it('groups by month of the document date, newest first, with "Date unknown" last', () => {
    const groups = groupRows(rows, 'documentDate');
    expect(groups.map((g) => g.title)).toEqual(['November 2026', 'October 2026', 'Date unknown']);
    expect(groups[0]!.rows.map((r) => r.id)).toEqual(['c', 'd']);
    expect(groups[2]!.rows.map((r) => r.id)).toEqual(['b']);
  });

  it('keeps the server’s order when sorted by recently added', () => {
    const groups = groupRows(rows, 'addedAt');
    expect(groups).toHaveLength(1);
    expect(groups[0]!.rows.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('has no groups for no rows', () => {
    expect(groupRows([], 'documentDate')).toEqual([]);
  });
});

describe('counts', () => {
  it('words the R-00 Documents row without a pending count', () => {
    expect(documentsCountText(0)).toBe('Nothing yet');
    expect(documentsCountText(1)).toBe('1 document');
    expect(documentsCountText(24)).toBe('24 documents');
  });

  it('words the Records to Review row, with the offline note', () => {
    expect(reviewRowSubtitle(1, false)).toBe('1 document requires verification');
    expect(reviewRowSubtitle(3, false)).toBe('3 documents require verification');
    expect(reviewRowSubtitle(3, true)).toBe('3 documents require verification · may not be up to date');
  });
});

describe('records API client (draft shapes, issue #15)', () => {
  afterEach(() => vi.unstubAllGlobals());

  function setup(reply: (url: string, init: RequestInit) => { status?: number; body?: unknown }) {
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        const r = reply(url, init);
        const status = r.status ?? 200;
        return {
          ok: status >= 200 && status < 300,
          status,
          json: async () => {
            if (r.body === undefined) throw new Error('no body');
            return r.body;
          },
        } as Response;
      }),
    );
    const client = new ApiClient({ baseUrl: 'https://api.test/api/v1', getToken: async () => 'tok' });
    return { api: createRecordsApi(client), calls };
  }

  it('builds the list query, leaving out empty facets', () => {
    expect(documentQueryString({ filter: 'pending', types: [], sort: 'documentDate' })).toBe('filter=pending&sort=documentDate');
    expect(documentQueryString({ filter: 'all', types: ['LAB_REPORT', 'BILL'], sort: 'addedAt', q: ' test med ' })).toBe(
      'filter=all&sort=addedAt&types=LAB_REPORT,BILL&q=test%20med',
    );
  });

  it('reads the list and never sends a patient id', async () => {
    const { api, calls } = setup(() => ({ body: { data: { items: [row()], pendingCount: 2 } } }));
    const list = await api.documents({ filter: 'all', types: [], sort: 'documentDate' });
    expect(list.pendingCount).toBe(2);
    expect(calls[0]!.url).toBe('https://api.test/api/v1/records/documents?filter=all&sort=documentDate');
    for (const c of calls) {
      expect(c.url).not.toMatch(/patientProfileId/i);
      expect(String(c.init.body ?? '')).not.toMatch(/patientProfileId/i);
    }
  });

  it('refuses a reply that doesn’t match', async () => {
    const { api } = setup(() => ({ body: { data: { items: [{ id: 'x' }], pendingCount: 0 } } }));
    await expect(api.documents({ filter: 'all', types: [], sort: 'documentDate' })).rejects.toMatchObject({ code: 'SCHEMA_VALIDATION_ERROR' });
  });

  it('refuses a bill total that isn’t a plain printed decimal', async () => {
    const { api } = setup(() => ({ body: { data: { documentsCount: 1, recent: [row({ extra: { kind: 'BILL_TOTAL', printedTotal: '1,23,450' } })] } } }));
    await expect(api.summary()).rejects.toMatchObject({ code: 'SCHEMA_VALIDATION_ERROR' });
  });

  it('refuses an original link that lasts more than 5 minutes (C4)', async () => {
    const { api } = setup(() => ({ body: { data: { signedUrl: 'https://files.test/x', expiresInSeconds: 301 } } }));
    await expect(api.originalUrl('d1', 1)).rejects.toMatchObject({ code: 'SCHEMA_VALIDATION_ERROR' });
  });

  it('runs the staged upload as start, complete and cancel, keeping the client upload id', async () => {
    const { api, calls } = setup((url) => {
      if (url.endsWith('/records/staged-uploads')) {
        return { body: { data: { stagedUploadId: 's1', pages: [{ index: 0, uploadSignedUrl: 'https://files.test/p0' }], readingCopyUploadUrl: 'https://files.test/rc', expiresInSeconds: 900 } } };
      }
      if (url.endsWith('/complete')) return { body: { data: { stagedUploadId: 's1', exactCopyOf: null } } };
      return { status: 204 };
    });
    const intent = await api.startStagedUpload('cu-1', [{ mimeType: 'image/jpeg', fileSizeBytes: 1000, sha256: 'ab'.repeat(32) }], {
      mimeType: 'application/pdf',
      fileSizeBytes: 2000,
      sha256: 'cd'.repeat(32),
    });
    expect(intent.stagedUploadId).toBe('s1');
    expect(JSON.parse(String(calls[0]!.init.body))).toMatchObject({ clientUploadId: 'cu-1' });
    const done = await api.completeStagedUpload('s1', [{ original: 0, rotation: 90 }]);
    expect(done.exactCopyOf).toBeNull();
    await api.cancelStagedUpload('s1');
    expect(calls[2]!.init.method).toBe('DELETE');
    expect(calls[2]!.url).toBe('https://api.test/api/v1/records/staged-uploads/s1');
  });
});

describe('dev switch', () => {
  it('is off in production whatever the flag says, and on only for "on" elsewhere', () => {
    expect(isRecordsLibraryEnabled({ appEnv: 'prod', recordsLibrary: 'on' })).toBe(false);
    expect(isRecordsLibraryEnabled({ appEnv: 'dev', recordsLibrary: 'on' })).toBe(true);
    expect(isRecordsLibraryEnabled({ appEnv: 'local', recordsLibrary: ' ON ' })).toBe(true);
    expect(isRecordsLibraryEnabled({ appEnv: 'dev', recordsLibrary: 'off' })).toBe(false);
    expect(isRecordsLibraryEnabled({ appEnv: 'dev' })).toBe(false);
  });
});
