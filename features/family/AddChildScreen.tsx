// PR-06 Screen G "Add a child": one page of questions (name, date of birth, gender, how you are related, the parental
// consent statement with its tick), then a code sent to YOUR own number ("Confirm it's you"; the profile is created after it). The date of birth must be under 18.
// A child has no login; you manage the profile until they turn 18.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { getInstallId } from '../../services/auth/install-id';
import { genderFromChoice, genderToChoice, isOtherGender, OTHER_CHOICE, otherGenderFor } from '../signin/signinModel';
import { CheckRow, ErrorNote, Field, FieldError, FieldLabel, HeroIcon } from '../signin/SigninParts';
import { ConsentCodeStep } from './ConsentCodeStep';
import { useFamilyApi, useLoad } from './FamilyApiContext';
import { authService } from '../../services/auth/auth-service';
import { maskPhone } from '../profile/profileModel';
import { FamilyScreen } from './FamilyParts';
import { DobPicker, todayParts } from './FamilyForms';
import type { FamilyNav } from './familyNav';
import { FAMILY_NOTICE_VERSION, errorCode, familyErrorText, isChildDob, isoDate, type DateParts } from './familyModel';
import { useCurrentProfile } from './CurrentProfileProvider';

type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'SELF_DESCRIBE' | 'PREFER_NOT_TO_SAY';

export interface ChildForm {
  fullName: string;
  dateOfBirth: DateParts | null;
  gender: Gender | null;
  genderSelfDescription: string;
  declared: boolean;
  /** PARENT or LEGAL_GUARDIAN; nothing preselected. Sent only when the server stores it (TODO(B3)). */
  relation: 'PARENT' | 'LEGAL_GUARDIAN' | null;
}
export const EMPTY_CHILD: ChildForm = { fullName: '', dateOfBirth: null, gender: null, genderSelfDescription: '', declared: false, relation: null };

export type ChildField = 'fullName' | 'dateOfBirth' | 'gender' | 'genderSelfDescription' | 'relation';

/** What is wrong with step 1, by field. Empty when it can go on. */
export function childDetailErrors(f: ChildForm, today: DateParts): Partial<Record<ChildField, string>> {
  const e: Partial<Record<ChildField, string>> = {};
  if (f.fullName.trim() === '') e.fullName = t('fam.child.errName');
  if (!isChildDob(f.dateOfBirth, today)) e.dateOfBirth = t('fam.child.errDob');
  if (f.gender === null) e.gender = t('fam.child.errGender');
  else if (f.gender === 'SELF_DESCRIBE' && f.genderSelfDescription.trim() === '') e.genderSelfDescription = t('fam.child.errSelf');
  if (f.relation === null) e.relation = t('fam.child.errRelation');
  return e;
}

const GENDERS = [
  { value: 'MALE', label: t('fam.child.genderMale') },
  { value: 'FEMALE', label: t('fam.child.genderFemale') },
  { value: OTHER_CHOICE, label: t('fam.child.genderOther') },
  { value: 'PREFER_NOT_TO_SAY', label: t('fam.child.genderNone') },
];

