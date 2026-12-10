// Plan v2 Phase 3 T4: the pure rules behind the Profile tab, allergies, health details, implants
// and the emergency contact. Synthetic data only ("Asha Test", "Testnut", "Testmed").
import { describe, expect, it } from 'vitest';
import type { HealthProfile } from '../services/profile/health-profile-types';
import {
  EMPTY_CONTACT,
  EMPTY_IMPLANT,
  ageFromDob,
  allergiesSubtitle,
  allergyCard,
  allergyPatchBody,
  canSaveContact,
  contactBody,
  emergencyContactSubtitle,
  ftInFromInches,
  genderLabel,
  groupAllergies,
  headerLine,
  healthDetailsSubtitle,
  heightDisplay,
  heightFormFrom,
  heightFromForm,
  implantBody,
  implantLine,
  initialsOf,
  maskPhone,
  maskSerial,
  placedText,
  switchHeightForm,
  validateImplant,
  weightDisplay,
} from '../features/profile/profileModel';
import { EMPTY_ALLERGY } from '../features/healthProfile/healthProfileModel';

const EMPTY: HealthProfile = {
  heightCm: null, heightUnit: null, heightValue: null,
  weightKg: null, weightUnit: null, weightValue: null,
  bloodGroup: null, allergyStatus: null, allergies: [],
  completeness: { done: 4, total: 8, missing: ['height', 'weight', 'bloodGroup', 'allergies'] },
};
const NOW = new Date(2026, 11, 10);

describe('PR-01 header', () => {
  it('works out age from the date of birth, not before the birthday', () => {
    expect(ageFromDob('1992-12-10', NOW)).toBe(34);
    expect(ageFromDob('1992-12-11', NOW)).toBe(33);
    expect(ageFromDob('not a date', NOW)).toBeNull();
    expect(ageFromDob(undefined, NOW)).toBeNull();
  });

  it('shows "34 years · Female", and no gender for Prefer not to say', () => {
    expect(headerLine({ dateOfBirth: '1992-01-01', gender: 'FEMALE' }, NOW)).toBe('34 years · Female');
    expect(headerLine({ dateOfBirth: '1992-01-01', gender: 'PREFER_NOT_TO_SAY' }, NOW)).toBe('34 years');
    expect(genderLabel('SELF_DESCRIBE', 'Test description')).toBe('Test description');
    expect(headerLine(null, NOW)).toBeNull();
    expect(headerLine({}, NOW)).toBeNull();
  });

  it('makes initials', () => {
    expect(initialsOf('Asha Test')).toBe('AT');
    expect(initialsOf('Asha')).toBe('AS');
    expect(initialsOf('')).toBe('PT');
  });
});

describe('PR-01 row subtitles say what is missing in plain words', () => {
  it('health details', () => {
    expect(healthDetailsSubtitle(null)).toBeUndefined();
    expect(healthDetailsSubtitle(EMPTY)).toBe('Nothing added yet');
    expect(healthDetailsSubtitle({ ...EMPTY, heightCm: 168, heightUnit: 'cm', heightValue: 168, weightKg: 72, weightUnit: 'kg', weightValue: 72, bloodGroup: 'B_POS' })).toBe(
      'Height 168 cm · Weight 72 kg · Blood group B+',
    );
    expect(healthDetailsSubtitle({ ...EMPTY, heightCm: 168, heightUnit: 'cm', heightValue: 168, bloodGroup: 'UNKNOWN' })).toBe(
      'Height 168 cm · Weight not added · Blood group Not known',
    );
  });

  it('allergies: a count, or the answer, or "Not answered yet"', () => {
    expect(allergiesSubtitle(EMPTY)).toBe('Not answered yet');
    expect(allergiesSubtitle({ ...EMPTY, allergyStatus: 'NONE_KNOWN' })).toBe('No known allergies');
    expect(allergiesSubtitle({ ...EMPTY, allergyStatus: 'NOT_SURE' })).toBe('Not sure yet');
    const a = { id: 'a1', allergenAsTyped: 'Testnut' };
    expect(allergiesSubtitle({ ...EMPTY, allergyStatus: 'HAS_ALLERGIES', allergies: [a] })).toBe('1 allergy');
    expect(allergiesSubtitle({ ...EMPTY, allergyStatus: 'HAS_ALLERGIES', allergies: [a, { ...a, id: 'a2' }] })).toBe('2 allergies');
  });

  it('emergency contact masks the phone to its last four digits', () => {
    expect(maskPhone('+919876540000')).toBe('+91 •••••• 0000');
    expect(maskPhone('+447911123456')).toBe('+44 •••••• 3456');
    expect(maskPhone('12')).toBe('••••');
    expect(maskPhone(null)).toBeNull();
    expect(emergencyContactSubtitle({ contact: { name: 'Ravi Test', relationship: 'Brother', phone: '+919876540000' } })).toBe('Ravi Test · Brother · +91 •••••• 0000');
    expect(emergencyContactSubtitle({ contact: { name: null, relationship: null, phone: '+919876540000' } })).toBe('+91 •••••• 0000');
    expect(emergencyContactSubtitle({ contact: null })).toBe('Add someone to call in an emergency');
    expect(emergencyContactSubtitle(null)).toBeUndefined();
  });
});

