// S03 Create Your Account (LOCKED 2026-11-16; screens.md). A view: the flow container owns
// the form, the status and the PUT /auth/account call. Continue stays tappable: a tap with something missing sends
// nothing and points at it (T01-09).
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { GlassCard, PrimaryButton, WheelColumn } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import { validateS03 } from './signinModel';
import { maskMobile } from './phoneNumber';
import type { Region } from './countries';
import { genderFromChoice, genderToChoice, isOtherGender, otherGenderFor, OTHER_CHOICE, type GenderChoice, type S03Field, type S03Form } from './signinModel';
import { CheckRow, ErrorNote, Field, FieldError, FieldLabel, Lead, LinkedSentence, SigninLayout, StepBar, Title } from './SigninParts';
import { LegalPrivacySheet } from '../legal/LegalPrivacyView';

export type S03Status = 'idle' | 'saving' | 'saveFailed' | 'updateApp';

export interface S03Props {
  /** The verified number's country (+91 when not given). */
  region?: Region;
  phone: string;
  form: S03Form;
  onChange: (next: S03Form) => void;
  /** Errors appear once the user has tried Continue. */
  showErrors: boolean;
  status: S03Status;
  onContinue: () => void;
  today: { year: number; month: number; day: number };
  /** Open the date-of-birth wheel at once (A04 "Check Date of Birth"). */
  dobOpen?: boolean;
  onDobOpenChange?: (open: boolean) => void;
}

const GENDERS: { value: GenderChoice; label: StringKey }[] = [
  { value: 'MALE', label: 's03.genderMale' },
  { value: 'FEMALE', label: 's03.genderFemale' },
  { value: OTHER_CHOICE, label: 's03.genderOther' },
  { value: 'PREFER_NOT_TO_SAY', label: 's03.genderNone' },
];

/** How each field is named in the "Still needed" line by the button, in screen order. */
const MISSING: Record<S03Field, StringKey> = {
  fullName: 's03.fullName',
  dateOfBirth: 's03.dob',
  gender: 's03.gender',
  email: 's03.email',
  healthDataConsent: 's03.missingConsent',
};

const pad2 = (n: number) => String(n).padStart(2, '0');

