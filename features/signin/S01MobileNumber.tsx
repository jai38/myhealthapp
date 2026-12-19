// S01 Mobile Number (LOCKED 2026-11-16, WhatsApp update LOCKED 2026-11-21; screens.md).
// A view: the flow container owns the number, the box and the status.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { SUPPORT_EMAIL } from '../../services/config/support';
import { canContinueS01 } from './signinModel';
import { CountryPicker } from './CountryPicker';
import { countryName, countryShortName, dialCode } from './countries';
import type { Region } from './countries';
import { formatNational } from './phoneNumber';
import { BrandBlock, CheckRow, ErrorNote, Field, InfoNote, InlineLink, Lead, LinkButton, SigninLayout } from './SigninParts';
import { S01Illustration, useKeyboardOpen } from './S01Illustration';
import { LegalPrivacySheet } from '../legal/LegalPrivacyView';
import type { LegalDocumentId } from '../legal/LegalPrivacyView';

export type S01Status = 'idle' | 'sending' | 'invalid' | 'noInternet' | 'rateLimited' | 'unavailable' | 'countryUnsupported' | 'noWhatsapp' | 'failed';

export interface S01Props {
  /** The country of the number (+91 India unless the user, or the phone's region, says otherwise). */
  region: Region;
  onRegionChange: (region: Region) => void;
  /** Digits only. */
  phone: string;
  onPhoneChange: (text: string) => void;
  termsAccepted: boolean;
  onToggleTerms: () => void;
  status: S01Status;
  /** WhatsApp has been tried for this number and the server says SMS may be offered. */
  smsOffered?: boolean;
  /** Which channel the spinner is for: "Sending code…" or "Sending code by SMS…". */
  sendingBy?: 'WHATSAPP' | 'SMS';
  onContinue: () => void;
  onSendSms?: () => void;
  /** A01: ask the server again (the outage note's Check Again). */
  onCheckAgain?: () => void;
  onContactSupport?: () => void;
  /** Control the country sheet from outside (the dev preview opens it). */
  pickerOpen?: boolean;
  onPickerOpenChange?: (open: boolean) => void;
  pickerQuery?: string;
  /** Open the Terms or the Privacy Policy at once (the dev preview shows the sheet). */
  legalDoc?: LegalDocumentId | null;
  /** The "You've been signed out" note (ED-01 §4), at the top. */
  notice?: React.ReactNode;
}

