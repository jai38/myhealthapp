// S-RX-01 (Plan v2 Phase 4): selection rules, the device file checks and the record upload
// (intent, PUT, confirm with a checksum, then POST /records in page order).
import { describe, expect, it, vi } from 'vitest';
import {
  captureCounts,
  EMPTY_SELECTION,
  MAX_PAGES,
  addFile,
  addImages,
  canContinue,
  checkFile,
  formatSize,
  isPdf,
  pageTotal,
  readPdfFacts,
  removeAt,
  type CapturedPage,
} from '../features/capture/captureModel';
import { genericFileName, putHeaders, runRecordUpload, UploadAlreadyDone, UploadPutError, UploadRejected, type UploadDeps } from '../features/capture/recordUpload';
import { ApiError } from '../services/api/client';
import type { HealthRecordsApi } from '../services/records/health-records-service';

let n = 0;
const photo = (over: Partial<CapturedPage> = {}): CapturedPage => ({
  key: `k${n++}`,
  uri: `file:///p${n}.jpg`,
  source: 'photos',
  mimeType: 'image/jpeg',
  sizeBytes: 1000,
  assetId: `a${n}`,
  ...over,
});
const pdf = (pages = 3): CapturedPage => photo({ source: 'file', mimeType: 'application/pdf', assetId: null, pdfPages: pages });

describe('S-RX-01 selection', () => {
  it('adds photos in order and skips one picked twice', () => {
    const a = photo();
    const first = addImages(EMPTY_SELECTION, [a, photo()]);
    expect(first.selection.pages).toHaveLength(2);
    const again = addImages(first.selection, [{ ...a, key: 'other' }]);
    expect(again.selection.pages).toHaveLength(2);
    expect(again.message).toBe('Already added');
  });

  it('stops at 10 pages', () => {
    const r = addImages(EMPTY_SELECTION, Array.from({ length: 12 }, () => photo()));
    expect(r.selection.pages).toHaveLength(MAX_PAGES);
    expect(r.message).toBe('Up to 10 pages per record');
  });

  it('keeps a PDF on its own: no photos with it, no PDF with photos', () => {
    const withPdf = addFile(EMPTY_SELECTION, pdf(4)).selection;
    expect(isPdf(withPdf)).toBe(true);
    expect(pageTotal(withPdf)).toBe(4);
    expect(addImages(withPdf, [photo()]).selection).toBe(withPdf);
    const photos = addImages(EMPTY_SELECTION, [photo()]).selection;
    expect(addFile(photos, pdf()).selection).toBe(photos);
  });

  it('continues only with a page', () => {
    expect(canContinue(EMPTY_SELECTION)).toBe(false);
    expect(canContinue(addImages(EMPTY_SELECTION, [photo()]).selection)).toBe(true);
  });

  it('checks files on the phone with the spec’s limits', () => {
    expect(checkFile({ mimeType: 'image/heic', sizeBytes: 10 }, null)).toEqual({ problem: 'unsupported' });
    expect(checkFile({ mimeType: 'image/jpeg', sizeBytes: 16 * 1024 * 1024 }, null)).toEqual({ problem: 'tooLarge' });
    expect(checkFile({ mimeType: 'application/pdf', sizeBytes: 10 }, { pages: 14, encrypted: false })).toEqual({ problem: 'tooManyPages', pages: 14 });
    expect(checkFile({ mimeType: 'application/pdf', sizeBytes: 10 }, { pages: 2, encrypted: true })).toEqual({ problem: 'password' });
    expect(checkFile({ mimeType: 'application/pdf', sizeBytes: 10 }, null)).toEqual({ problem: 'unreadable' });
    expect(checkFile({ mimeType: 'application/pdf', sizeBytes: 10 }, { pages: 10, encrypted: false })).toBeNull();
  });

  it('reads a PDF’s page count and password flag from its bytes', () => {
    const bytes = (s: string) => new Uint8Array([...s].map((ch) => ch.charCodeAt(0)));
    expect(readPdfFacts(bytes('%PDF-1.7 /Type /Pages /Type /Page /Type/Page'))).toEqual({ pages: 2, encrypted: false });
    expect(readPdfFacts(bytes('%PDF-1.4 /Type /Page trailer /Encrypt 5 0 R'))).toEqual({ pages: 1, encrypted: true });
    expect(readPdfFacts(bytes('not a pdf'))).toBeNull();
  });
});

