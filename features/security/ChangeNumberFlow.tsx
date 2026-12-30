// P01 Change phone number container (specs/P01-change-phone-number.md v1.3.1):
//   C0 phone check → C1 current number code (or C1b recovery code, C1c can't change)
//   → C2 new number + code → C3 confirm → [new recovery code, if the old one was used] → C4 done.
// Nothing changes on the server until "Change Number". Numbers, codes and recovery codes never
// reach a log (rule 8), and nothing sends a patientProfileId.
import { useSubviewBack } from '../shell/useSubviewBack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { t } from '../../design/strings';
import { accountSecurity } from '../../services/auth/account-security-client';
import type { AccountSecurityClient } from '../../services/auth/account-security-client';
import { getInstallId } from '../../services/auth/install-id';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import type { OtpChannel } from '../../services/auth/phone-auth-client';
import { authService } from '../../services/auth/auth-service';
import { SUPPORT_EMAIL } from '../../services/config/support';
import { A02Enter, A02Show } from '../signin/SecurityScreens';
import { S02Code } from '../signin/S02Code';
import { DEFAULT_REGION } from '../signin/countries';
import type { Region } from '../signin/countries';
import { fieldDigits, formatInternational, maskMobile, splitE164, parseFieldNumber } from '../signin/phoneNumber';
import { CODE_LENGTH, codeFromPaste, formatRecoveryCode, rateLimitMessage } from '../signin/signinModel';
import { deviceRecheck } from './PrivacySecurityFlow';
import type { RecheckResult } from './PrivacySecurityFlow';
import { CantChange, MoveConfirm, NumberEntry } from './NumberViews';
import type { NumberStatus } from './NumberViews';
import { ChangeDone, OtherWays, VerifyCurrent } from './ChangeNumberViews';
import type { VerifyStatus } from './ChangeNumberViews';
import { maskCurrentNumber, maskNewNumber } from './securityModel';
import { useOtpPage } from './useOtpPage';

export interface ChangeNumberDeps {
  client: Pick<
    AccountSecurityClient,
    'account' | 'startChange' | 'verifyCurrent' | 'requestNewNumber' | 'deliveryOf' | 'confirmChange' | 'confirmRecoveryCode'
  >;
  installId: () => Promise<string>;
  recheck: (reason: string) => Promise<RecheckResult>;
  readClipboard: () => Promise<string>;
  writeClipboard: (text: string) => Promise<unknown>;
  openSupport: () => void;
  phone: () => string | undefined;
  updatePhone: (e164: string) => Promise<void>;
  now: () => number;
  pollMs: number;
  /** How long "Your number hasn't changed." shows before the flow closes. */
  exitDelayMs: number;
}

