// Download my data (PR-01 §5.1, Phase 10 T12): the pure rules. No React, no I/O, no clock reads (the time is a
// parameter). Nothing here holds health data: sizes, dates and a status only.
import { t } from '../../design/strings';
import { consentDate } from '../consent/consentModel';
import type { DataExport } from '../../services/auth/phone-auth-client';
import type { SaveResult } from '../../services/account/export-save';
import type { DownloadNote } from './DownloadDataView';

/** The screen's states (PR-01 §10): none, preparing (queued or building), ready, expired, failed. */
export type DownloadView = 'loading' | 'loadFailed' | 'none' | 'preparing' | 'ready' | 'expired' | 'failed';

/**
 * Where the newest export stands. A `ready` file past its `expiresAt` reads as expired even before the server's own
 * clock-out job has flipped the row, so Save is never offered for a link the server would refuse (410).
 */
export function viewOf(latest: Pick<DataExport, 'status' | 'expiresAt'> | null, nowMs: number): Exclude<DownloadView, 'loading' | 'loadFailed'> {
  if (!latest) return 'none';
  switch (latest.status) {
    case 'queued':
    case 'building':
      return 'preparing';
    case 'ready': {
      const end = latest.expiresAt ? new Date(latest.expiresAt).getTime() : NaN;
      return Number.isFinite(end) && end <= nowMs ? 'expired' : 'ready';
    }
    case 'expired':
      return 'expired';
    case 'failed':
      return 'failed';
  }
}

/** "180 MB", or "1.2 GB" from 1 GB up. Rounded up, so it never promises less than the file. */
export function sizeText(bytes: number): string {
  const mb = 1024 * 1024;
  if (bytes >= 1024 * mb) return t('download.sizeGb', { n: (Math.ceil((bytes / (1024 * mb)) * 10) / 10).toFixed(1) });
  return t('download.sizeMb', { n: Math.max(1, Math.ceil(bytes / mb)) });
}

/** "About 180 MB · Wi-Fi recommended" from the server's estimate; just "Wi-Fi recommended" while it is unknown. */
export function estimateLine(sizeBytes: number | null | undefined): string {
  return typeof sizeBytes === 'number' && Number.isFinite(sizeBytes) && sizeBytes >= 0 ? t('download.estimate', { size: sizeText(sizeBytes) }) : t('download.estimateUnknown');
}

/** "Ready until 22 Dec 2026" from the server's `expiresAt`; null when it did not send one (never guessed). */
export function readyUntil(expiresAt: string | null | undefined): string | null {
  const d = consentDate(expiresAt);
  return d ? t('download.readyUntil', { date: d }) : null;
}

/** The genetic switch's second line: how many records it would add, when the server says there are some. */
export function geneticHelp(count: number | null | undefined): string {
  return typeof count === 'number' && count > 0 ? `${t('download.geneticHelp')} ${t('download.geneticCount', { n: count })}` : t('download.geneticHelp');
}

/** The size to check free space against: the export's own, else the estimate. */
export function saveSize(latest: Pick<DataExport, 'sizeBytes'> | null, estimate: number | null): number | null {
  return latest?.sizeBytes ?? estimate;
}

/** What the person is told after a Save that did not finish. `saved` says nothing: the phone's own sheet was the answer. */
export function saveNoteOf(result: SaveResult['kind']): DownloadNote {
  return result === 'noSpace' ? 'noSpace' : result === 'failed' ? 'saveFailed' : null;
}
