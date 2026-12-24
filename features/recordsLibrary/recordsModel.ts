// Display rules for Documents (R-DOC-01) and Record detail (R-DOC-02), Plan v2 Phase 4. Pure
// functions: the screens stay thin and these carry the tests.
//
// Rules kept here:
//   - A row's date is the document's date. A record with none sits under "Date unknown": the
//     upload date is never used as the document date (D2). Only the detail's "About this
//     record" shows the added date, labelled "Added to Ayoreni".
//   - Before reading, every record's status is "Not read yet" (D2).
//   - Search matches the title only, in the order the server sent.
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { DuplicateOf, HealthRecord, RecordLink, RecordLinkRelation } from '../../services/records/health-records-service';
import { formatDocumentDate, isPending, recordStatus, recordStatusWords } from '../reading/readingModel';
import type { DocumentType } from '../../services/records/reading-types';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { TYPE_META } from '../reading/typeRegistry';

const k = (key: string) => t(key as StringKey);

export const MAX_TITLE_LENGTH = 100;

interface Ymd {
  y: number;
  m: number;
  d: number;
}

/** A calendar date ("YYYY-MM-DD", or an ISO stamp's date part). Never goes through Date parsing. */
export function parseYmd(value: string | null | undefined): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

const monthShort = (m: number) => k(`month.${m}`);
const monthLong = (m: number) => k(`records.month.${m}`);

/** "10 Dec 2026" from an ISO timestamp, in the phone's time zone. */
export function formatAddedAt(iso: string): string | null {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return null;
  return `${when.getDate()} ${monthShort(when.getMonth() + 1)} ${when.getFullYear()}`;
}

export interface RecordGroup {
  key: string;
  title: string;
  records: HealthRecord[];
}

/**
 * By month of the document date, newest first; "Date unknown" last. Within a group the server's
 * order (newest added first) is kept.
 */
export function groupRecords(records: HealthRecord[]): RecordGroup[] {
  const months = new Map<string, RecordGroup>();
  const unknown: HealthRecord[] = [];
  for (const record of records) {
    const p = parseYmd(record.documentDate);
    if (!p) {
      unknown.push(record);
      continue;
    }
    const key = `${p.y}-${String(p.m).padStart(2, '0')}`;
    let group = months.get(key);
    if (!group) {
      group = { key, title: `${monthLong(p.m)} ${p.y}`, records: [] };
      months.set(key, group);
    }
    group.records.push(record);
  }
  const dated = [...months.values()].sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  if (unknown.length > 0) dated.push({ key: 'unknown', title: t('records.dateUnknown'), records: unknown });
  return dated;
}

/** One group, newest added first: "See All Documents" from Records home (R-00 §3.3). */
export function addedGroup(records: HealthRecord[]): RecordGroup[] {
  if (records.length === 0) return [];
  const sorted = [...records].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  return [{ key: 'added', title: t('documents.sortedByAdded'), records: sorted }];
}

/**
 * Search by title, doctor or provider, and type name (T04-29): case-insensitive, whole query as one piece, blank means
 * no search. A restricted record names nothing, so only the words it shows can find it.
 */
export function filterByTitle(records: HealthRecord[], query: string): HealthRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return records;
  return records.filter((r) => {
    const type = !r.isRestricted && r.typeConfirmed && r.documentType ? [typeShortName(r.documentType), t(TYPE_META[r.documentType].titleKey)] : [];
    const words = [r.title, recordTitle({ ...r, provider: r.provider ?? null }), ...(r.isRestricted ? [] : [r.provider ?? '']), ...type];
    return words.some((w) => w.toLowerCase().includes(q));
  });
}

/** "3 pages", "1 page", "PDF · 4 pages". */
export function pagesText(record: Pick<HealthRecord, 'fileType' | 'pageCount'>): string {
  const one = record.pageCount === 1;
  if (record.fileType === 'PDF') return one ? t('documents.pdfPageOne') : t('documents.pdfPages', { count: record.pageCount });
  return one ? t('documents.pageOne') : t('documents.pages', { count: record.pageCount });
}

