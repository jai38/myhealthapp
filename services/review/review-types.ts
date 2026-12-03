// Phase 9 review shapes (S-RX-03, S-RX-04, S-RX-05). Draft: the backend issue (from-ui) holds the
// same shapes until docs/contracts/api.md has the real ones. Every value Ayoreni read is a draft
// (rule 10): `valueAsWritten` is the literal wording, `value` the patient's confirmed or edited
// value, and nothing is guessed (rule 13). `nameAsWritten` and a normalized name stay apart (rule 12).
import { z } from 'zod';
import { DOCUMENT_CATEGORIES, VerificationStatusSchema } from '../records/records-types';

const Ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Category = z.enum(DOCUMENT_CATEGORIES);

// ---- S-RX-03 3A / 3B: reading and the suggested type --------------------------------------------

export const ReadingSchema = z.object({
  state: z.enum(['READING', 'READY', 'FAILED']),
  /** null: Ayoreni can't tell (CLR-09), so nothing is preselected. */
  suggestedCategory: Category.nullable(),
  /** What was found, shown as read, not as fact: "2 medicines and 1 follow-up found". */
  found: z.object({ medicines: z.number().int().min(0), followUps: z.number().int().min(0) }).nullable(),
});
export type Reading = z.infer<typeof ReadingSchema>;

// ---- S-RX-03 3C: what was read ------------------------------------------------------------------

/** Where a field's current value came from (Sheet I §6.4). No confidence percentages. */
export const FieldSourceSchema = z.enum(['READ', 'EDITED', 'UNABLE', 'NOT_ON_DOCUMENT']);
export type FieldSource = z.infer<typeof FieldSourceSchema>;

/** A part of one page, as fractions of the page (0–1). */
export const CropSchema = z.object({
  page: z.number().int().min(1),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().gt(0).max(1),
  h: z.number().gt(0).max(1),
});
export type Crop = z.infer<typeof CropSchema>;

export const MEDICINE_FIELDS = ['name', 'strength', 'form', 'amount', 'frequency', 'timing', 'duration', 'route', 'instructions', 'startDate', 'endDate', 'asNeeded'] as const;
export const DETAIL_FIELDS = ['nameOnDocument', 'documentDate', 'doctor', 'clinic'] as const;
export const FOLLOW_UP_FIELDS = ['what', 'when'] as const;
export const DIAGNOSIS_FIELDS = ['text'] as const;
export const BASIC_FIELDS = ['title', 'documentDate', 'provider', 'notes'] as const;
export const FieldKeySchema = z.enum([...new Set([...MEDICINE_FIELDS, ...DETAIL_FIELDS, ...FOLLOW_UP_FIELDS, ...DIAGNOSIS_FIELDS, ...BASIC_FIELDS])] as [string, ...string[]]);
export type FieldKey = (typeof MEDICINE_FIELDS)[number] | (typeof DETAIL_FIELDS)[number] | (typeof FOLLOW_UP_FIELDS)[number] | (typeof DIAGNOSIS_FIELDS)[number] | (typeof BASIC_FIELDS)[number];

export const FieldSchema = z.object({
  key: FieldKeySchema,
  /** Exactly as on the page; null when not found. */
  valueAsWritten: z.string().nullable(),
  /** The value that will be saved. Read values start equal to what was written; never expanded or converted. */
  value: z.string().nullable(),
  source: FieldSourceSchema,
  /** UNCLEAR: couldn't read it clearly. ABBREVIATION: e.g. "1-0-1", not expanded until the person says what it means. */
  flag: z.enum(['UNCLEAR', 'ABBREVIATION']).nullable(),
  crop: CropSchema.nullable(),
});
export type Field = z.infer<typeof FieldSchema>;

export const ItemGroupSchema = z.enum(['DETAILS', 'MEDICINE', 'FOLLOW_UP', 'DIAGNOSIS', 'BASIC']);
export type ItemGroup = z.infer<typeof ItemGroupSchema>;

/** Card chips (S-RX-03 §6): Needs check · Confirmed · Edited · Unable to Verify · Not on document. */
export const ItemMarkSchema = z.enum(['NEEDS_CHECK', 'CONFIRMED', 'EDITED', 'UNABLE', 'REMOVED']);
export type ItemMark = z.infer<typeof ItemMarkSchema>;

export const ItemSchema = z.object({
  id: z.string().min(1),
  group: ItemGroupSchema,
  /** The literal line, read-only. */
  asWritten: z.string().nullable(),
  crop: CropSchema.nullable(),
  fields: z.array(FieldSchema),
  mark: ItemMarkSchema,
  addedByPerson: z.boolean(),
  /** Information only on S-RX-03; the decision happens on S-RX-04 (MF-D08). */
  badges: z.array(z.enum(['ALREADY_TRACKED', 'REACTION'])),
  /** An unresolved instruction shared with other lines makes this one ineligible (AT-03-10). */
  sharedInstructionUnresolved: z.boolean(),
});
export type Item = z.infer<typeof ItemSchema>;