function daysIn(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** DD / MM / YYYY on three wheels; nothing after today (S03: no future dates). */
export function DobWheel({
  value,
  today,
  onChange,
}: {
  value: { year: number; month: number; day: number };
  today: { year: number; month: number; day: number };
  onChange: (v: { year: number; month: number; day: number }) => void;
}) {
  const years = Array.from({ length: today.year - 1900 + 1 }, (_, i) => today.year - i);
  const months = Array.from({ length: value.year === today.year ? today.month : 12 }, (_, i) => i + 1);
  const maxDay = value.year === today.year && value.month === today.month ? today.day : daysIn(value.year, value.month);
  const days = Array.from({ length: maxDay }, (_, i) => i + 1);
  const set = (next: { year: number; month: number; day: number }) => {
    const month = next.year === today.year ? Math.min(next.month, today.month) : next.month;
    const limit = next.year === today.year && month === today.month ? today.day : daysIn(next.year, month);
    onChange({ year: next.year, month, day: Math.min(next.day, limit) });
  };
  return (
    <View style={styles.wheel}>
      <WheelColumn items={days} selected={value.day} label={t('s03.day')} render={pad2} onSelect={(day) => set({ ...value, day })} testID="s03-dob-day" />
      <WheelColumn items={months} selected={value.month} label={t('s03.month')} render={(m: number) => t(`s03.month.${m}` as StringKey)} onSelect={(month) => set({ ...value, month })} wide testID="s03-dob-month" />
      <WheelColumn items={years} selected={value.year} label={t('s03.year')} render={String} onSelect={(year) => set({ ...value, year })} testID="s03-dob-year" />
    </View>
  );
}

export function S03CreateAccount({ region = 'IN', phone, form, onChange, showErrors, status, onContinue, today, dobOpen, onDobOpenChange }: S03Props) {
  const { color: c } = useTheme();
  const [localDobOpen, setLocalDobOpen] = useState(false);
  const open = dobOpen ?? localDobOpen;
  const setOpen = onDobOpenChange ?? setLocalDobOpen;
  const [legalOpen, setLegalOpen] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<S03Field, boolean>>>({});
  const touch = (f: S03Field) => setTouched((cur) => (cur[f] ? cur : { ...cur, [f]: true }));
  const [draftDob, setDraftDob] = useState(form.dateOfBirth ?? { year: today.year - 30, month: 1, day: 1 });
  // A field's message appears once it has been touched (name and email when
  // the person leaves them, date of birth after the wheel), or for everything after a Continue (showErrors).
  const allErrors = validateS03(form, today);
  const errors: Partial<Record<S03Field, StringKey>> = {};
  for (const f of Object.keys(allErrors) as S03Field[]) if (showErrors || touched[f]) errors[f] = allErrors[f];
  const missing = (Object.keys(MISSING) as S03Field[]).filter((f) => allErrors[f]).map((f) => t(MISSING[f]));
  const err = (f: S03Field) => (errors[f] ? t(errors[f]!) : null);
  const saving = status === 'saving';
  const dob = form.dateOfBirth;

  return (
    <SigninLayout
      testID="s03"
      footer={
        <>
          {showErrors && missing.length > 0 ? <FieldError testID="s03-missing" message={t('s03.stillNeeded', { fields: missing.join(', ') })} /> : null}
          <PrimaryButton
            testID="s03-continue"
            label={saving ? t('s03.saving') : t('s03.continue')}
            onPress={onContinue}
            disabled={saving}
          />
        </>
      }
    >
      <StepBar step={1} of={2} testID="s03-step" />
      <View style={styles.heading}>
        <Title align="left">{t('s03.title')}</Title>
        <Lead align="left">{t('s03.lead')}</Lead>
      </View>
      {/* An email account has no number to show (T01-23). */}
      {phone ? (
        <View style={[styles.pill, { backgroundColor: c.bg.glass, borderColor: c.bg.glassHairline }]} testID="s03-phone" accessible accessibilityLabel={`${maskMobile(region, phone)}, ${t('s03.verified')}`}>
          <Icon name="phone-portrait-outline" size="sm" color={c.text.primary} />
          <Text variant="chip" tabular style={{ color: c.text.primary }}>
            {maskMobile(region, phone)}
          </Text>
          <View style={[styles.verifiedChip, { backgroundColor: c.dose.taken.bg }]}>
            <Icon name="checkmark" size="sm" color={c.dose.taken.fg} />
            <Text variant="chip" style={{ color: c.dose.taken.fg }}>
              {t('s03.verified')}
            </Text>
          </View>
        </View>
      ) : null}

      <GlassCard style={styles.form}>
        <Field
          testID="s03-name"
          label={t('s03.fullName')}
          value={form.fullName}
          placeholder={t('s03.namePlaceholder')}
          onBlur={() => touch('fullName')}
          onChangeText={(fullName) => onChange({ ...form, fullName })}
          autoComplete="name"
          textContentType="name"
          maxLength={100}
          error={err('fullName')}
        />

        <View style={styles.group}>
          <FieldLabel label={t('s03.dob')} />
          <Pressable
            testID="s03-dob"
            accessibilityRole="button"
            accessibilityLabel={t('s03.dob')}
            accessibilityValue={{ text: dob ? `${pad2(dob.day)} / ${pad2(dob.month)} / ${dob.year}` : t('s03.dobPlaceholder') }}
            onPress={() => {
              setDraftDob(form.dateOfBirth ?? { year: today.year - 30, month: 1, day: 1 });
              setOpen(true);
            }}
            style={[styles.dob, { backgroundColor: c.bg.surface, borderColor: err('dateOfBirth') ? c.text.error : c.bg.divider }]}
          >
            <Text variant="body" tabular style={{ color: dob ? c.text.primary : c.text.tertiary }}>
              {dob ? `${pad2(dob.day)} / ${pad2(dob.month)} / ${dob.year}` : t('s03.dobPlaceholder')}
            </Text>
            <Icon name="calendar-outline" size="md" color={c.text.secondary} />
          </Pressable>
          {err('dateOfBirth') ? (
            <FieldError message={err('dateOfBirth')!} testID="s03-dob-error" />
          ) : null}
        </View>

        <View style={styles.group}>
          <FieldLabel label={t('s03.gender')} />
          <ChipGroup
            testID="s03-gender"
            variant="button"
            columns={2}
            options={GENDERS.map((g) => ({ value: g.value, label: t(g.label) }))}
            selected={form.gender ? [genderToChoice(form.gender)!] : []}
            onChange={(next) => onChange({ ...form, gender: genderFromChoice(next[0], form.genderSelfDescription) })}
          />
          {err('gender') ? (
            <FieldError message={err('gender')!} testID="s03-gender-error" />
          ) : null}
          {isOtherGender(form.gender) ? (
            <View>
              <Field
                testID="s03-self"
                label={t('s03.selfDescribe')}
                hideLabel
                value={form.genderSelfDescription}
                onChangeText={(genderSelfDescription) => onChange({ ...form, genderSelfDescription, gender: otherGenderFor(genderSelfDescription) })}
                maxLength={60}
              />
              <Text variant="caption" style={{ color: c.text.tertiary }} testID="s03-self-hint">{t('s03.selfDescribeHint')}</Text>
            </View>
          ) : null}
        </View>

        <Field
          testID="s03-email"
          label={t('s03.email')}
          labelHint={t('s03.optional')}
          placeholder={t('s03.emailPlaceholder')}
          onBlur={() => touch('email')}
          value={form.email}
          onChangeText={(email) => onChange({ ...form, email })}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          error={err('email')}
        />
      </GlassCard>

      <View>
        <CheckRow
          testID="s03-consent"
          checked={form.healthDataConsent}
          onToggle={() => onChange({ ...form, healthDataConsent: !form.healthDataConsent })}
          label={t('s03.consent')}
        >
          <LinkedSentence parts={[t('s03.consent'), { testID: 's03-learn-more', label: t('s03.learnMore'), onPress: () => setLegalOpen(true) }]} />
        </CheckRow>
        {err('healthDataConsent') ? (
          <FieldError message={err('healthDataConsent')!} testID="s03-consent-error" />
        ) : null}
      </View>

      {status === 'saveFailed' ? <ErrorNote testID="s03-save-failed" body={t('s03.saveFailed')} /> : null}
      {status === 'updateApp' ? <ErrorNote testID="s03-update-app" body={t('notice.updateApp')} /> : null}

      <LegalPrivacySheet visible={legalOpen} initialDocumentId="health-data-consent" onClose={() => setLegalOpen(false)} />
      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={t('s03.dob')}
        confirm={{
          label: t('s03.dobDone'),
          onPress: () => {
            onChange({ ...form, dateOfBirth: draftDob });
            touch('dateOfBirth');
            setOpen(false);
          },
        }}
        testID="s03-dob-sheet"
      >
        <DobWheel value={draftDob} today={today} onChange={setDraftDob} />
      </BottomSheet>
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: space.xs },
  pill: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: space.sm, borderRadius: radius.full, borderWidth: 1, paddingHorizontal: space.md, paddingVertical: space.xs },
  verifiedChip: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: radius.full, paddingHorizontal: space.sm, paddingVertical: 2 },
  form: { gap: space.lg },
  group: { gap: space.sm },
  dob: { minHeight: 52, paddingVertical: space.xs, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wheel: { flexDirection: 'row', justifyContent: 'center', gap: space.sm, paddingVertical: space.md },
});
