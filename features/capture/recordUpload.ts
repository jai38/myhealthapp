// S-RX-01 Continue: upload each page (intent, PUT, confirm with a SHA-256 checksum), then create
// the record from the confirmed documents in page order (api.md, "Documents" and "Health
// records"). Nothing here logs: no file names, sizes, bytes or ids (rule 8). The phone sends
// generic file names, never the picked file's own name, and never a patient id.
import { ApiError } from '../../services/api/client';
import type { DuplicateOf, HealthRecordDetail, HealthRecordsApi, UploadMimeType } from '../../services/records/health-records-service';
import type { CapturedPage } from './captureModel';

export interface UploadDeps {
  readBytes: (uri: string) => Promise<Uint8Array>;
  sha256: (bytes: Uint8Array) => Promise<string>;
  put: (url: string, bytes: Uint8Array, mimeType: string) => Promise<void>;
}

/** The server said no (a page failed its checks, or the record's rules): trying the same pages again won't help. */
export class UploadRejected extends Error {
  constructor() {
    super('rejected');
    this.name = 'UploadRejected';
  }
}

/** The person tapped Stop (S-RX-02 §4): nothing more is sent. Pages already confirmed stay in `confirmed` for a later Continue. */
export class UploadStopped extends Error {
  constructor() {
    super('stopped');
    this.name = 'UploadStopped';
  }
}

/** The three upload steps and the record they make: all this flow ever calls. */
export type UploadApi = Pick<HealthRecordsApi, 'uploadIntent' | 'confirmUpload' | 'createRecord'>;

export interface RecordUploadRun {
  pages: readonly CapturedPage[];
  api: UploadApi;
  deps: UploadDeps;
  /** Page key to confirmed document id. Kept by the caller so Try Again only redoes what's left. */
  confirmed: Map<string, string>;
  /** Pages confirmed so far, of the total. */
  onProgress: (done: number, total: number) => void;
  /** A page was an exact copy of a record the person already saved (S-RX-02 section 7). Called at most once per page. */
  onDuplicate?: (duplicate: DuplicateOf) => void;
  /** Checked between steps; true ends the run with UploadStopped. */
  isStopped?: () => boolean;
}

const EXTENSION: Record<UploadMimeType, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

export const genericFileName = (page: CapturedPage, index: number): string =>
  page.mimeType === 'application/pdf' ? 'record.pdf' : `page-${index + 1}.${EXTENSION[page.mimeType]}`;

const REJECTION_CODES = new Set(['TOO_MANY_PAGES', 'MIXED_PAGE_TYPES', 'TOO_MANY_PDFS', 'UNSUPPORTED_FILE_TYPE', 'VALIDATION_ERROR']);

/** Returns the new record, throws UploadRejected (don't retry as is) or the network error (retry). */
export async function runRecordUpload(run: RecordUploadRun): Promise<HealthRecordDetail> {
  const { api, deps, pages, confirmed } = run;
  run.onProgress(pages.filter((p) => confirmed.has(p.key)).length, pages.length);
  try {
    for (const [index, page] of pages.entries()) {
      if (confirmed.has(page.key)) continue;
      if (run.isStopped?.()) throw new UploadStopped();
      const bytes = await deps.readBytes(page.uri);
      const checksum = await deps.sha256(bytes);
      const intent = await api.uploadIntent({ filename: genericFileName(page, index), mimeType: page.mimeType, fileSizeBytes: bytes.byteLength });
      await deps.put(intent.uploadSignedUrl, bytes, page.mimeType);
      const { id, duplicateOf } = await api.confirmUpload({ storageKey: intent.storageKey, mimeType: page.mimeType, clientChecksum: checksum });
      confirmed.set(page.key, id);
      if (duplicateOf) run.onDuplicate?.(duplicateOf);
      run.onProgress(confirmed.size, pages.length);
    }
    if (run.isStopped?.()) throw new UploadStopped();
    return await api.createRecord(pages.map((p) => confirmed.get(p.key)!));
  } catch (error) {
    if (error instanceof ApiError) {
      // An upload already used (or lost) can't be reused: start the pages over on the next try.
      if (error.statusCode === 409 || error.statusCode === 404) confirmed.clear();
      if (error.statusCode === 400 && (REJECTION_CODES.has(error.code) || error.code === 'BAD_REQUEST')) throw new UploadRejected();
    }
    throw error;
  }
}
