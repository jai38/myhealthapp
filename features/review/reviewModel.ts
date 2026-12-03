// S-RX-03 v1.0 rules (LOCKED 2026-11-22, designes/design/specs/S-RX-03-confirm-and-verify.md):
// item marks, what Confirm needs, eligibility for S-RX-04 (§11), the record status (§12) and the
// save buttons (§10). Pure functions, so the clinical rules have their own tests.
//
// Never: guess a missing value, expand "1-0-1", convert units, or treat strength as the amount
// taken (MF-D07, RX-MAT-12). A flagged field needs the person's own value before Confirm.
import { t, type StringKey } from '../../design/strings';
import type { DocumentCategory, VerificationStatus } from '../../services/records/records-types';
import {
  BASIC_FIELDS,
  DETAIL_FIELDS,
  DIAGNOSIS_FIELDS,
  FOLLOW_UP_FIELDS,
  MEDICINE_FIELDS,
  type Field,
  type FieldKey,
  type Item,
  type ItemGroup,
  type SaveRequest,
  type Transcription,
} from '../../services/review/review-types';

export const ESSENTIAL_MEDICINE_FIELDS: FieldKey[] = ['name', 'strength', 'form', 'amount', 'frequency', 'timing', 'duration'];
export const MORE_MEDICINE_FIELDS: FieldKey[] = ['route', 'instructions', 'startDate', 'endDate', 'asNeeded'];
/** §11, until clinical validation (OPEN-3): what blocks going on to S-RX-04. */
export const BLOCKING_FIELDS: FieldKey[] = ['name', 'strength', 'amount', 'frequency'];

export const GROUP_FIELDS: Record<ItemGroup, readonly FieldKey[]> = {
  DETAILS: DETAIL_FIELDS,
  MEDICINE: MEDICINE_FIELDS,
  FOLLOW_UP: FOLLOW_UP_FIELDS,
  DIAGNOSIS: DIAGNOSIS_FIELDS,
  BASIC: BASIC_FIELDS,
};

export const fieldLabel = (key: FieldKey): string => t(`rx03.field.${key}` as StringKey);

export function field(item: Item, key: FieldKey): Field | undefined {
  return item.fields.find((f) => f.key === key);
}

export const valueOf = (item: Item, key: FieldKey): string | null => field(item, key)?.value ?? null;

/** The card title: the value the person sees as the name, else the line as written. */
export function itemTitle(item: Item): string {
  switch (item.group) {
    case 'DETAILS':
      return t('rx03.group.details');
    case 'MEDICINE':
      return valueOf(item, 'name') ?? field(item, 'name')?.valueAsWritten ?? item.asWritten ?? t('rx03.unnamedMedicine');
    case 'FOLLOW_UP':
      return valueOf(item, 'what') ?? item.asWritten ?? t('rx03.unnamedFollowUp');
    case 'DIAGNOSIS':
      return valueOf(item, 'text') ?? item.asWritten ?? t('rx03.unnamedDiagnosis');
    case 'BASIC':
      return valueOf(item, 'title') ?? t('rx03.group.basic');
  }
}

/** One line under the title, joined from what is there; nothing is filled in. */
export function itemSummary(item: Item): string | null {
  const v = (k: FieldKey) => valueOf(item, k) ?? field(item, k)?.valueAsWritten ?? null;
  const parts =
    item.group === 'MEDICINE'
      ? [v('strength'), v('form'), v('amount'), v('frequency')]
      : item.group === 'FOLLOW_UP'
        ? [v('when')]
        : item.group === 'DETAILS'
          ? [v('documentDate') ?? t('rx03.noDate'), v('doctor')]
          : [];
  const text = parts.filter((p): p is string => Boolean(p && p.trim())).join(' · ');
  return text || null;
}

export type ItemChip = 'needsCheck' | 'confirmed' | 'edited' | 'unable' | 'removed';

export function itemChip(item: Item): ItemChip {
  switch (item.mark) {
    case 'CONFIRMED':
      return 'confirmed';
    case 'EDITED':
      return 'edited';
    case 'UNABLE':
      return 'unable';
    case 'REMOVED':
      return 'removed';
    default:
      return 'needsCheck';
  }
}

