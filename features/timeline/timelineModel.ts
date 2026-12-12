// R-TL-01 Screen A as pure functions (Plan v2 Phase 9 T10): dates as written, the rows in order, the marks,
// the spoken line and the "Showing …" line. The server builds every title, date and count from checked fields
// (D1, D4); nothing here makes one up. A partial date stays partial (rule 13): "2019" is never a day.
import { t, type StringKey } from '../../design/strings';
import type { IconName } from '../../design/components/Foundations/iconNames';
import type { ConditionCard, DateInfo, Entry, EntryType, FilterType } from '../../services/timeline/timeline-types';

const SHORT_MONTH: StringKey[] = ['month.1', 'month.2', 'month.3', 'month.4', 'month.5', 'month.6', 'month.7', 'month.8', 'month.9', 'month.10', 'month.11', 'month.12'];
const LONG_MONTH: StringKey[] = [
  'records.month.1', 'records.month.2', 'records.month.3', 'records.month.4', 'records.month.5', 'records.month.6',
  'records.month.7', 'records.month.8', 'records.month.9', 'records.month.10', 'records.month.11', 'records.month.12',
];
const WEEKDAY: StringKey[] = ['tl.weekday.0', 'tl.weekday.1', 'tl.weekday.2', 'tl.weekday.3', 'tl.weekday.4', 'tl.weekday.5', 'tl.weekday.6'];

export interface Parts {
  y: number;
  m: number | null;
  d: number | null;
}

/** 'YYYY-MM-DD', 'YYYY-MM' or 'YYYY'. Anything else is not a date (null, never a guess). */
export function parseParts(s: string | null | undefined): Parts | null {
  if (!s) return null;
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?/.exec(s);
  if (!m) return null;
  const month = m[2] ? Number(m[2]) : null;
  const day = m[3] ? Number(m[3]) : null;
  if (month !== null && (month < 1 || month > 12)) return null;
  if (day !== null && (day < 1 || day > 31)) return null;
  return { y: Number(m[1]), m: month, d: day };
}

const short = (m: number) => t(SHORT_MONTH[m - 1]!);
const long = (m: number) => t(LONG_MONTH[m - 1]!);

/** "3 Nov", "3 Nov 2024", "Jun 2019", "2019". The year is left off only when `withYear` is false and a day or month is known. */
export function partText(p: Parts, withYear: boolean): string {
  if (p.m === null) return String(p.y);
  if (p.d === null) return `${short(p.m)} ${p.y}`;
  return withYear ? `${p.d} ${short(p.m)} ${p.y}` : `${p.d} ${short(p.m)}`;
}

/** A date string as written, with the year when it is not `now`'s year. */
export function dateStringText(s: string | null | undefined, now: Date): string {
  const p = parseParts(s);
  return p ? partText(p, p.y !== now.getFullYear()) : '';
}

/**
 * A date as written, in one line, with a span ("3–7 Nov") and "About" for a roughly dated medicine. `withYear` adds
 * the year to a day (the summary line, and rows outside a year heading).
 */
export function dateText(info: DateInfo, withYear: boolean): string {
  const a = parseParts(info.from);
  if (!a) return '';
  const b = parseParts(info.to);
  let text: string;
  if (b && info.to !== info.from && info.precision === 'day' && a.m !== null && a.d !== null && b.m !== null && b.d !== null) {
    if (a.y === b.y && a.m === b.m) text = withYear ? `${a.d}–${b.d} ${short(a.m)} ${a.y}` : `${a.d}–${b.d} ${short(a.m)}`;
    else if (a.y === b.y) text = withYear ? `${a.d} ${short(a.m)}–${b.d} ${short(b.m)} ${a.y}` : `${a.d} ${short(a.m)}–${b.d} ${short(b.m)}`;
    else text = `${partText(a, true)}–${partText(b, true)}`;
  } else if (b && info.to !== info.from) {
    text = `${partText(a, true)}–${partText(b, true)}`;
  } else {
    text = partText(a, withYear);
  }
  return info.approximate ? t('tl.entry.about', { date: text }) : text;
}

