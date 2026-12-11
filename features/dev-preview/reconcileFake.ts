// DEV AND TESTS ONLY. An in-memory stand-in for the reconcile API that keeps the server's rules
// (api.md, "Reconcile, tasks and allergy detail"): a decision must be on the line's menu, a
// decision that changes something carries the `basis` it was matched on (a changed basis is a
// conflict, nothing is overwritten), a medicine that needs a current-use answer is refused without
// "yes", and one idempotency key applies once (a repeat replays the first answer). Applying a
// decision never creates an intake entry. Every call is logged in `calls` so tests can prove what
// was and was not sent. Synthetic data only: "Asha Test", "Testmed A 500 mg".
import { ApiError } from '../../services/api/client';
import type { ReconcileApi } from '../../services/reconcile/reconcile-service';
import {
  ChangeSchema,
  ComparisonSchema,
  CourseRefSchema,
  LineSchema,
  ReconcileSchema,
  TestLineSchema,
  type Change,
  type Comparison,
  type ConfirmBody,
  type ConfirmResult,
  type CourseRef,
  type Decision,
  type Line,
  type LineResult,
  type Reconcile,
  type Task,
  type TestLine,
} from '../../services/reconcile/reconcile-types';

type Raw = Record<string, unknown>;

const field = (value: string | null, state = 'confirmed') => ({ value, asWritten: value, state });

/** A medicine line, built through the same schema the app parses the server's reply with. */
export function fakeLine(over: Raw & { lineId: string }): Line {
  const name = (over.name as string | undefined) ?? 'Testmed A';
  return LineSchema.parse({
    position: 0,
    sourcePage: 1,
    name,
    fields: {
      name: field(name),
      strength: field('500 mg'),
      form: field('tablet'),
      frequency: field('twice a day'),
      duration: field('5 days'),
    },
    ready: true,
    labels: [{ code: 'new', kind: 'status' }],
    allowedDecisions: ['track', 'record_only', 'decide_later'],
    basis: `basis-${over.lineId}`,
    ...over,
  }) as Line;
}

export function fakeCourseRef(over: Raw & { courseId: string }): CourseRef {
  return CourseRefSchema.parse({
    nameAsWritten: 'Testmed A',
    strength: '500 mg',
    form: 'tablet',
    amountPerDose: '1 tablet',
    status: 'ACTIVE',
    schedule: { times: ['08:00', '20:00'], startDate: '2026-11-01', timeZone: 'Asia/Kolkata' },
    ...over,
  });
}

export function fakeComparison(course: CourseRef, over: Raw = {}): Comparison {
  return ComparisonSchema.parse({
    courseId: course.courseId,
    now: course,
    thisPrescription: { nameAsWritten: 'Testmed A', strength: '500 mg', form: 'tablet', amount: '1 tablet', frequency: 'twice a day', duration: '5 days' },
    rows: [
      { key: 'strength', state: 'same' },
      { key: 'form', state: 'same' },
      { key: 'frequency', state: 'same' },
    ],
    ...over,
  });
}

export function fakeChange(over: Raw & { lineId: string }): Change {
  return ChangeSchema.parse({
    position: 0,
    sourcePage: 1,
    instruction: 'Stop Testmed A',
    action: 'stop',
    medicineAsWritten: 'Testmed A',
    labels: [{ code: 'summary_says_stop', kind: 'safety' }],
    matchState: 'matched',
    course: fakeCourseRef({ courseId: 'course-a' }),
    allowedDecisions: ['stop', 'keep_existing', 'record_only', 'decide_later'],
    defaultFromDate: '2026-11-06',
    documentDate: '2026-11-06',
    suggestedReason: 'Stopped by the hospital',
    basis: `basis-${over.lineId}`,
    ...over,
  }) as Change;
}

export function fakeTest(over: Raw & { lineId: string }): TestLine {
  return TestLineSchema.parse({
    position: 0,
    sourcePage: 2,
    kind: 'test',
    title: 'Testmed blood count',
    timing: 'after 2 weeks',
    allowedDecisions: ['add_to_plan', 'record_only', 'decide_later'],
    ...over,
  }) as TestLine;
}

