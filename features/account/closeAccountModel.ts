// Pure rules for closing an account and coming back (PR-01 §5.3 to §5.5, Phase 10 D2 to D5, T10). No React, no I/O,
// no clock reads (the time is always a parameter). Nothing here writes a dose or invents one: a paused span is a
// gap, never a run of missed doses (rules 14 and 15).
import { t } from '../../design/strings';
import { consentDate } from '../consent/consentModel';
import type { AccountPause, DataExport } from '../../services/auth/phone-auth-client';

/** The restore window (D3). */
export const DELETION_WINDOW_DAYS = 30;

/**
 * The date the final message shows before the call is made: 30 days from now, in the phone's zone ("4 Jan 2027").
 * The server works out the real `purgeAfter` when the call is made and the sign-in prompt shows that one, so the
 * two can differ by a day across midnight (reported to the lead; there is no preview route).
 */
export function deletionDatePreview(nowMs: number): string {
  return consentDate(new Date(nowMs + DELETION_WINDOW_DAYS * 86_400_000).toISOString()) ?? '';
}

/** The server's `purgeAfter` as "4 Jan 2027" in the phone's zone. Falls back to the preview when it can't be read. */
export function purgeDateText(purgeAfter: string | null | undefined, nowMs: number): string {
  return consentDate(purgeAfter) ?? deletionDatePreview(nowMs);
}

// ---- The download offer (D3) --------------------------------------------------------------------------

export type ExportPhase = 'preparing' | 'ready' | 'refused';

/** Where a `forDeletion` export stands. queued and building are still being made; failed and expired cannot be used. */
export function exportPhase(exp: Pick<DataExport, 'status'> | null | undefined): ExportPhase {
  if (!exp) return 'preparing';
  if (exp.status === 'ready') return 'ready';
  if (exp.status === 'failed' || exp.status === 'expired') return 'refused';
  return 'preparing';
}

// ---- "Account paused 1–20 Dec" (PR-01 §5.5, D5) ---------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** One closed pause as the line under the Medicines and History lists, or null when its dates can't be read. */
export function pauseLine(pause: Pick<AccountPause, 'startedAt' | 'endedAt'>, nowMs: number): string | null {
  const a = new Date(pause.startedAt);
  const b = new Date(pause.endedAt);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b.getTime() < a.getTime()) return null;
  const thisYear = new Date(nowMs).getFullYear();
  const day = (d: Date, withMonth: boolean, withYear: boolean) =>
    `${d.getDate()}${withMonth ? ` ${MONTHS[d.getMonth()]}` : ''}${withYear ? ` ${d.getFullYear()}` : ''}`;
  const sameYear = a.getFullYear() === b.getFullYear();
  const sameMonth = sameYear && a.getMonth() === b.getMonth();
  const sameDay = sameMonth && a.getDate() === b.getDate();
  // The year shows only when the span is not wholly in this year.
  const yearOn = !(sameYear && b.getFullYear() === thisYear);
  if (sameDay) return t('pause.pausedDay', { date: day(b, true, yearOn) });
  if (sameMonth) return t('pause.paused', { from: day(a, false, false), to: day(b, true, yearOn) });
  return t('pause.paused', { from: day(a, true, yearOn && !sameYear), to: day(b, true, yearOn) });
}

/** Every closed pause worth a line, oldest first, as the server gave them. */
export function pauseLines(pauses: readonly AccountPause[] | null | undefined, nowMs: number): string[] {
  const out: string[] = [];
  for (const p of pauses ?? []) {
    const line = pauseLine(p, nowMs);
    if (line) out.push(line);
  }
  return out;
}
