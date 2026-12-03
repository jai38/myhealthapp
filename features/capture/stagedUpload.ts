// S-RX-02 Continue: build the reading copy, send the untouched originals and the copy, then run
// the exact-copy check (Phase 8 C1; draft API in backend issue #15).
//
//   - The clientUploadId is kept across retries, so a retry or a double tap never makes a
//     second staged upload (RX-MAT-20).
//   - Stop cancels and asks the server to remove everything already sent.
//   - Nothing here logs: no file names, sizes or bytes (rule 8).
import type { RecordsApi } from '../../services/records/records-service';
import type { StagedPageInput, StagedUpload } from '../../services/records/records-types';
import { editsFor, type Selection } from './captureModel';

export interface UploadDeps {
  readBytes: (uri: string) => Promise<Uint8Array>;
  sha256: (bytes: Uint8Array) => Promise<string>;
  /** The edited pages joined into one PDF (rotation applied). A PDF original is sent as it is. */
  buildReadingCopy: (edited: Selection) => Promise<Uint8Array>;
  put: (url: string, bytes: Uint8Array, mimeType: string) => Promise<void>;
}

export class UploadStopped extends Error {
  constructor() {
    super('stopped');
    this.name = 'UploadStopped';
  }
}

export interface UploadRun {
  clientUploadId: string;
  original: Selection;
  edited: Selection;
  api: RecordsApi;
  deps: UploadDeps;
  /** Pages sent so far, of the total (originals plus the reading copy). */
  onProgress: (sent: number, total: number) => void;
  /** Becomes true when the person stops. */
  stopped: () => boolean;
}

/** Returns the staged upload, or throws UploadStopped (nothing kept) or the network error (retry). */
export async function runStagedUpload(run: UploadRun): Promise<StagedUpload> {
  const { api, deps } = run;
  const check = () => {
    if (run.stopped()) throw new UploadStopped();
  };

  const originals = await Promise.all(run.original.pages.map((p) => deps.readBytes(p.uri)));
  check();
  const readingCopy = await deps.buildReadingCopy(run.edited);
  check();

  const describe = async (bytes: Uint8Array, mimeType: StagedPageInput['mimeType']): Promise<StagedPageInput> => ({
    mimeType,
    fileSizeBytes: bytes.byteLength,
    sha256: await deps.sha256(bytes),
  });
  const originalInputs = await Promise.all(originals.map((b, i) => describe(b, run.original.pages[i]!.mimeType)));
  const copyInput = await describe(readingCopy, 'application/pdf');
  check();

  const intent = await api.startStagedUpload(run.clientUploadId, originalInputs, copyInput);
  const total = originals.length + 1;
  let sent = 0;
  run.onProgress(sent, total);
  try {
    for (const page of intent.pages) {
      check();
      const bytes = originals[page.index];
      if (!bytes) continue;
      await deps.put(page.uploadSignedUrl, bytes, originalInputs[page.index]!.mimeType);
      run.onProgress(++sent, total);
    }
    check();
    await deps.put(intent.readingCopyUploadUrl, readingCopy, 'application/pdf');
    run.onProgress(++sent, total);
    check();
    return await api.completeStagedUpload(intent.stagedUploadId, editsFor(run.original, run.edited));
  } catch (error) {
    if (error instanceof UploadStopped) {
      // Stop removes anything already sent (S-RX-02 §4).
      await api.cancelStagedUpload(intent.stagedUploadId).catch(() => {});
    }
    throw error;
  }
}

/** A UUID v4 for the upload's identity. */
export function newClientUploadId(random: () => number = Math.random): string {
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${((Math.floor(random() * 4) + 8).toString(16))}${hex(3)}-${hex(12)}`;
}
