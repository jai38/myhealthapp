// S01 Mobile Number (LOCKED 2026-11-16, WhatsApp update LOCKED 2026-11-21; screens.md).
// A view: the flow container owns the number, the box and the status.
import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { useFontScale } from '../../design/useFontScale';
import { t } from '../../design/strings';
import { SUPPORT_EMAIL } from '../../services/config/support';
import { canContinueS01 } from './signinModel';
import { DialCodeChip } from './DialCodeChip';
import { countryShortName } from './countries';
import type { Region } from './countries';
import { formatNational } from './phoneNumber';
import { usePhoneCaret } from './usePhoneCaret';
import { BrandBlock, CheckRow, ErrorNote, Field, InfoNote, Lead, LinkButton, LinkedSentence, SigninLayout } from './SigninParts';
import { S01Illustration, useKeyboardOpen } from './S01Illustration';
import { LegalPrivacySheet } from '../legal/LegalPrivacyView';
import { waitWords } from './signinModel';
import type { LegalDocumentId } from '../legal/LegalPrivacyView';

export type S01Status = 'idle' | 'sending' | 'invalid' | 'noInternet' | 'rateLimited' | 'unavailable' | 'countryUnsupported' | 'noWhatsapp' | 'failed';

/** Below this window height (dp) the illustration is left out, so Continue stays on screen (T01-14). */
export const ILLUSTRATION_MIN_HEIGHT = 820;
/** From this text size Continue is pinned under the scrolling content (R2-N4). */
export const PIN_CONTINUE_FONT_SCALE = 1.5;

export interface S01Props {
  /** What the server said about a rate limit, with its real wait (T3-15). */
  rateLimitText?: string;
  /** The country of the number (+91 India; a pasted foreign number is told it is not available yet). */
  region: Region;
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
  /** Open the Terms or the Privacy Policy at once (the dev preview shows the sheet). */
  legalDoc?: LegalDocumentId | null;
  /** The "You've been signed out" note (ED-01 §4), at the top. */
  notice?: React.ReactNode;
}

export function S01MobileNumber({
  rateLimitText,
  region,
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
  legalDoc,
  notice,
}: S01Props) {
  const { color: c } = useTheme();
  const [legal, setLegal] = useState<LegalDocumentId | null>(legalDoc ?? null);
  const keyboardOpen = useKeyboardOpen();
  const { height } = useWindowDimensions();
  const fontScale = useFontScale();
  // R2-N4: at large text Continue would start below the fold inside the scrolling content, so it is pinned there.
  const pinContinue = fontScale >= PIN_CONTINUE_FONT_SCALE;
  const caret = usePhoneCaret(formatNational(region, phone), onPhoneChange);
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
      inlineFooter={!pinContinue}
    >
      {notice}
      <BrandBlock tagline={t('s01.tagline')} compact={keyboardOpen} />
      {keyboardOpen || height < ILLUSTRATION_MIN_HEIGHT ? null : <S01Illustration />}
      {keyboardOpen ? null : (
        <View style={styles.heading} testID="s01-heading">
          <Text variant="display" align="center" style={{ color: c.text.primary }}>
            {t('s01.title')}
          </Text>
          <Text variant="display" align="center" style={{ color: c.action.blue }}>
            {t('s01.titleAccent')}
          </Text>
          <Lead align="center">{t('s01.lead')}</Lead>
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
          {...caret}
          placeholder={t('s01.numberPlaceholder')}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          maxLength={40}
          editable={!sending}
          error={status === 'invalid' ? invalidText : null}
          leading={<DialCodeChip testID="s01-country" codeTestID="s01-country-code" region={region} />}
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
            <ErrorNote testID="s01-rate-limited" body={rateLimitText ?? t('s01.rateLimited', { wait: waitWords(undefined) })} />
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
          <LinkedSentence
            parts={[
              t('s01.termsLead'),
              { testID: 's01-terms-link', label: t('s01.termsLink'), onPress: () => setLegal('terms-of-use') },
              t('s01.termsAnd'),
              { testID: 's01-privacy-link', label: t('s01.privacyLink'), onPress: () => setLegal('privacy-policy') },
              '.',
            ]}
          />
        </CheckRow>
      </GlassCard>
      <LegalPrivacySheet visible={legal !== null} initialDocumentId={legal ?? undefined} onClose={() => setLegal(null)} />
    </SigninLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: space.xs },
  note: { marginTop: space.md },
  outageActions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: space.xs },
});
