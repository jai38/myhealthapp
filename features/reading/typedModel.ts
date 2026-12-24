// The rules of the per-type reviews (Plan v2 Phase 5 T3), as pure functions. The screens stay thin
// and these carry the tests.
//
// Rules kept here:
//   - The app never interprets a result. A lab flag is shown only as the report printed it; the app
//     adds no high/low, no range check, no conversion, no calculated total (DOC-02, DOC-07).
//   - Nothing is guessed or expanded: "k/c/o HTN" stays as written.
//   - Card and UPI identifiers are never shown, even if one slips through (DOC-07 §9).
//   - Identifiers (certificate, report and policy numbers) are masked until the person taps Show.
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { DocumentType, Reading, ReadingItem } from '../../services/records/reading-types';
import { activeItems, countKinds, fieldOf, hasUnclear, isChecked, isUnresolved, needsAttention, typeHint, valueOf } from './readingModel';
import { TYPE_REVIEWS } from './typeRegistry';

// ---- Identifiers ---------------------------------------------------------------------------------------

/** "•••• 4821": the last four characters only. A short value hides entirely. */
export function maskedValue(value: string): string {
  const chars = value.replace(/\s+/g, '');
  return chars.length <= 4 ? '••••' : `•••• ${chars.slice(-4)}`;
}

const CARD_NUMBER = /(?:\d[ -]?){12,19}/;
const UPI_ID = /[\w.-]{2,}@[a-z][\w.-]{1,}/i;

/** A payment mode as a word. A value that looks like a card number or a UPI id is never shown. */
export function safePaymentMode(text: string | null): string | null {
  if (!text) return null;
  if (CARD_NUMBER.test(text) || UPI_ID.test(text)) return null;
  return text;
}

// ---- Lab results ------------------------------------------------------------------------------------------

export interface ResultGroup {
  /** The report's own heading as printed, or null for lines that came with none. */
  section: string | null;
  items: ReadingItem[];
}

/** Results under the report's own section headings, in the order the report printed them. */
export function resultSections(items: ReadingItem[]): ResultGroup[] {
  const ordered = [...items].sort((a, b) => a.position - b.position);
  const groups: ResultGroup[] = [];
  for (const item of ordered) {
    const section = item.section?.trim() ? item.section.trim() : null;
    let g = groups.find((x) => x.section === section);
    if (!g) {
      g = { section, items: [] };
      groups.push(g);
    }
    g.items.push(item);
  }
  return groups;
}

/** How many results are clear and unchecked: what "Confirm N Clear Results" will confirm (LAB-OD-02). */
export function clearUncheckedCount(items: ReadingItem[], kind: string): number {
  return items.filter((i) => i.kind === kind && i.state === 'needs_check' && !hasUnclear(i) && !i.fields.some((x) => x.source === 'unable') && !(kind === 'result' && isFlaggedResult(i))).length;
}

const NORMAL_FLAGS = new Set(['n', 'normal', 'wnl', '-', '--']);

/** A lab result the backend leaves out of bulk confirm (V01-a): a printed flag that isn't a "normal" marker, or a critical note. */
export function isFlaggedResult(item: ReadingItem): boolean {
  const flag = valueOf(item, 'flag');
  if (flag !== null && !NORMAL_FLAGS.has(flag.trim().toLowerCase())) return true;
  return valueOf(item, 'criticalNote') !== null;
}

/** Unchecked results that need the person's own look: flagged or critical, unchecked. */
export function flaggedUncheckedCount(items: ReadingItem[]): number {
  return items.filter((i) => i.kind === 'result' && i.state === 'needs_check' && isFlaggedResult(i)).length;
}

/** The flag exactly as the report printed it. Nothing is added: no arrow, no colour for high or low. */
export function printedFlag(item: ReadingItem): string | null {
  return valueOf(item, 'flag');
}

export const hasCriticalNote = (item: ReadingItem) => valueOf(item, 'criticalNote') !== null;

// ---- Vaccination doses -----------------------------------------------------------------------------------------

/** Oldest first, matching how cards are filled (v1.5 OPEN-1). A dose with no date stays where it was, after the dated ones. */
export function sortDoses(items: ReadingItem[]): ReadingItem[] {
  const dated = items.map((item, index) => ({ item, index, date: valueOf(item, 'dateGiven') }));
  return dated
    .sort((a, b) => {
      if (a.date && b.date) return a.date < b.date ? -1 : a.date > b.date ? 1 : a.index - b.index;
      if (a.date) return -1;
      if (b.date) return 1;
      return a.index - b.index;
    })
    .map((x) => x.item);
}

export type DoseFlag = 'dateNotWritten' | 'unclear';

/** "Date not written" and "Unclear": icon and word, never guessed (v1.5 §2). */
export function doseFlags(item: ReadingItem): DoseFlag[] {
  const flags: DoseFlag[] = [];
  const date = fieldOf(item, 'dateGiven');
  if (!valueOf(item, 'dateGiven') && !date?.unclear) flags.push('dateNotWritten');
  if (hasUnclear(item)) flags.push('unclear');
  return flags;
}

// ---- Bill ----------------------------------------------------------------------------------------------------------

export const BILL_LINES_SHOWN = 5;

/** Header of a bill review: a receipt and an estimate say so (v1.6 §2). The words are the bill's own. */
export function billTitleKey(billType: string | null): StringKey {
  const v = (billType ?? '').toLowerCase();
  if (v.includes('receipt')) return 'reading.bill.titleReceipt';
  if (v.includes('estimate')) return 'reading.bill.titleEstimate';
  return 'reading.bill.title';
}

// ---- Other document ---------------------------------------------------------------------------------------------

