// Rules for Screen C, "Check what your doctors wrote" (R-CON-01 §5, Plan v2 Phase 9 T8), and for Merge, Undo
// and the link pickers. Pure functions: the screens stay thin and these carry the tests.
//
//   - Nothing is created until the person taps Add (rule 10). Reading the suggestions writes nothing.
//   - A wording is shown exactly as written, never expanded or translated (rule 12).
//   - "Often means" shows only what the server sends from the clinically reviewed list. It ships empty (D2),
//     so nothing about it is drawn while it is empty, the explanation line included.
//   - Since is never prefilled (rule 13). `firstMentioned` is a hint only.
import { t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import type {
  Condition,
  ConditionCertainty,
  ConditionRow,
  Suggestion,
  SuggestionGroup,
  Suggestions,
} from '../../services/conditions/conditions-types';
import type { AddPrefill } from './Conditions';
import { certaintyWord, formatYmd } from './conditionsModel';

// ---- Groups and cards -------------------------------------------------------------------------------------------------

/** "Visit note", "Hospital record": the two kinds of record that can suggest. */
export function suggestionTypeWord(documentType: string | null): string {
  if (documentType === 'consultation') return t('con.suggest.typeConsultation');
  if (documentType === 'hospitalization') return t('con.suggest.typeHospitalization');
  return t('con.suggest.typeOther');
}

/** "Visit note · Asha Test visit note · 2 Dec 2026". A missing date is left out, never made up. */
export function groupHeading(record: SuggestionGroup['record']): string {
  const parts = [suggestionTypeWord(record.documentType), record.title?.trim() || null, formatYmd(record.documentDate)].filter((p): p is string => p !== null);
  return parts.join(' · ');
}

/** The "Often means" line is drawn only for a meaning the reviewed list gave. */
export const oftenMeansLine = (s: Pick<Suggestion, 'oftenMeans'>): string | null =>
  s.oftenMeans.length > 0 ? t('con.suggest.oftenMeans', { meaning: s.oftenMeans.join(', ') }) : null;

/** The one line explaining "Often means" is shown only when at least one card has a meaning. */
export const anyOftenMeans = (data: Suggestions): boolean =>
  data.groups.some((g) => g.suggestions.some((s) => s.oftenMeans.length > 0));

/** The name Add as Condition starts with: the reviewed meaning when there is one, else the words as written. */
export const addName = (s: Pick<Suggestion, 'wording' | 'oftenMeans'>): string => s.oftenMeans[0]?.trim() || s.wording;

/** What Add as Condition hands to the form. Never a Since; "Now or before" is left for the person. */
export function addPrefill(s: Suggestion, itemId = s.itemId): AddPrefill {
  return { typed: addName(s), matched: null, certainty: s.suggestedCertainty, firstMentioned: s.firstMentioned, itemId };
}

/** The condition a card leads with ("Link to High blood pressure"), when one is already listed under that name. */
export function matchingCondition(s: Pick<Suggestion, 'matchingConditionId'>, conditions: readonly ConditionRow[]): ConditionRow | null {
  return s.matchingConditionId ? (conditions.find((c) => c.id === s.matchingConditionId) ?? null) : null;
}

/** True when nothing waits (dismissed ones may still be listed below): the screen says so. */
export const nothingWaiting = (data: Suggestions): boolean => data.groups.length === 0;

// ---- Merge -----------------------------------------------------------------------------------------------------------------

/** The two answers differ: the person is asked which to keep (AT-CON-13). */
export const certaintiesDiffer = (a: Pick<ConditionRow, 'certainty'>, b: Pick<ConditionRow, 'certainty'>): boolean => a.certainty !== b.certainty;

export const keepLabel = (c: ConditionCertainty): string => t('con.merge.keepCertainty', { certainty: certaintyWord(c) });

export type MergeRefusal = 'choice' | 'cannotUndo' | 'notFound' | 'failed';

/** What a merge or an undo answer means for the person. */
export function mergeRefusalOf(e: unknown): MergeRefusal {
  if (e instanceof ApiError) {
    if (e.statusCode === 409 && e.code === 'CERTAINTY_CHOICE_REQUIRED') return 'choice';
    if (e.statusCode === 409 && e.code === 'MERGE_CANNOT_BE_UNDONE') return 'cannotUndo';
    if (e.statusCode === 404) return 'notFound';
  }
  return 'failed';
}

/** The merge the Undo toast reverses: the one that took in the condition just merged, else the newest. */
export function mergeToUndo(kept: Condition, mergedId: string): string | null {
  return (kept.merges.find((m) => m.mergedConditionId === mergedId) ?? kept.merges[0])?.id ?? null;
}

// ---- The pickers --------------------------------------------------------------------------------------------------------

export interface PickRecord {
  id: string;
  title: string;
  documentType: string | null;
  documentDate: string | null;
}
export interface PickCourse {
  id: string;
  nameAsWritten: string;
}

/** A saved record the person can link: never an unsaved or a restricted one (the server refuses both). */
export function linkableRecords(records: readonly (PickRecord & { saved: boolean; isRestricted: boolean })[], linkedIds: readonly string[]): PickRecord[] {
  return records
    .filter((r) => r.saved && !r.isRestricted && !linkedIds.includes(r.id))
    .map((r) => ({ id: r.id, title: r.title, documentType: r.documentType, documentDate: r.documentDate }));
}

/** What is left to pick: the ones this condition does not already link. */
export const notLinked = <T extends { id: string }>(items: readonly T[], linkedIds: readonly string[]): T[] => items.filter((i) => !linkedIds.includes(i.id));

export const linkableCourses = (courses: readonly PickCourse[], linkedIds: readonly string[]): PickCourse[] =>
  courses.filter((c) => !linkedIds.includes(c.id)).map((c) => ({ id: c.id, nameAsWritten: c.nameAsWritten }));

/** "Doctor Consultation & Clinical Notes · 12 Oct 2026": what a record is, without its read text (D1). */
export function pickRecordLine(r: PickRecord): string {
  const type = r.documentType ? t(`rtype.${r.documentType}` as Parameters<typeof t>[0]) : null;
  return [type && type !== `rtype.${r.documentType}` ? type : null, formatYmd(r.documentDate)].filter(Boolean).join(' · ');
}
