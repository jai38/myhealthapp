// DEV ONLY. Every Phase 5 and S01/S02 v1.2 sign-in and account-security state (S01–S03, A01–A04), drawn from the
// views with fixed synthetic props: no backend, no session. /dev/preview/signin?state=…&theme=dark
import React from 'react';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { S01MobileNumber } from '../signin/S01MobileNumber';
import type { S01Status } from '../signin/S01MobileNumber';
import { S02Code } from '../signin/S02Code';
import type { S02Status } from '../signin/S02Code';
import { S03CreateAccount } from '../signin/S03CreateAccount';
import { DeletionScheduled, NotMyAccount, ReactivatePrompt, RestorePrompt } from '../signin/ComingBackScreens';
import type { ComeBackStatus } from '../signin/ComingBackScreens';
import { A01Locked, A01Offer, A02Enter, A02Show, A03Check, A03Hidden, A04Under18 } from '../signin/SecurityScreens';
import { SECURITY_PREVIEW_STATES } from './SecurityPreviewStates';
import { EMPTY_S03 } from '../signin/signinModel';
import type { S03Form } from '../signin/signinModel';
import { t } from '../../design/strings';
import type { Region } from '../signin/countries';
import type { OtpChannel } from '../../services/auth/phone-auth-client';

const PHONE = '9876543210';
const TODAY = { year: 2026, month: 11, day: 27 };
const FILLED: S03Form = {
  fullName: 'Asha Test',
  dateOfBirth: { year: 1990, month: 5, day: 4 },
  gender: 'FEMALE',
  genderSelfDescription: '',
  email: 'asha.test@seed.ayoreni.test',
  healthDataConsent: true, aiReading: false,
};
const noop = () => {};

const UK_PHONE = '7911123456';

function s01(
  status: S01Status,
  phone = PHONE,
  terms = true,
  extra: { region?: Region; smsOffered?: boolean; sendingBy?: 'WHATSAPP' | 'SMS'; pickerOpen?: boolean; pickerQuery?: string; legalDoc?: 'terms-of-use' | 'privacy-policy' } = {},
) {
  return (
    <S01MobileNumber
      region={extra.region ?? 'IN'}
      onRegionChange={noop}
      phone={phone}
      onPhoneChange={noop}
      termsAccepted={terms}
      onToggleTerms={noop}
      status={status}
      smsOffered={extra.smsOffered}
      sendingBy={extra.sendingBy}
      pickerOpen={extra.pickerOpen ?? false}
      pickerQuery={extra.pickerQuery}
      onPickerOpenChange={noop}
      onContinue={noop}
      onSendSms={noop}
      legalDoc={extra.legalDoc}
    />
  );
}
function s02(
  status: S02Status,
  code = '',
  seconds = 27,
  extra: { region?: Region; phone?: string; channel?: OtpChannel; smsAvailable?: boolean; recoverLink?: boolean } = {},
) {
  return (
    <S02Code
      region={extra.region ?? 'IN'}
      phone={extra.phone ?? PHONE}
      channel={extra.channel ?? 'WHATSAPP'}
      smsAvailable={extra.smsAvailable ?? false}
      code={code}
      onCodeChange={noop}
      onPaste={noop}
      status={status}
      resendSecondsLeft={seconds}
      onResend={noop}
      onVerify={noop}
      onBack={noop}
      onChangeNumber={noop}
      onContactSupport={noop}
      copy={extra.recoverLink ? { footerLink: { label: t('rec.link'), testID: 's02-recover', onPress: noop } } : undefined}
    />
  );
}
function s03(form: S03Form, extra: { showErrors?: boolean; status?: 'idle' | 'saving' | 'saveFailed'; dobOpen?: boolean; region?: Region; phone?: string } = {}) {
  return (
    <S03CreateAccount region={extra.region ?? 'IN'} phone={extra.phone ?? PHONE} form={form} onChange={noop} showErrors={extra.showErrors ?? false} status={extra.status ?? 'idle'} onContinue={noop} today={TODAY} dobOpen={extra.dobOpen ?? false} onDobOpenChange={noop} />
  );
}

