// Pure rules for the Profile tab and its detail screens (Plan v2 Phase 3, T4: PR-01, PR-02,
// PR-03). No React, no I/O. Missing or uncertain values show as missing, never guessed (rule 13).
//
// Allergies and implants are stored and shown only: nothing here ranks, flags or warns (D3).
import { t, type StringKey } from '../../design/strings';
import { BloodGroupSchema, type Allergy, type AllergyInput, type AllergenCategory, type BloodGroup, type HealthProfile, type ProfileChange, type Severity } from '../../services/profile/health-profile-types';
import { shortDate, weightLine } from '../measurements/measurementsModel';
import type { EmergencyContact } from '../../services/profile/emergency-contact-service';
import type { Implant, ImplantInput, ImplantKind, ImplantList } from '../../services/profile/implant-service';
import {
  type AllergyDraft,
  BLOOD_GROUP_LABELS,
  HEIGHT_CM,
  SEVERITY_KEYS,
  allergyDetail,
  allergyName,
  cmFromInches,
  formatMeasure,
  parseMeasure,
  savedHeightValue,
  savedWeightValue,
} from '../healthProfile/healthProfileModel';
import { currentPreferences, type Preferences } from '../../services/settings/preferences';

// ---- PR-01 header --------------------------------------------------------------------------------

/** Whole years from a YYYY-MM-DD date of birth, or null when it can't be read. */
export function ageFromDob(dob: string | null | undefined, now: Date): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob ?? '');
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age -= 1;
  return age >= 0 && age < 150 ? age : null;
}

const GENDER_KEYS: Record<string, StringKey> = {
  MALE: 'pr1.gender.male',
  FEMALE: 'pr1.gender.female',
  OTHER: 'pr1.gender.other',
};

/** "Prefer not to say" shows no gender (PR-01 §2). */
export function genderLabel(gender: string | null | undefined, selfDescription?: string | null): string | null {
  if (!gender || gender === 'PREFER_NOT_TO_SAY') return null;
  if (gender === 'SELF_DESCRIBE') return selfDescription?.trim() || null;
  const key = GENDER_KEYS[gender];
  return key ? t(key) : null;
}

/** "34 years · Female", from what is known; null when neither is. */
export function headerLine(
  account: { dateOfBirth?: string | null; gender?: string | null; genderSelfDescription?: string | null } | null,
  now: Date,
): string | null {
  if (!account) return null;
  const age = ageFromDob(account.dateOfBirth, now);
  const parts = [age === null ? null : t(age === 1 ? 'pr1.age.one' : 'pr1.age.many', { count: age }), genderLabel(account.gender, account.genderSelfDescription)];
  const line = parts.filter(Boolean).join(' · ');
  return line === '' ? null : line;
}

export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return t('profile.initialsFallback');
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return parts[0]!.slice(0, 2).toUpperCase();
}

// ---- Height, weight, blood group ------------------------------------------------------------------

export const INCHES_PER_FOOT = 12;

export function ftInFromInches(totalInches: number): { ft: number; inches: number } {
  const total = Math.round(totalInches * 10) / 10;
  let ft = Math.floor(total / INCHES_PER_FOOT);
  let inches = Math.round((total - ft * INCHES_PER_FOOT) * 10) / 10;
  if (inches >= INCHES_PER_FOOT) {
    ft += 1;
    inches = 0;
  }
  return { ft, inches };
}

/** "168 cm", or "5 ft 6 in" for a height saved in inches; null when none is saved. */
export function heightDisplay(p: HealthProfile | null): string | null {
  const value = savedHeightValue(p);
  if (value === null || !p) return null;
  if (p.heightUnit === 'in') {
    const { ft, inches } = ftInFromInches(value);
    return ft === 0 ? `${formatMeasure(inches)} ${t('s04.unit.in')}` : t('pr3.ftIn', { ft, inches: formatMeasure(inches) });
  }
  return `${formatMeasure(value)} ${t('s04.unit.cm')}`;
}

/** The latest weight reading as typed, with its own unit: "58 kg", "128 lb" (Phase 9 D12). Nothing is converted. */
export function weightDisplay(p: HealthProfile | null): string | null {
  return weightLine(savedWeightValue(p), p?.weightUnit);
}

/**
 * The small line under the weight: "Latest reading · 3 Dec" (the year when it is not this year), or
 * "Recorded by Dr. Meera Iyer · 3 Dec" for a newer weight a doctor wrote (HM-01 §2, §11.2).
 */