export function S01MobileNumber({
  region,
  onRegionChange,
  phone,
  onPhoneChange,
  termsAccepted,
  onToggleTerms,
  status,
  smsOffered = false,
  sendingBy = 'WHATSAPP',
  onContinue,
  onSendSms,
  onCheckAgain,
  onContactSupport,
  pickerOpen,
  onPickerOpenChange,
  pickerQuery,
  legalDoc,
  notice,
}: S01Props) {
  const { color: c } = useTheme();
  const [localOpen, setLocalOpen] = useState(false);
  const [legal, setLegal] = useState<LegalDocumentId | null>(legalDoc ?? null);
  const keyboardOpen = useKeyboardOpen();
  const open = pickerOpen ?? localOpen;
  const setOpen = onPickerOpenChange ?? setLocalOpen;
  const sending = status === 'sending';
  const outage = status === 'unavailable';
  const showSms = (status === 'noWhatsapp' || outage) && smsOffered;
  // "No WhatsApp on this number": without SMS, Continue stays off until the number changes.
  // A sign-in outage is the server's, not the number's: Continue stays off until Check Again says it is over.
  const enabled = canContinueS01(phone, termsAccepted) && !sending && ((status !== 'noWhatsapp' && !outage) || showSms);
  const invalidText = region === 'IN' ? t('s01.invalid') : t('s01.invalidCountry', { country: countryShortName(region) });
  const footer = showSms || (sending && sendingBy === 'SMS') ? (
    <PrimaryButton
      testID="s01-send-sms"
      label={sending ? t('s01.sendingSms') : t('s01.sendBySms')}
      onPress={() => onSendSms?.()}
      disabled={!enabled}
    />
  ) : (
    <PrimaryButton
      testID="s01-continue"
      label={sending ? t('s01.sending') : t('s01.continue')}
      onPress={onContinue}
      disabled={!enabled}
    />
  );
  return (
    <SigninLayout
      testID="s01"
      footer={footer}
    >
      {notice}
      <BrandBlock tagline={t('s01.tagline')} compact={keyboardOpen} />
      {keyboardOpen ? null : <S01Illustration />}
      {keyboardOpen ? null : (
        <View style={styles.heading} testID="s01-heading">
          <Text variant="display" align="center" style={{ color: c.text.primary }}>
            {t('s01.title')}
          </Text>
          <Text variant="display" align="center" style={{ color: c.action.blue }}>
            {t('s01.titleAccent')}
          </Text>
          <Lead>{t('s01.lead')}</Lead>
        </View>
      )}
      <GlassCard>
        <Text variant="title3" style={{ color: c.text.primary }}>
          {t('s01.cardTitle')}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary, marginBottom: space.md }}>
          {t('s01.cardHelp')}
        </Text>
        <Field
          testID="s01-number"
          label={t('s01.numberLabel')}
          hideLabel
          value={formatNational(region, phone)}
          onChangeText={onPhoneChange}
          placeholder={t('s01.numberPlaceholder')}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          maxLength={16}
          editable={!sending}
          error={status === 'invalid' ? invalidText : null}
          leading={
            <Pressable
              testID="s01-country"
              accessibilityRole="button"
              accessibilityLabel={t('s01.countryButton', { country: countryName(region), code: dialCode(region) })}
              onPress={() => !sending && setOpen(true)}
              style={[styles.cc, { backgroundColor: c.bg.surface, borderColor: c.bg.fieldEdge }]}
            >
              <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID="s01-country-code">
                {dialCode(region)}
              </Text>
              <Icon name="chevron-down" size="sm" color={c.text.secondary} />
            </Pressable>
          }
        />
        {status === 'noWhatsapp' ? (
          <View style={styles.note}>
            <InfoNote testID="s01-no-whatsapp" title={t('s01.noWhatsappTitle')} body={showSms ? t('s01.noWhatsappSmsBody') : t('s01.noWhatsappBody')} />
          </View>
        ) : null}
        {status === 'noInternet' ? (
          <View style={styles.note}>
            <ErrorNote testID="s01-no-internet" body={t('s01.noInternet')} />
          </View>
        ) : null}
        {status === 'rateLimited' ? (
          <View style={styles.note}>
            <ErrorNote testID="s01-rate-limited" body={t('s01.rateLimited')} />
          </View>
        ) : null}
        {status === 'failed' ? (
          <View style={styles.note}>
            <ErrorNote testID="s01-failed" body={t('s02.sendFailed')} />
          </View>
        ) : null}
        {status === 'unavailable' ? (
          <View style={styles.note} testID="s01-unavailable-block">
            <InfoNote testID="s01-unavailable" title={t('s01.unavailableTitle')} body={t('s01.unavailable', { email: SUPPORT_EMAIL })} />
            <View style={styles.outageActions}>
              <LinkButton testID="s01-check-again" label={t('s01.checkAgain')} onPress={() => onCheckAgain?.()} />
              <LinkButton testID="s01-contact-support" label={t('s01.contactSupport')} onPress={() => onContactSupport?.()} />
            </View>
          </View>
        ) : null}
        {status === 'countryUnsupported' ? (
          <View style={styles.note}>
            <InfoNote testID="s01-country-unsupported" body={t('s01.countryUnsupported')} />
          </View>
        ) : null}
        <CheckRow testID="s01-terms" checked={termsAccepted} onToggle={onToggleTerms} label={t('s01.terms')}>
          {t('s01.termsLead')} <InlineLink testID="s01-terms-link" label={t('s01.termsLink')} onPress={() => setLegal('terms-of-use')} /> {t('s01.termsAnd')}{' '}
          <InlineLink testID="s01-privacy-link" label={t('s01.privacyLink')} onPress={() => setLegal('privacy-policy')} />.
        </CheckRow>
      </GlassCard>
      <LegalPrivacySheet visible={legal !== null} initialDocumentId={legal ?? undefined} onClose={() => setLegal(null)} />
      <CountryPicker
        visible={open}
        selected={region}
        initialQuery={pickerQuery}
        onClose={() => setOpen(false)}
        onSelect={(next) => {
          onRegionChange(next);
          setOpen(false);
        }}
      />
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: space.xs },
  cc: { minWidth: 84, height: 52, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.sm, flexDirection: 'row', gap: space.xs, alignItems: 'center', justifyContent: 'center' },
  note: { marginTop: space.md },
  outageActions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: space.xs },
});
