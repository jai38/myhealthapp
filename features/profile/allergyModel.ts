// PR-02 Allergies & Reactions: the pure rules (Plan v2 Phase 7 T3). No React, no I/O.
// What the person said is shown as they said it: "Suspected" and "Confirmed" stay apart from the
// kind (Allergy, Side effect, Not sure), a missing "how sure" is asked for and never assumed, and
// a reaction's date is never guessed (rule 13). Nothing here ranks an entry or names a medicine safe.
import { t, type StringKey } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import type {
  Allergy,
  AllergyCertainty,
  AllergyInput,
  AllergyKind,
  AllergenCategory,
  AllergenSuggestion,
  Reaction,
  ReactionInput,
  RemovedAllergy,
  Severity,
  WhatWasDone,
} from '../../services/profile/health-profile-types';
import { SEVERITY_KEYS } from '../healthProfile/healthProfileModel';
import { MONTH_KEYS, placedText } from './profileModel';

// ---- Reading an entry ----------------------------------------------------------------------------------

/** The server's defaults, applied for an entry built without them (an S04 save from before PR-02 detail). */
export const kindOf = (a: Pick<Allergy, 'kind'>): AllergyKind => a.kind ?? 'NOT_SURE';
export const certaintyOf = (a: Pick<Allergy, 'certainty'>): AllergyCertainty => a.certainty ?? 'SUSPECTED';
export const howSureAnswered = (a: Pick<Allergy, 'howSureAnswered'>): boolean => a.howSureAnswered ?? false;
export const reactionsOf = (a: Pick<Allergy, 'reactions'>): Reaction[] => a.reactions ?? [];

const RANK: Record<Severity, number> = { SEVERE: 3, MODERATE: 2, MILD: 1, NOT_SURE: 0 };

const CERTAINTY_CHIP: Record<AllergyCertainty, StringKey> = { SUSPECTED: 'pr2.chip.suspected', CONFIRMED: 'pr2.chip.confirmed' };
const KIND_CHIP: Record<AllergyKind, StringKey> = { ALLERGY: 'pr2.chip.allergy', SIDE_EFFECT: 'pr2.chip.sideEffect', NOT_SURE: 'pr2.chip.notSure' };

/** The two chips of a row, in plain words: "Suspected" and "Side effect". Never merged into one word. */
export function chipWords(a: Allergy): { certainty: string; kind: string } {
  return { certainty: t(CERTAINTY_CHIP[certaintyOf(a)]), kind: t(KIND_CHIP[kindOf(a)]) };
}

/** The name in lists: what the person typed, unless they picked a suggestion. */
export const entryName = (a: Pick<Allergy, 'allergenAsTyped' | 'matchedName'>): string => a.matchedName || a.allergenAsTyped;

const severityWord = (s: Severity | null | undefined): string | null => (s ? t(SEVERITY_KEYS[s]) : null);

/** The most severe reaction (first among equals); the older single reaction when no row exists. */
function lead(a: Allergy): { what: string | null; severity: Severity | null; year: number | null; month: number | null } | null {
  const rows = reactionsOf(a);
  if (rows.length > 0) {
    let best = rows[0]!;
    for (const r of rows) if (RANK[r.severity ?? 'NOT_SURE'] > RANK[best.severity ?? 'NOT_SURE'] && r.severity) best = r;
    return { what: best.whatHappened?.trim() || null, severity: best.severity ?? null, year: best.when?.year ?? null, month: best.when?.month ?? null };
  }
  if (a.reaction?.trim() || a.severity) return { what: a.reaction?.trim() || null, severity: a.severity ?? null, year: null, month: null };
  return null;
}

/** The most severe reaction is Severe: the row gets an amber marker on its left edge (no alarm, PR-02 §2). */
export const isSevere = (a: Allergy): boolean => lead(a)?.severity === 'SEVERE';

/** "Rash, swelling · Severe · 2019 · +1 more": the most severe reaction, how many others. */
export function rowLine(a: Allergy): string {
  const first = lead(a);
  if (!first) return t('pr2.rowNoReaction');
  const others = reactionsOf(a).length - 1;
  const when = first.year === null ? (reactionsOf(a).length > 0 ? t('pr2.whenNotSure') : null) : String(first.year);
  return [first.what, severityWord(first.severity), when, others > 0 ? t('pr2.rowMore', { count: others }) : null].filter(Boolean).join(' · ');
}

