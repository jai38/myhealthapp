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
import { LegalPrivacyView } from '../legal/LegalPrivacyView';
import { ConsentView } from '../settings/ConsentView';
import { ReconsentSheet } from '../consent/ReconsentSheet';
import { PersonalDetailsView } from '../personal/PersonalDetailsView';
import type { PersonalForm } from '../personal/personalModel';
import { HelpView } from '../settings/HelpView';
import { DeactivateSheet, DeleteSheet, type DeleteSheetProps } from '../account/CloseAccountViews';
import { DownloadDataView, type DownloadDataViewProps } from '../account/DownloadDataView';
import type { CloseNote } from '../account/CloseAccountViews';
import type { Preferences } from '../../services/settings/preferences';
import { BloodGroupSheet, HeightSheet } from '../profile/HealthSheets';
import { AllergiesView, type AllergiesViewProps } from '../profile/Allergies';
import { AllergyDetailView, type AllergyDetailViewProps } from '../profile/AllergyDetail';
import { AllergyFormView, ReactionFormView, type AllergyFormViewProps, type ReactionFormViewProps } from '../profile/AllergyForm';
import { EMPTY_ENTRY, EMPTY_REACTION, draftFromAllergy as entryDraftFrom, reactionDraftFrom } from '../profile/allergyModel';
import type { AllergyDetail, RemovedAllergy } from '../../services/profile/health-profile-types';
import { ImplantFormView, ImplantsView, type ImplantFormViewProps, type ImplantsViewProps } from '../profile/Implants';
import { EmergencyContactView, type EmergencyContactViewProps } from '../profile/EmergencyContact';
import { EMPTY_CONTACT, EMPTY_IMPLANT, draftFromImplant, type ImplantDraft } from '../profile/profileModel';
import { formFromProfile } from '../healthProfile/healthProfileModel';

const noop = () => {};
const STAMP = '2026-11-01T00:00:00.000Z';
const NOW = new Date(2026, 10, 6, 10, 30);

const PENICILLIN: Allergy = {
  id: 'alg-1', allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE', reaction: null, severity: null,
  kind: 'ALLERGY', certainty: 'CONFIRMED', howSureAnswered: true, notes: 'Told by Dr. Test.', source: 'ADDED_BY_YOU', mostSevere: 'SEVERE',
  reactions: [
    { id: 'rx-1', whatHappened: 'Swelling', severity: 'SEVERE', when: { year: 2019, month: 6 }, whatWasDone: 'TREATED_BY_DOCTOR', createdAt: '2026-11-03T00:00:00.000Z' },
    { id: 'rx-2', whatHappened: 'Rash', severity: 'MODERATE', when: { year: 2015, month: null }, whatWasDone: 'STOPPED_IT', createdAt: '2026-11-02T00:00:00.000Z' },
  ],
};
const TESTNUT: Allergy = {
  id: 'alg-2', allergenAsTyped: 'Testnut', matchedName: null, category: null, reaction: null, severity: null,
  kind: 'NOT_SURE', certainty: 'SUSPECTED', howSureAnswered: true, source: 'ADDED_BY_YOU',
  reactions: [{ id: 'rx-3', whatHappened: 'Sneezing', severity: 'MILD', when: null, whatWasDone: null }],
};
const MILK: Allergy = {
  id: 'alg-3', allergenAsTyped: 'Milk', matchedName: 'Milk', category: 'FOOD', reaction: null, severity: null,
  kind: 'SIDE_EFFECT', certainty: 'SUSPECTED', howSureAnswered: false, source: 'ADDED_BY_YOU',
  reactions: [{ id: 'rx-4', whatHappened: 'Stomach ache', severity: 'MILD', when: { year: 2024, month: null }, whatWasDone: null }],
};
const SULFA: Allergy = {
  id: 'alg-4', allergenAsTyped: 'Testsulfa', matchedName: null, category: 'MEDICINE', reaction: null, severity: null,
  kind: 'ALLERGY', certainty: 'SUSPECTED', howSureAnswered: true, source: 'DOCUMENT', sourceRecordId: 'rec-1', editedFromDocument: true,
  reactions: [{ id: 'rx-5', whatHappened: 'Hives', severity: 'MODERATE', when: { year: 2021, month: 3 }, whatWasDone: null }],
};
const REMOVED_ONE: RemovedAllergy = {
  id: 'alg-9', allergenAsTyped: 'Testprin', matchedName: null, category: 'MEDICINE', kind: 'ALLERGY', certainty: 'SUSPECTED', howSureAnswered: true,
  source: 'ADDED_BY_YOU', reactions: [], removedAt: '2026-12-02T08:00:00.000Z', removalReason: 'RULED_OUT',
};
const DETAIL: AllergyDetail = {
  ...PENICILLIN,
  history: [{ action: 'ALLERGY_CREATED', at: '2026-11-16T08:00:00.000Z' }, { action: 'ALLERGY_UPDATED', at: '2026-12-03T08:00:00.000Z' }],
  medicines: [{ courseId: 'c-1', nameAsWritten: 'Penicillin 250 mg', status: 'INACTIVE' }],
};
const DETAIL_DOC: AllergyDetail = { ...SULFA, history: [{ action: 'ALLERGY_CREATED', at: '2026-11-05T08:00:00.000Z' }], medicines: [] };

