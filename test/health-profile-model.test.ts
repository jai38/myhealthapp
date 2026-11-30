// Phase 6 S04/S05 rules: exact unit conversions (hard rule 6), Skip and Continue send only valid
// parts (rule 13), allergen as typed kept apart from the matched name (rule 12), the profile
// card, and the dev switch (rule 5). Synthetic values only.
import { describe, expect, it } from 'vitest';
import {
  CM_PER_INCH,
  EMPTY_ALLERGY,
  EMPTY_S04,
  KG_PER_POUND,
  allergyBody,
  allergyDetail,
  allergyName,
  canChooseNoAllergies,
  canSaveAllergy,
  cmFromInches,
  draftFromAllergy,
  firstName,
  formFromProfile,
  heightCm,
  isAllergyDraftStarted,
  kgFromPounds,
  measureFieldText,
  parseMeasure,
  pickSuggestion,
  profileCard,
  profilePatch,
  setHeightText,
  setWeightText,
  showAddAsTyped,
  switchHeightUnit,
  switchWeightUnit,
  typeAllergen,
  validateS04,
  visibleItems,
  weightKg,
} from '../features/healthProfile/healthProfileModel';
import { isHealthProfileEnabled } from '../services/config/healthProfile';
import type { HealthProfile } from '../services/profile/health-profile-types';

const SAVED: HealthProfile = {
  heightCm: 162,
  heightUnit: 'cm',
  weightKg: 58,
  weightUnit: 'kg',
  bloodGroup: 'B_POS',
  allergyStatus: 'NONE_KNOWN',
  allergies: [],
  completeness: { done: 8, total: 8, missing: [] },
};

describe('units (hard rule 6)', () => {
  it('converts exactly: 1 in = 2.54 cm, 1 lb = 0.45359237 kg', () => {
    expect(CM_PER_INCH).toBe(2.54);
    expect(KG_PER_POUND).toBe(0.45359237);
    expect(cmFromInches(64)).toBeCloseTo(162.56, 10);
    expect(kgFromPounds(130)).toBeCloseTo(58.9670081, 7);
  });

  it('inches are total inches, stored as cm with the unit kept', () => {
    const form = switchHeightUnit(EMPTY_S04, 'in');
    const typed = setHeightText(form, '64');
    expect(heightCm(typed)).toBeCloseTo(162.56, 10);
    expect(profilePatch(typed, null)).toMatchObject({ heightUnit: 'in' });
    expect(profilePatch(typed, null).heightCm).toBeCloseTo(162.56, 10);
  });

  it('switching units converts the value instead of relabelling it, with no drift', () => {
    const cm = setHeightText(EMPTY_S04, '162');
    const inches = switchHeightUnit(cm, 'in');
    expect(inches.heightText).toBe('63.8');
    const back = switchHeightUnit(inches, 'cm');
    expect(back.heightText).toBe('162');
    expect(heightCm(back)).toBe(162);
    const lb = switchWeightUnit(setWeightText(EMPTY_S04, '58'), 'lb');
    expect(lb.weightText).toBe('127.9');
    expect(weightKg(lb)).toBe(58);
  });

  it('shows a saved value back in the unit the person used', () => {
    const form = formFromProfile({ ...SAVED, heightCm: 162.56, heightUnit: 'in', weightKg: kgFromPounds(130), weightUnit: 'lb' });
    expect(form.heightText).toBe('64');
    expect(form.heightUnit).toBe('in');
    expect(form.weightText).toBe('130');
    // Nothing changed, so nothing is sent: no rounding is ever saved.
    expect(profilePatch(form, { ...SAVED, heightCm: 162.56, heightUnit: 'in', weightKg: kgFromPounds(130), weightUnit: 'lb' })).toEqual({});
  });

  it('the field takes digits and one decimal place; anything else is invalid', () => {
    expect(measureFieldText('1,5x')).toBe('1.5');
    expect(measureFieldText('162.55')).toBe('162.5');
    expect(parseMeasure('')).toBeNull();
    expect(parseMeasure('162')).toBe(162);
    expect(parseMeasure('abc')).toBe('invalid');
  });
});

describe('Continue and Skip send only valid parts (rule 13)', () => {
  it('out-of-range values are errors and are never sent', () => {
    const form = { ...setWeightText(setHeightText(EMPTY_S04, '900'), '1'), bloodGroup: 'O_NEG' as const };
    expect(validateS04(form)).toEqual({ height: 's04.errorHeightCm', weight: 's04.errorWeightKg' });
    expect(profilePatch(form, null)).toEqual({ bloodGroup: 'O_NEG' });
    const inches = setHeightText(switchHeightUnit(EMPTY_S04, 'in'), '200');
    expect(validateS04(inches).height).toBe('s04.errorHeightIn');
  });

  it('sends only what changed; an emptied field clears it', () => {
    const form = { ...formFromProfile(SAVED), bloodGroup: 'UNKNOWN' as const };
    expect(profilePatch(form, SAVED)).toEqual({ bloodGroup: 'UNKNOWN' });
    const cleared = setWeightText(formFromProfile(SAVED), '');
    expect(profilePatch(cleared, SAVED)).toEqual({ weightKg: null, weightUnit: null });
  });

  it('nothing answered sends nothing: every item is optional', () => {
    expect(profilePatch(EMPTY_S04, null)).toEqual({});
  });
});

