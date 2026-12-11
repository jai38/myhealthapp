// DEV ONLY. Records home (R-00) with all four rows, for the preview and render tests. Only
// Documents works today; the other three arrive with later tasks, one registry entry each, so the
// preview draws them as stubs with fixed synthetic summary lines (counts, type and date only).
import { documentsSection, type RecordsSection } from '../records/sections';

const stub = (key: RecordsSection['key'], titleKey: RecordsSection['titleKey'], icon: RecordsSection['icon'], line: string): RecordsSection => ({
  key,
  titleKey,
  icon,
  summary: () => line,
  open: () => {},
});

export const PREVIEW_SECTIONS: RecordsSection[] = [
  documentsSection,
  stub('timeline', 'recordsHome.sectionTimeline', 'time-outline', 'Latest: Hospital stay · 3–7 Nov'),
  stub('conditions', 'recordsHome.sectionConditions', 'pulse-outline', '3 conditions'),
  stub('measurements', 'recordsHome.sectionMeasurements', 'pulse', 'Latest: Blood pressure · 20 Nov'),
];