export const TranscriptionSchema = z.object({
  category: Category,
  /** READ, NONE (confirmed none on the page) or UNREADABLE (never shown as "No medicines"). */
  medicinesSection: z.enum(['READ', 'NONE', 'UNREADABLE']),
  /** The name on the page clearly differs from the profile name (Sheet M; server rule, OPEN-5). */
  nameMismatch: z.boolean(),
  items: z.array(ItemSchema),
  /** Short-lived page links for the source crops and View Original: 5 minutes at most (C4). */
  pages: z.array(z.object({ page: z.number().int().min(1), url: z.string().min(1) })),
  linksExpireInSeconds: z.number().int().positive().max(300),
});
export type Transcription = z.infer<typeof TranscriptionSchema>;

// ---- S-RX-03 save (the record commit) ------------------------------------------------------------

export const SaveModeSchema = z.enum(['CONTINUE', 'RECORD_ONLY', 'VERIFY_LATER', 'CHECK_LATER', 'WITHOUT_READING']);
export type SaveMode = z.infer<typeof SaveModeSchema>;

export interface SaveRequest {
  /** Idempotency key: a retry or double tap never makes a second record (AT-03-17). */
  clientSaveId: string;
  category: z.infer<typeof Category>;
  mode: SaveMode;
  /** Absent for CHECK_LATER and WITHOUT_READING: nothing read is saved as checked. */
  items?: { id: string | null; group: ItemGroup; mark: ItemMark; addedByPerson: boolean; fields: { key: FieldKey; value: string | null; source: FieldSource }[] }[];
  /** Sheet M: "It's Mine" after a name mismatch. */
  nameConfirmed?: boolean;
  /** Sheet D answer, sent on the second save after a look-alike. */
  lookAlike?: 'UPDATED_COPY' | 'DIFFERENT';
}

export const LookAlikeSchema = z.object({
  documentId: z.string().min(1),
  category: Category.nullable(),
  documentDate: Ymd.nullable(),
  issuer: z.string().nullable(),
  pageCount: z.number().int().min(1),
});
export type LookAlike = z.infer<typeof LookAlikeSchema>;

/** 200: saved. A look-alike comes back as `lookAlike` with no record created until the person answers. */
export const SaveResultSchema = z.object({
  documentId: z.string().min(1).nullable(),
  status: VerificationStatusSchema.nullable(),
  lookAlike: LookAlikeSchema.nullable(),
});
export type SaveResult = z.infer<typeof SaveResultSchema>;

// ---- S-RX-04 reconciliation ------------------------------------------------------------------------

/** Status labels (S-RX-04 §5); several can apply; safety ones first. */
export const MATCH_LABELS = [
  'REACTION',
  'CONFLICT',
  'NEW',
  'ALREADY_TRACKED',
  'MAYBE_SAME',
  'DOSE_DIFFERENT',
  'TIMING_DIFFERENT',
  'CAREFUL_REVIEW',
  'PAUSED_EARLIER',
  'STOPPED_EARLIER',
  'OLDER_PRESCRIPTION',
  'SEVERAL_LINES',
  'TAPER',
  'AS_NEEDED',
  'NOT_GIVEN_YET',
] as const;
export const MatchLabelSchema = z.enum(MATCH_LABELS);
export type MatchLabel = z.infer<typeof MatchLabelSchema>;

export const CurrentMedicineSchema = z.object({
  medicationId: z.string().min(1),
  nameAsWritten: z.string(),
  strength: z.string().nullable(),
  form: z.string().nullable(),
  route: z.string().nullable(),
  amount: z.string().nullable(),
  frequency: z.string().nullable(),
  /** The person's own reminder times, shown apart from the prescription's instructions. */
  times: z.array(z.string().regex(/^\d{2}:\d{2}$/)),
  status: z.enum(['ACTIVE', 'PAUSED', 'STOPPED', 'COMPLETED']),
  since: Ymd.nullable(),
  reason: z.string().nullable(),
  doctor: z.string().nullable(),
});
export type CurrentMedicine = z.infer<typeof CurrentMedicineSchema>;

export const ReactionSchema = z.object({
  certainty: z.enum(['SUSPECTED', 'CONFIRMED']),
  symptoms: z.string().nullable(),
  severity: z.string().nullable(),
  date: Ymd.nullable(),
  action: z.string().nullable(),
});

