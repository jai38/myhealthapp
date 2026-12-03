// Display rules for the Records library (R-00, R-DOC-01, R-DOC-02, S06 v1.1). Pure functions:
// the screens stay thin and these carry the tests.
//
// Rules kept here:
//   - A row's date is the document's date. With none, it goes under "Date unknown": the upload
//     date is never shown as the document's date (R-DOC-01 AT-R01-12). Only R-DOC-02's About
//     shows the added date, labelled "Added to Ayoreni".
//   - A bill total is the printed text, grouped the Indian way for reading. It is never
//     recomputed or rounded (DOC-07).
//   - A restricted record shows no type, issuer or title: "Restricted record", its date and
//     its status word only (DOC-08 §4).
//   - Status is always a word with an icon, never colour alone (RX-VER-08).
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { IconName } from '../../design/components/Foundations/iconNames';
import type { DocumentCategory, DocumentRow, DocumentSort, RowExtra, VerificationStatus } from '../../services/records/records-types';

const k = (key: string) => t(key as StringKey);

/** The approved full name (filter sheet, type pickers). */
export function categoryName(category: DocumentCategory): string {
  return k(`records.type.${category}`);
}

/** The short name used in row titles: "Lab Report · Testlab". */
export function categoryShortName(category: DocumentCategory): string {
  return k(`records.typeShort.${category}`);
}

export const CATEGORY_ICONS: Record<DocumentCategory, IconName> = {
  PRESCRIPTION: 'document-text-outline',
  LAB_REPORT: 'flask-outline',
  IMAGING_REPORT: 'scan-outline',
  CONSULTATION_NOTE: 'chatbubbles-outline',
  HOSPITALIZATION: 'bed-outline',
  VACCINATION: 'shield-checkmark-outline',
  BILL: 'receipt-outline',
  GENETIC: 'lock-closed-outline',
  OTHER: 'folder-outline',
};

export function rowIcon(row: Pick<DocumentRow, 'restricted' | 'category'>): IconName {
  if (row.restricted || !row.category) return 'lock-closed-outline';
  return CATEGORY_ICONS[row.category];
}

export function rowTitle(row: Pick<DocumentRow, 'restricted' | 'category' | 'issuer' | 'personTitle'>): string {
  if (row.restricted || !row.category) return t('records.restricted');
  if (row.category === 'OTHER' && row.personTitle?.trim()) return row.personTitle.trim();
  const name = categoryShortName(row.category);
  const issuer = row.issuer?.trim();
  return issuer ? t('records.titleWithIssuer', { type: name, issuer }) : name;
}

// ---- Dates (local calendar dates; "YYYY-MM-DD" never goes through Date parsing) ---------------

interface Ymd {
  y: number;
  m: number;
  d: number;
}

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

/** "21 Nov 2026". */
export function formatDay(value: string | null | undefined): string | null {
  const p = parseYmd(value);
  return p ? `${p.d} ${monthShort(p.m)} ${p.y}` : null;
}

