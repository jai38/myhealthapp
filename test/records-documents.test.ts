// Plan v2 Phase 4 T3: the records API paths, the Documents rules (months, Date unknown last,
// title search), signed-link lifetimes, the Undo window before a DELETE, and the viewer maths.
import { describe, expect, it, vi } from 'vitest';
import { createHealthRecordsApi } from '../services/records/health-records-service';
import { ApiError, type ApiClient } from '../services/api/client';
import { aboutText, checkTitle, filterByTitle, groupRecords, pagesText } from '../features/recordsLibrary/recordsModel';
import { EXPIRY_MARGIN_MS, PageUrlCache } from '../features/recordsLibrary/pageUrls';
import { PendingDeleteStore } from '../features/recordsLibrary/pendingDelete';
import * as v from '../features/recordsLibrary/viewerMath';
import { DETAIL_IMAGES, RECORDS } from '../features/dev-preview/recordsFixtures';

describe('records API calls', () => {
  const client = () => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() });
  const as = (c: ReturnType<typeof client>) => c as unknown as ApiClient;

  it('lists, renames, deletes and asks for page links on the documented routes, never sending a patient id', async () => {
    const c = client();
    c.get.mockResolvedValueOnce({ data: RECORDS }).mockResolvedValueOnce({ data: { signedUrl: 'https://files.test/a', expiresInSeconds: 900, mimeType: 'image/jpeg' } });
    c.patch.mockResolvedValue({ data: { ...DETAIL_IMAGES, title: 'Asha Test report' } });
    c.delete.mockResolvedValue(undefined);
    const api = createHealthRecordsApi(as(c));
    expect(await api.listRecords()).toHaveLength(RECORDS.length);
    expect((await api.renameRecord('r 1', 'Asha Test report')).title).toBe('Asha Test report');
    await api.deleteRecord('r 1');
    expect((await api.pageSignedUrl('r 1', 'p/1')).expiresInSeconds).toBe(900);
    expect(c.get.mock.calls[0]).toEqual(['/records']);
    expect(c.patch.mock.calls[0]).toEqual(['/records/r%201', { title: 'Asha Test report' }, undefined, undefined]);
    expect(c.delete.mock.calls[0]).toEqual(['/records/r%201']);
    expect(c.get.mock.calls[1]).toEqual(['/records/r%201/pages/p%2F1/signed-url?purpose=view']);
    expect(JSON.stringify(c.patch.mock.calls)).not.toMatch(/patientProfileId/);
  });

  it('rejects a reply that does not match the shape', async () => {
    const c = client();
    c.get.mockResolvedValue({ data: [{ id: 'x' }] });
    await expect(createHealthRecordsApi(as(c)).listRecords()).rejects.toMatchObject({ code: 'SCHEMA_VALIDATION_ERROR' });
  });
});

describe('Documents rules', () => {
  it('groups by document month, newest first, with Date unknown last and the server order kept', () => {
    const groups = groupRecords(RECORDS);
    expect(groups.map((g) => g.title)).toEqual(['November 2026', 'October 2026', 'Date unknown']);
    expect(groups[2]!.records.map((r) => r.id)).toEqual(['rec-new', 'rec-new2']);
  });

  it('never uses the upload date as the document date', () => {
    const groups = groupRecords(RECORDS.map((r) => ({ ...r, documentDate: null })));
    expect(groups).toHaveLength(1);
    expect(groups[0]!.title).toBe('Date unknown');
  });

  it('searches the title, ignoring case and surrounding spaces; a blank query keeps everything', () => {
    expect(filterByTitle(RECORDS, '  BLOOD ').map((r) => r.id)).toEqual(['rec-lab']);
    expect(filterByTitle(RECORDS, 'health record')).toHaveLength(2);
    expect(filterByTitle(RECORDS, '   ')).toBe(RECORDS);
    expect(filterByTitle(RECORDS, 'zzz')).toEqual([]);
  });

  it('words the page counts and the About line', () => {
    expect(pagesText({ fileType: 'IMAGES', pageCount: 1 })).toBe('1 page');
    expect(pagesText({ fileType: 'IMAGES', pageCount: 3 })).toBe('3 pages');
    expect(pagesText({ fileType: 'PDF', pageCount: 4 })).toBe('PDF · 4 pages');
    expect(aboutText({ createdAt: '2026-12-10T09:30:00Z', pageCount: 3 })).toMatch(/^Added to Ayoreni \d+ Dec 2026 · 3 pages$/);
    expect(aboutText({ createdAt: '2026-12-10T09:30:00Z', pageCount: 1 })).toMatch(/· 1 page$/);
  });

  it('checks a new title the way the server does: trimmed, 1 to 100 characters', () => {
    expect(checkTitle('  Asha Test  ')).toEqual({ ok: true, title: 'Asha Test' });
    expect(checkTitle('   ')).toMatchObject({ ok: false });
    expect(checkTitle('a'.repeat(100)).ok).toBe(true);
    expect(checkTitle('a'.repeat(101)).ok).toBe(false);
  });
});