/** "Prescription · 3 pages": the confirmed type, when there is one, then the pages. A restricted record names nothing. */
export function rowDetail(record: HealthRecord): string {
  // A summary row (R-00) does not carry the page count: 0 pages is "not known", so no pages are named.
  const pages = record.pageCount < 1 ? '' : pagesText(record);
  if (!record.typeConfirmed || !record.documentType || record.isRestricted) return pages;
  const type = t(TYPE_META[record.documentType].titleKey);
  return pages === '' ? type : `${type} · ${pages}`;
}

/** The short type name used in titles: "Prescription", "Lab Report", "Hospital stay", "Bill". */
export const typeShortName = (type: DocumentType) => k(`rtype.short.${type}`);

type TitleFields = Pick<HealthRecord, 'title' | 'titleIsDefault' | 'isRestricted' | 'documentType' | 'typeConfirmed'> & { provider?: string | null };

/**
 * The title a row or header shows (R-DOC-01 §4, R-DOC-02 §3.1): type and source, "Prescription · Dr. Rao".
 * The upload date is never a title: until the type is confirmed the title is plain "Health record". A title the
 * person typed is theirs and shown as it is. A restricted record names nothing (R-DOC-01 §5).
 */
export function recordTitle(record: TitleFields): string {
  if (record.isRestricted) return t('rstatus.restricted');
  if (!record.titleIsDefault) return record.title;
  if (record.typeConfirmed && record.documentType) {
    const type = typeShortName(record.documentType);
    return record.provider ? `${type} · ${record.provider}` : type;
  }
  return t('records.untitledRecord');
}

/** The document's own date as written, or "Date unknown". Never the upload date (AT-R01-12). */
export function recordDateText(record: Pick<HealthRecord, 'documentDate'>): string {
  return formatDocumentDate(record.documentDate) ?? t('records.dateUnknown');
}

/** "1,23,450" or "123450.5" as "₹1,23,450" (Indian digit grouping). Text that is not a plain number is shown as kept. */
export function formatRupees(amount: string): string {
  const raw = amount.replace(/[₹,\s]/g, '');
  const m = /^(\d+)(\.\d+)?$/.exec(raw);
  if (!m) return `₹${amount.trim()}`;
  const int = m[1].replace(/^0+(?=\d)/, '');
  const grouped = int.length > 3 ? `${int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${int.slice(-3)}` : int;
  return `₹${grouped}${m[2] ?? ''}`;
}

/** "4 medicines", "6 results", "5 doses", "₹1,23,450"; null when the server sent none (or a restricted record). */
export function rowExtraText(record: Pick<HealthRecord, 'rowExtra' | 'isRestricted'>): string | null {
  const extra = record.rowExtra;
  if (!extra || record.isRestricted) return null;
  if (extra.kind === 'bill_total') return extra.amount.trim() ? formatRupees(extra.amount) : null;
  if (extra.count < 1) return null;
  const one = extra.count === 1;
  const key = extra.kind === 'medicines' ? (one ? 'documents.extraMedicineOne' : 'documents.extraMedicines') : extra.kind === 'results' ? (one ? 'documents.extraResultOne' : 'documents.extraResults') : one ? 'documents.extraDoseOne' : 'documents.extraDoses';
  return t(key, { count: extra.count });
}

/** Line 2 of a row: "22 Nov 2026 · 4 medicines", else "22 Nov 2026 · 3 pages". A restricted record shows its date only (R-DOC-01 §5). */
export function rowLine2(record: HealthRecord): string {
  const date = recordDateText(record);
  if (record.isRestricted) return date;
  const extra = rowExtraText(record);
  if (extra) return `${date} · ${extra}`;
  if (record.pageCount < 1) return date;
  return `${date} · ${pagesText(record)}`;
}

/** One icon per type, as the S-RX-03 type picker has it; a lock for a restricted record. */
export function recordTypeIcon(record: Pick<HealthRecord, 'documentType' | 'typeConfirmed' | 'isRestricted' | 'fileType'>): IconName {
  if (record.isRestricted) return 'lock-closed-outline';
  if (record.typeConfirmed && record.documentType) return TYPE_META[record.documentType].icon;
  return record.fileType === 'PDF' ? 'document-text-outline' : 'images-outline';
}