export function fakeReconcile(over: Raw = {}): Reconcile {
  return ReconcileSchema.parse({
    recordId: 'rec-rx-1',
    documentType: 'prescription',
    documentDate: '2026-11-06',
    savedAt: '2026-11-06T05:00:00.000Z',
    ready: true,
    matching: { state: 'ok' },
    medicines: [],
    notReady: [],
    changes: [],
    tests: [],
    ...over,
  }) as Reconcile;
}

// ---- The fake server ---------------------------------------------------------------------------------------

export interface FakeReconcileCall {
  method: 'get' | 'compare' | 'confirm' | 'listTasks';
  recordId: string;
  lineId?: string;
  courseId?: string;
  idempotencyKey?: string;
  decisions?: { lineId: string; decision: Decision; [k: string]: unknown }[];
}

export interface FakeReconcile extends ReconcileApi {
  calls: FakeReconcileCall[];
  /** The data the next get returns. */
  data: Reconcile;
  comparisons: Record<string, Comparison>;
  /** Make the next calls fail ('network' or an ApiError). */
  failWith: Error | null;
  /** Calls wait until released (loading and double-tap tests). */
  hold: boolean;
  release: () => void;
  /** These lines answer "conflict" once: the person's medicines changed meanwhile. */
  conflictOn: Set<string>;
  /** These lines answer "failed" once (a retryable failure). */
  failLines: Set<string>;
  /** Every task made by "Add to My Plan", never booked or done. */
  tasks: Task[];
  /** Ids of intake entries this fake created: always none. */
  intakeEntries: string[];
  /** A confirm that applied something, with the key it used. */
  applied: { key: string; lineId: string; decision: Decision }[];
}

const EFFECTS: ReadonlySet<Decision> = new Set(['link', 'track', 'change', 'restart', 'new_course', 'stop', 'pause']);
const STORED: ReadonlySet<Decision> = new Set(['link', 'track', 'change', 'restart', 'new_course', 'stop', 'pause', 'add_to_plan']);

