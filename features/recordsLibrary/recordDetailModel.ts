// R-DOC-02 (D5): what the detail screen shows from a saved record's reading, as pure functions. "What you checked"
// follows the type's own 3C groups, read-only; History is told in plain words from the changes the reading kept;
// the tracking word of a medicine comes from the reconcile answer and is never guessed (rule 13).
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { IconName } from '../../design/components/Foundations/iconNames';
import type { Reading, ReadingItem } from '../../services/records/reading-types';
import type { DocumentType } from '../../services/records/reading-types';
import type { HealthRecord, HealthRecordDetail } from '../../services/records/health-records-service';
import type { Reconcile } from '../../services/reconcile/reconcile-types';
import { fieldLabel, formatDocumentDate, isChecked, itemSubtitle, itemTitle, valueOf } from '../reading/readingModel';
import { DETAILS_FIELDS, TYPE_REVIEWS, groupsFor } from '../reading/typeRegistry';

export type Mark = 'confirmed' | 'notChecked' | 'unable';

export interface CheckedRow {
  id: string;
  title: string;
  subtitle: string;
  mark: Mark;
  icon: IconName;
  /** A medicine line: its tile shows the pill (R-DOC-02 board), not a medical bag. */
  medicine: boolean;
  /** "changed 24 Nov", when the reading kept an earlier value of this item. */
  changed: string | null;
}

export interface CheckedGroup {
  group: string;
  title: string;
  rows: CheckedRow[];
}

const KIND_ICON: Record<string, IconName> = {
  result: 'flask-outline',
  test: 'flask-outline',
  followup: 'calendar-outline',
  referral: 'document-text-outline',
  diagnosis: 'clipboard-outline',
  procedure: 'bed-outline',
  vital: 'pulse-outline',
  dose: 'shield-checkmark-outline',
  line: 'receipt-outline',
  total: 'receipt-outline',
  amount: 'receipt-outline',
  details: 'document-text-outline',
};

export function markOf(item: ReadingItem): Mark {
  if (isChecked(item.state)) return 'confirmed';
  return item.state === 'unable_to_verify' ? 'unable' : 'notChecked';
}