export function rowA11y(record: HealthRecord): string {
  return t('documents.rowA11y', { title: recordTitle(record), detail: rowLine2(record), status: recordStatusWords(recordStatus(record)) });
}

export type DocumentsFilter = 'all' | 'pending' | 'verified';

/** All / Needs checking / Verified. Needs checking is isPending: saved and not Verified, or left unfinished before saving (DA-19). */
export function filterByStatus(records: HealthRecord[], filter: DocumentsFilter): HealthRecord[] {
  if (filter === 'all') return records;
  if (filter === 'pending') return records.filter(isPending);
  return records.filter((r) => r.saved && r.verificationStatus === 'verified');
}

/** "Added to Ayoreni 10 Dec 2026 · 3 pages". */
export function aboutText(record: Pick<HealthRecord, 'createdAt' | 'pageCount'>): string {
  const date = formatAddedAt(record.createdAt) ?? '—';
  return record.pageCount === 1 ? t('record.addedOnOne', { date }) : t('record.addedOn', { date, count: record.pageCount });
}

export type TitleCheck = { ok: true; title: string } | { ok: false; message: string };

/** The same rule the server applies: trimmed, 1 to 100 characters. */
export function checkTitle(raw: string): TitleCheck {
  const title = raw.trim();
  if (title.length === 0) return { ok: false, message: t('record.renameEmpty') };
  if (title.length > MAX_TITLE_LENGTH) return { ok: false, message: t('record.renameTooLong') };
  return { ok: true, title };
}

// ---- Filter Documents (R-DOC-01 §6, RX-VER-10) -----------------------------------------------------------

export type DateFacet = 'any' | 'month' | 'last3' | 'year';
export type SortFacet = 'date' | 'added';

export interface DocumentsFacets {
  /** None selected means all nine. Types combine as alternatives. */
  types: DocumentType[];
  date: DateFacet;
  /** A doctor, lab or hospital from the person's own saved records; null means any. */
  provider: string | null;
  sort: SortFacet;
}

export const NO_FACETS: DocumentsFacets = { types: [], date: 'any', provider: null, sort: 'date' };

/** The number on the filter icon: each chosen type, date and provider. Sort is not a filter. */
export function facetCount(f: DocumentsFacets): number {
  return f.types.length + (f.date !== 'any' ? 1 : 0) + (f.provider ? 1 : 0);
}

export const hasFacets = (f: DocumentsFacets) => facetCount(f) > 0;

