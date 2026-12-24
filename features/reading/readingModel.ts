// The rules of the reading flow, as pure functions (Plan v2 Phase 5 T2). The screens stay thin and
// these carry the tests.
//
// Rules kept here:
//   - The app never works out a verification status: it shows the one the server sent (D3). What it
//     does count, from the items on screen, is only what the screen itself lists (the Save sheet).
//   - AI output is a draft. Nothing is shown as confirmed unless its state says so.
//   - No guessing: a value that is missing stays missing; a date that is unknown says so and is
//     never the upload date. Nothing is expanded or converted, and no confidence is ever shown.
//   - "No medicines" is said only when the server saw an explicit none (RX-MAT-17).
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { HealthRecord } from '../../services/records/health-records-service';
import type {
  CropBox,
  DocumentType,
  FieldEdit,
  FieldEdits,
  ItemState,
  Reading,
  ReadingField,
  ReadingItem,
  ReadingProgress,
  VerificationStatus,
} from '../../services/records/reading-types';
import { parseYmd } from '../recordsLibrary/recordsModel';
import { TYPE_META, fieldDefFor, type FieldDef } from './typeRegistry';

const k = (key: string) => t(key as StringKey);

// ---- Items and fields ------------------------------------------------------------------------------

export const isRemoved = (item: ReadingItem) => item.state === 'removed';
export const activeItems = (reading: Pick<Reading, 'items'>): ReadingItem[] => reading.items.filter((i) => !isRemoved(i));

/** Checked = confirmed, edited, added by the person or marked not on the document (api.md). */
export const isChecked = (state: ItemState) => state === 'confirmed' || state === 'edited' || state === 'added_by_you' || state === 'not_on_document';
export const isUnresolved = (state: ItemState) => state === 'needs_check' || state === 'unable_to_verify';

export function fieldOf(item: ReadingItem, key: string): ReadingField | undefined {
  return item.fields.find((x) => x.key === key);
}

/** The value in force: what the person typed, else Ayoreni's reading, else nothing. Never guessed. */
export function valueOf(item: ReadingItem, key: string): string | null {
  const field = fieldOf(item, key);
  if (!field) return null;
  const v = field.value ?? (field.source === 'edited' ? field.userValue : field.source === 'read' ? field.readValue : null);
  return v !== null && v.trim() !== '' ? v : null;
}

export const hasUnclear = (item: ReadingItem) => item.fields.some((x) => x.unclear);

/**
 * DA-17 (rule 13): a field the reading was not sure of. The server's own per-field `unclear` mark, a field it could
 * not verify, or a literal or read value holding a "?" (the page or the model showing doubt, as in "6?5 mg"). A value
 * the person typed, or marked not on the document, is settled.
 */
export function isUnsure(field: ReadingField | undefined): boolean {
  if (!field) return false;
  if (field.source === 'edited' || field.source === 'not_on_document') return false;
  if (field.unclear || field.source === 'unable') return true;
  return (field.asWritten ?? '').includes('?') || (field.readValue ?? '').includes('?');
}

/** The fields each kind's card flags one by one (DA-17): for a medicine, at least name, strength, amount and how often. */
const KEY_FIELDS: Record<string, readonly string[]> = {
  medicine: ['medicineName', 'strength', 'amount', 'frequency'],
};

export type FieldFlagKind = 'unsure' | 'notRead';
export interface FieldFlag {
  key: string;
  flag: FieldFlagKind;
  /** The value as read, for an unsure field; null when nothing was read. */
  value: string | null;
}

/**
 * The key fields of an item still to check that need a look, each on its own: "unsure" (see isUnsure) or "notRead"
 * (nothing read, and not marked absent). An empty value is never shown as a clean one. Checked items have none.
 */
export function fieldFlags(item: ReadingItem): FieldFlag[] {
  if (!isUnresolved(item.state)) return [];
  const out: FieldFlag[] = [];
  for (const key of KEY_FIELDS[item.kind] ?? []) {
    const field = fieldOf(item, key);
    const value = valueOf(item, key);
    if (isUnsure(field)) out.push({ key, flag: 'unsure', value });
    else if (value === null && field?.source !== 'not_on_document') out.push({ key, flag: 'notRead', value: null });
  }
  return out;
}

const hasUnsure = (item: ReadingItem) => item.fields.some(isUnsure);