export function AddChildScreen({ nav, now = Date.now, installId = getInstallId, start }: { nav: FamilyNav; now?: () => number; installId?: () => Promise<string>; /** Tests and the preview: open on a later step with the form filled. */ start?: { step: 1 | 2 | 3; form: ChildForm } }) {
  const { color: c } = useTheme();
  const api = useFamilyApi();
  const { refreshManaged } = useCurrentProfile();
  const today = todayParts(now());
  // Step 1 is the questions, step 2 the code (an older caller's step 3 is the code too).
  const [step, setStep] = useState<1 | 2>(start?.step && start.step >= 2 ? 2 : 1);
  const features = useLoad(async () => (await api.listManaged().catch(() => null))?.features);
  const relationAsked = features.state.status === 'ready' && features.state.data?.labels === true;
  const [form, setForm] = useState<ChildForm>(start?.form ?? EMPTY_CHILD);
  const [shown, setShown] = useState(false);
  const [created, setCreated] = useState<{ profileId: string; name: string } | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const errors = childDetailErrors(form, today);
  if (!relationAsked) delete errors.relation;
  const detailsOk = Object.keys(errors).length === 0 && form.declared;
  const err = (f: ChildField) => (shown ? (errors[f] ?? null) : null);

  if (created) {
    return (
      <FamilyScreen
        testID="add-child-done"
        title={t('fam.child.createdTitle', { name: created.name })}
        lead={t('fam.child.createdSub')}
        onBack={nav.toManage}
        footer={<PrimaryButton testID="add-child-open" label={t('fam.done')} onPress={() => nav.toLink(created.profileId)} />}
      >
        <HeroIcon name="checkmark-circle" tone="teal" />
      </FamilyScreen>
    );
  }

  const submit = async (requestId: string, code: string) => {
    const dob = form.dateOfBirth;
    if (!dob) return;
    setFatal(null);
    try {
      const res = await api.createChild({
        fullName: form.fullName.trim(),
        dateOfBirth: isoDate(dob),
        gender: form.gender ?? 'PREFER_NOT_TO_SAY',
        ...(form.gender === 'SELF_DESCRIBE' ? { genderSelfDescription: form.genderSelfDescription.trim() } : {}),
        guardianDeclaration: true,
        ...(relationAsked && form.relation ? { guardianRelationship: form.relation } : {}),
        noticeVersion: FAMILY_NOTICE_VERSION,
        requestId,
        code,
      });
      void refreshManaged();
      setCreated({ profileId: res.profileId, name: res.name });
    } catch (e) {
      // A wrong or expired code stays on this step (the step shows it); anything else is said here and nothing is kept.
      const code2 = errorCode(e);
      if (code2 === 'WRONG_CODE' || code2 === 'CODE_EXPIRED' || code2 === 'LOCKED') throw e;
      setFatal(code2 === 'NOT_FOUND' ? t('fam.child.switchOff') : familyErrorText(e));
      setStep(1);
    }
  };

  const first = form.fullName.trim().split(/\s+/)[0] || t('fam.child.theirName');
  return (
    <FamilyScreen
      testID="add-child"
      title={step === 1 ? t('fam.child.title') : t('fam.child.stepCode')}
      onBack={step === 1 ? nav.back : () => setStep(1)}
      footer={
        step === 1 ? (
          <PrimaryButton
            testID="add-child-next"
            label={t('fam.child.create')}
            onPress={() => {
              setShown(true);
              if (detailsOk) setStep(2);
            }}
            disabled={!form.declared}
          />
        ) : undefined
      }
    >
      {fatal ? <ErrorNote body={fatal} testID="add-child-error" /> : null}

      {step === 1 ? (
        <View style={styles.form}>
          <Field testID="child-name" label={t('fam.child.name')} value={form.fullName} onChangeText={(fullName) => setForm({ ...form, fullName })} error={err('fullName')} autoCapitalize="words" />
          <DobPicker testID="child-dob" label={t('fam.child.dob')} value={form.dateOfBirth} onChange={(dateOfBirth) => setForm({ ...form, dateOfBirth })} today={today} error={err('dateOfBirth')} />
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('fam.child.dobHelp')}
          </Text>
          <View style={styles.stack}>
            <FieldLabel label={t('fam.child.gender')} />
            <ChipGroup
              testID="child-gender"
              variant="button"
              columns={2}
              options={GENDERS}
              selected={form.gender ? [genderToChoice(form.gender)!] : []}
              onChange={(next) => setForm({ ...form, gender: genderFromChoice(next[0], form.genderSelfDescription) as Gender | null })}
            />
            {err('gender') ? <FieldError message={err('gender')!} testID="child-gender-error" /> : null}
            {isOtherGender(form.gender) ? (
              <Field
                testID="child-self"
                label={t('fam.child.genderSelf')}
                labelHint={t('s03.optional')}
                value={form.genderSelfDescription}
                onChangeText={(genderSelfDescription) => setForm({ ...form, genderSelfDescription, gender: otherGenderFor(genderSelfDescription) as Gender })}
                error={err('genderSelfDescription')}
              />
            ) : null}
          </View>
          {relationAsked ? (
            <View style={styles.stack}>
              <FieldLabel label={t('fam.child.relation')} />
              <ChipGroup
                testID="child-relation"
                variant="button"
                options={[{ value: 'PARENT', label: t('fam.child.parent') }, { value: 'LEGAL_GUARDIAN', label: t('fam.child.legalGuardian') }]}
                selected={form.relation ? [form.relation] : []}
                onChange={(next) => setForm({ ...form, relation: (next[next.length - 1] as ChildForm['relation']) ?? null })}
              />
              {err('relation') ? <FieldError message={err('relation')!} testID="child-relation-error" /> : null}
            </View>
          ) : null}
          <View style={styles.stack}>
            <FieldLabel label={t('fam.child.consentTitle')} />
            <GlassCard testID="child-consent-box">
              <Text variant="body" style={{ color: c.text.secondary }}>
                {t('fam.child.consentPlaceholder')}
              </Text>
            </GlassCard>
            <CheckRow testID="child-declaration" large checked={form.declared} onToggle={() => setForm({ ...form, declared: !form.declared })} label={t('fam.child.declaration', { name: first })} />
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('fam.child.declarationNote')}
            </Text>
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <ConsentCodeStep
          testID="child-code"
          confirmLabel={t('fam.child.create')}
          phoneMasked={maskPhone(authService.getSession()?.phone) ?? undefined}
          note={t('fam.child.codeNote', { name: first })}
          send={async (channel) => (channel ? api.childConsentCode(await installId(), channel) : api.childConsentCode(await installId()))}
          onConfirm={submit}
        />
      ) : null}
    </FamilyScreen>
  );
}

const styles = StyleSheet.create({ stack: { gap: space.xs }, form: { gap: space.lg } });