const PROFILE: HealthProfile = {
  heightCm: 162,
  heightUnit: 'cm',
  heightValue: 162,
  weightKg: 58,
  weightUnit: 'kg',
  weightValue: 58,
  weightTakenAt: '2026-12-03T02:00:00.000Z',
  weightReadingId: 'wt-1',
  weightSource: 'USER',
  weightRecordedBy: null,
  changes: {
    height: { previous: { value: 160, unit: 'cm' }, changedAt: '2026-10-14T08:00:00.000Z' },
    bloodGroup: { previous: { value: 'A_POS' }, changedAt: '2026-09-02T08:00:00.000Z' },
  },
  bloodGroup: 'B_POS',
  allergyStatus: 'HAS_ALLERGIES',
  allergies: [PENICILLIN, SULFA, MILK, TESTNUT],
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
        onOpenWeight={noop}
        onAddWeight={noop}
        onBack={noop}
      />
      {extra.children}
    </>
  );
}

const sheetProps = { visible: true, status: 'idle' as const, onSave: noop, onClose: noop };

// ---- Allergies ------------------------------------------------------------------------------------------------

function allergies(profile: HealthProfile | null, extra: Partial<AllergiesViewProps> = {}) {
  return <AllergiesView profile={profile} failed={false} onRetry={noop} onBack={noop} onAdd={noop} onOpen={noop} onChooseStatus={noop} statusWork="idle" {...extra} />;
}

function allergyForm(extra: Partial<AllergyFormViewProps> = {}) {
  return (
    <AllergyFormView
      draft={EMPTY_ENTRY}
      onDraftChange={noop}
      suggestions={[]}
      work="idle"
      refusal={null}
      offline={false}
      now={NOW}
      onSave={noop}
      onMerge={noop}
      onViewExisting={noop}
      onBack={noop}
      discardOpen={false}
      onDiscard={noop}
      onKeepEditing={noop}
      {...extra}
    />
  );
}

function allergyDetail(extra: Partial<AllergyDetailViewProps> = {}) {
  return (
    <AllergyDetailView
      load="ready"
      detail={DETAIL}
      onRetry={noop}
      onBack={noop}
      onEdit={noop}
      onRemove={noop}
      onAddReaction={noop}
      onEditReaction={noop}
      onOpenMedicine={noop}
      onOpenSource={noop}
      scheduledNotice={null}
      onViewScheduled={noop}
      onCloseNotice={noop}
      removeOpen={false}
      removeReason={null}
      onReasonChange={noop}
      removing={false}
      removeFailed={false}
      onConfirmRemove={noop}
      onCancelRemove={noop}
      {...extra}
    />
  );
}