export function weightSourceLine(p: HealthProfile | null, now: Date): string | null {
  if (!p || p.weightValue == null || !p.weightTakenAt) return null;
  const date = shortDate(p.weightTakenAt, now);
  if (p.weightSource === 'DOCTOR_NOTE') {
    const doctor = p.weightRecordedBy?.trim();
    return doctor ? t('hm.source.recordedBy', { doctor, date }) : `${t('hm.source.aDoctor')} · ${date}`;
  }
  return t('hm.profile.latestReading', { date });
}

/**
 * PR-03 history line from D13, for the Height and Blood group sheets: "Last changed 3 Dec · was 167 cm" or
 * "was O+ (added by you)". Null when the field never changed from a value.
 */
export function lastChangedLine(change: ProfileChange | null | undefined, field: 'height' | 'bloodGroup', now: Date): string | null {
  if (!change) return null;
  const date = shortDate(change.changedAt, now);
  if (date === '') return null;
  const prev = change.previous;
  let was: string;
  if (field === 'height') {
    const value = Number(prev.value);
    if (!Number.isFinite(value)) return null;
    if (prev.unit === 'in') {
      const { ft, inches } = ftInFromInches(value);
      was = ft === 0 ? `${formatMeasure(inches)} ${t('s04.unit.in')}` : t('pr3.ftIn', { ft, inches: formatMeasure(inches) });
    } else was = `${formatMeasure(value)} ${t('s04.unit.cm')}`;
  } else {
    const label = bloodGroupDisplay(BloodGroupSchema.safeParse(prev.value).success ? (prev.value as BloodGroup) : null);
    if (label === null) return null;
    was = change.previousSource === 'USER' ? t('hm.profile.wasAddedByYou', { value: label }) : label;
  }
  return t('hm.profile.lastChanged', { date, was });
}

export function bloodGroupDisplay(group: BloodGroup | null | undefined): string | null {
  if (!group) return null;
  return group === 'UNKNOWN' ? t('pr3.bloodNotKnown') : BLOOD_GROUP_LABELS[group];
}

/** The Height sheet's form. cm: one field. ftin: two fields, saved as total inches. */
export interface HeightForm {
  unit: 'cm' | 'ftin';
  cm: string;
  ft: string;
  inches: string;
}

export function heightFormFrom(p: HealthProfile | null, prefs: Preferences = currentPreferences()): HeightForm {
  const value = savedHeightValue(p);
  if (value !== null && p?.heightUnit === 'in') {
    const { ft, inches } = ftInFromInches(value);
    return { unit: 'ftin', cm: '', ft: String(ft), inches: inches === 0 ? '' : formatMeasure(inches) };
  }
  // Nothing saved yet: the phone's height unit setting (D2) decides the starting switch.
  if (value === null && prefs.heightUnit === 'in') return { unit: 'ftin', cm: '', ft: '', inches: '' };
  return { unit: 'cm', cm: value === null ? '' : formatMeasure(value), ft: '', inches: '' };
}

export type HeightResult =
  | { ok: true; value: { value: number; unit: 'cm' | 'in' } | null }
  | { ok: false; error: StringKey };

/** What the Height sheet sends: the number as typed in its unit, null when emptied, or the message. */
export function heightFromForm(form: HeightForm): HeightResult {
  if (form.unit === 'cm') {
    const v = parseMeasure(form.cm);
    if (v === null) return { ok: true, value: null };
    if (v === 'invalid' || v < HEIGHT_CM.min || v > HEIGHT_CM.max) return { ok: false, error: 's04.errorHeightCm' };
    return { ok: true, value: { value: v, unit: 'cm' } };
  }
  const ftText = form.ft.trim();
  const inText = form.inches.trim();
  if (ftText === '' && inText === '') return { ok: true, value: null };
  const ft = ftText === '' ? 0 : /^\d{1,2}$/.test(ftText) ? Number(ftText) : NaN;
  const inches = inText === '' ? 0 : parseMeasure(inText);
  if (Number.isNaN(ft) || inches === 'invalid' || inches === null) return { ok: false, error: 'pr3.errorHeightFtIn' };
  const total = Math.round((ft * INCHES_PER_FOOT + inches) * 10) / 10;
  const cm = cmFromInches(total);
  if (inches >= INCHES_PER_FOOT || cm < HEIGHT_CM.min || cm > HEIGHT_CM.max) return { ok: false, error: 'pr3.errorHeightFtIn' };
  return { ok: true, value: { value: total, unit: 'in' } };
}