const reactivate = (status: ComeBackStatus = 'idle') => (
  <ReactivatePrompt status={status} onReactivate={noop} onDeleteInstead={noop} onSignInAgain={noop} onBack={noop} />
);
const restore = (status: ComeBackStatus = 'idle') => (
  <RestorePrompt date="4 Jan 2027" status={status} onRestore={noop} onKeepDeletion={noop} onNotMine={noop} onSignInAgain={noop} onBack={noop} />
);

export const SIGNIN_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  's01-default': () => s01('idle', '', false),
  's01-ready': () => s01('idle'),
  's01-invalid': () => s01('invalid', '12345'),
  's01-sending': () => s01('sending'),
  's01-no-whatsapp': () => s01('noWhatsapp'),
  's01-country-unsupported': () => s01('countryUnsupported', UK_PHONE, true, { region: 'GB' }),
  's01-no-internet': () => s01('noInternet'),
  's01-rate-limited': () => s01('rateLimited'),
  // S01 v1.2: country picker (COMMON, ALL COUNTRIES, a search), another country, its error, SMS backup.
  // A-S01-02: the Terms and Privacy words open the legal documents.
  's01-terms': () => s01('idle', PHONE, true, { legalDoc: 'terms-of-use' }),
  's01-privacy': () => s01('idle', PHONE, true, { legalDoc: 'privacy-policy' }),
  's01-picker': () => s01('idle', PHONE, true, { pickerOpen: true }),
  's01-picker-search': () => s01('idle', PHONE, true, { pickerOpen: true, pickerQuery: 'uk' }),
  's01-intl': () => s01('idle', UK_PHONE, true, { region: 'GB' }),
  's01-intl-error': () => s01('invalid', '791112', true, { region: 'GB' }),
  's01-no-whatsapp-sms': () => s01('noWhatsapp', PHONE, true, { smsOffered: true }),
  's01-sms-sending': () => s01('sending', PHONE, true, { smsOffered: true, sendingBy: 'SMS' }),
  's02-default': () => s02({ kind: 'idle' }),
  's02-filled': () => s02({ kind: 'idle' }, '123456'),
  's02-verifying': () => s02({ kind: 'verifying' }, '123456'),
  's02-verified': () => s02({ kind: 'verified' }, '123456'),
  // A-S02-01: the typed digits stay, outlined red, with the line right under the boxes.
  's02-wrong': () => s02({ kind: 'wrong', attemptsLeft: 2 }, '482918'),
  's02-resend': () => s02({ kind: 'idle' }, '', 0),
  's02-expired': () => s02({ kind: 'expired' }, '', 0),
  's02-locked': () => s02({ kind: 'locked' }, '', 0),
  's02-no-whatsapp': () => s02({ kind: 'noWhatsapp' }),
  's02-no-internet': () => s02({ kind: 'noInternet' }, '123456'),
  // S02 v1.2: a UK number, the resend choice, SMS sent, after SMS, cool-down, WhatsApp couldn't deliver.
  's02-intl': () => s02({ kind: 'idle' }, '', 27, { region: 'GB', phone: UK_PHONE }),
  's02-resend-choice': () => s02({ kind: 'idle' }, '', 0, { smsAvailable: true }),
  's02-sms-sent': () => s02({ kind: 'idle' }, '', 24, { channel: 'SMS', smsAvailable: true }),
  's02-sms-resend': () => s02({ kind: 'idle' }, '', 0, { channel: 'SMS', smsAvailable: true }),
  's02-sms-sending': () => s02({ kind: 'sending', by: 'SMS' }, '', 0, { smsAvailable: true }),
  's02-cooldown': () => s02({ kind: 'cooldown', secondsLeft: 580 }, '', 0, { channel: 'SMS', smsAvailable: true }),
  's02-no-whatsapp-sms': () => s02({ kind: 'noWhatsapp' }, '', 27, { smsAvailable: true }),
  // P02: the one small link at the very bottom of S02, shown to every number.
  's02-recover-link': () => s02({ kind: 'idle' }, '', 27, { recoverLink: true }),
  's03-default': () => s03(EMPTY_S03),
  's03-filled': () => s03(FILLED),
  's03-intl': () => s03(FILLED, { region: 'GB', phone: UK_PHONE }),
  's03-errors': () => s03(EMPTY_S03, { showErrors: true }),
  's03-dob': () => s03(FILLED, { dobOpen: true }),
  's03-self-describe': () => s03({ ...FILLED, gender: 'SELF_DESCRIBE', genderSelfDescription: 'Non-binary' }),
  's03-saving': () => s03(FILLED, { status: 'saving' }),
  's03-save-failed': () => s03(FILLED, { status: 'saveFailed' }),
  a04: () => <A04Under18 onBack={noop} onCheckDob={noop} onClose={noop} />,
  'a01-offer': () => <A01Offer enabled onToggle={noop} onTurnOn={noop} onNotNow={noop} />,
  'a01-locked': () => <A01Locked failed={false} onUnlock={noop} onUsePin={noop} />,
  'a01-failed': () => <A01Locked failed onUnlock={noop} onUsePin={noop} />,
  // A synthetic code from the real alphabet (no 0/O, 1/I/L).
  'a02-show': () => <A02Show code="K7QF-29XD-M4PN-8RWC" saved={false} copied={false} onCopy={noop} onToggleSaved={noop} onContinue={noop} />,
  'a02-copied': () => <A02Show code="K7QF-29XD-M4PN-8RWC" saved copied onCopy={noop} onToggleSaved={noop} onContinue={noop} />,
  'a02-enter': () => <A02Enter value="K7QF-29XD" onChange={noop} error={null} submitting={false} onSubmit={noop} onBack={noop} onNoCode={noop} />,
  'a02-wrong': () => <A02Enter value="K7QF-29XD-M4PN-8RWA" onChange={noop} error={t('a02.wrong')} submitting={false} onSubmit={noop} onBack={noop} onNoCode={noop} />,
  'a03-check': () => <A03Check phone={PHONE} hasPasskey={false} hasRecoveryCode onPasskey={noop} onRecoveryCode={noop} onContactSupport={noop} onBack={noop} />,
  'a03-hidden': () => <A03Hidden onContactSupport={noop} onSignOut={noop} />,
  // Phase 10 D4: coming back to a closed account. No session until a tap.
  'cb-reactivate': () => reactivate(),
  'cb-reactivate-working': () => reactivate('working'),
  'cb-reactivate-failed': () => reactivate('failed'),
  'cb-reactivate-expired': () => reactivate('expired'),
  'cb-restore': () => restore(),
  'cb-restore-working': () => restore('working'),
  'cb-restore-failed': () => restore('failed'),
  'cb-restore-gone': () => restore('gone'),
  'cb-not-mine': () => <NotMyAccount date="4 Jan 2027" onBack={noop} />,
  'cb-closing': () => <DeletionScheduled date="4 Jan 2027" onDone={noop} />,
};

export const SIGNIN_PREVIEW_NAMES = [...Object.keys(SIGNIN_PREVIEW_STATES), ...Object.keys(SECURITY_PREVIEW_STATES)];

export function SigninPreview({ state, theme }: { state: string; theme: ThemeName }) {
  const render = SIGNIN_PREVIEW_STATES[state] ?? SECURITY_PREVIEW_STATES[state] ?? SIGNIN_PREVIEW_STATES['s01-default']!;
  return <ThemeProvider scheme={theme}>{render()}</ThemeProvider>;
}