/** The date column on a row. Under a year heading a day reads "12 Oct"; a month or a year reads as written. */
export const rowDateText = (info: DateInfo | null): string => (info ? dateText(info, false) : t('tl.noDate'));

/** "12 October 2026", "June 2019", "2019": for the screen reader and the day view's title. */
export function spokenDate(info: DateInfo | null): string {
  const a = parseParts(info?.from);
  if (!a) return t('tl.noDate');
  const base = a.m === null ? String(a.y) : a.d === null ? `${long(a.m)} ${a.y}` : `${a.d} ${long(a.m)} ${a.y}`;
  return info?.approximate ? t('tl.entry.about', { date: base }) : base;
}

/** "Monday 12 October 2026": the day view's title. Null for a partial date, which is never a day. */
export function dayTitle(date: string): string | null {
  const a = parseParts(date);
  if (!a || a.m === null || a.d === null) return null;
  const weekday = new Date(Date.UTC(a.y, a.m - 1, a.d)).getUTCDay();
  return `${t(WEEKDAY[weekday]!)} ${a.d} ${long(a.m)} ${a.y}`;
}

/** The day a date can open: only a full day (a partial date is not tappable as a day). */
export function dayOf(info: DateInfo | null): string | null {
  if (!info || info.precision !== 'day' || info.approximate) return null;
  const a = parseParts(info.from);
  return a && a.m !== null && a.d !== null ? info.from.slice(0, 10) : null;
}

export const yearOf = (info: DateInfo | null): number | null => parseParts(info?.from)?.y ?? null;

// ---- Types -------------------------------------------------------------------------------------------------

const WORD: Record<EntryType, StringKey> = {
  VISIT: 'tl.word.visit',
  HOSPITAL_STAY: 'tl.word.hospitalStay',
  PROCEDURE: 'tl.word.procedure',
  LAB_REPORT: 'tl.word.labReport',
  SCAN: 'tl.word.scan',
  PRESCRIPTION: 'tl.word.prescription',
  VACCINATION: 'tl.word.vaccination',
  MEDICINE: 'tl.word.medicine',
  MEDICINE_TAKEN: 'tl.word.medicine',
  CONDITION: 'tl.word.condition',
  REACTION: 'tl.word.reaction',
  OTHER_DOCUMENT: 'tl.word.document',
  RESTRICTED: 'tl.word.restricted',
};
/** The written type word on a row, and in the Records home summary ("Hospital stay"). Never colour alone. */
export const typeWord = (type: EntryType): string => t(WORD[type]);

const ICON: Record<EntryType, IconName> = {
  VISIT: 'chatbubbles-outline',
  HOSPITAL_STAY: 'bed-outline',
  PROCEDURE: 'bandage',
  LAB_REPORT: 'flask-outline',
  SCAN: 'scan-outline',
  PRESCRIPTION: 'document-text-outline',
  VACCINATION: 'shield-checkmark-outline',
  MEDICINE: 'medkit-outline',
  MEDICINE_TAKEN: 'medkit-outline',
  CONDITION: 'clipboard-outline',
  REACTION: 'warning-outline',
  OTHER_DOCUMENT: 'document-attach-outline',
  RESTRICTED: 'lock-closed-outline',
};
export const typeIcon = (type: EntryType): IconName => ICON[type];

export const FILTER_ORDER: readonly FilterType[] = ['VISITS', 'HOSPITAL', 'TESTS', 'MEDICINES', 'VACCINATIONS', 'CONDITIONS', 'REACTIONS'];
const FILTER_KEY: Record<FilterType, { label: StringKey; desc: StringKey }> = {
  VISITS: { label: 'tl.filter.visits', desc: 'tl.filter.desc.visits' },
  HOSPITAL: { label: 'tl.filter.hospital', desc: 'tl.filter.desc.hospital' },
  TESTS: { label: 'tl.filter.tests', desc: 'tl.filter.desc.tests' },
  MEDICINES: { label: 'tl.filter.medicines', desc: 'tl.filter.desc.medicines' },
  VACCINATIONS: { label: 'tl.filter.vaccinations', desc: 'tl.filter.desc.vaccinations' },
  CONDITIONS: { label: 'tl.filter.conditions', desc: 'tl.filter.desc.conditions' },
  REACTIONS: { label: 'tl.filter.reactions', desc: 'tl.filter.desc.reactions' },
};
export const filterLabel = (f: FilterType): string => t(FILTER_KEY[f].label);