export const isFlagged = (f: Field) => f.flag !== null;
export const isResolved = (item: Item) => item.mark === 'CONFIRMED' || item.mark === 'EDITED';
const counted = (items: Item[]) => items.filter((i) => i.mark !== 'REMOVED');

/** A flagged field still holding only Ayoreni's reading. */
export const waitsForPerson = (f: Field) => isFlagged(f) && f.source !== 'EDITED' && f.source !== 'NOT_ON_DOCUMENT';

export function needsAttention(item: Item): boolean {
  if (item.mark === 'UNABLE') return true;
  return item.mark === 'NEEDS_CHECK' && item.fields.some(waitsForPerson);
}

/** Confirm needs the person's own value for every flagged field, and a name for an added line. */
export function canConfirm(item: Item): boolean {
  if (item.fields.some(waitsForPerson)) return false;
  const key: FieldKey | null = item.group === 'MEDICINE' ? 'name' : item.group === 'FOLLOW_UP' ? 'what' : item.group === 'DIAGNOSIS' ? 'text' : null;
  if (key && item.addedByPerson && !valueOf(item, key)?.trim()) return false;
  return true;
}

export function setFieldValue(item: Item, key: FieldKey, value: string): Item {
  const text = value.trim() === '' ? null : value;
  return {
    ...item,
    fields: item.fields.map((f) => (f.key === key ? { ...f, value: text, source: 'EDITED' as const } : f)),
  };
}

export function setNotOnDocument(item: Item, key: FieldKey): Item {
  return { ...item, fields: item.fields.map((f) => (f.key === key ? { ...f, value: null, source: 'NOT_ON_DOCUMENT' as const } : f)) };
}

export function confirmItem(item: Item): Item {
  if (!canConfirm(item)) return item;
  const edited = item.addedByPerson || item.fields.some((f) => f.source === 'EDITED');
  return { ...item, mark: edited ? 'EDITED' : 'CONFIRMED' };
}

export const markUnable = (item: Item): Item => ({ ...item, mark: 'UNABLE' });
export const removeItem = (item: Item): Item => ({ ...item, mark: 'REMOVED' });

let added = 0;
/** "+ Add an item we missed": typed by the person from the original. */
export function newItem(group: ItemGroup): Item {
  added += 1;
  return {
    id: `added-${group.toLowerCase()}-${added}`,
    group,
    asWritten: null,
    crop: null,
    fields: GROUP_FIELDS[group].map((key) => ({ key, valueAsWritten: null, value: null, source: 'NOT_ON_DOCUMENT' as const, flag: null, crop: null })),
    mark: 'NEEDS_CHECK',
    addedByPerson: true,
    badges: [],
    sharedInstructionUnresolved: false,
  };
}

// ---- Eligibility (§11) ---------------------------------------------------------------------------

export type Blocker = FieldKey | 'sharedInstruction' | 'notConfirmed';

export function blockers(item: Item): Blocker[] {
  if (item.group !== 'MEDICINE') return [];
  if (!isResolved(item)) return ['notConfirmed'];
  const asNeeded = Boolean(valueOf(item, 'asNeeded'));
  const missing = BLOCKING_FIELDS.filter((k) => !(k === 'frequency' && asNeeded) && !valueOf(item, k));
  return item.sharedInstructionUnresolved ? [...missing, 'sharedInstruction'] : missing;
}

export const isEligible = (item: Item) => item.group === 'MEDICINE' && blockers(item).length === 0;

export function blockerText(b: Blocker): string {
  if (b === 'sharedInstruction') return t('rx03.blocker.shared');
  if (b === 'notConfirmed') return t('rx03.blocker.notConfirmed');
  return t('rx03.blocker.field', { field: fieldLabel(b) });
}

// ---- Progress and status (§6, §12) ---------------------------------------------------------------