/** The source line of a row: only when it is not "you" (PR-02 §2). */
export function rowSource(a: Allergy): string | null {
  if (a.source !== 'DOCUMENT') return null;
  return a.editedFromDocument ? t('pr2.fromDocumentEdited') : t('pr2.fromDocument');
}

export function spokenRow(a: Allergy): string {
  const w = chipWords(a);
  return t('pr2.rowSpokenFull', { name: entryName(a), certainty: w.certainty, kind: w.kind, detail: rowLine(a) });
}

/** "Jun 2019", "2019", or null when the person gave no date. */
export const whenText = (r: Pick<Reaction, 'when'>): string | null => placedText(r.when?.year, r.when?.month);

/** "Jun 2019 · Treated by a doctor": the second line of a reaction. */
export function reactionWhenDone(r: Reaction): string {
  const done = r.whatWasDone ? (r.whatWasDone === 'OTHER' && r.whatWasDoneNote?.trim() ? r.whatWasDoneNote.trim() : t(`pr2.done.${r.whatWasDone}` as StringKey)) : null;
  return [whenText(r) ?? t('pr2.whenNotSure'), done].filter(Boolean).join(' · ');
}

/** "Swelling · Severe": the first line of a reaction. */
export function reactionHead(r: Reaction): string {
  return [r.whatHappened?.trim() || null, severityWord(r.severity)].filter(Boolean).join(' · ') || t('pr2.rowNoReaction');
}

/** Newest first (the server sends them that way; a stamp, when there is one, decides). */
export function newestFirst(rows: readonly Reaction[]): Reaction[] {
  return [...rows].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
}

// ---- History and the Removed list -------------------------------------------------------------------------

const MONTH_NAMES: StringKey[] = MONTH_KEYS;