describe('signed page links', () => {
  const setup = (expiresInSeconds = 900) => {
    let now = 1_000_000;
    let n = 0;
    const pageSignedUrl = vi.fn(async () => ({ signedUrl: `https://files.test/${++n}`, expiresInSeconds, mimeType: 'image/jpeg' }));
    return { cache: new PageUrlCache({ pageSignedUrl }, 'r1', () => now), pageSignedUrl, advance: (ms: number) => (now += ms) };
  };

  it('reuses a link while it is good, and asks again once it has run out', async () => {
    const { cache, pageSignedUrl, advance } = setup();
    expect((await cache.get('p1')).signedUrl).toBe('https://files.test/1');
    expect(cache.peek('p1')).toBe('https://files.test/1');
    await cache.get('p1');
    expect(pageSignedUrl).toHaveBeenCalledTimes(1);
    advance(900_000 - EXPIRY_MARGIN_MS + 1);
    expect(cache.peek('p1')).toBeNull();
    expect((await cache.get('p1')).signedUrl).toBe('https://files.test/2');
  });

  it('asks again when told to (the picture failed), and never trusts more than 15 minutes', async () => {
    const { cache, pageSignedUrl, advance } = setup(7200);
    await cache.get('p1');
    await cache.get('p1', true);
    expect(pageSignedUrl).toHaveBeenCalledTimes(2);
    advance(900_000);
    expect(cache.peek('p1')).toBeNull();
  });

  it('sends one request for two askers at once, and forgets everything on clear', async () => {
    const { cache, pageSignedUrl } = setup();
    await Promise.all([cache.get('p1'), cache.get('p1')]);
    expect(pageSignedUrl).toHaveBeenCalledTimes(1);
    cache.clear();
    expect(cache.peek('p1')).toBeNull();
  });
});

