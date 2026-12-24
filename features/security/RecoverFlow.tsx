// P02 Recover your account container (specs/P02-recover-account-new-number.md v1.3.1), for
// someone who lost their old number and is signed in nowhere:
//   R1 recovery code (for the OLD number typed on S01) → R2 new number + code → R3 Move Account.
// The new recovery code (R5) and the app lock offer (A01) follow in the sign-in flow once the
// move has signed this phone in. The recovery code and numbers never reach a log (rule 8).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { t } from '../../design/strings';
import { accountSecurity } from '../../services/auth/account-security-client';
import type { AccountSecurityClient } from '../../services/auth/account-security-client';
import { currentDevice } from '../../services/auth/device-info';
import { getInstallId } from '../../services/auth/install-id';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import type { OtpChannel } from '../../services/auth/phone-auth-client';
import type { RecoveredIn } from '../../services/auth/account-security-client';
import { SUPPORT_EMAIL } from '../../services/config/support';
import { A02Enter } from '../signin/SecurityScreens';
import { S02Code } from '../signin/S02Code';
import { DEFAULT_REGION } from '../signin/countries';
import type { Region } from '../signin/countries';
import { fieldDigits, maskMobile, parseFieldNumber } from '../signin/phoneNumber';
import { CODE_LENGTH, codeFromPaste, formatRecoveryCode, rateLimitMessage } from '../signin/signinModel';
import { PillButton } from '../signin/SigninParts';
import { MoveConfirm, NumberEntry } from './NumberViews';
import type { NumberStatus } from './NumberViews';
import { RecoverCant } from './RecoverViews';
import { maskNewNumber } from './securityModel';
import { useOtpPage } from './useOtpPage';

export interface RecoverDeps {
  client: Pick<AccountSecurityClient, 'recoverStart' | 'recoverRequest' | 'recoverConfirm' | 'deliveryOf'>;
  installId: () => Promise<string>;
  device: (installId: string) => ReturnType<typeof currentDevice>;
  readClipboard: () => Promise<string>;
  openSupport: () => void;
  now: () => number;
  pollMs: number;
  exitDelayMs: number;
}