export const ReconcileLineSchema = z.object({
  itemId: z.string().min(1),
  nameAsWritten: z.string(),
  strength: z.string().nullable(),
  form: z.string().nullable(),
  route: z.string().nullable(),
  amount: z.string().nullable(),
  frequency: z.string().nullable(),
  timing: z.string().nullable(),
  duration: z.string().nullable(),
  instructions: z.string().nullable(),
  /** Slots for dose times from the confirmed frequency; null when as needed or unknown. */
  doseSlots: z.number().int().min(1).max(6).nullable(),
  /** End date from the written duration ("For 8 weeks"), or null for "No end date". */
  endsOn: Ymd.nullable(),
  page: z.number().int().min(1).nullable(),
  labels: z.array(MatchLabelSchema).min(1),
  current: CurrentMedicineSchema.nullable(),
  reaction: ReactionSchema.nullable(),
});
export type ReconcileLine = z.infer<typeof ReconcileLineSchema>;

export const NotReadySchema = z.object({ itemId: z.string().min(1), nameAsWritten: z.string(), blocking: z.array(z.string()) });

/** S-RX-04 v1.1: a confirmed "Stop X" / "Hold X" instruction. */
export const ChangeInstructionSchema = z.object({
  itemId: z.string().min(1),
  kind: z.enum(['STOP', 'HOLD']),
  instructionAsWritten: z.string(),
  condition: z.string().nullable(),
  source: z.string(),
  sourceDate: Ymd.nullable(),
  /** UNMATCHED asks "Which medicine does this mean?"; never matched on name alone. */
  match: z.enum(['MATCHED', 'UNMATCHED', 'NOT_TRACKED', 'ALREADY_STOPPED', 'ALREADY_PAUSED', 'DISAGREE']),
  current: CurrentMedicineSchema.nullable(),
});
export type ChangeInstruction = z.infer<typeof ChangeInstructionSchema>;

export const FollowUpLineSchema = z.object({
  itemId: z.string().min(1),
  what: z.string(),
  whenAsWritten: z.string().nullable(),
  /** A matching planned task exists: link instead of adding another. */
  alreadyPlanned: z.boolean(),
});
export type FollowUpLine = z.infer<typeof FollowUpLineSchema>;

export const ReconcileSchema = z.object({
  documentId: z.string().min(1),
  /** UNAVAILABLE: matching failed, so only Record Only and Decide Later are offered (never a false "no match"). */
  matching: z.enum(['OK', 'UNAVAILABLE']),
  lines: z.array(ReconcileLineSchema),
  notReady: z.array(NotReadySchema),
  changes: z.array(ChangeInstructionSchema),
  followUps: z.array(FollowUpLineSchema),
  /** For "Which medicine does this mean?". */
  activeAndPaused: z.array(CurrentMedicineSchema),
});
export type Reconcile = z.infer<typeof ReconcileSchema>;

/** One decision per line; sent with an operation key so a retry applies it once (RX-MAT-20). */
export type Decision =
  | { kind: 'LINK' }
  | { kind: 'KEEP_EXISTING' }
  | { kind: 'RECORD_ONLY' }
  | { kind: 'DECIDE_LATER' }
  | { kind: 'TRACK'; mode: 'NEW' | 'CHANGE' | 'RESTART' | 'NEW_COURSE' | 'AS_NEEDED'; startsOn: string; endsOn: string | null; times: string[]; reminders: boolean }
  | { kind: 'STOP' | 'PAUSE'; from: string; reason: string; medicationId: string }
  | { kind: 'ADD_TASK'; dueOn: string | null; reminder: boolean }
  | { kind: 'LINK_TASK' };

export interface ConfirmOperation {
  operationKey: string;
  itemId: string;
  decision: Decision;
  /** Sheet U, with the time it was given. Never changes tracking by itself. */
  currentUse?: { answer: 'YES' | 'NO' | 'NOT_SURE'; at: string };
}

export const OperationResultSchema = z.object({
  operationKey: z.string().min(1),
  itemId: z.string().min(1),
  outcome: z.enum(['DONE', 'FAILED', 'STALE']),
});
export type OperationResult = z.infer<typeof OperationResultSchema>;

/** Read back from the server: the summary never claims what it didn't confirm. */
export const ConfirmResultSchema = z.object({ results: z.array(OperationResultSchema) });
export type ConfirmResult = z.infer<typeof ConfirmResultSchema>;

// ---- S-RX-05 -----------------------------------------------------------------------------------

export const VerifyReminderSchema = z.object({ remindAt: z.string().datetime({ offset: true }) }).nullable();
export type VerifyReminder = z.infer<typeof VerifyReminderSchema>;