/** Switching the unit converts what is typed, so 5 ft 6 in never becomes 5.6 cm. */
export function switchHeightForm(form: HeightForm, unit: 'cm' | 'ftin'): HeightForm {
  if (unit === form.unit) return form;
  const current = heightFromForm(form);
  if (!current.ok) return { ...form, unit };
  if (current.value === null) return { unit, cm: '', ft: '', inches: '' };
  if (unit === 'ftin') {
    const totalIn = current.value.unit === 'cm' ? current.value.value / 2.54 : current.value.value;
    const { ft, inches } = ftInFromInches(totalIn);
    return { unit, cm: '', ft: String(ft), inches: inches === 0 ? '' : formatMeasure(inches) };
  }
  return { unit, cm: formatMeasure(cmFromInches(current.value.value)), ft: '', inches: '' };
}

// ---- Row subtitles on the Profile tab (PR-01 §2) -----------------------------------------------------

/** "Height 168 cm · Weight 72 kg · Blood group B+"; plain words for what is missing, no dots. */
export function healthDetailsSubtitle(p: HealthProfile | null): string | undefined {
  if (!p) return undefined;
  const height = heightDisplay(p);
  const weight = weightDisplay(p);
  const blood = bloodGroupDisplay(p.bloodGroup);
  if (height === null && weight === null && blood === null) return t('pr1.healthNone');
  return [
    height === null ? t('pr1.heightMissing') : t('pr1.heightIs', { value: height }),
    weight === null ? t('pr1.weightMissing') : t('pr1.weightIs', { value: weight }),
    blood === null ? t('pr1.bloodMissing') : t('pr1.bloodIs', { value: blood }),
  ].join(' · ');
}

export function allergiesSubtitle(p: HealthProfile | null): string | undefined {
  if (!p) return undefined;
  const count = p.allergies.length;
  if (count > 0) return t(count === 1 ? 'pr1.allergiesOne' : 'pr1.allergiesMany', { count });
  if (p.allergyStatus === 'NONE_KNOWN') return t('pr1.allergiesNone');
  if (p.allergyStatus === 'NOT_SURE') return t('pr1.allergiesNotSure');
  return t('pr1.allergiesUnanswered');
}

/** "+91 •••••• 4567": only the last four digits show. */
export function maskPhone(phone: string | null | undefined): string | null {
  const raw = (phone ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 5) return raw === '' ? null : '••••';
  const last4 = digits.slice(-4);
  const cc = raw.startsWith('+') && digits.length > 10 ? `+${digits.slice(0, digits.length - 10)} ` : '';
  return `${cc}•••••• ${last4}`;
}

export function emergencyContactSubtitle(state: { contact: EmergencyContact | null } | null): string | undefined {
  if (!state) return undefined;
  const c = state.contact;
  const parts = [c?.name?.trim(), c?.relationship?.trim(), maskPhone(c?.phone)].filter(Boolean);
  return parts.length === 0 ? t('pr1.emergencyNone') : parts.join(' · ');
}

// ---- PR-02 allergies ------------------------------------------------------------------------------

export type AllergyCard = 'none' | 'noneKnown' | 'notSure' | 'unanswered';

/** Which status card tops the list. Entries say it themselves, so there is no card then. */
export function allergyCard(p: HealthProfile): AllergyCard {
  if (p.allergies.length > 0) return 'none';
  if (p.allergyStatus === 'NONE_KNOWN') return 'noneKnown';
  if (p.allergyStatus === 'NOT_SURE') return 'notSure';
  return 'unanswered';
}

export type AllergyGroupKey = 'MEDICINE' | 'FOOD' | 'OTHER';
const GROUP_ORDER: AllergyGroupKey[] = ['MEDICINE', 'FOOD', 'OTHER'];
export const ALLERGY_GROUP_KEYS: Record<AllergyGroupKey, StringKey> = {
  MEDICINE: 'pr2.group.medicine',
  FOOD: 'pr2.group.food',
  OTHER: 'pr2.group.other',
};

const groupOf = (category: AllergenCategory | null | undefined): AllergyGroupKey =>
  category === 'MEDICINE' ? 'MEDICINE' : category === 'FOOD' ? 'FOOD' : 'OTHER';

/** Groups with entries only, each in the order the server gave (oldest first). No ranking. */
export function groupAllergies(allergies: readonly Allergy[]): { key: AllergyGroupKey; items: Allergy[] }[] {
  return GROUP_ORDER.map((key) => ({ key, items: allergies.filter((a) => groupOf(a.category) === key) })).filter((g) => g.items.length > 0);
}