const monthsBack = (now: Date, n: number) => {
  const d = new Date(now.getFullYear(), now.getMonth() - n, now.getDate());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function inDateFacet(documentDate: string | null, facet: DateFacet, now: Date): boolean {
  if (facet === 'any') return true;
  const p = parseYmd(documentDate);
  if (!p) return false; // an undated record never matches a date filter
  const ymd = `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
  if (facet === 'month') return p.y === now.getFullYear() && p.m === now.getMonth() + 1;
  if (facet === 'year') return p.y === now.getFullYear();
  return ymd >= monthsBack(now, 3);
}

/** Facets intersect with each other and with the primary filter; types are alternatives (RX-VER-10). */
export function applyFacets(records: HealthRecord[], f: DocumentsFacets, now: Date = new Date()): HealthRecord[] {
  if (!hasFacets(f)) return records;
  return records.filter((r) => {
    if (f.types.length > 0) {
      // A restricted row names no type in the list, so only "Genetic" finds it (VER-AC-10.5).
      const hit = r.isRestricted ? f.types.includes('genetic_report') : r.typeConfirmed && !!r.documentType && f.types.includes(r.documentType);
      if (!hit) return false;
    }
    if (f.provider && (r.isRestricted || r.provider !== f.provider)) return false;
    return inDateFacet(r.documentDate, f.date, now);
  });
}

/** Providers that appear on saved, unrestricted records. Shown only when there are at least two (§6.3). */
export function providerChoices(records: HealthRecord[]): string[] {
  const seen = new Set<string>();
  for (const r of records) if (r.saved && !r.isRestricted && r.provider) seen.add(r.provider);
  return seen.size >= 2 ? [...seen].sort((a, b) => a.localeCompare(b)) : [];
}

export function dateFacetLabel(d: DateFacet): string {
  return t(d === 'month' ? 'documents.filter.thisMonth' : d === 'last3' ? 'documents.filter.last3' : d === 'year' ? 'documents.filter.thisYear' : 'documents.filter.anyTime');
}

/** The server's default title for a record nobody renamed: "Health record · 10 Dec 2026". */
const SERVER_DEFAULT_TITLE = /^Health record · \d/;

/** True for the server's unrenamed "Health record · <upload date>" title. Summary rows carry no flag, so R-00 infers it. */
export const isServerDefaultTitle = (title: string): boolean => SERVER_DEFAULT_TITLE.test(title);

/** A title the server sent for another record: the person's own, else the type or plain "Health record", never the upload date. */
export function serverTitleText(title: string, documentType: DocumentType | null): string {
  if (!isServerDefaultTitle(title)) return title;
  return documentType ? typeShortName(documentType) : t('records.untitledRecord');
}

/** "1 page", "3 pages" (the exact-copy answer does not say photo or PDF). */
export const plainPagesText = (count: number): string => (count === 1 ? t('documents.pageOne') : t('documents.pages', { count }));

/**
 * The exact-copy sheet's card (S-RX-02 section 7) from the server's `duplicateOf`. A title the person gave is theirs.
 * The server's unrenamed "Health record · <date>" would put the upload date up as a title (D2: never), so it is shown
 * the way the list shows an untitled record: the type, or plain "Health record".
 */
export function exactCopyCard(d: DuplicateOf): { recordId: string; title: string; dated: string | null; pages: string; saved: string } {
  return {
    recordId: d.recordId,
    title: serverTitleText(d.title, d.documentType),
    dated: formatDocumentDate(d.documentDate),
    pages: plainPagesText(d.pageCount),
    saved: formatAddedAt(d.savedAt) ?? '—',
  };
}

const RELATION_KEY: Record<RecordLinkRelation, StringKey> = {
  previous_version: 'rec02.linked.earlier',
  newer_version: 'rec02.linked.updated',
  split_from: 'rec02.linked.splitFrom',
  split_into: 'rec02.linked.splitInto',
  same_condition: 'rec02.linked.condition',
  same_medicine: 'rec02.linked.medicine',
};

/** The plain words for how a linked record relates to this one ("Updated copy", "Same condition"). */
export const relationWord = (relation: RecordLinkRelation): string => t(RELATION_KEY[relation]);

export interface LinkedRow {
  id: string;
  title: string;
  meta: string;
}

/**
 * R-DOC-02 "Linked records": one row per record, in the server's order. A record that appears under several
 * relations shows each word once: "Same condition · Same medicine · 22 Nov 2026". An unknown date is left out.
 */
export function linkedRows(links: readonly RecordLink[]): LinkedRow[] {
  const rows = new Map<string, { title: string; words: string[]; date: string | null }>();
  for (const link of links) {
    const row = rows.get(link.recordId) ?? { title: serverTitleText(link.title, link.documentType), words: [], date: formatDocumentDate(link.documentDate) };
    const word = relationWord(link.relation);
    if (!row.words.includes(word)) row.words.push(word);
    rows.set(link.recordId, row);
  }
  return [...rows.entries()].map(([id, r]) => ({ id, title: r.title, meta: [...r.words, ...(r.date ? [r.date] : [])].join(' · ') }));
}

// ---- E02: the Documents view survives a visit to a record ------------------------------------------------
// The filter, the Filter Documents choices and the scroll position are kept while the person stays in Records, so
// coming back from a record lands where they were. Gone when the app closes, and reset by tapping Records again.
export interface DocumentsViewState {
  filter: DocumentsFilter;
  facets: DocumentsFacets;
  scrollY: number;
}

const freshView = (): DocumentsViewState => ({ filter: 'all', facets: NO_FACETS, scrollY: 0 });
let keptView: DocumentsViewState = freshView();

export const documentsView = {
  get: (): DocumentsViewState => keptView,
  set: (patch: Partial<DocumentsViewState>) => {
    keptView = { ...keptView, ...patch };
  },
  reset: () => {
    keptView = freshView();
  },
};
