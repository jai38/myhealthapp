// DEV ONLY. Every state of the Profile detail screens (Plan v2 Phase 3 T4): Health Details and its
// sheets (PR-03), Allergies & Reactions (PR-02), Implants and devices (PR-03 v1.2) and the Emergency
// contact, drawn from the views with fixed synthetic data (Asha Test, "Testnut"). No backend, no
// session. /dev/preview/details?state=…&theme=dark
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import type { Allergy, HealthProfile } from '../../services/profile/health-profile-types';
import type { Implant, ImplantList } from '../../services/profile/implant-service';
import { HealthDetailsView } from '../profile/HealthDetails';
import { SettingsView } from '../settings/SettingsView';
import { ConsentView } from '../settings/ConsentView';
import { HelpView } from '../settings/HelpView';
import type { Preferences } from '../../services/settings/preferences';
import { BloodGroupSheet, HeightSheet, WeightSheet } from '../profile/HealthSheets';
import { AllergiesView, AllergyFormView, type AllergiesViewProps, type AllergyFormViewProps } from '../profile/Allergies';
import { ImplantFormView, ImplantsView, type ImplantFormViewProps, type ImplantsViewProps } from '../profile/Implants';
import { EmergencyContactView, type EmergencyContactViewProps } from '../profile/EmergencyContact';
import { EMPTY_CONTACT, EMPTY_IMPLANT, draftFromImplant, type ImplantDraft } from '../profile/profileModel';
import { EMPTY_ALLERGY, draftFromAllergy, formFromProfile } from '../healthProfile/healthProfileModel';

const noop = () => {};
const STAMP = '2026-11-01T00:00:00.000Z';
const NOW = new Date(2026, 10, 6, 10, 30);