export interface Filters {
  types: readonly FilterType[];
  needsChecking: boolean;
  conditionId: string | null;
  /** The search words the server was asked for (already debounced and trimmed). Empty: no search. */
  q: string;
}
export const NO_FILTERS = (conditionId: string | null = null, q = ''): Filters => ({ types: [], needsChecking: false, conditionId, q });
export const anyFilter = (f: Filters): boolean => f.types.length > 0 || f.needsChecking || f.conditionId !== null || f.q !== '';
/** True when the chips (All, types, Needs checking) have nothing chosen: All is the lit chip. */
export const noChipChosen = (f: Filters): boolean => f.types.length === 0 && !f.needsChecking;
export const toggleType = (f: Filters, type: FilterType): Filters => ({
  ...f,
  types: f.types.includes(type) ? f.types.filter((x) => x !== type) : FILTER_ORDER.filter((x) => x === type || f.types.includes(x)),
});
export const filterKey = (f: Filters): string => `${[...f.types].sort().join(',')}|${f.needsChecking ? 1 : 0}|${f.conditionId ?? ''}|${f.q}`;

/** The line under the chips saying what is shown (§2, §2a): "Showing Asthma · Tests". Null when nothing is filtered. */
export function showingLine(f: Filters, card: ConditionCard | null): string | null {
  const parts: string[] = [];
  if (f.conditionId && card) parts.push(card.name);
  for (const type of f.types) parts.push(filterLabel(type));
  if (f.types.length === 1 && !f.conditionId && !f.needsChecking && f.q === '') {
    return t('tl.showing.one', { type: filterLabel(f.types[0]!), desc: t(FILTER_KEY[f.types[0]!].desc) });
  }
  if (f.needsChecking && parts.length === 0 && f.q === '') return t('tl.needsChecking.line');
  if (f.needsChecking) parts.push(t('tl.status.notChecked'));
  if (f.q !== '') parts.push(t('tl.showing.query', { q: f.q }));
  if (parts.length === 0) return null;
  return t('tl.showing.many', { list: parts.join(' · ') });
}

/** What the empty state names for a filtered result with nothing in it. */
export function nothingIn(f: Filters): string {
  if (f.q !== '') return t('tl.search.empty', { q: f.q });
  const parts = f.types.map(filterLabel);
  if (f.needsChecking) parts.push(t('tl.status.notChecked'));
  return t('tl.nothingIn', { type: parts.length > 0 ? parts.join(' · ') : t('tl.filter.all') });
}

// ---- Search matches (§2a) ----------------------------------------------------------------------------------

export interface Piece {
  text: string;
  bold: boolean;
}
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The server's matched text split so the words searched for are bold (every word is looked for, in any case).
 * Only the server decides what matched: this never finds a match the server did not send.
 */
export function highlightPieces(text: string, q: string): Piece[] {
  const words = [...new Set(q.trim().split(/\s+/).filter((w) => w !== ''))].sort((a, b) => b.length - a.length);
  if (words.length === 0 || text === '') return [{ text, bold: false }];
  const re = new RegExp(`(${words.map(escapeRe).join('|')})`, 'gi');
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), bold: false });
    out.push({ text: m[0], bold: true });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  return out.length > 0 ? out : [{ text, bold: false }];
}

// ---- The condition card (§2a) ------------------------------------------------------------------------------

