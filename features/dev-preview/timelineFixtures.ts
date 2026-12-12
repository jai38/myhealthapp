// DEV ONLY (and the render tests). Synthetic data for R-TL-01 and HM-01 lab results: "Asha Test", "Dr. Meera
// Iyer", "Testmed" medicines, "City Lab". `fakeTimelineApi` is an in-memory server that follows the api.md
// contract: keyset paging, the type filters (union), `needsChecking`, the day view, a notice count over the
// whole timeline, and a preview per entry. No dose rows and no bills are in the data, as the server leaves them
// out. `fakeLabApi` joins and separates tests; `fakeFromRecordApi` makes the refusals the server makes.
import { ApiError } from '../../services/api/client';
import type { LabApi, FromRecordApi, FromRecordBody } from '../../services/measurements/lab-service';
import type { LabList, LabResult, LabTest } from '../../services/measurements/lab-types';
import type { Reading } from '../../services/measurements/measurements-types';
import type { TimelineApi } from '../../services/timeline/timeline-service';
import type { ConditionCard, DateInfo, Entry, FilterType, Preview, PreviewField, TimelinePage, TimelineQuery } from '../../services/timeline/timeline-types';
import { FILTER_ORDER } from '../timeline/timelineModel';

/** 10:30 on 11 December 2026 in India. */
export const TIMELINE_NOW = new Date('2026-12-11T05:00:00.000Z');

const wait = <T,>(fn: () => T): Promise<T> => new Promise((resolve, reject) => setTimeout(() => { try { resolve(fn()); } catch (e) { reject(e); } }, 0));

// ---- Entries -----------------------------------------------------------------------------------------------

const day = (from: string, extra: Partial<DateInfo> = {}): DateInfo => ({
  from,
  to: null,
  precision: from.length === 10 ? 'day' : from.length === 7 ? 'month' : 'year',
  approximate: false,
  basis: 'DOCUMENT',
  ...extra,
});

interface Make {
  id: string;
  type: Entry['type'];
  filterType: FilterType | null;
  title: string;
  detail?: string | null;
  date: DateInfo | null;
  status?: Entry['status'];
  progress?: Entry['progress'];
  kind?: string | null;
  subject?: string | null;
  ongoing?: boolean;
  certainty?: Entry['certainty'];
  isPrivate?: boolean;
  opens?: Entry['opens'];
  restricted?: boolean;
  matched?: Entry['matched'];
}

export const entry = (m: Make): Entry => {
  const record = m.id.startsWith('r_');
  const status = m.status === undefined ? (record ? 'verified' : null) : m.status;
  return {
    id: m.id,
    type: m.type,
    filterType: m.filterType,
    kind: m.kind ?? null,
    title: m.title,
    detail: m.detail ?? null,
    date: m.date,
    ongoing: m.ongoing ?? false,
    subject: m.subject ?? null,
    reason: null,
    newEndDate: null,
    status,
    progress: m.progress ?? null,
    notChecked: status === 'unverified',
    restricted: m.restricted ?? false,
    isPrivate: m.isPrivate ?? false,
    certainty: m.certainty ?? null,
    opens: m.opens ?? (record ? { type: 'RECORD', id: m.id.slice(2) } : m.id.startsWith('c_') ? { type: 'MEDICINE', id: m.id.slice(2) } : { type: 'CONDITION', id: m.id.slice(2) }),
    parentEntryId: null,
    contains: [],
    ...(m.matched ? { matched: m.matched } : {}),
  };
};

const visit = (id: string, from: string, over: Partial<Make> = {}) =>
  entry({ id, type: 'VISIT', filterType: 'VISITS', title: 'Visit · Dr. Meera Iyer', detail: 'Endocrinology', date: day(from), ...over });

