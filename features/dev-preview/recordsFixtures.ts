// DEV ONLY. Synthetic records for the Phase 8 previews and render tests (Testclinic, Testlab,
// "Testmed A 500 mg"). No real names, providers or values.
import type { DocumentRow, RecordDetail, RecordsSummary } from '../../services/records/records-types';
import type { RecordsApi } from '../../services/records/records-service';
import { ApiError } from '../../services/api/client';
import type { CapturedPage, Selection } from '../capture/captureModel';

const base = {
  restricted: false,
  personTitle: null,
  documentDateEnd: null,
  checkedCount: null,
  totalCount: null,
  extra: null,
  marker: null,
} as const;

export const ROWS: DocumentRow[] = [
  { ...base, id: 'rx1', category: 'PRESCRIPTION', issuer: 'Dr. Testdoc', documentDate: '2026-11-21', addedAt: '2026-11-22T09:30:00Z', status: 'PARTIALLY_VERIFIED', checkedCount: 3, totalCount: 4, extra: null, marker: 'LINKED' },
  { ...base, id: 'lab1', category: 'LAB_REPORT', issuer: 'Testlab Diagnostics', documentDate: '2026-11-18', addedAt: '2026-11-20T09:30:00Z', status: 'UNVERIFIED', checkedCount: 0, totalCount: 12, extra: { kind: 'RESULT_COUNT', count: 12 } },
  { ...base, id: 'stay1', category: 'HOSPITALIZATION', issuer: 'Testcare Hospital', documentDate: '2026-11-03', documentDateEnd: '2026-11-07', addedAt: '2026-11-08T09:30:00Z', status: 'VERIFIED', checkedCount: 9, totalCount: 9 },
  { ...base, id: 'bill1', category: 'BILL', issuer: 'Testcare Hospital', documentDate: '2026-11-07', addedAt: '2026-11-08T10:00:00Z', status: 'VERIFIED', extra: { kind: 'BILL_TOTAL', printedTotal: '123450.00' }, marker: 'LINKED' },
  { ...base, id: 'vac1', category: 'VACCINATION', issuer: 'Testclinic', documentDate: '2026-10-02', addedAt: '2026-10-03T09:30:00Z', status: 'VERIFIED', extra: { kind: 'DOSE_COUNT', count: 3 } },
  { ...base, id: 'gen1', restricted: true, category: null, issuer: null, documentDate: '2026-09-14', addedAt: '2026-09-20T09:30:00Z', status: 'UNVERIFIED' },
  { ...base, id: 'oth1', category: 'OTHER', issuer: null, personTitle: 'Fitness certificate', documentDate: null, addedAt: '2026-08-01T09:30:00Z', status: 'VERIFIED' },
];

export const PENDING = ROWS.filter((r) => r.status !== 'VERIFIED');
export const VERIFIED = ROWS.filter((r) => r.status === 'VERIFIED');

export const SUMMARY: RecordsSummary = { documentsCount: ROWS.length, recent: [ROWS[0]!, ROWS[1]!, ROWS[3]!] };
export const SUMMARY_EMPTY: RecordsSummary = { documentsCount: 0, recent: [] };

export const DETAIL: RecordDetail = {
  ...ROWS[0]!,
  pageCount: 6,
  fileType: 'IMAGE',
  verifiedAt: null,
  groups: [
    {
      key: 'visit',
      title: 'Visit',
      items: [
        { id: 'i1', label: 'Doctor', valueAsWritten: 'Dr. Testdoc', mark: 'CONFIRMED' },
        { id: 'i2', label: 'Date', valueAsWritten: '21/11/2026', mark: 'CONFIRMED' },
      ],
    },
    {
      key: 'medicines',
      title: 'Medicines',
      items: [
        { id: 'i3', label: 'Medicine name', valueAsWritten: 'Testmed A 500 mg', mark: 'CONFIRMED' },
        { id: 'i4', label: 'How often', valueAsWritten: null, mark: 'NOT_CHECKED' },
      ],
    },
  ],
  linked: [ROWS[3]!],
  earlierCopies: 1,
  trackedMedicines: 1,
  history: [
    { at: '2026-11-22T09:30:00Z', code: 'SAVED', count: null },
    { at: '2026-11-22T09:40:00Z', code: 'ITEMS_CHECKED', count: 3 },
  ],
};

