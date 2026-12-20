// Display and form rules for Medical Conditions (R-CON-01 v1.5 with the v1.4 words), Plan v2 Phase 9 T7.
// Pure functions: the screens stay thin and these carry the tests.
//
// Rules kept here:
//   - Nothing is created without the person's Save (rule 10). The draft starts empty.
//   - Since and Until are never prefilled (rule 13). An empty date is "Not sure".
//   - The name stays as typed or picked (rule 12); the picked list name is kept apart as `matched`.
//   - "Doctor confirmed" and "Not confirmed" are never merged and never guessed.
//   - No colour or icon is chosen from what a condition says (ST-01): plain words in a calm pill.
import { t, type StringKey } from '../../design/strings';
import type {
  Condition,
  ConditionBody,
  ConditionCertainty,
  ConditionPatch,
  ConditionRemovalReason,
  ConditionRow,
  ConditionStatus,
  YearMonth,
} from '../../services/conditions/conditions-types';
import { ApiError } from '../../services/api/client';
import { MONTH_KEYS } from '../profile/profileModel';
import { CONDITION_NAME_LIST } from './conditionNames';
import { isSensitiveConditionName } from './sensitiveMatch';

export const STATUSES: readonly ConditionStatus[] = ['CURRENT', 'PAST', 'NOT_SURE'];
export const CERTAINTIES: readonly ConditionCertainty[] = ['CONFIRMED', 'SUSPECTED'];
export const REMOVAL_REASONS: readonly ConditionRemovalReason[] = ['ADDED_BY_MISTAKE', 'RULED_OUT', 'OTHER'];
/** Past opens collapsed under this many (R-CON-01 §3.3). */
export const PAST_COLLAPSE_AFTER = 3;

// ---- Words -------------------------------------------------------------------------------------------------------

/** "Mar 2021", "2021", or null for "Not sure". */
export function formatYearMonth(ym: YearMonth | null | undefined): string | null {
  if (!ym) return null;
  if (ym.month != null && ym.month >= 1 && ym.month <= 12) return `${t(MONTH_KEYS[ym.month - 1]!)} ${ym.year}`;
  return String(ym.year);
}

const monthShort = (m: number) => t(`month.${m}` as StringKey);

/** "3 Dec" from an ISO stamp, in the phone's time zone. A stamp that does not parse gives "". */
export function dayMonth(iso: string | null | undefined): string {
  const d = new Date(iso ?? '');
  return Number.isNaN(d.getTime()) ? '' : `${d.getDate()} ${monthShort(d.getMonth() + 1)}`;
}