describe('PR-03 height, weight and blood group', () => {
  it('shows a height saved in inches as feet and inches, exactly as entered', () => {
    expect(ftInFromInches(66)).toEqual({ ft: 5, inches: 6 });
    expect(ftInFromInches(71.96)).toEqual({ ft: 6, inches: 0 });
    expect(heightDisplay({ ...EMPTY, heightCm: 167.64, heightUnit: 'in', heightValue: 66 })).toBe('5 ft 6 in');
    expect(heightDisplay({ ...EMPTY, heightCm: 168, heightUnit: 'cm', heightValue: 168 })).toBe('168 cm');
    expect(heightDisplay(EMPTY)).toBeNull();
    expect(weightDisplay({ ...EMPTY, weightKg: 58, weightUnit: 'lb', weightValue: 127.9 })).toBe('127.9 lb');
  });

  it('sends 5 ft 6 in as 66 inches, as typed (the server converts)', () => {
    expect(heightFromForm({ unit: 'ftin', cm: '', ft: '5', inches: '6' })).toEqual({ ok: true, value: { value: 66, unit: 'in' } });
    expect(heightFromForm({ unit: 'cm', cm: '168', ft: '', inches: '' })).toEqual({ ok: true, value: { value: 168, unit: 'cm' } });
  });

  it('refuses out-of-range heights and empties to a removal; nothing is guessed', () => {
    expect(heightFromForm({ unit: 'cm', cm: '1680', ft: '', inches: '' })).toEqual({ ok: false, error: 's04.errorHeightCm' });
    expect(heightFromForm({ unit: 'ftin', cm: '', ft: '9', inches: '9' })).toEqual({ ok: false, error: 'pr3.errorHeightFtIn' });
    expect(heightFromForm({ unit: 'ftin', cm: '', ft: '5', inches: '12' })).toEqual({ ok: false, error: 'pr3.errorHeightFtIn' });
    expect(heightFromForm({ unit: 'cm', cm: '', ft: '', inches: '' })).toEqual({ ok: true, value: null });
  });

  it('opens in the unit saved, and switching converts instead of relabelling', () => {
    expect(heightFormFrom({ ...EMPTY, heightCm: 167.64, heightUnit: 'in', heightValue: 66 })).toEqual({ unit: 'ftin', cm: '', ft: '5', inches: '6' });
    const cm = switchHeightForm({ unit: 'cm', cm: '168', ft: '', inches: '' }, 'ftin');
    expect(cm).toEqual({ unit: 'ftin', cm: '', ft: '5', inches: '6.1' });
    expect(switchHeightForm({ unit: 'ftin', cm: '', ft: '5', inches: '6' }, 'cm').cm).toBe('167.6');
  });
});

