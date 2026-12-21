// Side track D5: the Records display rules. Titles never use the upload date, rows carry the document's own date,
// Filter Documents, the Record detail's sections told from the reading, the tracking word is never guessed, the
// check reminder choices, the original's file name, and the blurry-page hint. Synthetic data only.
import { describe, expect, it, vi } from 'vitest';
import {
  NO_FACETS,
  applyFacets,
  facetCount,
  providerChoices,
  recordDateText,
  recordTitle,
  recordTypeIcon,
  rowLine2,
  type DocumentsFacets,
} from '../features/recordsLibrary/recordsModel';
import { checkedGroups, historyEvents, medicineLines, needsSetUp, affectedMedicine, restrictedRows, trackingMap, trackingOfDecision } from '../features/recordsLibrary/recordDetailModel';
import { RECORDS_BOARD } from '../features/dev-preview/recordsFixtures';
import { fakeReadingApi } from '../features/dev-preview/readingFixtures';
import { DEFAULT_REMIND_TIME, isValidRemindAt, remindAt } from '../features/notifications/finishReminderModel';
import { originalFileName, runOriginal, type OriginalDeps } from '../services/records/original-file';
import { pageMayBeHardToRead, canRemovePage, replaceAt } from '../features/capture/captureModel';
import { recordStatus, recordStatusWords } from '../features/reading/readingModel';
import { createHealthRecordsApi } from '../services/records/health-records-service';
import type { ApiClient } from '../services/api/client';

const board = (id: string) => RECORDS_BOARD.find((r) => r.id === id)!;
const NOW = new Date(2026, 10, 23, 10, 0);

describe('R-DOC-01 titles and dates (B-RDOC01-03/04/05)', () => {
  it('a typed record is titled by type and source, never by its upload date', () => {
    expect(recordTitle(board('b-rx'))).toBe('Prescription · Dr. Rao');
    expect(recordTitle(board('b-lab'))).toBe('Lab Report · City Diagnostics');
    expect(recordTitle(board('b-stay'))).toBe('Hospital stay · Apollo Hospital');
    expect(recordTitle(board('b-bill'))).toBe('Bill · Apollo Hospital');
    for (const r of RECORDS_BOARD) expect(recordTitle(r)).not.toMatch(/\b2026\b/);
  });

  it('an untyped record is plain "Health record", a restricted one names nothing, a typed title is the person\'s', () => {
    expect(recordTitle(board('b-new'))).toBe('Health record');
    expect(recordTitle(board('b-restricted'))).toBe('Restricted record');
    expect(recordTitle(board('b-cert'))).toBe('Medical certificate');
  });

  it('line 2 shows rowExtra when the server sends it, else the pages', () => {
    const rx = board('b-rx');
    expect(rowLine2({ ...rx, rowExtra: { kind: 'medicines', count: 4 } })).toBe('22 Nov 2026 · 4 medicines');
    expect(rowLine2({ ...rx, rowExtra: { kind: 'medicines', count: 1 } })).toBe('22 Nov 2026 · 1 medicine');
    expect(rowLine2({ ...rx, rowExtra: { kind: 'results', count: 6 } })).toBe('22 Nov 2026 · 6 results');
    expect(rowLine2({ ...rx, rowExtra: { kind: 'doses', count: 5 } })).toBe('22 Nov 2026 · 5 doses');
    expect(rowLine2({ ...rx, rowExtra: { kind: 'bill_total', amount: '1,23,450' } })).toBe('22 Nov 2026 · ₹1,23,450');
    expect(rowLine2({ ...rx, rowExtra: { kind: 'bill_total', amount: '123450' } })).toBe('22 Nov 2026 · ₹1,23,450');
    expect(rowLine2({ ...rx, rowExtra: { kind: 'bill_total', amount: '12345678.50' } })).toBe('22 Nov 2026 · ₹1,23,45,678.50');
    expect(rowLine2({ ...rx, rowExtra: null })).toBe('22 Nov 2026 · 2 pages');
    expect(rowLine2({ ...rx, rowExtra: { kind: 'medicines', count: 0 } })).toBe('22 Nov 2026 · 2 pages');
    expect(rowLine2({ ...board('b-restricted'), rowExtra: { kind: 'medicines', count: 4 } })).toBe('Date unknown');
  });

  it('line 2 is the document date, then the pages; no date reads "Date unknown", never the upload date', () => {
    expect(rowLine2(board('b-rx'))).toBe('22 Nov 2026 · 2 pages');
    expect(rowLine2(board('b-stay'))).toBe('3 Nov 2026 · PDF · 4 pages');
    expect(recordDateText(board('b-new'))).toBe('Date unknown');
    expect(rowLine2(board('b-restricted'))).toBe('Date unknown');
    expect(rowLine2(board('b-new'))).not.toMatch(/Dec/);
  });

  it('each type has its own icon; a restricted record a lock', () => {
    const icons = new Set(RECORDS_BOARD.filter((r) => r.typeConfirmed && !r.isRestricted).map((r) => recordTypeIcon(r)));
    expect(icons.size).toBeGreaterThanOrEqual(5);
    expect(recordTypeIcon(board('b-restricted'))).toBe('lock-closed-outline');
  });

  it('ST-01: a record not yet typed is Unverified or Reading…, never "Not read yet"', () => {
    expect(recordStatusWords(recordStatus({ readingStatus: 'not_read', typeConfirmed: false, verificationStatus: 'unverified', progress: undefined }))).toBe('Unverified');
    expect(recordStatusWords(recordStatus({ readingStatus: 'reading', typeConfirmed: false, verificationStatus: 'unverified', progress: undefined }))).toBe('Reading…');
  });
});

