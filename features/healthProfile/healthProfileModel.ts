// Pure rules for S04 Your health profile, the S05 profile card and the Profile tab's health
// details (Plan v2 Phase 3; docs/phases/v2-03-screens.md). No React, no I/O.
//
// The server stores centimetres and kilograms and keeps the unit the person used. The app sends
// the number as typed, in that unit, and the server converts exactly (api.md). The cm/in and
// kg/lb toggles only convert what is shown on the phone (1 in = 2.54 cm, 1 lb = 0.45359237 kg).
// Height in inches is total inches (S04 decision).
//
// Allergies are stored only: nothing here ranks, flags or warns about them (hard rule 4).
import type { StringKey } from '../../design/strings';
import {
  BLOOD_GROUPS,
  type Allergy,
  type AllergyInput,
  type AllergyStatus,
  type AllergenCategory,
  type AllergenSuggestion,
  type BloodGroup,
  type Completeness,
  type HealthProfile,
  type HealthProfilePatch,
  type HeightUnit,
  type ProfileItem,
  type Severity,
  type WeightUnit,
} from '../../services/profile/health-profile-types';
import { currentPreferences, type Preferences } from '../../services/settings/preferences';

export const CM_PER_INCH = 2.54;
export const KG_PER_POUND = 0.45359237;

/** Accepted ranges, in the stored units. The server checks the same limits after converting. */
export const HEIGHT_CM = { min: 30, max: 250 } as const;
export const WEIGHT_KG = { min: 2, max: 350 } as const;
/** The pounds the message names (T02-11): 771 lb is under 350 kg but over "770 lb". */
export const WEIGHT_LB = { min: 5, max: 770 } as const;

export const cmFromInches = (inches: number): number => inches * CM_PER_INCH;
export const inchesFromCm = (cm: number): number => cm / CM_PER_INCH;
export const kgFromPounds = (lb: number): number => lb * KG_PER_POUND;
export const poundsFromKg = (kg: number): number => kg / KG_PER_POUND;

/** Total inches (as the form keeps it) shown as feet and inches: "62" is 5 ft 2 in. Display only. */
export function splitFeetInches(totalText: string): { feet: string; inches: string } {
  const v = parseMeasure(totalText);
  if (v === null || v === 'invalid') return { feet: '', inches: '' };
  const feet = Math.floor(v / 12);
  const inches = Math.round((v - feet * 12) * 10) / 10;
  return { feet: String(feet), inches: formatMeasure(inches) };
}

/** Feet and inches as typed, to the total inches the form keeps ("5" and "2" is "62"); empty when both are empty. */
export function totalInchesText(feet: string, inches: string): string {
  if (feet.trim() === '' && inches.trim() === '') return '';
  const f = Number(feet.trim() === '' ? 0 : feet);
  const i = Number(inches.trim().replace(/\.$/, '') === '' ? 0 : inches.trim().replace(/\.$/, ''));
  if (!Number.isFinite(f) || !Number.isFinite(i)) return '';
  return formatMeasure(f * 12 + i);
}

