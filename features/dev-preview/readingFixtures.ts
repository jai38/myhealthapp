// DEV ONLY. A stateful fake of the Phase 5 reading routes over synthetic data ("Asha Test",
// "Testmed A 500 mg"). It stands in for the server, including the rules the app relies on: the
// server (never the app) works out verification status and counts (D3), a reading is a draft
// until confirmed, and saving makes no schedule, reminder or dose (D6). Nothing leaves the page.
import { ApiError } from '../../services/api/client';
import type { HealthRecord, HealthRecordDetail, HealthRecordsApi, SaveResult } from '../../services/records/health-records-service';
import type {
  DocumentType,
  ItemChange,
  LookAlike,
  Reading,
  ReadingField,
  ReadingItem,
  ReadingSummary,
  FieldEdits,
  VerificationStatus,
} from '../../services/records/reading-types';
import { DETAIL_IMAGES, DETAIL_PDF, PAGE_SVG, RECORDS } from './recordsFixtures';

export type ReadingScenario =
  | 'reading'
  | 'prescription'
  | 'lab'
  | 'noMedicines'
  | 'unreadableMedicines'
  | 'mixedFile'
  | 'cantTell'
  | 'failed'
  | 'genetic'
  | 'bill'
  | 'unreadableFile';

export interface FakeOptions {
  /** What POST /save answers the first time. */
  save?: 'saved' | 'name' | 'lookAlike' | 'nameThenLookAlike' | 'openSaved' | 'fails';
  /** Every call fails as if the network were down. */
  down?: boolean;
  /** The type is already confirmed and the record is being checked, not yet saved (3C). */
  confirmed?: boolean;
  /** The record starts out saved (Continue Verification). */
  saved?: boolean;
  /** A reading that finishes after this many getReading calls (default: at once). */
  readsAfter?: number;
}

const fld = (key: string, value: string | null, over: Partial<ReadingField> = {}): ReadingField => ({
  key,
  asWritten: value,
  readValue: value,
  userValue: null,
  value,
  source: value === null ? 'not_on_document' : 'read',
  unclear: false,
  history: [],
  ...over,
});

const item = (id: string, group: string, kind: string, fields: ReadingField[], over: Partial<ReadingItem> = {}): ReadingItem => ({
  id,
  group,
  kind,
  position: 0,
  sourcePage: 1,
  crop: null,
  asWritten: fields[0]?.asWritten ?? null,
  state: 'needs_check',
  origin: 'read',
  fields,
  ...over,
});

const details = (type: DocumentType): ReadingItem => {
  const date = type === 'laboratory_report' ? 'collectedDate' : type === 'medical_bill' ? 'billDate' : type === 'genetic_report' ? 'reportDate' : 'documentDate';
  const extra: Record<string, string | null> =
    type === 'prescription' ? { doctorName: 'Dr. Test Rao', clinicName: 'Testville Clinic' } : type === 'laboratory_report' ? { reportedDate: '2026-11-19', labName: 'Testlab' } : type === 'medical_bill' ? { providerName: 'Testville Pharmacy' } : type === 'genetic_report' ? { laboratory: 'Testgen Lab' } : {};
  return item('it-details', 'details', 'details', [fld('nameOnDocument', 'Asha Test'), fld(date, '2026-11-18'), ...Object.entries(extra).map(([k, v]) => fld(k, v))], { sourcePage: 1, crop: [20, 40, 160, 960] });
};

const medicine = (n: number, name: string, over: Partial<ReadingItem> = {}, unclearStrength = false): ReadingItem =>
  item(
    `it-med-${n}`,
    'medicines',
    'medicine',
    [
      fld('medicineName', name),
      unclearStrength ? fld('strength', null, { asWritten: '5?0 mg', source: 'read', unclear: true }) : fld('strength', '500 mg'),
      fld('form', 'Tablet'),
      fld('amount', '1 tablet'),
      fld('frequency', 'Twice a day'),
      fld('timing', 'After food'),
      fld('duration', '5 days'),
      fld('route', null),
      fld('instructions', null),
      fld('dates', null),
      fld('asNeeded', null),
    ],
    { position: n, crop: [200 + n * 120, 60, 300 + n * 120, 940], ...over },
  );