describe('Filter Documents (RX-VER-10)', () => {
  const apply = (f: Partial<DocumentsFacets>) => applyFacets(RECORDS_BOARD, { ...NO_FACETS, ...f }, NOW).map((r) => r.id);

  it('types are alternatives; none selected is all', () => {
    expect(apply({})).toHaveLength(RECORDS_BOARD.length);
    expect(apply({ types: ['prescription', 'laboratory_report'] })).toEqual(['b-rx', 'b-lab']);
  });

  it('Genetic finds only the restricted row, and other types never match it', () => {
    expect(apply({ types: ['genetic_report'] })).toEqual(['b-restricted']);
    expect(apply({ types: ['prescription'] })).not.toContain('b-restricted');
  });

  it('date facets use the document date; an undated record never matches', () => {
    expect(apply({ date: 'month' })).toEqual(['b-rx', 'b-lab', 'b-cert', 'b-vax', 'b-bill', 'b-stay']);
    expect(apply({ date: 'year' })).not.toContain('b-new');
    expect(apply({ date: 'last3' })).toContain('b-mri');
  });

  it('provider facet intersects with the rest; restricted rows have none', () => {
    expect(apply({ provider: 'Apollo Hospital' })).toEqual(['b-bill', 'b-stay']);
    expect(apply({ provider: 'Apollo Hospital', types: ['medical_bill'] })).toEqual(['b-bill']);
    expect(providerChoices(RECORDS_BOARD)).toContain('Dr. Rao');
    expect(providerChoices([board('b-rx')])).toEqual([]);
  });

  it('the count on the icon is chosen types, date and provider (not sort)', () => {
    expect(facetCount({ ...NO_FACETS, types: ['prescription', 'laboratory_report'], sort: 'added' })).toBe(2);
    expect(facetCount({ ...NO_FACETS, date: 'year', provider: 'Dr. Rao' })).toBe(2);
  });
});

/** The reading after the person changed a checked item's frequency: needs_check again, the earlier value in history. */
async function reopened(api: ReturnType<typeof fakeReadingApi>, itemId: string) {
  const reading = (await api.getReading('rec-new'))!;
  return {
    ...reading,
    items: reading.items.map((i) =>
      i.id === itemId ? { ...i, state: 'needs_check' as const, fields: i.fields.map((f) => (f.key === 'frequency' ? { ...f, history: [{ value: 'twice a day', source: 'read', changedAt: '2026-11-24T08:00:00Z' }] } : f)) } : i,
    ),
  };
}

