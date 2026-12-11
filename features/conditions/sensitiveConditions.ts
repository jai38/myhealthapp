// Sensitive condition categories that pre-select Keep private, with the explanation shown (R-CON-01 §6).
// DRAFT: pending legal review (Owner O2, DPDP and GDPR special category). Source: docs/clinical/
// sensitive-lists-draft.md in jai38/ayoreni-docs. Not approved for release. Only the categories are listed
// here; the spec gives examples for the first category only.
export const SENSITIVE_CONDITION_CATEGORIES: readonly string[] = [
  'HIV',
  'Mental health conditions',
  'Sexual and reproductive health',
  'Substance use',
];
