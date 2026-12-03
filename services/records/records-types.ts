// Records library types (Phase 8 UI, draft API shapes in the from-ui issue on the backend).
// R-00 Records home, R-DOC-01 Documents list, R-DOC-02 Record detail, S-RX-01/02 staged upload
// and the S06 v1.1 "Records to Review" count. Reached only behind the dev switch in
// services/config/recordsLibrary.ts.
//
// Privacy: a restricted record (DOC-08) comes back with only its id, date, status and the
// restricted flag. Category, issuer and title are null for it, and the app never asks for more.
import { z } from 'zod';

/** The nine document types (Document Classification v1.0). */
export const DOCUMENT_CATEGORIES = [
  'PRESCRIPTION',
  'LAB_REPORT',
  'IMAGING_REPORT',
  'CONSULTATION_NOTE',
  'HOSPITALIZATION',
  'VACCINATION',
  'BILL',
  'GENETIC',
  'OTHER',
] as const;
export const DocumentCategorySchema = z.enum(DOCUMENT_CATEGORIES);
export type DocumentCategory = z.infer<typeof DocumentCategorySchema>;

/** RX-VER-08: verification means the person checked the transcription, not that it is medically right. */
export const VerificationStatusSchema = z.enum(['VERIFIED', 'PARTIALLY_VERIFIED', 'UNVERIFIED']);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** One row's extra detail (R-DOC-01 §4 line 2). A bill total is the printed text, never recomputed. */
export const RowExtraSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('BILL_TOTAL'), printedTotal: z.string().regex(/^\d+(\.\d{1,2})?$/) }),
  z.object({ kind: z.literal('DOSE_COUNT'), count: z.number().int().nonnegative() }),
  z.object({ kind: z.literal('RESULT_COUNT'), count: z.number().int().nonnegative() }),
]);
export type RowExtra = z.infer<typeof RowExtraSchema>;

export const RowMarkerSchema = z.enum(['UPDATED_COPY', 'LINKED']);
export type RowMarker = z.infer<typeof RowMarkerSchema>;

export const DocumentRowSchema = z.object({
  id: z.string().min(1),
  restricted: z.boolean(),
  category: DocumentCategorySchema.nullable(),
  /** Doctor, lab, hospital or shop as written. Null when unknown or restricted. */
  issuer: z.string().nullable(),
  /** The person's own title (Other documents). Never generated. */
  personTitle: z.string().nullable(),
  /** The document's date. Null means "Date unknown": the upload date is never used. */
  documentDate: DateOnly.nullable(),
  /** End of a stay (Hospitalization), for "3–7 Nov". */
  documentDateEnd: DateOnly.nullable(),
  addedAt: z.string().min(1),
  status: VerificationStatusSchema,
  checkedCount: z.number().int().nonnegative().nullable(),
  totalCount: z.number().int().nonnegative().nullable(),
  extra: RowExtraSchema.nullable(),
  marker: RowMarkerSchema.nullable(),
});
export type DocumentRow = z.infer<typeof DocumentRowSchema>;

export const PrimaryFilterSchema = z.enum(['all', 'pending', 'verified']);
export type PrimaryFilter = z.infer<typeof PrimaryFilterSchema>;
export type DocumentSort = 'documentDate' | 'addedAt';

export interface DocumentQuery {
  filter: PrimaryFilter;
  types: DocumentCategory[];
  sort: DocumentSort;
  /** Search text; searches All whatever the filter (R-DOC-01 §7). */
  q?: string;
}

export const DocumentListSchema = z.object({
  items: z.array(DocumentRowSchema),
  /** Unique pending documents for this profile (RX-VER-09), restricted ones included. */
  pendingCount: z.number().int().nonnegative(),
});
export type DocumentList = z.infer<typeof DocumentListSchema>;

/** R-00: the documents count (restricted included, never named) and the three newest by added date. */
export const RecordsSummarySchema = z.object({
  documentsCount: z.number().int().nonnegative(),
  recent: z.array(DocumentRowSchema).max(3),
});
export type RecordsSummary = z.infer<typeof RecordsSummarySchema>;

export const PendingCountSchema = z.object({ count: z.number().int().nonnegative() });

// ---- R-DOC-02 ---------------------------------------------------------------------------------

export const ItemMarkSchema = z.enum(['CONFIRMED', 'NOT_CHECKED', 'UNABLE_TO_VERIFY']);
export type ItemMark = z.infer<typeof ItemMarkSchema>;

/** One checked detail, as written on the document. The label is the type's own field name. */
export const RecordItemSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  valueAsWritten: z.string().nullable(),
  mark: ItemMarkSchema,
});
export const RecordGroupSchema = z.object({
  key: z.string().min(1),
  title: z.string(),
  items: z.array(RecordItemSchema),
});
export type RecordGroup = z.infer<typeof RecordGroupSchema>;

export const HistoryEventSchema = z.object({
  at: z.string().min(1),
  code: z.enum(['SAVED', 'ITEMS_CHECKED', 'ITEM_CHANGED', 'TYPE_CHANGED', 'VERIFIED', 'COPY_ADDED']),
  count: z.number().int().nonnegative().nullable(),
});
export type HistoryEvent = z.infer<typeof HistoryEventSchema>;

export const RecordDetailSchema = DocumentRowSchema.extend({
  pageCount: z.number().int().positive(),
  fileType: z.enum(['PDF', 'IMAGE']),
  verifiedAt: z.string().nullable(),
  groups: z.array(RecordGroupSchema),
  linked: z.array(DocumentRowSchema),
  earlierCopies: z.number().int().nonnegative(),
  /** Medicine courses started from this record; the delete sheet says they keep running. */
  trackedMedicines: z.number().int().nonnegative(),
  history: z.array(HistoryEventSchema),
});
export type RecordDetail = z.infer<typeof RecordDetailSchema>;

// ---- S-RX-02 staged upload --------------------------------------------------------------------

/** A private staged upload: not a record, not listed anywhere until S-RX-03 saves it. */
export const StagedUploadSchema = z.object({
  stagedUploadId: z.string().min(1),
  /** S-RX-02 §7: an exact copy of a saved document of this person's, or null. */
  exactCopyOf: z
    .object({
      documentId: z.string().min(1),
      category: DocumentCategorySchema.nullable(),
      documentDate: DateOnly.nullable(),
      addedAt: z.string().min(1),
      pageCount: z.number().int().positive(),
      restricted: z.boolean(),
    })
    .nullable(),
});
export type StagedUpload = z.infer<typeof StagedUploadSchema>;

export const PageUploadIntentSchema = z.object({
  stagedUploadId: z.string().min(1),
  /** One URL per original, in the order sent. */
  pages: z.array(z.object({ index: z.number().int().nonnegative(), uploadSignedUrl: z.string().min(1) })),
  /** Phase 8 C1: the app-made PDF reading copy. */
  readingCopyUploadUrl: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
});
export type PageUploadIntent = z.infer<typeof PageUploadIntentSchema>;

/** The S-RX-02 edits, kept apart from the untouched originals (MF-D02). */
export interface PageEdit {
  /** Index into the originals, in the new order. */
  original: number;
  rotation: 0 | 90 | 180 | 270;
  /** Crop as fractions of the rotated page (0–1). Absent means the whole page. */
  crop?: { x: number; y: number; width: number; height: number };
}

export interface StagedPageInput {
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  fileSizeBytes: number;
  /** SHA-256 hex of the original bytes; the server recomputes and compares (rule 7). */
  sha256: string;
}
