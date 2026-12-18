// Screens shared by "Change number" (P01) and "Recover your account" (P02): the new-number entry
// (S01 pattern), the confirm step, and "Can't change". Views only; the flows own the calls.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { Toast } from '../../design/components/Feedback/Toast';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { canContinueS01 } from '../signin/signinModel';
import { CountryPicker } from '../signin/CountryPicker';
import { countryName, countryShortName, dialCode } from '../signin/countries';
import type { Region } from '../signin/countries';
import { formatNational } from '../signin/phoneNumber';
import { BackBar, CautionNote, ErrorNote, Field, HeroIcon, InfoNote, Lead, LinkButton, SigninLayout, StepLabel, Title } from '../signin/SigninParts';

export type NumberStatus =
  | 'idle'
  | 'sending'
  | 'invalid'
  | 'sameNumber'
  | 'inUse'
  | 'noWhatsapp'
  | 'noInternet'
  | 'rateLimited'
  | 'countryUnsupported'
  | 'unavailable'
  | 'failed';

export interface NumberEntryProps {
  stepLabel?: string;
  /** The nav bar title beside the back circle (P01: "Change phone number"). */
  headerTitle?: string;
  title: string;
  lead: string;
  sameNumberText: string;
  region: Region;
  onRegionChange: (r: Region) => void;
  phone: string;
  onPhoneChange: (text: string) => void;
  status: NumberStatus;
  smsOffered?: boolean;
  sendingBy?: 'WHATSAPP' | 'SMS';
  /** The main button; "Send Code" unless the flow says otherwise (R2: Verify). */
  sendLabel?: string;
  onSend: () => void;
  onSendSms?: () => void;
  onBack: () => void;
  testID: string;
}

