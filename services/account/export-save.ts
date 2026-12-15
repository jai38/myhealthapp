// Save my data file (PR-01 §5.1, ED-01 §5, Phase 10 T12). The order is fixed: free space first (before any byte is
// written), then a fresh signed link, then the download into the cache, then the phone's own Save / Share sheet, and
// last the temporary file is deleted, in `finally`, whatever happened. The link lives in one local variable of one
// call: it is never stored, cached, logged or returned (rule 6). Nothing here names a file's contents or logs.
import { PhoneAuthError } from '../auth/phone-auth-client';
import { MIN_FREE_BYTES, downloadSpaceCheck, isOutOfSpaceError } from '../storage/free-space';

export type SaveResult =
  | { kind: 'saved' }
  /** Shown before any byte is written, or when a write ran out of room. `neededBytes` is the file's size. */
  | { kind: 'noSpace'; neededBytes: number }
  | { kind: 'expired' }
  | { kind: 'notReady' }
  | { kind: 'failed' };

export interface SaveDeps {
  /** The phone's free space, or null when it will not say (never blocks). */
  freeBytes: () => Promise<number | null>;
  /** A fresh signed link for this export. Called once per Save. */
  fetchUrl: (exportId: string) => Promise<string>;
  /** Where the file goes: a path in the cache directory. */
  targetUri: (fileName: string) => Promise<string>;
  download: (url: string, uri: string) => Promise<void>;
  canShare: () => Promise<boolean>;
  /** The phone's Save / Share sheet. Resolves when it closes. */
  share: (uri: string) => Promise<void>;
  /** Deletes the file if it exists. */
  remove: (uri: string) => Promise<void>;
}

const IST_OFFSET_MS = 5.5 * 3_600_000;

/** "ayoreni-export-2026-12-15.zip", the date in India time (the same name the server's link carries). */
export function exportFileName(nowMs: number): string {
  return `ayoreni-export-${new Date(nowMs + IST_OFFSET_MS).toISOString().slice(0, 10)}.zip`;
}

/**
 * Save one export. `sizeBytes` is the size the server gave (null when it did not): the file plus
 * MIN_FREE_BYTES must fit. Never throws; every outcome is a SaveResult.
 */
export async function saveExport(exportId: string, sizeBytes: number | null | undefined, deps: SaveDeps, nowMs: number): Promise<SaveResult> {
  const fileBytes = typeof sizeBytes === 'number' && Number.isFinite(sizeBytes) && sizeBytes > 0 ? sizeBytes : 0;
  const space = downloadSpaceCheck(await deps.freeBytes().catch(() => null), fileBytes);
  if (!space.ok) return { kind: 'noSpace', neededBytes: fileBytes || MIN_FREE_BYTES };

  let url: string;
  try {
    url = await deps.fetchUrl(exportId);
  } catch (e) {
    if (e instanceof PhoneAuthError && (e.code === 'EXPORT_EXPIRED' || e.status === 410)) return { kind: 'expired' };
    if (e instanceof PhoneAuthError && (e.code === 'EXPORT_NOT_READY' || e.status === 409)) return { kind: 'notReady' };
    return { kind: 'failed' };
  }

  let uri: string | null = null;
  try {
    uri = await deps.targetUri(exportFileName(nowMs));
    await deps.download(url, uri);
    if (!(await deps.canShare())) return { kind: 'failed' };
    await deps.share(uri);
    return { kind: 'saved' };
  } catch (e) {
    return isOutOfSpaceError(e) ? { kind: 'noSpace', neededBytes: fileBytes || MIN_FREE_BYTES } : { kind: 'failed' };
  } finally {
    // After sharing, or after any error: the cache never keeps the person's data. A partial file goes too.
    if (uri) await deps.remove(uri).catch(() => {});
  }
}
