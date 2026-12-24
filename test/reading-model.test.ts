// Plan v2 Phase 5 T2: the reading API paths and schemas, the reading rules (D3 to D11) and the
// Documents filter. Synthetic data only.
import { describe, expect, it, vi } from 'vitest';
import { createHealthRecordsApi } from '../services/records/health-records-service';
import type { ApiClient } from '../services/api/client';
import { ReadingSchema, DOCUMENT_TYPES } from '../services/records/reading-types';
import { cropLayout, flowStage, isPending, isValidDateInput, rowAction, rowActionLabel, typeHint, unresolvedFields, sectionView, recordStatus, recordStatusWords, isSettled, cleanDrafts } from '../features/reading/readingModel';
import { filterByStatus } from '../features/recordsLibrary/recordsModel';
import { FULL_REVIEW_TYPES, DETAILS_FIELDS, TYPE_META } from '../features/reading/typeRegistry';
import { RECORDS_BY_STATUS, fakeReadingApi } from '../features/dev-preview/readingFixtures';
import { DETAIL_IMAGES } from '../features/dev-preview/recordsFixtures';

const client = () => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() });
const as = (c: ReturnType<typeof client>) => c as unknown as ApiClient;

const readingOf = async (scenario: Parameters<typeof fakeReadingApi>[0], opts = {}) => (await fakeReadingApi(scenario, opts).getReading('rec-new'))!;

describe('reading API calls', () => {
  it('uses the documented routes and never sends a patient id', async () => {
    const c = client();
    const reading = await readingOf('prescription', { confirmed: true });
    c.get.mockResolvedValue({ data: reading });
    c.post.mockResolvedValue({ data: reading });
    const api = createHealthRecordsApi(as(c));
    await api.getReading('r 1');
    await api.confirmType('r 1', 'prescription');
    await api.confirmType('r 1', 'other_document', { removeRestriction: true });
    await api.readAgain('r 1', { discardChecked: true });
    expect(c.get.mock.calls[0]).toEqual(['/records/r%201/reading']);
    expect(c.post.mock.calls[0]).toEqual(['/records/r%201/type', { type: 'prescription' }]);
    expect(c.post.mock.calls[1]).toEqual(['/records/r%201/type', { type: 'other_document', removeRestriction: true }]);
    expect(c.post.mock.calls[2]).toEqual(['/records/r%201/read', { discardChecked: true }]);
    expect(JSON.stringify([...c.get.mock.calls, ...c.post.mock.calls])).not.toMatch(/patientProfileId/);
  });

  it('asks for Records to Review with ?pending=true', async () => {
    const c = client();
    c.get.mockResolvedValue({ data: [] });
    await createHealthRecordsApi(as(c)).listRecords({ pending: true });
    expect(c.get.mock.calls[0]).toEqual(['/records?pending=true']);
  });

  it('save sends nothing when there is no decision, and the decision when there is one', async () => {
    const c = client();
    c.post.mockResolvedValue({ data: { saved: false, reason: 'opened_saved', openRecordId: 'rec-old' } });
    const api = createHealthRecordsApi(as(c));
    expect(await api.saveRecord('r1')).toEqual({ saved: false, reason: 'opened_saved', openRecordId: 'rec-old' });
    await api.saveRecord('r1', { duplicate: { choice: 'different' } });
    expect(c.post.mock.calls[0]).toEqual(['/records/r1/save', undefined]);
    expect(c.post.mock.calls[1]).toEqual(['/records/r1/save', { duplicate: { choice: 'different' } }]);
  });

  it('a reply with a confidence value is read without it (D5)', () => {
    const parsed = ReadingSchema.parse({ id: 'a', recordId: 'b', readingStatus: 'read', confidence: 0.4, items: [] });
    expect(JSON.stringify(parsed)).not.toMatch(/confidence/);
  });
});

