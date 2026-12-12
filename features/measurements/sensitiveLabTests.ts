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

// The words a printed test or panel name is matched on, per category above. DRAFT with the list: pending
// legal review (Owner O2). A name that matches is hidden on the phone behind "N hidden tests" (LAB-OD-06).
// The server hides nothing; this is the only place the list is applied.
export const SENSITIVE_LAB_KEYWORDS: readonly string[] = [
  'hiv',
  'hepatitis',
  'hbsag',
  'hcv',
  'hbv',
  'vdrl',
  'syphilis',
  'chlamydia',
  'gonorrh',
  'herpes',
  'trichomon',
  'pregnancy',
  'hcg',
  'drug screen',
  'drugs of abuse',
  'drug of abuse',
  'urine drug',
  'cannabis',
  'opiate',
  'amphetamine',
  'cocaine',
  'benzodiazepine',
];
