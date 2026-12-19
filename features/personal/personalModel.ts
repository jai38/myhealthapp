// Pure rules for Personal details (PR-01 §8, Phase 10 T9). The fields and the gender chips are the S03
// ones, exactly. No React, no I/O, no clock reads: today is a parameter.
import type { StringKey } from '../../design/strings';
import type { Account, ProfilePatch } from '../../services/auth/phone-auth-client';
import { isRealPastDate, isUnder18, type Gender } from '../signin/signinModel';

export interface Ymd {
  year: number;
  month: number;
  day: number;
}

export interface PersonalForm {
  fullName: string;
  dateOfBirth: Ymd | null;
  gender: Gender | null;
  genderSelfDescription: string;
  email: string;
}

export const GENDER_VALUES: readonly Gender[] = ['MALE', 'FEMALE', 'OTHER', 'SELF_DESCRIBE', 'PREFER_NOT_TO_SAY'];

/** The saved details are what the server last said; a field it left out stays empty (rule 13). */
export function formFromAccount(a: Pick<Account, 'fullName' | 'dateOfBirth' | 'gender' | 'genderSelfDescription' | 'email'>): PersonalForm {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a.dateOfBirth ?? '');
  const known = (GENDER_VALUES as readonly string[]).includes(a.gender ?? '') ? (a.gender as Gender) : null;
  // One "Other / Self-describe" button (D9): a stored SELF_DESCRIBE with no words is the same as OTHER.
  const gender = known === 'SELF_DESCRIBE' && (a.genderSelfDescription ?? '').trim() === '' ? 'OTHER' : known;
  return {
    fullName: a.fullName ?? '',
    dateOfBirth: m ? { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) } : null,
    gender,
    genderSelfDescription: a.genderSelfDescription ?? '',
    email: a.email ?? '',
  };
}

export function ymdString(d: Ymd): string {
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

export type PersonalField = 'fullName' | 'dateOfBirth' | 'gender' | 'genderSelfDescription' | 'email';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Field errors, empty when the form may be sent. Under 18 is not a field error: see `isUnder18Dob`. */
export function validatePersonal(form: PersonalForm, today: Ymd): Partial<Record<PersonalField, StringKey>> {
  const errors: Partial<Record<PersonalField, StringKey>> = {};
  if (form.fullName.trim().length === 0) errors.fullName = 'personal.errorName';
  if (!form.dateOfBirth || !isRealPastDate(form.dateOfBirth, today)) errors.dateOfBirth = 'personal.errorDob';
  if (form.gender === null) errors.gender = 'personal.errorGender';
  // The server needs the words when Self-describe is chosen (api.md: 400 on genderSelfDescription otherwise).
  if (form.gender === 'SELF_DESCRIBE' && form.genderSelfDescription.trim() === '') errors.genderSelfDescription = 'personal.errorSelfDescribe';
  if (form.email.trim() !== '' && !EMAIL.test(form.email.trim())) errors.email = 'personal.errorEmail';
  return errors;
}

/** AT-PR1-05: a date of birth under 18 shows the message and nothing is saved. */
export function isUnder18Dob(form: PersonalForm, today: Ymd): boolean {
  return form.dateOfBirth !== null && isRealPastDate(form.dateOfBirth, today) && isUnder18(form.dateOfBirth, today);
}

/** The name was edited: the note "Documents you’ve already checked keep their checks." shows. */
export function nameChanged(form: PersonalForm, saved: PersonalForm): boolean {
  return form.fullName.trim() !== saved.fullName.trim();
}

const sameDob = (a: Ymd | null, b: Ymd | null) => (a === null || b === null ? a === b : ymdString(a) === ymdString(b));

/** True when something differs from what is saved. */
export function hasChanges(form: PersonalForm, saved: PersonalForm): boolean {
  return (
    form.fullName.trim() !== saved.fullName.trim() ||
    !sameDob(form.dateOfBirth, saved.dateOfBirth) ||
    form.gender !== saved.gender ||
    (form.gender === 'SELF_DESCRIBE' && form.genderSelfDescription.trim() !== saved.genderSelfDescription.trim()) ||
    form.email.trim() !== saved.email.trim()
  );
}

/**
 * The body of PATCH /auth/account/profile: only what changed, and never a patientProfileId (identity comes from
 * the token). An emptied email is `null`, which clears it. The self-description goes with SELF_DESCRIBE only.
 * Null when nothing changed or the form is not complete.
 */
export function profilePatch(form: PersonalForm, saved: PersonalForm): ProfilePatch | null {
  if (!hasChanges(form, saved)) return null;
  const patch: ProfilePatch = {};
  if (form.fullName.trim() !== saved.fullName.trim()) patch.fullName = form.fullName.trim();
  if (form.dateOfBirth && !sameDob(form.dateOfBirth, saved.dateOfBirth)) patch.dateOfBirth = ymdString(form.dateOfBirth);
  const genderChanged = form.gender !== saved.gender;
  const selfChanged = form.gender === 'SELF_DESCRIBE' && form.genderSelfDescription.trim() !== saved.genderSelfDescription.trim();
  if (form.gender && (genderChanged || selfChanged)) {
    patch.gender = form.gender;
    if (form.gender === 'SELF_DESCRIBE' && form.genderSelfDescription.trim()) patch.genderSelfDescription = form.genderSelfDescription.trim().slice(0, 60);
  }
  if (form.email.trim() !== saved.email.trim()) patch.email = form.email.trim() === '' ? null : form.email.trim();
  return Object.keys(patch).length > 0 ? patch : null;
}