/** The chip an item card carries: icon and word, never colour alone. */
export type ItemChipKind = 'needsCheck' | 'needsAttention' | 'confirmed' | 'edited' | 'unable' | 'notOnDocument' | 'addedByYou';

export function itemChip(item: ReadingItem): ItemChipKind {
  switch (item.state) {
    case 'confirmed':
      return 'confirmed';
    case 'edited':
      return 'edited';
    case 'unable_to_verify':
      return 'unable';
    case 'not_on_document':
      return 'notOnDocument';
    case 'added_by_you':
      return 'addedByYou';
    default:
      // DA-17: anything the reading was unsure of makes the card "Needs attention", not the plain "Needs check".
      return hasUnclear(item) || hasUnsure(item) ? 'needsAttention' : 'needsCheck';
  }
}

/** A line is "needs attention" when it is unresolved and something in it was not read clearly. */
export const needsAttention = (item: ReadingItem) => !isRemoved(item) && (item.state === 'unable_to_verify' || (item.state === 'needs_check' && hasUnclear(item)));

/** The field each kind is named by (the same field the server requires when a line is added). */
const MAIN_FIELD: Record<string, string> = {
  medicine: 'medicineName',
  details: 'nameOnDocument',
  result: 'testName',
  narrative: 'title',
  table: 'title',
  vital: 'name',
  procedure: 'name',
  dose: 'vaccineName',
  total: 'label',
  amount: 'label',
  line: 'description',
  extra: 'label',
};

/** The card's title: what was written, as written. A line with no readable name says so. */
export function itemTitle(item: ReadingItem): string {
  const main = valueOf(item, MAIN_FIELD[item.kind] ?? 'text');
  if (main) return main;
  if (item.kind === 'narrative' || item.kind === 'table') {
    const text = valueOf(item, 'text');
    if (text) return text;
  }
  if (item.asWritten) return item.asWritten;
  return item.kind === 'medicine' ? t('reading.item.nameUnclear') : t('reading.item.textUnclear');
}

const join = (parts: Array<string | null | undefined>, sep = ' · ') => parts.filter((x): x is string => !!x).join(sep);

/** "500 mg tablet · 1-0-1": the values as written, joined. Nothing is expanded or converted (D5). */
export function itemSubtitle(item: ReadingItem): string {
  switch (item.kind) {
    case 'medicine': {
      const strength = fieldOf(item, 'strength');
      const parts: string[] = [];
      const s = valueOf(item, 'strength');
      // DA-17: an unsure strength is never shown as a clean value here; its own amber line shows what was read.
      if (s && !isUnsure(strength)) parts.push([s, valueOf(item, 'form')].filter(Boolean).join(' '));
      else if (strength?.unclear || isUnsure(strength)) parts.push(t('reading.item.strengthUnclear'));
      else if (valueOf(item, 'form')) parts.push(valueOf(item, 'form')!);
      const dose = [valueOf(item, 'amount'), valueOf(item, 'frequency')].filter(Boolean).join(' ');
      if (dose) parts.push(dose);
      return parts.join(' · ');
    }
    case 'test':
    case 'followup':
    case 'referral': {
      const timing = valueOf(item, 'timing');
      return timing ? t('reading.item.timing', { timing }) : '';
    }
    case 'diagnosis':
      return valueOf(item, 'label') ?? '';
    case 'procedure':
      return join([formatDocumentDate(valueOf(item, 'date')) ?? valueOf(item, 'date'), valueOf(item, 'surgeon')]);
    case 'vital':
      return join([valueOf(item, 'value'), valueOf(item, 'unit')], ' ');
    case 'dose': {
      // T07-11: the date as written; a partial date stays partial.
      const date = valueOf(item, 'dateGiven');
      return date ? formatDocumentDate(date) ?? date : '';
    }
    case 'extra': {
      const v = valueOf(item, 'value');
      return v ? `“${v}”` : '';
    }
    default:
      return '';
  }
}

// ---- Dates -----------------------------------------------------------------------------------------

const DATE_INPUT = /^\d{4}(-\d{2}(-\d{2})?)?$/;