export interface CountPart {
  key: keyof ConditionCard['counts'];
  /** The type filter a tap adds. Prescriptions are Medicines entries; other doctor documents sit under Visits. */
  filter: FilterType;
  text: string;
}
const COUNT_PARTS: Array<{ key: CountPart['key']; filter: FilterType; one: StringKey; other: StringKey }> = [
  { key: 'visits', filter: 'VISITS', one: 'tl.condition.countVisits.one', other: 'tl.condition.countVisits.other' },
  { key: 'hospitalStays', filter: 'HOSPITAL', one: 'tl.condition.countStays.one', other: 'tl.condition.countStays.other' },
  { key: 'medicines', filter: 'MEDICINES', one: 'tl.condition.countMedicines.one', other: 'tl.condition.countMedicines.other' },
  { key: 'tests', filter: 'TESTS', one: 'tl.condition.countTests.one', other: 'tl.condition.countTests.other' },
  { key: 'vaccinations', filter: 'VACCINATIONS', one: 'tl.condition.countVaccinations.one', other: 'tl.condition.countVaccinations.other' },
  { key: 'prescriptions', filter: 'MEDICINES', one: 'tl.condition.countPrescriptions.one', other: 'tl.condition.countPrescriptions.other' },
  { key: 'otherDocuments', filter: 'VISITS', one: 'tl.condition.countOther.one', other: 'tl.condition.countOther.other' },
];
/** The plain counts from the records, in the spec's order. A count of none is left out (nothing is guessed). */
export function countParts(card: Pick<ConditionCard, 'counts'>): CountPart[] {
  return COUNT_PARTS.filter((p) => card.counts[p.key] > 0).map((p) => ({
    key: p.key,
    filter: p.filter,
    text: t(card.counts[p.key] === 1 ? p.one : p.other, { count: card.counts[p.key] }),
  }));
}

/** "Asthma · Since 2010 · Doctor confirmed". The year or month and year as the person gave them; none is left out. */
export function conditionHeadline(card: ConditionCard): { name: string; rest: string } {
  const parts: string[] = [];
  if (card.since) parts.push(t('tl.condition.since', { date: partText({ y: card.since.year, m: card.since.month, d: null }, true) }));
  parts.push(t(card.certainty === 'CONFIRMED' ? 'tl.value.confirmed' : 'tl.value.suspected'));
  return { name: card.name, rest: parts.join(' · ') };
}

export const includesNotCheckedLine = (card: Pick<ConditionCard, 'includesNotChecked'>): string | null =>
  card.includesNotChecked > 0 ? t(card.includesNotChecked === 1 ? 'tl.condition.includesUnchecked.one' : 'tl.condition.includesUnchecked.other', { count: card.includesNotChecked }) : null;

export const moreMentionLine = (card: Pick<ConditionCard, 'name' | 'moreRecordsMention'>): string | null =>
  card.moreRecordsMention > 0 ? t(card.moreRecordsMention === 1 ? 'tl.condition.moreMention.one' : 'tl.condition.moreMention.other', { count: card.moreRecordsMention, name: card.name }) : null;

// ---- Marks (v1.3) ------------------------------------------------------------------------------------------

export type Mark = { kind: 'none' } | { kind: 'notChecked'; text: string } | { kind: 'partial'; text: string };

/** The ST-01 mark: "○ Not checked yet" or "◐ 2 of 6 checked". A fully checked record shows none. */
export function markOf(e: Pick<Entry, 'status' | 'progress' | 'notChecked'>): Mark {
  if (e.notChecked || e.status === 'unverified') return { kind: 'notChecked', text: `○ ${t('tl.status.notChecked')}` };
  if (e.status === 'partially_verified') {
    const text = e.progress ? t('tl.status.partial', { checked: e.progress.checked, total: e.progress.total }) : t('tl.status.tag');
    return { kind: 'partial', text: `◐ ${text}` };
  }
  return { kind: 'none' };
}

/** "Doctor confirmed" or "Not confirmed" on a Started/Over entry (v1.1). */
export const certaintyChip = (e: Pick<Entry, 'type' | 'certainty'>): string | null =>
  e.type === 'CONDITION' && e.certainty ? t(e.certainty === 'CONFIRMED' ? 'tl.value.confirmed' : 'tl.value.suspected') : null;