describe('reading rules', () => {
  it('has the nine types, details fields for every one, and a full review for each', () => {
    expect(DOCUMENT_TYPES).toHaveLength(9);
    for (const type of DOCUMENT_TYPES) {
      expect(TYPE_META[type]).toBeTruthy();
      expect(DETAILS_FIELDS[type].length).toBeGreaterThan(1);
    }
    expect([...FULL_REVIEW_TYPES].sort()).toEqual([...DOCUMENT_TYPES].sort());
  });

  it('the hint counts what was read; a genetic report gets its private hint; nothing is guessed otherwise', async () => {
    const r = await readingOf('prescription');
    expect(typeHint(r, 'prescription')).toMatch(/3 medicines/);
    expect(typeHint(r, 'laboratory_report')).toBeNull();
    expect(typeHint(r, 'genetic_report')).toBeTruthy();
  });

  it('an unclear field stays unresolved until the draft has a value; a blank does not settle it', async () => {
    const r = await readingOf('prescription', { confirmed: true });
    const med = r.items.find((i) => i.id === 'it-med-2')!;
    expect(unresolvedFields(med, {})).toEqual(['strength']);
    expect(unresolvedFields(med, { strength: '  ' })).toEqual(['strength']);
    expect(unresolvedFields(med, { strength: '500 mg' })).toEqual([]);
    expect(unresolvedFields(med, { strength: { notOnDocument: true } })).toEqual([]);
    expect(isSettled(undefined)).toBe(false);
    expect(cleanDrafts({ strength: ' 500 mg ', form: '  ' })).toEqual({ strength: '500 mg' });
  });

  it('no medicines, unreadable and removed are different sections', async () => {
    const none = await readingOf('noMedicines', { confirmed: true });
    const unreadable = await readingOf('unreadableMedicines', { confirmed: true });
    expect(sectionView(none, 'medicines').kind).toBe('none');
    expect(sectionView(unreadable, 'medicines').kind).toBe('unreadable');
  });

  it('flowStage never skips the type confirmation', async () => {
    expect(flowStage(await readingOf('reading'), { typeConfirmed: false })).toBe('reading');
    expect(flowStage(await readingOf('failed'), { typeConfirmed: false })).toBe('failed');
    expect(flowStage(await readingOf('prescription'), { typeConfirmed: false })).toBe('type');
    expect(flowStage(await readingOf('prescription', { confirmed: true }), { typeConfirmed: true })).toBe('check');
    expect(flowStage(null, { typeConfirmed: false })).toBe('type');
  });

  it('dates accept YYYY-MM-DD, YYYY-MM and YYYY and nothing invented', () => {
    for (const ok of ['2026-11-18', '2026-11', '2026']) expect(isValidDateInput(ok)).toBe(true);
    for (const bad of ['', '18/11/2026', '2026-13', '2026-02-31', '1800', 'soon']) expect(isValidDateInput(bad)).toBe(false);
  });
});

describe('status and the Documents filter (ST-01, D3)', () => {
  const by = (id: string) => RECORDS_BY_STATUS.find((r) => r.id === id)!;

  it('words come from the server status; the app never works one out', () => {
    expect(recordStatusWords(recordStatus(by('st-reading')))).toBe('Reading…');
    expect(recordStatusWords(recordStatus(by('st-partial')))).toBe('Partially Verified · 3 of 4 checked');
    expect(recordStatusWords(recordStatus(by('st-verified')))).toBe('Verified');
    expect(recordStatusWords(recordStatus(by('st-unverified')))).toMatch(/Not checked yet|Unverified/);
  });

  it('Pending Verification is saved and not verified; Verified is saved and verified', () => {
    // DA-19: an unfinished record (left before saving, reading over) is in Needs checking too; one still reading is not.
    expect(filterByStatus(RECORDS_BY_STATUS, 'pending').map((r) => r.id)).toEqual(['st-unverified', 'st-partial', 'st-restricted', 'st-notsaved']);
    expect(filterByStatus(RECORDS_BY_STATUS, 'verified').map((r) => r.id)).toEqual(['st-verified']);
    expect(filterByStatus(RECORDS_BY_STATUS, 'all')).toHaveLength(RECORDS_BY_STATUS.length);
  });

  it('the row action: Continue half-way, Verify when nothing is checked, none when Verified or still reading', () => {
    expect(rowAction(by('st-partial'))).toBe('continue');
    expect(rowAction(by('st-unverified'))).toBe('verify');
    expect(rowAction(by('st-verified'))).toBeNull();
    expect(rowAction(by('st-reading'))).toBeNull();
    expect(rowAction(by('st-notsaved'))).toBe('continue');
  });

  // DA-19: leaving during "Reading your document…" left a record with no way on and outside "Needs checking".
  it('DA-19: an unfinished record always has a way on, and counts under Needs checking', () => {
    const left = { ...by('st-reading'), readingStatus: 'read' as const };
    expect(rowAction(left)).toBe('check');
    expect(rowActionLabel('check')).toBe('Continue checking');
    const failed = { ...by('st-reading'), readingStatus: 'failed' as const };
    expect(rowAction(failed)).toBe('open');
    expect(rowActionLabel('open')).toBe('Open to finish');
    expect(isPending(left)).toBe(true);
    // The server's ?pending=true leaves out an unsaved record whose reading failed.
    expect(isPending(failed)).toBe(false);
    expect(isPending(by('st-reading'))).toBe(false);
    expect(isPending(by('st-verified'))).toBe(false);
    expect(filterByStatus([left, failed, by('st-reading')], 'pending')).toHaveLength(1);
  });
});