/** "24 Nov", from an ISO instant, in the phone's time zone. */
export function shortDate(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getDate()} ${t(`month.${d.getMonth() + 1}` as StringKey)}`;
}

/** The latest earlier value's date on an item, if the person (or a reread) changed it after saving. */
export function lastChangeAt(item: ReadingItem): string | null {
  let latest: string | null = null;
  for (const f of item.fields) for (const h of f.history) if (!latest || h.changedAt > latest) latest = h.changedAt;
  return latest;
}

/** The record's content in its type's 3C order, active items only, each with its mark. Details stay one row. */
export function checkedGroups(reading: Reading, type: DocumentType): CheckedGroup[] {
  const out: CheckedGroup[] = [];
  for (const g of groupsFor(type)) {
    const items = reading.items.filter((i) => i.group === g.group && i.state !== 'removed');
    if (items.length === 0) continue;
    out.push({
      group: g.group,
      title: t(g.titleKey),
      rows: items.map((item) => {
        const changed = lastChangeAt(item);
        const isDetails = item.group === 'details';
        return {
          id: item.id,
          title: isDetails ? t('reading.group.details') : itemTitle(item),
          subtitle: isDetails ? detailsLine(item, type) : itemSubtitle(item),
          mark: markOf(item),
          icon: KIND_ICON[item.kind] ?? 'document-text-outline',
          medicine: item.kind === 'medicine',
          changed: changed ? shortDate(changed) : null,
        };
      }),
    });
  }
  return out;
}

/** One calm line for a details card: the date and the source, as written. Never guessed. */
function detailsLine(item: ReadingItem, type: DocumentType): string {
  const parts: string[] = [];
  const defs = DETAILS_FIELDS[type];
  for (const def of defs) {
    if (def.key === 'notes' || def.key === 'nameOnDocument' || def.key === 'reportId') continue;
    const v = valueOf(item, def.key);
    if (!v) continue;
    parts.push(def.date ? formatDocumentDate(v) ?? v : v);
    if (parts.length === 2) break;
  }
  return parts.join(' · ');
}

/** The type's disclaimer, repeated here (R-DOC-02 §3.4), or null. */
export function disclaimerFor(type: DocumentType): string | null {
  const key = TYPE_REVIEWS[type].disclaimerKey;
  return key ? t(key) : null;
}

/** "Prescription · Dr. Rao · 22 Nov 2026" under What you checked. */
export function checkedSubtitle(title: string, documentDate: string | null): string {
  const date = formatDocumentDate(documentDate);
  return date ? t('rec02.checked.sub', { title, date }) : t('rec02.checked.sub.nodate', { title });
}

// ---- Medicines and their tracking word (R-DOC-02 §3.5, ST-01 §4) -----------------------------------

export type Tracking = 'tracking' | 'notTracked' | 'recordOnly' | 'notReady' | 'decideLater';

export const TRACKING_KEY: Record<Tracking, StringKey> = {
  tracking: 'rec02.meds.tracking',
  notTracked: 'rec02.meds.notTracked',
  recordOnly: 'rec02.meds.recordOnly',
  notReady: 'rec02.meds.notReady',
  decideLater: 'rec02.meds.decideLater',
};

export interface MedicineLine {
  id: string;
  name: string;
  detail: string;
  /** null when the phone doesn't know (no answer from the server): no word is shown, none is guessed. */
  tracking: Tracking | null;
  /** More exact words for a tracked line: "Tracking · reminders on", or the course's status word. null: the plain tracking word. */
  note: TrackingNote | null;
}

export interface TrackingNote {
  text: string;
  /** `tracking`: an active course (shown in the tracking colour); `status`: a paused, stopped or completed course. */
  tone: 'tracking' | 'status';
}

/** The words a line shows: its note when it has one, else the plain tracking word. */
export const trackingText = (line: Pick<MedicineLine, 'tracking' | 'note'>): string | null => line.note?.text ?? (line.tracking ? t(TRACKING_KEY[line.tracking]) : null);

/** The decision a person made on S-RX-04, as the tracking word. `link`, `track`, `change`, `restart`, `new_course` and `keep_existing` all leave a tracked medicine. */
export function trackingOfDecision(decision: string | null | undefined, ready: boolean): Tracking {
  if (!ready) return 'notReady';
  switch (decision) {
    case 'link':
    case 'keep_existing':
    case 'track':
    case 'change':
    case 'restart':
    case 'new_course':
      return 'tracking';
    case 'record_only':
      return 'recordOnly';
    case 'decide_later':
      return 'decideLater';
    default:
      return 'notTracked';
  }
}

/** Medicine rows for the section: active medicine items, with the tracking word from `tracking[itemId]` when known. */
export function medicineLines(reading: Reading, tracking: Record<string, Tracking> | null, notes: Record<string, TrackingNote> | null = null): MedicineLine[] {
  return reading.items
    .filter((i) => i.kind === 'medicine' && i.state !== 'removed')
    .map((item) => ({ id: item.id, name: itemTitle(item), detail: itemSubtitle(item), tracking: tracking?.[item.id] ?? null, note: tracking?.[item.id] === 'tracking' ? (notes?.[item.id] ?? null) : null }));
}

/** "Set Up Medicines" shows only when verified medicines have no decision yet (R-DOC-02 §3.5). */
export function needsSetUp(lines: MedicineLine[], reading: Reading): boolean {
  const byId = new Map(reading.items.map((i) => [i.id, i]));
  return lines.some((l) => l.tracking === 'notTracked' && isChecked(byId.get(l.id)?.state ?? 'needs_check'));
}

/** A tracked medicine whose line was changed after saving: the amber banner with Review Medicine (§4). */
export function affectedMedicine(reading: Reading, lines: MedicineLine[]): MedicineLine | null {
  const byId = new Map(reading.items.map((i) => [i.id, i]));
  return lines.find((l) => l.tracking === 'tracking' && byId.get(l.id)?.state === 'needs_check' && lastChangeAt(byId.get(l.id)!) !== null) ?? null;
}

// ---- History (R-DOC-02 §3.7) -----------------------------------------------------------------------

export interface HistoryEvent {
  id: string;
  at: string;
  text: string;
}

/** Newest first. Told from what the reading kept: the save, and each value changed afterwards. */
export function historyEvents(record: Pick<HealthRecord, 'saved' | 'savedAt'>, reading: Reading | null, type: DocumentType | null): HistoryEvent[] {
  const events: HistoryEvent[] = [];
  if (record.saved && record.savedAt) {
    const d = shortDate(record.savedAt);
    if (d) events.push({ id: 'saved', at: record.savedAt, text: t('rec02.history.saved', { date: d }) });
  }
  if (reading && type) {
    for (const item of reading.items) {
      if (item.state === 'removed') continue;
      for (const f of item.fields) {
        const last = f.history.length > 0 ? f.history[f.history.length - 1]! : null;
        if (!last) continue;
        const d = shortDate(last.changedAt);
        if (!d) continue;
        const label = fieldLabel(type, item, f.key);
        const isDetails = item.group === 'details';
        events.push({
          id: `${item.id}:${f.key}`,
          at: last.changedAt,
          text: isDetails
            ? t('rec02.history.changedNoName', { label, date: d })
            : t('rec02.history.changed', { label, name: itemTitle(item), date: d }),
        });
      }
    }
  }
  return events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

// ---- Restricted record (R-DOC-02 §9) ---------------------------------------------------------------

export interface DetailRow {
  label: string;
  value: string;
}

/** Report details of a restricted record: only what the person typed on the details card, as typed. */
export function restrictedRows(reading: Reading | null): DetailRow[] {
  const item = reading?.items.find((i) => i.group === 'details' && i.state !== 'removed');
  if (!item) return [];
  const rows: DetailRow[] = [];
  for (const def of DETAILS_FIELDS.genetic_report) {
    if (def.key === 'notes') continue;
    const v = valueOf(item, def.key);
    if (v) rows.push({ label: t(def.labelKey), value: def.date ? formatDocumentDate(v) ?? v : v });
  }
  return rows;
}

/**
 * The tracking word of each medicine line, from S-RX-04's answer. A line is matched by its id, then by the name as
 * written. A record that isn't ready for reconcile (or a line the server doesn't list) gets no word: none is guessed.
 */
export function trackingMap(reading: Reading, rec: Pick<Reconcile, 'ready' | 'medicines' | 'notReady'>): Record<string, Tracking> {
  const out: Record<string, Tracking> = {};
  if (!rec.ready) return out;
  const lines = [...rec.medicines.map((l) => ({ l, ready: true })), ...rec.notReady.map((l) => ({ l, ready: false }))];
  for (const item of reading.items) {
    if (item.kind !== 'medicine' || item.state === 'removed') continue;
    const name = itemTitle(item).trim().toLowerCase();
    const hit = lines.find((x) => x.l.lineId === item.id) ?? lines.find((x) => x.l.name.trim().toLowerCase() === name);
    if (hit) out[item.id] = trackingOfDecision(hit.l.decision?.decision ?? null, hit.ready);
  }
  return out;
}


const COURSE_STATUS_KEY: Record<string, StringKey> = { PAUSED: 'courseStatus.paused', DISCONTINUED: 'courseStatus.stopped', COMPLETED: 'courseStatus.completed' };

/**
 * "Tracking · reminders on/off" for a tracked line whose course is ACTIVE and whose `remindersOn` the server sent; for a
 * paused, stopped or completed course its status word (ST-01) instead. A course the line does not list, or no
 * `remindersOn`, adds nothing: the plain "Tracking" stays and nothing is guessed (rule 13).
 */
export function trackingNotes(reading: Reading, rec: Pick<Reconcile, 'ready' | 'medicines' | 'notReady'>): Record<string, TrackingNote> {
  const out: Record<string, TrackingNote> = {};
  if (!rec.ready) return out;
  const lines = [...rec.medicines, ...rec.notReady];
  for (const item of reading.items) {
    if (item.kind !== 'medicine' || item.state === 'removed') continue;
    const name = itemTitle(item).trim().toLowerCase();
    const line = lines.find((l) => l.lineId === item.id) ?? lines.find((l) => l.name.trim().toLowerCase() === name);
    const courseId = line?.decision?.courseId;
    if (!line || !courseId || trackingOfDecision(line.decision?.decision ?? null, line.ready) !== 'tracking') continue;
    const course = line.matches?.find((c) => c.courseId === courseId) ?? (line.comparison?.courseId === courseId ? line.comparison.now : undefined);
    if (!course) continue;
    const statusKey = COURSE_STATUS_KEY[course.status];
    if (statusKey) out[item.id] = { text: t(statusKey), tone: 'status' };
    else if (course.status === 'ACTIVE' && typeof line.remindersOn === 'boolean') {
      out[item.id] = { text: t(line.remindersOn ? 'rec02.meds.trackingRemindersOn' : 'rec02.meds.trackingRemindersOff'), tone: 'tracking' };
    }
  }
  return out;
}

/**
 * V04: what a Share Original sends. The whole original file, always: a record made by splitting a mixed PDF has
 * no file of its own, only a page range of the original (there is no request that cuts the pages out, and the
 * phone does not cut PDFs). `range` is that page range, when the record is one part of a split file.
 */
export interface ShareScope {
  splitPart: boolean;
  range: { from: number; to: number; total: number | null } | null;
  pageCount: number;
  isPdf: boolean;
}

export function shareScope(record: Pick<HealthRecordDetail, 'pages' | 'pageCount' | 'fileType'>): ShareScope {
  const part = record.pages.find((p) => p.pdfPageFrom !== undefined && p.pdfPageTo !== undefined);
  const total = record.pages.reduce<number | null>((m, p) => (p.pdfPageCount !== null && (m === null || p.pdfPageCount > m) ? p.pdfPageCount : m), null);
  const range = part && part.pdfPageFrom !== undefined && part.pdfPageTo !== undefined ? { from: part.pdfPageFrom, to: part.pdfPageTo, total } : null;
  // A part that covers the whole file is not a part.
  const splitPart = range !== null && !(range.from === 1 && range.total !== null && range.to >= range.total);
  return { splitPart, range: splitPart ? range : null, pageCount: record.pageCount, isPdf: record.fileType === 'PDF' };
}
