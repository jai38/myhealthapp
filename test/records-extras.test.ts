// Side track D5b: exact-copy answer, linked records, reminders words, default units. Synthetic data only.
import { describe, expect, it, vi } from 'vitest';
import { createHealthRecordsApi } from '../services/records/health-records-service';
import { ApiError, type ApiClient } from '../services/api/client';
import { runRecordUpload } from '../features/capture/recordUpload';
import { exactCopyCard, linkedRows } from '../features/recordsLibrary/recordsModel';
import { medicineLines, trackingMap, trackingNotes, trackingText } from '../features/recordsLibrary/recordDetailModel';
import { fakeReadingApi } from '../features/dev-preview/readingFixtures';
import { DEFAULT_PREFERENCES, parsePreferences } from '../services/settings/preferences';

const client = () => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() });
const asClient = (c: ReturnType<typeof client>) => c as unknown as ApiClient;

const DUP = { recordId: 'rec-old', title: 'Health record · 10 Dec 2026', documentType: 'prescription', documentDate: '2026-11-22', savedAt: '2026-12-10T09:00:00Z', pageCount: 2 };

describe('exact copy (S-RX-02 section 7)', () => {
  it('confirm-upload keeps duplicateOf when sent, and has none when absent or malformed', async () => {
    const c = client();
    c.post.mockResolvedValueOnce({ data: { id: 'doc-1', status: 'UPLOADED', duplicateOf: DUP } });
    c.post.mockResolvedValueOnce({ data: { id: 'doc-2' } });
    c.post.mockResolvedValueOnce({ data: { id: 'doc-3', duplicateOf: { recordId: 5 } } });
    const api = createHealthRecordsApi(asClient(c));
    const input = { storageKey: 'documents/p/1', mimeType: 'image/jpeg' as const, clientChecksum: 'ab'.repeat(32) };
    expect(await api.confirmUpload(input)).toEqual({ id: 'doc-1', duplicateOf: DUP });
    expect(await api.confirmUpload(input)).toEqual({ id: 'doc-2' });
    expect(await api.confirmUpload(input)).toEqual({ id: 'doc-3' });
    // No request-shape change: the same three keys as before.
    expect(c.post.mock.calls[0]![1]).toEqual(input);
  });

  it('the upload run reports an exact copy and still creates the record (nothing is blocked)', async () => {
    const onDuplicate = vi.fn();
    const api = {
      uploadIntent: vi.fn(async () => ({ storageKey: 'documents/p/1', uploadSignedUrl: 'https://files.test/1', expiresInSeconds: 900 })),
      confirmUpload: vi.fn(async () => ({ id: 'doc-1', duplicateOf: DUP as never })),
      createRecord: vi.fn(async () => ({ id: 'rec-1' }) as never),
    };
    const page = { key: 'a', uri: 'file:///a', source: 'photos' as const, mimeType: 'image/jpeg' as const, sizeBytes: 1, assetId: null };
    const record = await runRecordUpload({
      pages: [page],
      api,
      deps: { readBytes: async () => new Uint8Array([1]), sha256: async () => 'ab'.repeat(32), put: async () => {} },
      confirmed: new Map(),
      onProgress: () => {},
      onDuplicate,
    });
    expect(record.id).toBe('rec-1');
    expect(onDuplicate).toHaveBeenCalledWith(DUP);
  });

  it('an unrenamed record is shown by its type, never by the upload date; a typed title is kept', () => {
    const card = exactCopyCard(DUP as never);
    expect(card).toMatchObject({ recordId: 'rec-old', title: 'Prescription', dated: '22 Nov 2026', pages: '2 pages' });
    expect(card.saved).toBe('10 Dec 2026');
    expect(JSON.stringify(card)).not.toMatch(/Health record · /);
    expect(exactCopyCard({ ...DUP, documentType: null, documentDate: null, pageCount: 1 } as never)).toMatchObject({ title: 'Health record', dated: null, pages: '1 page' });
    expect(exactCopyCard({ ...DUP, title: 'Dad’s BP medicines' } as never).title).toBe('Dad’s BP medicines');
    expect(exactCopyCard({ ...DUP, title: 'Restricted record', documentDate: null } as never).title).toBe('Restricted record');
  });
});