/** The 2026 set is longer than 10, so its month labels show. Newest first, as the server sends it. */
export const ENTRIES: Entry[] = [
  entry({ id: 'c_stop-b', type: 'MEDICINE', filterType: 'MEDICINES', kind: 'STOPPED', title: 'Stopped Testmed B 10 mg', detail: 'Finished the course', subject: 'Testmed B 10 mg', date: day('2026-12-01') }),
  visit('r_visit-dec', '2026-11-18', { detail: 'Endocrinology · visit note, prescription' }),
  entry({ id: 'c_resume-a', type: 'MEDICINE', filterType: 'MEDICINES', kind: 'RESUMED', title: 'Resumed Testmed A 500 mg', subject: 'Testmed A 500 mg', date: day('2026-11-10') }),
  entry({ id: 'c_pause-a', type: 'MEDICINE', filterType: 'MEDICINES', kind: 'PAUSED', title: 'Paused Testmed A 500 mg', detail: 'Away for a week', subject: 'Testmed A 500 mg', date: day('2026-11-01') }),
  entry({ id: 'r_stay-nov', type: 'HOSPITAL_STAY', filterType: 'HOSPITAL', title: 'Hospital stay · Apollo Hospital', detail: '3–7 Nov · 1 procedure', date: day('2026-11-03', { to: '2026-11-07', basis: 'ADMISSION' }) }),
  visit('r_visit-oct', '2026-10-12', { detail: 'Endocrinology', status: 'partially_verified', progress: { checked: 2, total: 6 } }),
  entry({ id: 'r_rx-sep', type: 'PRESCRIPTION', filterType: 'MEDICINES', title: 'Prescription · Dr. Rao', detail: '3 medicines', date: day('2026-09-02') }),
  entry({ id: 'r_scan-jun', type: 'SCAN', filterType: 'TESTS', title: 'MRI · Lumbar spine', detail: 'City Imaging', date: day('2026-06-20') }),
  entry({ id: 'r_vax-apr', type: 'VACCINATION', filterType: 'VACCINATIONS', title: 'Vaccination · Covishield · Dose 2', date: day('2026-04-09') }),
  entry({ id: 'c_start-a', type: 'MEDICINE', filterType: 'MEDICINES', kind: 'STARTED', title: 'Started Testmed A 500 mg', subject: 'Testmed A 500 mg', date: day('2026-03-01') }),
  entry({ id: 'r_lab-feb', type: 'LAB_REPORT', filterType: 'TESTS', title: 'Lab report · Lipid profile', detail: '6 results · City Lab', date: day('2026-02-02', { basis: 'COLLECTION' }) }),
  entry({ id: 'r_stay-2025', type: 'HOSPITAL_STAY', filterType: 'HOSPITAL', title: 'Hospital stay · Apollo Hospital', detail: '30 Dec–3 Jan', date: day('2025-12-30', { to: '2026-01-03', basis: 'ADMISSION' }) }),
  entry({ id: 'r_visit-2024', type: 'VISIT', filterType: 'VISITS', title: 'Visit · Dr. Rao', detail: 'General medicine', date: day('2024-08-14') }),
  entry({ id: 'c_took-c', type: 'MEDICINE_TAKEN', filterType: 'MEDICINES', kind: 'TOOK', title: 'Took Testmed C 250 mg', subject: 'Testmed C 250 mg', date: day('2024-03', { approximate: true }) }),
  entry({ id: 'x_rash', type: 'REACTION', filterType: 'REACTIONS', title: 'Reaction · Penicillin · Rash', date: day('2019', { basis: 'WHEN' }), opens: { type: 'REACTION', id: 'allergy-1' } }),
  entry({ id: 's_asthma', type: 'CONDITION', filterType: 'CONDITIONS', kind: 'STARTED', title: 'Started: Asthma', certainty: 'SUSPECTED', date: day('2022', { basis: 'SINCE' }), opens: { type: 'CONDITION', id: 'asthma' } }),
  entry({ id: 'r_restricted', type: 'RESTRICTED', filterType: null, title: 'Restricted record', date: day('2024-05'), restricted: true }),
  // Dates not known: nothing checked yet (plain type word), and two checked records that carry no date.
  entry({ id: 'r_unchecked', type: 'VISIT', filterType: 'VISITS', title: 'Visit', status: 'unverified', date: null }),
  entry({ id: 'r_other-nodate', type: 'OTHER_DOCUMENT', filterType: 'VISITS', title: 'Medical certificate · Dr. Rao', date: null }),
  entry({ id: 'r_lab-nodate', type: 'LAB_REPORT', filterType: 'TESTS', title: 'Lab report · Thyroid profile', detail: '3 results · City Lab', date: null }),
].sort(byDate);