describe('source crop (D11)', () => {
  it('shows the whole page when there is no box', () => {
    const l = cropLayout({ box: null, pageWidth: 1200, pageHeight: 1600, boxWidth: 300, maxHeight: 400 });
    expect(l.mark).toBeNull();
    expect(l.image.height).toBeLessThanOrEqual(400);
  });

  it('keeps the box inside the shown area and the crop within the height limit', () => {
    const l = cropLayout({ box: [200, 100, 300, 900], pageWidth: 1200, pageHeight: 1600, boxWidth: 300, maxHeight: 200 });
    expect(l.container.height).toBeLessThanOrEqual(200 + 0.001);
    expect(l.mark!.left).toBeGreaterThanOrEqual(0);
    expect(l.mark!.left + l.mark!.width).toBeLessThanOrEqual(300.001);
  });

  it('survives a box at the page edge and a reversed box', () => {
    const edge = cropLayout({ box: [0, 0, 50, 1000], pageWidth: 1000, pageHeight: 1000, boxWidth: 300, maxHeight: 300 });
    const rev = cropLayout({ box: [300, 900, 200, 100], pageWidth: 1000, pageHeight: 1000, boxWidth: 300, maxHeight: 300 });
    expect(Number.isFinite(edge.image.left) && Number.isFinite(rev.mark!.width)).toBe(true);
    expect(rev.mark!.width).toBeGreaterThan(0);
  });
});

describe('the fake server follows the rules the app relies on', () => {
  it('confirming an unclear field without a value is refused (UNRESOLVED_FIELDS)', async () => {
    const api = fakeReadingApi('prescription', { confirmed: true });
    await expect(api.confirmItem('rec-new', 'it-med-2')).rejects.toMatchObject({ code: 'UNRESOLVED_FIELDS', details: { fields: ['strength'] } });
    const done = await api.confirmItem('rec-new', 'it-med-2', { strength: '500 mg' });
    expect(done.item.state).toBe('edited');
    expect(done.item.fields.find((f) => f.key === 'strength')!.source).toBe('edited');
  });

  it('Try Again after checking needs an explicit discard', async () => {
    const api = fakeReadingApi('prescription', { confirmed: true });
    await api.confirmItem('rec-new', 'it-med-1');
    await expect(api.readAgain('rec-new')).rejects.toMatchObject({ code: 'READING_HAS_CHECKED_ITEMS' });
    await expect(api.readAgain('rec-new', { discardChecked: true })).resolves.toBeTruthy();
  });

  it('a record stays what it was until saved, and keeps its pages', () => {
    const api = fakeReadingApi('prescription');
    expect(api.snapshot().record.saved).toBe(false);
    expect(api.snapshot().record.pages).toHaveLength(DETAIL_IMAGES.pages.length);
  });
});
