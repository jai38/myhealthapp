// Sensitive lab test categories hidden by default in lists and previews (HM-01 §3, DOC-02 §13 LAB-OD-06).
// DRAFT: pending legal review (Owner O2). Source: docs/clinical/sensitive-lists-draft.md in
// jai38/ayoreni-docs. Not approved for release. Notifications never name a test (RX-VER-14).
export const SENSITIVE_LAB_TEST_CATEGORIES: readonly string[] = [
  'HIV',
  'Hepatitis',
  'Sexually transmitted infections',
  'Pregnancy',
  'Drug screens',
];