/** "12 Oct 2026" from "YYYY-MM-DD" (or an ISO stamp's date part), never through Date parsing. */
export function formatYmd(value: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!m) return null;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${day} ${monthShort(month)} ${m[1]}`;
}

export const statusWord = (s: ConditionStatus): string => t(s === 'CURRENT' ? 'con.chip.current' : s === 'PAST' ? 'con.chip.past' : 'con.notSureIfCurrent');
export const certaintyWord = (c: ConditionCertainty): string => t(c === 'CONFIRMED' ? 'con.chip.doctorConfirmed' : 'con.chip.notConfirmed');
export const recordsWord = (n: number): string => (n === 1 ? t('con.records.one') : t('con.records.other', { count: n }));

/** The second line of a row: "Since 2019 · 3 records", or "Added by you" when there is nothing else. Not sure rows lead with it. */
export function rowLine(c: ConditionRow): string {
  const since = formatYearMonth(c.since);
  const parts = [
    c.status === 'NOT_SURE' ? t('con.notSureIfCurrent') : null,
    since ? t('con.rowSince', { since }) : null,
    c.recordCount > 0 ? recordsWord(c.recordCount) : null,
  ].filter((p): p is string => p !== null);
  if (parts.length === 0 || (c.recordCount === 0 && c.source === 'ADDED_BY_YOU' && !since)) {
    return [...parts, t('con.rowAddedByYou')].join(' · ');
  }
  return parts.join(' · ');
}

/** "High blood pressure, current, doctor confirmed, since 2019, 3 records" (AT-CON-12). */
export function spokenRow(c: ConditionRow): string {
  const since = formatYearMonth(c.since);
  const spoken = t('con.spokenRow', {
    name: c.nameAsTyped,
    status: statusWord(c.status).toLowerCase(),
    certainty: certaintyWord(c.certainty).toLowerCase(),
    since: since ? t('con.rowSince', { since }).toLowerCase() : '',
    records: c.recordCount > 0 ? recordsWord(c.recordCount) : '',
  })
    // An empty part leaves a doubled comma or a trailing one.
    .replace(/(, ){2,}/g, ', ')
    .replace(/, $/, '');
  return c.isPrivate ? `${spoken}, ${t('con.private').toLowerCase()}` : spoken;
}

/** The R-00 line: "3 current · 2 to review", or a count alone. Never a name (D1). */
export function summaryLine(s: { current: number; notSure: number; past: number; toReview: number }): string {
  const current = s.current + s.notSure;
  const total = current + s.past;
  if (total === 0 && s.toReview === 0) return t('recordsHome.nothingYet');
  if (s.toReview > 0) return t('con.rowSummary', { current, review: s.toReview });
  return current > 0 ? t('con.summaryCurrent', { count: current }) : t('con.summaryPast', { count: s.past });
}

// ---- History -------------------------------------------------------------------------------------------------------

const HISTORY_KEYS: Record<string, StringKey> = {
  EDITED: 'con.history.edited',
  MARKED_PAST: 'con.history.markedPast',
  MARKED_CURRENT: 'con.history.markedCurrent',
  MARKED_NOT_SURE: 'con.history.markedNotSure',
  MADE_PRIVATE: 'con.history.madePrivate',
  MADE_PUBLIC: 'con.history.madePublic',
  REMOVED: 'con.history.removed',
  RESTORED: 'con.history.restored',
  RECORD_LINKED: 'con.history.recordLinked',
  RECORD_UNLINKED: 'con.history.recordUnlinked',
  COURSE_LINKED: 'con.history.courseLinked',
  COURSE_UNLINKED: 'con.history.courseUnlinked',
  WORDING_ADDED: 'con.history.wordingAdded',
  MERGE_UNDONE: 'con.history.mergeUndone',
};

/** "Added 3 Dec by you", "Marked as past 1 Jan": oldest first, in the person's own words. A code the app does not know is left out. */
export function historyLines(history: Condition['history']): { id: string; text: string; code: string; mergeId: string | null; name: string }[] {
  return [...history]
    .sort((a, b) => a.at.localeCompare(b.at))
    .flatMap((h) => {
      const date = dayMonth(h.at);
      const name = h.relatedCondition?.nameAsTyped ?? '';
      let text: string | null = null;
      if (h.code === 'ADDED') text = t('con.history.added', { date });
      else if (h.code === 'MERGED') text = t('con.history.merged', { name, date });
      else if (h.code === 'MERGED_INTO') text = t('con.history.mergedInto', { name, date });
      else if (h.code === 'EDITS_KEPT_AFTER_UNMERGE') text = t('con.history.editsKept', { name });
      else if (HISTORY_KEYS[h.code]) text = t(HISTORY_KEYS[h.code]!, { date });
      return text ? [{ id: h.id, text, code: h.code, mergeId: h.mergeId, name }] : [];
    });
}

/** "Removed 2 Dec · A doctor ruled it out". */
export function removedLine(r: { removedAt: string | null; removalReason: ConditionRemovalReason | null }): string {
  const reason = r.removalReason ? t(reasonKey(r.removalReason)) : null;
  return [r.removedAt ? t('con.removedOn', { date: dayMonth(r.removedAt) }) : null, reason].filter(Boolean).join(' · ');
}

export function reasonKey(r: ConditionRemovalReason): StringKey {
  return r === 'ADDED_BY_MISTAKE' ? 'con.remove.reasonMistake' : r === 'RULED_OUT' ? 'con.remove.reasonRuledOut' : 'con.remove.reasonOther';
}

/** On the Emergency card: Current and not private (api.md). Removing it, or making it private, asks first. */
export const isOnEmergencyCard = (c: Pick<ConditionRow, 'status' | 'isPrivate'>): boolean => c.status === 'CURRENT' && !c.isPrivate;

/** "HTN · Dr. Meera Iyer's note · 12 Oct 2026": the exact wording with the record it came from and its date. */
export function wordingLine(w: Condition['wordings'][number]): string {
  return [w.wording, w.recordTitle?.trim() || null, formatYmd(w.documentDate)].filter(Boolean).join(' · ');
}

/** What a linked record is called: a restricted record names nothing (DOC-08). */
export const recordTitle = (r: Condition['records'][number]): string => (r.isRestricted ? t('con.restrictedRecord') : r.title?.trim() || t('con.restrictedRecord'));

// ---- Name search (the phone list) ------------------------------------------------------------------------------------

/** Names from the phone list that start with, then contain, what was typed. At most `limit`. */
export function suggestConditions(typed: string, limit = 6): string[] {
  const q = typed.trim().toLowerCase();
  if (q.length < 2) return [];
  const starts = CONDITION_NAME_LIST.filter((n) => n.toLowerCase().startsWith(q));
  const has = CONDITION_NAME_LIST.filter((n) => !n.toLowerCase().startsWith(q) && n.toLowerCase().includes(q));
  return [...starts, ...has].slice(0, limit);
}

// ---- The form (Screen D) ---------------------------------------------------------------------------------------------------

export interface ConditionDraft {
  /** Set when editing. */
  editingId: string | null;
  typed: string;
  /** The list name the person picked. Typing again clears it (rule 12). */
  matched: string | null;
  /** Nothing is preselected (v1.4): the person answers both. */
  status: ConditionStatus | null;
  certainty: ConditionCertainty | null;
  /** Never prefilled. Empty means "Not sure". */
  sinceYear: string;
  sinceMonth: number | null;
  untilYear: string;
  untilMonth: number | null;
  notes: string;
  isPrivate: boolean;
  /** The person has chosen the Keep private switch themselves: a sensitive name no longer pre-selects it. */
  privateTouched: boolean;
}

export const EMPTY_DRAFT: ConditionDraft = {
  editingId: null,
  typed: '',
  matched: null,
  status: null,
  certainty: null,
  sinceYear: '',
  sinceMonth: null,
  untilYear: '',
  untilMonth: null,
  notes: '',
  isPrivate: false,
  privateTouched: false,
};

/** A new draft with what a suggestion supplies. Since and Until stay empty (rule 13); the person chooses Now or before. */
export function prefilledDraft(p: { typed: string; matched?: string | null; certainty?: ConditionCertainty | null }): ConditionDraft {
  return typeName(
    { ...EMPTY_DRAFT, certainty: p.certainty ?? null },
    p.typed,
    p.matched ?? null,
  );
}

export function draftFromCondition(c: Condition): ConditionDraft {
  return {
    editingId: c.id,
    typed: c.nameAsTyped,
    matched: c.matchedName,
    status: c.status,
    certainty: c.certainty,
    sinceYear: c.since ? String(c.since.year) : '',
    sinceMonth: c.since?.month ?? null,
    untilYear: c.until ? String(c.until.year) : '',
    untilMonth: c.until?.month ?? null,
    notes: c.notes ?? '',
    isPrivate: c.isPrivate,
    privateTouched: true,
  };
}

/**
 * The person typed or picked a name. A sensitive name switches Keep private on, until the person chooses it
 * themselves (§6); a name that is not sensitive takes back only what the name switched on.
 */
export function typeName(d: ConditionDraft, typed: string, matched: string | null = null): ConditionDraft {
  const next: ConditionDraft = { ...d, typed, matched };
  if (d.editingId === null && !d.privateTouched) next.isPrivate = isSensitiveConditionName(typed);
  return next;
}

/** Keep private is on only because the name is sensitive: show the explanation. */
export const privateWasPreselected = (d: ConditionDraft): boolean => d.editingId === null && !d.privateTouched && d.isPrivate;

export function pickSuggestion(d: ConditionDraft, name: string): ConditionDraft {
  return typeName(d, name, name);
}

/** "Add as typed" is offered when what was typed is not exactly a list name. */
export const showAddAsTyped = (typed: string, suggestions: readonly string[]): boolean =>
  typed.trim().length >= 2 && !suggestions.some((s) => s.toLowerCase() === typed.trim().toLowerCase());

export interface DateErrors {
  sinceYear?: StringKey;
  sinceMonth?: StringKey;
  untilYear?: StringKey;
  untilMonth?: StringKey;
  untilOrder?: StringKey;
}

function yearErrors(year: string, month: number | null, now: Date, yearKey: 'sinceYear' | 'untilYear', monthKey: 'sinceMonth' | 'untilMonth'): DateErrors {
  const e: DateErrors = {};
  const text = year.trim();
  if (text !== '') {
    const y = /^\d{4}$/.test(text) ? Number(text) : NaN;
    if (Number.isNaN(y) || y < 1900 || y > now.getFullYear()) e[yearKey] = 'con.form.errorYear';
  } else if (month !== null) e[monthKey] = 'con.form.errorMonth';
  return e;
}

const ym = (year: string, month: number | null): YearMonth | null => (year.trim() === '' ? null : { year: Number(year.trim()), month });

export function dateErrors(d: ConditionDraft, now: Date): DateErrors {
  const e: DateErrors = { ...yearErrors(d.sinceYear, d.sinceMonth, now, 'sinceYear', 'sinceMonth') };
  if (d.status === 'PAST') {
    Object.assign(e, yearErrors(d.untilYear, d.untilMonth, now, 'untilYear', 'untilMonth'));
    const since = ym(d.sinceYear, d.sinceMonth);
    const until = ym(d.untilYear, d.untilMonth);
    if (!e.sinceYear && !e.untilYear && since && until) {
      const a = since.year * 12 + ((since.month ?? 1) - 1);
      const b = until.year * 12 + ((until.month ?? 1) - 1);
      // Compared at the precision both have: a year against a month is compared by year.
      const sameYearOnly = since.month === null || until.month === null;
      if (sameYearOnly ? until.year < since.year : b < a) e.untilOrder = 'con.form.errorUntil';
    }
  }
  return e;
}

export type Missing = 'name' | 'now' | 'sure';
export const missingFields = (d: ConditionDraft): Missing[] =>
  [d.typed.trim() === '' ? 'name' : null, d.status === null ? 'now' : null, d.certainty === null ? 'sure' : null].filter((m): m is Missing => m !== null);

/** Save stays disabled until Name, Do you have it now? and Did a doctor confirm it? are answered (AT-CON-18). */
export function canSave(d: ConditionDraft, now: Date): boolean {
  return missingFields(d).length === 0 && Object.keys(dateErrors(d, now)).length === 0;
}

const sameYm = (a: YearMonth | null, b: YearMonth | null): boolean => (a === null || b === null ? a === b : a.year === b.year && a.month === b.month);

/** Something has been typed or changed: leaving asks "Discard this condition?". */
export function isDirty(d: ConditionDraft, original: ConditionDraft): boolean {
  return (
    d.typed !== original.typed ||
    d.status !== original.status ||
    d.certainty !== original.certainty ||
    d.sinceYear !== original.sinceYear ||
    d.sinceMonth !== original.sinceMonth ||
    d.untilYear !== original.untilYear ||
    d.untilMonth !== original.untilMonth ||
    d.notes !== original.notes ||
    d.isPrivate !== original.isPrivate
  );
}

/** POST body. Only what the person said: an empty Since or Until is left out, never made up. */
export function createBody(d: ConditionDraft): ConditionBody {
  const body: ConditionBody = { nameAsTyped: d.typed.trim(), status: d.status!, certainty: d.certainty!, isPrivate: d.isPrivate };
  if (d.matched) body.matchedName = d.matched;
  const since = ym(d.sinceYear, d.sinceMonth);
  if (since) body.since = since;
  if (d.status === 'PAST') {
    const until = ym(d.untilYear, d.untilMonth);
    if (until) body.until = until;
  }
  if (d.notes.trim()) body.notes = d.notes.trim();
  return body;
}

/** PATCH body: only the fields that changed, so History says exactly what was edited. */
export function patchBody(d: ConditionDraft, original: ConditionDraft): ConditionPatch {
  const patch: ConditionPatch = {};
  if (d.typed.trim() !== original.typed.trim()) {
    patch.nameAsTyped = d.typed.trim();
    patch.matchedName = d.matched;
  }
  if (d.status !== original.status) patch.status = d.status!;
  if (d.certainty !== original.certainty) patch.certainty = d.certainty!;
  if (!sameYm(ym(d.sinceYear, d.sinceMonth), ym(original.sinceYear, original.sinceMonth))) patch.since = ym(d.sinceYear, d.sinceMonth);
  if (d.status === 'PAST' && !sameYm(ym(d.untilYear, d.untilMonth), ym(original.untilYear, original.untilMonth))) patch.until = ym(d.untilYear, d.untilMonth);
  if (d.notes.trim() !== original.notes.trim()) patch.notes = d.notes.trim() === '' ? null : d.notes.trim();
  if (d.isPrivate !== original.isPrivate) patch.isPrivate = d.isPrivate;
  return patch;
}

/** The body for "It's Over Now": Past, with the end the person gives or "Not sure". */
export function overBody(untilYear: string, untilMonth: number | null): ConditionPatch {
  return { status: 'PAST', until: ym(untilYear, untilMonth) };
}

// ---- Server answers --------------------------------------------------------------------------------------------------------

export const isNotFound = (e: unknown): boolean => e instanceof ApiError && e.statusCode === 404;

export type SaveRefusal = { kind: 'listed'; existingId: string } | { kind: 'private_not_shared' } | { kind: 'failed' };

/** 403 PRIVATE_NOT_SHARED (B4): a manager the owner has not shared private conditions with cannot create or make one private. */
export function isPrivateNotShared(e: unknown): boolean {
  return e instanceof ApiError && e.statusCode === 403 && e.code === 'PRIVATE_NOT_SHARED';
}

/** 409 CONDITION_ALREADY_LISTED carries the id to View; anything else is a plain failure. */
export function refusalOf(e: unknown): SaveRefusal {
  if (isPrivateNotShared(e)) return { kind: 'private_not_shared' };
  if (e instanceof ApiError && e.statusCode === 409 && e.code === 'CONDITION_ALREADY_LISTED') {
    const id = (e.details as { conditionId?: unknown } | undefined)?.conditionId;
    if (typeof id === 'string' && id !== '') return { kind: 'listed', existingId: id };
  }
  return { kind: 'failed' };
}

export function monthLabelKeys(): StringKey[] {
  return MONTH_KEYS;
}