/** For display only: at most one decimal place, no trailing ".0". Never stored. */
export function formatMeasure(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Digits and at most one decimal separator ("," becomes "."), one decimal place, as typed. */
export function measureFieldText(input: string): string {
  const cleaned = (input ?? '').replace(/,/g, '.').replace(/[^\d.]/g, '');
  const [whole = '', ...rest] = cleaned.split('.');
  if (rest.length === 0) return whole.slice(0, 3);
  return `${whole.slice(0, 3)}.${rest.join('').slice(0, 1)}`;
}

/** The number in a measure field, null when empty, or 'invalid'. */
export function parseMeasure(text: string): number | null | 'invalid' {
  const s = (text ?? '').trim();
  if (s === '') return null;
  if (!/^\d{1,3}(\.\d)?$/.test(s) && !/^\d{1,3}\.$/.test(s)) return 'invalid';
  const n = Number(s.replace(/\.$/, ''));
  return Number.isFinite(n) ? n : 'invalid';
}

// ---- The form ---------------------------------------------------------------------------------

export interface S04Form {
  heightText: string;
  heightUnit: HeightUnit;
  /**
   * The exact stored or converted centimetres behind heightText, kept while the person only
   * switches units, so cm → in → cm never drifts by a rounding step. Cleared on typing.
   */
  heightExactCm: number | null;
  weightText: string;
  weightUnit: WeightUnit;
  weightExactKg: number | null;
  bloodGroup: BloodGroup | null;
  allergyStatus: AllergyStatus | null;
}

export const EMPTY_S04: S04Form = {
  heightText: '',
  heightUnit: 'cm',
  heightExactCm: null,
  weightText: '',
  weightUnit: 'kg',
  weightExactKg: null,
  bloodGroup: null,
  allergyStatus: null,
};

/** The form for a saved profile, showing each value in the unit the person used. */
export function formFromProfile(p: HealthProfile | null, prefs: Preferences = currentPreferences()): S04Form {
  // The phone's unit settings (D2) start the switches; a saved profile keeps the unit it was entered in.
  if (!p) return { ...EMPTY_S04, heightUnit: prefs.heightUnit, weightUnit: prefs.weightUnit };
  const heightUnit = p.heightUnit ?? prefs.heightUnit;
  // The weight is the latest reading (Phase 9 D12): its own unit when it is kg or lb, else the phone's setting.
  const weightUnit: WeightUnit = p.weightUnit === 'lb' || p.weightUnit === 'kg' ? p.weightUnit : prefs.weightUnit;
  const height = savedHeightValue(p);
  const weight = savedWeightValue(p);
  return {
    heightText: height === null ? '' : formatMeasure(height),
    heightUnit,
    heightExactCm: p.heightCm,
    weightText: weight === null ? '' : formatMeasure(weight),
    weightUnit,
    weightExactKg: weight === null ? null : weightUnit === 'lb' ? kgFromPounds(weight) : weight,
    bloodGroup: p.bloodGroup,
    allergyStatus: p.allergyStatus,
  };
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** The saved height in the unit the person used: the server's own figure, else converted. */
export function savedHeightValue(p: HealthProfile | null): number | null {
  if (!p || p.heightCm === null) return null;
  return round1(p.heightValue ?? (p.heightUnit === 'in' ? inchesFromCm(p.heightCm) : p.heightCm));
}

/**
 * The latest weight reading's number, exactly as the server shows it back (Phase 9 D12). The legacy
 * `weightKg` is not used, and nothing here converts.
 */
export function savedWeightValue(p: HealthProfile | null): number | null {
  return p?.weightValue ?? null;
}

export function setHeightText(form: S04Form, text: string): S04Form {
  return { ...form, heightText: measureFieldText(text), heightExactCm: null };
}

export function setWeightText(form: S04Form, text: string): S04Form {
  return { ...form, weightText: measureFieldText(text), weightExactKg: null };
}

/** cm ⇄ in: the value is converted, not relabelled, so 162 cm never becomes 162 in. */
export function switchHeightUnit(form: S04Form, unit: HeightUnit): S04Form {
  if (unit === form.heightUnit) return form;
  const cm = heightCm(form);
  if (cm === null || cm === 'invalid') return { ...form, heightUnit: unit, heightText: cm === 'invalid' ? form.heightText : '' };
  return { ...form, heightUnit: unit, heightExactCm: cm, heightText: formatMeasure(unit === 'in' ? inchesFromCm(cm) : cm) };
}

export function switchWeightUnit(form: S04Form, unit: WeightUnit): S04Form {
  if (unit === form.weightUnit) return form;
  const kg = weightKg(form);
  if (kg === null || kg === 'invalid') return { ...form, weightUnit: unit, weightText: kg === 'invalid' ? form.weightText : '' };
  return { ...form, weightUnit: unit, weightExactKg: kg, weightText: formatMeasure(unit === 'lb' ? poundsFromKg(kg) : kg) };
}

/** Centimetres for the form, exactly converted, null when empty, or 'invalid' (format or range). */
export function heightCm(form: S04Form): number | null | 'invalid' {
  if (form.heightExactCm !== null) return form.heightExactCm;
  const v = parseMeasure(form.heightText);
  if (v === null || v === 'invalid') return v;
  const cm = form.heightUnit === 'in' ? cmFromInches(v) : v;
  return cm >= HEIGHT_CM.min && cm <= HEIGHT_CM.max ? cm : 'invalid';
}

export function weightKg(form: S04Form): number | null | 'invalid' {
  if (form.weightExactKg !== null) return form.weightExactKg;
  const v = parseMeasure(form.weightText);
  if (v === null || v === 'invalid') return v;
  const kg = form.weightUnit === 'lb' ? kgFromPounds(v) : v;
  return kg >= WEIGHT_KG.min && kg <= WEIGHT_KG.max ? kg : 'invalid';
}

/** What goes to the server: the number as typed in its unit, null when empty, or 'invalid' (format or range). */
export function heightEntry(form: S04Form): { value: number; unit: HeightUnit } | null | 'invalid' {
  const v = parseMeasure(form.heightText);
  if (v === null || v === 'invalid') return v;
  const cm = form.heightUnit === 'in' ? cmFromInches(v) : v;
  return cm >= HEIGHT_CM.min && cm <= HEIGHT_CM.max ? { value: v, unit: form.heightUnit } : 'invalid';
}

export function weightEntry(form: S04Form): { value: number; unit: WeightUnit } | null | 'invalid' {
  const v = parseMeasure(form.weightText);
  if (v === null || v === 'invalid') return v;
  const kg = form.weightUnit === 'lb' ? kgFromPounds(v) : v;
  if (form.weightUnit === 'lb' && (v < WEIGHT_LB.min || v > WEIGHT_LB.max)) return 'invalid';
  return kg >= WEIGHT_KG.min && kg <= WEIGHT_KG.max ? { value: v, unit: form.weightUnit } : 'invalid';
}

export interface S04Errors {
  height?: StringKey;
  weight?: StringKey;
}

export function validateS04(form: S04Form): S04Errors {
  const errors: S04Errors = {};
  if (heightEntry(form) === 'invalid') errors.height = form.heightUnit === 'in' ? 's04.errorHeightIn' : 's04.errorHeightCm';
  if (weightEntry(form) === 'invalid') errors.weight = form.weightUnit === 'lb' ? 's04.errorWeightLb' : 's04.errorWeightKg';
  return errors;
}

export const hasErrors = (e: S04Errors): boolean => Boolean(e.height || e.weight);

/**
 * The PUT body: only valid parts that differ from what's saved. An emptied field clears the
 * value (null). An invalid field is left out, so Skip never sends a guess (rule 13).
 */
export function profilePatch(form: S04Form, saved: HealthProfile | null): HealthProfilePatch {
  const patch: HealthProfilePatch = {};
  const h = heightEntry(form);
  if (h !== 'invalid') {
    if (h === null) {
      if (saved?.heightCm != null) patch.height = null;
    } else if (h.value !== savedHeightValue(saved) || h.unit !== (saved?.heightUnit ?? null)) {
      patch.height = h;
    }
  }
  const w = weightEntry(form);
  if (w !== 'invalid') {
    // A weight is a reading now: an emptied box sends nothing, and a different value is a NEW reading (D12).
    if (w === null) {
      // nothing to send
    } else if (w.value !== savedWeightValue(saved) || w.unit !== (saved?.weightUnit ?? null)) {
      patch.weight = w;
    }
  }
  if (form.bloodGroup !== (saved?.bloodGroup ?? null)) patch.bloodGroup = form.bloodGroup;
  if (form.allergyStatus !== (saved?.allergyStatus ?? null)) patch.allergyStatus = form.allergyStatus;
  return patch;
}

export const isEmptyPatch = (patch: HealthProfilePatch): boolean => Object.keys(patch).length === 0;

// ---- Blood group ------------------------------------------------------------------------------

export const BLOOD_GROUP_LABELS: Record<BloodGroup, string> = {
  A_POS: 'A+',
  A_NEG: 'A−',
  B_POS: 'B+',
  B_NEG: 'B−',
  AB_POS: 'AB+',
  AB_NEG: 'AB−',
  O_POS: 'O+',
  O_NEG: 'O−',
  UNKNOWN: '',
};

/** Screen-reader names, since "A−" reads badly. */
export const BLOOD_GROUP_SPOKEN: Record<Exclude<BloodGroup, 'UNKNOWN'>, StringKey> = {
  A_POS: 's04.blood.aPos',
  A_NEG: 's04.blood.aNeg',
  B_POS: 's04.blood.bPos',
  B_NEG: 's04.blood.bNeg',
  AB_POS: 's04.blood.abPos',
  AB_NEG: 's04.blood.abNeg',
  O_POS: 's04.blood.oPos',
  O_NEG: 's04.blood.oNeg',
};

export { BLOOD_GROUPS };

// ---- Allergies --------------------------------------------------------------------------------

export const SEVERITIES: readonly Severity[] = ['MILD', 'MODERATE', 'SEVERE', 'NOT_SURE'];
export const SEVERITY_KEYS: Record<Severity, StringKey> = {
  MILD: 's04.severity.mild',
  MODERATE: 's04.severity.moderate',
  SEVERE: 's04.severity.severe',
  NOT_SURE: 's04.severity.notSure',
};
export const CATEGORY_KEYS: Record<AllergenCategory, StringKey> = {
  MEDICINE: 's04.category.medicine',
  FOOD: 's04.category.food',
  ENVIRONMENT: 's04.category.environment',
};

export interface AllergyDraft {
  /** Exactly what the person typed into the Allergen field. */
  typed: string;
  /** The suggestion they picked, if any. Typing again clears it. */
  match: AllergenSuggestion | null;
  reaction: string;
  severity: Severity | null;
  /** Set while editing a saved allergy. */
  editingId: string | null;
}

export const EMPTY_ALLERGY: AllergyDraft = { typed: '', match: null, reaction: '', severity: null, editingId: null };

/** What the Allergen field shows: the picked name, or the typing. */
export const allergenFieldText = (d: AllergyDraft): string => d.match?.name ?? d.typed;

export const typeAllergen = (d: AllergyDraft, text: string): AllergyDraft => ({ ...d, typed: text, match: null });

/** Picking a suggestion keeps what was typed; the match is stored separately (R2, rule 12). */
export const pickSuggestion = (d: AllergyDraft, s: AllergenSuggestion): AllergyDraft => ({ ...d, match: s });

export const canSaveAllergy = (d: AllergyDraft): boolean => d.typed.trim().length > 0;

/** True once anything is typed or chosen, so leaving would lose it. */
export const isAllergyDraftStarted = (d: AllergyDraft): boolean =>
  d.editingId !== null || d.typed.trim() !== '' || d.reaction.trim() !== '' || d.severity !== null;

export function allergyBody(d: AllergyDraft): AllergyInput {
  const body: AllergyInput = { allergenAsTyped: d.typed.trim() };
  if (d.match) {
    body.matchedName = d.match.name;
    body.category = d.match.category;
  }
  const reaction = d.reaction.trim();
  if (reaction) body.reaction = reaction;
  if (d.severity) body.severity = d.severity;
  return body;
}

export function draftFromAllergy(a: Allergy): AllergyDraft {
  return {
    typed: a.allergenAsTyped,
    match: a.matchedName && a.category ? { name: a.matchedName, category: a.category } : null,
    reaction: a.reaction ?? '',
    severity: a.severity ?? null,
    editingId: a.id,
  };
}

/** The allergy's name in lists: the matched name if one was picked, else exactly as typed. */
export const allergyName = (a: Allergy): string => a.matchedName || a.allergenAsTyped;

/** "Rash · Moderate", or just one of them, or ''. Plain words: no colour, no warning. */
export function allergyDetail(a: Allergy, severityLabel: (s: Severity) => string): string {
  return [a.reaction?.trim() || null, a.severity ? severityLabel(a.severity) : null].filter(Boolean).join(' · ');
}

/** "Add "Penic" as typed" is offered unless the typing exactly matches a suggestion. */
export function showAddAsTyped(d: AllergyDraft, suggestions: AllergenSuggestion[]): boolean {
  const typed = d.typed.trim();
  if (!typed || d.match) return false;
  return !suggestions.some((s) => s.name.toLowerCase() === typed.toLowerCase());
}

/**
 * "No known allergies" and "I'm not sure" can't be chosen while allergies are saved: the person
 * removes them first, so the record never says both.
 */
export const canChooseNoAllergies = (allergies: readonly Allergy[]): boolean => allergies.length === 0;

// ---- S05 card and missing-only mode -------------------------------------------------------------

export interface ProfileCardModel {
  done: number;
  total: number;
  left: number;
  missing: ProfileItem[];
}

/** The S05 "Complete your health profile" card, or null when complete (it hides). */
export function profileCard(c: Completeness | null | undefined): ProfileCardModel | null {
  if (!c || c.missing.length === 0 || c.done >= c.total) return null;
  return { done: c.done, total: c.total, left: Math.max(c.total - c.done, c.missing.length), missing: c.missing };
}

/** Which S04 sections to draw. In 'missing' mode (from the S05 card), only the missing items. */
export function visibleItems(mode: 'all' | 'missing', missing: readonly ProfileItem[]): Record<ProfileItem, boolean> {
  const all = mode === 'all' || missing.length === 0;
  return {
    height: all || missing.includes('height'),
    weight: all || missing.includes('weight'),
    bloodGroup: all || missing.includes('bloodGroup'),
    allergies: all || missing.includes('allergies'),
  };
}

/** The first name for "Welcome, Asha 👋", or null. */
export function firstName(fullName: string | null | undefined): string | null {
  const first = (fullName ?? '').trim().split(/\s+/)[0];
  return first ? first : null;
}