const PRESCRIPTION_ITEMS = (): ReadingItem[] => [
  details('prescription'),
  medicine(1, 'Testmed A'),
  medicine(2, 'Testmed B', {}, true),
  medicine(3, 'Testmed C'),
  item('it-test-1', 'tests_followups', 'test', [fld('text', 'Fasting blood sugar'), fld('timing', 'Next visit')], { crop: [700, 60, 780, 940] }),
];

const LAB_ITEMS = (): ReadingItem[] => [
  details('laboratory_report'),
  item('it-res-1', 'results', 'result', [fld('testName', 'Haemoglobin'), fld('value', '13.1'), fld('unit', 'g/dL')]),
  item('it-res-2', 'results', 'result', [fld('testName', 'Testmarker B'), fld('value', '4.2'), fld('unit', 'mmol/L')]),
];

function itemsFor(s: ReadingScenario): ReadingItem[] {
  switch (s) {
    case 'prescription':
      return PRESCRIPTION_ITEMS();
    case 'lab':
      return LAB_ITEMS();
    case 'noMedicines':
    case 'unreadableMedicines':
      return [details('prescription'), item('it-test-1', 'tests_followups', 'test', [fld('text', 'Review in two weeks')])];
    case 'genetic':
      return [details('genetic_report')];
    case 'bill':
      return [details('medical_bill')];
    default:
      return [];
  }
}

const TYPE_FOR: Record<ReadingScenario, DocumentType | null> = {
  reading: null,
  prescription: 'prescription',
  lab: 'laboratory_report',
  noMedicines: 'prescription',
  unreadableMedicines: 'prescription',
  mixedFile: 'prescription',
  cantTell: null,
  failed: null,
  genetic: 'genetic_report',
  bill: 'medical_bill',
  unreadableFile: null,
};

const CHECKED = new Set(['confirmed', 'edited', 'added_by_you', 'not_on_document']);

/** Stand-in for the server's rule (RX-VER-01): the app only ever shows what this returns. */
function summarise(items: ReadingItem[], reading: Pick<Reading, 'sections'>): ReadingSummary {
  const live = items.filter((i) => i.state !== 'removed');
  const checked = live.filter((i) => CHECKED.has(i.state) || i.state === 'unable_to_verify').length;
  const attention = live.filter((i) => i.state === 'needs_check').length;
  const decided = Object.values(reading.sections).some((s) => s.decision !== null);
  const allClear = live.length > 0 && live.every((i) => CHECKED.has(i.state));
  const verificationStatus: VerificationStatus = allClear ? 'verified' : checked > 0 || decided ? 'partially_verified' : 'unverified';
  return { verificationStatus, progress: { total: live.length, checked, needAttention: attention } };
}

export interface FakeReadingApi extends HealthRecordsApi {
  /** The calls made, in order, for tests: "saveRecord:{...}". No health data is ever in them. */
  calls: string[];
  /** The record as the server holds it now. */
  snapshot(): { record: HealthRecordDetail; reading: Reading | null };
}