const PENICILLIN: Allergy = { id: 'alg-1', allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE', reaction: 'Rash', severity: 'MODERATE' };
const TESTNUT: Allergy = { id: 'alg-2', allergenAsTyped: 'Testnut', matchedName: null, category: null, reaction: null, severity: 'SEVERE' };
const MILK: Allergy = { id: 'alg-3', allergenAsTyped: 'Milk', matchedName: 'Milk', category: 'FOOD', reaction: 'Stomach ache', severity: 'MILD' };

const PROFILE: HealthProfile = {
  heightCm: 162,
  heightUnit: 'cm',
  heightValue: 162,
  weightKg: 58,
  weightUnit: 'kg',
  weightValue: 58,
  bloodGroup: 'B_POS',
  allergyStatus: 'HAS_ALLERGIES',
  allergies: [PENICILLIN, TESTNUT, MILK],
  completeness: { done: 8, total: 8, missing: [] },
};
const PROFILE_IN: HealthProfile = { ...PROFILE, heightCm: 167.64, heightUnit: 'in', heightValue: 66, weightKg: 58.0, weightUnit: 'lb', weightValue: 127.9 };
const PROFILE_SPARSE: HealthProfile = {
  ...PROFILE,
  heightCm: null,
  heightUnit: null,
  heightValue: null,
  weightKg: null,
  weightUnit: null,
  weightValue: null,
  bloodGroup: 'UNKNOWN',
  allergyStatus: null,
  allergies: [],
  completeness: { done: 5, total: 8, missing: ['height', 'weight', 'allergies'] },
};
const PROFILE_EMPTY: HealthProfile = { ...PROFILE_SPARSE, bloodGroup: null };
const NONE_KNOWN: HealthProfile = { ...PROFILE, allergyStatus: 'NONE_KNOWN', allergies: [] };
const NOT_SURE: HealthProfile = { ...PROFILE, allergyStatus: 'NOT_SURE', allergies: [] };
const UNANSWERED: HealthProfile = { ...PROFILE, allergyStatus: null, allergies: [] };

const PACEMAKER: Implant = {
  id: 'imp-1', name: 'Pacemaker', kind: 'PACEMAKER', bodyLocation: 'Left chest', placedYear: 2021, placedMonth: 3,
  hospital: 'Testclinic', brandModel: 'Testbrand X1', serialNumber: 'SN-TEST-481516', notes: null, removalReason: null, removedAt: null, source: 'USER', createdAt: STAMP, updatedAt: STAMP,
};
const KNEE: Implant = {
  id: 'imp-2', name: 'Knee replacement', kind: 'JOINT_REPLACEMENT', bodyLocation: 'Left knee', placedYear: 2018, placedMonth: null,
  hospital: null, brandModel: null, serialNumber: null, notes: null, removalReason: null, removedAt: null, source: 'USER', createdAt: STAMP, updatedAt: STAMP,
};
const STENT_OUT: Implant = {
  id: 'imp-3', name: 'Stent', kind: 'STENT', bodyLocation: null, placedYear: null, placedMonth: null,
  hospital: null, brandModel: null, serialNumber: null, notes: null, removalReason: 'ADDED_BY_MISTAKE', removedAt: STAMP, source: 'USER', createdAt: STAMP, updatedAt: STAMP,
};
const IMPLANTS: ImplantList = { implants: [PACEMAKER, KNEE], removed: [STENT_OUT] };

// ---- Health Details ------------------------------------------------------------------------------------

function details(profile: HealthProfile | null, extra: { failed?: boolean; implants?: ImplantList | null; children?: React.ReactNode } = {}) {
  return (
    <>
      <HealthDetailsView
        profile={profile}
        implants={extra.implants === undefined ? IMPLANTS : extra.implants}
        loading={profile === null && !extra.failed}
        failed={Boolean(extra.failed)}
        onRetry={noop}
        onOpenSheet={noop}
        onOpenImplants={noop}
        onBack={noop}
      />
      {extra.children}
    </>
  );
}

const sheetProps = { visible: true, status: 'idle' as const, onSave: noop, onClose: noop };

// ---- Allergies ------------------------------------------------------------------------------------------------

function allergies(profile: HealthProfile | null, extra: Partial<AllergiesViewProps> = {}) {
  return <AllergiesView profile={profile} failed={false} onRetry={noop} onBack={noop} onAdd={noop} onEdit={noop} onChooseStatus={noop} statusWork="idle" {...extra} />;
}

function allergyForm(extra: Partial<AllergyFormViewProps> = {}) {
  return (
    <AllergyFormView
      draft={EMPTY_ALLERGY}
      onDraftChange={noop}
      suggestions={[]}
      work="idle"
      onSave={noop}
      onBack={noop}
      onRemove={noop}
      removeFailed={false}
      discardOpen={false}
      onDiscard={noop}
      onKeepEditing={noop}
      removeOpen={false}
      removing={false}
      onConfirmRemove={noop}
      onCancelRemove={noop}
      {...extra}
    />
  );
}

const SUGGESTIONS = [
  { name: 'Penicillin', category: 'MEDICINE' as const },
  { name: 'Penicillin V', category: 'MEDICINE' as const },
];

// ---- Implants ---------------------------------------------------------------------------------------------------

function implants(list: ImplantList | null, extra: Partial<ImplantsViewProps> = {}) {
  return <ImplantsView list={list} failed={false} onRetry={noop} onBack={noop} onAdd={noop} onEdit={noop} onRestore={noop} {...extra} />;
}

function implantForm(draft: ImplantDraft, extra: Partial<ImplantFormViewProps> = {}) {
  return (
    <ImplantFormView
      draft={draft}
      onDraftChange={noop}
      work="idle"
      now={NOW}
      showErrors={false}
      onSave={noop}
      onBack={noop}
      onRemove={noop}
      discardOpen={false}
      onDiscard={noop}
      onKeepEditing={noop}
      removeOpen={false}
      removeReason={null}
      onReasonChange={noop}
      removeWork="idle"
      onConfirmRemove={noop}
      onCancelRemove={noop}
      {...extra}
    />
  );
}

// ---- Emergency contact ----------------------------------------------------------------------------------------

function contact(extra: Partial<EmergencyContactViewProps> = {}) {
  return (
    <EmergencyContactView
      state={{ contact: null }}
      failed={false}
      onRetry={noop}
      onBack={noop}
      draft={EMPTY_CONTACT}
      onDraftChange={noop}
      work="idle"
      phoneInvalid={false}
      onSave={noop}
      removeOpen={false}
      onAskRemove={noop}
      onCancelRemove={noop}
      onConfirmRemove={noop}
      removeFailed={false}
      {...extra}
    />
  );
}
const SAVED_CONTACT = { name: 'Ravi Test', relationship: 'Brother', phone: '+919876540000', updatedAt: STAMP };
const CONTACT_DRAFT = { name: 'Ravi Test', relationship: 'Brother', phone: '+919876540000' };

const DEFAULT_PREFS: Preferences = { heightUnit: 'cm', weightUnit: 'kg', appearance: 'system' };

function settings(preferences: Preferences, extra: { onConsent?: () => void } = {}) {
  return (
    <SettingsView
      preferences={preferences}
      onHeightUnit={noop}
      onWeightUnit={noop}
      onAppearance={noop}
      onConsent={extra.onConsent}
      onBack={noop}
    />
  );
}

function consent(load: 'loading' | 'ready' | 'failed', agreed: boolean) {
  return <ConsentView load={load} agreed={agreed} onRetry={noop} onBack={noop} />;
}

export interface ProfileScreenState {
  /** The testID that is on screen when the state has drawn. */
  root: string;
  render: () => React.ReactElement;
}

export const PROFILE_SCREEN_STATES: Record<string, ProfileScreenState> = {
  // PR-03 Health Details
  'hd-full': { root: 'health-details', render: () => details(PROFILE) },
  'hd-imperial': { root: 'health-details', render: () => details(PROFILE_IN) },
  'hd-partial': { root: 'health-details', render: () => details(PROFILE_SPARSE, { implants: { implants: [], removed: [] } }) },
  'hd-empty': { root: 'health-details', render: () => details(PROFILE_EMPTY, { implants: { implants: [], removed: [] } }) },
  'hd-loading': { root: 'health-details', render: () => details(null, { implants: null }) },
  'hd-failed': { root: 'health-details', render: () => details(null, { failed: true, implants: null }) },
  'hd-offline': { root: 'health-details', render: () => details(PROFILE, { failed: true }) },
  'hd-height': { root: 'height-sheet', render: () => details(PROFILE, { children: <HeightSheet {...sheetProps} profile={PROFILE} /> }) },
  'hd-height-ftin': { root: 'height-sheet', render: () => details(PROFILE_IN, { children: <HeightSheet {...sheetProps} profile={PROFILE_IN} /> }) },
  'hd-height-error': {
    root: 'height-sheet',
    render: () => details(PROFILE, { children: <HeightSheet {...sheetProps} profile={PROFILE} initialForm={{ unit: 'cm', cm: '900', ft: '', inches: '' }} /> }),
  },
  'hd-height-failed': { root: 'height-sheet', render: () => details(PROFILE, { children: <HeightSheet {...sheetProps} status="failed" profile={PROFILE} /> }) },
  'hd-weight': { root: 'weight-sheet', render: () => details(PROFILE, { children: <WeightSheet {...sheetProps} profile={PROFILE} /> }) },
  'hd-weight-error': {
    root: 'weight-sheet',
    render: () => details(PROFILE, { children: <WeightSheet {...sheetProps} profile={PROFILE} initialForm={{ ...formFromProfile(PROFILE), weightText: '1' }} /> }),
  },
  'hd-weight-saving': { root: 'weight-sheet', render: () => details(PROFILE, { children: <WeightSheet {...sheetProps} status="saving" profile={PROFILE} /> }) },
  'hd-blood': { root: 'blood-sheet', render: () => details(PROFILE, { children: <BloodGroupSheet {...sheetProps} profile={PROFILE} /> }) },
  'hd-blood-new': { root: 'blood-sheet', render: () => details(PROFILE_EMPTY, { children: <BloodGroupSheet {...sheetProps} profile={PROFILE_EMPTY} /> }) },
  'hd-blood-failed': { root: 'blood-sheet', render: () => details(PROFILE, { children: <BloodGroupSheet {...sheetProps} status="failed" profile={PROFILE} /> }) },

  // PR-02 Allergies & Reactions
  'al-list': { root: 'allergies', render: () => allergies(PROFILE) },
  'al-none': { root: 'allergies', render: () => allergies(NONE_KNOWN) },
  'al-notsure': { root: 'allergies', render: () => allergies(NOT_SURE) },
  'al-unanswered': { root: 'allergies', render: () => allergies(UNANSWERED) },
  'al-loading': { root: 'allergies', render: () => allergies(null) },
  'al-failed': { root: 'allergies', render: () => allergies(null, { failed: true }) },
  'al-offline': { root: 'allergies', render: () => allergies(PROFILE, { failed: true }) },
  'al-status-failed': { root: 'allergies', render: () => allergies(UNANSWERED, { statusWork: 'failed' }) },
  'al-form-new': { root: 'allergy-form', render: () => allergyForm() },
  'al-form-typing': { root: 'allergy-form', render: () => allergyForm({ draft: { ...EMPTY_ALLERGY, typed: 'Penic' }, suggestions: SUGGESTIONS }) },
  'al-form-picked': {
    root: 'allergy-form',
    render: () => allergyForm({ draft: { ...EMPTY_ALLERGY, typed: 'Penic', match: SUGGESTIONS[0]!, reaction: 'Rash', severity: 'MODERATE' } }),
  },
  'al-form-edit': { root: 'allergy-form', render: () => allergyForm({ draft: draftFromAllergy(PENICILLIN) }) },
  'al-form-failed': { root: 'allergy-form', render: () => allergyForm({ draft: { ...EMPTY_ALLERGY, typed: 'Testnut' }, work: 'failed' }) },
  'al-form-saving': { root: 'allergy-form', render: () => allergyForm({ draft: { ...EMPTY_ALLERGY, typed: 'Testnut' }, work: 'saving' }) },
  'al-discard': { root: 'allergy-discard', render: () => allergyForm({ draft: { ...EMPTY_ALLERGY, typed: 'Testnut' }, discardOpen: true }) },
  'al-remove': { root: 'allergy-remove-dialog', render: () => allergyForm({ draft: draftFromAllergy(PENICILLIN), removeOpen: true }) },
  'al-remove-failed': { root: 'allergy-remove-dialog', render: () => allergyForm({ draft: draftFromAllergy(PENICILLIN), removeOpen: true, removeFailed: true }) },

  // PR-03 v1.2 Implants and devices
  'im-list': { root: 'implants', render: () => implants(IMPLANTS) },
  'im-removed': { root: 'implants', render: () => implants(IMPLANTS, { removedOpen: true }) },
  'im-restore-failed': { root: 'implants', render: () => implants(IMPLANTS, { removedOpen: true, restoreFailed: true }) },
  'im-empty': { root: 'implants', render: () => implants({ implants: [], removed: [] }) },
  'im-loading': { root: 'implants', render: () => implants(null) },
  'im-failed': { root: 'implants', render: () => implants(null, { failed: true }) },
  'im-offline': { root: 'implants', render: () => implants(IMPLANTS, { failed: true }) },
  'im-form-new': { root: 'implant-form', render: () => implantForm(EMPTY_IMPLANT) },
  'im-form-filled': {
    root: 'implant-form',
    render: () => implantForm({ ...EMPTY_IMPLANT, name: 'Pacemaker', kind: 'PACEMAKER', bodyLocation: 'Left chest', year: '2021', month: 3, serialNumber: 'SN-TEST-481516' }),
  },
  'im-form-errors': {
    root: 'implant-form',
    render: () => implantForm({ ...EMPTY_IMPLANT, name: 'Pacemaker', month: 3 }, { showErrors: true }),
  },
  'im-form-edit': { root: 'implant-form', render: () => implantForm(draftFromImplant(PACEMAKER)) },
  'im-form-failed': { root: 'implant-form', render: () => implantForm(draftFromImplant(PACEMAKER), { work: 'failed' }) },
  'im-discard': { root: 'implant-discard', render: () => implantForm({ ...EMPTY_IMPLANT, name: 'Stent' }, { discardOpen: true }) },
  'im-remove': { root: 'implant-remove-sheet', render: () => implantForm(draftFromImplant(PACEMAKER), { removeOpen: true, removeReason: 'TAKEN_OUT' }) },
  'im-remove-failed': { root: 'implant-remove-sheet', render: () => implantForm(draftFromImplant(PACEMAKER), { removeOpen: true, removeWork: 'failed' }) },

  // Emergency contact
  'em-empty': { root: 'emergency-contact', render: () => contact() },
  'em-saved': { root: 'emergency-contact', render: () => contact({ state: { contact: SAVED_CONTACT }, draft: CONTACT_DRAFT }) },
  'em-loading': { root: 'emergency-contact', render: () => contact({ state: null }) },
  'em-failed': { root: 'emergency-contact', render: () => contact({ state: null, failed: true }) },
  'em-offline': { root: 'emergency-contact', render: () => contact({ state: { contact: SAVED_CONTACT }, draft: CONTACT_DRAFT, failed: true }) },
  'em-phone-invalid': { root: 'emergency-contact', render: () => contact({ draft: { ...CONTACT_DRAFT, phone: '12345' }, phoneInvalid: true }) },
  'em-save-failed': { root: 'emergency-contact', render: () => contact({ state: { contact: SAVED_CONTACT }, draft: CONTACT_DRAFT, work: 'failed' }) },
  'em-remove': { root: 'em-remove-dialog', render: () => contact({ state: { contact: SAVED_CONTACT }, draft: CONTACT_DRAFT, removeOpen: true }) },
  // T5 Settings (units and appearance, kept on the phone). Synthetic values only.
  'st-default': { root: 'settings', render: () => settings(DEFAULT_PREFS, { onConsent: noop }) },
  'st-imperial': { root: 'settings', render: () => settings({ heightUnit: 'in', weightUnit: 'lb', appearance: 'dark' }, { onConsent: noop }) },
  'st-email': { root: 'settings', render: () => settings(DEFAULT_PREFS) },

  // T5 Health data consent
  'cs-agreed': { root: 'consent', render: () => consent('ready', true) },
  'cs-notfinished': { root: 'consent', render: () => consent('ready', false) },
  'cs-loading': { root: 'consent', render: () => consent('loading', false) },
  'cs-failed': { root: 'consent', render: () => consent('failed', false) },

  // T5 Help & support
  'hp-default': { root: 'help', render: () => <HelpView onEmail={noop} onBack={noop} /> },

};

export const PROFILE_SCREEN_NAMES = Object.keys(PROFILE_SCREEN_STATES);

export function ProfileScreensPreview({ state, theme }: { state: string; theme: ThemeName }) {
  const found = PROFILE_SCREEN_STATES[state] ?? PROFILE_SCREEN_STATES['hd-full']!;
  return (
    <ThemeProvider scheme={theme}>
      <View style={styles.fill}>{found.render()}</View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
