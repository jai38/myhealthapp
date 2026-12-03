// Phase 8 S-RX-01 / S-RX-02: selection rules, edits with Undo, the device file checks and the
// staged upload (originals untouched, reading copy, idempotent id, Stop removes what was sent).
import { describe, expect, it, vi } from 'vitest';
import {
  EMPTY_SELECTION,
  MAX_PAGES,
  addFile,
  addImages,
  canContinue,
  checkFile,
  editsFor,
  isPdf,
  move,
  pageTotal,
  readPdfFacts,
  removePage,
  rotate,
  startEditing,
  undo,
  type CapturedPage,
} from '../features/capture/captureModel';
import { newClientUploadId, runStagedUpload, UploadStopped, type UploadDeps } from '../features/capture/stagedUpload';
import type { RecordsApi } from '../services/records/records-service';

let n = 0;
const photo = (over: Partial<CapturedPage> = {}): CapturedPage => ({
  key: `k${n++}`,
  uri: `file:///p${n}.jpg`,
  source: 'photos',
  mimeType: 'image/jpeg',
  sizeBytes: 1000,
  assetId: `a${n}`,
  rotation: 0,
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

describe('S-RX-02 edits', () => {
  const sel = addImages(EMPTY_SELECTION, [photo(), photo(), photo()]).selection;

  it('rotates clockwise and undoes', () => {
    const r = rotate(startEditing(sel), 1);
    expect(r.selection.pages[1]!.rotation).toBe(90);
    expect(rotate(rotate(rotate(r, 1), 1), 1).selection.pages[1]!.rotation).toBe(0);
    expect(undo(r).selection.pages[1]!.rotation).toBe(0);
  });

  it('moves a page and keeps it selected', () => {
    const m = move(startEditing(sel), 2, -1);
    expect(m.selection.pages.map((p) => p.key)).toEqual([sel.pages[0]!.key, sel.pages[2]!.key, sel.pages[1]!.key]);
    expect(m.current).toBe(1);
    expect(move(startEditing(sel), 0, -1).selection).toBe(sel);
  });

  it('never removes the last page', () => {
    const one = addImages(EMPTY_SELECTION, [photo()]).selection;
    expect(removePage(startEditing(one), 0).selection).toBe(one);
    expect(removePage(startEditing(sel), 1).selection.pages).toHaveLength(2);
  });

  it('describes the edits against the untouched originals', () => {
    const e = rotate(move(startEditing(sel), 2, -1), 0);
    expect(editsFor(sel, e.selection)).toEqual([
      { original: 0, rotation: 90 },
      { original: 2, rotation: 0 },
      { original: 1, rotation: 0 },
    ]);
    // The originals themselves are unchanged.
    expect(sel.pages.every((p) => p.rotation === 0)).toBe(true);
  });
});

describe('staged upload', () => {
  const sel = addImages(EMPTY_SELECTION, [photo(), photo()]).selection;

  function setup(opts: { stopAfter?: number; dup?: boolean } = {}) {
    const puts: string[] = [];
    const api = {
      startStagedUpload: vi.fn(async () => ({
        stagedUploadId: 's1',
        pages: [
          { index: 0, uploadSignedUrl: 'u0' },
          { index: 1, uploadSignedUrl: 'u1' },
        ],
        readingCopyUploadUrl: 'rc',
        expiresInSeconds: 900,
      })),
      completeStagedUpload: vi.fn(async () => ({
        stagedUploadId: 's1',
        exactCopyOf: opts.dup ? { documentId: 'd9', category: 'PRESCRIPTION' as const, documentDate: null, addedAt: '2026-11-01T00:00:00Z', pageCount: 2, restricted: false } : null,
      })),
      cancelStagedUpload: vi.fn(async () => {}),
    } as unknown as RecordsApi;
    const deps: UploadDeps = {
      readBytes: async (uri) => new Uint8Array([uri.length]),
      sha256: async () => 'ab'.repeat(32),
      buildReadingCopy: async () => new Uint8Array([1, 2, 3]),
      put: async (url) => {
        puts.push(url);
      },
    };
    let stop = false;
    const run = (id: string) =>
      runStagedUpload({
        clientUploadId: id,
        original: sel,
        edited: rotate(startEditing(sel), 0).selection,
        api,
        deps,
        onProgress: (sent) => {
          if (opts.stopAfter !== undefined && sent >= opts.stopAfter) stop = true;
        },
        stopped: () => stop,
      });
    return { api, puts, run };
  }

  it('sends the originals, then the reading copy, then completes with the edits', async () => {
    const { api, puts, run } = setup();
    const done = await run('cu-1');
    expect(done.exactCopyOf).toBeNull();
    expect(puts).toEqual(['u0', 'u1', 'rc']);
    const [id, originals, copy] = (api.startStagedUpload as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect(id).toBe('cu-1');
    expect(originals).toHaveLength(2);
    expect(copy).toMatchObject({ mimeType: 'application/pdf', fileSizeBytes: 3 });
    expect((api.completeStagedUpload as ReturnType<typeof vi.fn>).mock.calls[0]![1]).toEqual([
      { original: 0, rotation: 90 },
      { original: 1, rotation: 0 },
    ]);
  });

  it('returns the exact copy for the "already saved" sheet', async () => {
    const { run } = setup({ dup: true });
    expect((await run('cu-1')).exactCopyOf?.documentId).toBe('d9');
  });

  it('Stop removes everything already sent', async () => {
    const { api, run } = setup({ stopAfter: 1 });
    await expect(run('cu-1')).rejects.toBeInstanceOf(UploadStopped);
    expect(api.cancelStagedUpload).toHaveBeenCalledWith('s1');
    expect(api.completeStagedUpload).not.toHaveBeenCalled();
  });

  it('makes UUID v4 upload ids', () => {
    expect(newClientUploadId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