export function fakeReadingApi(scenario: ReadingScenario, opts: FakeOptions = {}): FakeReadingApi {
  const calls: string[] = [];
  const confirmed = !!(opts.confirmed || opts.saved);
  const baseDetail = scenario === 'unreadableFile' ? DETAIL_PDF : DETAIL_IMAGES;
  let record: HealthRecordDetail = {
    ...baseDetail,
    id: 'rec-new',
    title: 'Health record · 10 Dec 2026',
    titleIsDefault: true,
    saved: opts.saved ?? false,
    readingStatus: scenario === 'reading' ? 'reading' : scenario === 'failed' ? 'failed' : 'read',
    documentType: TYPE_FOR[scenario] && confirmed ? TYPE_FOR[scenario] : null,
    typeConfirmed: confirmed,
    isRestricted: false,
  };
  let reads = 0;
  let failedOnce = false;

  const mixed = scenario === 'mixedFile';
  let reading: Reading | null = {
    id: 'read-1',
    recordId: 'rec-new',
    readingStatus: scenario === 'reading' ? 'reading' : scenario === 'failed' ? 'failed' : 'read',
    failureCode: scenario === 'failed' ? 'PROVIDER_ERROR' : scenario === 'unreadableFile' ? undefined : undefined,
    suggestedType: scenario === 'mixedFile' ? 'prescription' : scenario === 'cantTell' || scenario === 'reading' || scenario === 'failed' || scenario === 'unreadableFile' ? null : TYPE_FOR[scenario],
    typeUncertain: scenario === 'cantTell' || scenario === 'unreadableFile',
    documentType: confirmed ? TYPE_FOR[scenario] : null,
    typeConfirmed: confirmed,
    extractedType: confirmed ? TYPE_FOR[scenario] : null,
    contentRead: ['prescription', 'lab', 'noMedicines', 'unreadableMedicines', 'genetic', 'bill'].includes(scenario),
    mixedFile: mixed ? { segments: [{ fromPage: 1, toPage: 2, type: 'prescription' }, { fromPage: 3, toPage: 3, type: 'laboratory_report' }] } : null,
    counts: scenario === 'prescription' ? { medicines: 3, tests: 1 } : scenario === 'lab' ? { results: 2 } : scenario === 'noMedicines' || scenario === 'unreadableMedicines' ? { medicines: 0, tests: 1 } : {},
    sections:
      scenario === 'noMedicines'
        ? { medicines: { found: 'none', decision: null } }
        : scenario === 'unreadableMedicines'
          ? { medicines: { found: 'unreadable', decision: null } }
          : scenario === 'prescription'
            ? { medicines: { found: 'found', decision: null } }
            : {},
    nameOnDocument: 'Asha Test',
    nameMatchesProfile: opts.save === 'name' || opts.save === 'nameThenLookAlike' ? false : true,
    progress: { total: 0, checked: 0, needAttention: 0 },
    verificationStatus: 'unverified',
    items: confirmed || ['prescription', 'lab', 'noMedicines', 'unreadableMedicines', 'genetic', 'bill'].includes(scenario) ? itemsFor(scenario) : [],
    outOfDate: [],
  };
  if (scenario === 'noMedicines' || scenario === 'unreadableMedicines') reading.items = reading.items.filter((i) => i.group !== 'medicines');
  const refresh = () => {
    if (reading) Object.assign(reading, summarise(reading.items, reading));
  };
  refresh();

  const fail = () => {
    if (opts.down) throw new ApiError(0, 'NETWORK_ERROR', 'down');
  };
  const later = <T,>(fn: () => T): Promise<T> =>
    new Promise((resolve, reject) =>
      setTimeout(() => {
        try {
          fail();
          resolve(fn());
        } catch (e) {
          reject(e);
        }
      }, 0),
    );
  const log = (name: string) => calls.push(name);
  const need = (): Reading => {
    if (!reading) throw new ApiError(404, 'NOT_FOUND', 'No reading');
    return reading;
  };
  const find = (itemId: string): ReadingItem => {
    const found = need().items.find((i) => i.id === itemId);
    if (!found) throw new ApiError(404, 'NOT_FOUND', 'No such item');
    return found;
  };
  const change = (it: ReadingItem): ItemChange => {
    refresh();
    const r = need();
    return { item: { ...it, fields: it.fields.map((f) => ({ ...f })) }, reading: { verificationStatus: r.verificationStatus, progress: { ...r.progress } } };
  };
  const apply = (it: ReadingItem, edits: FieldEdits | undefined, state: ReadingItem['state']) => {
    for (const [key, edit] of Object.entries(edits ?? {})) {
      const f = it.fields.find((x) => x.key === key);
      if (!f) continue;
      if (typeof edit === 'string') Object.assign(f, { userValue: edit, value: edit, source: 'edited', unclear: false });
      else Object.assign(f, { userValue: null, value: null, source: 'not_on_document', unclear: false });
    }
    it.state = state;
  };

  const lookAlike: LookAlike = { recordId: 'rec-old', title: 'Asha Test prescription', documentType: 'prescription', documentDate: '2026-11-18', provider: 'Testville Clinic', pageCount: 1, savedAt: '2026-11-19T08:00:00Z', matchedOn: ['date', 'provider'] };

  const api: FakeReadingApi = {
    calls,
    snapshot: () => ({ record, reading }),
    uploadIntent: () => later(() => ({ storageKey: 'documents/p/1', uploadSignedUrl: 'https://files.test/1', expiresInSeconds: 900 })),
    confirmUpload: () => later(() => 'doc-1'),
    createRecord: () => later(() => record),
    listRecords: () => later(() => [record]),
    getRecord: () => later(() => ({ ...record })),
    renameRecord: (_id, title) =>
      later(() => {
        record = { ...record, title, titleIsDefault: false };
        return record;
      }),
    deleteRecord: () =>
      later(() => {
        log('deleteRecord');
      }),
    pageSignedUrl: (_id, pageId) => later(() => ({ signedUrl: PAGE_SVG(pageId), expiresInSeconds: 900, mimeType: 'image/jpeg' })),

    getReading: () =>
      later(() => {
        log('getReading');
        reads += 1;
        if (reading && reading.readingStatus === 'reading' && opts.readsAfter !== undefined && reads > opts.readsAfter) {
          reading.readingStatus = 'read';
          record = { ...record, readingStatus: 'read' };
        }
        return reading ? { ...reading, items: reading.items.map((i) => ({ ...i })) } : null;
      }),
    readAgain: (_id, o) =>
      later(() => {
        log(`readAgain:${o?.discardChecked ? 'discard' : 'keep'}`);
        const r = need();
        if (!o?.discardChecked && r.items.some((i) => CHECKED.has(i.state))) throw new ApiError(409, 'READING_HAS_CHECKED_ITEMS', 'Checked items');
        r.readingStatus = 'read';
        record = { ...record, readingStatus: 'read' };
        if (!r.items.length) r.items = itemsFor('prescription');
        r.suggestedType = r.suggestedType ?? 'prescription';
        refresh();
        return { ...r };
      }),
    confirmType: (_id, type, o) =>
      later(() => {
        log(`confirmType:${type}${o?.removeRestriction ? ':removeRestriction' : ''}`);
        const r = need();
        r.documentType = type;
        r.typeConfirmed = true;
        r.extractedType = type;
        r.contentRead = true;
        r.items = itemsFor(type === 'prescription' ? 'prescription' : type === 'laboratory_report' ? 'lab' : type === 'genetic_report' ? 'genetic' : 'bill').map((i) => (i.group === 'details' ? details(type) : i));
        if (type !== 'prescription' && type !== 'laboratory_report') r.items = [details(type)];
        r.sections = type === 'prescription' ? { medicines: { found: 'found', decision: null } } : {};
        record = { ...record, documentType: type, typeConfirmed: true, isRestricted: type === 'genetic_report' ? true : o?.removeRestriction ? false : record.isRestricted };
        refresh();
        return { ...r };
      }),
    splitRecord: (_id, segments) =>
      later(() => {
        log(`splitRecord:${segments.length}`);
        return segments.map((s, n) => ({ ...DETAIL_IMAGES, id: `rec-split-${n + 1}`, pages: DETAIL_IMAGES.pages.slice(s.fromPage - 1, s.toPage) }));
      }),
    editItem: (_id, itemId, fields) =>
      later(() => {
        log(`editItem:${itemId}`);
        const it = find(itemId);
        apply(it, fields, it.state === 'confirmed' || it.state === 'edited' ? 'edited' : 'needs_check');
        return change(it);
      }),
    confirmItem: (_id, itemId, fields) =>
      later(() => {
        log(`confirmItem:${itemId}`);
        const it = find(itemId);
        apply(it, fields, 'needs_check');
        const open = it.fields.filter((f) => f.unclear && (f.value === null || f.source === 'read' || f.source === 'unable')).map((f) => f.key);
        if (open.length) throw new ApiError(400, 'UNRESOLVED_FIELDS', 'Some fields are unclear', { fields: open });
        it.state = it.state === 'needs_check' && it.fields.some((f) => f.source === 'edited') ? 'edited' : it.origin === 'you' ? 'added_by_you' : 'confirmed';
        return change(it);
      }),
    unableItem: (_id, itemId, fieldKeys) =>
      later(() => {
        log(`unableItem:${itemId}`);
        const it = find(itemId);
        for (const f of it.fields) if (!fieldKeys || fieldKeys.includes(f.key)) Object.assign(f, { source: 'unable', unclear: false });
        it.state = 'unable_to_verify';
        return change(it);
      }),
    removeItem: (_id, itemId) =>
      later(() => {
        log(`removeItem:${itemId}`);
        const it = find(itemId);
        it.state = 'removed';
        return change(it);
      }),
    restoreItem: (_id, itemId) =>
      later(() => {
        log(`restoreItem:${itemId}`);
        const it = find(itemId);
        it.state = 'needs_check';
        return change(it);
      }),
    addItem: (_id, input) =>
      later(() => {
        log(`addItem:${input.group}:${input.kind}`);
        const r = need();
        const it = item(`it-added-${r.items.length + 1}`, input.group, input.kind, Object.entries(input.fields).map(([k, v]) => fld(k, v, { source: 'edited', userValue: v, asWritten: null, readValue: null })), { state: 'added_by_you', origin: 'you', sourcePage: input.sourcePage ?? null });
        r.items.push(it);
        if (r.sections[input.group]) r.sections[input.group] = { found: 'found', decision: null };
        return change(it);
      }),
    confirmGroup: (_id, group) =>
      later(() => {
        log(`confirmGroup:${group}`);
        const r = need();
        const ids: string[] = [];
        for (const it of r.items) if (it.group === group && it.state === 'needs_check' && !it.fields.some((f) => f.unclear)) {
          it.state = 'confirmed';
          ids.push(it.id);
        }
        refresh();
        const skipped = r.items.filter((i) => i.group === group && i.state === 'needs_check').map((i) => i.id);
        return { confirmedItemIds: ids, skippedItemIds: skipped, reading: { verificationStatus: r.verificationStatus, progress: { ...r.progress } } };
      }),
    decideSection: (_id, group, decision) =>
      later(() => {
        log(`decideSection:${group}:${decision}`);
        const r = need();
        const section = r.sections[group] ?? { found: 'none' as const, decision: null };
        r.sections[group] = { ...section, decision };
        refresh();
        return { group, found: section.found, decision, reading: { verificationStatus: r.verificationStatus, progress: { ...r.progress } } };
      }),
    saveRecord: (_id, body) =>
      later((): SaveResult => {
        log(`saveRecord:${JSON.stringify(body ?? {})}`);
        const mode = opts.save ?? 'saved';
        const nameAsked = mode === 'name' || mode === 'nameThenLookAlike';
        const lookAsked = mode === 'lookAlike' || mode === 'nameThenLookAlike';
        if (mode === 'fails' && !failedOnce) {
          failedOnce = true;
          throw new ApiError(500, 'INTERNAL', 'Could not save');
        }
        if (mode === 'openSaved') return { saved: false, reason: 'opened_saved', openRecordId: 'rec-old' };
        // The name check comes before the look-alike check (api.md, D10 before D8).
        if (nameAsked && !body?.nameDecision) return { saved: false, reason: 'needs_decision', nameMismatch: true, nameOnDocument: 'Meera Sample', lookAlikes: [] };
        if (lookAsked && !body?.duplicate) return { saved: false, reason: 'needs_decision', nameMismatch: false, nameOnDocument: null, lookAlikes: [lookAlike] };
        if (body?.duplicate?.choice === 'open_saved') return { saved: false, reason: 'opened_saved', openRecordId: body.duplicate.recordId ?? 'rec-old' };
        const r = need();
        record = { ...record, saved: true, savedAt: '2026-12-10T10:00:00Z', verificationStatus: r.verificationStatus } as HealthRecordDetail;
        return { saved: true, record, summary: { total: r.progress.total, checked: r.progress.checked, needAttention: r.progress.needAttention } };
      }),
    notMine: () =>
      later(() => {
        log('notMine');
      }),
  };
  return api;
}

// Records in every status, for Documents (ST-01) and its previews.
const withStatus = (over: Partial<(typeof RECORDS)[number]>, id: string, title: string) => ({ ...RECORDS[3]!, id, title, saved: true, typeConfirmed: true, documentType: 'prescription' as const, ...over });
export const RECORDS_BY_STATUS: HealthRecord[] = [
  withStatus({ readingStatus: 'reading', typeConfirmed: false, documentType: null, saved: false }, 'st-reading', 'Asha Test photo'),
  withStatus({ verificationStatus: 'unverified' }, 'st-unverified', 'Asha Test prescription'),
  withStatus({ verificationStatus: 'partially_verified', progress: { total: 4, checked: 3, needAttention: 1 } }, 'st-partial', 'Asha Test follow-up'),
  withStatus({ verificationStatus: 'verified', documentType: 'laboratory_report' }, 'st-verified', 'Asha Test blood report'),
  withStatus({ isRestricted: true, documentType: 'genetic_report', title: 'Restricted record', documentDate: null }, 'st-restricted', 'Restricted record'),
  withStatus({ saved: false, readingStatus: 'read' }, 'st-notsaved', 'Asha Test scan'),
];

