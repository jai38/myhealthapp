// DEV ONLY. A stateful fake of the Phase 5 reading routes over synthetic data ("Asha Test",
// "Testmed A 500 mg"). It stands in for the server, including the rules the app relies on: the
// server (never the app) works out verification status and counts (D3), a reading is a draft
// until confirmed, and saving makes no schedule, reminder or dose (D6). Nothing leaves the page.
import { isFlaggedResult } from '../reading/typedModel';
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
  | 'billUnclearTotal'
  | 'labNoResults'
  | 'imaging'
  | 'imagingNoImpression'
  | 'consultation'
  | 'hospital'
  | 'vaccination'
  | 'vaccinationNoDoses'
  | 'geneticTyped'
  | 'other'
  | 'otherUnreadable'
  | 'unreadableFile';

export interface FakeOptions {
  /** What POST /save answers the first time. */
  save?: 'saved' | 'name' | 'lookAlike' | 'nameThenLookAlike' | 'openSaved' | 'fails';
  /** Every call fails as if the network were down. */
  down?: boolean;
  /** The type is already confirmed and the record is being checked, not yet saved (3C). */
  confirmed?: boolean;
  /** Two medicines and the document details are already confirmed (the board's 3C with Save & Continue to Medicines). */
  checked?: boolean;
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

/** A value the reading found. */
const read = (key: string, value: string | null, over: Partial<ReadingField> = {}) => fld(key, value, { source: 'read', ...over });
/** A line of the document that could not be read clearly: the printed wording, no value. */
const unclear = (key: string, printed: string): ReadingField => fld(key, null, { asWritten: printed, source: 'read', unclear: true });
/** A field the reading found nothing for. Not the same as "not on the document". */
const nothing = (key: string): ReadingField => fld(key, null, { source: 'read' });

const DETAIL_FIELDS: Record<DocumentType, Array<[string, string | null]>> = {
  prescription: [['nameOnDocument', 'Asha Test'], ['documentDate', '2026-11-18'], ['doctorName', 'Dr. Test Rao'], ['clinicName', 'Testville Clinic']],
  laboratory_report: [['labName', 'Testlab'], ['nameOnDocument', 'Asha Test'], ['collectedDate', '2026-11-18'], ['reportedDate', '2026-11-19'], ['referredBy', 'Dr. Test Rao']],
  imaging_report: [['testType', 'MRI'], ['bodyPart', 'Lumbar spine'], ['studyDate', '2026-11-18'], ['reportDate', '2026-11-19'], ['centreName', 'Testscan Centre'], ['nameOnDocument', 'Asha Test'], ['reportedBy', 'Dr. Test Iyer']],
  consultation: [['doctorName', 'Dr. Test Rao'], ['specialty', 'Testology'], ['visitDate', '2026-11-18'], ['clinicName', 'Testville Clinic'], ['nameOnDocument', 'Asha Test']],
  hospitalization: [['hospitalName', 'Testville Hospital'], ['department', 'Surgery'], ['admissionDate', '2026-11-03'], ['dischargeDate', '2026-11-07'], ['treatingDoctor', 'Dr. Test Rao'], ['nameOnDocument', 'Asha Test']],
  vaccination: [['nameOnDocument', 'Asha Test'], ['issuer', 'Testville Health Centre'], ['referenceId', '1234567890']],
  medical_bill: [['providerName', 'Testville Hospital'], ['billDate', '2026-11-07'], ['nameOnDocument', 'Asha Test'], ['billNumber', 'B-1001'], ['billType', 'Final bill']],
  genetic_report: [],
  other_document: [['title', 'Medical certificate'], ['nameOnDocument', 'Asha Test'], ['documentDate', '2026-11-20'], ['issuer', 'Dr. Test Rao'], ['subtype', 'Medical certificate'], ['referenceNumber', '2207']],
};
const GENETIC_KEYS = ['nameOnDocument', 'reportDate', 'laboratory', 'testName'];

const details = (type: DocumentType, over: Record<string, string | null> = {}): ReadingItem => {
  const base = DETAIL_FIELDS[type].map(([k, v]) => [k, k in over ? (over[k] ?? null) : v] as [string, string | null]);
  // A genetic report is read for nothing: the person types its details (CLR-08).
  const fields = type === 'genetic_report' ? GENETIC_KEYS.map((k) => (k in over ? read(k, over[k] ?? null) : nothing(k))) : base.map(([k, v]) => (v === null ? nothing(k) : fld(k, v)));
  return item('it-details', 'details', 'details', fields, { sourcePage: 1, crop: [20, 40, 160, 960] });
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

const result = (n: number, section: string, name: string, value: string | null, unit: string | null, range: string | null, extra: Array<[string, string]> = [], over: Partial<ReadingItem> = {}): ReadingItem =>
  item(
    `it-res-${n}`,
    'results',
    'result',
    [
      fld('testName', name),
      value === null ? unclear('result', '1,5?,000') : fld('result', value),
      unit ? fld('unit', unit) : nothing('unit'),
      range ? fld('referenceRange', range) : nothing('referenceRange'),
      ...extra.map(([k, v]) => fld(k, v)),
    ],
    { position: n, section, crop: [100 + n * 60, 40, 150 + n * 60, 960], ...over },
  );

const block = (id: string, group: string, kind: string, text: string | null, over: Partial<ReadingItem> = {}, extra: ReadingField[] = []): ReadingItem =>
  item(id, group, kind, [text === null ? unclear('text', 'ill?gible words') : fld('text', text), ...extra], { crop: [300, 60, 420, 940], ...over });

const LAB_ITEMS = (): ReadingItem[] => [
  details('laboratory_report'),
  result(1, 'Lipid Profile', 'Total Cholesterol', '250', 'mg/dL', '< 200'),
  result(2, 'Lipid Profile', 'Testmarker B', '7.1', 'mmol/L', '3.5-5.0', [['flag', 'H']]),
  result(3, 'Lipid Profile', 'Testcount C', null, '/µL', null),
  result(4, 'Blood Count', 'Haemoglobin', '13.1', 'g/dL', '12.0-15.5'),
  result(5, 'Blood Count', 'Testmarker D', '9.9', 'mg/L', '< 5.0', [['flag', 'HH'], ['criticalNote', 'Call the lab at once']]),
  result(6, 'Blood Count', 'Test HbA1c', '6.1', '%', null, [['previousValue', '7.8 %']]),
  item('it-nar-1', 'results', 'narrative', [fld('title', 'Comments'), fld('text', 'Synthetic comment as printed by the lab.')], { position: 7, section: 'Comments' }),
  item('it-tab-1', 'results', 'table', [fld('title', 'Culture and sensitivity'), fld('text', 'Organism: Testbug. Testcillin: S. Testmycin: R.')], { position: 8, section: 'Comments' }),
];

const IMAGING_ITEMS = (withImpression = true): ReadingItem[] => [
  details('imaging_report'),
  ...(withImpression ? [block('it-imp', 'content', 'impression', 'Synthetic impression text as written by the reporting doctor.')] : []),
  block('it-rec', 'content', 'recommendation', 'Follow-up MRI in 6 months'),
  block('it-fin-1', 'content', 'findings', 'Synthetic findings paragraph one.'),
  block('it-fin-2', 'content', 'technique', 'Synthetic technique line.'),
];

const CONSULT_ITEMS = (): ReadingItem[] => [
  details('consultation'),
  item('it-dx-1', 'diagnosis', 'diagnosis', [fld('text', 'k/c/o HTN')]),
  item('it-dx-2', 'diagnosis', 'diagnosis', [unclear('text', 'T2D?')]),
  medicine(1, 'Testmed A'),
  medicine(2, 'Testmed B', {}, true),
  item('it-fu-1', 'tests_followups', 'followup', [fld('text', 'Review in 4 weeks'), fld('timing', null)]),
  item('it-ref-1', 'tests_followups', 'referral', [fld('text', 'Refer to testology for evaluation'), fld('timing', null)]),
  item('it-vit-1', 'vitals', 'vital', [fld('name', 'BP'), fld('value', '150/90'), fld('unit', null)]),
  block('it-note-1', 'notes', 'complaints', 'Synthetic complaint as written.'),
  block('it-note-2', 'notes', 'advice', 'Synthetic advice as written.'),
];

const HOSPITAL_ITEMS = (): ReadingItem[] => [
  details('hospitalization'),
  item('it-hdx-1', 'diagnoses', 'diagnosis', [fld('text', 'Testitis'), fld('label', 'Final')]),
  item('it-proc-1', 'procedures', 'procedure', [fld('name', 'Testectomy'), fld('date', '2026-11-05'), fld('surgeon', 'Dr. Test Rao')]),
  medicine(1, 'Testmed A'),
  item('it-chg-1', 'medicine_changes', 'medicine_change', [fld('text', 'Stop Testmed C')]),
  item('it-alg-1', 'allergies', 'allergy', [fld('text', 'Allergic to Testcillin — rash')]),
  item('it-hfu-1', 'followups', 'followup', [fld('text', 'Review in surgery OPD after 1 week'), fld('timing', null)]),
  block('it-warn-1', 'notes', 'warning_signs', 'Come back immediately if fever or bleeding.'),
  block('it-course-1', 'notes', 'course', 'Synthetic course in hospital as written.'),
  block('it-impl-1', 'notes', 'implant', 'Synthetic implant: type A, size 3.'),
];

const dose = (n: number, name: string, date: string | null, label: string | null, over: Partial<ReadingItem> = {}, unclearName = false): ReadingItem =>
  item(
    `it-dose-${n}`,
    'doses',
    'dose',
    [unclearName ? unclear('vaccineName', 'Test?vax') : fld('vaccineName', name), date ? fld('dateGiven', date) : nothing('dateGiven'), label ? fld('doseLabel', label) : nothing('doseLabel'), fld('brand', n === 1 ? 'Testbrand' : null), fld('batch', n === 1 ? 'TB-77' : null)],
    { position: n, crop: [100 + n * 80, 40, 160 + n * 80, 960], ...over },
  );

const VACCINATION_ITEMS = (): ReadingItem[] => [
  details('vaccination'),
  dose(1, 'Testvax', '2021-06-14', 'Dose 2'),
  dose(2, 'Testvax B', '2019-03', 'Booster'),
  dose(3, 'Testvax C', null, 'Dose 1'),
  dose(4, 'x', '2020-01-10', null, {}, true),
  block('it-nd-1', 'next_due', 'next_due', 'Next dose due 12 Jan 2027'),
  block('it-rx-1', 'reactions', 'reaction', 'Fever after dose 2'),
];

const line = (n: number, description: string, amount: string): ReadingItem =>
  item(`it-line-${n}`, 'lines', 'line', [fld('description', description), fld('quantity', '1'), fld('amount', amount), n === 6 ? fld('batch', 'TB-9') : nothing('batch'), n === 6 ? fld('expiry', '2027-05') : nothing('expiry')], { position: n });

const BILL_ITEMS = (unclearTotal = false): ReadingItem[] => [
  details('medical_bill'),
  item('it-total', 'amounts', 'total', [fld('label', 'Total'), unclearTotal ? unclear('amount', '₹1,2?,450') : fld('amount', '₹1,23,450.00')]),
  item('it-paid', 'amounts', 'amount', [fld('label', 'Paid'), fld('amount', '₹1,00,000.00')]),
  item('it-bal', 'amounts', 'amount', [fld('label', 'Balance due'), fld('amount', '₹23,450.00')]),
  item('it-pay', 'amounts', 'payment_mode', [fld('text', 'UPI')]),
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => line(n, `Test charge ${n}`, `₹${n * 1000}.00`)),
  block('it-bnote-1', 'notes', 'note', 'Synthetic remark on the bill.'),
];

const OTHER_ITEMS = (): ReadingItem[] => [
  details('other_document'),
  item('it-ex-1', 'extras', 'extra', [fld('label', 'Rest advised'), fld('value', 'from 24 to 28 Nov 2026')]),
  item('it-ex-2', 'extras', 'extra', [fld('label', 'Blood group'), fld('value', 'B+')]),
  block('it-content-1', 'content', 'content', 'Synthetic text of the certificate.'),
];

const OTHER_UNREADABLE = (): ReadingItem[] => [
  item('it-details', 'details', 'details', ['title', 'nameOnDocument', 'documentDate', 'issuer', 'subtype', 'referenceNumber'].map(nothing), { sourcePage: 1 }),
];

function itemsFor(s: ReadingScenario): ReadingItem[] {
  switch (s) {
    case 'prescription':
      return PRESCRIPTION_ITEMS();
    case 'lab':
      return LAB_ITEMS();
    case 'labNoResults':
      return [details('laboratory_report')];
    case 'noMedicines':
    case 'unreadableMedicines':
      return [details('prescription'), item('it-test-1', 'tests_followups', 'test', [fld('text', 'Review in two weeks')])];
    case 'genetic':
      return [details('genetic_report')];
    case 'geneticTyped':
      return [details('genetic_report', { nameOnDocument: 'Asha Test', reportDate: '2026-11-18', laboratory: 'Testgen Lab', testName: 'Test panel' })];
    case 'bill':
      return BILL_ITEMS();
    case 'billUnclearTotal':
      return BILL_ITEMS(true);
    case 'imaging':
      return IMAGING_ITEMS();
    case 'imagingNoImpression':
      return IMAGING_ITEMS(false);
    case 'consultation':
      return CONSULT_ITEMS();
    case 'hospital':
      return HOSPITAL_ITEMS();
    case 'vaccination':
      return VACCINATION_ITEMS();
    case 'vaccinationNoDoses':
      return [details('vaccination')];
    case 'other':
      return OTHER_ITEMS();
    case 'otherUnreadable':
      return OTHER_UNREADABLE();
    default:
      return [];
  }
}

/** The scenario whose items a confirmed type gets (Change Type, a split, Save as Other). */
const SCENARIO_FOR_TYPE: Record<DocumentType, ReadingScenario> = {
  prescription: 'prescription',
  laboratory_report: 'lab',
  imaging_report: 'imaging',
  consultation: 'consultation',
  hospitalization: 'hospital',
  vaccination: 'vaccination',
  medical_bill: 'bill',
  genetic_report: 'genetic',
  other_document: 'other',
};

/** What the server says about each required or empty section of a scenario. */
function sectionsFor(s: ReadingScenario): Reading['sections'] {
  switch (s) {
    case 'noMedicines':
      return { medicines: { found: 'none', decision: null } };
    case 'unreadableMedicines':
      return { medicines: { found: 'unreadable', decision: null } };
    case 'prescription':
      return { medicines: { found: 'found', decision: null } };
    case 'lab':
      return { results: { found: 'found', decision: null } };
    case 'labNoResults':
      return { results: { found: 'unreadable', decision: null } };
    case 'vaccination':
      return { doses: { found: 'found', decision: null } };
    case 'vaccinationNoDoses':
      return { doses: { found: 'unreadable', decision: null } };
    case 'imagingNoImpression':
      return { content: { found: 'found', decision: null } };
    default:
      return {};
  }
}

const TYPE_FOR: Record<ReadingScenario, DocumentType | null> = {
  reading: null,
  prescription: 'prescription',
  lab: 'laboratory_report',
  labNoResults: 'laboratory_report',
  noMedicines: 'prescription',
  unreadableMedicines: 'prescription',
  mixedFile: 'prescription',
  cantTell: null,
  failed: null,
  genetic: 'genetic_report',
  geneticTyped: 'genetic_report',
  bill: 'medical_bill',
  billUnclearTotal: 'medical_bill',
  imaging: 'imaging_report',
  imagingNoImpression: 'imaging_report',
  consultation: 'consultation',
  hospital: 'hospitalization',
  vaccination: 'vaccination',
  vaccinationNoDoses: 'vaccination',
  other: 'other_document',
  otherUnreadable: 'other_document',
  unreadableFile: null,
};

/** Scenarios that come with a reading ready to check. */
const HAS_ITEMS = (s: ReadingScenario) => !['reading', 'mixedFile', 'cantTell', 'failed', 'unreadableFile'].includes(s);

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
    contentRead: HAS_ITEMS(scenario) && !['genetic', 'geneticTyped', 'otherUnreadable'].includes(scenario),
    mixedFile: mixed ? { segments: [{ fromPage: 1, toPage: 2, type: 'prescription' }, { fromPage: 3, toPage: 3, type: 'laboratory_report' }] } : null,
    counts: {},
    sections: sectionsFor(scenario),
    nameOnDocument: 'Asha Test',
    nameMatchesProfile: opts.save === 'name' || opts.save === 'nameThenLookAlike' ? false : true,
    progress: { total: 0, checked: 0, needAttention: 0 },
    verificationStatus: 'unverified',
    items: itemsFor(scenario),
    outOfDate: [],
  };
  const countsOf = (items: ReadingItem[], sections: Reading['sections']) => {
    const out: Record<string, number> = Object.fromEntries(Object.keys(sections).map((g) => [g, 0]));
    for (const i of items) if (i.state !== 'removed') out[i.group] = (out[i.group] ?? 0) + 1;
    return out;
  };
  const refresh = () => {
    if (reading) Object.assign(reading, summarise(reading.items, reading), { counts: countsOf(reading.items, reading.sections) });
  };
  if (reading && opts.checked) {
    let meds = 0;
    for (const it of reading.items) {
      if (it.group === 'details' || (it.kind === 'medicine' && meds++ < 2)) it.state = 'confirmed';
    }
  }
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
    confirmUpload: () => later(() => ({ id: 'doc-1' })),
    createRecord: () => later(() => record),
    getRecordLinks: () => later(() => []),
    listRecords: () => later(() => [record]),
    listRecordsPage: () => later(() => ({ records: [record], nextCursor: null })),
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
    pageRenderUrl: (_id, pageId, page) => later(() => ({ signedUrl: PAGE_SVG(`${pageId} p${page}`), expiresInSeconds: 900, mimeType: 'image/png' })),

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
        const scenarioFor: ReadingScenario = scenario === 'unreadableFile' && type === 'other_document' ? 'otherUnreadable' : SCENARIO_FOR_TYPE[type];
        r.items = itemsFor(scenarioFor);
        r.sections = sectionsFor(scenarioFor);
        r.contentRead = type !== 'genetic_report' && scenarioFor !== 'otherUnreadable';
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
    restoreRecord: (recordId) =>
      later(() => {
        log(`restoreRecord:${recordId}`);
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
        // Only the details, the lab results and the bill lines have a confirm-all (api.md).
        const kind = group === 'results' ? 'result' : group === 'lines' ? 'line' : group === 'details' ? 'details' : null;
        if (!kind) throw new ApiError(400, 'GROUP_CONFIRM_NOT_ALLOWED', 'No confirm-all for this group');
        const ids: string[] = [];
        for (const it of r.items) if (it.group === group && it.kind === kind && it.state === 'needs_check' && !it.fields.some((f) => f.unclear) && !(kind === 'result' && isFlaggedResult(it))) {
          it.state = 'confirmed';
          ids.push(it.id);
        }
        refresh();
        const skipped = r.items.filter((i) => i.group === group && i.kind === kind && i.state === 'needs_check').map((i) => i.id);
        return { confirmedItemIds: ids, skippedItemIds: skipped, reading: { verificationStatus: r.verificationStatus, progress: { ...r.progress } } };
      }),
    decideSection: (_id, group, decision, _ifMatch, kind) =>
      later(() => {
        log(`decideSection:${group}:${decision}${kind ? `:${kind}` : ''}`);
        const r = need();
        const section = r.sections[group] ?? { found: 'none' as const, decision: null };
        r.sections[group] = kind ? { ...section, kindDecisions: { ...section.kindDecisions, [kind]: decision } } : { ...section, decision };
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

