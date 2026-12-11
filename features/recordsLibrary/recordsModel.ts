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
import type { HealthRecord } from '../../services/records/health-records-service';
import { recordStatus, recordStatusWords } from '../reading/readingModel';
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

/** Search by title: case-insensitive, whole query as one piece, blank means no search. */
export function filterByTitle(records: HealthRecord[], query: string): HealthRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return records;
  return records.filter((r) => r.title.toLowerCase().includes(q));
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

export function rowA11y(record: HealthRecord): string {
  // A row with nothing to say between the title and the status (a summary row with no type) skips the gap.
  return t('documents.rowA11y', { title: record.title, detail: rowDetail(record), status: recordStatusWords(recordStatus(record)) }).replace('. . ', '. ');
}

export type DocumentsFilter = 'all' | 'pending' | 'verified';

/** All / Pending Verification / Verified. Pending is the server's own meaning: saved and not Verified (RX-VER-09). */
export function filterByStatus(records: HealthRecord[], filter: DocumentsFilter): HealthRecord[] {
  if (filter === 'all') return records;
  if (filter === 'pending') return records.filter((r) => r.saved && r.verificationStatus !== 'verified');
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