/**
 * "Ayoreni couldn't read this document" (v1.8 §2.3): nothing was read, so one title is asked for.
 * What the person types never changes this: it looks at what was read, not at what was edited.
 */
export function isUnreadableOther(type: DocumentType, reading: Reading): boolean {
  if (type !== 'other_document') return false;
  // Never read is not "couldn't read": no title is demanded.
  if (reading.readingStatus === 'failed' && !reading.failureCode) return false;
  if (!reading.contentRead) return true;
  const details = activeItems(reading).find((i) => i.group === 'details');
  if (!details) return true;
  return !details.fields.some((x) => x.unclear || (x.source !== 'edited' && x.readValue !== null && x.readValue.trim() !== ''));
}

/** Save is held back only for an unreadable "Other" with no name: "Add a name to save" (v1.8 §3). */
export function saveBlockedHint(type: DocumentType | null, reading: Reading | null): StringKey | null {
  if (!type || !reading) return null;
  if (!isUnreadableOther(type, reading)) return null;
  const details = activeItems(reading).find((i) => i.group === 'details');
  return details && valueOf(details, 'title') ? null : 'reading.other.nameToSave';
}

// ---- Progress -----------------------------------------------------------------------------------------------------------

/** The progress line counts what the type reviews: lab results, not the details item (v1.1 §2). */
export function progressCounts(type: DocumentType, reading: Reading) {
  const kind = TYPE_REVIEWS[type].progressKind;
  if (!kind) return reading.progress;
  const of = activeItems(reading).filter((i) => i.kind === kind);
  return { total: of.length, checked: of.filter((i) => isChecked(i.state)).length, needAttention: of.filter(needsAttention).length };
}

export function progressLineFor(type: DocumentType, reading: Reading): string {
  const p = progressCounts(type, reading);
  const key: StringKey = type === 'laboratory_report' ? 'reading.lab.progress' : type === 'vaccination' ? 'reading.vaccine.progress' : 'reading.progress';
  const counts = type === 'vaccination' ? doseProgress(reading) : p;
  const base = t(key, { checked: counts.checked, total: counts.total });
  if (counts.needAttention <= 0) return base;
  return `${base} · ${counts.needAttention === 1 ? t('reading.progress.attentionOne') : t('reading.progress.attention', { count: counts.needAttention })}`;
}

function doseProgress(reading: Reading) {
  const doses = activeItems(reading).filter((i) => i.kind === 'dose');
  if (doses.length === 0) return reading.progress;
  return { total: doses.length, checked: doses.filter((i) => isChecked(i.state)).length, needAttention: doses.filter(needsAttention).length };
}

// ---- The 3B hint ---------------------------------------------------------------------------------------------------

const lower = (n: number, one: StringKey, many: StringKey) => (n === 1 ? t(one, { count: n }) : t(many, { count: n }));

/**
 * What 3B says Ayoreni found, from what was read, as written. Never a gene, a test result or a
 * name for a genetic report (v1.7 §1). Null when there is nothing to say.
 */
export function readHint(reading: Reading, type: DocumentType | null): string | null {
  if (!type) return null;
  if (type === 'genetic_report' || type === 'prescription') return typeHint(reading, type);
  if (!reading.contentRead) return null;
  const items = activeItems(reading);
  const details = items.find((i) => i.group === 'details');
  const n = countKinds(reading);
  switch (type) {
    case 'laboratory_report':
      return n.result ? t('reading.hint.lab', { list: lower(n.result, 'reading.count.resultOne', 'reading.count.resultMany') }) : null;
    case 'vaccination':
      return n.dose ? t('reading.hint.vaccination', { count: n.dose }) : null;
    case 'medical_bill':
      return n.line ? t('reading.hint.bill', { count: n.line }) : null;
    case 'imaging_report': {
      const what = details ? [valueOf(details, 'testType'), valueOf(details, 'bodyPart')].filter(Boolean).join(' · ') : '';
      return what ? t('reading.hint.imaging', { what }) : null;
    }
    case 'consultation': {
      const doctor = details ? valueOf(details, 'doctorName') : null;
      if (!doctor) return null;
      return n.medicine ? t('reading.hint.consultationMeds', { doctor, list: lower(n.medicine, 'reading.count.medicineOne', 'reading.count.medicineMany') }) : t('reading.hint.consultation', { doctor });
    }
    case 'hospitalization': {
      const hospital = details ? valueOf(details, 'hospitalName') : null;
      return hospital ? t('reading.hint.hospital', { hospital }) : null;
    }
    default:
      return null;
  }
}

// ---- Written-by labels -----------------------------------------------------------------------------------------

/** "Written by Dr. Test Rao · 12 Oct 2026". Only from what was read; nothing is filled in. */
export function writtenByLine(kind: 'doctor' | 'hospital' | 'card', details: ReadingItem | undefined, formatDate: (v: string | null) => string | null): string | null {
  if (!details) return null;
  const date = (key: string) => formatDate(valueOf(details, key)) ?? valueOf(details, key);
  if (kind === 'doctor') {
    const who = valueOf(details, 'doctorName') ?? valueOf(details, 'reportedBy');
    return who ? [t('reading.written.by', { who }), date('visitDate') ?? date('reportDate') ?? date('studyDate')].filter(Boolean).join(' · ') : null;
  }
  if (kind === 'hospital') {
    const who = valueOf(details, 'hospitalName');
    return who ? [t('reading.written.by', { who }), date('dischargeDate')].filter(Boolean).join(' · ') : null;
  }
  const who = valueOf(details, 'issuer');
  return who ? t('reading.written.card', { who }) : t('reading.written.onCard');
}

// ---- Which section still needs the person -----------------------------------------------------------------------

export const sectionUnresolved = (items: ReadingItem[]) => items.some((i) => isUnresolved(i.state));