describe('GET /records/:id/links', () => {
  const link = (relation: string, over = {}) => ({ recordId: 'r2', title: 'Bill', documentType: 'medical_bill', documentDate: '2026-11-22', relation, ...over });

  it('reads the list, leaves out a relation it does not know, and a 404 is an empty list', async () => {
    const c = client();
    c.get.mockResolvedValueOnce({ data: [link('newer_version'), link('something_new', { recordId: 'r3' })] });
    const api = createHealthRecordsApi(asClient(c));
    const got = await api.getRecordLinks('rec/1');
    expect(got.map((l) => l.relation)).toEqual(['newer_version']);
    expect(c.get).toHaveBeenCalledWith('/records/rec%2F1/links');
    c.get.mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND', 'x'));
    expect(await api.getRecordLinks('gone')).toEqual([]);
    c.get.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'x'));
    await expect(api.getRecordLinks('x')).rejects.toBeTruthy();
  });

  it('plain words for every relation; one row per record, relations joined, unknown date left out', () => {
    const words = (relation: string) => linkedRows([link(relation) as never])[0]!.meta;
    expect(words('previous_version')).toBe('Earlier copy · 22 Nov 2026');
    expect(words('newer_version')).toBe('Updated copy · 22 Nov 2026');
    expect(words('same_condition')).toBe('Same condition · 22 Nov 2026');
    expect(words('same_medicine')).toBe('Same medicine · 22 Nov 2026');
    expect(words('split_from')).toBe('Original file · 22 Nov 2026');
    expect(words('split_into')).toBe('Split from this file · 22 Nov 2026');
    const merged = linkedRows([link('same_condition'), link('same_medicine'), link('same_medicine'), link('previous_version', { recordId: 'r9', title: 'Health record · 3 Dec 2026', documentType: null, documentDate: null })] as never);
    expect(merged).toEqual([
      { id: 'r2', title: 'Bill', meta: 'Same condition · Same medicine · 22 Nov 2026' },
      { id: 'r9', title: 'Health record', meta: 'Earlier copy' },
    ]);
    expect(linkedRows([])).toEqual([]);
  });
});

describe('Tracking · reminders on/off (R-DOC-02)', () => {
  const setup = async () => {
    const api = fakeReadingApi('prescription', { saved: true });
    const reading = (await api.getReading('rec-new'))!;
    const meds = reading.items.filter((i) => i.kind === 'medicine');
    return { reading, ids: meds.map((m) => m.id) };
  };
  const course = (status: string) => ({ courseId: 'c1', status });
  const line = (lineId: string, over: Record<string, unknown> = {}) => ({ lineId, name: lineId, ready: true, decision: { decision: 'track', courseId: 'c1' }, matches: [course('ACTIVE')], comparison: null, ...over }) as never;
  const notes = (reading: never, lines: unknown[]) => trackingNotes(reading, { ready: true, medicines: lines as never, notReady: [] });

  it('an ACTIVE course with remindersOn shows the words; without the field it stays plain Tracking', async () => {
    const { reading, ids } = await setup();
    const rec = { ready: true, medicines: [line(ids[0]!, { remindersOn: true }), line(ids[1]!, { remindersOn: false }), line(ids[2]!)], notReady: [] } as never;
    const n = trackingNotes(reading, rec);
    const lines = medicineLines(reading, trackingMap(reading, rec), n);
    expect(trackingText(lines.find((l) => l.id === ids[0])!)).toBe('Tracking · reminders on');
    expect(trackingText(lines.find((l) => l.id === ids[1])!)).toBe('Tracking · reminders off');
    expect(trackingText(lines.find((l) => l.id === ids[2])!)).toBe('Tracking');
  });

  it('a paused, stopped or completed course shows its status word instead, whatever the switch says', async () => {
    const { reading, ids } = await setup();
    const n = notes(reading as never, [
      line(ids[0]!, { remindersOn: true, matches: [course('PAUSED')] }),
      line(ids[1]!, { remindersOn: true, matches: [course('DISCONTINUED')] }),
      line(ids[2]!, { remindersOn: false, matches: [course('COMPLETED')] }),
    ]);
    expect(n[ids[0]!]).toEqual({ text: 'Paused', tone: 'status' });
    expect(n[ids[1]!]!.text).toBe('Stopped');
    expect(n[ids[2]!]!.text).toBe('Completed');
  });

  it('nothing is guessed: no course listed, no decision, record only, or reconcile not ready add no words', async () => {
    const { reading, ids } = await setup();
    expect(notes(reading as never, [line(ids[0]!, { remindersOn: true, matches: [] })])).toEqual({});
    expect(notes(reading as never, [line(ids[0]!, { remindersOn: true, decision: null })])).toEqual({});
    expect(notes(reading as never, [line(ids[0]!, { remindersOn: true, decision: { decision: 'record_only', courseId: 'c1' } })])).toEqual({});
    expect(trackingNotes(reading, { ready: false, medicines: [], notReady: [] })).toEqual({});
    // A note never attaches to a line that is not tracked.
    const rec = { ready: true, medicines: [line(ids[0]!, { remindersOn: true, decision: { decision: 'decide_later', courseId: null } })], notReady: [] } as never;
    expect(medicineLines(reading, trackingMap(reading, rec), trackingNotes(reading, rec))[0]!.note).toBeNull();
  });
});

describe('default units keep their stored keys', () => {
  it('heightUnit and weightUnit read as before; anything else falls back', () => {
    expect(parsePreferences(JSON.stringify({ heightUnit: 'in', weightUnit: 'lb', appearance: 'dark' }))).toEqual({ heightUnit: 'in', weightUnit: 'lb', appearance: 'dark' });
    expect(parsePreferences('{"heightUnit":"x"}')).toEqual(DEFAULT_PREFERENCES);
  });
});