function key(info: DateInfo | null): string | null {
  if (!info) return null;
  const [y, m = '00', d = '00'] = info.from.split('-');
  return `${y}-${m}-${d}`;
}
function byDate(a: Entry, b: Entry): number {
  const ka = key(a.date);
  const kb = key(b.date);
  if (ka === null && kb === null) return 0;
  if (ka === null) return 1;
  if (kb === null) return -1;
  return ka < kb ? 1 : ka > kb ? -1 : 0;
}

/** 15 years: a visit a month, so paging and Jump to year have something to do. */
export const FIFTEEN_YEARS: Entry[] = [
  ...Array.from({ length: 15 * 12 }, (_, i) => {
    const year = 2026 - Math.floor(i / 12);
    const month = 12 - (i % 12);
    return visit(`r_v${i}`, `${year}-${String(month).padStart(2, '0')}-10`, { title: `Visit · Dr. Test ${i}`, detail: 'General medicine' });
  }),
  ...ENTRIES.filter((e) => e.date === null),
].sort(byDate);

// ---- The fake API -------------------------------------------------------------------------------------------

export interface FakeTimelineOptions {
  entries?: readonly Entry[];
  fail?: boolean;
  never?: boolean;
  pageSize?: number;
  /** Fails only the preview. */
  failPreview?: boolean;
  previews?: Record<string, Preview>;
  /** The condition card per `conditionId` (over the Asthma default). */
  cards?: Record<string, Partial<ConditionCard>>;
}
export type FakeTimeline = TimelineApi & { calls: Array<[string, unknown]> };

const field = (key: string, value: string | null, checked = true): PreviewField => ({ key, value, checked });

export function previewOf(e: Entry, over: Partial<Preview> = {}): Preview {
  return {
    entry: e,
    open: e.opens,
    status: e.status,
    progress: e.progress,
    notChecked: e.notChecked,
    hasUncheckedFields: false,
    fields: [],
    lists: [],
    ...over,
  };
}

/** The previews the screens and tests use. */
export const PREVIEWS: Record<string, (e: Entry) => Preview> = {
  'r_visit-oct': (e) =>
    previewOf(e, {
      hasUncheckedFields: true,
      fields: [field('doctorName', 'Dr. Meera Iyer'), field('specialty', 'Endocrinology'), field('visitDate', '2026-10-12'), field('clinicName', 'Testville Clinic', false)],
      lists: [{ key: 'diagnoses', items: [{ itemId: 'd1', checked: true, fields: [field('name', 'Type 2 diabetes')] }, { itemId: 'd2', checked: false, fields: [field('name', 'Hypertension')] }] }],
    }),
  r_unchecked: (e) =>
    previewOf(e, {
      hasUncheckedFields: true,
      fields: [field('doctorName', 'Dr. Meera Iyer', false), field('visitDate', '2026-09-30', false)],
      lists: [
        { key: 'diagnoses', items: [{ itemId: 'd3', checked: false, fields: [field('name', 'Seasonal allergy')] }] },
        { key: 'medicines', items: [{ itemId: 'm1', checked: false, fields: [field('medicineName', 'Testmed A'), field('strength', '500 mg')] }] },
      ],
    }),
  'r_visit-dec': (e) =>
    previewOf(e, {
      fields: [field('doctorName', 'Dr. Meera Iyer'), field('specialty', 'Endocrinology'), field('visitDate', '2026-11-18')],
      lists: [{ key: 'diagnoses', items: [{ itemId: 'd4', checked: true, fields: [field('name', 'Type 2 diabetes')] }] }],
    }),
  'r_lab-feb': (e) => previewOf(e, { fields: [field('labName', 'City Lab'), field('collectedDate', '2026-02-02'), field('resultCount', '6')] }),
  'c_pause-a': (e) => previewOf(e, { fields: [field('medicine', 'Testmed A 500 mg'), field('event', 'Paused'), field('date', '2026-11-01'), field('reason', 'Away for a week')] }),
  s_asthma: (e) => previewOf(e, { fields: [field('name', 'Asthma'), field('status', 'CURRENT'), field('certainty', 'SUSPECTED'), field('since', '2022')] }),
};

