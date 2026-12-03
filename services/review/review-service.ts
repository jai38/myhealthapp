// Phase 9 review API (S-RX-03 to S-RX-05). Draft shapes in the backend from-ui issue, behind the
// record-review dev switch (services/config/recordReview.ts). Identity comes from the token: no
// patient id is sent (rule 3). Nothing here logs: medicine names and values never reach a log (rule 8).
import { api, type ApiClient } from '../api/client';
import { data } from '../records/records-service';
import {
  ConfirmResultSchema,
  ReadingSchema,
  ReconcileSchema,
  SaveResultSchema,
  TranscriptionSchema,
  VerifyReminderSchema,
  type ConfirmOperation,
  type ConfirmResult,
  type Reading,
  type Reconcile,
  type SaveRequest,
  type SaveResult,
  type Transcription,
  type VerifyReminder,
} from './review-types';
import type { DocumentCategory } from '../records/records-types';

export interface ReviewApi {
  /** S-RX-03 3A: polled until READY or FAILED. */
  reading(stagedUploadId: string): Promise<Reading>;
  retryReading(stagedUploadId: string): Promise<void>;
  /** 3C for the confirmed type. A type other than the one read returns basic details only (CLR-06). */
  transcription(stagedUploadId: string, category: DocumentCategory): Promise<Transcription>;
  /** The record commit. Idempotent on clientSaveId; creates no medicine, reminder or task. */
  save(stagedUploadId: string, request: SaveRequest): Promise<SaveResult>;
  /** S-RX-04: matched again against the person's current medicines on every open. */
  reconcile(documentId: string): Promise<Reconcile>;
  /** 4D: one result per operation; a retry sends only the failed keys again. */
  confirm(documentId: string, operations: ConfirmOperation[]): Promise<ConfirmResult>;
  /** S-RX-05: one optional reminder per record, updated in place. */
  setVerifyReminder(documentId: string, remindAt: string): Promise<VerifyReminder>;
  removeVerifyReminder(documentId: string): Promise<void>;
}

const enc = encodeURIComponent;

export function createReviewApi(client: ApiClient = api): ReviewApi {
  return {
    reading: (id) => data(client.get(`/records/staged-uploads/${enc(id)}/reading`), ReadingSchema),
    async retryReading(id) {
      await client.post(`/records/staged-uploads/${enc(id)}/reading/retry`, {});
    },
    transcription: (id, category) =>
      data(client.get(`/records/staged-uploads/${enc(id)}/transcription?category=${category}`), TranscriptionSchema),
    save: (id, request) => data(client.post(`/records/staged-uploads/${enc(id)}/save`, request), SaveResultSchema),
    reconcile: (id) => data(client.get(`/records/documents/${enc(id)}/reconcile`), ReconcileSchema),
    confirm: (id, operations) => data(client.post(`/records/documents/${enc(id)}/reconcile/confirm`, { operations }), ConfirmResultSchema),
    setVerifyReminder: (id, remindAt) =>
      data(client.put(`/records/documents/${enc(id)}/verify-reminder`, { remindAt }), VerifyReminderSchema),
    async removeVerifyReminder(id) {
      await client.delete(`/records/documents/${enc(id)}/verify-reminder`);
    },
  };
}

export const reviewApi = createReviewApi();
