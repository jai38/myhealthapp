// Types for the conditions routes (api.md, "Medical conditions and the records summary"). Identity comes
// from the token: no patient id is ever sent or read here. Nothing here logs: a condition's name, its
// wording, its dates and its notes never reach a log (rule 8).
import { z } from 'zod';
import { MeasurementsSummarySchema } from '../measurements/measurements-types';
import { TimelineSummarySchema } from '../timeline/timeline-types';

export const StatusSchema = z.enum(['CURRENT', 'PAST', 'NOT_SURE']);
export type ConditionStatus = z.infer<typeof StatusSchema>;

/** "Doctor confirmed" or "Not confirmed". Never merged, never guessed. */
export const CertaintySchema = z.enum(['CONFIRMED', 'SUSPECTED']);
export type ConditionCertainty = z.infer<typeof CertaintySchema>;

export const RemovalReasonSchema = z.enum(['ADDED_BY_MISTAKE', 'RULED_OUT', 'OTHER']);
export type ConditionRemovalReason = z.infer<typeof RemovalReasonSchema>;

/** A year with an optional month. `null` where a date is held means "Not sure": it is never filled in for the person. */
export const YearMonthSchema = z.object({ year: z.number().int(), month: z.number().int().nullable().default(null) });
export type YearMonth = z.infer<typeof YearMonthSchema>;

export const ConditionRowSchema = z.object({
  id: z.string().min(1),
  nameAsTyped: z.string(),
  status: StatusSchema,
  certainty: CertaintySchema,
  since: YearMonthSchema.nullable().default(null),
  until: YearMonthSchema.nullable().default(null),
  isPrivate: z.boolean().default(false),
  source: z.enum(['ADDED_BY_YOU', 'DOCUMENT']).default('ADDED_BY_YOU'),
  editedFromDocument: z.boolean().default(false),
  /** Linked records that are not deleted. */
  recordCount: z.number().int().nonnegative().default(0),
});
export type ConditionRow = z.infer<typeof ConditionRowSchema>;

export const RemovedRowSchema = ConditionRowSchema.extend({
  removedAt: z.string().nullable().default(null),
  removalReason: RemovalReasonSchema.nullable().default(null),
});
export type RemovedRow = z.infer<typeof RemovedRowSchema>;

export const ConditionListSchema = z.object({
  /** CURRENT and NOT_SURE, by name. */
  current: z.array(ConditionRowSchema),
  past: z.array(ConditionRowSchema),
  removed: z.array(RemovedRowSchema).default([]),
  /** Waiting wordings in "Check what your doctors wrote". */
  toReview: z.number().int().nonnegative().default(0),
});
export type ConditionList = z.infer<typeof ConditionListSchema>;

const WordingSchema = z.object({
  id: z.string(),
  wording: z.string(),
  oftenMeans: z.array(z.string()).default([]),
  recordId: z.string(),
  recordTitle: z.string().nullable().default(null),
  documentType: z.string().nullable().default(null),
  documentDate: z.string().nullable().default(null),
});

const LinkedRecordSchema = z.object({
  id: z.string(),
  title: z.string().nullable().default(null),
  documentType: z.string().nullable().default(null),
  documentDate: z.string().nullable().default(null),
  isRestricted: z.boolean().default(false),
  linkedAt: z.string().nullable().default(null),
});

export const HistoryCodeSchema = z.string();
const HistorySchema = z.object({
  id: z.string(),
  code: HistoryCodeSchema,
  at: z.string(),
  relatedCondition: z.object({ id: z.string(), nameAsTyped: z.string().nullable().default(null) }).nullable().default(null),
  recordId: z.string().nullable().default(null),
  mergeId: z.string().nullable().default(null),
  extra: z.record(z.unknown()).default({}),
});

export const ConditionSchema = ConditionRowSchema.extend({
  matchedName: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
  sourceRecordId: z.string().nullable().default(null),
  removed: z.boolean().default(false),
  removedAt: z.string().nullable().default(null),
  removalReason: RemovalReasonSchema.nullable().default(null),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  /** YYYY-MM-DD: a hint only. It is never the Since date. */
  firstMentioned: z.string().nullable().default(null),
  wordings: z.array(WordingSchema).default([]),
  differentRecords: z.array(z.object({ standardId: z.string(), wordingIds: z.array(z.string()) })).default([]),
  records: z.array(LinkedRecordSchema).default([]),
  courses: z.array(z.object({ id: z.string(), nameAsWritten: z.string(), status: z.string().nullable().default(null) })).default([]),
  history: z.array(HistorySchema).default([]),
  merges: z.array(z.object({ id: z.string(), mergedConditionId: z.string(), mergedName: z.string().nullable().default(null), at: z.string() })).default([]),
});
export type Condition = z.infer<typeof ConditionSchema>;

