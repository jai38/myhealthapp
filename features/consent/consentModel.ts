// Pure rules for Consent & permissions and the re-consent sheet (PR-01 §5.2, Phase 10 D7, T9). The version and
// the date are shown exactly as the server gives them, never guessed. No React, no I/O.
import { HEALTH_DATA_CONSENT_VERSION } from '../signin/signinModel';

export { HEALTH_DATA_CONSENT_VERSION };

const VERSION = /^(\d{4})-(\d{2})-health-data-v(\d+)$/;

/** Negative when `a` is older than `b`, zero when equal, positive when newer; null when either can't be read. */
export function compareConsentVersions(a: string, b: string): number | null {
  const x = VERSION.exec(a);
  const y = VERSION.exec(b);
  if (!x || !y) return null;
  for (let i = 1; i <= 3; i += 1) {
    const d = Number(x[i]) - Number(y[i]);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * The server's recorded version is older than the text in this app: ask again (D7). A version this app can't
 * read and that is not the current one counts as older, so the person is asked rather than assumed. A newer
 * version, or the same, or none recorded, never blocks (a missing record is shown as "not recorded", not guessed).
 */
export function isOlderThanCurrent(serverVersion: string | null | undefined, current: string = HEALTH_DATA_CONSENT_VERSION): boolean {
  if (!serverVersion) return false;
  if (serverVersion === current) return false;
  const c = compareConsentVersions(serverVersion, current);
  return c === null ? true : c < 0;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "5 Dec 2026", always with the year (it is a record, not a recent event). Null when the date can't be read. */
export function consentDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}


