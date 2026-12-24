// What S-RX-05 says after a save (S-RX-05; D6, D7). Read back from what the server returned, never
// from what the app meant to do. Saving creates no medicine course, schedule, reminder, task or
// dose in this phase (D6), so the summary says the medicines were saved with the record and
// nothing else. There is no verification reminder here (D7: Phase 8).
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import type { DocumentType, Reading, ReadingItem, VerificationStatus } from '../../services/records/reading-types';
import { pagesText } from '../recordsLibrary/recordsModel';
import { activeItems, formatDocumentDate, isChecked, itemSubtitle, itemTitle, valueOf, isNotRead } from './readingModel';
import { TYPE_META } from './typeRegistry';
import { reconcileEntry } from '../reconcile/entryModel';

export interface SummaryLine {
  id: string;
  title: string;
  sub?: string;
}

export interface SummaryModel {
  headline: string;
  status: VerificationStatus;
  meta: string;
  record: SummaryLine[];
  /** Confirmed medicines, listed as "Saved with this record". Empty unless a prescription was read. */
  medicines: SummaryLine[];
  showMedicines: boolean;
  tests: SummaryLine[];
  /** Lines kept in the record only: medicine changes, allergies, reactions, recommendations, vitals (D6). */
  kept: Array<{ id: string; title: string; lines: SummaryLine[] }>;
  stillReading: boolean;
  readingFailed: boolean;
  /** Saved without AI reading: not a failure. */
  notRead: boolean;
  /** Not Verified and the reading is usable: Finish Checking opens 3C again. */
  canFinish: boolean;
  /** S-RX-04 has something to review: the confirmed medicines, or only the follow-ups. */
  review: 'medicines' | 'followups' | null;
}

export function summaryModel(record: HealthRecordDetail, reading: Reading | null): SummaryModel {
  const type: DocumentType | null = record.documentType;
  const stillReading = reading?.readingStatus === 'reading';
  const notRead = isNotRead(record, reading);
  const readingFailed = reading?.readingStatus === 'failed' && !notRead;
  const read = reading !== null && reading.readingStatus === 'read';
  // Items typed by hand on a record that was never read are listed like any others.
  const usable = read || (notRead && reading !== null && activeItems(reading).length > 0);
  const status = record.verificationStatus;

  const items = usable ? activeItems(reading) : [];
  const details = items.find((i) => i.group === 'details');
  // A restricted record names nothing: no date, no lab, no test (v1.7 §6).
  const restricted = type === 'genetic_report' || record.isRestricted;
  const who = details && type ? whoOf(type, details) : null;
  const date = restricted ? null : formatDocumentDate(record.documentDate);
  const meta = (restricted ? [pagesText(record)] : [date, who, pagesText(record)]).filter(Boolean).join(' · ');

  const open = items.filter((i) => !isChecked(i.state));
  const savedTitle = stillReading || readingFailed || !usable ? t('summary.record.originalSaved') : type === 'genetic_report' ? t('summary.restricted.saved') : t('summary.record.saved');
  const statusLine: StringKey =
    type === 'genetic_report' && status === 'verified'
      ? 'summary.restricted.verified'
      : status === 'verified'
        ? 'summary.status.verified'
        : status === 'partially_verified'
          ? 'summary.status.partial'
          : 'summary.status.unverified';
  const recordLines: SummaryLine[] = [{ id: 'saved', title: savedTitle, sub: t(statusLine) }];
  recordLines.push(...typeLines(type, items));
  if (open.length > 0 && status !== 'verified') {
    recordLines.push({
      id: 'left',
      title: open.length === 1 ? t('summary.left.one') : t('summary.left.many', { count: open.length }),
      sub: open
        .map((i) => (i.group === 'details' ? t('reading.group.details') : itemTitle(i)))
        .slice(0, 4)
        .join(', '),
    });
  }

  const meds = items.filter((i) => i.kind === 'medicine' && isChecked(i.state));
  const tests = items.filter((i) => (i.kind === 'test' || i.kind === 'followup' || i.kind === 'referral') && isChecked(i.state));
  const kept = KEPT.map(({ kind, titleKey }) => ({ id: kind, title: t(titleKey), lines: items.filter((i) => i.kind === kind && isChecked(i.state)).map((i) => ({ id: i.id, title: itemTitle(i), sub: t('summary.tests.line') })) })).filter((g) => g.lines.length > 0);
  return {
    headline: type ? t(TYPE_META[type].savedKey) : t('rtype.other_document.saved'),
    status,
    meta,
    record: recordLines,
    medicines: meds.map((m) => ({ id: m.id, title: itemTitle(m), sub: itemSubtitle(m) || undefined })),
    showMedicines: (read || meds.length > 0) && (type === 'prescription' || type === 'consultation' || type === 'hospitalization'),
    tests: tests.map((x) => ({ id: x.id, title: itemTitle(x), sub: t('summary.tests.line') })),
    kept,
    stillReading,
    readingFailed,
    notRead,
    canFinish: status !== 'verified' && (read || notRead),
    review: read ? (reconcileEntry(type, items)?.kind ?? null) : null,
  };
}

// ---- Per type -----------------------------------------------------------------------------------------------

/** Who the document is from, as written: the line under the headline. */
function whoOf(type: DocumentType, details: ReadingItem): string | null {
  const key: Record<DocumentType, string> = {
    prescription: 'doctorName',
    consultation: 'doctorName',
    hospitalization: 'hospitalName',
    laboratory_report: 'labName',
    imaging_report: 'centreName',
    medical_bill: 'providerName',
    vaccination: 'issuer',
    other_document: 'issuer',
    genetic_report: 'laboratory',
  };
  return valueOf(details, key[type]);
}

const KEPT: Array<{ kind: string; titleKey: StringKey }> = [
  { kind: 'recommendation', titleKey: 'summary.kept.recommendations' },
  { kind: 'vital', titleKey: 'summary.kept.vitals' },
  { kind: 'medicine_change', titleKey: 'summary.kept.changes' },
  { kind: 'allergy', titleKey: 'summary.kept.allergies' },
  { kind: 'reaction', titleKey: 'summary.kept.reactions' },
];

/** The record group's extra lines for a type, read back from what the server holds (S-RX-05 §3). */
function typeLines(type: DocumentType | null, items: ReadingItem[]): SummaryLine[] {
  const lines: SummaryLine[] = [];
  if (type === 'laboratory_report') {
    const results = items.filter((i) => i.kind === 'result');
    if (results.length > 0) {
      const done = results.filter((i) => isChecked(i.state)).length;
      lines.push({ id: 'results', title: t('summary.lab.results', { total: results.length, done, left: results.length - done }) });
    }
  }
  if (type === 'vaccination') {
    const doses = items.filter((i) => i.kind === 'dose');
    if (doses.length > 0) lines.push({ id: 'doses', title: t('summary.vaccine.doses', { count: doses.length, done: doses.filter((i) => isChecked(i.state)).length }) });
  }
  if (type === 'medical_bill') {
    const total = items.find((i) => i.kind === 'total' && isChecked(i.state));
    const amount = total ? valueOf(total, 'amount') : null;
    if (amount) lines.push({ id: 'total', title: t('summary.bill.total', { amount }) });
  }
  return lines;
}