export function allergyLine(a: Allergy): string {
  return allergyDetail(a, (s: Severity) => t(SEVERITY_KEYS[s]));
}

export { allergyName };

/** The PATCH body: a part the person emptied is sent as null, so it is cleared (not left as it was). */
export function allergyPatchBody(d: AllergyDraft): AllergyInput {
  return {
    allergenAsTyped: d.typed.trim(),
    matchedName: d.match?.name ?? null,
    category: d.match?.category ?? null,
    reaction: d.reaction.trim() === '' ? null : d.reaction.trim(),
    severity: d.severity ?? null,
  };
}

// ---- PR-03 implants ---------------------------------------------------------------------------------

export const MONTH_KEYS: StringKey[] = [
  'pr3.month.1', 'pr3.month.2', 'pr3.month.3', 'pr3.month.4', 'pr3.month.5', 'pr3.month.6',
  'pr3.month.7', 'pr3.month.8', 'pr3.month.9', 'pr3.month.10', 'pr3.month.11', 'pr3.month.12',
];

/** "Mar 2021", "2021", or null for "Not sure". */
export function placedText(year: number | null | undefined, month: number | null | undefined): string | null {
  if (year == null) return null;
  if (month != null && month >= 1 && month <= 12) return `${t(MONTH_KEYS[month - 1]!)} ${year}`;
  return String(year);
}

/** "••••1234": all but the last four characters hidden. Four or fewer stay fully hidden. */
export function maskSerial(serial: string | null | undefined): string | null {
  const s = (serial ?? '').trim();
  if (s === '') return null;
  return s.length <= 4 ? '••••' : `••••${s.slice(-4)}`;
}

/** Where it came from: "Added by you", or "From your hospital record · Testclinic" (PR-03 v1.2, D16). */
export function implantSource(i: Pick<Implant, 'source' | 'hospital'>): string {
  if (i.source !== 'DOCUMENT') return t('pr3.addedByYou');
  const hospital = i.hospital?.trim();
  return hospital ? t('hm.implant.fromRecordAt', { hospital }) : t('hm.implant.fromRecord');
}

/** The line under an implant's name: where, when, who added it. */
export function implantLine(i: Implant): string {
  return [i.bodyLocation?.trim() || null, placedText(i.placedYear, i.placedMonth), implantSource(i)].filter(Boolean).join(' · ');
}

/** "Taken out Mar 2026", "Taken out 2026", or "Taken out" when no date was given (never guessed, rule 13). */
export function takenOutText(i: Pick<Implant, 'removedYear' | 'removedMonth'>): string {
  const when = placedText(i.removedYear, i.removedMonth);
  return when === null ? t('hm.implant.takenOutNoDate') : t('hm.implant.takenOut', { when });
}

export type RemovalErrors = { year?: StringKey; month?: StringKey };

/**
 * "When was it taken out?" (D16): a year and an optional month. A month needs a year; a year is four digits
 * from 1900, not in the future, and not before the year and month it was put in (when both are known).
 */
export function validateRemoval(yearText: string, month: number | null, placed: { year?: number | null; month?: number | null }, now: Date): RemovalErrors {
  const errors: RemovalErrors = {};
  const text = yearText.trim();
  if (text === '') {
    if (month !== null) errors.month = 'hm.implant.errorOutMonthNeedsYear';
    return errors;
  }
  const y = /^\d{4}$/.test(text) ? Number(text) : NaN;
  if (Number.isNaN(y) || y < 1900) errors.year = 'hm.implant.errorOutYear';
  else if (y > now.getFullYear()) errors.year = 'hm.implant.errorOutFuture';
  else if (y === now.getFullYear() && month !== null && month > now.getMonth() + 1) errors.month = 'hm.implant.errorOutFuture';
  else if (placed.year != null) {
    if (y < placed.year) errors.year = 'hm.implant.errorOutBefore';
    else if (y === placed.year && placed.month != null && month !== null && month < placed.month) errors.month = 'hm.implant.errorOutBefore';
  }
  return errors;
}

/** The date to send with TAKEN_OUT, or null when none was given. A month never goes without a year. */
export function removedWhen(yearText: string, month: number | null): { year: number | null; month: number | null } | null {
  const text = yearText.trim();
  if (text === '') return null;
  return { year: Number(text), month };
}

export function implantsSubtitle(list: ImplantList | null): string | undefined {
  if (!list) return undefined;
  const n = list.implants.length;
  return n === 0 ? t('pr3.implantsNone') : t('pr3.implantsCount', { count: n });
}

