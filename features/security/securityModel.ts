// Pure helpers for Privacy & Security (PR-04), change number (P01) and recover (P02).
// No React, no network, no clock reads: the screens pass `now` in.
import type { RecoveryCodeInfo } from '../../services/auth/phone-auth-client';
import type { SignedInDevice } from '../../services/auth/account-security-client';
import type { Region } from '../signin/countries';
import { countryOf } from '../signin/countries';
import { splitE164 } from '../signin/phoneNumber';
import { t } from '../../design/strings';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "21 Nov", the way PR-04 writes dates; the year only when it isn't this year. */
export function shortDate(iso: string | null | undefined, now: Date): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** '21 Nov 2026': always with the year (PR-04 board). */
export function dateWithYear(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export type Tone = 'plain' | 'amber';

/** Screen A's Recovery code subtitle, and whether it is amber (the account is less safe). */
export function recoverySubtitle(info: RecoveryCodeInfo, now: Date): { text: string; tone: Tone } {
  switch (info.state) {
    case 'set': {
      const when = shortDate(info.madeAt, now);
      return { text: when ? t('ps.recoverySet', { date: when }) : t('rc.title'), tone: 'plain' };
    }
    case 'none':
      return { text: t('ps.recoveryNone'), tone: 'amber' };
    case 'used': {
      const when = shortDate(info.usedAt, now);
      return { text: when ? t('ps.recoveryUsed', { date: when }) : t('ps.recoveryUsedNoDate'), tone: 'amber' };
    }
    case 'unconfirmed':
      return { text: t('ps.recoveryUnconfirmed'), tone: 'amber' };
  }
}

/** Screen A's Signed-in phones subtitle. */
export function phonesSubtitle(devices: readonly SignedInDevice[] | null): string {
  if (!devices) return '';
  const others = devices.filter((d) => !d.current).length;
  if (others === 0) return t('ps.phonesOnlyThis');
  return t(others === 1 ? 'ps.phonesMany' : 'ps.phonesManyPlural', { count: String(others) });
}

/** PR-01's Profile row follows the worst state, as text only. */
export function profileSecuritySubtitle(input: { recovery: RecoveryCodeInfo['state']; lockOn: boolean }): string {
  if (input.recovery !== 'set') return t('ps.profileRowNoCode');
  if (!input.lockOn) return t('ps.profileRowLockOff');
  return t('ps.profileRowSafe', { lock: t('ps.profileLockOn') });
}

/** What a phone's row calls it: its model, "Web browser" for a web sign-in. */
export function deviceName(d: Pick<SignedInDevice, 'label' | 'platform'>): string {
  return d.platform === 'web' ? t('dev.webBrowser') : d.label;
}

/** "Active today" or "Last used 2 Dec". */
export function lastUsedLabel(d: Pick<SignedInDevice, 'lastSeenAt' | 'createdAt'>, now: Date): string {
  const seen = new Date(d.lastSeenAt ?? d.createdAt);
  if (!Number.isNaN(seen.getTime()) && sameDay(seen, now)) return t('dev.activeToday');
  return t('dev.lastUsed', { date: shortDate(d.lastSeenAt ?? d.createdAt, now) ?? '' });
}

export function signedInLabel(d: Pick<SignedInDevice, 'createdAt'>, now: Date): string {
  return t('dev.signedIn', { date: shortDate(d.createdAt, now) ?? '' });
}

/** "Pixel 7 and Web browser" for the sign-out-all confirm. */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  const head = names.slice(0, -1).join(', ');
  return t('dev.and', { a: head, b: names[names.length - 1]! });
}

/** "+91 98••• ••210": the new number, masked as C3 and R3 show it. */
export function maskNewNumber(region: Region, national: string): string {
  const dial = `+${countryOf(region).dial}`;
  const d = national.replace(/\D/g, '');
  if (d.length < 6) return `${dial} ${d}`;
  return `${dial} ${d.slice(0, 2)}••• ••${d.slice(-3)}`;
}

/** "+91 ••••• 43210": the number on the account, never typed back. Works from E.164. */
export function maskCurrentNumber(e164: string | undefined | null): string {
  const split = splitE164(e164);
  if (split) return `+${countryOf(split.region).dial} ••••• ${split.national.slice(-5)}`;
  const digits = (e164 ?? '').replace(/\D/g, '');
  return digits ? `+•••• ${digits.slice(-5)}` : '';
}

/** The lock-method name for Screen A and B. */
export function lockMethodName(m: 'faceId' | 'fingerprint' | 'pin'): string {
  return t(m === 'faceId' ? 'ps.method.faceId' : m === 'fingerprint' ? 'ps.method.fingerprint' : 'ps.method.pin');
}
