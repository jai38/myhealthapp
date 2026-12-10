// DEV ONLY. Every Phase 6 state: S04 Your health profile, S05 Welcome and the Profile tab's
// health details, drawn from the views with fixed synthetic data (Asha Test, synthetic
// allergens). No backend, no session. /dev/preview/health?state=…&theme=dark
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { layout, space } from '../../design/tokens';
import { AppHeader } from '../../design/components/Glass';
import type { Allergy, HealthProfile } from '../../services/profile/health-profile-types';
import { createHealthProfileStore, type HealthProfileApi } from '../../services/profile/health-profile-service';
import { S04HealthProfile, type S04Props } from '../healthProfile/S04HealthProfile';
import { HealthProfileFlow } from '../healthProfile/HealthProfileFlow';
import { EMPTY_ALLERGY, EMPTY_S04, formFromProfile, profileCard, visibleItems, type S04Form } from '../healthProfile/healthProfileModel';
import { GetStartedSheet, ProfileCompletionCard, WelcomeToday } from '../today/WelcomeToday';
import { HealthProfileSection } from '../account/HealthProfileSection';

const noop = () => {};

const PENICILLIN: Allergy = {
  id: 'alg-1',
  allergenAsTyped: 'Penic',
  matchedName: 'Penicillin',
  category: 'MEDICINE',
  reaction: 'Rash',
  severity: 'MODERATE',
};
const PEANUTS: Allergy = { id: 'alg-2', allergenAsTyped: 'Testnut', matchedName: null, category: null, reaction: null, severity: 'SEVERE' };

const FILLED: S04Form = { ...EMPTY_S04, heightText: '162', heightExactCm: 162, weightText: '58', weightExactKg: 58, bloodGroup: 'B_POS', allergyStatus: 'HAS_ALLERGIES' };

export const PROFILE_FULL: HealthProfile = {
  heightCm: 162,
  heightUnit: 'cm',
  heightValue: 162,
  weightKg: 58,
  weightUnit: 'kg',
  weightValue: 58,
  bloodGroup: 'B_POS',
  allergyStatus: 'HAS_ALLERGIES',
  allergies: [PENICILLIN, PEANUTS],
  completeness: { done: 8, total: 8, missing: [] },
};
const PROFILE_PART: HealthProfile = {
  heightCm: 162.56,
  heightUnit: 'in',
  heightValue: 64,
  weightKg: null,
  weightUnit: null,
  weightValue: null,
  bloodGroup: null,
  allergyStatus: null,
  allergies: [],
  completeness: { done: 5, total: 8, missing: ['weight', 'bloodGroup', 'allergies'] },
};
const PROFILE_NONE: HealthProfile = { ...PROFILE_FULL, bloodGroup: 'UNKNOWN', allergyStatus: 'NONE_KNOWN', allergies: [], weightKg: 127.0058636, weightUnit: 'lb', weightValue: 280 };

function s04(overrides: Partial<S04Props> = {}) {
  const props: S04Props = {
    mode: 'onboarding',
    form: EMPTY_S04,
    onChange: noop,
    visible: visibleItems('all', []),
    showErrors: false,
    status: 'idle',
    allergies: [],
    draft: EMPTY_ALLERGY,
    onDraftChange: noop,
    suggestions: [],
    addingAllergy: false,
    onAddAnother: noop,
    onSaveAllergy: noop,
    onCancelAllergy: noop,
    allergySave: 'idle',
    unsavedAllergy: false,
    onEditAllergy: noop,
    confirmingRemoveId: null,
    onAskRemove: noop,
    onCancelRemove: noop,
    onConfirmRemove: noop,
    removeFailed: false,
    onContinue: noop,
    onSkip: noop,
    onBack: noop,
    ...overrides,
  };
  return <S04HealthProfile {...props} />;
}

const TYPING = { ...EMPTY_ALLERGY, typed: 'Penic' };
const SUGGESTIONS = [
  { name: 'Penicillin', category: 'MEDICINE' as const },
  { name: 'Penicillin V', category: 'MEDICINE' as const },
];

/** A store that never answers, or always fails: the container's loading and failed states. */
function stuckStore(fail: boolean) {
  const never = () => new Promise<never>(() => {});
  const failing = () => Promise.reject(new Error('offline'));
  const call = fail ? failing : never;
  const api: HealthProfileApi = { get: call, save: call, addAllergy: call, updateAllergy: call, deleteAllergy: call };
  return createHealthProfileStore(api);
}

function TodayFrame({ children }: { children: React.ReactNode }) {
  const { color: c } = useTheme();
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg.screen }]}>
      <AppHeader />
      <ScrollView contentContainerStyle={styles.today}>{children}</ScrollView>
    </SafeAreaView>
  );
}

function ProfileFrame({ children }: { children: React.ReactNode }) {
  const { color: c } = useTheme();
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg.screen }]}>
      <ScrollView contentContainerStyle={styles.profile}>{children}</ScrollView>
    </SafeAreaView>
  );
}