export const FirstMentionedSchema = z.object({ firstMentioned: z.string().nullable().default(null), recordCount: z.number().int().nonnegative().default(0) });
export type FirstMentioned = z.infer<typeof FirstMentionedSchema>;

// ---- Screen C: "Check what your doctors wrote" (GET /conditions/suggestions) ----------------------------------------

export const SuggestionSchema = z.object({
  /** The record item's id: what Add, Link and Not a Condition act on. */
  itemId: z.string().min(1),
  /** Exactly as the checked record item says it (rule 12). Never expanded or translated. */
  wording: z.string(),
  /** A prefill only: "Not confirmed" for ?, R/O, provisional and similar wordings. The person can change it. */
  suggestedCertainty: CertaintySchema.default('CONFIRMED'),
  /** From the clinically reviewed abbreviation list. Ships empty (D2, O1): nothing shows while it is. */
  oftenMeans: z.array(z.string()).default([]),
  /** An active condition with the same name: the first action leads with "Link to ...". */
  matchingConditionId: z.string().nullable().default(null),
  /** YYYY-MM-DD, earliest record date that mentions this wording. A hint only, never Since. */
  firstMentioned: z.string().nullable().default(null),
  dismissedAt: z.string().optional(),
});
export type Suggestion = z.infer<typeof SuggestionSchema>;

export const SuggestionGroupSchema = z.object({
  record: z.object({
    id: z.string().min(1),
    title: z.string().nullable().default(null),
    documentType: z.string().nullable().default(null),
    documentDate: z.string().nullable().default(null),
  }),
  suggestions: z.array(SuggestionSchema),
});
export type SuggestionGroup = z.infer<typeof SuggestionGroupSchema>;

export const SuggestionsSchema = z.object({
  count: z.number().int().nonnegative().default(0),
  groups: z.array(SuggestionGroupSchema).default([]),
  dismissedCount: z.number().int().nonnegative().default(0),
  dismissed: z.array(SuggestionGroupSchema).default([]),
});
export type Suggestions = z.infer<typeof SuggestionsSchema>;

export const DismissedReplySchema = z.object({ itemId: z.string(), dismissed: z.boolean() });
export const DismissAllReplySchema = z.object({ recordId: z.string(), dismissed: z.number().int().nonnegative() });

/** POST /conditions (strict: no other key is ever sent). */
export interface ConditionBody {
  nameAsTyped: string;
  matchedName?: string | null;
  status: ConditionStatus;
  certainty: ConditionCertainty;
  since?: YearMonth | null;
  until?: YearMonth | null;
  notes?: string | null;
  isPrivate?: boolean;
  addAnyway?: boolean;
}

/** PATCH /conditions/:id: only the fields that changed. */
export type ConditionPatch = Partial<Pick<ConditionBody, 'nameAsTyped' | 'matchedName' | 'status' | 'certainty' | 'since' | 'until' | 'notes' | 'isPrivate'>>;

/** GET /records/summary (api.md, R-00 D20). */
export const RecordsSummaryReplySchema = z.object({
  // `unsaved` (R2-06): uploads not saved yet, which GET /records also lists.
  documents: z.object({ count: z.number().int().nonnegative(), unsaved: z.number().int().nonnegative().default(0) }),
  conditions: z.object({
    current: z.number().int().nonnegative().default(0),
    notSure: z.number().int().nonnegative().default(0),
    past: z.number().int().nonnegative().default(0),
    toReview: z.number().int().nonnegative().default(0),
  }),
  measurements: MeasurementsSummarySchema,
  timeline: TimelineSummarySchema,
  recent: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string(),
        documentType: z.string().nullable().default(null),
        documentDate: z.string().nullable().default(null),
        verificationStatus: z.enum(['unverified', 'partially_verified', 'verified']).default('unverified'),
        isRestricted: z.boolean().default(false),
        savedAt: z.string(),
      }),
    )
    .default([]),
});
export type RecordsSummaryReply = z.infer<typeof RecordsSummaryReplySchema>;
