// Plan v2 Phase 7 T2: the shapes of S-RX-04 (api.md, "Reconcile, tasks and allergy detail"). A
// prescription's lines against the person's medicines. The server works out every label and every
// menu; the app only shows them. Nothing here is a medicine until the person confirms (rule 10).
// `nameAsWritten` and the values read from the document stay as written; nothing is converted or
// filled in (rules 12, 13). The schemas are tolerant of extra keys so a newer server never breaks
// an older phone, but an unknown value is never read as "same" or "safe".
import { z } from 'zod';
import type { ScheduleInput } from '../medicines/medicine-types';

export const DECISIONS = ['link', 'keep_existing', 'track', 'change', 'restart', 'new_course', 'record_only', 'decide_later', 'stop', 'pause', 'add_to_plan'] as const;
export type Decision = (typeof DECISIONS)[number];
const isDecision = (v: unknown): v is Decision => typeof v === 'string' && (DECISIONS as readonly string[]).includes(v);

/** Known decisions only: one this app cannot word is dropped from the menu, never shown raw. */
const DecisionListSchema = z.array(z.string()).default([]).transform((l) => l.filter(isDecision));

export type FieldState = 'confirmed' | 'edited' | 'not_on_document' | 'unverified';
/** The server says confirmed, edited, not_on_prescription or unverified; api.md also says read, unclear. Anything else is "unverified". */
function fieldState(v: string): FieldState {
  switch (v) {
    case 'confirmed':
    case 'read':
      return 'confirmed';
    case 'edited':
      return 'edited';
    case 'not_on_prescription':
    case 'not_on_document':
      return 'not_on_document';
    default:
      return 'unverified';
  }
}

export const FieldSchema = z.object({
  value: z.string().nullable().default(null),
  asWritten: z.string().nullable().default(null),
  state: z.string().default('not_on_prescription').transform(fieldState),
});
export type Field = z.infer<typeof FieldSchema>;

export const LabelSchema = z
  .object({
    code: z.string(),
    kind: z.enum(['safety', 'status']).default('status'),
    courseId: z.string().optional(),
    pausedOn: z.string().nullable().optional(),
    on: z.string().nullable().optional(),
    reason: z.string().nullable().optional(),
    status: z.string().optional(),
    newerRecordId: z.string().optional(),
    newerDocumentDate: z.string().optional(),
    lineIds: z.array(z.string()).optional(),
    /** `several_instructions` (T04-12): the lines can be tracked as one medicine with several doses. */
    combinable: z.boolean().optional(),
  })
  .passthrough();
export type Label = z.infer<typeof LabelSchema>;

const ScheduleRefSchema = z.object({
  version: z.number().default(1),
  asNeeded: z.boolean().default(false),
  times: z.array(z.string()).default([]),
  days: z.array(z.number()).default([]),
  intervalDays: z.number().nullable().default(null),
  startDate: z.string().nullable().default(null),
  endDate: z.string().nullable().default(null),
  timeZone: z.string().optional(),
  remindersOn: z.boolean().default(false),
});

export const CourseRefSchema = z.object({
  courseId: z.string(),
  nameAsWritten: z.string(),
  strength: z.string().nullable().default(null),
  form: z.string().nullable().default(null),
  amountPerDose: z.string().nullable().default(null),
  route: z.string().nullable().default(null),
  instructions: z.string().nullable().default(null),
  status: z.string().default('ACTIVE'),
  source: z.string().nullable().default(null),
  schedule: ScheduleRefSchema.nullable().default(null),
  pausedOn: z.string().nullable().default(null),
  pauseReason: z.string().nullable().default(null),
  stoppedOn: z.string().nullable().default(null),
  stopReason: z.string().nullable().default(null),
  completedOn: z.string().nullable().default(null),
});
export type CourseRef = z.infer<typeof CourseRefSchema>;

export const CompareKeySchema = z.enum(['strength', 'form', 'amount', 'route', 'release', 'frequency']);
export type CompareKey = z.infer<typeof CompareKeySchema>;