describe('PR-02 allergies', () => {
  const a = (id: string, category: 'MEDICINE' | 'FOOD' | 'ENVIRONMENT' | null) => ({ id, allergenAsTyped: `Test ${id}`, category });
  it('groups by category in the order the server gave, only groups with entries', () => {
    const groups = groupAllergies([a('1', 'FOOD'), a('2', 'MEDICINE'), a('3', null), a('4', 'ENVIRONMENT'), a('5', 'MEDICINE')]);
    expect(groups.map((g) => g.key)).toEqual(['MEDICINE', 'FOOD', 'OTHER']);
    expect(groups[0]!.items.map((i) => i.id)).toEqual(['2', '5']);
    expect(groups[2]!.items.map((i) => i.id)).toEqual(['3', '4']);
    expect(groupAllergies([])).toEqual([]);
  });

  it('never ranks by severity (D3)', () => {
    const mild = { ...a('1', 'MEDICINE'), severity: 'MILD' as const };
    const severe = { ...a('2', 'MEDICINE'), severity: 'SEVERE' as const };
    expect(groupAllergies([mild, severe])[0]!.items.map((i) => i.id)).toEqual(['1', '2']);
    expect(groupAllergies([severe, mild])[0]!.items.map((i) => i.id)).toEqual(['2', '1']);
  });

  it('picks the status card', () => {
    expect(allergyCard({ ...EMPTY })).toBe('unanswered');
    expect(allergyCard({ ...EMPTY, allergyStatus: 'NONE_KNOWN' })).toBe('noneKnown');
    expect(allergyCard({ ...EMPTY, allergyStatus: 'NOT_SURE' })).toBe('notSure');
    expect(allergyCard({ ...EMPTY, allergyStatus: 'HAS_ALLERGIES', allergies: [a('1', null)] })).toBe('none');
    // "Has allergies" with none left asks again.
    expect(allergyCard({ ...EMPTY, allergyStatus: 'HAS_ALLERGIES' })).toBe('unanswered');
  });

  it('an edit sends emptied parts as null so they clear; the typed text stays apart from the match', () => {
    expect(allergyPatchBody({ ...EMPTY_ALLERGY, typed: ' Penic ', match: { name: 'Penicillin', category: 'MEDICINE' }, reaction: '', severity: null, editingId: 'x' })).toEqual({
      allergenAsTyped: 'Penic',
      matchedName: 'Penicillin',
      category: 'MEDICINE',
      reaction: null,
      severity: null,
    });
    expect(allergyPatchBody({ ...EMPTY_ALLERGY, typed: 'Testnut', editingId: 'x' }).matchedName).toBeNull();
  });
});

describe('PR-03 implants', () => {
  it('masks the serial except its last four characters; a short serial stays fully hidden', () => {
    expect(maskSerial('SN-TEST-481516')).toBe('••••1516');
    expect(maskSerial('1234')).toBe('••••');
    expect(maskSerial('')).toBeNull();
    expect(maskSerial(null)).toBeNull();
  });

  it('"Not sure" is blank: a date is never guessed', () => {
    expect(placedText(null, null)).toBeNull();
    expect(placedText(2021, null)).toBe('2021');
    expect(placedText(2021, 3)).toBe('Mar 2021');
    expect(placedText(null, 3)).toBeNull();
    expect(implantLine({ id: 'i', name: 'Pacemaker', bodyLocation: 'Left chest', placedYear: 2021, placedMonth: 3 })).toBe('Left chest · Mar 2021 · Added by you');
  });

  it('validates the date as the server does: month needs a year, no future', () => {
    expect(validateImplant({ ...EMPTY_IMPLANT, name: 'x', month: 3 }, NOW)).toEqual({ month: 'pr3.errorMonthNeedsYear' });
    expect(validateImplant({ ...EMPTY_IMPLANT, name: 'x', year: '2027' }, NOW)).toEqual({ year: 'pr3.errorYear' });
    expect(validateImplant({ ...EMPTY_IMPLANT, name: 'x', year: '1899' }, NOW)).toEqual({ year: 'pr3.errorYear' });
    expect(validateImplant({ ...EMPTY_IMPLANT, name: 'x', year: '2026', month: 12 }, new Date(2026, 5, 1))).toEqual({ month: 'pr3.errorFuture' });
    expect(validateImplant({ ...EMPTY_IMPLANT, name: 'x', year: '2021', month: 3 }, NOW)).toEqual({});
  });

  it('a new implant sends only what was filled in; an edit sends null for what was emptied', () => {
    const draft = { ...EMPTY_IMPLANT, name: ' Pacemaker ', kind: 'PACEMAKER' as const, year: '2021', month: 3, serialNumber: '  ' };
    expect(implantBody(draft)).toEqual({ name: 'Pacemaker', kind: 'PACEMAKER', placedYear: 2021, placedMonth: 3 });
    const edit = implantBody({ ...draft, editingId: 'imp-1' });
    expect(edit).toMatchObject({ name: 'Pacemaker', bodyLocation: null, serialNumber: null, hospital: null, placedYear: 2021, placedMonth: 3 });
    // Clearing the year clears the month with it.
    expect(implantBody({ ...draft, year: '', editingId: 'imp-1' })).toMatchObject({ placedYear: null, placedMonth: null });
  });
});

describe('Emergency contact', () => {
  it('needs at least one part; blank parts are sent as null', () => {
    expect(canSaveContact(EMPTY_CONTACT)).toBe(false);
    expect(canSaveContact({ name: ' ', relationship: '', phone: '' })).toBe(false);
    expect(canSaveContact({ name: 'Ravi Test', relationship: '', phone: '' })).toBe(true);
    expect(contactBody({ name: ' Ravi Test ', relationship: '', phone: '98765 40000' })).toEqual({ name: 'Ravi Test', relationship: null, phone: '98765 40000' });
  });
});