const defaultDeps: RecoverDeps = {
  client: accountSecurity,
  installId: getInstallId,
  device: currentDevice,
  readClipboard: () => Clipboard.getStringAsync(),
  // No phone number and no health data in the message (P02 R1).
  openSupport: () => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('rec.supportSubject'))}`).catch(() => {}),
  now: () => Date.now(),
  pollMs: 5000,
  exitDelayMs: 1500,
};

type Step = 'code' | 'cant' | 'new' | 'codeNew' | 'confirm';

export interface RecoverFlowProps {
  /** The OLD number from S01, E.164. */
  oldPhone: string;
  /** Back to S02 (nothing has changed). */
  onBack: () => void;
  /** "Create a New Account": start sign-in again from S01. */
  onCreateNew: () => void;
  /** The account moved and this phone is signed in on the new number. */
  onMoved: (r: RecoveredIn, newPhone: { region: Region; national: string }) => void;
  deps?: Partial<RecoverDeps>;
}

function numberStatusOf(e: unknown): NumberStatus {
  const err = e instanceof PhoneAuthError ? e : null;
  switch (err?.code) {
    case 'INVALID_PHONE':
    case 'VALIDATION_ERROR':
      return 'invalid';
    case 'SAME_NUMBER':
      return 'sameNumber';
    case 'PHONE_IN_USE':
      return 'inUse';
    case 'COUNTRY_NOT_SUPPORTED':
      return 'countryUnsupported';
    case 'RATE_LIMITED':
      return 'rateLimited';
    case 'OTP_UNAVAILABLE':
      return 'unavailable';
    case 'NETWORK':
      return 'noInternet';
    default:
      return 'failed';
  }
}

export function RecoverFlow({ oldPhone, onBack, onCreateNew, onMoved, deps: overrides }: RecoverFlowProps) {
  const deps: RecoverDeps = { ...defaultDeps, ...overrides };
  const d = useRef(deps);
  d.current = deps;

  const [step, setStep] = useState<Step>('code');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [noMatch, setNoMatch] = useState(false);
  const [checking, setChecking] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [phoneField, setPhoneField] = useState('');
  const [numberStatus, setNumberStatus] = useState<NumberStatus>('idle');
  const [sendingBy, setSendingBy] = useState<OtpChannel>('WHATSAPP');
  const [rateLimitText, setRateLimitText] = useState<string | undefined>(undefined);
  const [noWhatsappSms, setNoWhatsappSms] = useState<{ key: string; sms: boolean } | null>(null);
  const [newPhone, setNewPhone] = useState<{ region: Region; national: string; e164: string } | null>(null);
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const otp = useOtpPage({ now: deps.now, pollMs: deps.pollMs, delivery: (id) => d.current.client.deliveryOf(id) });

  // ---- R1 ----
  const verifyCode = async () => {
    setChecking(true);
    setError(null);
    setNoMatch(false);
    try {
      const r = await d.current.client.recoverStart({ phone: oldPhone, recoveryCode: value, installId: await d.current.installId() });
      setToken(r.recoveryToken);
      setStep('new');
    } catch (e) {
      const err = e instanceof PhoneAuthError ? e : null;
      // The same message for a wrong code, an unknown number and a number with no account.
      if (err?.code === 'RECOVERY_NO_MATCH' || err?.code === 'WRONG_RECOVERY_CODE' || err?.code === 'NOT_FOUND') {
        setNoMatch(true);
        setError(t('rec.noMatch'));
      } else if (err?.code === 'LOCKED') setError(t('rec.locked'));
      else if (err?.code === 'NETWORK') setError(t('s02.noInternet'));
      else setError(t('cn.failed'));
    } finally {
      setChecking(false);
    }
  };

  // ---- R2 ----
  const fieldKey = `${region}:${phoneField}`;
  const noWhatsappHere = noWhatsappSms?.key === fieldKey;

  const sendNew = useCallback(
    async (channel: OtpChannel, from: 'new' | 'code', target?: { region: Region; national: string; e164: string }) => {
      const dep = d.current;
      const parsed = target ?? parseFieldNumber(phoneField, region);
      if (!parsed) {
        setNumberStatus('invalid');
        return;
      }
      if (parsed.e164 === oldPhone) {
        setNumberStatus('sameNumber');
        return;
      }
      if (!token) return;
      if (from === 'new') {
        setSendingBy(channel);
        setNumberStatus('sending');
      } else otp.sending(channel);
      try {
        const r = await dep.client.recoverRequest({ recoveryToken: token, newPhone: parsed.e164, installId: await dep.installId(), channel });
        setNewPhone(parsed);
        otp.onSent(r);
        setNumberStatus('idle');
        setStep('codeNew');
      } catch (e) {
        const err = e instanceof PhoneAuthError ? e : null;
        if (err?.code === 'WHATSAPP_UNAVAILABLE') {
          setNoWhatsappSms({ key: `${parsed.region}:${parsed.national}`, sms: err.details.smsAvailable === true });
          if (from === 'new') setNumberStatus('idle');
          else otp.onSendError(e);
          return;
        }
        if (from === 'code' && err?.code !== 'SAME_NUMBER' && err?.code !== 'PHONE_IN_USE') otp.onSendError(e);
        else {
          if (err?.code === 'RATE_LIMITED') setRateLimitText(rateLimitMessage(err.details));
          setNumberStatus(numberStatusOf(e));
          if (from === 'code') setStep('new');
        }
      }
    },
    [phoneField, region, token, oldPhone, otp],
  );

  // ---- R3: Move Account ----
  const move = async () => {
    const dep = d.current;
    if (!otp.sent || !token || !newPhone) return;
    setMoving(true);
    setMoveError(null);
    try {
      const r = await dep.client.recoverConfirm({
        recoveryToken: token,
        requestId: otp.sent.requestId,
        code: otp.code,
        device: dep.device(await dep.installId()),
      });
      onMoved(r, { region: newPhone.region, national: newPhone.national });
    } catch (e) {
      const err = e instanceof PhoneAuthError ? e : null;
      if (err?.code === 'WRONG_CODE' || err?.code === 'CODE_EXPIRED' || err?.code === 'LOCKED') {
        otp.onVerifyError(e);
        setStep('codeNew');
      } else if (err?.code === 'PHONE_IN_USE') {
        setNumberStatus('inUse');
        setStep('new');
      } else if (err?.code === 'RECOVERY_EXPIRED' || err?.code === 'CHALLENGE_EXPIRED') {
        // The token is spent or 10 minutes old: nothing moved, start again from R1.
        setToken(null);
        otp.reset();
        setError(t('rec.timedOut'));
        setStep('code');
      } else if (err?.code === 'NETWORK') setMoveError(t('s02.noInternet'));
      else setMoveError(t('rec.moveFailed'));
    } finally {
      setMoving(false);
    }
  };

  const cancelMove = () => {
    setToast(t('rec.exitToast'));
    setTimeout(onBack, d.current.exitDelayMs);
  };

  // T09-03: Android Back is each step's own back. Registered after the sign-in flow's handler, so it wins.
  const hardwareBack = useRef<() => void>(() => {});
  hardwareBack.current = () => {
    if (step === 'code') onBack();
    else if (step === 'cant' || step === 'new') setStep('code');
    else if (step === 'codeNew') setStep('new');
    else if (!moving && !toast) cancelMove();
  };
  useEffect(() => {
    const sub = BackHandler?.addEventListener('hardwareBackPress', () => {
      hardwareBack.current();
      return true;
    });
    return () => sub?.remove();
  }, []);

  switch (step) {
    case 'code':
      return (
        <A02Enter
          value={value}
          onChange={(text) => {
            setValue(formatRecoveryCode(text));
            setError(null);
            setNoMatch(false);
          }}
          error={error}
          submitting={checking}
          onSubmit={() => void verifyCode()}
          onBack={onBack}
          onNoCode={() => setStep('cant')}
          onPaste={() => void d.current.readClipboard().then((text) => setValue(formatRecoveryCode(text)))}
          extra={noMatch ? <View style={{ alignSelf: 'flex-start' }}><PillButton fit testID="rec-support" label={t('rec.contactSupport')} onPress={() => d.current.openSupport()} /></View> : null}
          copy={{ title: t('rec.title'), lead: t('rec.lead'), noCodeLabel: t('rec.noCode'), submitLabel: t('rec.verify') }}
        />
      );
    case 'cant':
      return <RecoverCant onCreateNew={onCreateNew} onCancel={() => setStep('code')} onSupport={() => d.current.openSupport()} />;
    case 'new':
      return (
        <NumberEntry
          testID="rec-new"
          title={t('rec.newTitle')}
          lead={t('rec.newLead')}
          sameNumberText={t('rec.sameNumber')}
          sendLabel={t('rec.verify')}
          region={region}
          phone={phoneField}
          onPhoneChange={(text) => {
            const next = fieldDigits(text, region, phoneField);
            if (next.region !== region) setRegion(next.region);
            setPhoneField(next.digits);
            if (numberStatus !== 'sending') setNumberStatus('idle');
          }}
          rateLimitText={rateLimitText}
          status={noWhatsappHere && numberStatus === 'idle' ? 'noWhatsapp' : numberStatus}
          smsOffered={noWhatsappHere && noWhatsappSms?.sms === true}
          sendingBy={sendingBy}
          onSend={() => void sendNew('WHATSAPP', 'new')}
          onSendSms={() => void sendNew('SMS', 'new')}
          onBack={() => setStep('code')}
        />
      );
    case 'codeNew': {
      const sent = otp.sent;
      return (
        <S02Code
          region={newPhone?.region ?? region}
          phone={newPhone?.national ?? ''}
          channel={sent?.channel ?? 'WHATSAPP'}
          smsAvailable={sent?.smsAvailable ?? false}
          code={otp.code}
          onCodeChange={otp.setCode}
          onPaste={() => void d.current.readClipboard().then((text) => {
            const found = codeFromPaste(text);
            if (found) otp.setCode(found);
          })}
          status={otp.status}
          resendSecondsLeft={otp.resendLeft}
          onResend={(channel) => void sendNew(channel, 'code', newPhone ?? undefined)}
          onVerify={() => {
            if (otp.code.length === CODE_LENGTH) {
              setMoveError(null);
              setStep('confirm');
            }
          }}
          onBack={() => setStep('new')}
          onChangeNumber={() => {
            otp.reset();
            setStep('new');
          }}
          onContactSupport={() => d.current.openSupport()}
          copy={{
            title: t('rec.codeTitle'),
            subtitle: t(sent?.channel === 'SMS' ? 'rec.sentNewSms' : 'rec.sentNew', { phone: newPhone ? maskMobile(newPhone.region, newPhone.national) : '' }),
            changeNumberLabel: t('cn.wrongNumber'),
            verifyLabel: t('cn.continue'),
          }}
        />
      );
    }
    case 'confirm':
      return (
        <MoveConfirm
          testID="rec-confirm"
          title={t('rec.confirmTitle')}
          body={t('rec.confirmBody', { phone: newPhone ? maskNewNumber(newPhone.region, newPhone.national) : '' })}
          note={t('rec.confirmNote')}
          mainLabel={t('rec.move')}
          busyLabel={t('rec.moving')}
          busy={moving}
          error={moveError}
          toast={toast}
          onMain={() => void move()}
          onCancel={cancelMove}
          onHideToast={() => setToast(null)}
        />
      );
  }
}