describe('the Undo window before a delete', () => {
  const setup = (deleteRecord = vi.fn(async (_id: string) => {})) => {
    vi.useFakeTimers();
    return { store: new PendingDeleteStore({ deleteRecord }, 5000), deleteRecord };
  };

  it('hides the record at once and sends DELETE only when 5 seconds are up', async () => {
    const { store, deleteRecord } = setup();
    store.start('r1');
    expect(store.getState()).toMatchObject({ pendingId: 'r1' });
    expect(store.getState().hiddenIds.has('r1')).toBe(true);
    await vi.advanceTimersByTimeAsync(4999);
    expect(deleteRecord).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(deleteRecord).toHaveBeenCalledWith('r1');
    expect(store.getState().pendingId).toBeNull();
    vi.useRealTimers();
  });

  it('Undo brings it back and nothing is sent', async () => {
    const { store, deleteRecord } = setup();
    store.start('r1');
    store.undo();
    expect(store.getState().hiddenIds.has('r1')).toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(deleteRecord).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('a second delete sends the first one straight away', async () => {
    const { store, deleteRecord } = setup();
    store.start('r1');
    store.start('r2');
    expect(deleteRecord).toHaveBeenCalledWith('r1');
    expect(deleteRecord).not.toHaveBeenCalledWith('r2');
    vi.useRealTimers();
  });

  it('a record that is already gone (404) counts as deleted; any other failure brings it back', async () => {
    const gone = setup(vi.fn(async () => { throw new ApiError(404, 'NOT_FOUND', 'x'); }));
    gone.store.start('r1');
    await vi.advanceTimersByTimeAsync(5001);
    expect(gone.store.getState().failed).toBe(false);
    vi.useRealTimers();
    const down = setup(vi.fn(async () => { throw new ApiError(0, 'NETWORK_ERROR', 'x'); }));
    down.store.start('r1');
    await vi.advanceTimersByTimeAsync(5001);
    expect(down.store.getState().failed).toBe(true);
    expect(down.store.getState().hiddenIds.has('r1')).toBe(false);
    down.store.dismissFailure();
    expect(down.store.getState().failed).toBe(false);
    vi.useRealTimers();
  });
});

describe('viewer maths', () => {
  it('keeps zoom between 1 and 5 and follows the pinch', () => {
    expect(v.clampScale(0.2)).toBe(1);
    expect(v.clampScale(9)).toBe(5);
    expect(v.pinchScale(1, 100, 200)).toBe(2);
    expect(v.pinchScale(2, 100, 20)).toBe(1);
    expect(v.pinchScale(2, 0, 50)).toBe(2);
    expect(v.distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it('keeps the picture from being dragged past its edge, and none at normal size', () => {
    expect(v.clampOffset(500, 1, 360)).toBe(0);
    expect(v.clampOffset(500, 2, 360)).toBe(180);
    expect(v.clampOffset(-500, 3, 360)).toBe(-360);
    expect(v.clampOffset(40, 2, 360)).toBe(40);
  });

  it('double tap zooms in, then out; a swipe turns the page only when it is clearly sideways', () => {
    expect(v.doubleTapScale(1)).toBeGreaterThan(1);
    expect(v.doubleTapScale(2.5)).toBe(1);
    expect(v.isZoomed(1)).toBe(false);
    expect(v.isZoomed(1.5)).toBe(true);
    expect(v.swipeDirection(-120, 10)).toBe(1);
    expect(v.swipeDirection(120, 10)).toBe(-1);
    expect(v.swipeDirection(30, 0)).toBe(0);
    expect(v.swipeDirection(80, 90)).toBe(0);
  });

  it('rotates a quarter turn at a time and stays inside the record', () => {
    expect([0, 90, 180, 270].map(v.nextRotation)).toEqual([90, 180, 270, 0]);
    expect(v.pageAfter(0, -1, 3)).toBe(0);
    expect(v.pageAfter(2, 1, 3)).toBe(2);
    expect(v.pageAfter(1, 1, 3)).toBe(2);
  });
});

describe('PageUrlCache for PDF pages (render route, D17)', () => {
  const setup = (expiresInSeconds = 900) => {
    let now = 1_000_000;
    let n = 0;
    const pageSignedUrl = vi.fn(async () => ({ signedUrl: `https://files.test/photo-${++n}`, expiresInSeconds, mimeType: 'image/jpeg' }));
    const pageRenderUrl = vi.fn(async (_r: string, _p: string, page: number) => ({ signedUrl: `https://files.test/render-${page}-${++n}`, expiresInSeconds, mimeType: 'image/png' }));
    return { cache: new PageUrlCache({ pageSignedUrl, pageRenderUrl }, 'r1', () => now), pageRenderUrl, pageSignedUrl, advance: (ms: number) => (now += ms) };
  };

  it('keeps one link per PDF page, apart from the file’s own link', async () => {
    const { cache, pageRenderUrl, pageSignedUrl } = setup();
    const a = await cache.get('p1', false, 1);
    const b = await cache.get('p1', false, 2);
    expect(a.signedUrl).not.toBe(b.signedUrl);
    expect(await cache.get('p1', false, 1)).toBe(a);
    expect(pageRenderUrl).toHaveBeenCalledTimes(2);
    expect(pageRenderUrl).toHaveBeenCalledWith('r1', 'p1', 1);
    expect(pageSignedUrl).not.toHaveBeenCalled();
    expect(cache.peek('p1', 2)).toBe(b.signedUrl);
    expect(cache.peek('p1')).toBeNull();
  });

  it('asks again when the link has run out, and never trusts more than 900 s', async () => {
    const { cache, pageRenderUrl, advance } = setup(7200);
    await cache.get('p1', false, 1);
    advance(14 * 60 * 1000);
    await cache.get('p1', false, 1);
    expect(pageRenderUrl).toHaveBeenCalledTimes(1);
    advance(60 * 1000);
    await cache.get('p1', false, 1);
    expect(pageRenderUrl).toHaveBeenCalledTimes(2);
  });
});

describe('Rule 6: the render route', () => {
  it('asks for the page with its own query, 1-based, with no patient id', async () => {
    const c = { get: vi.fn().mockResolvedValue({ data: { signedUrl: 'https://files.test/x', expiresInSeconds: 900, mimeType: 'image/png', page: 2 } }), post: vi.fn(), patch: vi.fn(), delete: vi.fn() };
    const link = await createHealthRecordsApi(c as never).pageRenderUrl('r 1', 'p/1', 2);
    expect(link.expiresInSeconds).toBeLessThanOrEqual(900);
    expect(c.get.mock.calls[0]).toEqual(['/records/r%201/pages/p%2F1/render?page=2']);
    expect(JSON.stringify(c.get.mock.calls)).not.toMatch(/patientProfileId/);
  });
});

describe('Rule 6 and D17: record PDFs never leave the app', () => {
  it('no screen that shows a record opens a link outside the app', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const root = join(__dirname, '..');
    for (const file of [
      'features/recordsLibrary/RecordsContainers.tsx',
      'features/recordsLibrary/RecordViewer.tsx',
      'features/recordsLibrary/RecordDetail.tsx',
      'features/reading/ReadingFlow.tsx',
      'features/records/RecordsHome.tsx',
      'features/records/RecordsScreen.tsx',
      'app/(tabs)/(records)/records/[id].tsx',
      'app/review/[id].tsx',
    ]) {
      const source = readFileSync(join(root, file), 'utf8');
      expect(source, file).not.toMatch(/openURL|openUrl|Linking/);
    }
  });
});

describe('E02: the Documents view is kept while in Records', () => {
  it('keeps the filter and scroll position, and a reset goes back to All at the top', async () => {
    const { documentsView } = await import('../features/recordsLibrary/recordsModel');
    documentsView.reset();
    documentsView.set({ filter: 'pending', scrollY: 420 });
    expect(documentsView.get()).toMatchObject({ filter: 'pending', scrollY: 420 });
    documentsView.reset();
    expect(documentsView.get()).toMatchObject({ filter: 'all', scrollY: 0 });
  });
});

describe('GET /records paging (T3-25)', () => {
  it('asks for a page, sends the cursor back as it came, and reads a reply with no cursor as the last page', async () => {
    const get = vi.fn().mockResolvedValueOnce({ data: [], nextCursor: 'a+b=' }).mockResolvedValueOnce({ data: [] });
    const paged = createHealthRecordsApi({ get } as never);
    expect(await paged.listRecordsPage()).toEqual({ records: [], nextCursor: 'a+b=' });
    expect(await paged.listRecordsPage({ cursor: 'a+b=' })).toEqual({ records: [], nextCursor: null });
    expect(get.mock.calls).toEqual([['/records?limit=100'], ['/records?limit=100&cursor=a%2Bb%3D']]);
  });
});