export function progress(items: Item[]): { checked: number; total: number; attention: number } {
  const live = counted(items);
  return { checked: live.filter(isResolved).length, total: live.length, attention: live.filter(needsAttention).length };
}

export function progressText(items: Item[]): string {
  const p = progress(items);
  const base = t('rx03.progress', { checked: p.checked, total: p.total });
  return p.attention > 0 ? `${base} · ${t('rx03.attention', { count: p.attention })}` : base;
}

/** RX-VER-01. Verified only when everything that needs review is confirmed. */
export function recordStatus(items: Item[], opts: { medicinesUnreadable?: boolean } = {}): VerificationStatus {
  const live = counted(items);
  const done = live.filter(isResolved).length;
  if (done === 0) return 'UNVERIFIED';
  if (done === live.length && !opts.medicinesUnreadable) return 'VERIFIED';
  return 'PARTIALLY_VERIFIED';
}

// ---- Save buttons (§10) and Sheet P ---------------------------------------------------------------

export type PrimarySave = 'medicines' | 'followUps' | 'verifyLater' | 'record';
export type SecondarySave = 'recordOnly' | 'keepChecking' | null;

export function saveButtons(category: DocumentCategory, items: Item[]): { primary: PrimarySave; secondary: SecondarySave } {
  if (category !== 'PRESCRIPTION') return { primary: 'record', secondary: null };
  const live = counted(items);
  if (live.some(isEligible)) return { primary: 'medicines', secondary: 'recordOnly' };
  if (live.some((i) => i.group === 'FOLLOW_UP' && isResolved(i))) return { primary: 'followUps', secondary: 'recordOnly' };
  if (!live.some(isResolved)) return { primary: 'verifyLater', secondary: 'keepChecking' };
  return { primary: 'verifyLater', secondary: 'recordOnly' };
}

export const unresolved = (items: Item[]) => counted(items).filter((i) => !isResolved(i));

/** Sheet P summary: "3 of 4 medicines confirmed · 1 detail Unable to Verify". */
export function pendingSummary(items: Item[]): string {
  const live = counted(items);
  const meds = live.filter((i) => i.group === 'MEDICINE');
  const parts: string[] = [];
  if (meds.length > 0) parts.push(t('rx03.p.medicines', { done: meds.filter(isResolved).length, total: meds.length }));
  const unable = live.filter((i) => i.mark === 'UNABLE').length;
  if (unable > 0) parts.push(t('rx03.p.unable', { count: unable }));
  const left = live.filter((i) => i.mark === 'NEEDS_CHECK').length;
  if (left > 0) parts.push(t('rx03.p.left', { count: left }));
  return parts.join(' · ');
}

export const eligibleCount = (items: Item[]) => counted(items).filter(isEligible).length;

/** What the save sends: every line with its state; nothing read is sent as checked unless it was. */
export function saveItems(items: Item[]): NonNullable<SaveRequest['items']> {
  return items.map((i) => ({
    id: i.addedByPerson ? null : i.id,
    group: i.group,
    mark: i.mark,
    addedByPerson: i.addedByPerson,
    fields: i.fields.map((f) => ({ key: f.key, value: f.value, source: f.source })),
  }));
}

export function groupedItems(tr: Transcription, items: Item[]): { group: ItemGroup; items: Item[] }[] {
  const order: ItemGroup[] = tr.category === 'PRESCRIPTION' ? ['DETAILS', 'MEDICINE', 'FOLLOW_UP', 'DIAGNOSIS'] : ['BASIC'];
  return order.map((group) => ({ group, items: items.filter((i) => i.group === group) }));
}

/** The source of a field's value, as Sheet I words it (§6.4). */
export function sourceText(f: Field, category: DocumentCategory): string {
  switch (f.source) {
    case 'READ':
      return t('rx03.src.read');
    case 'EDITED':
      return t('rx03.src.edited');
    case 'UNABLE':
      return t('rx03.src.unable');
    case 'NOT_ON_DOCUMENT':
      return category === 'PRESCRIPTION' ? t('rx03.src.notOnRx') : t('rx03.src.notOnDoc');
  }
}