/** "16 Nov 2026" from an ISO time, in the phone's own zone. */
export function dayMonthYear(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${t(MONTH_NAMES[d.getMonth()]!)} ${d.getFullYear()}`;
}

const HISTORY_KEYS: Record<string, StringKey> = {
  ALLERGY_CREATED: 'pr2.history.ALLERGY_CREATED',
  ALLERGY_UPDATED: 'pr2.history.ALLERGY_UPDATED',
  ALLERGY_RESTORED: 'pr2.history.ALLERGY_RESTORED',
  ALLERGY_REACTION_ADDED: 'pr2.history.ALLERGY_REACTION_ADDED',
  ALLERGY_REACTION_UPDATED: 'pr2.history.ALLERGY_REACTION_UPDATED',
  ALLERGY_REACTION_DELETED: 'pr2.history.ALLERGY_REACTION_DELETED',
};

/** "Added 16 Nov 2026", "Edited 3 Dec 2026", oldest first. Codes the app doesn't know are left out, not guessed at. */
export function historyLines(history: readonly { action: string; at: string }[]): string[] {
  return [...history]
    .sort((a, b) => a.at.localeCompare(b.at))
    .flatMap((h) => {
      const key = HISTORY_KEYS[h.action];
      return key ? [t(key, { date: dayMonthYear(h.at) })] : [];
    });
}

/** "Removed 2 Dec 2026 · A doctor ruled it out". */
export function removedLine(r: RemovedAllergy): string {
  const reason = r.removalReason ? t(`pr2.reason.${r.removalReason}` as StringKey) : null;
  return [t('pr2.removedOn', { date: dayMonthYear(r.removedAt) }), reason].filter(Boolean).join(' · ');
}

// ---- The form (Screen C) and one reaction -------------------------------------------------------------------

export type TypeChoice = AllergenCategory | 'OTHER';
export const TYPE_CHOICES: readonly TypeChoice[] = ['MEDICINE', 'FOOD', 'ENVIRONMENT', 'OTHER'];
export const KINDS: readonly AllergyKind[] = ['ALLERGY', 'SIDE_EFFECT', 'NOT_SURE'];
export const CERTAINTIES: readonly AllergyCertainty[] = ['SUSPECTED', 'CONFIRMED'];
export const DONE_CHOICES: readonly WhatWasDone[] = ['STOPPED_IT', 'TREATED_BY_DOCTOR', 'HOSPITAL_VISIT', 'NOTHING', 'OTHER'];
export const HAPPENED = ['rash', 'hives', 'itching', 'swelling', 'breathing', 'vomiting', 'diarrhoea', 'dizziness'] as const;
export const SEVERITIES: readonly Severity[] = ['MILD', 'MODERATE', 'SEVERE', 'NOT_SURE'];

const happenedLabel = (key: (typeof HAPPENED)[number]): string => t(`pr2.happened.${key}` as StringKey);

export interface ReactionDraft {
  /** Set while editing a saved reaction. */
  id: string | null;
  happened: string[];
  other: string;
  severity: Severity | null;
  year: string;
  month: number | null;
  done: WhatWasDone | null;
  doneNote: string;
}

export const EMPTY_REACTION: ReactionDraft = { id: null, happened: [], other: '', severity: null, year: '', month: null, done: null, doneNote: '' };

export interface EntryDraft {
  editingId: string | null;
  /** Exactly what the person typed. */
  typed: string;
  /** The suggestion they picked; typing again clears it (rule 12). */
  match: AllergenSuggestion | null;
  type: TypeChoice | null;
  /** Nothing is preselected: both must be chosen (PR-02 §1). */
  kind: AllergyKind | null;
  certainty: AllergyCertainty | null;
  notes: string;
  /** The first reaction of a new entry. */
  reaction: ReactionDraft;
}

export const EMPTY_ENTRY: EntryDraft = { editingId: null, typed: '', match: null, type: null, kind: null, certainty: null, notes: '', reaction: EMPTY_REACTION };

export const typeAllergen = (d: EntryDraft, text: string): EntryDraft => ({ ...d, typed: text, match: null });

/** Picking a suggestion keeps what was typed; the type follows the suggestion. */
export const pickSuggestion = (d: EntryDraft, s: AllergenSuggestion): EntryDraft => ({ ...d, match: s, type: s.category });

/** "Add "Penic" as typed" is offered unless the typing exactly matches a suggestion. */
export function showAddAsTyped(d: Pick<EntryDraft, 'typed' | 'match'>, suggestions: readonly AllergenSuggestion[]): boolean {
  const typed = d.typed.trim();
  if (!typed || d.match) return false;
  return !suggestions.some((s) => s.name.toLowerCase() === typed.toLowerCase());
}

export function draftFromAllergy(a: Allergy): EntryDraft {
  return {
    editingId: a.id,
    typed: a.allergenAsTyped,
    match: a.matchedName && a.category ? { name: a.matchedName, category: a.category } : null,
    type: a.category ?? null,
    kind: kindOf(a),
    // An entry with no answer to "how sure" asks again; it is never assumed Confirmed.
    certainty: howSureAnswered(a) ? certaintyOf(a) : null,
    notes: a.notes ?? '',
    reaction: EMPTY_REACTION,
  };
}

/** Splits what was saved back into the chips and the free words. */
export function reactionDraftFrom(r: Reaction): ReactionDraft {
  const known = new Map(HAPPENED.map((k) => [happenedLabel(k).toLowerCase(), happenedLabel(k)]));
  const parts = (r.whatHappened ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  const happened = parts.filter((p) => known.has(p.toLowerCase())).map((p) => known.get(p.toLowerCase())!);
  const other = parts.filter((p) => !known.has(p.toLowerCase())).join(', ');
  return {
    id: r.id,
    happened,
    other,
    severity: r.severity ?? null,
    year: r.when?.year ? String(r.when.year) : '',
    month: r.when?.year ? r.when.month ?? null : null,
    done: (r.whatWasDone as WhatWasDone | null) ?? null,
    doneNote: r.whatWasDoneNote ?? '',
  };
}

export type ReactionErrors = { year?: StringKey; month?: StringKey };

/** A year is four digits from 1900, never in the future; a month needs a year. A blank year is "not sure". */
export function reactionErrors(d: ReactionDraft, now: Date): ReactionErrors {
  const errors: ReactionErrors = {};
  const text = d.year.trim();
  if (text !== '') {
    const y = /^\d{4}$/.test(text) ? Number(text) : NaN;
    if (Number.isNaN(y) || y < 1900 || y > now.getFullYear()) errors.year = 'pr2.rx.errorYear';
  } else if (d.month !== null) errors.month = 'pr2.rx.errorMonth';
  return errors;
}

export function reactionHasContent(d: ReactionDraft): boolean {
  return d.happened.length > 0 || d.other.trim() !== '' || d.severity !== null || d.year.trim() !== '' || d.done !== null;
}

/** The body, or null when nothing was said (the server refuses an empty reaction). */
export function reactionBody(d: ReactionDraft): ReactionInput | null {
  if (!reactionHasContent(d)) return null;
  const what = [...d.happened, ...(d.other.trim() ? [d.other.trim()] : [])].join(', ');
  const year = d.year.trim() === '' ? null : Number(d.year.trim());
  return {
    whatHappened: what === '' ? null : what,
    severity: d.severity,
    when: year === null ? null : { year, month: d.month },
    whatWasDone: d.done,
    whatWasDoneNote: d.done === 'OTHER' && d.doneNote.trim() ? d.doneNote.trim() : null,
  };
}

export const canSaveReaction = (d: ReactionDraft, now: Date): boolean => {
  const e = reactionErrors(d, now);
  return reactionHasContent(d) && !e.year && !e.month;
};

const categoryOf = (d: EntryDraft): AllergenCategory | null => {
  const type = d.type ?? d.match?.category ?? null;
  return type === null || type === 'OTHER' ? null : type;
};

/** The three required fields (PR-02 §1): the cause, the kind and how sure. */
export type Missing = 'cause' | 'kind' | 'sure';
export function missingFields(d: EntryDraft): Missing[] {
  return [d.typed.trim() === '' ? 'cause' : null, d.kind === null ? 'kind' : null, d.certainty === null ? 'sure' : null].filter((m): m is Missing => m !== null);
}

export function canSaveEntry(d: EntryDraft, now: Date): boolean {
  const e = reactionErrors(d.reaction, now);
  return missingFields(d).length === 0 && !e.year && !e.month;
}

export function missingLine(d: EntryDraft): string | null {
  const m = missingFields(d);
  if (m.length === 0) return null;
  return t('pr2.form.missing', { what: m.map((k) => t(`pr2.form.missing.${k}` as StringKey)).join(', ') });
}

/** POST body. Kind and how sure are always sent: the person chose them. */
export function createBody(d: EntryDraft): AllergyInput {
  const body: AllergyInput = { allergenAsTyped: d.typed.trim(), kind: d.kind!, certainty: d.certainty! };
  if (d.match) body.matchedName = d.match.name;
  const category = categoryOf(d);
  if (category) body.category = category;
  if (d.notes.trim()) body.notes = d.notes.trim();
  const reaction = reactionBody(d.reaction);
  if (reaction) body.reactions = [reaction];
  return body;
}

/**
 * The body that adds the reaction to the entry already listed. Kind and how sure are left out on purpose:
 * the entry keeps what it says, and Suspected and Confirmed are never merged (the server refuses a difference).
 */
export function mergeBody(d: EntryDraft): AllergyInput {
  const body: AllergyInput = { allergenAsTyped: d.typed.trim(), mergeIntoExisting: true };
  if (d.match) body.matchedName = d.match.name;
  const reaction = reactionBody(d.reaction);
  if (reaction) body.reactions = [reaction];
  return body;
}

/** PATCH body: a part the person emptied is sent as null, so it is cleared. */
export function patchBody(d: EntryDraft): AllergyInput {
  return {
    allergenAsTyped: d.typed.trim(),
    matchedName: d.match?.name ?? null,
    category: categoryOf(d),
    kind: d.kind ?? undefined,
    certainty: d.certainty ?? undefined,
    notes: d.notes.trim() === '' ? null : d.notes.trim(),
  };
}

export const entryIsDirty = (a: EntryDraft, b: EntryDraft): boolean => JSON.stringify(a) !== JSON.stringify(b);

// ---- What the server said when it refused ---------------------------------------------------------------------------

export type SaveRefusal = { kind: 'listed'; existingId: string } | { kind: 'differs'; existingId: string } | { kind: 'failed' };

/** "Already in your list" and "says something different" carry the existing entry's id in `details`. */
export function refusalOf(err: unknown): SaveRefusal {
  if (err instanceof ApiError && err.statusCode === 409) {
    const id = (err.details as { existingId?: unknown } | undefined)?.existingId;
    if (typeof id === 'string') {
      if (err.code === 'ALLERGY_ALREADY_LISTED') return { kind: 'listed', existingId: id };
      if (err.code === 'ALLERGY_DIFFERS') return { kind: 'differs', existingId: id };
    }
  }
  return { kind: 'failed' };
}

export const isNotFound = (err: unknown): boolean => err instanceof ApiError && err.statusCode === 404;

/**
 * A medicine of the person's with this name whose stored status says it is not running. "Active" is left unsaid:
 * the list gives the stored status, which does not yet know an end date has passed.
 */
export function medicineStatusWord(status: string): string | null {
  switch (status) {
    case 'PAUSED': return t('courseStatus.paused');
    case 'DISCONTINUED': return t('courseStatus.stopped');
    case 'COMPLETED': return t('courseStatus.completed');
    case 'INACTIVE': return t('courseStatus.inactive');
    default: return null;
  }
}