/** `live`: the Quick Actions and Get Started that later phases switch on. Phase 3 draws neither. */
function s05(card: HealthProfile | null, extra: { sheet?: boolean; live?: boolean; name?: string | null } = {}) {
  const live = Boolean(extra.live || extra.sheet);
  return (
    <TodayFrame>
      <WelcomeToday
        firstName={extra.name === undefined ? 'Asha' : extra.name}
        profileCard={card ? profileCard(card.completeness) : null}
        onOpenProfileCard={noop}
        onGetStarted={live ? noop : undefined}
        onUpload={live ? noop : undefined}
        onAddMedication={live ? noop : undefined}
      />
      <GetStartedSheet visible={Boolean(extra.sheet)} onClose={noop} onRecord={noop} onMedication={noop} />
    </TodayFrame>
  );
}

export const HEALTH_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  's04-default': () => s04(),
  's04-filled': () => s04({ form: FILLED, draft: TYPING, suggestions: SUGGESTIONS }),
  's04-yes': () => s04({ form: { ...EMPTY_S04, allergyStatus: 'HAS_ALLERGIES' } }),
  's04-typed': () => s04({ form: { ...FILLED }, draft: { ...EMPTY_ALLERGY, typed: 'Testgrass pollen' } }),
  's04-picked': () => s04({ form: FILLED, draft: { ...TYPING, match: SUGGESTIONS[0]!, reaction: 'Rash', severity: 'MODERATE' } }),
  's04-saved': () => s04({ form: FILLED, allergies: [PENICILLIN] }),
  's04-edit-allergy': () => s04({ form: FILLED, allergies: [PENICILLIN], draft: { typed: 'Penic', match: SUGGESTIONS[0]!, reaction: 'Rash', severity: 'MODERATE', editingId: 'alg-1' }, addingAllergy: true }),
  's04-remove': () => s04({ form: FILLED, allergies: [PENICILLIN], confirmingRemoveId: 'alg-1' }),
  's04-remove-failed': () => s04({ form: FILLED, allergies: [PENICILLIN], confirmingRemoveId: 'alg-1', removeFailed: true }),
  's04-allergy-failed': () => s04({ form: FILLED, draft: { ...TYPING, match: SUGGESTIONS[0]! }, allergySave: 'failed' }),
  's04-unsaved-allergy': () => s04({ form: FILLED, draft: TYPING, unsavedAllergy: true }),
  's04-no': () => s04({ form: { ...FILLED, allergyStatus: 'NONE_KNOWN' } }),
  's04-notsure': () => s04({ form: { ...FILLED, allergyStatus: 'NOT_SURE' } }),
  's04-imperial': () => s04({ form: formFromProfile({ ...PROFILE_NONE, heightCm: 162.56, heightUnit: 'in' }) }),
  's04-errors': () => s04({ form: { ...EMPTY_S04, heightText: '900', weightText: '1' }, showErrors: true }),
  's04-saving': () => s04({ form: FILLED, allergies: [PENICILLIN], status: 'saving' }),
  's04-save-failed': () => s04({ form: FILLED, allergies: [PENICILLIN], status: 'saveFailed' }),
  's04-missing': () => s04({ mode: 'missing', onSkip: undefined, form: formFromProfile(PROFILE_PART), visible: visibleItems('missing', PROFILE_PART.completeness.missing) }),
  's04-edit': () => s04({ mode: 'edit', onSkip: undefined, form: formFromProfile(PROFILE_FULL), allergies: PROFILE_FULL.allergies }),
  's04-loading': () => <HealthProfileFlow mode="edit" store={stuckStore(false)} onDone={noop} onBack={noop} />,
  's04-load-failed': () => <HealthProfileFlow mode="edit" store={stuckStore(true)} onDone={noop} onBack={noop} />,
  's05-incomplete': () => s05(PROFILE_PART),
  's05-complete': () => s05(PROFILE_FULL),
  's05-sheet': () => s05(PROFILE_PART, { sheet: true }),
  's05-no-name': () => s05(PROFILE_PART, { name: null }),
  's05-live-actions': () => s05(PROFILE_PART, { live: true }),
  's06-card': () => (
    <TodayFrame>
      <ProfileCompletionCard model={profileCard({ done: 7, total: 8, missing: ['bloodGroup'] })!} onPress={noop} />
    </TodayFrame>
  ),
  'profile-full': () => (
    <ProfileFrame>
      <HealthProfileSection profile={PROFILE_FULL} loading={false} failed={false} onEdit={noop} onRetry={noop} />
    </ProfileFrame>
  ),
  'profile-partial': () => (
    <ProfileFrame>
      <HealthProfileSection profile={PROFILE_PART} loading={false} failed={false} onEdit={noop} onRetry={noop} />
    </ProfileFrame>
  ),
  'profile-none-known': () => (
    <ProfileFrame>
      <HealthProfileSection profile={PROFILE_NONE} loading={false} failed={false} onEdit={noop} onRetry={noop} />
    </ProfileFrame>
  ),
  'profile-failed': () => (
    <ProfileFrame>
      <HealthProfileSection profile={null} loading={false} failed onEdit={noop} onRetry={noop} />
    </ProfileFrame>
  ),
};

export const HEALTH_PREVIEW_NAMES = Object.keys(HEALTH_PREVIEW_STATES);

export function HealthPreview({ state, theme }: { state: string; theme: ThemeName }) {
  const render = HEALTH_PREVIEW_STATES[state] ?? HEALTH_PREVIEW_STATES['s04-default']!;
  return (
    <ThemeProvider scheme={theme}>
      <View style={styles.fill}>{render()}</View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  today: { paddingHorizontal: layout.screenMargin, paddingVertical: space.lg, gap: space.xl },
  profile: { padding: space.lg },
});