/** What the server accepts for a date field: YYYY-MM-DD, YYYY-MM or YYYY, and a real calendar date. */
export function isValidDateInput(raw: string): boolean {
  const v = raw.trim();
  if (!DATE_INPUT.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number) as [number, number | undefined, number | undefined];
  if (y < 1900 || y > 2100) return false;
  if (m !== undefined && (m < 1 || m > 12)) return false;
  if (d !== undefined) {
    const last = new Date(Date.UTC(y, m!, 0)).getUTCDate();
    if (d < 1 || d > last) return false;
  }
  return true;
}

/** "18 Nov 2026", "Nov 2026" or "2026" from a document date. Never today: no date reads as null. */
export function formatDocumentDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  const full = parseYmd(v);
  if (full && /^\d{4}-\d{2}-\d{2}$/.test(v)) return `${full.d} ${k(`month.${full.m}`)} ${full.y}`;
  const ym = /^(\d{4})-(\d{2})$/.exec(v);
  if (ym && Number(ym[2]) >= 1 && Number(ym[2]) <= 12) return `${k(`month.${Number(ym[2])}`)} ${ym[1]}`;
  if (/^\d{4}$/.test(v)) return v;
  return null;
}

// ---- Counts, hints and progress --------------------------------------------------------------------

export function countKinds(reading: Pick<Reading, 'items'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const item of activeItems(reading)) out[item.kind] = (out[item.kind] ?? 0) + 1;
  return out;
}

function plural(count: number, one: StringKey, many: StringKey) {
  return count === 1 ? t(one, { count }) : t(many, { count });
}

