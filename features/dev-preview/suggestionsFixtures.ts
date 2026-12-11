// DEV ONLY. Synthetic suggestions for the Screen C preview and render tests (Plan v2 Phase 9 T8): "Asha Test",
// wordings as a visit note or hospital record would hold them. `oftenMeans` is empty everywhere, as the
// server's is until the clinically reviewed list is signed off (D2). Nothing here is a real person's data.
import type { Suggestion, SuggestionGroup } from '../../services/conditions/conditions-types';
import type { PickCourse, PickRecord } from '../conditions/suggestionsModel';

/** A suggestion as the server sends it, with the empty reviewed list. */
export const sug = (itemId: string, wording: string, extra: Partial<Suggestion> = {}): Suggestion => ({
  itemId,
  wording,
  suggestedCertainty: 'CONFIRMED',
  oftenMeans: [],
  matchingConditionId: null,
  firstMentioned: null,
  ...extra,
});

export const VISIT: SuggestionGroup['record'] = { id: 'rec-s1', title: 'Asha Test visit note', documentType: 'consultation', documentDate: '2026-12-02' };
export const HOSPITAL: SuggestionGroup['record'] = { id: 'rec-s2', title: 'Asha Test hospital summary', documentType: 'hospitalization', documentDate: '2025-03-03' };
export const DISCHARGE: SuggestionGroup['record'] = { id: 'rec-s3', title: 'Asha Test discharge summary', documentType: 'hospitalization', documentDate: '2024-06-10' };

/** The record each fixture item belongs to. */
export const ITEMS: { record: SuggestionGroup['record']; suggestion: Suggestion; dismissedAt?: string }[] = [
  { record: VISIT, suggestion: sug('item-1', 'HTN', { firstMentioned: '2026-10-12' }) },
  { record: VISIT, suggestion: sug('item-2', 'T2DM') },
  // Already listed under this name: the card leads with Link to High blood pressure (AT-CON-17).
  { record: VISIT, suggestion: sug('item-3', 'High blood pressure', { matchingConditionId: 'con-1' }) },
  { record: HOSPITAL, suggestion: sug('item-4', '? Dengue', { suggestedCertainty: 'SUSPECTED', firstMentioned: '2025-03-03' }) },
  { record: HOSPITAL, suggestion: sug('item-5', 'Provisional: viral fever', { suggestedCertainty: 'SUSPECTED' }) },
  { record: HOSPITAL, suggestion: sug('item-d1', 'Fever', { dismissedAt: '2026-12-05T08:00:00.000Z' }), dismissedAt: '2026-12-05T08:00:00.000Z' },
];

/** A discharge summary with six wordings (AT-CON-14). */
export const DISCHARGE_ITEMS: typeof ITEMS = ['Testwording A', 'Testwording B', 'Testwording C', 'Testwording D', 'Testwording E', 'Testwording F'].map((w, i) => ({
  record: DISCHARGE,
  suggestion: sug(`item-x${i + 1}`, w),
}));

export const FAKE_RECORDS: PickRecord[] = [
  { id: 'rec-a', title: 'Asha Test blood report', documentType: 'laboratory_report', documentDate: '2026-11-18' },
  { id: 'rec-b', title: 'Asha Test scan report', documentType: 'imaging_report', documentDate: '2026-09-02' },
  { id: 'rec-v1', title: 'Asha Test visit note', documentType: 'consultation', documentDate: '2026-10-12' },
];
export const FAKE_COURSES: PickCourse[] = [
  { id: 'course-1', nameAsWritten: 'Testmed A 500 mg' },
  { id: 'course-2', nameAsWritten: 'Testmed B 10 mg' },
];
