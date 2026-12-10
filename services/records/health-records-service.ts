// Plan v2 Phase 4: documents upload (three steps) and health records (api.md, "Documents" and
// "Health records"). Identity comes from the token: no patient id is ever sent. Nothing here logs
// file names, sizes, titles or bytes (rule 8).
import { z } from 'zod';
import { api, ApiError, type ApiClient } from '../api/client';

export const UPLOAD_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export type UploadMimeType = (typeof UPLOAD_MIME_TYPES)[number];

const UploadIntentSchema = z.object({
  storageKey: z.string().min(1),
  uploadSignedUrl: z.string().min(1),
  expiresInSeconds: z.number().int().positive(),
});
export type UploadIntent = z.infer<typeof UploadIntentSchema>;

/** Only the id is used: the document a confirmed upload became. */
const ConfirmedDocumentSchema = z.object({ id: z.string().min(1) });

export const RecordPageSchema = z.object({
  id: z.string().min(1),
  position: z.number().int().positive(),
  mimeType: z.string(),
  fileSizeBytes: z.number().int().nonnegative(),
  imageWidth: z.number().nullable(),
  imageHeight: z.number().nullable(),
  pdfPageCount: z.number().nullable(),
});
export type RecordPage = z.infer<typeof RecordPageSchema>;

export const HealthRecordSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  titleIsDefault: z.boolean(),
  /** 'NOT_READ' until Phase 5 reads it. */
  status: z.string(),
  documentDate: z.string().nullable(),
  fileType: z.enum(['IMAGES', 'PDF']),
  pageCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type HealthRecord = z.infer<typeof HealthRecordSchema>;

export const HealthRecordDetailSchema = HealthRecordSchema.extend({ pages: z.array(RecordPageSchema) });
export type HealthRecordDetail = z.infer<typeof HealthRecordDetailSchema>;

async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

export interface HealthRecordsApi {
  /** POST /documents/upload-intent */
  uploadIntent(file: { filename: string; mimeType: UploadMimeType; fileSizeBytes: number }): Promise<UploadIntent>;
  /** POST /documents/confirm-upload with the SHA-256 the phone computed. Returns the document id. */
  confirmUpload(input: { storageKey: string; mimeType: UploadMimeType; clientChecksum: string }): Promise<string>;
  /** POST /records: the confirmed documents in page order. */
  createRecord(documentIds: string[]): Promise<HealthRecordDetail>;
  /** GET /records/:id */
  getRecord(id: string): Promise<HealthRecordDetail>;
}

export function createHealthRecordsApi(client: ApiClient = api): HealthRecordsApi {
  return {
    uploadIntent: (file) => data(client.post('/documents/upload-intent', file), UploadIntentSchema),
    async confirmUpload(input) {
      return (await data(client.post('/documents/confirm-upload', input), ConfirmedDocumentSchema)).id;
    },
    createRecord: (documentIds) => data(client.post('/records', { documentIds }), HealthRecordDetailSchema),
    getRecord: (id) => data(client.get(`/records/${encodeURIComponent(id)}`), HealthRecordDetailSchema),
  };
}

export const healthRecordsApi = createHealthRecordsApi();
