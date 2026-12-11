// Decides when "Keep private" is switched on for the person as they add a condition (R-CON-01 §6):
// a name that falls in a sensitive category pre-selects Keep private, with the explanation shown. The
// person can switch it off. The categories are in sensitiveConditions.ts.
// DRAFT: the word fragments below only help to recognise a name typed in plain words. They are pending
// legal review (Owner O2, DPDP and GDPR special category), with the category list. Not approved for release.
import { SENSITIVE_CONDITION_CATEGORIES } from './sensitiveConditions';

const FRAGMENTS: readonly string[] = [
  // HIV
  '\\bhiv\\b', '\\baids\\b',
  // Mental health conditions
  'depress', 'anxiety', 'bipolar', 'schizo', 'psychosis', 'psychotic', '\\bptsd\\b', '\\bocd\\b', 'panic', 'eating disorder', 'anorexia nervosa', 'bulimia', 'mental health', 'self.?harm',
  // Sexual and reproductive health
  'syphilis', 'gonorrh', 'chlamydia', 'genital', 'infertil', 'miscarriage', 'abortion', 'termination of pregnancy', '\\bpcos\\b', 'polycystic ovar', 'sexually transmitted', '\\bstd\\b', '\\bsti\\b', 'erectile',
  // Substance use
  'alcohol', 'substance', 'addict', 'opioid', 'drug use', 'drug dependence', 'dependence on',
];

const PATTERN = new RegExp(FRAGMENTS.join('|'), 'i');

/** True when the name looks like one of the sensitive categories. A wrong "no" only means Keep private is not pre-selected. */
export function isSensitiveConditionName(name: string): boolean {
  const text = name.trim();
  if (text === '') return false;
  if (SENSITIVE_CONDITION_CATEGORIES.some((c) => c.toLowerCase() === text.toLowerCase())) return true;
  return PATTERN.test(text);
}