export function createFakeReconcile(data: Reconcile = fakeReconcile()): FakeReconcile {
  const held: (() => void)[] = [];
  const replay = new Map<string, ConfirmResult>();
  const f: FakeReconcile = {
    calls: [],
    data,
    comparisons: {},
    failWith: null,
    hold: false,
    release: () => {
      f.hold = false;
      while (held.length) held.shift()?.();
    },
    conflictOn: new Set(),
    failLines: new Set(),
    tasks: [],
    intakeEntries: [],
    applied: [],
    async get(recordId) {
      await gate('get', { recordId });
      return f.data;
    },
    async compare(recordId, lineId, courseId) {
      await gate('compare', { recordId, lineId, courseId });
      const cmp = f.comparisons[`${lineId}:${courseId}`];
      if (!cmp) throw new ApiError(404, 'NOT_FOUND', 'Not found');
      return cmp;
    },
    async listTasks(recordId) {
      await gate('listTasks', { recordId });
      return f.tasks;
    },
    async confirm(recordId, body: ConfirmBody) {
      await gate('confirm', { recordId, idempotencyKey: body.idempotencyKey, decisions: body.decisions as FakeReconcileCall['decisions'] });
      const again = replay.get(body.idempotencyKey);
      if (again) return { ...again, replayed: true };
      const results: LineResult[] = body.decisions.map((d) => decide(d));
      const ok = (r: LineResult) => r.status === 'applied' || r.status === 'unchanged';
      const count = (s: LineResult['status']) => results.filter((r) => r.status === s).length;
      const out: ConfirmResult = {
        recordId,
        replayed: false,
        allApplied: results.every(ok),
        needsReview: results.filter((r) => r.status === 'conflict').map((r) => r.lineId),
        summary: { applied: count('applied'), unchanged: count('unchanged'), conflicts: count('conflict'), rejected: count('rejected'), failed: count('failed') },
        results,
      };
      replay.set(body.idempotencyKey, out);
      return out;
    },
  };

  async function gate(method: FakeReconcileCall['method'], rest: Omit<FakeReconcileCall, 'method'>) {
    f.calls.push({ method, ...rest });
    if (f.hold) await new Promise<void>((r) => held.push(r));
    if (f.failWith) throw f.failWith;
  }

  function find(id: string): { line: Line | Change | TestLine; kind: 'medicine' | 'change' | 'test' } | null {
    const m = f.data.medicines.find((x) => x.lineId === id) ?? f.data.notReady.find((x) => x.lineId === id);
    if (m) return { line: m, kind: 'medicine' };
    const c = f.data.changes.find((x) => x.lineId === id);
    if (c) return { line: c, kind: 'change' };
    const t = f.data.tests.find((x) => x.lineId === id);
    return t ? { line: t, kind: 'test' } : null;
  }

  function decide(d: ConfirmBody['decisions'][number]): LineResult {
    const base = { lineId: d.lineId, decision: d.decision };
    const found = find(d.lineId);
    if (!found) return { ...base, status: 'rejected', code: 'UNKNOWN_LINE' };
    const line = found.line;
    if (!line.allowedDecisions.includes(d.decision)) return { ...base, status: 'rejected', code: 'DECISION_NOT_ALLOWED' };
    if (line.decision && STORED.has(line.decision.decision)) return { ...base, status: 'unchanged', code: 'ALREADY_APPLIED' };
    if (EFFECTS.has(d.decision)) {
      if (!d.basis) return { ...base, status: 'rejected', code: 'BASIS_REQUIRED' };
      if ('basis' in line && d.basis !== line.basis) return { ...base, status: 'conflict', code: 'MEDICINES_CHANGED' };
    }
    if (f.conflictOn.delete(d.lineId)) return { ...base, status: 'conflict', code: 'MEDICINES_CHANGED' };
    if (f.failLines.delete(d.lineId)) return { ...base, status: 'failed', code: 'TEMPORARY_FAILURE' };
    if (found.kind === 'medicine') {
      const m = line as Line;
      if ((d.decision === 'track' || d.decision === 'new_course') && m.currentUse.needed && d.currentUse !== 'yes' && m.currentUse.answer !== 'yes') return { ...base, status: 'rejected', code: 'CURRENT_USE_REQUIRED' };
      if ((d.decision === 'change' || d.decision === 'stop') && m.requires.checkedWithDoctor && !d.checkedWithDoctor) return { ...base, status: 'rejected', code: 'DOCTOR_CHECK_REQUIRED' };
      if ((d.decision === 'track' || d.decision === 'change' || d.decision === 'restart' || d.decision === 'new_course') && !d.schedule) return { ...base, status: 'rejected', code: 'SCHEDULE_REQUIRED' };
      if (d.decision === 'link' && !d.courseId) return { ...base, status: 'rejected', code: 'COURSE_REQUIRED' };
    }
    if (found.kind === 'change') {
      const c = line as Change;
      if ((d.decision === 'stop' || d.decision === 'pause') && c.requires.checkedWithDoctor && !d.checkedWithDoctor) return { ...base, status: 'rejected', code: 'DOCTOR_CHECK_REQUIRED' };
      if ((d.decision === 'stop' || d.decision === 'pause') && !d.courseId) return { ...base, status: 'rejected', code: 'COURSE_REQUIRED' };
    }
    const stored: { decision: Decision; courseId: string | null; taskId: string | null; currentUse: string | null; currentUseAt: null; checkedWithDoctor: boolean; decidedAt: string } = { decision: d.decision, courseId: d.courseId ?? null, taskId: null, currentUse: d.currentUse ?? null, currentUseAt: null, checkedWithDoctor: !!d.checkedWithDoctor, decidedAt: '2026-11-06T05:30:00.000Z' };
    let taskId: string | undefined;
    if (d.decision === 'add_to_plan') {
      const test = line as TestLine;
      taskId = `task-${test.lineId}`;
      f.tasks.push({ id: taskId, recordId: f.data.recordId, lineId: test.lineId, kind: test.kind, title: test.title, timing: test.timing, aroundDate: d.aroundDate ?? null, reminderRequested: !!d.reminder, status: 'planned' });
      stored.taskId = taskId;
    }
    (line as { decision: unknown }).decision = stored;
    f.applied.push({ key: 'applied', lineId: d.lineId, decision: d.decision });
    return { ...base, status: 'applied', ...(d.courseId ? { courseId: d.courseId } : {}), ...(taskId ? { taskId } : {}) };
  }

  return f;
}
