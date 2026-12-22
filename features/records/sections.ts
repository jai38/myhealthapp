// The rows on Records home (R-00 v1.1, D20). A row exists only for a section that works. Adding a
// section is one entry in RECORDS_SECTIONS below: its title, icon, summary line and where it opens.
// The order is fixed here, whatever order entries are listed in, so the layout stays steady when
// Medical Timeline, Medical Conditions and Health Measurements arrive.
//
// D1: a summary line is a count, or the latest entry's type and date. Never a value, a result, a
// diagnosis or a judgement ("high", "normal", "3 to check").
import type { IconName } from '../../design/components/Foundations/iconNames';
import { t, type StringKey } from '../../design/strings';
import type { RecordsSummary } from '../../services/records/records-summary';
import { summaryLine } from '../conditions/conditionsModel';
import { measurementsLine } from '../measurements/summaryLine';
import { timelineLine } from '../timeline/timelineModel';

export type SectionKey = 'timeline' | 'documents' | 'conditions' | 'measurements';

/** The approved order (R-00 §3, VER §5.3). */
export const SECTION_ORDER: readonly SectionKey[] = ['timeline', 'documents', 'conditions', 'measurements'];

export interface RecordsHomeNav {
  /** Documents, All. `sort: 'added'` is "See All Documents" under Recently added; `search` opens the search. */
  openDocuments: (opts?: { sort?: 'added'; search?: boolean }) => void;
  openRecord: (id: string) => void;
  openReview?: (id: string) => void;
  /** The Medical Timeline row (R-TL-01). */
  openTimeline?: () => void;
  /** The Medical Conditions row. */
  openConditions?: () => void;
  /** The Health Measurements row. */
  openMeasurements?: () => void;
  addRecord: () => void;
}

export interface RecordsSection {
  key: SectionKey;
  titleKey: StringKey;
  icon: IconName;
  /** One line from counts, type and date only. "Nothing yet" when the section is empty. */
  summary: (summary: RecordsSummary) => string;
  open: (nav: RecordsHomeNav) => void;
}

/**
 * Medical Timeline (R-TL-01, Plan v2 Phase 9 T10). The line reads the summary's `timeline` row: a count, or
 * the newest dated entry's type and date ("Latest: Hospital stay · 3–7 Nov"). Never a title, a value or a
 * judgement (D1). Nothing yet reads "Nothing yet".
 */
export const timelineSection: RecordsSection = {
  key: 'timeline',
  titleKey: 'recordsHome.sectionTimeline',
  icon: 'time-outline',
  summary: (s) => timelineLine(s.timeline, new Date()),
  open: (nav) => nav.openTimeline?.(),
};

export const documentsSection: RecordsSection = {
  key: 'documents',
  titleKey: 'documents.title',
  icon: 'document-text-outline',
  // What Documents lists: saved records and uploads not saved yet (R2-06).
  summary: (s) => {
    const count = s.documents.count + (s.documents.unsaved ?? 0);
    return count === 0
      ? t('recordsHome.nothingYet')
      : count === 1
        ? t('recordsHome.documentsCountOne')
        : t('recordsHome.documentsCount', { count });
  },
  // R00 AT-03: Documents opens R-DOC-01 with All selected.
  open: (nav) => nav.openDocuments(),
};

/**
 * Medical Conditions (R-CON-01, Plan v2 Phase 9 T7). The line is counts only: "3 current · 2 to review"
 * (v1.1 wins over R00-OD-3). A condition's name never goes into it (D1). "To review" appears here only.
 * Nothing goes on Today and nothing in notifications.
 */
export const conditionsSection: RecordsSection = {
  key: 'conditions',
  titleKey: 'recordsHome.sectionConditions',
  icon: 'clipboard-outline',
  summary: (s) => summaryLine(s.conditions),
  open: (nav) => nav.openConditions?.(),
};

/**
 * Health Measurements (HM-01, Plan v2 Phase 9 T9). The line reads the summary's `measurements` row: a
 * count, or the newest reading's type and date ("Latest: Blood pressure · 20 Nov"). Never a value, a
 * result or a judgement (D1). Nothing yet reads "Nothing yet".
 */
export const measurementsSection: RecordsSection = {
  key: 'measurements',
  titleKey: 'recordsHome.sectionMeasurements',
  icon: 'pulse',
  summary: (s) => measurementsLine(s.measurements, new Date()),
  open: (nav) => nav.openMeasurements?.(),
};

/** Sections that work today, in the approved order (orderedSections sorts them whatever order they are listed in). */
export const RECORDS_SECTIONS: RecordsSection[] = [timelineSection, documentsSection, conditionsSection, measurementsSection];

/** In the approved order, whatever order they were listed in. */
export function orderedSections(list: readonly RecordsSection[] = RECORDS_SECTIONS): RecordsSection[] {
  return [...list].sort((a, b) => SECTION_ORDER.indexOf(a.key) - SECTION_ORDER.indexOf(b.key));
}

/**
 * While Documents is the only section the Records tab opens Documents directly (R-00 v1.1, D20);
 * Records home appears once a second section exists.
 */
export function showsRecordsHome(list: readonly RecordsSection[] = RECORDS_SECTIONS): boolean {
  return list.length > 1;
}