function reactionForm(extra: Partial<ReactionFormViewProps> = {}) {
  return (
    <ReactionFormView
      draft={EMPTY_REACTION}
      onDraftChange={noop}
      name="Penicillin"
      now={NOW}
      work="idle"
      offline={false}
      onSave={noop}
      onBack={noop}
      discardOpen={false}
      onDiscard={noop}
      onKeepEditing={noop}
      deleteOpen={false}
      deleting={false}
      deleteFailed={false}
      onConfirmDelete={noop}
      onCancelDelete={noop}
      {...extra}
    />
  );
}

const FILLED_ENTRY = { ...EMPTY_ENTRY, typed: 'Penic', match: { name: 'Penicillin', category: 'MEDICINE' as const }, type: 'MEDICINE' as const, kind: 'ALLERGY' as const, certainty: 'SUSPECTED' as const };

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

function settings(preferences: Preferences, extra: { phone?: boolean; initialSection?: 'data' } = {}) {
  return (
    <SettingsView
      preferences={preferences}
      onHeightUnit={noop}
      onWeightUnit={noop}
      onAppearance={noop}
      onUnits={noop}
      notifications={{ subtitle: 'Reminders on', tone: 'plain', onOpen: noop }}
      account={extra.phone ? { onConsent: noop } : undefined}
      initialSection={extra.initialSection}
      onBack={noop}
    />
  );
}

// Synthetic consent records (Asha Test). The version and date are what the "server" says.
const CONSENT_NOW = { version: '2026-12-health-data-v2', recordedAt: '2026-12-05T08:30:00.000Z' };
const CONSENT_OLD = { version: '2026-06-health-data-v1', recordedAt: '2026-06-02T08:30:00.000Z' };
const TERMS = { version: '2026-11-terms-privacy-v1', recordedAt: '2026-12-05T08:30:00.000Z' };
const PERMS_OK = { camera: 'granted', notifications: 'granted' } as const;

function consent(extra: Partial<React.ComponentProps<typeof ConsentView>> = {}) {
  return (
    <ConsentView
      load="ready"
      account={{ healthDataConsent: CONSENT_NOW, termsConsent: TERMS, aiReading: { enabled: true } }}
      permissions={PERMS_OK}
      currentVersion="2026-12-health-data-v2"
      aiWork="idle"
      withdrawOpen={false}
      withdrawWork="idle"
      aiOffOpen={false}
      agreeWork="idle"
      onToggleAi={noop}
      onAskWithdraw={noop}
      onCancelWithdraw={noop}
      onConfirmWithdraw={noop}
      onCancelAiOff={noop}
      onConfirmAiOff={noop}
      onAgreeAgain={noop}
      onOpenSettings={noop}
      onRetry={noop}
      onBack={noop}
      {...extra}
    />
  );
}

const TODAY = { year: 2026, month: 11, day: 6 };
const SAVED_PERSON: PersonalForm = { fullName: 'Asha Test', dateOfBirth: { year: 1992, month: 3, day: 14 }, gender: 'FEMALE', genderSelfDescription: '', email: 'asha@seed.ayoreni.test' };

function personal(extra: Partial<React.ComponentProps<typeof PersonalDetailsView>> = {}) {
  return (
    <PersonalDetailsView
      load="ready"
      form={SAVED_PERSON}
      saved={SAVED_PERSON}
      onChange={noop}
      today={TODAY}
      showErrors={false}
      work="idle"
      under18={false}
      changedElsewhere={false}
      refreshOpen={false}
      onSave={noop}
      onRetry={noop}
      onBack={noop}
      onContactSupport={noop}
      onRefresh={noop}
      onRefreshConfirm={noop}
      onKeepEditing={noop}
      {...extra}
    />
  );
}

function help(extra: Partial<React.ComponentProps<typeof HelpView>> = {}) {
  return <HelpView onContactSupport={noop} onReportProblem={noop} onBack={noop} {...extra} />;
}