describe('R-DOC-02 sections told from the reading', () => {
  const load = async (scenario: Parameters<typeof fakeReadingApi>[0], opts = {}) => {
    const api = fakeReadingApi(scenario, { saved: true, ...opts });
    return { api, reading: (await api.getReading('rec-new'))! };
  };

  it('What you checked follows the type\'s own groups, with a mark on each item', async () => {
    const { api, reading } = await load('prescription');
    await api.confirmItem('rec-new', 'it-med-1');
    const fresh = (await api.getReading('rec-new'))!;
    const groups = checkedGroups(fresh, 'prescription');
    expect(groups.map((g) => g.group)).toContain('medicines');
    const meds = groups.find((g) => g.group === 'medicines')!;
    expect(meds.rows.find((r) => r.id === 'it-med-1')!.mark).toBe('confirmed');
    expect(meds.rows.find((r) => r.id === 'it-med-2')!.mark).not.toBe('confirmed');
    expect(reading.items.length).toBeGreaterThan(0);
  });

  it('a medicine whose reading was unclear keeps the flag; nothing is filled in', async () => {
    const { reading } = await load('prescription');
    const lines = medicineLines(reading, null);
    const unclear = lines.find((l) => /unclear/i.test(l.detail) || /unclear/i.test(l.name));
    expect(unclear).toBeTruthy();
    // No answer from the server: no tracking word at all (rule 13).
    expect(lines.every((l) => l.tracking === null)).toBe(true);
  });

  it('the tracking word comes from S-RX-04\'s decision and is never guessed', async () => {
    const { reading } = await load('prescription');
    const lines = reading.items.filter((i) => i.kind === 'medicine');
    const map = trackingMap(reading, {
      ready: true,
      medicines: [{ lineId: lines[0]!.id, name: 'x', decision: { decision: 'track' } } as never, { lineId: lines[1]!.id, name: 'y', decision: { decision: 'record_only' } } as never],
      notReady: [{ lineId: lines[2]!.id, name: 'z', decision: null } as never],
    });
    expect(map[lines[0]!.id]).toBe('tracking');
    expect(map[lines[1]!.id]).toBe('recordOnly');
    expect(map[lines[2]!.id]).toBe('notReady');
    expect(trackingMap(reading, { ready: false, medicines: [], notReady: [] })).toEqual({});
    expect(trackingOfDecision(null, true)).toBe('notTracked');
    expect(trackingOfDecision('decide_later', true)).toBe('decideLater');
  });

  it('Set Up Medicines only when a checked medicine has no decision; a changed, tracked medicine raises the banner', async () => {
    const { api } = await load('prescription');
    await api.confirmItem('rec-new', 'it-med-1');
    const reading = (await api.getReading('rec-new'))!;
    const lines = medicineLines(reading, { 'it-med-1': 'notTracked', 'it-med-3': 'tracking' });
    expect(needsSetUp(lines, reading)).toBe(true);
    expect(needsSetUp(medicineLines(reading, { 'it-med-1': 'tracking' }), reading)).toBe(false);
    // A tracked medicine edited after saving: its history is kept and it needs checking again.
    // As the server answers an edit of a checked item: it goes back to needs_check and keeps the earlier value (api.md).
    const edited = await reopened(api, 'it-med-3');
    const banner = affectedMedicine(edited, medicineLines(edited, { 'it-med-3': 'tracking' }));
    expect(banner?.id).toBe('it-med-3');
  });

  it('History lists the save and each changed value in words, newest first', async () => {
    const { api } = await load('prescription');
    const reading = await reopened(api, 'it-med-1');
    const events = historyEvents({ saved: true, savedAt: '2026-11-22T09:00:00Z' }, reading, 'prescription');
    expect(events.some((e) => /^Saved 22 Nov$/.test(e.text))).toBe(true);
    expect(events.some((e) => /changed .* Needs checking again\.$/.test(e.text))).toBe(true);
  });

  it('a restricted record shows only what the person typed on the details card', async () => {
    const { reading } = await load('geneticTyped');
    const rows = restrictedRows(reading);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map((r) => r.label)).not.toContain('Notes');
  });
});

describe('RX-VER-14 reminder choices', () => {
  const now = new Date(2026, 10, 6, 10, 30).getTime();
  it('Tomorrow, In 3 days and In 1 week at 9:00 AM; a chosen date at the chosen time', () => {
    expect(remindAt('tomorrow', now, DEFAULT_REMIND_TIME)).toEqual(new Date(2026, 10, 7, 9, 0));
    expect(remindAt('in3', now, DEFAULT_REMIND_TIME)).toEqual(new Date(2026, 10, 9, 9, 0));
    expect(remindAt('week', now, DEFAULT_REMIND_TIME)).toEqual(new Date(2026, 10, 13, 9, 0));
    expect(remindAt('date', now, { hour: 18, minute: 30 }, new Date(2027, 0, 2))).toEqual(new Date(2027, 0, 2, 18, 30));
  });
  it('must be ahead of now and within the server\'s year', () => {
    expect(isValidRemindAt(new Date(2026, 10, 6, 9, 0), now)).toBe(false);
    expect(isValidRemindAt(new Date(2026, 10, 7, 9, 0), now)).toBe(true);
    expect(isValidRemindAt(new Date(2028, 0, 1), now)).toBe(false);
  });
});

