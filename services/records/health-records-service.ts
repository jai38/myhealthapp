// Plan v2 Phase 4: documents upload (three steps) and health records (api.md, "Documents" and
// "Health records"). Identity comes from the token: no patient id is ever sent. Nothing here logs
// file names, sizes, titles or bytes (rule 8).
import { PROFILE_HEADER } from '../profile/acting-profile';
import { z } from 'zod';
import { api, ApiError, type ApiClient } from '../api/client';
import { cancelLocalCheckReminder } from '../reminders/checkReminder';
import {
  DocumentTypeSchema,
  LookAlikeSchema,
  ProgressSchema,
  ReadingItemSchema,
  ReadingSchema,
  ReadingSummarySchema,
  VerificationStatusSchema,
  type DocumentType,
  type FieldEdits,
  type GroupConfirmResult,
  type ItemChange,
  type LookAlike,
  type Reading,
  type SaveBody,
  type SplitSegment,
} from './reading-types';

export const UPLOAD_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export type UploadMimeType = (typeof UPLOAD_MIME_TYPES)[number];

const UploadIntentSchema = z.object({
  storageKey: z.string().min(1),
  uploadSignedUrl: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
  /** M2: the headers the signed URL signs (Content-Type, If-None-Match: *). Absent on an older server. */
  uploadHeaders: z.record(z.string(), z.string()).optional().catch(undefined),
});
export type UploadIntent = z.infer<typeof UploadIntentSchema>;

/** S-RX-02 section 7: this person already saved a record holding a page with the same bytes. Optional; nothing is blocked. */
export const DuplicateOfSchema = z.object({
  recordId: z.string().min(1),
  title: z.string(),
  documentType: DocumentTypeSchema.nullable().catch(null),
  documentDate: z.string().nullable(),
  savedAt: z.string(),
  pageCount: z.number().int().nonnegative(),
});
export type DuplicateOf = z.infer<typeof DuplicateOfSchema>;

/** The document a confirmed upload became, and the exact-copy answer when there is one. */
const ConfirmedDocumentSchema = z.object({ id: z.string().min(1), duplicateOf: DuplicateOfSchema.optional().catch(undefined) });
export interface ConfirmedUpload {
  id: string;
  duplicateOf?: DuplicateOf;
}

export const RECORD_LINK_RELATIONS = ['previous_version', 'newer_version', 'split_from', 'split_into', 'same_condition', 'same_medicine'] as const;
export type RecordLinkRelation = (typeof RECORD_LINK_RELATIONS)[number];

/** GET /records/:id/links: one saved record of the person's own, and how it relates to this one. */
export const RecordLinkSchema = z.object({
  recordId: z.string().min(1),
  title: z.string(),
  documentType: DocumentTypeSchema.nullable().catch(null),
  documentDate: z.string().nullable().catch(null),
  relation: z.enum(RECORD_LINK_RELATIONS),
});
export type RecordLink = z.infer<typeof RecordLinkSchema>;

export const RecordPageSchema = z.object({
  id: z.string().min(1),
  position: z.number().int().positive(),
  mimeType: z.string(),
  fileSizeBytes: z.number().int().nonnegative(),
  imageWidth: z.number().nullable(),
  imageHeight: z.number().nullable(),
  pdfPageCount: z.number().nullable(),
  /** Only on a record made by splitting a PDF: the pages of the PDF this record covers. */
  pdfPageFrom: z.number().optional(),
  pdfPageTo: z.number().optional(),
});
export type RecordPage = z.infer<typeof RecordPageSchema>;

