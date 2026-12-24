// S-RX-01 Continue: upload each page (intent, PUT, confirm with a SHA-256 checksum), then create
// the record from the confirmed documents in page order (api.md, "Documents" and "Health
// records"). Nothing here logs: no file names, sizes, bytes or ids (rule 8). The phone sends
// generic file names, never the picked file's own name, and never a patient id.
import { ApiError } from '../../services/api/client';
import { currentScopeKey } from '../../services/profile/scope';
import type { DuplicateOf, HealthRecordDetail, HealthRecordsApi, UploadMimeType } from '../../services/records/health-records-service';
import type { CapturedPage } from './captureModel';

export interface UploadDeps {
  readBytes: (uri: string) => Promise<Uint8Array>;
  sha256: (bytes: Uint8Array) => Promise<string>;
  /** PUT the bytes. `headers` are the intent's `uploadHeaders`, sent exactly; absent on an older server (Content-Type only). */
  put: (url: string, bytes: Uint8Array, mimeType: string, headers?: Record<string, string>) => Promise<void>;
}

/** The server said no (a page failed its checks, or the record's rules): trying the same pages again won't help. */
export class UploadRejected extends Error {
  constructor() {
    super('rejected');
    this.name = 'UploadRejected';
  }
}

/** Storage refused the PUT with 412: that link was already used. A new try asks for a new link. */
export class UploadAlreadyDone extends Error {
  constructor() {
    super('already uploaded');
    this.name = 'UploadAlreadyDone';
  }
}

/** A failed PUT to storage, with its HTTP status (no URL, no body: rule 8). */
export class UploadPutError extends Error {
  constructor(readonly status: number) {
    super(`upload ${status}`);
    this.name = 'UploadPutError';
  }
}

/** The headers for the PUT: exactly the server's `uploadHeaders` when present, else just Content-Type. */
export function putHeaders(mimeType: string, uploadHeaders?: Record<string, string>): Record<string, string> {
  return uploadHeaders && Object.keys(uploadHeaders).length > 0 ? { ...uploadHeaders } : { 'Content-Type': mimeType };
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
  /** False: "Save without AI reading". */
  read?: boolean;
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
  // One upload names one profile (T3-03): a switch or a sign-out half way ends the run before the next request.
  const scope = currentScopeKey();
  const stopIfDone = () => {
    if (run.isStopped?.() || currentScopeKey() !== scope) throw new UploadStopped();
  };
  try {
    for (const [index, page] of pages.entries()) {
      if (confirmed.has(page.key)) continue;
      stopIfDone();
      const bytes = await deps.readBytes(page.uri);
      const checksum = await deps.sha256(bytes);
      stopIfDone();
      const intent = await api.uploadIntent({ filename: genericFileName(page, index), mimeType: page.mimeType, fileSizeBytes: bytes.byteLength });
      try {
        await deps.put(intent.uploadSignedUrl, bytes, page.mimeType, intent.uploadHeaders);
      } catch (putError) {
        if (putError instanceof UploadPutError && putError.status === 412) throw new UploadAlreadyDone();
        throw putError;
      }
      stopIfDone();
      const { id, duplicateOf } = await api.confirmUpload({ storageKey: intent.storageKey, mimeType: page.mimeType, clientChecksum: checksum });
      confirmed.set(page.key, id);
      if (duplicateOf) run.onDuplicate?.(duplicateOf);
      run.onProgress(confirmed.size, pages.length);
    }
    stopIfDone();
    const ids = pages.map((p) => confirmed.get(p.key)!);
    return await (run.read === false ? api.createRecord(ids, { read: false }) : api.createRecord(ids));
  } catch (error) {
    if (error instanceof ApiError) {
      // An upload already used (or lost) can't be reused: start the pages over on the next try.
      if (error.statusCode === 409 || error.statusCode === 404) confirmed.clear();
      if (error.statusCode === 400 && (REJECTION_CODES.has(error.code) || error.code === 'BAD_REQUEST')) throw new UploadRejected();
    }
    throw error;
  }
}