export const ComparisonSchema = z.object({
  courseId: z.string(),
  now: CourseRefSchema,
  thisPrescription: z
    .object({
      nameAsWritten: z.string().nullable().default(null),
      strength: z.string().nullable().default(null),
      form: z.string().nullable().default(null),
      amount: z.string().nullable().default(null),
      frequency: z.string().nullable().default(null),
      timing: z.string().nullable().default(null),
      duration: z.string().nullable().default(null),
      route: z.string().nullable().default(null),
      instructions: z.string().nullable().default(null),
      asNeeded: z.boolean().default(false),
    })
    .default({}),
  /** A row the server could not judge is "unknown", never "same" (D1). */
  rows: z.array(z.object({ key: z.string(), state: z.enum(['same', 'different', 'unknown']).catch('unknown') })).default([]),
  differences: z.array(z.string()).default([]),
  unknown: z.array(z.string()).default([]),
});
export type Comparison = z.infer<typeof ComparisonSchema>;

const ReactionDetailSchema = z.object({
  whatHappened: z.string().nullable().default(null),
  severity: z.string().nullable().default(null),
  whenYear: z.number().nullable().default(null),
  whenMonth: z.number().nullable().default(null),
  whatWasDone: z.string().nullable().default(null),
  whatWasDoneNote: z.string().nullable().default(null),
});
export type ReactionDetail = z.infer<typeof ReactionDetailSchema>;

export const ReactionEntrySchema = z.object({
  allergyId: z.string(),
  allergenAsTyped: z.string(),
  kind: z.string().default('NOT_SURE'),
  /** SUSPECTED or CONFIRMED: never merged into one word (ST-01). */
  certainty: z.string().default('SUSPECTED'),
  howSureAnswered: z.boolean().default(false),
  mostSevere: z.string().nullable().default(null),
  reactions: z.array(ReactionDetailSchema).default([]),
});
export type ReactionEntry = z.infer<typeof ReactionEntrySchema>;

export const StoredDecisionSchema = z.object({
  decision: z.string().transform((v) => (isDecision(v) ? v : 'decide_later')),
  courseId: z.string().nullable().default(null),
  taskId: z.string().nullable().default(null),
  currentUse: z.string().nullable().default(null),
  currentUseAt: z.string().nullable().default(null),
  checkedWithDoctor: z.boolean().default(false),
  decidedAt: z.string().nullable().default(null),
});
export type StoredDecision = z.infer<typeof StoredDecisionSchema> & { decision: Decision };

export const TaskSchema = z.object({
  id: z.string(),
  recordId: z.string().optional(),
  lineId: z.string().nullable().optional(),
  kind: z.string().default('test'),
  title: z.string(),
  timing: z.string().nullable().optional(),
  aroundDate: z.string().nullable().default(null),
  reminderRequested: z.boolean().default(false),
  /** Always "planned": a task is never shown as booked or done. */
  status: z.string().default('planned'),
});
export type Task = z.infer<typeof TaskSchema>;

const NotReadyReasonSchema = z.object({ code: z.string(), field: z.string().optional(), message: z.string().default('') });

export const LineSchema = z.object({
  lineId: z.string(),
  position: z.number().default(0),
  sourcePage: z.number().nullable().default(null),
  name: z.string().default(''),
  fields: z.record(FieldSchema).default({}),
  asNeeded: z.boolean().default(false),
  ready: z.boolean().default(true),
  reasons: z.array(NotReadyReasonSchema).default([]),
  labels: z.array(LabelSchema).default([]),
  allowedDecisions: DecisionListSchema,
  reaction: z.object({ trackAvailable: z.boolean().default(false), entries: z.array(ReactionEntrySchema).default([]) }).nullable().default(null),
  matches: z.array(CourseRefSchema).default([]),
  comparison: ComparisonSchema.nullable().default(null),
  currentUse: z.object({ needed: z.boolean().default(false), answer: z.string().nullable().default(null), answeredAt: z.string().nullable().default(null) }).default({}),
  requires: z.object({ checkedWithDoctor: z.boolean().default(false) }).default({}),
  decision: StoredDecisionSchema.nullable().default(null),
  /** The reminder switch of the course the decision points at (its current schedule version); absent when there is none. */
  remindersOn: z.boolean().optional(),
  basis: z.string().default(''),
});
export type Line = Omit<z.infer<typeof LineSchema>, 'decision'> & { decision: StoredDecision | null };

