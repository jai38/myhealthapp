// DEV ONLY. Synthetic conditions for the Medical Conditions preview and render tests (Plan v2 Phase 9 T7):
// "Asha Test", "Testmed A 500 mg", record titles that name no real doctor. A fake conditions API over
// them keeps its state in memory and answers like the real routes (409 on a name already listed, 404 on
// an id it does not hold). Nothing leaves the page.
import { ApiError } from '../../services/api/client';
import type { ConditionsApi } from '../../services/conditions/conditions-service';
import type { Condition, ConditionBody, ConditionList, ConditionPatch, ConditionRow, RemovedRow } from '../../services/conditions/conditions-types';

const STAMP = '2026-12-03T08:00:00.000Z';

export const rowOf = (c: Condition): ConditionRow => ({
  id: c.id,
  nameAsTyped: c.nameAsTyped,
  status: c.status,
  certainty: c.certainty,
  since: c.since,
  until: c.until,
  isPrivate: c.isPrivate,
  source: c.source,
  editedFromDocument: c.editedFromDocument,
  recordCount: c.records.length,
});

const base: Omit<Condition, 'id' | 'nameAsTyped' | 'status' | 'certainty'> = {
  since: null,
  until: null,
  isPrivate: false,
  source: 'ADDED_BY_YOU',
  editedFromDocument: false,
  recordCount: 0,
  matchedName: null,
  notes: null,
  sourceRecordId: null,
  removed: false,
  removedAt: null,
  removalReason: null,
  createdAt: STAMP,
  updatedAt: STAMP,
  firstMentioned: null,
  wordings: [],
  differentRecords: [],
  records: [],
  courses: [],
  history: [],
  merges: [],
};