describe('selection helpers', () => {
  it('removes one page and keeps the rest in order', () => {
    const sel = addImages(EMPTY_SELECTION, [photo(), photo(), photo()]).selection;
    expect(removeAt(sel, 1).pages.map((p) => p.key)).toEqual([sel.pages[0]!.key, sel.pages[2]!.key]);
  });

  it('writes sizes for the PDF card', () => {
    expect(formatSize(1468006)).toBe('1.4 MB');
    expect(formatSize(820 * 1024)).toBe('820 KB');
  });
});

describe('record upload', () => {
  const sel = addImages(EMPTY_SELECTION, [photo(), photo({ mimeType: 'image/png' })]).selection;

  function setup(over: Partial<Record<keyof HealthRecordsApi, (...a: never[]) => unknown>> = {}) {
    const puts: { url: string; mime: string }[] = [];
    let n = 0;
    const api = {
      uploadIntent: vi.fn(async () => ({ storageKey: `documents/p/${++n}`, uploadSignedUrl: `https://files.test/${n}`, expiresInSeconds: 900 })),
      confirmUpload: vi.fn(async (i: { storageKey: string }) => ({ id: `doc-${i.storageKey.split("/").pop()}` })),
      createRecord: vi.fn(async (ids: string[]) => ({ id: 'rec-1', title: 'Health record', ids })),
      getRecord: vi.fn(),
      ...over,
    } as unknown as HealthRecordsApi;
    const deps: UploadDeps = {
      readBytes: async () => new Uint8Array([1, 2, 3]),
      sha256: async () => 'ab'.repeat(32),
      put: async (url, _bytes, mime) => {
        puts.push({ url, mime });
      },
    };
    const confirmed = new Map<string, string>();
    const progress: number[] = [];
    const run = () => runRecordUpload({ pages: sel.pages, api, deps, confirmed, onProgress: (d) => progress.push(d) });
    return { api, puts, confirmed, progress, run };
  }

  it('uploads each page, then creates the record from the document ids in page order', async () => {
    const { api, puts, run, progress } = setup();
    const record = await run();
    expect(record.id).toBe('rec-1');
    expect(puts.map((p) => p.url)).toEqual(['https://files.test/1', 'https://files.test/2']);
    expect(puts.map((p) => p.mime)).toEqual(['image/jpeg', 'image/png']);
    const confirmCalls = (api.confirmUpload as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(confirmCalls[0]).toMatchObject({ mimeType: 'image/jpeg', clientChecksum: 'ab'.repeat(32) });
    expect((api.createRecord as ReturnType<typeof vi.fn>).mock.calls[0]![0]).toEqual(['doc-1', 'doc-2']);
    expect(progress.at(-1)).toBe(2);
  });

  it('M2: sends exactly the intent\'s uploadHeaders on the PUT; an older server without the field still works', async () => {
    const heads: (Record<string, string> | undefined)[] = [];
    let n = 0;
    const withHeaders = {
      uploadIntent: vi.fn(async () => ({ storageKey: `documents/p/${++n}`, uploadSignedUrl: `https://files.test/${n}`, expiresInSeconds: 900, uploadHeaders: { 'Content-Type': 'image/jpeg', 'If-None-Match': '*' } })),
    };
    const a = setup(withHeaders as never);
    const deps = { readBytes: async () => new Uint8Array([1]), sha256: async () => 'ab'.repeat(32), put: async (_u: string, _b: Uint8Array, _m: string, h?: Record<string, string>) => { heads.push(h); } };
    await runRecordUpload({ pages: sel.pages, api: a.api, deps, confirmed: new Map(), onProgress: () => {} });
    expect(heads[0]).toEqual({ 'Content-Type': 'image/jpeg', 'If-None-Match': '*' });
    // What goes on the wire: exactly those headers when present, else just the page's Content-Type.
    expect(putHeaders('image/png', heads[0])).toEqual({ 'Content-Type': 'image/jpeg', 'If-None-Match': '*' });
    expect(putHeaders('image/png', undefined)).toEqual({ 'Content-Type': 'image/png' });
    const old = setup();
    await old.run();
    expect(old.puts).toHaveLength(2);
  });

  it('M2: storage answering 412 means the link was already used: its own error, nothing confirmed', async () => {
    const { api, run, confirmed } = setup();
    const deps: UploadDeps = { readBytes: async () => new Uint8Array([1]), sha256: async () => 'ab'.repeat(32), put: async () => { throw new UploadPutError(412); } };
    await expect(runRecordUpload({ pages: sel.pages, api, deps, confirmed, onProgress: () => {} })).rejects.toBeInstanceOf(UploadAlreadyDone);
    expect(api.confirmUpload).not.toHaveBeenCalled();
    // Another status stays the plain, retryable network error.
    const other: UploadDeps = { ...deps, put: async () => { throw new UploadPutError(403); } };
    await expect(runRecordUpload({ pages: sel.pages, api, deps: other, confirmed, onProgress: () => {} })).rejects.toBeInstanceOf(UploadPutError);
    void run;
  });

  it('sends generic file names and no patient id', async () => {
    const { api, run } = setup();
    await run();
    const intents = (api.uploadIntent as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0]);
    expect(intents.map((i) => i.filename)).toEqual(['page-1.jpg', 'page-2.png']);
    expect(JSON.stringify([intents, (api.createRecord as ReturnType<typeof vi.fn>).mock.calls])).not.toMatch(/patientProfileId/);
    expect(genericFileName(photo({ mimeType: 'application/pdf' }), 0)).toBe('record.pdf');
  });

  it('on Try Again redoes only the pages that did not finish', async () => {
    let fail = true;
    const { api, run, confirmed } = setup({
      confirmUpload: vi.fn(async (i: { storageKey: string }) => {
        if (i.storageKey.endsWith('/2') && fail) throw new ApiError(0, 'NETWORK_ERROR', 'x');
        return { id: `doc-${i.storageKey.split("/").pop()}` };
      }) as never,
    });
    await expect(run()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(confirmed.size).toBe(1);
    fail = false;
    await run();
    expect((api.uploadIntent as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(3);
    expect((api.createRecord as ReturnType<typeof vi.fn>).mock.calls[0]![0]).toEqual(['doc-1', 'doc-3']);
  });

  it('treats a server refusal as rejected, not as a network failure', async () => {
    const { run } = setup({ createRecord: vi.fn(async () => { throw new ApiError(400, 'MIXED_PAGE_TYPES', 'x'); }) as never });
    await expect(run()).rejects.toBeInstanceOf(UploadRejected);
  });

  it('starts the pages over when an upload was already used (409)', async () => {
    const { run, confirmed } = setup({ createRecord: vi.fn(async () => { throw new ApiError(409, 'UPLOAD_ALREADY_USED', 'x'); }) as never });
    await expect(run()).rejects.toMatchObject({ statusCode: 409 });
    expect(confirmed.size).toBe(0);
  });
});

describe('V02 counts: on this phone, waiting, uploaded', () => {
  const page = (key: string, extra: Partial<CapturedPage> = {}): CapturedPage => ({ key, uri: `file:///${key}`, source: 'camera', mimeType: 'image/jpeg', sizeBytes: 1000, ...extra });
  it('counts each page once, whatever has been confirmed so far', () => {
    const s = { pages: [page('a'), page('b'), page('c')] };
    expect(captureCounts(s, new Set())).toEqual({ onPhone: 3, waiting: 3, uploaded: 0 });
    expect(captureCounts(s, new Set(['a', 'c']))).toEqual({ onPhone: 3, waiting: 1, uploaded: 2 });
    expect(captureCounts(s, new Set(['a', 'b', 'c', 'gone']))).toEqual({ onPhone: 3, waiting: 0, uploaded: 3 });
  });
  it('a PDF counts its own pages', () => {
    const s = { pages: [page('p', { mimeType: 'application/pdf', pdfPages: 4 })] };
    expect(captureCounts(s, new Set())).toEqual({ onPhone: 4, waiting: 4, uploaded: 0 });
  });
});
