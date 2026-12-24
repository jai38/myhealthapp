// Phase 12 A2: the pure rules behind the family screens. No React, no network, no clock reads (`nowMs` is a
// parameter). Names and numbers are people's details: nothing here logs them (rule 8). Wording follows rule 15:
// a dose nobody confirmed is "not confirmed yet", never "missed".
import { clock, deviceTimeZone, hhmmInZone } from '../medicines/medicineFormat';
import { ApiError } from '../../services/api/client';
import { t, type StringKey } from '../../design/strings';
import type { AlertLevel, FamilyAccessLevel, ManagedProfile } from '../../services/family/family-types';
import type { NotificationItem } from '../../services/notifications/notifications-types';

// ---- Words ----------------------------------------------------------------------------------------------

export const accessWord = (level: FamilyAccessLevel | undefined): string => (level ? t(`fam.access.${level}` as StringKey) : '');
export const alertWord = (level: AlertLevel | undefined): string => (level ? t(`fam.alerts.${level}` as StringKey) : '');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "21 Dec 2026" from an ISO date or time. Empty for something that is not a date. */
export function dateWord(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "19 Dec": a day without the year (the boards: "since 19 Dec", "Sent 18 Dec"). */
export function dayWord(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "21 Dec, 9:40 PM": when a cooling-off ends (PR-06: "Ravi can take over from 3 Mar, 9:40 PM"). */
export function whenWord(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const clock = `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${clock}`;
}

export function activityWord(action: string): string {
  const key = `fam.activity.${action}` as StringKey;
  const text = t(key);
  return text === key ? t('fam.activity.other') : text;
}

/** "19 Dec 2026, 3:00 PM": when something was done, in the phone's zone. */
export function activityWhen(iso: string): string {
  const at = Date.parse(iso);
  return Number.isFinite(at) ? `${dateWord(iso)}, ${clock(hhmmInZone(at, deviceTimeZone()))}` : '';
}

// ---- Errors ---------------------------------------------------------------------------------------------

export function errorCode(e: unknown): string | null {
  return e instanceof ApiError ? e.code : null;
}

export function errorDetails(e: unknown): Record<string, unknown> {
  const d = e instanceof ApiError ? e.details : null;
  return d && typeof d === 'object' ? (d as Record<string, unknown>) : {};
}

/** The words for a family error. Nothing in them names a person or a number. */
export function familyErrorText(e: unknown): string {
  switch (errorCode(e)) {
    case 'MANAGED_PROFILE_LIMIT':
      return t('fam.limitError');
    case 'GUARDIAN_LIMIT':
      return t('fam.guardianLimit');
    case 'RATE_LIMITED':
    case 'LOCKED':
      return t('fam.rateLimited');
    case 'INVALID_PHONE':
      return t('fam.invalidPhone');
    case 'COUNTRY_NOT_SUPPORTED':
      return t('fam.countryNotSupported');
    case 'REQUEST_EXPIRED':
      return t('fam.req.expired');
    case 'REQUEST_CLOSED':
      return t('fam.req.closed');
    case 'NOT_A_CHILD':
      return t('fam.child.notAChild');
    case 'NOT_YET_18':
      return t('fam.ho.notYet');
    case 'HANDOVER_PENDING':
      return t('fam.ho.pending409');
    case 'SOLE_GUARDIAN':
      return t('fam.link.soleGuardian');
    case 'NOT_FOUND':
      return t('fam.notFound');
    case 'NOT_AVAILABLE_FOR_THIS_ACCOUNT':
      return t('fam.notAvailableAccount');
    case 'OBJECTION_ALREADY_USED':
      return t('fam.ho.objectionUsed');
    case 'OBJECTION_WINDOW_CLOSED':
      return t('fam.ho.objectionClosed');
    case 'INVITE_LIMIT_REACHED':
      return t('fam.ho.inviteLimit');
    default:
      return t('fam.genericError');
  }
}

export type CodeProblem = { kind: 'wrong'; attemptsLeft: number } | { kind: 'expired' } | { kind: 'locked' } | { kind: 'other' };

export function codeProblem(e: unknown): CodeProblem {
  switch (errorCode(e)) {
    case 'WRONG_CODE':
      return { kind: 'wrong', attemptsLeft: Number(errorDetails(e).attemptsLeft ?? 0) };
    case 'CODE_EXPIRED':
      return { kind: 'expired' };
    case 'LOCKED':
    case 'RATE_LIMITED':
      return { kind: 'locked' };
    default:
      return { kind: 'other' };
  }
}

export function codeProblemText(p: CodeProblem, fallback: string): string {
  if (p.kind === 'wrong') return p.attemptsLeft === 1 ? t('fam.code.wrong1') : t('fam.code.wrong', { n: p.attemptsLeft });
  if (p.kind === 'expired') return t('fam.code.expired');
  if (p.kind === 'locked') return t('fam.code.locked');
  return fallback;
}

// ---- The claim ------------------------------------------------------------------------------------------

export type ClaimOutcome =
  | { kind: 'cooling'; availableAt: string | null }
  | { kind: 'wrong'; attemptsLeft: number }
  | { kind: 'cancelled' }
  | { kind: 'expired' }
  | { kind: 'notYet'; availableOn: string | null }
  | { kind: 'exists' }
  | { kind: 'guardianPhone' }
  | { kind: 'none' }
  | { kind: 'missing' }
  | { kind: 'other' };

export function claimOutcome(e: unknown): ClaimOutcome {
  switch (errorCode(e)) {
    case 'HANDOVER_COOLING_OFF': {
      const at = errorDetails(e).availableAt;
      return { kind: 'cooling', availableAt: typeof at === 'string' ? at : null };
    }
    case 'WRONG_DATE_OF_BIRTH':
      return { kind: 'wrong', attemptsLeft: Number(errorDetails(e).attemptsLeft ?? 0) };
    case 'CLAIM_CANCELLED':
      return { kind: 'cancelled' };
    case 'HANDOVER_CODE_EXPIRED':
      return { kind: 'expired' };
    case 'NOT_YET_18': {
      const on = errorDetails(e).availableOn;
      return { kind: 'notYet', availableOn: typeof on === 'string' ? on : null };
    }
    case 'CLAIM_ACCOUNT_EXISTS':
      return { kind: 'exists' };
    case 'CLAIM_NOT_ALLOWED_FROM_THIS_PHONE':
      return { kind: 'guardianPhone' };
    case 'HANDOVER_CODE_REQUIRED':
      return { kind: 'missing' };
    case 'NOT_FOUND':
      return { kind: 'none' };
    default:
      return { kind: 'other' };
  }
}

export function claimOutcomeText(o: ClaimOutcome): string {
  switch (o.kind) {
    case 'cooling':
      return t('fam.claim.cooling', { when: whenWord(o.availableAt) || '24 hours' });
    case 'wrong':
      return o.attemptsLeft === 1 ? t('fam.claim.wrong1') : t('fam.claim.wrong', { n: o.attemptsLeft });
    case 'cancelled':
      return t('fam.claim.cancelled');
    case 'expired':
      return t('fam.claim.expired');
    case 'notYet':
      return t('fam.claim.cooling', { when: dateWord(o.availableOn) || t('fam.claim.birthday') });
    case 'exists':
      return t('fam.claim.exists');
    case 'guardianPhone':
      return t('fam.claim.guardianPhone');
    case 'none':
      return t('fam.claim.none');
    case 'missing':
      return t('fam.claim.missing');
    default:
      return t('fam.claim.failed');
  }
}

/** The code is read aloud: any case, with or without a dash or spaces. The server accepts the same. */
export function cleanHandoverCode(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8);
}
export const HANDOVER_CODE_LENGTH = 8;
/** "K7M3-QX9R" for reading out loud. */
export function showHandoverCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export interface DateParts {
  year: number;
  month: number;
  day: number;
}
const pad = (n: number, w = 2) => String(n).padStart(w, '0');
export const isoDate = (p: DateParts): string => `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;

/** Whole years between a date of birth and today (both as parts). */
export function ageOn(dob: DateParts, today: DateParts): number {
  let age = today.year - dob.year;
  if (today.month < dob.month || (today.month === dob.month && today.day < dob.day)) age -= 1;
  return age;
}
export function isRealDate(p: DateParts): boolean {
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  return d.getUTCFullYear() === p.year && d.getUTCMonth() === p.month - 1 && d.getUTCDate() === p.day;
}
/** A child's date of birth must be a real date, not in the future, and under 18. */
export function isChildDob(dob: DateParts | null, today: DateParts): boolean {
  if (!dob || !isRealDate(dob)) return false;
  const future = isoDate(dob) > isoDate(today);
  return !future && ageOn(dob, today) < 18;
}

// ---- Lists ----------------------------------------------------------------------------------------------

export const isActive = (p: ManagedProfile): boolean => p.status === 'ACTIVE';
/** Profiles that can be opened: active, and the owner's account is not paused or closing. */
export const canOpenProfile = (p: ManagedProfile): boolean => p.status === 'ACTIVE' && p.available && p.paused !== true;
export const isChildProfile = (p: ManagedProfile): boolean => p.kind === 'DEPENDENT' && p.dependent !== null;

/** "Riya" from "Riya Test"; "Your child" when the server has no name for them. */
export const firstName = (name: string | null | undefined): string => name?.trim().split(/\s+/)[0] || t('fam.turned18.fallbackName');

/** What the requester calls this person ("Mom"), else their real name. The owner never sees `displayName`. */
export const profileLabel = (p: Pick<ManagedProfile, 'name' | 'displayName'>): string => (p.displayName?.trim() ? p.displayName.trim() : p.name);

/** "Search Mom's records" while another person's profile is open; the usual line on your own. */
export function recordsSearchText(ownKey: 'recordsHome.search' | 'documents.searchPlaceholder', otherName: string | null): string {
  if (!otherName) return t(ownKey);
  return t('fam.searchRecords', { name: otherName.trim().split(/\s+/)[0] ?? otherName });
}

export function profileSubtitle(p: ManagedProfile): string {
  if (!p.available || p.paused === true) return t('fam.ownerPausedRow');
  if (p.status !== 'ACTIVE') return t(`fam.status.${p.status}` as StringKey);
  return isChildProfile(p)
    ? t('fam.manage.childSub', { access: accessWord(p.accessLevel) })
    : t('fam.manage.rowSub', { role: t(`fam.role.${p.role}` as StringKey), access: accessWord(p.accessLevel) });
}

export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return ((parts[0]![0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1]![0] ?? '') : '')).toUpperCase();
}

/** A mobile number as typed, reduced to what the server expects: digits with an optional leading +. */
export function phoneForServer(raw: string, dial = '91'): string | null {
  const digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return /^\+\d{8,15}$/.test(digits) ? digits : null;
  const national = digits.replace(/^0+/, '');
  return /^\d{10}$/.test(national) ? `+${dial}${national}` : null;
}

// ---- The bell -------------------------------------------------------------------------------------------

/** Items that belong to the login, not the profile: a manager never sees them (security review M2). */
export const OWNER_ONLY_TYPES: readonly string[] = [
  'new_phone',
  'recovery_code_used',
  'phone_changed',
  'account_restored',
  'download_ready',
  'family_request',
  'family_access_removed',
  'family_schedule_changed',
  'family_full_access_request',
  'family_emergency_shared',
];

/** On a managed profile, the owner-only items are left out even if a server sent them. */
export function visibleOnProfile<T extends Pick<NotificationItem, 'type'>>(items: readonly T[], managed: boolean): T[] {
  return managed ? items.filter((i) => !OWNER_ONLY_TYPES.includes(i.type)) : [...items];
}

export const FAMILY_TYPES = ['family_request', 'family_access_removed', 'family_turns_18', 'family_claimed', 'family_not_confirmed', 'family_schedule_changed', 'family_full_access_request', 'family_emergency_shared'] as const;
export const isFamilyType = (type: string): boolean => (FAMILY_TYPES as readonly string[]).includes(type);

export function param(item: { params?: Record<string, unknown> | null }, key: string): string | null {
  const v = item.params?.[key];
  return typeof v === 'string' && v ? v : null;
}

/** Each family item names the person. The server's text is kept when it already has one; otherwise it is built from `params`. */
export function familyRowText(
  item: Pick<NotificationItem, 'type' | 'title' | 'detail' | 'params'>,
  /** profileId to the label the person gave them ("Mom"), PF-07. */
  labels?: ReadonlyMap<string, string>,
): { title: string; detail: string | null } | null {
  const profileId = param(item, 'profileId');
  const label = profileId ? labels?.get(profileId) : undefined;
  const name = param(item, 'name') ?? param(item, 'profileName') ?? param(item, 'requesterName');
  switch (item.type) {
    case 'family_request':
      return name ? { title: t('fam.nb.requestTitle', { name }), detail: item.detail } : null;
    case 'family_access_removed':
      return name ? { title: t('fam.nb.removedTitle', { name }), detail: item.detail } : null;
    case 'family_turns_18':
      return name ? { title: t('fam.nb.turns18Title', { name }), detail: t('fam.nb.turns18Detail', { name }) } : null;
    case 'family_not_confirmed': {
      // "Ravi's 8:00 AM dose isn't confirmed yet", with the label the person chose; the time only when the server sends one.
      const shown = label ?? name;
      const time = param(item, 'doseTime') ?? param(item, 'time');
      return shown ? { title: time ? t('fam.nb.notConfirmedAt', { name: shown, time }) : t('fam.nb.notConfirmed', { name: shown }), detail: item.detail } : null;
    }
    case 'family_claimed': {
      const outcome = param(item, 'outcome');
      const by = param(item, 'byName') ?? '';
      const byYou = item.params?.byYou === true;
      if (!name || !outcome) return null;
      switch (outcome) {
        case 'claimed':
          return { title: t('fam.nb.claimed.claimed', { name }), detail: t('fam.nb.nowControls', { name }) };
        case 'ended_at_18':
          return { title: t('fam.nb.claimed.endedAt18', { name }), detail: t('fam.nb.nowControls', { name }) };
        case 'started':
          return { title: byYou ? t('fam.nb.claimed.startedYou', { name }) : t('fam.nb.claimed.started', { by: by || t('fam.ho.pendingByOtherNoName'), name }), detail: item.detail };
        case 'withdrawn':
          return { title: t('fam.nb.claimed.withdrawn', { name }), detail: item.detail };
        case 'objected':
          return { title: t('fam.nb.claimed.objected', { by: by || t('fam.ho.pendingByOtherNoName'), name }), detail: item.detail };
        case 'cancelled':
          return { title: t('fam.nb.claimed.cancelled', { name }), detail: item.detail };
        case 'wrong_tries':
          return { title: t('fam.nb.claimed.wrongTries'), detail: t('fam.nb.claimed.wrongTriesDetail') };
        case 'account_exists':
          return { title: t('fam.nb.claimed.accountExists', { name }), detail: item.detail };
        default:
          return null;
      }
    }
    default:
      return null;
  }
}

/** Where a family item opens. `switchTo` is a profile id to switch to first, when the item names one the person manages. */
export type FamilyTarget =
  | { kind: 'request' }
  | { kind: 'manage' }
  | { kind: 'who' }
  | { kind: 'handover'; profileId: string | null }
  | { kind: 'today'; switchTo: string | null };

export function familyTarget(
  item: Pick<NotificationItem, 'type' | 'opens' | 'params'>,
  managedIds: readonly string[],
  /** The server sends no profile id with "turns 18" (only the name and date): who is open, and each child's date. */
  hint: { current?: string | null; birthdays?: readonly { profileId: string; on: string }[] } = {},
): FamilyTarget | null {
  const profileId = param(item, 'profileId');
  const known = profileId && managedIds.includes(profileId) ? profileId : null;
  // A former guardian's news about a dependent who turned 18 opens Family & profiles (where Resend invite is), not
  // their own "Who can see my profile".
  const outcome = item.type === 'family_claimed' ? param(item, 'outcome') : null;
  if (outcome === 'ended_at_18' || outcome === 'claimed') return { kind: 'manage' };
  switch (item.opens) {
    case 'family_request':
      return { kind: 'request' };
    case 'family_access':
      return item.type === 'family_access_removed' ? { kind: 'manage' } : { kind: 'who' };
    case 'family_handover': {
      if (profileId) return { kind: 'handover', profileId: known };
      const on = param(item, 'on');
      const sameDay = (hint.birthdays ?? []).filter((b) => b.on === on);
      const open = hint.current && managedIds.includes(hint.current) ? hint.current : null;
      return { kind: 'handover', profileId: open ?? (sameDay.length === 1 ? sameDay[0]!.profileId : null) };
    }
    case 'today':
      return { kind: 'today', switchTo: known };
    default:
      return null;
  }
}

/** The version of the family consent wording the person saw. Sent with every consent, so the dated receipt names it. */
export const FAMILY_NOTICE_VERSION = '2026-12-family-v1';

// ---- My alerts about one person ------------------------------------------------------------------------------

/** The two alert switches the server understands today, read from the one alert level (ALL, CRITICAL_ONLY, NONE). */
export function levelToSwitches(level: AlertLevel): { reminders: boolean; notConfirmed: boolean } {
  return { reminders: level === 'ALL', notConfirmed: level !== 'NONE' };
}

/** The alert level after one switch changes. Turning "Doses not confirmed yet" off turns everything off; a guardian never reaches NONE. */
export function switchesToLevel(next: { reminders: boolean; notConfirmed: boolean }): AlertLevel {
  if (!next.notConfirmed) return 'NONE';
  return next.reminders ? 'ALL' : 'CRITICAL_ONLY';
}

/** The day Start Handover opens: 30 days before the 18th birthday (PR-06 §10). */
export function handoverOpensOn(turnsEighteenOn: string | null | undefined): string | null {
  if (!turnsEighteenOn) return null;
  const d = new Date(`${turnsEighteenOn.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() - 30);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `now` to an ISO day (negative once it has passed). */
export function daysUntil(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(d)) return null;
  const today = new Date(now);
  const t0 = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((d - t0) / 86_400_000);
}

/** Whole years old on `now`, from a date of birth. */
export function ageYears(dob: string | null | undefined, now: number = Date.now()): number | null {
  if (!dob) return null;
  const [y, m, d] = dob.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  const n = new Date(now);
  let age = n.getFullYear() - y;
  if (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d)) age -= 1;
  return age;
}

/** "You can send N more invites", only when the server gives a number (a contested profile). */
export function invitesLeftText(n: number | null | undefined): string | null {
  if (typeof n !== 'number') return null;
  if (n <= 0) return t('fam.turned18.noInvites');
  return n === 1 ? t('fam.turned18.invitesLeftOne') : t('fam.turned18.invitesLeft', { n });
}