export const HBP: Condition = {
  ...base,
  id: 'con-1',
  nameAsTyped: 'High blood pressure',
  matchedName: 'High blood pressure',
  status: 'CURRENT',
  certainty: 'CONFIRMED',
  since: { year: 2019, month: null },
  source: 'DOCUMENT',
  sourceRecordId: 'rec-v1',
  firstMentioned: '2026-10-12',
  wordings: [
    { id: 'w-1', wording: 'HTN', oftenMeans: [], recordId: 'rec-v1', recordTitle: 'Asha Test visit note', documentType: 'consultation', documentDate: '2026-10-12' },
    { id: 'w-2', wording: 'High BP', oftenMeans: [], recordId: 'rec-v2', recordTitle: 'Asha Test hospital summary', documentType: 'hospitalization', documentDate: '2026-03-04' },
  ],
  records: [
    { id: 'rec-v1', title: 'Asha Test visit note', documentType: 'consultation', documentDate: '2026-10-12', isRestricted: false, linkedAt: STAMP },
    { id: 'rec-v2', title: 'Asha Test hospital summary', documentType: 'hospitalization', documentDate: '2026-03-04', isRestricted: false, linkedAt: STAMP },
    { id: 'rec-lab', title: 'Asha Test blood report', documentType: 'laboratory_report', documentDate: '2026-11-18', isRestricted: false, linkedAt: STAMP },
  ],
  courses: [{ id: 'course-1', nameAsWritten: 'Testmed A 500 mg', status: 'ACTIVE' }],
  history: [
    { id: 'h-1', code: 'ADDED', at: '2026-11-03T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} },
    { id: 'h-2', code: 'RECORD_LINKED', at: '2026-11-18T08:00:00.000Z', relatedCondition: null, recordId: 'rec-lab', mergeId: null, extra: {} },
  ],
};
const T2D: Condition = {
  ...base,
  id: 'con-2',
  nameAsTyped: 'Type 2 diabetes',
  matchedName: 'Type 2 diabetes',
  status: 'CURRENT',
  certainty: 'CONFIRMED',
  since: { year: 2021, month: 3 },
  history: [{ id: 'h-3', code: 'ADDED', at: '2026-11-05T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} }],
};
const ASTHMA: Condition = { ...base, id: 'con-3', nameAsTyped: 'Asthma', status: 'NOT_SURE', certainty: 'SUSPECTED', history: [{ id: 'h-4', code: 'ADDED', at: '2026-12-01T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} }] };
const MIGRAINE_PRIVATE: Condition = {
  ...base,
  id: 'con-4',
  nameAsTyped: 'Migraine',
  status: 'CURRENT',
  certainty: 'SUSPECTED',
  isPrivate: true,
  history: [
    { id: 'h-5', code: 'ADDED', at: '2026-11-09T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} },
    { id: 'h-6', code: 'MADE_PRIVATE', at: '2026-11-09T08:01:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} },
  ],
};
const DENGUE: Condition = { ...base, id: 'con-5', nameAsTyped: 'Dengue', status: 'PAST', certainty: 'CONFIRMED', since: { year: 2023, month: 9 }, until: { year: 2023, month: 10 } };
const APPENDICITIS: Condition = { ...base, id: 'con-6', nameAsTyped: 'Appendicitis', status: 'PAST', certainty: 'CONFIRMED', until: { year: 2015, month: null } };
const EXTRA_PAST: Condition[] = [
  { ...base, id: 'con-7', nameAsTyped: 'Testfever', status: 'PAST', certainty: 'SUSPECTED' },
  { ...base, id: 'con-8', nameAsTyped: 'Testsprain', status: 'PAST', certainty: 'CONFIRMED', since: { year: 2018, month: null }, until: { year: 2018, month: 6 } },
];
const ANAEMIA_REMOVED: Condition = { ...base, id: 'con-9', nameAsTyped: 'Anaemia', status: 'CURRENT', certainty: 'SUSPECTED', removed: true, removedAt: '2026-12-02T08:00:00.000Z', removalReason: 'RULED_OUT' };

export const CONDITIONS: Condition[] = [HBP, T2D, ASTHMA, MIGRAINE_PRIVATE, DENGUE, APPENDICITIS, ANAEMIA_REMOVED];
export const CONDITIONS_MANY_PAST: Condition[] = [HBP, T2D, DENGUE, APPENDICITIS, ...EXTRA_PAST];
/** The detail with records that say different things (the reviewed list ships empty, so only here). */
export const DIFFERENT: Condition = {
  ...T2D,
  id: 'con-10',
  nameAsTyped: 'Diabetes',
  wordings: [
    { id: 'w-3', wording: 'Prediabetes', oftenMeans: [], recordId: 'rec-v3', recordTitle: 'Asha Test visit note', documentType: 'consultation', documentDate: '2025-05-02' },
    { id: 'w-4', wording: 'Type 2 diabetes', oftenMeans: [], recordId: 'rec-v4', recordTitle: 'Asha Test hospital summary', documentType: 'hospitalization', documentDate: '2026-08-20' },
  ],
  differentRecords: [{ standardId: 'std-1', wordingIds: ['w-3', 'w-4'] }],
  records: [
    { id: 'rec-v3', title: 'Asha Test visit note', documentType: 'consultation', documentDate: '2025-05-02', isRestricted: false, linkedAt: STAMP },
    { id: 'rec-v4', title: 'Asha Test hospital summary', documentType: 'hospitalization', documentDate: '2026-08-20', isRestricted: false, linkedAt: STAMP },
  ],
};

export const listOf = (all: readonly Condition[], toReview = 0): ConditionList => {
  const live = all.filter((c) => !c.removed);
  const byName = (a: ConditionRow, b: ConditionRow) => a.nameAsTyped.localeCompare(b.nameAsTyped);
  return {
    current: live.filter((c) => c.status !== 'PAST').map(rowOf).sort(byName),
    past: live.filter((c) => c.status === 'PAST').map(rowOf).sort(byName),
    removed: all
      .filter((c) => c.removed)
      .map((c): RemovedRow => ({ ...rowOf(c), removedAt: c.removedAt, removalReason: c.removalReason }))
      .sort((a, b) => (b.removedAt ?? '').localeCompare(a.removedAt ?? '')),
    toReview,
  };
};

export interface FakeConditions extends ConditionsApi {
  /** Every call made, in order: `[method, ...args]`. Test only. */
  calls: unknown[][];
  all(): Condition[];
}

/** An in-memory server with the real routes' refusals. */
export function fakeConditionsApi(
  start: readonly Condition[] = CONDITIONS,
  opts: { toReview?: number; fail?: boolean; never?: boolean; firstMentioned?: Record<string, string> } = {},
): FakeConditions {
  let all: Condition[] = start.map((c) => ({ ...c, records: [...c.records], wordings: [...c.wordings], history: [...c.history] }));
  let n = 100;
  const calls: unknown[][] = [];
  const respond = <T,>(name: string, args: unknown[], fn: () => T): Promise<T> => {
    calls.push([name, ...args]);
    if (opts.never) return new Promise<T>(() => {});
    return new Promise<T>((resolve, reject) =>
      setTimeout(() => {
        try {
          if (opts.fail) throw new ApiError(0, 'NETWORK_ERROR', 'down');
          resolve(fn());
        } catch (e) {
          reject(e);
        }
      }, 0),
    );
  };
  const find = (id: string): Condition => {
    const c = all.find((x) => x.id === id);
    if (!c) throw new ApiError(404, 'NOT_FOUND', 'Not found');
    return c;
  };
  const touch = (id: string, fn: (c: Condition) => Condition): Condition => {
    const next = fn(find(id));
    all = all.map((x) => (x.id === id ? next : x));
    return next;
  };
  const note = (c: Condition, code: string): Condition => ({ ...c, history: [...c.history, { id: `h-${n++}`, code, at: '2026-12-11T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} }] });
  const same = (a: string, b: string) => a.replace(/\s+/g, '').toLowerCase() === b.replace(/\s+/g, '').toLowerCase();
  return {
    calls,
    all: () => all,
    list: () => respond('list', [], () => listOf(all, opts.toReview ?? 0)),
    get: (id) => respond('get', [id], () => find(id)),
    create: (body: ConditionBody) =>
      respond('create', [body], () => {
        const dup = all.find((c) => !c.removed && (same(c.nameAsTyped, body.nameAsTyped) || (body.matchedName && c.matchedName && same(c.matchedName, body.matchedName))));
        if (dup && !body.addAnyway) throw new ApiError(409, 'CONDITION_ALREADY_LISTED', 'listed', { conditionId: dup.id });
        const made: Condition = {
          ...base,
          id: `con-${n++}`,
          nameAsTyped: body.nameAsTyped,
          matchedName: body.matchedName ?? null,
          status: body.status,
          certainty: body.certainty,
          since: body.since ?? null,
          until: body.until ?? null,
          notes: body.notes ?? null,
          isPrivate: body.isPrivate ?? false,
          history: [{ id: `h-${n++}`, code: 'ADDED', at: '2026-12-11T08:00:00.000Z', relatedCondition: null, recordId: null, mergeId: null, extra: {} }],
        };
        all = [...all, made];
        return made;
      }),
    update: (id: string, patch: ConditionPatch) =>
      respond('update', [id, patch], () => {
        if (find(id).removed) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        return touch(id, (c) => {
          const next = { ...c, ...patch } as Condition;
          if (patch.status && patch.status !== 'PAST') next.until = null;
          return note(next, patch.status === 'PAST' ? 'MARKED_PAST' : patch.status === 'CURRENT' ? 'MARKED_CURRENT' : patch.isPrivate === true ? 'MADE_PRIVATE' : patch.isPrivate === false ? 'MADE_PUBLIC' : 'EDITED');
        });
      }),
    remove: (id, reason) =>
      respond('remove', [id, reason], () => {
        if (find(id).removed) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        return touch(id, (c) => note({ ...c, removed: true, removedAt: '2026-12-11T08:00:00.000Z', removalReason: reason ?? null }, 'REMOVED'));
      }),
    restore: (id) =>
      respond('restore', [id], () => {
        if (!find(id).removed) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        return touch(id, (c) => note({ ...c, removed: false, removedAt: null, removalReason: null }, 'RESTORED'));
      }),
    unlinkRecord: (id, recordId) =>
      respond('unlinkRecord', [id, recordId], () => {
        const c = find(id);
        if (!c.records.some((r) => r.id === recordId)) throw new ApiError(404, 'NOT_FOUND', 'Not found');
        return touch(id, (x) =>
          note({ ...x, records: x.records.filter((r) => r.id !== recordId), wordings: x.wordings.filter((w) => w.recordId !== recordId), recordCount: x.records.length - 1 }, 'RECORD_UNLINKED'),
        );
      }),
    firstMentioned: (wording) =>
      respond('firstMentioned', [wording], () => {
        const hit = Object.entries(opts.firstMentioned ?? {}).find(([k]) => same(k, wording));
        return { firstMentioned: hit ? hit[1] : null, recordCount: hit ? 1 : 0 };
      }),
  };
}