/** A stay: "3–7 Nov 2026", "30 Oct – 2 Nov 2026", "30 Dec 2025 – 2 Jan 2026". */
export function formatRange(start: string | null, end: string | null): string | null {
  const a = parseYmd(start);
  const b = parseYmd(end);
  if (!a) return null;
  if (!b || (a.y === b.y && a.m === b.m && a.d === b.d)) return formatDay(start);
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${monthShort(b.m)} ${b.y}`;
  if (a.y === b.y) return `${a.d} ${monthShort(a.m)} – ${b.d} ${monthShort(b.m)} ${b.y}`;
  return `${formatDay(start)} – ${formatDay(end)}`;
}

export function rowDateText(row: Pick<DocumentRow, 'documentDate' | 'documentDateEnd'>): string {
  return formatRange(row.documentDate, row.documentDateEnd) ?? t('records.dateUnknown');
}

/** The added-on date ("Added to Ayoreni"), from an ISO timestamp, in the phone's time zone. */
export function formatAddedAt(iso: string): string | null {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return null;
  return `${when.getDate()} ${monthShort(when.getMonth() + 1)} ${when.getFullYear()}`;
}

// ---- Extras -----------------------------------------------------------------------------------

/** Indian digit grouping of a printed decimal: "123450.00" → "₹1,23,450", "99.5" → "₹99.50". */
export function formatPrintedRupees(printed: string): string | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(printed);
  if (!match) return null;
  const whole = match[1]!.replace(/^0+(?=\d)/, '');
  const paise = (match[2] ?? '').padEnd(2, '0');
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `₹${grouped}${paise && paise !== '00' ? `.${paise}` : ''}`;
}

export function extraText(extra: RowExtra | null): string | null {
  if (!extra) return null;
  switch (extra.kind) {
    case 'BILL_TOTAL':
      return formatPrintedRupees(extra.printedTotal);
    case 'DOSE_COUNT':
      return extra.count === 1 ? t('records.doseOne') : t('records.doses', { count: extra.count });
    case 'RESULT_COUNT':
      return extra.count === 1 ? t('records.resultOne') : t('records.results', { count: extra.count });
  }
}

/** Row line 2: the date (or range) and one extra. A restricted row shows the date only. */
export function rowDetail(row: DocumentRow): string {
  const date = rowDateText(row);
  if (row.restricted) return date;
  const extra = extraText(row.extra);
  return extra ? `${date} · ${extra}` : date;
}

// ---- Status -----------------------------------------------------------------------------------

export type StatusTone = 'verified' | 'partial' | 'unverified';

export interface StatusView {
  tone: StatusTone;
  icon: IconName;
  label: string;
  /** "3 of 4 checked" or "Not checked yet"; null when Verified. */
  detail: string | null;
}

export function statusView(row: Pick<DocumentRow, 'status' | 'checkedCount' | 'totalCount' | 'restricted'>): StatusView {
  switch (row.status) {
    case 'VERIFIED':
      return { tone: 'verified', icon: 'checkmark-circle', label: t('records.status.verified'), detail: null };
    case 'PARTIALLY_VERIFIED': {
      const counts = !row.restricted && row.checkedCount !== null && row.totalCount !== null && row.totalCount > 0;
      return {
        tone: 'partial',
        icon: 'contrast-outline',
        label: t('records.status.partial'),
        detail: counts ? t('records.checkedOf', { done: row.checkedCount ?? 0, total: row.totalCount ?? 0 }) : null,
      };
    }
    case 'UNVERIFIED':
      return { tone: 'unverified', icon: 'ellipse-outline', label: t('records.status.unverified'), detail: t('records.notCheckedYet') };
  }
}

export type PendingAction = 'verify' | 'continue' | null;

export function pendingAction(status: VerificationStatus): PendingAction {
  if (status === 'UNVERIFIED') return 'verify';
  if (status === 'PARTIALLY_VERIFIED') return 'continue';
  return null;
}

export function isPending(status: VerificationStatus): boolean {
  return status !== 'VERIFIED';
}

/** Screen-reader text for a row: title, date, status and action (AT-R01-17). */
export function rowA11y(row: DocumentRow): string {
  const s = statusView(row);
  const parts = [rowTitle(row), rowDetail(row), s.detail ? `${s.label}, ${s.detail}` : s.label];
  const action = pendingAction(row.status);
  if (action) parts.push(action === 'verify' ? t('records.verify') : t('records.continue'));
  return parts.join(', ');
}

// ---- Grouping (R-DOC-01 §3.5) -----------------------------------------------------------------

export interface RowGroup {
  key: string;
  title: string;
  rows: DocumentRow[];
}

/**
 * By month of the document date, newest first, "Date unknown" last. Sorted by recently added,
 * the server's order is kept in one group so the newest stay on top.
 */
export function groupRows(rows: DocumentRow[], sort: DocumentSort): RowGroup[] {
  if (rows.length === 0) return [];
  if (sort === 'addedAt') return [{ key: 'added', title: t('records.recentlyAdded'), rows }];
  const groups = new Map<string, RowGroup>();
  const unknown: DocumentRow[] = [];
  for (const row of rows) {
    const p = parseYmd(row.documentDate);
    if (!p) {
      unknown.push(row);
      continue;
    }
    const key = `${p.y}-${String(p.m).padStart(2, '0')}`;
    let g = groups.get(key);
    if (!g) {
      g = { key, title: `${monthLong(p.m)} ${p.y}`, rows: [] };
      groups.set(key, g);
    }
    g.rows.push(row);
  }
  const dated = [...groups.values()].sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0));
  for (const g of dated) g.rows.sort((a, b) => ((a.documentDate ?? '') < (b.documentDate ?? '') ? 1 : -1));
  if (unknown.length > 0) dated.push({ key: 'unknown', title: t('records.dateUnknown'), rows: unknown });
  return dated;
}

// ---- Counts -----------------------------------------------------------------------------------

/** R-00 Documents row: "24 documents", "1 document", "Nothing yet". Never a pending count (R00-OD-4). */
export function documentsCountText(count: number): string {
  if (count === 0) return t('records.nothingYet');
  return count === 1 ? t('records.documentOne') : t('records.documents', { count });
}

/** S06 v1.1: "3 documents require verification", "· may not be up to date" when offline. */
export function reviewRowSubtitle(count: number, stale: boolean): string {
  const base = count === 1 ? t('records.review.one') : t('records.review.many', { count });
  return stale ? `${base} ${t('records.mayBeStale')}` : base;
}