describe('Share Original and Save to Files (R-DOC-02 §7, rules 5 and 6)', () => {
  const record = (over = {}) => ({ id: 'rec-1', isRestricted: false, pages: [{ id: 'p1', mimeType: 'image/jpeg' }, { id: 'p2', mimeType: 'image/jpeg' }] as never, ...over });
  const deps = (over: Partial<OriginalDeps> = {}) => {
    const log: string[] = [];
    const d: OriginalDeps = {
      cacheUri: async (name) => (log.push(`cache:${name}`), `file:///cache/${name}`),
      download: async (url, uri) => void log.push(`download:${url}->${uri}`),
      canShare: async () => true,
      share: async (uri) => void log.push(`share:${uri}`),
      saveToFolder: async (_u, name) => (log.push(`save:${name}`), 'saved'),
      remove: async (uri) => void log.push(`remove:${uri}`),
      ...over,
    };
    return { d, log };
  };
  const api = () => ({ pageSignedUrl: vi.fn(async (_id: string, pageId: string) => ({ signedUrl: `https://files.test/${pageId}?sig=1`, expiresInSeconds: 900, mimeType: 'image/jpeg' })) });

  it('asks for a fresh link per page, shares one generic file at a time, and removes every temporary file', async () => {
    const a = api();
    const { d, log } = deps();
    expect(await runOriginal('share', record(), a, d)).toBe('done');
    expect(a.pageSignedUrl.mock.calls).toEqual([['rec-1', 'p1', 'share'], ['rec-1', 'p2', 'share']]);
    expect(log.filter((l) => l.startsWith('remove:'))).toHaveLength(2);
    // No title, type, date or record id is in a file name that leaves the app (rule 8).
    expect(log.filter((l) => l.startsWith('cache:'))).toEqual(['cache:ayoreni-record-page-1.jpg', 'cache:ayoreni-record-page-2.jpg']);
    expect(originalFileName('application/pdf', 1)).toBe('ayoreni-record-page-1.pdf');
  });

  it('Save to Files is never offered for a restricted record, and refuses', async () => {
    const a = api();
    expect(await runOriginal('save', record({ isRestricted: true }), a, deps().d)).toBe('unavailable');
    expect(a.pageSignedUrl).not.toHaveBeenCalled();
  });

  it('a failed download still removes the temporary file; the picker cancel is quiet', async () => {
    const { d, log } = deps({ download: async () => { throw new Error('x'); } });
    expect(await runOriginal('share', record(), api(), d)).toBe('failed');
    expect(log.filter((l) => l.startsWith('remove:'))).toHaveLength(1);
    const cancelled = deps({ saveToFolder: async () => 'cancelled' });
    expect(await runOriginal('save', record(), api(), cancelled.d)).toBe('cancelled');
  });

  it('an unavailable share sheet says so before any link is asked for', async () => {
    const a = api();
    expect(await runOriginal('share', record(), a, deps({ canShare: async () => false }).d)).toBe('unavailable');
    expect(a.pageSignedUrl).not.toHaveBeenCalled();
  });
});

describe('S-RX-02 page rules', () => {
  const page = { key: 'a', uri: 'file:///a.jpg', source: 'camera' as const, mimeType: 'image/jpeg' as const, sizeBytes: 900_000, width: 1200, height: 1600 };
  it('a smooth, small-for-its-size photo is flagged; a detailed one, a PDF and an unknown size are not', () => {
    expect(pageMayBeHardToRead({ ...page, sizeBytes: 50_000 })).toBe(true);
    expect(pageMayBeHardToRead(page)).toBe(false);
    expect(pageMayBeHardToRead({ ...page, mimeType: 'application/pdf', sizeBytes: 10 })).toBe(false);
    expect(pageMayBeHardToRead({ ...page, width: undefined, sizeBytes: 10 })).toBe(false);
  });
  it('the last page cannot be removed; replacing keeps the position', () => {
    expect(canRemovePage({ pages: [page] })).toBe(false);
    expect(canRemovePage({ pages: [page, { ...page, key: 'b' }] })).toBe(true);
    expect(replaceAt({ pages: [page, { ...page, key: 'b' }] }, 1, { ...page, key: 'c' }).pages.map((p) => p.key)).toEqual(['a', 'c']);
  });
});

describe('the list payload', () => {
  it('accepts provider and a null progress (a restricted row), as api.md has them', async () => {
    const c = { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() };
    c.get.mockResolvedValueOnce({ data: [{ ...board('b-restricted'), provider: null, progress: null }, { ...board('b-rx'), provider: 'Dr. Rao' }] });
    const list = await createHealthRecordsApi(c as unknown as ApiClient).listRecords();
    expect(list[0]!.progress).toBeNull();
    expect(list[1]!.provider).toBe('Dr. Rao');
  });
});