export function fakeTimelineApi(opts: FakeTimelineOptions = {}): FakeTimeline {
  const all = opts.entries ?? ENTRIES;
  const size = opts.pageSize ?? 50;
  const calls: Array<[string, unknown]> = [];
  const pending = <T,>(fn: () => T): Promise<T> => (opts.never ? new Promise<T>(() => {}) : wait(fn));
  const down = () => {
    if (opts.fail) throw new ApiError(0, 'NETWORK_ERROR', 'down');
  };
  return {
    calls,
    list: (q: TimelineQuery = {}) =>
      pending(() => {
        calls.push(['list', q]);
        down();
        let rows = [...all];
        if (q.types && q.types.length > 0) rows = rows.filter((e) => e.filterType !== null && q.types!.includes(e.filterType));
        if (q.needsChecking) rows = rows.filter((e) => e.status !== null && e.status !== 'verified');
        if (q.q !== undefined) {
          // Like the server (D6): checked words only, so a record not checked yet and a restricted one never match.
          const words = q.q.toLowerCase().split(/\s+/).filter(Boolean);
          rows = rows
            .filter((e) => e.status !== 'unverified' && !e.restricted)
            .flatMap((e) => {
              const hit = [e.title, e.detail ?? ''].find((text) => words.length > 0 && words.every((w) => text.toLowerCase().includes(w)));
              return hit ? [{ ...e, matched: [{ field: hit === e.title ? 'title' : 'detail', text: hit }] }] : [];
            });
        }
        if (q.date) rows = rows.filter((e) => e.date?.precision === 'day' && e.date.from === q.date);
        if (q.conditionId) {
          if (q.conditionId === 'gone') throw new ApiError(404, 'NOT_FOUND', 'Not found');
          rows = rows.filter((e) => e.type === 'CONDITION' || e.type === 'VISIT');
        }
        const start = q.cursor ? Number(q.cursor.replace('c', '')) : 0;
        const limit = q.limit ?? size;
        const slice = rows.slice(start, start + limit);
        const next = start + limit < rows.length ? `c${start + limit}` : null;
        const yearCounts = new Map<number, number>();
        for (const e of rows) if (e.date) yearCounts.set(Number(e.date.from.slice(0, 4)), (yearCounts.get(Number(e.date.from.slice(0, 4))) ?? 0) + 1);
        const present = FILTER_ORDER.filter((f) => all.some((e) => e.filterType === f));
        const page: TimelinePage = {
          entries: slice,
          nextCursor: next,
          total: rows.length,
          notices: {
            needsChecking: all.filter((e) => e.status !== null && e.status !== 'verified').length,
            noDate: all.filter((e) => e.date === null && e.id.startsWith('r_')).length,
          },
          years: [...yearCounts.entries()].sort((a, b) => b[0] - a[0]).map(([year, count]) => ({ year, count })),
          typesPresent: present,
          conditionCard: q.conditionId
            ? { id: q.conditionId, name: 'Asthma', status: 'CURRENT', certainty: 'CONFIRMED', isPrivate: false, since: { year: 2010, month: null }, until: null, counts: { visits: 6, hospitalStays: 2, medicines: 4, tests: 3, vaccinations: 0, prescriptions: 0, otherDocuments: 0 }, includesNotChecked: 0, moreRecordsMention: 0, ...opts.cards?.[q.conditionId] }
            : null,
        };
        return page;
      }),
    preview: (id) =>
      pending(() => {
        calls.push(['preview', id]);
        down();
        if (opts.failPreview) throw new ApiError(0, 'NETWORK_ERROR', 'down');
        const found = all.find((e) => e.id === id);
        if (!found) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        const custom = opts.previews?.[id] ?? PREVIEWS[id]?.(found);
        return custom ?? previewOf(found);
      }),
  };
}

// ---- Lab results -------------------------------------------------------------------------------------------