// Close account (PR-01 §5.3, §5.4, T10): Settings with its sheet open, or the banner. Fixed synthetic props.
function closeSettings(extra: { waiting?: { failed: boolean }; sheet?: React.ReactNode } = {}) {
  return (
    <>
      <SettingsView
        preferences={DEFAULT_PREFS}
        onHeightUnit={noop}
        onWeightUnit={noop}
        onAppearance={noop}
        onUnits={noop}
        notifications={{ subtitle: 'Reminders on', tone: 'plain', onOpen: noop }}
        account={{
          onConsent: noop,
          onDeactivate: noop,
          onDelete: noop,
          deletionWaiting: extra.waiting ? { busy: false, failed: extra.waiting.failed, onContinue: noop, onCancel: noop } : undefined,
        }}
        onBack={noop}
      />
      {extra.sheet}
    </>
  );
}
// Download my data (PR-01 §5.1, T12): one view per state, over fixed synthetic numbers (180 MB, 2 genetic records).
const MB = 1024 * 1024;
const downloadView = (extra: Partial<DownloadDataViewProps> = {}) => (
  <DownloadDataView
    view="none"
    estimateBytes={180 * MB}
    geneticCount={2}
    includeGenetic={false}
    onGenetic={noop}
    expiresAt="2026-12-22T09:00:00.000Z"
    note={null}
    busy={null}
    onRequest={noop}
    onSave={noop}
    onRetryLoad={noop}
    onBack={noop}
    {...extra}
  />
);
const deleteProps = (step: DeleteSheetProps['step'], extra: Partial<DeleteSheetProps> = {}): DeleteSheetProps => ({
  step,
  working: false,
  note: null,
  date: '4 Jan 2027',
  onIntroContinue: noop,
  onStartDownload: noop,
  onDownload: noop,
  onSkip: noop,
  onContinueDeleting: noop,
  onCancelDeletion: noop,
  onDeleteAccount: noop,
  onClose: noop,
  ...extra,
});
const deleteSheet = (step: DeleteSheetProps['step'], extra: Partial<DeleteSheetProps> = {}) => closeSettings({ sheet: <DeleteSheet {...deleteProps(step, extra)} /> });
const deactivateSheet = (note: CloseNote = null, working = false) =>
  closeSettings({ sheet: <DeactivateSheet visible working={working} note={note} onConfirm={noop} onCancel={noop} /> });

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
  'hd-blood': { root: 'blood-sheet', render: () => details(PROFILE, { children: <BloodGroupSheet {...sheetProps} profile={PROFILE} /> }) },
  'hd-blood-new': { root: 'blood-sheet', render: () => details(PROFILE_EMPTY, { children: <BloodGroupSheet {...sheetProps} profile={PROFILE_EMPTY} /> }) },
  'hd-blood-failed': { root: 'blood-sheet', render: () => details(PROFILE, { children: <BloodGroupSheet {...sheetProps} status="failed" profile={PROFILE} /> }) },

  // PR-02 Allergies & Reactions
  'al-list': { root: 'allergies', render: () => allergies(PROFILE) },
  'al-removed': { root: 'allergies', render: () => allergies(PROFILE, { removed: [REMOVED_ONE], removedOpen: true }) },
  'al-removed-closed': { root: 'allergies', render: () => allergies(PROFILE, { removed: [REMOVED_ONE], removedOpen: false }) },
  'al-restore-failed': { root: 'allergies', render: () => allergies(PROFILE, { removed: [REMOVED_ONE], removedOpen: true, restoreProblem: { id: 'alg-9', kind: 'failed' } }) },
  'al-restore-listed': { root: 'allergies', render: () => allergies(PROFILE, { removed: [REMOVED_ONE], removedOpen: true, restoreProblem: { id: 'alg-9', kind: 'listed' } }) },
  'al-none': { root: 'allergies', render: () => allergies(NONE_KNOWN) },
  'al-notsure': { root: 'allergies', render: () => allergies(NOT_SURE) },
  'al-unanswered': { root: 'allergies', render: () => allergies(UNANSWERED) },
  'al-loading': { root: 'allergies', render: () => allergies(null) },
  'al-failed': { root: 'allergies', render: () => allergies(null, { failed: true }) },
  'al-offline': { root: 'allergies', render: () => allergies(PROFILE, { failed: true }) },
  'al-status-failed': { root: 'allergies', render: () => allergies(UNANSWERED, { statusWork: 'failed' }) },
  'al-detail': { root: 'allergy-detail', render: () => allergyDetail() },
  'al-detail-doc': { root: 'allergy-detail', render: () => allergyDetail({ detail: DETAIL_DOC }) },
  'al-detail-howsure': { root: 'allergy-detail', render: () => allergyDetail({ detail: { ...DETAIL, howSureAnswered: false, certainty: 'SUSPECTED' } }) },
  'al-detail-bare': { root: 'allergy-detail', render: () => allergyDetail({ detail: { ...DETAIL, reactions: [], notes: null, medicines: [] } }) },
  'al-detail-loading': { root: 'allergy-detail', render: () => allergyDetail({ load: 'loading', detail: null }) },
  'al-detail-failed': { root: 'allergy-detail', render: () => allergyDetail({ load: 'failed', detail: null }) },
  'al-detail-notfound': { root: 'allergy-detail', render: () => allergyDetail({ load: 'notFound', detail: null }) },
  'al-detail-remove': { root: 'allergy-remove-sheet', render: () => allergyDetail({ removeOpen: true, removeReason: 'RULED_OUT' }) },
  'al-detail-remove-failed': { root: 'allergy-remove-sheet', render: () => allergyDetail({ removeOpen: true, removeFailed: true }) },
  'al-detail-scheduled': { root: 'allergy-scheduled-notice', render: () => allergyDetail({ scheduledNotice: { name: 'Amoxicillin 500 mg', courseId: 'c-2' } }) },
  'al-form-new': { root: 'allergy-form', render: () => allergyForm() },
  'al-form-typing': { root: 'allergy-form', render: () => allergyForm({ draft: { ...EMPTY_ENTRY, typed: 'Penic' }, suggestions: SUGGESTIONS }) },
  'al-form-filled': {
    root: 'allergy-form',
    render: () => allergyForm({ draft: { ...FILLED_ENTRY, reaction: { ...EMPTY_REACTION, happened: ['Rash'], severity: 'MODERATE', year: '2019', month: 6, done: 'STOPPED_IT' } } }),
  },
  'al-form-edit': { root: 'allergy-form', render: () => allergyForm({ draft: entryDraftFrom(PENICILLIN) }) },
  'al-form-duplicate': {
    root: 'allergy-form',
    render: () => allergyForm({ draft: { ...FILLED_ENTRY, reaction: { ...EMPTY_REACTION, happened: ['Rash'] } }, refusal: { kind: 'listed', existingId: 'alg-1' } }),
  },
  'al-form-differs': { root: 'allergy-form', render: () => allergyForm({ draft: FILLED_ENTRY, refusal: { kind: 'differs', existingId: 'alg-1' } }) },
  'al-form-failed': { root: 'allergy-form', render: () => allergyForm({ draft: FILLED_ENTRY, work: 'failed' }) },
  'al-form-saving': { root: 'allergy-form', render: () => allergyForm({ draft: FILLED_ENTRY, work: 'saving' }) },
  'al-form-offline': { root: 'allergy-form', render: () => allergyForm({ draft: FILLED_ENTRY, offline: true }) },
  'al-discard': { root: 'allergy-discard', render: () => allergyForm({ draft: FILLED_ENTRY, discardOpen: true }) },
  'al-rx-new': { root: 'reaction-form', render: () => reactionForm() },
  'al-rx-edit': { root: 'reaction-form', render: () => reactionForm({ draft: reactionDraftFrom(PENICILLIN.reactions![0]!), onDelete: noop }) },
  'al-rx-failed': { root: 'reaction-form', render: () => reactionForm({ draft: reactionDraftFrom(PENICILLIN.reactions![0]!), work: 'failed' }) },
  'al-rx-delete': { root: 'reaction-delete-dialog', render: () => reactionForm({ draft: reactionDraftFrom(PENICILLIN.reactions![0]!), onDelete: noop, deleteOpen: true }) },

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
  // Settings (PR-01 §5). st-email = an email account: no YOUR DATA or CLOSE ACCOUNT.
  'st-default': { root: 'settings', render: () => settings(DEFAULT_PREFS, { phone: true }) },
  'st-imperial': { root: 'settings', render: () => settings({ heightUnit: 'in', weightUnit: 'lb', appearance: 'dark' }, { phone: true }) },
  'st-email': { root: 'settings', render: () => settings(DEFAULT_PREFS) },
  'st-data': { root: 'settings', render: () => settings(DEFAULT_PREFS, { phone: true, initialSection: 'data' }) },

  // Close account (PR-01 §5.3, §5.4, Phase 10 T10)
  'ca-default': { root: 'settings-close-difference', render: () => closeSettings() },
  'ca-deactivate': { root: 'deactivate-sheet', render: () => deactivateSheet() },
  'ca-deactivate-working': { root: 'deactivate-sheet', render: () => deactivateSheet(null, true) },
  'ca-deactivate-cancelled': { root: 'deactivate-sheet', render: () => deactivateSheet('cancelled') },
  'ca-deactivate-nolock': { root: 'deactivate-sheet', render: () => deactivateSheet('noLock') },
  'ca-deactivate-failed': { root: 'deactivate-sheet', render: () => deactivateSheet('failed') },
  'ca-delete-intro': { root: 'delete-intro', render: () => deleteSheet('intro') },
  'ca-delete-intro-cancelled': { root: 'delete-intro', render: () => deleteSheet('intro', { note: 'cancelled' }) },
  'ca-delete-offer': { root: 'delete-sheet', render: () => deleteSheet('offer') },
  'ca-delete-starting': { root: 'delete-sheet', render: () => deleteSheet('starting') },
  'ca-delete-offer-failed': { root: 'delete-sheet', render: () => deleteSheet('offer', { note: 'exportFailed' }) },
  'ca-delete-preparing': { root: 'delete-sheet', render: () => deleteSheet('preparing') },
  'ca-delete-ready': { root: 'delete-sheet', render: () => deleteSheet('ready') },
  'ca-delete-ready-no-space': { root: 'delete-sheet', render: () => deleteSheet('ready', { note: 'noSpace', spaceBytes: 180 * MB }) },
  'ca-delete-ready-save-failed': { root: 'delete-sheet', render: () => deleteSheet('ready', { note: 'saveFailed' }) },
  'ca-delete-ready-saving': { root: 'delete-sheet', render: () => deleteSheet('ready', { working: true }) },
  'ca-delete-final': { root: 'delete-sheet', render: () => deleteSheet('final') },
  'ca-delete-final-working': { root: 'delete-sheet', render: () => deleteSheet('final', { working: true }) },
  'ca-delete-final-failed': { root: 'delete-sheet', render: () => deleteSheet('final', { note: 'failed' }) },
  // Download my data (PR-01 §5.1, T12).
  'dl-loading': { root: 'download-data', render: () => downloadView({ view: 'loading' }) },
  'dl-load-failed': { root: 'download-data', render: () => downloadView({ view: 'loadFailed' }) },
  'dl-none': { root: 'download-data', render: () => downloadView() },
  'dl-none-genetic-on': { root: 'download-data', render: () => downloadView({ includeGenetic: true }) },
  'dl-none-no-estimate': { root: 'download-data', render: () => downloadView({ estimateBytes: null, geneticCount: null }) },
  'dl-none-cancelled': { root: 'download-data', render: () => downloadView({ note: 'cancelledRequest' }) },
  'dl-none-limit': { root: 'download-data', render: () => downloadView({ note: 'requestLimit' }) },
  'dl-requesting': { root: 'download-data', render: () => downloadView({ busy: 'requesting' }) },
  'dl-preparing': { root: 'download-data', render: () => downloadView({ view: 'preparing' }) },
  'dl-ready': { root: 'download-data', render: () => downloadView({ view: 'ready' }) },
  'dl-ready-saving': { root: 'download-data', render: () => downloadView({ view: 'ready', busy: 'saving' }) },
  'dl-ready-no-space': { root: 'download-data', render: () => downloadView({ view: 'ready', note: 'noSpace', noSpaceBytes: 180 * MB }) },
  'dl-ready-save-failed': { root: 'download-data', render: () => downloadView({ view: 'ready', note: 'saveFailed' }) },
  'dl-expired': { root: 'download-data', render: () => downloadView({ view: 'expired' }) },
  'dl-failed': { root: 'download-data', render: () => downloadView({ view: 'failed' }) },
  'ca-waiting': { root: 'settings-deletion-waiting', render: () => closeSettings({ waiting: { failed: false } }) },
  'ca-waiting-failed': { root: 'settings-deletion-waiting', render: () => closeSettings({ waiting: { failed: true } }) },

  // Consent & permissions (PR-01 §5.2, D7)
  // PR-01 §7 Legal & privacy: the list, one document, and the "updated" notice.
  'lg-list': { root: 'legal-privacy', render: () => <LegalPrivacyView onBack={noop} /> },
  'lg-notice': { root: 'legal-privacy', render: () => <LegalPrivacyView onBack={noop} showUpdatedNotice /> },
  'lg-doc': { root: 'legal-document', render: () => <LegalPrivacyView onBack={noop} initialDocumentId="privacy-policy" /> },
  'cs-agreed': { root: 'consent', render: () => consent() },
  'cs-older': { root: 'consent', render: () => consent({ account: { healthDataConsent: CONSENT_OLD, termsConsent: TERMS, aiReading: { enabled: true } } }) },
  'cs-none': { root: 'consent', render: () => consent({ account: { aiReading: { enabled: true } } }) },
  'cs-ai-off': { root: 'consent', render: () => consent({ account: { healthDataConsent: CONSENT_NOW, aiReading: { enabled: false, changedAt: '2026-12-08T08:30:00.000Z' } } }) },
  'cs-perm-blocked': { root: 'consent', render: () => consent({ permissions: { camera: 'blocked', notifications: 'not_asked' } }) },
  'cs-withdraw': { root: 'consent-withdraw-sheet', render: () => consent({ withdrawOpen: true }) },
  'cs-ai-confirm': { root: 'consent-ai-sheet', render: () => consent({ aiOffOpen: true }) },
  'cs-loading': { root: 'consent', render: () => consent({ load: 'loading', account: null, permissions: null }) },
  'cs-failed': { root: 'consent', render: () => consent({ load: 'failed', account: null, permissions: null }) },

  // The re-consent sheet (D7)
  'rc-ask': { root: 'reconsent', render: () => <ReconsentSheet visible declining={false} work="idle" onAgree={noop} onDecline={noop} onRead={noop} onWithdraw={noop} onBackToConsent={noop} /> },
  'rc-decline': { root: 'reconsent', render: () => <ReconsentSheet visible declining work="idle" onAgree={noop} onDecline={noop} onRead={noop} onWithdraw={noop} onBackToConsent={noop} /> },

  // Personal details (PR-01 §8)
  'pd-default': { root: 'personal', render: () => personal() },
  'pd-name-edited': { root: 'personal', render: () => personal({ form: { ...SAVED_PERSON, fullName: 'Asha T Test' } }) },
  'pd-self': { root: 'personal', render: () => personal({ form: { ...SAVED_PERSON, gender: 'SELF_DESCRIBE', genderSelfDescription: 'Testself' } }) },
  'pd-errors': { root: 'personal', render: () => personal({ form: { ...SAVED_PERSON, fullName: '', email: 'not-an-email' }, showErrors: true }) },
  'pd-under18': { root: 'personal', render: () => personal({ form: { ...SAVED_PERSON, dateOfBirth: { year: 2012, month: 1, day: 1 } }, under18: true }) },
  'pd-changed': { root: 'personal', render: () => personal({ changedElsewhere: true }) },
  'pd-refresh': { root: 'personal-refresh-sheet', render: () => personal({ changedElsewhere: true, refreshOpen: true }) },
  'pd-saving': { root: 'personal', render: () => personal({ work: 'saving' }) },
  'pd-save-failed': { root: 'personal', render: () => personal({ work: 'failed' }) },
  'pd-loading': { root: 'personal', render: () => personal({ load: 'loading' }) },
  'pd-load-failed': { root: 'personal', render: () => personal({ load: 'failed' }) },

  // Help & support (PR-01 §6)
  'hp-default': { root: 'help', render: () => help() },
  'hp-reference': { root: 'help', render: () => help({ supportReference: 'AYR-7K2Q9M', onCopyReference: noop }) },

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
