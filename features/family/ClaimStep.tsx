// Turning 18, the young adult's side (brief step 8). Shown after OTP sign-in when the server says `claimAvailable`:
// date of birth plus the handover code the guardian read out. The claim returns NEW tokens, which the caller hands to
// the auth service; the session resets to the person's own profile. Wrong details never say which half was wrong
// ("Those details do not match", 3 tries); during a cooling-off the time it ends is shown.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { space } from '../../design/tokens';
import { t } from '../../design/strings';
import type { ClaimResult } from '../../services/family/family-types';
import { ErrorNote, Field, HeroIcon, LinkButton, SigninLayout, Title, Lead } from '../signin/SigninParts';
import { useFamilyApi } from './FamilyApiContext';
import { DobPicker, todayParts } from './FamilyForms';
import { HANDOVER_CODE_LENGTH, claimOutcome, claimOutcomeText, cleanHandoverCode, isoDate, type DateParts } from './familyModel';

export function ClaimStep({ onClaimed, onSkip, now = Date.now, prefill }: { onClaimed: (r: ClaimResult) => void | Promise<void>; onSkip: () => void; now?: () => number; /** Tests and the preview: fill the form and send it once. */ prefill?: { dob: DateParts; code: string } }) {
  const api = useFamilyApi();
  const today = todayParts(now());
  const [dob, setDob] = useState<DateParts | null>(prefill?.dob ?? null);
  const [code, setCode] = useState(prefill?.code ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [exists, setExists] = useState(false);
  const ready = dob !== null && code.length === HANDOVER_CODE_LENGTH;

  const submit = async () => {
    if (!dob || !ready || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const r = await api.claim(isoDate(dob), code);
      await onClaimed(r);
    } catch (e) {
      const o = claimOutcome(e);
      setProblem(claimOutcomeText(o));
      // Cancelled or no handover: nothing more to try here. Wrong details keep the form so the digit can be fixed.
      setLocked(o.kind === 'cancelled' || o.kind === 'none' || o.kind === 'exists' || o.kind === 'expired' || o.kind === 'guardianPhone');
      if (o.kind === 'exists') setExists(true);
      if (o.kind === 'wrong') setCode('');
    } finally {
      setBusy(false);
    }
  };

  const sent = useRef(false);
  useEffect(() => {
    if (prefill && !sent.current) {
      sent.current = true;
      void submit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PR-06 "hasacct": this number already has its own account, so the old record cannot be taken over yet.
  if (exists) {
    return (
      <SigninLayout testID="claim-exists" footer={<PrimaryButton testID="claim-exists-ok" label={t('fam.noticeDismiss')} onPress={onSkip} />}>
        <HeroIcon name="information-circle-outline" />
        <Title>{t('fam.claim.existsTitle')}</Title>
        <Lead>{t('fam.claim.existsBody')}</Lead>
      </SigninLayout>
    );
  }

  return (
    <SigninLayout
      testID="claim-step"
      footer={
        <>
          <PrimaryButton testID="claim-submit" label={busy ? t('fam.claim.working') : t('fam.claim.submit')} onPress={() => void submit()} disabled={!ready || busy || locked} />
          <LinkButton testID="claim-skip" tone="secondary" label={t('fam.claim.skip')} onPress={onSkip} />
        </>
      }
    >
      <HeroIcon name="key-outline" />
      <Title>{t('fam.claim.title')}</Title>
      <Lead>{t('fam.claim.sub')}</Lead>
      <GlassCard style={styles.form}>
        <DobPicker testID="claim-dob" label={t('fam.claim.dob')} value={dob} onChange={setDob} today={today} startYearsAgo={18} />
        <Field
          testID="claim-code"
          label={t('fam.claim.code')}
          labelHint={t('fam.claim.codeHelp')}
          value={code}
          onChangeText={(v) => setCode(cleanHandoverCode(v))}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
        />
      </GlassCard>
      {problem ? <ErrorNote body={problem} testID="claim-problem" /> : null}
    </SigninLayout>
  );
}

const styles = StyleSheet.create({ form: { gap: space.lg } });