const res = (itemId: string, testName: string, value: string, unit: string | null, date: string | null, over: Partial<LabResult> = {}): LabResult => ({
  itemId,
  recordId: `rec-${itemId}`,
  recordTitle: 'Lab report',
  testName,
  value,
  unit,
  referenceRange: null,
  flag: null,
  panel: null,
  labName: 'City Lab',
  date,
  ...over,
});

/** One printed test each (its own `testKey`). The fake joins and separates them. */
export const LAB_BASE: LabResult[] = [
  res('l-hba1', 'HbA1c', '6.1', '%', '2026-11-20', { panel: 'Glycosylated Haemoglobin (HbA1c)', referenceRange: '4.0–5.6 %', flag: 'H' }),
  res('l-hba1-old', 'HbA1c', '5.8', '%', '2026-05-12', { panel: 'Glycosylated Haemoglobin (HbA1c)', referenceRange: '4.0–5.6 %', flag: 'H' }),
  res('l-glyc', 'Glycated Haemoglobin', '5.9', '%', '2026-02-02', { panel: 'Diabetes screen', labName: 'Apollo Labs', referenceRange: '4.0–5.7 %' }),
  res('l-ldl', 'LDL Cholesterol', '112', 'mg/dL', '2026-02-02', { panel: 'Lipid profile', referenceRange: '0–100 mg/dL', flag: 'H' }),
  res('l-hdl', 'HDL Cholesterol', '48', 'mg/dL', '2026-02-02', { panel: 'Lipid profile', referenceRange: '40–60 mg/dL' }),
  res('l-tg', 'Triglycerides', '140', 'mg/dL', '2026-02-02', { panel: 'Lipid profile', referenceRange: '0–150 mg/dL' }),
  res('l-hb', 'Haemoglobin', '13.2', 'g/dL', '2025-11-04', { panel: 'CBC', referenceRange: '12.0–15.5 g/dL' }),
  res('l-wbc', 'WBC Count', '6.8', '10^3/uL', '2025-11-04', { panel: 'CBC', referenceRange: '4.0–11.0 10^3/uL' }),
  res('l-plt', 'Platelet Count', '240', '10^3/uL', '2025-11-04', { panel: 'CBC', referenceRange: '150–400 10^3/uL' }),
  res('l-tsh', 'TSH', '2.4', 'mIU/L', '2019', { panel: null, referenceRange: '0.4–4.0 mIU/L' }),
  res('l-hiv', 'HIV 1 and 2 antibody', 'Non-reactive', null, '2025-06-10', { panel: 'Infectious disease screen' }),
  res('l-hcg', 'Beta hCG', '<5', 'mIU/mL', '2024-09-01', { panel: null }),
];

const folded = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const dateKey = (d: string | null | undefined) => (d ? d.split('-').concat(['00', '00']).slice(0, 3).join('-') : '0000-00-00');

export interface FakeLabOptions {
  results?: readonly LabResult[];
  fail?: boolean;
  never?: boolean;
  failJoin?: boolean;
}
export type FakeLab = LabApi & { calls: Array<[string, unknown]> };