export const DETAIL_VERIFIED: RecordDetail = {
  ...DETAIL,
  ...ROWS[2]!,
  pageCount: 2,
  fileType: 'PDF',
  verifiedAt: '2026-11-09T09:30:00Z',
  groups: [{ key: 'stay', title: 'Stay', items: [{ id: 'h1', label: 'Hospital', valueAsWritten: 'Testcare Hospital', mark: 'CONFIRMED' }] }],
  linked: [],
  earlierCopies: 0,
  trackedMedicines: 0,
  history: [{ at: '2026-11-09T09:30:00Z', code: 'VERIFIED', count: null }],
};

export const DETAIL_RESTRICTED: RecordDetail = { ...DETAIL, ...ROWS[5]!, groups: [], linked: [], trackedMedicines: 0, earlierCopies: 0, pageCount: 3, fileType: 'PDF' };

/** A fake API over the fixtures. `never` keeps every call pending (loading states). */
export function fixtureRecordsApi(opts: { summary?: RecordsSummary; rows?: DocumentRow[]; detail?: RecordDetail | null; fail?: boolean; never?: boolean } = {}): RecordsApi {
  const wait = <T,>(value: () => T): Promise<T> =>
    opts.never ? new Promise<T>(() => {}) : opts.fail ? Promise.reject(new Error('offline')) : Promise.resolve().then(value);
  const rows = opts.rows ?? ROWS;
  return {
    summary: () => wait(() => opts.summary ?? SUMMARY),
    documents: (q) =>
      wait(() => {
        let items = rows;
        if (q.q) items = items.filter((r) => !r.restricted && `${r.issuer ?? ''} ${r.personTitle ?? ''} ${r.category ?? ''}`.toLowerCase().includes(q.q!.toLowerCase()));
        else {
          if (q.filter === 'pending') items = items.filter((r) => r.status !== 'VERIFIED');
          if (q.filter === 'verified') items = items.filter((r) => r.status === 'VERIFIED');
          if (q.types.length) items = items.filter((r) => (r.restricted ? q.types.includes('GENETIC') : r.category !== null && q.types.includes(r.category)));
        }
        if (q.sort === 'addedAt') items = [...items].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
        return { items, pendingCount: rows.filter((r) => r.status !== 'VERIFIED').length };
      }),
    pendingCount: () => wait(() => rows.filter((r) => r.status !== 'VERIFIED').length),
    record: (id) =>
      wait(() => {
        const d = opts.detail === undefined ? DETAIL : opts.detail;
        if (!d) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        return { ...d, id };
      }),
    deleteRecord: () => wait(() => undefined),
    restoreRecord: () => wait(() => undefined),
    originalUrl: () => wait(() => 'https://files.test/original'),
    startStagedUpload: () => wait(() => ({ stagedUploadId: 's1', pages: [], readingCopyUploadUrl: 'rc', expiresInSeconds: 900 })),
    completeStagedUpload: () => wait(() => ({ stagedUploadId: 's1', exactCopyOf: null })),
    cancelStagedUpload: () => wait(() => undefined),
  };
}

// A neutral grey page drawn as an SVG, so the previews show thumbnails without any real image.
const PAGE_SVG = (label: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#eef2f6"/><rect x="60" y="80" width="480" height="24" fill="#cbd5e1"/><rect x="60" y="140" width="380" height="16" fill="#dbe3ec"/><rect x="60" y="180" width="420" height="16" fill="#dbe3ec"/><rect x="60" y="220" width="300" height="16" fill="#dbe3ec"/><text x="300" y="700" font-family="sans-serif" font-size="64" fill="#94a3b8" text-anchor="middle">${label}</text></svg>`,
  )}`;

export const page = (i: number, over: Partial<CapturedPage> = {}): CapturedPage => ({
  key: `p${i}`,
  uri: PAGE_SVG(String(i)),
  source: i === 1 ? 'camera' : 'photos',
  mimeType: 'image/jpeg',
  sizeBytes: 200000,
  assetId: `asset-${i}`,
  rotation: 0,
  ...over,
});

export const THREE_PAGES: Selection = { pages: [page(1), page(2), page(3)] };
export const TEN_PAGES: Selection = { pages: Array.from({ length: 10 }, (_, i) => page(i + 1)) };
export const ONE_PDF: Selection = { pages: [page(1, { source: 'file', mimeType: 'application/pdf', assetId: null, pdfPages: 4 })] };