describe('allergies', () => {
  it('keeps exactly what was typed apart from the picked name (R2, rule 12)', () => {
    const draft = pickSuggestion(typeAllergen(EMPTY_ALLERGY, 'Penic'), { name: 'Penicillin', category: 'MEDICINE' });
    expect(allergyBody({ ...draft, reaction: ' Rash ', severity: 'MODERATE' })).toEqual({
      allergenAsTyped: 'Penic',
      matchedName: 'Penicillin',
      category: 'MEDICINE',
      reaction: 'Rash',
      severity: 'MODERATE',
    });
    // Typing again drops the match: what's saved is what's shown.
    expect(typeAllergen(draft, 'Penicil').match).toBeNull();
  });

  it('"Add as typed" sends the typing alone, with no category guessed', () => {
    const draft = typeAllergen(EMPTY_ALLERGY, 'Testgrass pollen');
    expect(allergyBody(draft)).toEqual({ allergenAsTyped: 'Testgrass pollen' });
    expect(showAddAsTyped(draft, [{ name: 'Testgrass', category: 'ENVIRONMENT' }])).toBe(true);
    expect(showAddAsTyped(typeAllergen(EMPTY_ALLERGY, 'testgrass'), [{ name: 'Testgrass', category: 'ENVIRONMENT' }])).toBe(false);
  });

  it('needs an allergen to save; reaction and severity are optional', () => {
    expect(canSaveAllergy(EMPTY_ALLERGY)).toBe(false);
    expect(canSaveAllergy(typeAllergen(EMPTY_ALLERGY, '  '))).toBe(false);
    expect(canSaveAllergy(typeAllergen(EMPTY_ALLERGY, 'Testmed A'))).toBe(true);
    expect(isAllergyDraftStarted(EMPTY_ALLERGY)).toBe(false);
    expect(isAllergyDraftStarted({ ...EMPTY_ALLERGY, severity: 'MILD' })).toBe(true);
  });

  it('shows the matched name, else as typed; detail is plain words', () => {
    const a = { id: '1', allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE' as const, reaction: 'Rash', severity: 'SEVERE' as const };
    expect(allergyName(a)).toBe('Penicillin');
    expect(allergyName({ ...a, matchedName: null })).toBe('Penic');
    expect(allergyDetail(a, (s) => s.toLowerCase())).toBe('Rash · severe');
    expect(draftFromAllergy(a)).toMatchObject({ typed: 'Penic', match: { name: 'Penicillin' }, editingId: '1' });
  });

  it('"No known allergies" waits until saved allergies are removed', () => {
    expect(canChooseNoAllergies([])).toBe(true);
    expect(canChooseNoAllergies([{ id: '1', allergenAsTyped: 'Testnut' }])).toBe(false);
  });
});

describe('S05 profile card', () => {
  it('shows done/total and what is left; hides when complete', () => {
    expect(profileCard({ done: 5, total: 8, missing: ['height', 'weight', 'bloodGroup'] })).toEqual({
      done: 5,
      total: 8,
      left: 3,
      missing: ['height', 'weight', 'bloodGroup'],
    });
    expect(profileCard({ done: 8, total: 8, missing: [] })).toBeNull();
    expect(profileCard(null)).toBeNull();
  });

  it('opens only the missing items', () => {
    expect(visibleItems('missing', ['bloodGroup'])).toEqual({ height: false, weight: false, bloodGroup: true, allergies: false });
    expect(visibleItems('all', ['bloodGroup'])).toEqual({ height: true, weight: true, bloodGroup: true, allergies: true });
  });

  it('greets by first name', () => {
    expect(firstName('Asha Test')).toBe('Asha');
    expect(firstName('  ')).toBeNull();
  });
});

describe('health profile switch (rule 5)', () => {
  it('is off by default and always off in production', () => {
    expect(isHealthProfileEnabled({})).toBe(false);
    expect(isHealthProfileEnabled({ appEnv: 'prod', healthProfile: 'on' })).toBe(false);
    expect(isHealthProfileEnabled({ appEnv: 'dev' })).toBe(false);
  });
  it('turns on only in dev or local with EXPO_PUBLIC_HEALTH_PROFILE=on', () => {
    expect(isHealthProfileEnabled({ appEnv: 'dev', healthProfile: 'on' })).toBe(true);
    expect(isHealthProfileEnabled({ appEnv: 'local', healthProfile: ' On ' })).toBe(true);
  });
});