export function fakeLabApi(opts: FakeLabOptions = {}): FakeLab {
  const base = opts.results ?? LAB_BASE;
  const calls: Array<[string, unknown]> = [];
  const links: Record<string, string> = {};
  const pending = <T,>(fn: () => T): Promise<T> => (opts.never ? new Promise<T>(() => {}) : wait(fn));
  const build = (): LabList => {
    const byTest = new Map<string, LabResult[]>();
    for (const r of base) byTest.set(folded(r.testName), [...(byTest.get(folded(r.testName)) ?? []), r]);
    const groups = new Map<string, Map<string, LabResult[]>>();
    for (const [testKey, results] of byTest) {
      const g = links[testKey] ?? testKey;
      const m = groups.get(g) ?? new Map<string, LabResult[]>();
      m.set(testKey, results);
      groups.set(g, m);
    }
    const tests: LabTest[] = [...groups.entries()].map(([groupKey, members]) => {
      const results = [...members.values()].flat().sort((a, b) => (dateKey(a.date) < dateKey(b.date) ? 1 : -1));
      const lead = results[0]!;
      return {
        groupKey,
        name: byTest.get(groupKey)?.[0]?.testName ?? lead.testName,
        panel: lead.panel ?? null,
        latest: lead,
        results,
        count: results.length,
        members: members.size > 1 ? [...members.entries()].map(([testKey, rs]) => ({ testKey, printedNames: [...new Set(rs.map((r) => r.testName))], count: rs.length })) : [],
      };
    });
    tests.sort((a, b) => (dateKey(a.latest.date) < dateKey(b.latest.date) ? 1 : dateKey(a.latest.date) > dateKey(b.latest.date) ? -1 : a.name.localeCompare(b.name)));
    return { tests, count: tests.length };
  };
  const fail = () => {
    if (opts.fail) throw new ApiError(0, 'NETWORK_ERROR', 'down');
  };
  return {
    calls,
    list: () => pending(() => (calls.push(['list', null]), fail(), build())),
    join: (groupKey, into) =>
      pending(() => {
        calls.push(['join', { groupKey, into }]);
        fail();
        if (opts.failJoin) throw new ApiError(500, 'INTERNAL', 'failed');
        const keys = new Set(build().tests.map((t) => t.groupKey));
        if (!keys.has(groupKey) || !keys.has(into)) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        if (groupKey === into) throw new ApiError(400, 'VALIDATION_ERROR', 'same');
        for (const [k, g] of Object.entries(links)) if (g === groupKey) links[k] = into;
        links[groupKey] = into;
        return build();
      }),
    separate: (groupKey) =>
      pending(() => {
        calls.push(['separate', { groupKey }]);
        fail();
        const joined = Object.entries(links).filter(([, g]) => g === groupKey);
        if (joined.length === 0) throw new ApiError(409, 'NOT_JOINED', 'Nothing is joined');
        for (const [k] of joined) delete links[k];
        return build();
      }),
  };
}

// ---- Add to Health Measurements ----------------------------------------------------------------------------

export type FakeFromRecord = FromRecordApi & { calls: FromRecordBody[] };

/** The server's refusals: a repeat is 409 ALREADY_ADDED, a 280 systolic is CHECK_THIS_NUMBER, an unknown item is 404. */
export function fakeFromRecordApi(opts: { known?: readonly string[]; fail?: boolean; noDate?: boolean; already?: readonly string[] } = {}): FakeFromRecord {
  const calls: FromRecordBody[] = [];
  const added = new Set<string>(opts.already ?? []);
  return {
    calls,
    add: (body) =>
      wait(() => {
        calls.push(body);
        if (opts.fail) throw new ApiError(0, 'NETWORK_ERROR', 'down');
        if (opts.known && !opts.known.includes(body.itemId)) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        if (opts.noDate && !body.takenAt) throw new ApiError(400, 'VALIDATION_ERROR', 'takenAt', undefined, [{ path: 'takenAt' }]);
        if (!body.saveAnyway && body.systolic && Number(body.systolic) > 260)
          throw new ApiError(409, 'CHECK_THIS_NUMBER', 'check', { flags: [{ code: 'UNUSUAL_VALUE', field: 'systolic' }] });
        if (!body.addAnyway && added.has(body.itemId)) throw new ApiError(409, 'ALREADY_ADDED', 'already', { measurementId: 'm-1' });
        added.add(body.itemId);
        const reading: Reading = {
          id: `m-${added.size}`,
          type: body.type,
          otherName: body.otherName ?? null,
          value: body.value ?? `${body.systolic}/${body.diastolic}`,
          systolic: body.systolic ?? null,
          diastolic: body.diastolic ?? null,
          pulse: null,
          chart: { value: null, diastolic: null },
          unit: body.unit,
          takenAt: '2026-11-18T06:30:00.000Z',
          timeKnown: false,
          context: null,
          notes: null,
          source: 'DOCTOR_NOTE',
          recordedBy: 'Dr. Meera Iyer',
          sourceRecordId: 'rec-visit',
          sourceItemId: body.itemId,
          canEdit: false,
          fromBloodPressure: false,
        };
        return reading;
      }),
  };
}