export interface ImplantDraft {
  editingId: string | null;
  name: string;
  kind: ImplantKind | null;
  bodyLocation: string;
  year: string;
  month: number | null;
  hospital: string;
  brandModel: string;
  serialNumber: string;
  notes: string;
}

export const EMPTY_IMPLANT: ImplantDraft = {
  editingId: null,
  name: '',
  kind: null,
  bodyLocation: '',
  year: '',
  month: null,
  hospital: '',
  brandModel: '',
  serialNumber: '',
  notes: '',
};

export function draftFromImplant(i: Implant): ImplantDraft {
  return {
    editingId: i.id,
    name: i.name,
    kind: i.kind ?? null,
    bodyLocation: i.bodyLocation ?? '',
    year: i.placedYear == null ? '' : String(i.placedYear),
    month: i.placedMonth ?? null,
    hospital: i.hospital ?? '',
    brandModel: i.brandModel ?? '',
    serialNumber: i.serialNumber ?? '',
    notes: i.notes ?? '',
  };
}

export const canSaveImplant = (d: ImplantDraft): boolean => d.name.trim().length > 0;

/**
 * From a suggestion (D16): only the wording goes in, as written, as the name. Where in the body and the
 * date are NEVER prefilled (rule 13); the record's words appear as hints beside those fields.
 */
export const draftFromSuggestion = (wording: string): ImplantDraft => ({ ...EMPTY_IMPLANT, name: wording });

export type ImplantErrors = { year?: StringKey; month?: StringKey };

/** A month needs a year; a year is four digits from 1900 and never in the future. */
export function validateImplant(d: ImplantDraft, now: Date): ImplantErrors {
  const errors: ImplantErrors = {};
  const yearText = d.year.trim();
  if (yearText !== '') {
    const y = /^\d{4}$/.test(yearText) ? Number(yearText) : NaN;
    if (Number.isNaN(y) || y < 1900 || y > now.getFullYear()) errors.year = 'pr3.errorYear';
    else if (y === now.getFullYear() && d.month !== null && d.month > now.getMonth() + 1) errors.month = 'pr3.errorFuture';
  } else if (d.month !== null) {
    errors.month = 'pr3.errorMonthNeedsYear';
  }
  return errors;
}

const text = (s: string): string | null => (s.trim() === '' ? null : s.trim());

/** The POST body (blank parts are left out) or, when editing, the PATCH body (blank parts clear with null). */
export function implantBody(d: ImplantDraft): ImplantInput {
  const year = d.year.trim() === '' ? null : Number(d.year.trim());
  const body = {
    name: d.name.trim(),
    kind: d.kind ?? null,
    bodyLocation: text(d.bodyLocation),
    hospital: text(d.hospital),
    brandModel: text(d.brandModel),
    serialNumber: text(d.serialNumber),
    notes: text(d.notes),
    placedYear: year,
    placedMonth: year === null ? null : d.month,
  };
  if (d.editingId !== null) return body;
  const create: ImplantInput = { name: body.name };
  if (body.kind) create.kind = body.kind;
  if (body.bodyLocation) create.bodyLocation = body.bodyLocation;
  if (body.hospital) create.hospital = body.hospital;
  if (body.brandModel) create.brandModel = body.brandModel;
  if (body.serialNumber) create.serialNumber = body.serialNumber;
  if (body.notes) create.notes = body.notes;
  if (body.placedYear !== null) create.placedYear = body.placedYear;
  if (body.placedMonth !== null) create.placedMonth = body.placedMonth;
  return create;
}

// ---- Emergency contact ----------------------------------------------------------------------------------

export interface ContactDraft {
  name: string;
  relationship: string;
  phone: string;
}

export const EMPTY_CONTACT: ContactDraft = { name: '', relationship: '', phone: '' };

export function contactDraftFrom(c: EmergencyContact | null | undefined): ContactDraft {
  return { name: c?.name ?? '', relationship: c?.relationship ?? '', phone: c?.phone ?? '' };
}

/** At least one part must be filled in (the server refuses an empty contact; use Remove instead). */
export const canSaveContact = (d: ContactDraft): boolean => [d.name, d.relationship, d.phone].some((s) => s.trim() !== '');

/** The PUT body: a blank part is sent as null, so it is stored as missing. */
export function contactBody(d: ContactDraft) {
  return { name: text(d.name), relationship: text(d.relationship), phone: text(d.phone) };
}