/** "We found 3 medicines and 1 test. You'll check them next." Shown as what was read, not as fact. */
export function typeHint(reading: Reading, type: DocumentType | null): string | null {
  if (type === 'genetic_report') return t('reading.hint.genetic');
  if (type !== 'prescription' || !reading.contentRead) return null;
  const n = countKinds(reading);
  const parts: string[] = [];
  if (n.medicine) parts.push(plural(n.medicine, 'reading.count.medicineOne', 'reading.count.medicineMany'));
  if (n.test) parts.push(plural(n.test, 'reading.count.testOne', 'reading.count.testMany'));
  if (n.followup) parts.push(plural(n.followup, 'reading.count.followupOne', 'reading.count.followupMany'));
  if (parts.length === 0) return t('reading.hint.nothingFound');
  const list = parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(', ')} ${t('reading.and')} ${parts[parts.length - 1]}`;
  return t('reading.hint.found', { list });
}

/** "2 of 4 items checked · 1 needs attention": counts items, not fields (S-RX-03 §6). */
export function progressLine(progress: ReadingProgress): string {
  const base = t('reading.progress', { checked: progress.checked, total: progress.total });
  if (progress.needAttention <= 0) return base;
  return `${base} · ${progress.needAttention === 1 ? t('reading.progress.attentionOne') : t('reading.progress.attention', { count: progress.needAttention })}`;
}

// ---- Sections: none is not unreadable (RX-MAT-17) ------------------------------------------------

export type SectionView =
  | { kind: 'items' }
  /** The document clearly has none, and the person has not answered yet. */
  | { kind: 'none' }
  /** The person said "That's right". */
  | { kind: 'noneConfirmed' }
  /** The section could not be read. Never worded as "No medicines". */
  | { kind: 'unreadable' }
  /** The person marked the empty section Unable to Verify. */
  | { kind: 'unable' }
  /** Never read (saved without AI reading): nothing found and nothing failed. */
  | { kind: 'notRead' }
  /** The person removed every item that was read. */
  | { kind: 'removedAll' }
  /** A section with no items that nothing says is a problem. */
  | { kind: 'empty' };

export function sectionView(reading: Reading, group: string): SectionView {
  const items = activeItems(reading).filter((i) => i.group === group);
  if (items.length > 0) return { kind: 'items' };
  const section = reading.sections[group];
  if (section?.decision === 'none') return { kind: 'noneConfirmed' };
  if (section?.decision === 'unable') return { kind: 'unable' };
  if (reading.items.some((i) => i.group === group && isRemoved(i))) return { kind: 'removedAll' };
  // Nothing was read, so nothing "couldn't be read": the section is just empty, waiting to be typed.
  if (reading.readingStatus === 'failed' && !reading.failureCode) return { kind: 'notRead' };
  // A restricted record is never sent for reading: 'read' with no content read is never "there are none".
  if (reading.readingStatus === 'read' && !reading.contentRead) return { kind: 'notRead' };
  if (section?.found === 'none') return { kind: 'none' };
  if (section?.found === 'unreadable') return { kind: 'unreadable' };
  return { kind: 'empty' };
}

// ---- Sheet I: what must be settled before Confirm ----------------------------------------------------

export type Drafts = Record<string, FieldEdit>;

export const isNotOnDocumentDraft = (d: FieldEdit | undefined): d is { notOnDocument: true } => typeof d === 'object' && d !== null && d.notOnDocument === true;

/** Fields the person must still settle: unclear or unable, with no value typed and not marked absent. */
export function unresolvedFields(item: ReadingItem, drafts: Drafts): string[] {
  return item.fields.filter((x) => (x.unclear || x.source === 'unable') && !isSettled(drafts[x.key])).map((x) => x.key);
}

/** A draft settles a field when it holds a value or marks the field not on the document. A blank does not. */
export const isSettled = (d: FieldEdit | undefined): boolean => d !== undefined && (typeof d !== 'string' || d.trim() !== '');

/** Only edits that say something: blank text is dropped. */
export function cleanDrafts(drafts: Drafts): FieldEdits {
  const out: FieldEdits = {};
  for (const [key, value] of Object.entries(drafts)) {
    if (typeof value === 'string') {
      if (value.trim() !== '') out[key] = value.trim();
    } else out[key] = value;
  }
  return out;
}

export type FieldSourceView = 'read' | 'edited' | 'unable' | 'notOnDocument' | 'addedByYou' | 'nothingRead';

/** Where a field's value came from, as the sheet labels it. A draft in hand counts as edited. */
export function fieldSourceView(item: ReadingItem, field: ReadingField | undefined, draft: FieldEdit | undefined): FieldSourceView {
  if (draft !== undefined) return isNotOnDocumentDraft(draft) ? 'notOnDocument' : 'edited';
  if (!field) return 'nothingRead';
  if (field.source === 'not_on_document') return 'notOnDocument';
  if (field.source === 'unable') return 'unable';
  if (field.source === 'edited') return item.origin === 'you' ? 'addedByYou' : 'edited';
  return field.readValue === null || field.readValue.trim() === '' ? 'nothingRead' : 'read';
}

export function fieldLabel(type: DocumentType, item: ReadingItem, key: string): string {
  const def: FieldDef | null = fieldDefFor(type, item.group, item.kind, key);
  return def ? t(def.labelKey) : key;
}

// ---- Save: what is still open (Sheet P) -----------------------------------------------------------

export interface OpenLine {
  id: string;
  title: string;
  reason: 'unable' | 'notChecked';
}

export interface SaveSummary {
  total: number;
  checked: number;
  open: OpenLine[];
  /** "2 of 3 medicines confirmed" for a prescription; the item count for anything else. */
  headline: string;
  /** Required empty sections nobody has answered, e.g. the medicines section. */
  emptyRequired: string[];
}

export function saveSummary(reading: Reading, type: DocumentType | null, requiredGroups: string[]): SaveSummary {
  const items = activeItems(reading);
  const open = items
    .filter((i) => isUnresolved(i.state))
    .map<OpenLine>((i) => ({ id: i.id, title: i.group === 'details' ? t('reading.group.details') : itemTitle(i), reason: i.state === 'unable_to_verify' ? 'unable' : 'notChecked' }));
  const checked = items.filter((i) => isChecked(i.state)).length;
  const emptyRequired = requiredGroups.filter((g) => {
    const view = sectionView(reading, g);
    return view.kind !== 'items' && view.kind !== 'noneConfirmed';
  });
  const meds = items.filter((i) => i.kind === 'medicine');
  const countOf = (kind: string) => {
    const of = items.filter((i) => i.kind === kind);
    return { done: of.filter((i) => isChecked(i.state)).length, total: of.length };
  };
  let headline: string;
  if (type === 'prescription' && meds.length > 0) headline = t('reading.save.medsConfirmed', { done: meds.filter((m) => isChecked(m.state)).length, total: meds.length });
  else if (type === 'laboratory_report' && countOf('result').total > 0) headline = t('reading.save.resultsChecked', countOf('result'));
  else if (type === 'vaccination' && countOf('dose').total > 0) headline = t('reading.save.dosesChecked', countOf('dose'));
  else if (type === 'genetic_report' || type === 'other_document') headline = t('reading.save.detailsChecked', { done: checked, total: items.length });
  else headline = t('reading.save.itemsChecked', { done: checked, total: items.length });
  return { total: items.length, checked, open, headline, emptyRequired };
}

/** Anything unresolved opens Sheet P; Save never claims more than was checked (S-RX-03 §10). */
export const needsSaveSheet = (summary: SaveSummary) => summary.open.length > 0 || summary.emptyRequired.length > 0;

// ---- Continue Verification: only what is outstanding (RX-VER-05, RX-VER-13) -----------------------------

export function outstandingItems(reading: Reading): ReadingItem[] {
  return activeItems(reading).filter((i) => isUnresolved(i.state));
}

// ---- Record rows: ST-01 §3 -------------------------------------------------------------------------------

export type RecordStatusKind = 'reading' | 'notRead' | 'unverified' | 'partial' | 'verified';

export interface RecordStatusView {
  kind: RecordStatusKind;
  /** "3 of 4 checked", when the server sent the counts. */
  checked?: { done: number; total: number };
}

type StatusFields = Pick<HealthRecord, 'readingStatus' | 'typeConfirmed' | 'verificationStatus' | 'progress'>;

/**
 * "Not read yet" and "Reading…" show until the type is confirmed (D3); after that the server's
 * verification status shows, as is. The app never computes one.
 */
export function recordStatus(record: StatusFields): RecordStatusView {
  if (!record.typeConfirmed) return { kind: record.readingStatus === 'reading' ? 'reading' : 'notRead' };
  const checked = record.progress ? { done: record.progress.checked, total: record.progress.total } : undefined;
  if (record.verificationStatus === 'verified') return { kind: 'verified' };
  if (record.verificationStatus === 'partially_verified') return { kind: 'partial', checked };
  return { kind: 'unverified' };
}

export function recordStatusWords(view: RecordStatusView): string {
  switch (view.kind) {
    case 'reading':
      return t('rstatus.reading');
    case 'notRead':
      // ST-01 §3 has no "Not read yet": a record not yet typed or saved is plain Unverified.
      return t('rstatus.unverified');
    case 'verified':
      return t('rstatus.verified');
    case 'partial':
      return view.checked ? t('rstatus.partialCount', { done: view.checked.done, total: view.checked.total }) : t('rstatus.partial');
    default:
      return t('rstatus.unverified');
  }
}

/** The small line beside an unverified chip: "Not checked yet" (ST-01 §3). */
/**
 * "Needs checking", the server's `?pending=true`: a saved record not yet Verified, or one not saved yet whose reading has
 * finished. Unsaved records still being read, not read or failed are left out; their row still offers a way on.
 */
export const isPending = (record: Pick<HealthRecord, 'saved' | 'verificationStatus' | 'readingStatus'>) =>
  record.saved ? record.verificationStatus !== 'verified' : record.readingStatus === 'read';

/**
 * Never read, on purpose or because it was never queued: no reading and `not_read`, or a `failed` reading with no
 * failureCode (saved without AI reading, then given a type). A real failure always carries a code.
 */
export function isNotRead(record: Pick<HealthRecord, 'readingStatus'>, reading: Pick<Reading, 'readingStatus' | 'failureCode'> | null | undefined): boolean {
  if (reading) return reading.readingStatus === 'failed' && !reading.failureCode;
  return record.readingStatus === 'not_read';
}

/** Reading is still running under a confirmed type: the "Reading…" marker rides beside the status. */
export const showsReadingMarker = (record: Pick<HealthRecord, 'readingStatus' | 'typeConfirmed'>) => record.typeConfirmed && record.readingStatus === 'reading';

/**
 * The button on a row: Continue Verification for a record already part-checked (or one left
 * half-way before saving), Verify Record for one nothing was checked in. Verified rows have none.
 * DA-19: a record left before it was saved always has a way on: Continue checking once the reading
 * is done (the type still to confirm), Open to finish when it failed or was never read (a list row
 * can't tell which). Only a reading still running has none ("Reading…" shows instead).
 */
export type RowAction = 'continue' | 'verify' | 'check' | 'open';

export function rowAction(record: Pick<HealthRecord, 'saved' | 'typeConfirmed' | 'verificationStatus' | 'readingStatus'>): RowAction | null {
  if (!record.saved) {
    if (record.readingStatus === 'reading') return null;
    if (record.readingStatus === 'failed' || record.readingStatus === 'not_read') return 'open';
    return record.typeConfirmed ? 'continue' : 'check';
  }
  if (record.verificationStatus === 'verified') return null;
  return record.verificationStatus === 'partially_verified' ? 'continue' : 'verify';
}

/** The words on a row's button. */
export function rowActionLabel(action: RowAction): string {
  switch (action) {
    case 'continue':
      return t('rstatus.continue');
    case 'verify':
      return t('rstatus.verify');
    case 'check':
      return t('rstatus.continueChecking');
    case 'open':
      return t('rstatus.openToFinish');
  }
}

export function verifyActionLabel(status: VerificationStatus): string {
  return status === 'partially_verified' ? t('rstatus.continue') : t('rstatus.verify');
}

// ---- Source crop (Sheet I, D11) -----------------------------------------------------------------------

export interface CropLayout {
  container: { width: number; height: number };
  image: { width: number; height: number; left: number; top: number };
  /** The exact box, inside the container, for the outline. Null when the whole page is shown. */
  mark: { left: number; top: number; width: number; height: number } | null;
}

/**
 * Shows the part of a page a line came from: the box (normalised [ymin, xmin, ymax, xmax] on 0 to
 * 1000) with some of the page around it, so the person can find it. No box: the whole page.
 */
export function cropLayout(input: { box: CropBox | null; pageWidth: number; pageHeight: number; boxWidth: number; maxHeight: number; pad?: number }): CropLayout {
  const { box, pageWidth, pageHeight, boxWidth, maxHeight } = input;
  const ratio = pageHeight / pageWidth;
  if (!box) {
    const scale = Math.min(boxWidth / pageWidth, maxHeight / pageHeight);
    const w = pageWidth * scale;
    const h = pageHeight * scale;
    return { container: { width: boxWidth, height: h }, image: { width: w, height: h, left: (boxWidth - w) / 2, top: 0 }, mark: null };
  }
  const pad = input.pad ?? 60;
  const clamp = (n: number) => Math.min(1000, Math.max(0, n));
  const [ymin, xmin, ymax, xmax] = box;
  const y0 = clamp(Math.min(ymin, ymax) - pad);
  const y1 = clamp(Math.max(ymin, ymax) + pad);
  const x0 = clamp(Math.min(xmin, xmax) - pad);
  const x1 = clamp(Math.max(xmin, xmax) + pad);
  const rw = Math.max((x1 - x0) / 1000, 0.01);
  const rh = Math.max((y1 - y0) / 1000, 0.01);
  let shownW = boxWidth / rw;
  if (rh * shownW * ratio > maxHeight) shownW = maxHeight / (rh * ratio);
  const shownH = shownW * ratio;
  const width = rw * shownW;
  const height = rh * shownH;
  const offsetX = (boxWidth - width) / 2;
  const left = offsetX - (x0 / 1000) * shownW;
  const top = -(y0 / 1000) * shownH;
  return {
    container: { width: boxWidth, height },
    image: { width: shownW, height: shownH, left, top },
    mark: {
      left: offsetX + ((Math.min(xmin, xmax) - x0) / 1000) * shownW,
      top: ((Math.min(ymin, ymax) - y0) / 1000) * shownH,
      width: (Math.abs(xmax - xmin) / 1000) * shownW,
      height: (Math.abs(ymax - ymin) / 1000) * shownH,
    },
  };
}

// ---- Type labels ---------------------------------------------------------------------------------------

export const typeName = (type: DocumentType) => t(TYPE_META[type].titleKey);

// ---- Which view the flow shows ------------------------------------------------------------------------

export type FlowStage = 'reading' | 'failed' | 'type' | 'check';

/**
 * 3A while reading (or failed), 3B until the type is confirmed, 3C after. Nothing is confirmed by
 * time passing: a finished reading still waits on 3B for the person's tap (AT-03-03).
 */
export function flowStage(reading: Reading | null, record: Pick<HealthRecord, 'typeConfirmed'>): FlowStage {
  if (!reading) return 'type';
  if (reading.readingStatus === 'reading') return 'reading';
  if (reading.readingStatus === 'failed') return 'failed';
  return reading.typeConfirmed && reading.documentType ? 'check' : record.typeConfirmed && reading.documentType ? 'check' : 'type';
}