/** What the screen reader says (AT-TL-13): "12 October 2026, Visit, Dr. Meera Iyer, Endocrinology". */
export function entryLabel(e: Entry): string {
  const mark = markOf(e);
  const parts = [spokenDate(e.date), e.title.replace(/\s·\s/g, ', '), e.detail];
  const chip = certaintyChip(e);
  if (chip) parts.push(chip);
  if (e.isPrivate) parts.push(t('tl.private'));
  if (mark.kind !== 'none') parts.push(mark.text.replace(/^[○◐]\s*/, ''));
  return parts.filter((p): p is string => !!p && p.trim() !== '').join(', ');
}

/** The Records home line: "Latest: Hospital stay · 3–7 Nov". Type and date only, never a title (D1). */
export function timelineLine(
  s: { count: number; latest: { type: EntryType; date: DateInfo } | null },
  now: Date,
): string {
  if (s.count === 0) return t('recordsHome.nothingYet');
  if (s.latest) {
    const when = dateText(s.latest.date, parseParts(s.latest.date.from)?.y !== now.getFullYear());
    return t('tl.entry.latest', { entry: `${typeWord(s.latest.type)} · ${when}` });
  }
  return t('recordsHome.nothingYet');
}

// ---- Rows --------------------------------------------------------------------------------------------------

export type Row =
  | { kind: 'year'; key: string; year: number }
  | { kind: 'month'; key: string; text: string }
  | { kind: 'unknown'; key: string }
  | { kind: 'entry'; key: string; entry: Entry };

/** A year with more than this many entries shows small month labels (v1.1). */
export const MONTH_LABELS_OVER = 10;

/**
 * The list as rows: year headings (newest first), month labels in a long year, then "Dates not known" last.
 * The order is the server's: this only inserts headings. An entry sits under its own year, so a stay across a
 * year end is in the year it was admitted (AT-TL-18).
 */
export function buildRows(entries: readonly Entry[], years: readonly { year: number; count: number }[]): Row[] {
  const rows: Row[] = [];
  const counts = new Map(years.map((y) => [y.year, y.count]));
  let year: number | null = null;
  let label: string | null = null;
  let unknown = false;
  for (const entry of entries) {
    const y = yearOf(entry.date);
    if (y === null) {
      if (!unknown) {
        rows.push({ kind: 'unknown', key: 'unknown' });
        unknown = true;
      }
      rows.push({ kind: 'entry', key: entry.id, entry });
      continue;
    }
    if (y !== year) {
      year = y;
      label = null;
      rows.push({ kind: 'year', key: `y${y}`, year: y });
    }
    if ((counts.get(y) ?? 0) > MONTH_LABELS_OVER) {
      const p = parseParts(entry.date?.from);
      const text = p && p.m !== null ? long(p.m) : t('tl.month.noMonth');
      if (text !== label) {
        label = text;
        rows.push({ kind: 'month', key: `m${y}-${text}`, text });
      }
    }
    rows.push({ kind: 'entry', key: entry.id, entry });
  }
  return rows;
}

/** The notice line's two parts, in order. A part with none is left out; with none at all the line is hidden. */
export function noticeParts(n: { needsChecking: number; noDate: number }): Array<{ id: 'needsChecking' | 'noDate'; text: string }> {
  const parts: Array<{ id: 'needsChecking' | 'noDate'; text: string }> = [];
  if (n.needsChecking > 0) parts.push({ id: 'needsChecking', text: n.needsChecking === 1 ? t('tl.notice.needCheckingOne') : t('tl.notice.needChecking', { count: n.needsChecking }) });
  if (n.noDate > 0) parts.push({ id: 'noDate', text: n.noDate === 1 ? t('tl.notice.noDateOne') : t('tl.notice.noDate', { count: n.noDate }) });
  return parts;
}

/** Entries on a day, as the day view lists them (the server's same-day order is kept). */
export const sameDay = (entries: readonly Entry[]): Entry[] => [...entries];