const defaultDeps: ChangeNumberDeps = {
  client: accountSecurity,
  installId: getInstallId,
  recheck: deviceRecheck,
  readClipboard: () => Clipboard.getStringAsync(),
  writeClipboard: (text) => Clipboard.setStringAsync(text),
  // No phone number and no health data in the message (P01 §3).
  openSupport: () =>
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('cn.supportSubject'))}`).catch(() => {}),
  phone: () => authService.getSession()?.phone,
  updatePhone: (e164) => authService.updatePhone(e164),
  now: () => Date.now(),
  pollMs: 5000,
  exitDelayMs: 1500,
};

type Step = 'check' | 'verify' | 'codeCurrent' | 'other' | 'recovery' | 'cant' | 'new' | 'codeNew' | 'confirm' | 'newcode' | 'done';

export interface ChangeNumberFlowProps {
  deps?: Partial<ChangeNumberDeps>;
  /** Leave the flow (back to Profile). */
  onExit: () => void;
}

function statusOfSend(e: unknown): NumberStatus {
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

export function ChangeNumberFlow({ deps: overrides, onExit }: ChangeNumberFlowProps) {
  const deps: ChangeNumberDeps = { ...defaultDeps, ...overrides };
  const d = useRef(deps);
  d.current = deps;

  const [step, setStep] = useState<Step>('check');
  const [noLockTip, setNoLockTip] = useState(false);
  const [hasRecoveryCode, setHasRecoveryCode] = useState(true);
  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>('idle');
  const [changeToken, setChangeToken] = useState<string | null>(null);
  const [usedRecovery, setUsedRecovery] = useState(false);
  // C1b recovery entry
  const [enterValue, setEnterValue] = useState('');
  const [enterError, setEnterError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // C2
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [phoneField, setPhoneField] = useState('');
  const [numberStatus, setNumberStatus] = useState<NumberStatus>('idle');
  const [sendingBy, setSendingBy] = useState<OtpChannel>('WHATSAPP');
  const [rateLimitText, setRateLimitText] = useState<string | undefined>(undefined);
  const [noWhatsappSms, setNoWhatsappSms] = useState<{ key: string; sms: boolean } | null>(null);
  const [newPhone, setNewPhone] = useState<{ region: Region; national: string; e164: string } | null>(null);
  // C3 and after
  const [expired, setExpired] = useState(false);
  const [moving, setMoving] = useState(false);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [doneNumber, setDoneNumber] = useState('');
  const [newCode, setNewCode] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savingCode, setSavingCode] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const current = useOtpPage({ now: deps.now, pollMs: deps.pollMs, delivery: (id) => d.current.client.deliveryOf(id) });
  const fresh = useOtpPage({ now: deps.now, pollMs: deps.pollMs, delivery: (id) => d.current.client.deliveryOf(id) });

  // C0: the phone's own Face ID / fingerprint / PIN, even when app lock is off.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const r = await d.current.recheck(t('cn.recheckReason'));
      if (!alive) return;
      if (r === 'cancelled') {
        onExit();
        return;
      }
      setNoLockTip(r === 'noLock');
      setStep('verify');
      try {
        const a = await d.current.client.account();
        if (alive) setHasRecoveryCode(a.hasRecoveryCode || a.recoveryCode?.state === 'set' || a.recoveryCode?.state === 'unconfirmed');
      } catch {
        // Keep the recovery-code option on: the server decides.
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentPhone = splitE164(deps.phone());
  const maskedCurrent = maskCurrentNumber(deps.phone());

  // ---- C1: the current number ----
  const sendCurrent = useCallback(
    async (channel: OtpChannel, from: 'verify' | 'code') => {
      const dep = d.current;
      if (from === 'verify') setVerifyStatus('sending');
      else current.sending(channel);
      try {
        const r = await dep.client.startChange({ installId: await dep.installId(), channel });
        current.onSent(r);
        setVerifyStatus('idle');
        setStep('codeCurrent');
      } catch (e) {
        const err = e instanceof PhoneAuthError ? e : null;
        if (from === 'code') current.onSendError(e);
        else {
          if (err?.code === 'RATE_LIMITED') setRateLimitText(rateLimitMessage(err.details));
          setVerifyStatus(
            err?.code === 'NETWORK' ? 'noInternet' : err?.code === 'RATE_LIMITED' ? 'rateLimited' : err?.code === 'OTP_UNAVAILABLE' ? 'unavailable' : 'failed',
          );
        }
      }
    },
    [current],
  );

  const verifyCurrentCode = async () => {
    const sent = current.sent;
    if (!sent || current.code.length !== CODE_LENGTH) return;
    current.setStatus({ kind: 'verifying' });
    try {
      const r = await d.current.client.verifyCurrent({ requestId: sent.requestId, code: current.code });
      setChangeToken(r.changeToken);
      setUsedRecovery(false);
      current.setStatus({ kind: 'idle' });
      setStep('new');
    } catch (e) {
      current.onVerifyError(e);
    }
  };

  const onPasteCurrent = async () => {
    const found = codeFromPaste(await d.current.readClipboard());
    if (found) current.setCode(found);
  };

  // ---- C1b: the recovery code ----
  const submitRecovery = async () => {
    setSubmitting(true);
    setEnterError(null);
    try {
      const r = await d.current.client.verifyCurrent({ recoveryCode: enterValue, installId: await d.current.installId() });
      setChangeToken(r.changeToken);
      setUsedRecovery(true);
      setStep('new');
    } catch (e) {
      const err = e instanceof PhoneAuthError ? e : null;
      if (err?.code === 'WRONG_RECOVERY_CODE') {
        const left = err.details.attemptsLeft;
        setEnterError(typeof left === 'number' && left > 0 ? t('cn.wrongRecoveryLeft', { count: String(left) }) : t('cn.wrongRecovery'));
      } else if (err?.code === 'NO_RECOVERY_CODE') setStep('cant');
      else if (err?.code === 'RECOVERY_CODE_TOO_NEW') setEnterError(t('cn.recoveryTooNew'));
      else if (err?.code === 'LOCKED') setEnterError(t('cn.locked'));
      else if (err?.code === 'NETWORK') setEnterError(t('s02.noInternet'));
      else setEnterError(t('cn.failed'));
    } finally {
      setSubmitting(false);
    }
  };

  // ---- C2: the new number ----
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
      if (parsed.e164 === dep.phone()) {
        setNumberStatus('sameNumber');
        return;
      }
      if (!changeToken) return;
      if (from === 'new') {
        setSendingBy(channel);
        setNumberStatus('sending');
      } else fresh.sending(channel);
      try {
        const r = await dep.client.requestNewNumber({ newPhone: parsed.e164, installId: await dep.installId(), channel, changeToken });
        setNewPhone(parsed);
        fresh.onSent(r);
        setNumberStatus('idle');
        setStep('codeNew');
      } catch (e) {
        const err = e instanceof PhoneAuthError ? e : null;
        if (err?.code === 'WHATSAPP_UNAVAILABLE') {
          setNoWhatsappSms({ key: `${parsed.region}:${parsed.national}`, sms: err.details.smsAvailable === true });
          if (from === 'new') setNumberStatus('idle');
          else fresh.onSendError(e);
          return;
        }
        if (err?.code === 'CHANGE_TOKEN_EXPIRED' || err?.code === 'NOT_FOUND') {
          expireChange();
          return;
        }
        if (from === 'code' && err?.code !== 'SAME_NUMBER' && err?.code !== 'PHONE_IN_USE') fresh.onSendError(e);
        else {
          if (err?.code === 'RATE_LIMITED') setRateLimitText(rateLimitMessage(err.details));
          setNumberStatus(statusOfSend(e));
          if (from === 'code') setStep('new');
        }
      }
    },
    [phoneField, region, changeToken, fresh],
  );

  const verifyNewCode = () => {
    if (fresh.code.length !== CODE_LENGTH) return;
    // Nothing changes yet: the code is checked together with the change, on C3.
    setMoveError(null);
    setStep('confirm');
  };
  const onPasteNew = async () => {
    const found = codeFromPaste(await d.current.readClipboard());
    if (found) fresh.setCode(found);
  };

  // ---- C3: Change Number ----
  const confirm = async () => {
    const dep = d.current;
    if (!fresh.sent || !changeToken || !newPhone) return;
    setMoving(true);
    setMoveError(null);
    try {
      const r = await dep.client.confirmChange({ requestId: fresh.sent.requestId, code: fresh.code, changeToken });
      await dep.updatePhone(r.phone);
      const split = splitE164(r.phone);
      setDoneNumber(split ? formatInternational(split.region, split.national) : r.phone);
      if (r.recoveryCode) {
        // The used code stopped working and the reply carries the new one, shown once before Done
        // (P01 v1.3). POST /auth/recovery-code is never called here: it would replace this code.
        setNewCode(r.recoveryCode);
        setSaved(false);
        setCopied(false);
        setStep('newcode');
      } else setStep('done');
    } catch (e) {
      const err = e instanceof PhoneAuthError ? e : null;
      if (err?.code === 'WRONG_CODE' || err?.code === 'CODE_EXPIRED' || err?.code === 'LOCKED') {
        fresh.onVerifyError(e);
        setStep('codeNew');
      } else if (err?.code === 'PHONE_IN_USE') {
        setNumberStatus('inUse');
        setStep('new');
      } else if (err?.code === 'CHANGE_TOKEN_EXPIRED' || err?.code === 'NOT_FOUND') {
        expireChange();
      } else if (err?.code === 'NETWORK') setMoveError(t('s02.noInternet'));
      else setMoveError(t('cn.failed'));
    } finally {
      setMoving(false);
    }
  };

  /** The change token ran out (10 minutes) or is not this phone's: nothing changed, start again. */
  const expireChange = () => {
    setChangeToken(null);
    current.reset();
    fresh.reset();
    setVerifyStatus('idle');
    setStep('verify');
    setExpired(true);
  };

  const cancelMove = () => {
    setToast(t('cn.cancelToast'));
    setTimeout(onExit, d.current.exitDelayMs);
  };

  const finishNewCode = async () => {
    setSavingCode(true);
    setSaveFailed(false);
    try {
      await d.current.client.confirmRecoveryCode();
      setNewCode(null);
      setStep('done');
    } catch {
      setSaveFailed(true);
    } finally {
      setSavingCode(false);
    }
  };

  // ---- render ----
  // NAV-08: the steps of this flow are one screen; Back (Android, browser) goes one step back, as each step's own back
  // button does, instead of leaving the flow. The confirm, new-code and done steps keep their own way out.
  const stepBack: Partial<Record<Step, () => void>> = {
    codeCurrent: () => {
      current.reset();
      setStep('verify');
    },
    other: () => setStep('verify'),
    recovery: () => setStep('other'),
    new: () => setStep(usedRecovery ? 'other' : 'verify'),
    codeNew: () => setStep('new'),
  };
  useSubviewBack(stepBack[step] !== undefined, () => stepBack[step]?.());

  switch (step) {
    case 'check':
      return null;
    case 'verify':
      return (
        <VerifyCurrent
          masked={maskedCurrent}
          status={verifyStatus}
          rateLimitText={rateLimitText}
          noLockTip={noLockTip}
          expired={expired}
          onSend={() => void sendCurrent('WHATSAPP', 'verify')}
          onDontHave={() => setStep(hasRecoveryCode ? 'other' : 'cant')}
          onBack={onExit}
        />
      );
    case 'codeCurrent': {
      const sent = current.sent;
      return (
        <S02Code
          region={currentPhone?.region ?? DEFAULT_REGION}
          phone={currentPhone?.national ?? ''}
          channel={sent?.channel ?? 'WHATSAPP'}
          smsAvailable={sent?.smsAvailable ?? false}
          code={current.code}
          onCodeChange={current.setCode}
          onPaste={() => void onPasteCurrent()}
          status={current.status}
          resendSecondsLeft={current.resendLeft}
          onResend={(channel) => void sendCurrent(channel, 'code')}
          onVerify={() => void verifyCurrentCode()}
          onBack={() => {
            current.reset();
            setStep('verify');
          }}
          onChangeNumber={() => {}}
          onContactSupport={() => d.current.openSupport()}
          copy={{
            stepLabel: t('cn.step1'),
            title: t('cn.codeTitle'),
            subtitle: t(sent?.channel === 'SMS' ? 'cn.sentCurrentSms' : 'cn.sentCurrent', { phone: maskedCurrent }),
            changeNumberLabel: null,
            verifyLabel: t('cn.continue'),
            belowCodeLink: { label: t('cn.dontHave'), testID: 'cn-dont-have-2', onPress: () => setStep(hasRecoveryCode ? 'other' : 'cant') },
          }}
        />
      );
    }
    case 'other':
      return <OtherWays onRecovery={() => setStep('recovery')} onBack={() => setStep('verify')} />;
    case 'recovery':
      return (
        <A02Enter
          value={enterValue}
          onChange={(text) => {
            setEnterValue(formatRecoveryCode(text));
            setEnterError(null);
          }}
          error={enterError}
          submitting={submitting}
          onSubmit={() => void submitRecovery()}
          onBack={() => setStep('other')}
          onNoCode={() => setStep('cant')}
          onPaste={() => void d.current.readClipboard().then((text) => setEnterValue(formatRecoveryCode(text)))}
          copy={{ stepLabel: t('cn.step1'), title: t('cn.recoveryTitle'), lead: t('cn.recoveryLead'), noCodeLabel: t('cn.noRecovery'), submitLabel: t('cn.continue') }}
        />
      );
    case 'cant':
      return <CantChange supportLine={t('cn.cantSupportLine')} onSupport={() => d.current.openSupport()} onBack={onExit} />;
    case 'new':
      return (
        <NumberEntry
          testID="cn-new"
          headerTitle={t('cn.headerTitle')}
          stepLabel={t('cn.step2')}
          title={t('cn.newTitle')}
          lead={t('cn.newLead')}
          sameNumberText={t('cn.sameNumber')}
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
          onBack={() => setStep(usedRecovery ? 'other' : 'verify')}
        />
      );
    case 'codeNew': {
      const sent = fresh.sent;
      return (
        <S02Code
          region={newPhone?.region ?? region}
          phone={newPhone?.national ?? ''}
          channel={sent?.channel ?? 'WHATSAPP'}
          smsAvailable={sent?.smsAvailable ?? false}
          code={fresh.code}
          onCodeChange={fresh.setCode}
          onPaste={() => void onPasteNew()}
          status={fresh.status}
          resendSecondsLeft={fresh.resendLeft}
          onResend={(channel) => void sendNew(channel, 'code', newPhone ?? undefined)}
          onVerify={verifyNewCode}
          onBack={() => setStep('new')}
          onChangeNumber={() => {
            fresh.reset();
            setStep('new');
          }}
          onContactSupport={() => d.current.openSupport()}
          copy={{
            stepLabel: t('cn.step2'),
            title: t('cn.codeTitle'),
            subtitle: t(sent?.channel === 'SMS' ? 'cn.sentNewSms' : 'cn.sentNew', { phone: newPhone ? maskMobile(newPhone.region, newPhone.national) : '' }),
            changeNumberLabel: t('cn.wrongNumber'),
            verifyLabel: t('cn.continue'),
          }}
        />
      );
    }
    case 'confirm':
      return (
        <MoveConfirm
          testID="cn-confirm"
          headerTitle={t('cn.headerTitle')}
          fromTo={{ from: maskedCurrent, to: newPhone ? maskNewNumber(newPhone.region, newPhone.national) : '' }}
          stepLabel={t('cn.step3')}
          title={t('cn.confirmTitle')}
          body={t('cn.confirmBody', { phone: newPhone ? maskNewNumber(newPhone.region, newPhone.national) : '' })}
          note={t('cn.confirmNote')}
          mainLabel={t('cn.change')}
          busyLabel={t('cn.changing')}
          busy={moving}
          error={moveError}
          toast={toast}
          onMain={() => void confirm()}
          onCancel={cancelMove}
          onHideToast={() => setToast(null)}
        />
      );
    case 'newcode':
      // No back: the old code no longer works, so the only way on is the tick and Continue.
      return (
        <A02Show
          code={newCode}
          saved={saved}
          copied={copied}
          usedUp
          submitting={savingCode}
          error={saveFailed ? t('a02.savingFailed') : null}
          onCopy={() => {
            if (!newCode) return;
            void d.current.writeClipboard(newCode);
            setCopied(true);
            setSaved(true);
          }}
          onToggleSaved={() => setSaved((v) => !v)}
          onContinue={() => void finishNewCode()}
        />
      );
    case 'done':
      return <ChangeDone phone={doneNumber} onDone={onExit} />;
  }
}
