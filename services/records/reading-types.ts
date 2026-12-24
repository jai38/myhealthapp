// Plan v2 Phase 5: the reading of a record, as the app receives it (api.md, "Health records").
// A reading is a DRAFT: nothing in it is a fact until the person confirms it. The server computes
// every status and count; the app never works out a verification status itself (D3). There is
// no confidence value anywhere in these shapes, and none is ever shown (D5).
import { z } from 'zod';

export const DOCUMENT_TYPES = [
  'prescription',
  'laboratory_report',
  'imaging_report',
  'consultation',
  'hospitalization',
  'vaccination',
  'medical_bill',
  'genetic_report',
  'other_document',
] as const;
export const DocumentTypeSchema = z.enum(DOCUMENT_TYPES);
export type DocumentType = z.infer<typeof DocumentTypeSchema>;

export const ReadingStatusSchema = z.enum(['not_read', 'reading', 'read', 'failed']);
export type ReadingStatus = z.infer<typeof ReadingStatusSchema>;

export const VerificationStatusSchema = z.enum(['unverified', 'partially_verified', 'verified']);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const ItemStateSchema = z.enum(['needs_check', 'confirmed', 'edited', 'unable_to_verify', 'removed', 'added_by_you', 'not_on_document']);
export type ItemState = z.infer<typeof ItemStateSchema>;

export const FieldSourceSchema = z.enum(['read', 'edited', 'unable', 'not_on_document']);
export type FieldSource = z.infer<typeof FieldSourceSchema>;

export const ReadingFieldSchema = z.object({
  key: z.string(),
  asWritten: z.string().nullable().default(null),
  readValue: z.string().nullable().default(null),
  userValue: z.string().nullable().default(null),
  /** The value in force: the person's when edited, Ayoreni's reading when read, else null. */
  value: z.string().nullable().default(null),
  source: FieldSourceSchema,
  unclear: z.boolean().default(false),
  history: z.array(z.object({ value: z.string().nullable(), source: z.string(), changedAt: z.string() })).default([]),
});
export type ReadingField = z.infer<typeof ReadingFieldSchema>;

/** [ymin, xmin, ymax, xmax], integers on 0 to 1000 relative to the page (D11). */
export const CropBoxSchema = z.tuple([z.number(), z.number(), z.number(), z.number()]);
export type CropBox = z.infer<typeof CropBoxSchema>;

export const ReadingItemSchema = z.object({
  id: z.string().min(1),
  group: z.string(),
  kind: z.string(),
  position: z.number().default(0),
  section: z.string().optional(),
  sourcePage: z.number().nullable().default(null),
  crop: CropBoxSchema.nullable().default(null),
  asWritten: z.string().nullable().default(null),
  state: ItemStateSchema,
  origin: z.enum(['read', 'you']).default('read'),
  fields: z.array(ReadingFieldSchema).default([]),
});
export type ReadingItem = z.infer<typeof ReadingItemSchema>;

export const ProgressSchema = z.object({ total: z.number(), checked: z.number(), needAttention: z.number() });
export type ReadingProgress = z.infer<typeof ProgressSchema>;

export const SectionSchema = z.object({
  found: z.enum(['found', 'none', 'unreadable']),
  decision: z.enum(['none', 'unable']).nullable().default(null),
  /** A required kind that is not on the record (imaging Impression): what the person said about it. */
  kindDecisions: z.record(z.enum(['none', 'unable'])).optional(),
});
export type ReadingSection = z.infer<typeof SectionSchema>;

export const FailureCodeSchema = z.enum(['PROVIDER_ERROR', 'TIMEOUT', 'RATE_LIMIT', 'UNREADABLE_FILE', 'INVALID_OUTPUT', 'AI_READING_OFF']);

export const MixedSegmentSchema = z.object({ fromPage: z.number().int(), toPage: z.number().int(), type: DocumentTypeSchema });
export type MixedSegment = z.infer<typeof MixedSegmentSchema>;

export const ReadingSchema = z.object({
  id: z.string(),
  recordId: z.string(),
  readingStatus: z.enum(['reading', 'read', 'failed']),
  failureCode: FailureCodeSchema.optional(),
  suggestedType: DocumentTypeSchema.nullable().default(null),
  typeUncertain: z.boolean().default(false),
  documentType: DocumentTypeSchema.nullable().default(null),
  typeConfirmed: z.boolean().default(false),
  extractedType: DocumentTypeSchema.nullable().default(null),
  contentRead: z.boolean().default(false),
  mixedFile: z.object({ segments: z.array(MixedSegmentSchema) }).nullable().default(null),
  counts: z.record(z.number()).default({}),
  sections: z.record(SectionSchema).default({}),
  nameOnDocument: z.string().nullable().default(null),
  nameMatchesProfile: z.boolean().nullable().default(null),
  progress: ProgressSchema.default({ total: 0, checked: 0, needAttention: 0 }),
  verificationStatus: VerificationStatusSchema.default('unverified'),
  items: z.array(ReadingItemSchema).default([]),
  outOfDate: z.array(z.object({ id: z.string(), extractedType: DocumentTypeSchema.nullable(), supersededAt: z.string() })).default([]),
  startedAt: z.string().optional(),
  completedAt: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type Reading = z.infer<typeof ReadingSchema>;

/** What every item change answers next to the item: the new status and counts. */
export const ReadingSummarySchema = z.object({ verificationStatus: VerificationStatusSchema, progress: ProgressSchema });
export type ReadingSummary = z.infer<typeof ReadingSummarySchema>;

export interface ItemChange {
  item: ReadingItem;
  reading: ReadingSummary;
  /** Phase 10 D15: the record's updatedAt after the change: the If-Match of the next one. */
  recordUpdatedAt?: string;
}

export interface GroupConfirmResult {
  confirmedItemIds: string[];
  skippedItemIds: string[];
  reading: ReadingSummary;
  /** Phase 10 D15: the record's updatedAt after the confirm. */
  recordUpdatedAt?: string;
}

/** A field edit: the person's text, or "not on the document". */
export type FieldEdit = string | { notOnDocument: true };
export type FieldEdits = Record<string, FieldEdit>;

export interface LookAlike {
  recordId: string;
  /** Left out for a restricted record: nothing names a genetic test. */
  title?: string;
  documentType?: DocumentType | null;
  documentDate: string | null;
  provider?: string | null;
  pageCount: number;
  savedAt: string;
  matchedOn: Array<'date' | 'provider' | 'items'>;
}

export const LookAlikeSchema = z.object({
  recordId: z.string(),
  title: z.string().optional(),
  documentType: DocumentTypeSchema.nullable().optional(),
  documentDate: z.string().nullable().default(null),
  provider: z.string().nullable().optional(),
  pageCount: z.number().default(0),
  savedAt: z.string().default(''),
  matchedOn: z.array(z.enum(['date', 'provider', 'items'])).default([]),
});

export type SaveBody = {
  duplicate?: { choice: 'updated_copy' | 'different' | 'open_saved'; recordId?: string };
  nameDecision?: 'mine';
};

export type SplitSegment = MixedSegment;
