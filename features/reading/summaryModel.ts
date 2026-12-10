// What S-RX-05 says after a save (S-RX-05; D6, D7). Read back from what the server returned, never
// from what the app meant to do. Saving creates no medicine course, schedule, reminder, task or
// dose in this phase (D6), so the summary says the medicines were saved with the record and
// nothing else. There is no verification reminder here (D7: Phase 8).
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import type { DocumentType, Reading, VerificationStatus } from '../../services/records/reading-types';
import { pagesText } from '../recordsLibrary/recordsModel';
import { activeItems, formatDocumentDate, isChecked, itemSubtitle, itemTitle, valueOf } from './readingModel';
import { TYPE_META } from './typeRegistry';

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
  stillReading: boolean;
  readingFailed: boolean;
  /** Not Verified and the reading is usable: Finish Checking opens 3C again. */
  canFinish: boolean;
}

export function summaryModel(record: HealthRecordDetail, reading: Reading | null): SummaryModel {
  const type: DocumentType | null = record.documentType;
  const stillReading = reading?.readingStatus === 'reading';
  const readingFailed = reading?.readingStatus === 'failed';
  const usable = reading !== null && reading.readingStatus === 'read';
  const status = record.verificationStatus;

  const items = usable ? activeItems(reading) : [];
  const details = items.find((i) => i.group === 'details');
  const doctor = details ? valueOf(details, 'doctorName') : null;
  const date = formatDocumentDate(record.documentDate);
  const meta = [date, doctor, pagesText(record)].filter(Boolean).join(' · ');

  const open = items.filter((i) => !isChecked(i.state));
  const savedTitle = stillReading || readingFailed || !usable ? t('summary.record.originalSaved') : t('summary.record.saved');
  const statusLine: StringKey = status === 'verified' ? 'summary.status.verified' : status === 'partially_verified' ? 'summary.status.partial' : 'summary.status.unverified';
  const recordLines: SummaryLine[] = [{ id: 'saved', title: savedTitle, sub: t(statusLine) }];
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
  const tests = items.filter((i) => (i.kind === 'test' || i.kind === 'followup') && isChecked(i.state));
  return {
    headline: type ? t(TYPE_META[type].savedKey) : t('rtype.other_document.saved'),
    status,
    meta,
    record: recordLines,
    medicines: meds.map((m) => ({ id: m.id, title: itemTitle(m), sub: itemSubtitle(m) || undefined })),
    showMedicines: type === 'prescription' && usable,
    tests: tests.map((x) => ({ id: x.id, title: itemTitle(x), sub: t('summary.tests.line') })),
    stillReading,
    readingFailed,
    canFinish: status !== 'verified' && usable,
  };
}