export const ChangeSchema = z.object({
  lineId: z.string(),
  position: z.number().default(0),
  sourcePage: z.number().nullable().default(null),
  instruction: z.string().default(''),
  action: z.enum(['stop', 'hold']),
  medicineAsWritten: z.string().default(''),
  labels: z.array(LabelSchema).default([]),
  matchState: z.enum(['matched', 'ask', 'not_tracked', 'already_stopped', 'already_paused']),
  course: CourseRefSchema.nullable().default(null),
  candidates: z.array(CourseRefSchema).default([]),
  allowedDecisions: DecisionListSchema,
  requires: z.object({ checkedWithDoctor: z.boolean().default(false) }).default({}),
  defaultFromDate: z.string().nullable().default(null),
  documentDate: z.string().nullable().default(null),
  suggestedReason: z.string().default(''),
  decision: StoredDecisionSchema.nullable().default(null),
  basis: z.string().default(''),
});
export type Change = Omit<z.infer<typeof ChangeSchema>, 'decision'> & { decision: StoredDecision | null };

export const TestLineSchema = z.object({
  lineId: z.string(),
  position: z.number().default(0),
  sourcePage: z.number().nullable().default(null),
  kind: z.enum(['test', 'followup', 'referral']).catch('test'),
  title: z.string(),
  timing: z.string().nullable().default(null),
  allowedDecisions: DecisionListSchema,
  task: TaskSchema.nullable().default(null),
  alreadyPlanned: z.boolean().default(false),
  decision: StoredDecisionSchema.nullable().default(null),
});
export type TestLine = Omit<z.infer<typeof TestLineSchema>, 'decision'> & { decision: StoredDecision | null };

export const ReconcileSchema = z.object({
  recordId: z.string(),
  documentType: z.string().nullable().default(null),
  documentDate: z.string().nullable().default(null),
  savedAt: z.string().nullable().default(null),
  ready: z.boolean().default(true),
  reason: z.string().optional(),
  matching: z.object({ state: z.enum(['ok', 'unavailable']).catch('unavailable'), retryable: z.boolean().optional(), message: z.string().optional() }).default({ state: 'ok' }),
  medicines: z.array(LineSchema).default([]),
  notReady: z.array(LineSchema).default([]),
  changes: z.array(ChangeSchema).default([]),
  tests: z.array(TestLineSchema).default([]),
  progress: z.object({ total: z.number().default(0), decided: z.number().default(0) }).default({}),
});
export type Reconcile = Omit<z.infer<typeof ReconcileSchema>, 'medicines' | 'notReady' | 'changes' | 'tests'> & {
  medicines: Line[];
  notReady: Line[];
  changes: Change[];
  tests: TestLine[];
};

export const LineResultSchema = z.object({
  lineId: z.string(),
  decision: z.string().transform((v) => (isDecision(v) ? v : 'decide_later')),
  status: z.enum(['applied', 'unchanged', 'conflict', 'rejected', 'failed']).catch('failed'),
  code: z.string().optional(),
  message: z.string().optional(),
  courseId: z.string().optional(),
  taskId: z.string().optional(),
  alreadyPlanned: z.boolean().optional(),
});
export type LineResult = z.infer<typeof LineResultSchema> & { decision: Decision };

export const ConfirmResultSchema = z.object({
  recordId: z.string(),
  replayed: z.boolean().default(false),
  allApplied: z.boolean().default(false),
  needsReview: z.array(z.string()).default([]),
  summary: z.object({ applied: z.number().default(0), unchanged: z.number().default(0), conflicts: z.number().default(0), rejected: z.number().default(0), failed: z.number().default(0) }).default({}),
  results: z.array(LineResultSchema).default([]),
});
export type ConfirmResult = Omit<z.infer<typeof ConfirmResultSchema>, 'results'> & { results: LineResult[] };

// ---- Requests ------------------------------------------------------------------------------------

export interface ConfirmDecision {
  lineId: string;
  decision: Decision;
  basis?: string;
  courseId?: string;
  currentUse?: 'yes' | 'no' | 'not_sure';
  schedule?: ScheduleInput;
  checkedWithDoctor?: boolean;
  /** `track` only: the other lines of the same medicine that this one schedule covers. */
  withLineIds?: string[];
  fromDate?: string;
  reason?: string;
  aroundDate?: string;
  reminder?: boolean;
}

export interface ConfirmBody {
  /** One key for each confirm attempt; a retry of the same attempt sends the same key (D3). */
  idempotencyKey: string;
  decisions: ConfirmDecision[];
}
