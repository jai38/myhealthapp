// Personal details (PR-01 §8, Phase 10 T9): full name, date of birth, gender (the S03 chips exactly), optional
// email, Save. The phone number is not here (P01 only). Views only: the container owns the form and the call.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import { DobWheel } from '../signin/S03CreateAccount';
import { ErrorNote, Field, InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, LoadingBlock } from '../profile/ProfileParts';
import type { Gender } from '../signin/signinModel';
import { nameChanged, validatePersonal, type PersonalForm, type Ymd } from './personalModel';

export type PersonalLoad = 'loading' | 'ready' | 'failed';
export type PersonalWork = 'idle' | 'saving' | 'failed' | 'offline';

export interface PersonalDetailsViewProps {
  load: PersonalLoad;
  form: PersonalForm;
  /** What is saved on the server: the name note shows only when the name differs from it. */
  saved: PersonalForm;
  onChange: (next: PersonalForm) => void;
  today: Ymd;
  /** Errors appear once the person has tried Save. */
  showErrors: boolean;
  work: PersonalWork;
  /** The date of birth is under 18: the message and Contact Support. Nothing was saved. */
  under18: boolean;
  /** A save was refused because the details changed on another device (D15, ED-01 §7). */
  changedElsewhere: boolean;
  /** "Refresh and lose your changes?" is open. */
  refreshOpen: boolean;
  onSave: () => void;
  onRetry: () => void;
  onBack: () => void;
  onContactSupport: () => void;
  onRefresh: () => void;
  onRefreshConfirm: () => void;
  onKeepEditing: () => void;
  /** Open the date wheel at once (tests and the dev preview). */
  dobOpen?: boolean;
}

const GENDERS: { value: Gender; label: StringKey }[] = [
  { value: 'MALE', label: 'personal.genderMale' },
  { value: 'FEMALE', label: 'personal.genderFemale' },
  { value: 'OTHER', label: 'personal.genderOther' },
  { value: 'SELF_DESCRIBE', label: 'personal.genderSelfDescribe' },
  { value: 'PREFER_NOT_TO_SAY', label: 'personal.genderPreferNot' },
];

const pad2 = (n: number) => String(n).padStart(2, '0');

