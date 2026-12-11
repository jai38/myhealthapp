// DEV ONLY. Synthetic health records for the Documents and Record detail previews and render
// tests ("Asha Test", generic titles). No real names, providers or values.
import type { HealthRecord, HealthRecordDetail, HealthRecordsApi, RecordPage } from '../../services/records/health-records-service';
import { ApiError } from '../../services/api/client';
import type { CapturedPage, Selection } from '../capture/captureModel';

// A record as it was in Phase 4: made, never read. The Phase 5 states are in readingFixtures.ts.
const base = {
  status: 'NOT_READ',
  readingStatus: 'not_read',
  verificationStatus: 'unverified',
  documentType: null,
  typeConfirmed: false,
  saved: false,
  isRestricted: false,
  titleIsDefault: false,
  updatedAt: '2026-12-10T09:30:00Z',
} as const;

export const RECORDS: HealthRecord[] = [
  { ...base, id: 'rec-new', title: 'Health record · 10 Dec 2026', titleIsDefault: true, documentDate: null, fileType: 'IMAGES', pageCount: 3, createdAt: '2026-12-10T09:30:00Z' },
  { ...base, id: 'rec-lab', title: 'Asha Test blood report', documentDate: '2026-11-18', fileType: 'IMAGES', pageCount: 2, createdAt: '2026-11-20T09:30:00Z' },
  { ...base, id: 'rec-pdf', title: 'Asha Test discharge summary', documentDate: '2026-11-03', fileType: 'PDF', pageCount: 4, createdAt: '2026-11-08T09:30:00Z' },
  { ...base, id: 'rec-old', title: 'Asha Test prescription', documentDate: '2026-10-02', fileType: 'IMAGES', pageCount: 1, createdAt: '2026-10-03T09:30:00Z' },
  { ...base, id: 'rec-new2', title: 'Health record · 8 Dec 2026', titleIsDefault: true, documentDate: null, fileType: 'IMAGES', pageCount: 1, createdAt: '2026-12-08T09:30:00Z' },
];
/** Every record as the API returns them in Phase 4: no document date yet (D2). */
export const RECORDS_UNREAD: HealthRecord[] = RECORDS.map((r) => ({ ...r, documentDate: null }));

const pageOf = (n: number, over: Partial<RecordPage> = {}): RecordPage => ({
  id: `page-${n}`,
  position: n,
  mimeType: 'image/jpeg',
  fileSizeBytes: 200000,
  imageWidth: 1200,
  imageHeight: 1600,
  pdfPageCount: null,
  ...over,
});

export const DETAIL_IMAGES: HealthRecordDetail = { ...RECORDS[0]!, pages: [pageOf(1), pageOf(2), pageOf(3)] };
export const DETAIL_ONE_PAGE: HealthRecordDetail = { ...RECORDS[4]!, pages: [pageOf(1)] };
export const DETAIL_PDF: HealthRecordDetail = {
  ...RECORDS[2]!,
  pages: [pageOf(1, { mimeType: 'application/pdf', imageWidth: null, imageHeight: null, pdfPageCount: 4, fileSizeBytes: 1468006 })],
};

const notInFixture = () => Promise.reject(new ApiError(404, 'NOT_FOUND', 'Not part of this fixture'));
/** The Phase 5 routes, for a fixture that only serves Documents. readingFixtures.ts has the real fake. */
const READING_ROUTES_UNUSED: Pick<
  HealthRecordsApi,
  'getReading' | 'readAgain' | 'confirmType' | 'splitRecord' | 'editItem' | 'confirmItem' | 'unableItem' | 'removeItem' | 'restoreItem' | 'addItem' | 'confirmGroup' | 'decideSection' | 'saveRecord' | 'notMine'
> = {
  getReading: () => Promise.resolve(null),
  readAgain: notInFixture,
  confirmType: notInFixture,
  splitRecord: notInFixture,
  editItem: notInFixture,
  confirmItem: notInFixture,
  unableItem: notInFixture,
  removeItem: notInFixture,
  restoreItem: notInFixture,
  addItem: notInFixture,
  confirmGroup: notInFixture,
  decideSection: notInFixture,
  saveRecord: notInFixture,
  notMine: notInFixture,
};

const wait = <T,>(fn: () => T): Promise<T> => new Promise((resolve, reject) => setTimeout(() => { try { resolve(fn()); } catch (e) { reject(e); } }, 0));

/** A fake records API over the fixtures. Nothing leaves the page. */
export function fixtureHealthRecordsApi(
  opts: { records?: HealthRecord[]; detail?: HealthRecordDetail | null; fail?: boolean; never?: boolean; expiresInSeconds?: number } = {},
): HealthRecordsApi {
  const pending = <T,>(fn: () => T) => (opts.never ? new Promise<T>(() => {}) : wait(fn));
  const down = () => {
    if (opts.fail) throw new ApiError(0, 'NETWORK_ERROR', 'down');
  };
  let n = 0;
  return {
    uploadIntent: () => pending(() => ({ storageKey: 'documents/p/1', uploadSignedUrl: 'https://files.test/1', expiresInSeconds: 900 })),
    confirmUpload: () => pending(() => 'doc-1'),
    createRecord: () => pending(() => DETAIL_IMAGES),
    ...READING_ROUTES_UNUSED,
    listRecords: (o) => pending(() => (down(), (opts.records ?? RECORDS).filter((r) => !o?.pending || (r.saved && r.verificationStatus !== 'verified')))),
    getRecord: (id) =>
      pending(() => {
        down();
        const d = opts.detail === undefined ? DETAIL_IMAGES : opts.detail;
        if (!d) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        return { ...d, id };
      }),
    renameRecord: (id, title) => pending(() => ({ ...(opts.detail ?? DETAIL_IMAGES), id, title, titleIsDefault: false })),
    deleteRecord: () => pending(() => undefined),
    pageSignedUrl: (_id, pageId) =>
      pending(() => ({ signedUrl: PAGE_SVG(`${pageId}-${++n}`), expiresInSeconds: opts.expiresInSeconds ?? 900, mimeType: 'image/jpeg' })),
    pageRenderUrl: (_id, pageId, page) =>
      pending(() => ({ signedUrl: PAGE_SVG(`${pageId} p${page}-${++n}`), expiresInSeconds: opts.expiresInSeconds ?? 900, mimeType: 'image/png' })),
  };
}

// A neutral grey page drawn as an SVG, so the previews show thumbnails without any real image.
export const PAGE_SVG = (label: string) =>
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
  ...over,
});

export const THREE_PAGES: Selection = { pages: [page(1), page(2), page(3)] };
export const TEN_PAGES: Selection = { pages: Array.from({ length: 10 }, (_, i) => page(i + 1)) };
export const ONE_PDF: Selection = { pages: [page(1, { source: 'file', mimeType: 'application/pdf', assetId: null, pdfPages: 4, name: 'Prescription-12-Oct.pdf', sizeBytes: 1468006 })] };