/** The new number: the S01 country field and its states, without the brand block or the Terms tick. */
export function NumberEntry(p: NumberEntryProps) {
  const { color: c } = useTheme();
  const [open, setOpen] = useState(false);
  const sending = p.status === 'sending';
  const showSms = p.status === 'noWhatsapp' && p.smsOffered === true;
  const enabled = canContinueS01(p.phone, true) && !sending && (p.status !== 'noWhatsapp' || showSms);
  const invalidText = p.region === 'IN' ? t('s01.invalid') : t('s01.invalidCountry', { country: countryShortName(p.region) });
  const error = p.status === 'invalid' ? invalidText : p.status === 'sameNumber' ? p.sameNumberText : p.status === 'inUse' ? t('cn.inUse') : null;
  const footer =
    showSms || (sending && p.sendingBy === 'SMS') ? (
      <PrimaryButton testID={`${p.testID}-send-sms`} label={sending ? t('s01.sendingSms') : t('s01.sendBySms')} onPress={() => p.onSendSms?.()} disabled={!enabled} />
    ) : (
      <PrimaryButton testID={`${p.testID}-send`} label={sending ? t('cn.sending') : (p.sendLabel ?? t('cn.sendNew'))} onPress={p.onSend} disabled={!enabled} />
    );
  return (
    <SigninLayout testID={p.testID} footer={footer}>
      <BackBar onBack={p.onBack} testID={`${p.testID}-back`} title={p.headerTitle} />
      <View style={styles.heading}>
        {p.stepLabel ? <StepLabel testID={`${p.testID}-step`}>{p.stepLabel}</StepLabel> : null}
        <Title align="left">{p.title}</Title>
        <Lead align="left">{p.lead}</Lead>
      </View>
      <GlassCard>
        <Field
          testID={`${p.testID}-number`}
          label={t('s01.numberLabel')}
          hideLabel
          value={formatNational(p.region, p.phone)}
          onChangeText={p.onPhoneChange}
          placeholder={t('s01.numberPlaceholder')}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          maxLength={16}
          editable={!sending}
          error={error}
          leading={
            <Pressable
              testID={`${p.testID}-country`}
              accessibilityRole="button"
              accessibilityLabel={t('s01.countryButton', { country: countryName(p.region), code: dialCode(p.region) })}
              onPress={() => !sending && setOpen(true)}
              style={[styles.cc, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}
            >
              <Text variant="bodyStrong" tabular style={{ color: c.text.primary }}>
                {dialCode(p.region)}
              </Text>
              <Icon name="chevron-down" size="sm" color={c.text.secondary} />
            </Pressable>
          }
        />
        {p.status === 'noWhatsapp' ? (
          <View style={styles.note}>
            <InfoNote testID={`${p.testID}-no-whatsapp`} title={t('s01.noWhatsappTitle')} body={showSms ? t('s01.noWhatsappSmsBody') : t('s01.noWhatsappBody')} />
          </View>
        ) : null}
        {p.status === 'noInternet' ? (
          <View style={styles.note}>
            <ErrorNote testID={`${p.testID}-no-internet`} body={t('s01.noInternet')} />
          </View>
        ) : null}
        {p.status === 'rateLimited' ? (
          <View style={styles.note}>
            <ErrorNote testID={`${p.testID}-rate-limited`} body={t('s01.rateLimited')} />
          </View>
        ) : null}
        {p.status === 'countryUnsupported' ? (
          <View style={styles.note}>
            <InfoNote testID={`${p.testID}-country-unsupported`} body={t('s01.countryUnsupported')} />
          </View>
        ) : null}
        {p.status === 'unavailable' ? (
          <View style={styles.note}>
            <InfoNote testID={`${p.testID}-unavailable`} body={t('cn.unavailable')} />
          </View>
        ) : null}
        {p.status === 'failed' ? (
          <View style={styles.note}>
            <ErrorNote testID={`${p.testID}-failed`} body={t('cn.failed')} />
          </View>
        ) : null}
      </GlassCard>
      <CountryPicker
        visible={open}
        selected={p.region}
        onClose={() => setOpen(false)}
        onSelect={(next) => {
          p.onRegionChange(next);
          setOpen(false);
        }}
      />
    </SigninLayout>
  );
}

export interface MoveConfirmProps {
  stepLabel?: string;
  /** The nav bar title beside the back circle (P01: "Change phone number"). */
  headerTitle?: string;
  title: string;
  body: string;
  note: string;
  /** P01: the From / To card, and an amber note in place of the sentence and the blue note. */
  fromTo?: { from: string; to: string };
  mainLabel: string;
  busyLabel: string;
  busy: boolean;
  error: string | null;
  toast: string | null;
  onMain: () => void;
  onCancel: () => void;
  onHideToast: () => void;
  testID: string;
}

/** C3 and R3: nothing changes until the main button. */
export function MoveConfirm(p: MoveConfirmProps) {
  const { color: c } = useTheme();
  return (
    <SigninLayout
      testID={p.testID}
      footer={
        <>
          <PrimaryButton testID={`${p.testID}-main`} label={p.busy ? p.busyLabel : p.mainLabel} onPress={p.onMain} disabled={p.busy} />
          <LinkButton testID={`${p.testID}-cancel`} label={t('cn.cancel')} onPress={p.onCancel} />
        </>
      }
    >
      {p.headerTitle ? <BackBar onBack={p.onCancel} testID={`${p.testID}-back`} title={p.headerTitle} /> : <HeroIcon name="shield-checkmark-outline" />}
      <View style={styles.heading}>
        {p.stepLabel ? <StepLabel testID={`${p.testID}-step`}>{p.stepLabel}</StepLabel> : null}
        <Title>{p.title}</Title>
        {p.fromTo ? null : <Lead>{p.body}</Lead>}
      </View>
      {p.fromTo ? (
        <GlassCard padding={0} testID={`${p.testID}-from-to`}>
          <FromToRow label={t('cn.from')} value={p.fromTo.from} />
          <View style={[styles.rule, { backgroundColor: c.bg.divider }]} />
          <FromToRow label={t('cn.to')} value={p.fromTo.to} />
        </GlassCard>
      ) : null}
      {p.fromTo ? <CautionNote testID={`${p.testID}-note`} body={`${t('cn.confirmOthers')} ${p.note}`} /> : <InfoNote testID={`${p.testID}-note`} body={p.note} />}
      {p.error ? <ErrorNote testID={`${p.testID}-error`} body={p.error} /> : null}
      <Toast testID={`${p.testID}-toast`} message={p.toast ?? ''} visible={p.toast !== null} onHide={p.onHideToast} />
    </SigninLayout>
  );
}

function FromToRow({ label, value }: { label: string; value: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.fromTo} accessible accessibilityLabel={`${label} ${value}`}>
      <Text variant="body" style={{ color: c.text.secondary }}>
        {label}
      </Text>
      <Text variant="bodyStrong" tabular style={{ color: c.text.primary }}>
        {value}
      </Text>
    </View>
  );
}

/** C1c: no current number and no recovery code, so the number can't change. */
export function CantChange({ onSupport, onBack, supportLine }: { onSupport: () => void; onBack: () => void; supportLine: string }) {
  const { color: c } = useTheme();
  return (
    <SigninLayout
      testID="cn-cant"
      footer={
        <>
          <PrimaryButton testID="cn-cant-support" label={t('cn.contactSupport')} icon="mail-outline" onPress={onSupport} />
          <LinkButton testID="cn-cant-back" label={t('cn.backToProfile')} onPress={onBack} />
        </>
      }
    >
      <HeroIcon name="lock-closed-outline" />
      <View style={styles.center}>
        <Title>{t('cn.cantTitle')}</Title>
        <Lead>{t('cn.cantBody')}</Lead>
      </View>
      <InfoNote testID="cn-cant-reassure" body={t('cn.cantReassure')} />
      <Text variant="caption" align="center" style={{ color: c.text.secondary }} testID="cn-cant-support-line">
        {supportLine}
      </Text>
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: space.xs },
  center: { gap: space.xs },
  fromTo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, minHeight: 52 },
  rule: { height: StyleSheet.hairlineWidth * 2 },
  cc: { minWidth: 84, height: 52, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.sm, flexDirection: 'row', gap: space.xs, alignItems: 'center', justifyContent: 'center' },
  note: { marginTop: space.md },
});