export function PersonalDetailsView(p: PersonalDetailsViewProps) {
  const { color: c } = useTheme();
  const [localOpen, setLocalOpen] = useState(false);
  const open = p.dobOpen ?? localOpen;
  const [draftDob, setDraftDob] = useState<Ymd>(p.form.dateOfBirth ?? { year: p.today.year - 30, month: 1, day: 1 });
  const errors = p.showErrors ? validatePersonal(p.form, p.today) : {};
  const err = (f: keyof typeof errors) => (errors[f] ? t(errors[f]!) : null);
  const saving = p.work === 'saving';
  const dob = p.form.dateOfBirth;
  const dobText = dob ? `${pad2(dob.day)} / ${pad2(dob.month)} / ${dob.year}` : t('personal.dobFormat');

  return (
    <DetailLayout
      title={t('personal.title')}
      onBack={p.onBack}
      testID="personal"
      footer={
        p.load === 'ready' ? (
          <PrimaryButton testID="personal-save" label={saving ? t('personal.saving') : t('personal.save')} onPress={p.onSave} disabled={saving} />
        ) : undefined
      }
    >
      {p.load === 'loading' ? <LoadingBlock testID="personal-loading" /> : null}
      {p.load === 'failed' ? (
        <View style={styles.stack}>
          <ErrorNote testID="personal-load-failed" body={t('personal.loadFailed')} />
          <LinkButton testID="personal-retry" label={t('personal.tryAgain')} onPress={p.onRetry} />
        </View>
      ) : null}

      {p.load === 'ready' ? (
        <>
          {p.changedElsewhere ? (
            <View style={styles.stack} testID="personal-changed">
              <InfoNote title={t('edge.changedElsewhere')} body={t('personal.changedBody')} />
              <LinkButton testID="personal-refresh" label={t('edge.refresh')} onPress={p.onRefresh} />
            </View>
          ) : null}

          <GlassCard style={styles.form}>
            <View style={styles.group}>
              <Field
                testID="personal-name"
                label={t('personal.fullName')}
                value={p.form.fullName}
                onChangeText={(fullName) => p.onChange({ ...p.form, fullName })}
                autoComplete="name"
                textContentType="name"
                maxLength={100}
                error={err('fullName')}
              />
              {nameChanged(p.form, p.saved) ? (
                <Text variant="caption" style={{ color: c.text.secondary }} testID="personal-name-note">
                  {t('personal.nameChangeNote')}
                </Text>
              ) : null}
            </View>

            <View style={styles.group}>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('personal.dateOfBirth')}
              </Text>
              <Pressable
                testID="personal-dob"
                accessibilityRole="button"
                accessibilityLabel={t('personal.dateOfBirth')}
                accessibilityValue={{ text: dobText }}
                onPress={() => {
                  setDraftDob(p.form.dateOfBirth ?? { year: p.today.year - 30, month: 1, day: 1 });
                  setLocalOpen(true);
                }}
                style={[styles.dob, { backgroundColor: c.bg.surface, borderColor: err('dateOfBirth') ? c.text.error : c.bg.divider }]}
              >
                <Text variant="body" tabular style={{ color: dob ? c.text.primary : c.text.tertiary }}>
                  {dobText}
                </Text>
                <Icon name="calendar-outline" size="md" color={c.text.secondary} />
              </Pressable>
              {err('dateOfBirth') ? (
                <Text variant="caption" style={{ color: c.text.error }} testID="personal-dob-error">
                  {err('dateOfBirth')}
                </Text>
              ) : null}
              {p.under18 ? (
                <View style={styles.stack} testID="personal-under18">
                  <ErrorNote body={t('personal.under18')} />
                  <LinkButton testID="personal-contact-support" label={t('personal.contactSupport')} onPress={p.onContactSupport} />
                </View>
              ) : null}
            </View>

            <View style={styles.group}>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('personal.gender')}
              </Text>
              <ChipGroup
                testID="personal-gender"
                options={GENDERS.map((g) => ({ value: g.value, label: t(g.label) }))}
                selected={p.form.gender ? [p.form.gender] : []}
                onChange={(next) => p.onChange({ ...p.form, gender: (next[0] as Gender | undefined) ?? null })}
              />
              {err('gender') ? (
                <Text variant="caption" style={{ color: c.text.error }} testID="personal-gender-error">
                  {err('gender')}
                </Text>
              ) : null}
              {p.form.gender === 'SELF_DESCRIBE' ? (
                <Field
                  testID="personal-self"
                  label={t('personal.selfDescribe')}
                  value={p.form.genderSelfDescription}
                  onChangeText={(genderSelfDescription) => p.onChange({ ...p.form, genderSelfDescription })}
                  maxLength={60}
                  error={err('genderSelfDescription')}
                />
              ) : null}
            </View>

            <View style={styles.group}>
              <Field
                testID="personal-email"
                label={t('personal.email')}
                value={p.form.email}
                onChangeText={(email) => p.onChange({ ...p.form, email })}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                error={err('email')}
              />
              <Text variant="caption" style={{ color: c.text.secondary }} testID="personal-email-help">
                {t('personal.emailHelp')}
              </Text>
            </View>
          </GlassCard>

          {p.work === 'failed' ? <ErrorNote testID="personal-save-failed" body={t('personal.saveFailed')} /> : null}
          {p.work === 'offline' ? <ErrorNote testID="personal-offline" body={t('personal.offline')} /> : null}
        </>
      ) : null}

      <BottomSheet
        visible={open}
        onClose={() => setLocalOpen(false)}
        title={t('personal.dateOfBirth')}
        confirm={{
          label: t('personal.done'),
          onPress: () => {
            p.onChange({ ...p.form, dateOfBirth: draftDob });
            setLocalOpen(false);
          },
        }}
        testID="personal-dob-sheet"
      >
        <DobWheel value={draftDob} today={p.today} onChange={setDraftDob} />
      </BottomSheet>

      <BottomSheet visible={p.refreshOpen} onClose={p.onKeepEditing} title={t('edge.refreshLoseTitle')} testID="personal-refresh-sheet">
        <View style={styles.stack}>
          <PrimaryButton testID="personal-refresh-confirm" label={t('edge.refresh')} onPress={p.onRefreshConfirm} />
          <LinkButton testID="personal-keep-editing" label={t('edge.keepEditing')} onPress={p.onKeepEditing} tone="secondary" />
        </View>
      </BottomSheet>
    </DetailLayout>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.xs },
  form: { gap: space.lg },
  group: { gap: space.sm },
  dob: { height: 52, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