export const HealthRecordSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  titleIsDefault: z.boolean(),
  /** Who uploaded it and who last checked it (B3). Shown as "Added by Asha" / "Checked by Asha" when it was not you. */
  addedBy: z.object({ name: z.string(), isYou: z.boolean(), isProfileOwner: z.boolean() }).nullish(),
  checkedBy: z.object({ name: z.string(), isYou: z.boolean(), isProfileOwner: z.boolean() }).nullish(),
  /** The same as readingStatus, upper case, for older clients. */
  status: z.string().optional(),
  /** not_read: never read (made before Phase 5, AI reading off, or saved without AI reading). */
  readingStatus: z.enum(['not_read', 'reading', 'read', 'failed']).default('not_read'),
  /** Computed on the server (RX-VER-01); the app never works it out. */
  verificationStatus: VerificationStatusSchema.default('unverified'),
  /** The type the person confirmed; null until then. */
  documentType: DocumentTypeSchema.nullable().default(null),
  typeConfirmed: z.boolean().default(false),
  /** False until POST /records/:id/save succeeds. */
  saved: z.boolean().default(false),
  savedAt: z.string().optional(),
  /** Genetic reports are private by default (CLR-08). The list shows "Restricted record" and no date. */
  isRestricted: z.boolean().default(false),
  previousVersionId: z.string().optional(),
  documentDate: z.string().nullable().default(null),
  /** Not in the contract yet (ui-needs): "3 of 4 checked" on a list row. Shown when the server sends it. */
  progress: ProgressSchema.nullish(),
  /** The lab, centre, hospital or doctor from the details card, once the person checked it (api.md Record). null on a restricted record in a list. */
  provider: z.string().nullish(),
  /** Row line 2 extra (api.md "Record rows"): counted from kept items only. null when there is none. */
  rowExtra: z
    .union([
      z.object({ kind: z.enum(['medicines', 'results', 'doses']), count: z.number().int().nonnegative() }),
      z.object({ kind: z.literal('bill_total'), amount: z.string() }),
    ])
    .nullish()
    .catch(null),
  fileType: z.enum(['IMAGES', 'PDF']),
  pageCount: z.number().int().nonnegative(),
  /** Phase 8 D13: the person's optional "finish checking" reminder, an ISO instant. Absent or null: none. */
  checkReminderAt: z.string().nullish(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type HealthRecord = z.infer<typeof HealthRecordSchema>;

export const HealthRecordDetailSchema = HealthRecordSchema.extend({ pages: z.array(RecordPageSchema) });
export type HealthRecordDetail = z.infer<typeof HealthRecordDetailSchema>;

const SaveResultSchema = z.union([
  z.object({
    saved: z.literal(true),
    record: HealthRecordDetailSchema,
    summary: z.object({ total: z.number(), checked: z.number(), needAttention: z.number() }).optional(),
  }),
  z.object({
    saved: z.literal(false),
    reason: z.literal('needs_decision'),
    nameMismatch: z.boolean().default(false),
    nameOnDocument: z.string().nullable().default(null),
    lookAlikes: z.array(LookAlikeSchema).default([]),
  }),
  z.object({ saved: z.literal(false), reason: z.literal('opened_saved'), openRecordId: z.string() }),
]);

/** What POST /records/:id/save answers (D1, D8, D10). */
export type SaveResult =
  | { saved: true; record: HealthRecordDetail; summary?: { total: number; checked: number; needAttention: number } }
  | { saved: false; reason: 'needs_decision'; nameMismatch: boolean; nameOnDocument: string | null; lookAlikes: LookAlike[] }
  | { saved: false; reason: 'opened_saved'; openRecordId: string };

export const PageSignedUrlSchema = z.object({
  signedUrl: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
  mimeType: z.string(),
});
export type PageSignedUrl = z.infer<typeof PageSignedUrlSchema>;

/** An item change answers `{ data: item, reading: { verificationStatus, progress } }`. */
async function itemChange(reply: Promise<unknown>): Promise<ItemChange> {
  const parsed = z.object({ data: ReadingItemSchema, reading: ReadingSummarySchema, recordUpdatedAt: z.string().optional() }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return { item: parsed.data.data, reading: parsed.data.reading, ...(parsed.data.recordUpdatedAt ? { recordUpdatedAt: parsed.data.recordUpdatedAt } : {}) };
}

async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

/** One page of GET /records: newest added first. `nextCursor` is null on the last page. */
export interface HealthRecordPage {
  records: HealthRecord[];
  nextCursor: string | null;
}

/** The most one page may hold (api.md, "GET /records paging"). */
export const RECORDS_PAGE_SIZE = 100;

export interface HealthRecordsApi {
  /** POST /documents/upload-intent */
  uploadIntent(file: { filename: string; mimeType: UploadMimeType; fileSizeBytes: number }): Promise<UploadIntent>;
  /** POST /documents/confirm-upload with the SHA-256 the phone computed. Returns the document id, and `duplicateOf` when the person already saved these bytes. */
  confirmUpload(input: { storageKey: string; mimeType: UploadMimeType; clientChecksum: string }): Promise<ConfirmedUpload>;
  /** POST /records: the confirmed documents in page order. `read: false` saves them without AI reading. */
  createRecord(documentIds: string[], opts?: { read?: boolean }): Promise<HealthRecordDetail>;
  /** GET /records/:id/links: the person's own records linked to this one. A 404 or any failure is an empty list: the section just hides. */
  getRecordLinks(id: string): Promise<RecordLink[]>;
  /** GET /records: newest first, without pages. Deleted records are left out. `pending` is Records to Review. */
  listRecords(opts?: { pending?: boolean }): Promise<HealthRecord[]>;
  /** GET /records?limit=&cursor= (T3-25). A server without paging answers every record and no cursor. */
  listRecordsPage(opts?: { cursor?: string | null }): Promise<HealthRecordPage>;
  /** GET /records/:id */
  getRecord(id: string): Promise<HealthRecordDetail>;
  /** PATCH /records/:id: the title, trimmed, 1 to 100 characters. */
  renameRecord(id: string, title: string, ifMatch?: string | null): Promise<HealthRecordDetail>;
  /** DELETE /records/:id: a soft delete (D3). There is no restore route. */
  /** `profileId` binds the delete to the profile the record was on, whichever is current when it is sent (T3-14). */
  deleteRecord(id: string, profileId?: string): Promise<void>;
  /** GET /records/:id/pages/:pageId/signed-url: lasts 15 minutes at most; ask again when it ends. */
  pageSignedUrl(id: string, pageId: string, purpose?: 'view' | 'share' | 'save'): Promise<PageSignedUrl>;
  /** GET /records/:id/pages/:pageId/render?page=N: one page of a PDF as a PNG (at most 1400 px), link of 900 s or less. 503 RENDER_UNAVAILABLE when it can't be drawn. */
  pageRenderUrl(id: string, pageId: string, page: number): Promise<PageSignedUrl>;

  // ---- Phase 5: reading (api.md, "Health records") ----------------------------------------------
  /** GET /records/:id/reading: null for a record made before Phase 5. Poll while it is reading. */
  getReading(id: string): Promise<Reading | null>;
  /** POST /records/:id/read (Try Again). 409 READING_HAS_CHECKED_ITEMS unless `discardChecked`. */
  readAgain(id: string, opts?: { discardChecked?: boolean }): Promise<Reading>;
  /** POST /records/:id/type: confirms or changes the type. Nothing else ever confirms it. */
  confirmType(id: string, type: DocumentType, opts?: { removeRestriction?: boolean }): Promise<Reading>;
  /** POST /records/:id/split: "Save as 2 Records". The original upload stays whole. */
  splitRecord(id: string, segments: SplitSegment[]): Promise<HealthRecordDetail[]>;
  /** PATCH .../items/:itemId. Editing does not confirm. */
  editItem(id: string, itemId: string, fields: FieldEdits, ifMatch?: string | null): Promise<ItemChange>;
  /** POST .../items/:itemId/confirm, with edits applied first. */
  confirmItem(id: string, itemId: string, fields?: FieldEdits, ifMatch?: string | null): Promise<ItemChange>;
  /** POST .../items/:itemId/unable: marks the fields (or only the item) Unable to Verify. */
  unableItem(id: string, itemId: string, fields?: string[], ifMatch?: string | null): Promise<ItemChange>;
  /** POST .../items/:itemId/remove: "Remove from this record"; the original is untouched. */
  removeItem(id: string, itemId: string, ifMatch?: string | null): Promise<ItemChange>;
  /** POST .../items/:itemId/restore: Undo of remove. */
  restoreItem(id: string, itemId: string, ifMatch?: string | null): Promise<ItemChange>;
  /** POST /records/:id/restore: Undo of "Open Saved Record", for 10 minutes (404 after). */
  restoreRecord(id: string): Promise<void>;
  /** POST .../items: "Add an item we missed". */
  addItem(id: string, input: { group: string; kind: string; fields: Record<string, string>; sourcePage?: number; section?: string }, ifMatch?: string | null): Promise<ItemChange>;
  /** POST .../groups/:group/confirm: Confirm Details (and the other confirm-all groups). */
  confirmGroup(id: string, group: string, ifMatch?: string | null): Promise<GroupConfirmResult>;
  /** POST .../groups/:group/confirm with a decision for an empty section. */
  decideSection(id: string, group: string, decision: 'none' | 'unable', ifMatch?: string | null, kind?: string): Promise<{ group: string; found: string; decision: 'none' | 'unable' | null; recordUpdatedAt?: string; reading: { verificationStatus: z.infer<typeof VerificationStatusSchema>; progress: z.infer<typeof ProgressSchema> } }>;
  /** POST /records/:id/save: the record commit. Idempotent. */
  saveRecord(id: string, body?: SaveBody): Promise<SaveResult>;
  /** POST /records/:id/not-mine: Sheet M's "Not Mine". Soft-deletes the record. */
  notMine(id: string): Promise<void>;
}

const recordPath = (id: string) => encodeURIComponent(id);

export function createHealthRecordsApi(client: ApiClient = api): HealthRecordsApi {
  return {
    uploadIntent: (file) => data(client.post('/documents/upload-intent', file), UploadIntentSchema),
    async confirmUpload(input) {
      const confirmed = await data(client.post('/documents/confirm-upload', input), ConfirmedDocumentSchema);
      return confirmed.duplicateOf ? { id: confirmed.id, duplicateOf: confirmed.duplicateOf } : { id: confirmed.id };
    },
    // `read` is sent only when false: an API without it answers 400 to the field.
    createRecord: (documentIds, opts) => data(client.post('/records', opts?.read === false ? { documentIds, read: false } : { documentIds }), HealthRecordDetailSchema),
    async getRecordLinks(id) {
      try {
        // A link with a relation this app doesn't know is left out, not shown wrongly.
        const raw = await data(client.get(`/records/${encodeURIComponent(id)}/links`), z.array(z.unknown()));
        return raw.flatMap((x) => {
          const link = RecordLinkSchema.safeParse(x);
          return link.success ? [link.data] : [];
        });
      } catch (e) {
        if (e instanceof ApiError && e.statusCode === 404) return [];
        throw e;
      }
    },
    listRecords: (opts) => data(client.get(opts?.pending ? '/records?pending=true' : '/records'), z.array(HealthRecordSchema)),
    async listRecordsPage(opts) {
      const cursor = opts?.cursor ? `&cursor=${encodeURIComponent(opts.cursor)}` : '';
      const reply = z
        .object({ data: z.array(HealthRecordSchema), nextCursor: z.string().nullish() })
        .safeParse(await client.get(`/records?limit=${RECORDS_PAGE_SIZE}${cursor}`));
      if (!reply.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
      return { records: reply.data.data, nextCursor: reply.data.nextCursor ?? null };
    },
    async getRecord(id) {
      const record = await data(client.get(`/records/${encodeURIComponent(id)}`), HealthRecordDetailSchema);
      // D13: a fully checked record needs no reminder (the server clears its copy by itself).
      if (record.verificationStatus === 'verified') void cancelLocalCheckReminder(id);
      return record;
    },
    renameRecord: (id, title, ifMatch) => data(client.patch(`/records/${encodeURIComponent(id)}`, { title }, undefined, ifMatch), HealthRecordDetailSchema),
    async deleteRecord(id, profileId) {
      const path = `/records/${encodeURIComponent(id)}`;
      if (profileId) await client.request(path, { method: 'DELETE', headers: { [PROFILE_HEADER]: profileId } });
      else await client.delete(path);
      void cancelLocalCheckReminder(id);
    },
    // The purpose is always sent: a View-only manager is refused `share` and `save` (403 VIEW_ONLY).
    pageSignedUrl: (id, pageId, purpose = 'view') =>
      data(client.get(`/records/${encodeURIComponent(id)}/pages/${encodeURIComponent(pageId)}/signed-url?purpose=${purpose}`), PageSignedUrlSchema),
    pageRenderUrl: (id, pageId, page) =>
      data(client.get(`/records/${encodeURIComponent(id)}/pages/${encodeURIComponent(pageId)}/render?page=${Math.max(1, Math.floor(page))}`), PageSignedUrlSchema),

    getReading: (id) => data(client.get(`/records/${recordPath(id)}/reading`), ReadingSchema.nullable()),
    readAgain: (id, opts) => data(client.post(`/records/${recordPath(id)}/read`, opts?.discardChecked ? { discardChecked: true } : undefined), ReadingSchema),
    confirmType: (id, type, opts) =>
      data(client.post(`/records/${recordPath(id)}/type`, opts?.removeRestriction ? { type, removeRestriction: true } : { type }), ReadingSchema),
    async splitRecord(id, segments) {
      const out = await data(client.post(`/records/${recordPath(id)}/split`, { segments }), z.object({ records: z.array(HealthRecordDetailSchema) }));
      return out.records;
    },
    editItem: (id, itemId, fields, ifMatch) => itemChange(client.patch(`/records/${recordPath(id)}/reading/items/${encodeURIComponent(itemId)}`, { fields }, undefined, ifMatch)),
    confirmItem: (id, itemId, fields, ifMatch) =>
      itemChange(client.post(`/records/${recordPath(id)}/reading/items/${encodeURIComponent(itemId)}/confirm`, fields && Object.keys(fields).length > 0 ? { fields } : undefined, undefined, ifMatch)),
    unableItem: (id, itemId, fields, ifMatch) =>
      itemChange(client.post(`/records/${recordPath(id)}/reading/items/${encodeURIComponent(itemId)}/unable`, fields && fields.length > 0 ? { fields } : undefined, undefined, ifMatch)),
    removeItem: (id, itemId, ifMatch) => itemChange(client.post(`/records/${recordPath(id)}/reading/items/${encodeURIComponent(itemId)}/remove`, undefined, undefined, ifMatch)),
    async restoreRecord(id) {
      await client.post(`/records/${recordPath(id)}/restore`);
    },
    restoreItem: (id, itemId, ifMatch) => itemChange(client.post(`/records/${recordPath(id)}/reading/items/${encodeURIComponent(itemId)}/restore`, undefined, undefined, ifMatch)),
    addItem: (id, input, ifMatch) => itemChange(client.post(`/records/${recordPath(id)}/reading/items`, input, undefined, ifMatch)),
    async confirmGroup(id, group, ifMatch) {
      const reply = z
        .object({
          data: z.object({ confirmedItemIds: z.array(z.string()), skippedItemIds: z.array(z.string()), recordUpdatedAt: z.string().optional() }),
          reading: ReadingSummarySchema,
        })
        .safeParse(await client.post(`/records/${recordPath(id)}/reading/groups/${encodeURIComponent(group)}/confirm`, undefined, undefined, ifMatch));
      if (!reply.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
      return { ...reply.data.data, reading: reply.data.reading };
    },
    async decideSection(id, group, decision, ifMatch, kind) {
      const reply = z
        .object({
          data: z.object({ group: z.string(), found: z.string(), decision: z.enum(['none', 'unable']).nullable(), recordUpdatedAt: z.string().optional() }),
          reading: ReadingSummarySchema,
        })
        .safeParse(await client.post(`/records/${recordPath(id)}/reading/groups/${encodeURIComponent(group)}/confirm`, kind ? { decision, kind } : { decision }, undefined, ifMatch));
      if (!reply.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
      return { ...reply.data.data, reading: reply.data.reading };
    },
    saveRecord: (id, body) => data(client.post(`/records/${recordPath(id)}/save`, body && Object.keys(body).length > 0 ? body : undefined), SaveResultSchema) as Promise<SaveResult>,
    async notMine(id) {
      await client.post(`/records/${recordPath(id)}/not-mine`);
    },
  };
}

export const healthRecordsApi = createHealthRecordsApi();
