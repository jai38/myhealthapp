// Records library API (Phase 8, draft shapes in the backend from-ui issue). Behind the dev switch
// in services/config/recordsLibrary.ts. Identity comes from the token: no patient id is sent.
// Nothing here logs: titles, issuers, dates and file details never reach a log (rule 8).
import { z } from 'zod';
import { api, ApiError, type ApiClient } from '../api/client';
import {
  DocumentListSchema,
  PageUploadIntentSchema,
  PendingCountSchema,
  RecordDetailSchema,
  RecordsSummarySchema,
  StagedUploadSchema,
  type DocumentList,
  type DocumentQuery,
  type PageEdit,
  type PageUploadIntent,
  type RecordDetail,
  type RecordsSummary,
  type StagedPageInput,
  type StagedUpload,
} from './records-types';

export async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

/** The query string for GET /records/documents. Empty facets are left out. */
export function documentQueryString(query: DocumentQuery): string {
  const parts = [`filter=${query.filter}`, `sort=${query.sort}`];
  if (query.types.length > 0) parts.push(`types=${query.types.join(',')}`);
  const q = query.q?.trim();
  if (q) parts.push(`q=${encodeURIComponent(q)}`);
  return parts.join('&');
}

export interface RecordsApi {
  summary(): Promise<RecordsSummary>;
  documents(query: DocumentQuery): Promise<DocumentList>;
  pendingCount(): Promise<number>;
  record(id: string): Promise<RecordDetail>;
  /** Soft delete; Undo within 5 seconds restores it (R-DOC-02 §8). */
  deleteRecord(id: string): Promise<void>;
  restoreRecord(id: string): Promise<void>;
  /** A short-lived link to one page of the original: 5 minutes (Phase 8 C4; rule 6 caps it at 15). */
  originalUrl(id: string, page: number): Promise<string>;
  /** S-RX-02: one idempotent staged upload per clientUploadId (a retry or double tap makes no second one). */
  /** Phase 8 C1: the untouched originals plus the app-made PDF reading copy. */
  startStagedUpload(clientUploadId: string, originals: StagedPageInput[], readingCopy: StagedPageInput): Promise<PageUploadIntent>;
  completeStagedUpload(stagedUploadId: string, edits: PageEdit[]): Promise<StagedUpload>;
  /** Stop, discard or "View Saved Record": removes everything sent. */
  cancelStagedUpload(stagedUploadId: string): Promise<void>;
}

const enc = encodeURIComponent;

export function createRecordsApi(client: ApiClient = api): RecordsApi {
  return {
    summary: () => data(client.get('/records/summary'), RecordsSummarySchema),
    documents: (query) => data(client.get(`/records/documents?${documentQueryString(query)}`), DocumentListSchema),
    async pendingCount() {
      return (await data(client.get('/records/pending-count'), PendingCountSchema)).count;
    },
    record: (id) => data(client.get(`/records/documents/${enc(id)}`), RecordDetailSchema),
    async deleteRecord(id) {
      await client.delete(`/records/documents/${enc(id)}`);
    },
    async restoreRecord(id) {
      await client.post(`/records/documents/${enc(id)}/restore`, {});
    },
    async originalUrl(id, page) {
      const r = await data(
        client.get(`/records/documents/${enc(id)}/original?page=${page}`),
        z.object({ signedUrl: z.string().min(1), expiresInSeconds: z.number().int().positive().max(300) }),
      );
      return r.signedUrl;
    },
    startStagedUpload: (clientUploadId, originals, readingCopy) =>
      data(client.post('/records/staged-uploads', { clientUploadId, originals, readingCopy }), PageUploadIntentSchema),
    completeStagedUpload: (id, edits) =>
      data(client.post(`/records/staged-uploads/${enc(id)}/complete`, { edits }), StagedUploadSchema),
    async cancelStagedUpload(id) {
      await client.delete(`/records/staged-uploads/${enc(id)}`);
    },
  };
}

export const recordsApi = createRecordsApi();
