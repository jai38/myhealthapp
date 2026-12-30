// PR-04 Privacy & Security container (Screens A–D). Owns the state and the calls; the views are
// stateless. The risky actions (turn app lock off, make a new recovery code, sign out phones)
// ask first, then re-check with the phone's own prompt (PR-04 §6: choose, then prove). Nothing
// here logs: the recovery code is held in memory only until the person has saved it (rule 8).
import { useSubviewBack } from '../shell/useSubviewBack';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { t } from '../../design/strings';
import { accountSecurity } from '../../services/auth/account-security-client';
import type { AccountSecurityClient, SignedInDevice } from '../../services/auth/account-security-client';
import { recoveryCodeOf } from '../../services/auth/account-security-client';
import { getInstallId } from '../../services/auth/install-id';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import type { OtpChannel, RecoveryCodeInfo } from '../../services/auth/phone-auth-client';
import { authService } from '../../services/auth/auth-service';
import { dismissRootedCard, getRootedState } from '../../services/security/rooted';
import type { RootedState } from '../../services/security/rooted';
import { captureBlockable, getAllowScreenshots, setAllowScreenshots } from '../../services/security/screen-capture';
import { canUseAppLock, getLockAfter, isAppLockOn, lockMethod, setAppLock, setLockAfter, unlockWithDevice, withAyoreniOpenedUi } from '../../services/security/app-lock';
import type { LockAfter, LockMethod } from '../../services/security/app-lock';
import { A02Show } from '../signin/SecurityScreens';
import { S02Code } from '../signin/S02Code';
import { DEFAULT_REGION } from '../signin/countries';
import { splitE164 } from '../signin/phoneNumber';
import { CODE_LENGTH, codeFromPaste } from '../signin/signinModel';
import { useOtpPage } from './useOtpPage';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { WhoRow } from '../family/FamilyRows';
import { AppLockView, PhonesView, PrivacyHome, RecoveryView } from './PrivacySecurityViews';
import type { Load } from './PrivacySecurityViews';
import { lockMethodName, maskCurrentNumber } from './securityModel';

export type RecheckResult = 'ok' | 'cancelled' | 'noLock';
export type SecurityNote = 'cancelled' | 'noLock' | 'failed' | null;

/** The phone's own prompt (Face ID, fingerprint or PIN). A phone with no screen lock cannot answer it. */
export async function deviceRecheck(reason: string): Promise<RecheckResult> {
  if (!(await canUseAppLock())) return 'noLock';
  return (await unlockWithDevice(reason)) ? 'ok' : 'cancelled';
}

export interface PrivacyDeps {
  client: Pick<
    AccountSecurityClient,
    'account' | 'devices' | 'signOutDevice' | 'signOutOtherDevices' | 'makeRecoveryCode' | 'confirmRecoveryCode' | 'startChange' | 'verifyCurrent' | 'deliveryOf'
  >;
  /** The proof step that replacing a recovery code needs (H1): a code sent to the current number. */
  installId: () => Promise<string>;
  readClipboard: () => Promise<string>;
  pollMs: number;
  lock: {
    after: () => Promise<LockAfter>;
    setAfter: (choice: LockAfter) => Promise<void>;
    isOn: () => Promise<boolean>;
    set: (on: boolean) => Promise<void>;
    canUse: () => Promise<boolean>;
    method: () => Promise<LockMethod>;
  };
  /** Allow screenshots (per phone). `available` is false where the phone cannot block them, so the row is hidden. */
  screenshots: { available: () => boolean; allowed: () => Promise<boolean>; set: (allow: boolean) => Promise<void> };
  /** The rooted-phone card and line (per phone). */
  rooted: { state: () => Promise<RootedState>; dismiss: () => Promise<void> };
  recheck: (reason: string) => Promise<RecheckResult>;
  writeClipboard: (text: string) => Promise<unknown>;
  phone: () => string | undefined;
  now: () => Date;
  openPhoneSettings: () => void;
}

const defaultDeps: PrivacyDeps = {
  client: accountSecurity,
  lock: { after: getLockAfter, setAfter: setLockAfter, isOn: isAppLockOn, set: setAppLock, canUse: canUseAppLock, method: lockMethod },
  screenshots: { available: () => captureBlockable(), allowed: getAllowScreenshots, set: setAllowScreenshots },
  rooted: { state: getRootedState, dismiss: dismissRootedCard },
  installId: getInstallId,
  readClipboard: () => Clipboard.getStringAsync(),
  pollMs: 5000,
  recheck: deviceRecheck,
  writeClipboard: (text) => Clipboard.setStringAsync(text),
  phone: () => authService.getSession()?.phone,
  now: () => new Date(),
  openPhoneSettings: () => void withAyoreniOpenedUi(() => Linking.openSettings()).catch(() => {}),
};

type Screen = 'home' | 'lock' | 'recovery' | 'phones' | 'newcode' | 'proof';

export interface PrivacySecurityFlowProps {
  deps?: Partial<PrivacyDeps>;
  /** Back from Screen A. */
  onExit: () => void;
  onChangeNumber: () => void;
  onYourData?: () => void;
  /** For the dev preview, tests and the Notifications centre: open on a screen. */
  initialScreen?: Exclude<Screen, 'newcode' | 'proof'>;
  /**
   * The Notifications centre's "Not Me" (NB-01 v1.2): open Signed-in phones with this phone's sign-out sheet up.
   * Opens the sheet once the list has loaded; a phone that is gone (already signed out) opens only the list.
   */
  initialDeviceId?: string;
}

export function PrivacySecurityFlow({ deps: overrides, onExit, onChangeNumber, onYourData, initialScreen = 'home', initialDeviceId }: PrivacySecurityFlowProps) {
  const familyOn = useCurrentProfile().familyEnabled === true;
  const deps: PrivacyDeps = { ...defaultDeps, ...overrides };
  const d = useRef(deps);
  d.current = deps;

  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [load, setLoad] = useState<Load>('loading');
  const [recovery, setRecovery] = useState<RecoveryCodeInfo | null>(null);
  const [devices, setDevices] = useState<SignedInDevice[] | null>(null);
  const [lockOn, setLockOn] = useState(false);
  const [method, setMethod] = useState<LockMethod>('pin');
  const [canLock, setCanLock] = useState(true);
  const [confirmOff, setConfirmOff] = useState(false);
  const [removedSheet, setRemovedSheet] = useState(false);
  const [lockFailed, setLockFailed] = useState(false);
  const [lockAfter, setLockAfterState] = useState<LockAfter>('now');
  const [allowShots, setAllowShots] = useState(false);
  const [rooted, setRooted] = useState<RootedState>('hidden');
  const [makeSheet, setMakeSheet] = useState(false);
  const [note, setNote] = useState<SecurityNote>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [selected, setSelected] = useState<SignedInDevice | null>(null);
  const [confirmOne, setConfirmOne] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savingCode, setSavingCode] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const reload = useCallback(async () => {
    setLoad('loading');
    const dep = d.current;
    try {
      const [account, list, on, can, m, after, shots, rootedNow] = await Promise.all([
        dep.client.account(),
        dep.client.devices(),
        dep.lock.isOn(),
        dep.lock.canUse(),
        dep.lock.method(),
        dep.lock.after().catch((): LockAfter => 'now'),
        dep.screenshots.allowed().catch(() => false),
        dep.rooted.state().catch((): RootedState => 'hidden'),
      ]);
      setLockAfterState(after);
      setAllowShots(shots);
      setRooted(rootedNow);
      setRecovery(recoveryCodeOf(account));
      setDevices(list);
      setCanLock(can);
      setMethod(m);
      // The phone's screen lock was removed after app lock was turned on: there is nothing to
      // check against, so it turns itself off and says so once.
      if (on && !can) {
        await dep.lock.set(false);
        setLockOn(false);
        setRemovedSheet(true);
      } else {
        setLockOn(on);
      }
      setLoad('ready');
    } catch {
      setLoad('failed');
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // "Not Me" from the bell: select that phone once, as if it had been tapped in the list.
  const deviceOpened = useRef(false);
  useEffect(() => {
    if (!initialDeviceId || deviceOpened.current || !devices) return;
    deviceOpened.current = true;
    const target = devices.find((dev) => dev.id === initialDeviceId);
    if (target && !target.current) setSelected(target);
  }, [initialDeviceId, devices]);

  const refreshDevices = useCallback(async () => {
    try {
      setDevices(await d.current.client.devices());
    } catch {
      // The list keeps what it had; Try Again is on the screen.
    }
  }, []);

  const goHome = () => {
    setNote(null);
    setScreen('home');
  };
  // NAV-08: App lock, Recovery code and Signed-in phones are steps inside this screen; Back returns to its first view.
  // The code check goes back to Recovery code; the new code has no way back (the old one is already replaced).
  useSubviewBack(screen !== 'home', () => {
    if (screen === 'newcode') return;
    if (screen === 'proof') {
      otp.reset();
      setScreen('recovery');
    } else goHome();
  });

  // ---- B: app lock ----
  const onToggleLock = async (on: boolean) => {
    setLockFailed(false);
    if (on) {
      await d.current.lock.set(true);
      setLockOn(true);
    } else {
      setConfirmOff(true);
    }
  };
  const onTurnOff = async () => {
    setConfirmOff(false);
    const r = await d.current.recheck(t('lock.offReason'));
    if (r === 'ok') {
      await d.current.lock.set(false);
      setLockOn(false);
    } else {
      // Cancelled or failed at either step leaves it on.
      setLockFailed(true);
    }
  };

  const onToggleScreenshots = (allow: boolean) => {
    setAllowShots(allow);
    void d.current.screenshots.set(allow);
  };
  const onRootedOk = () => {
    setRooted('line');
    void d.current.rooted.dismiss();
  };

  // ---- C: recovery code ----
  const otp = useOtpPage({ now: () => d.current.now().getTime(), pollMs: deps.pollMs, delivery: (id) => d.current.client.deliveryOf(id) });
  const [proofExpired, setProofExpired] = useState(false);

  /** H1: replacing a code needs a code sent to the current number first. */
  const sendProof = async (channel: OtpChannel) => {
    const dep = d.current;
    otp.sending(channel);
    try {
      const r = await dep.client.startChange({ installId: await dep.installId(), channel });
      otp.onSent(r);
    } catch (e) {
      otp.onSendError(e);
    }
  };
  const startProof = () => {
    otp.reset();
    setScreen('proof');
    void sendProof('WHATSAPP');
  };
  const verifyProof = async () => {
    const sent = otp.sent;
    if (!sent || otp.code.length !== CODE_LENGTH) return;
    otp.setStatus({ kind: 'verifying' });
    try {
      const r = await d.current.client.verifyCurrent({ requestId: sent.requestId, code: otp.code });
      otp.setStatus({ kind: 'idle' });
      await makeCode(r.changeToken);
    } catch (e) {
      otp.onVerifyError(e);
    }
  };

  const makeCode = async (changeToken?: string) => {
    setMakeSheet(false);
    setNote(null);
    if (!changeToken) {
      const r = await d.current.recheck(t('rc.makeReason'));
      if (r !== 'ok') {
        setNote(r === 'noLock' ? 'noLock' : 'cancelled');
        return;
      }
      // A code that exists is replaced only after a code to the current number (H1).
      if (recovery?.state === 'set' || recovery?.state === 'unconfirmed') {
        setProofExpired(false);
        startProof();
        return;
      }
    }
    try {
      const code = await d.current.client.makeRecoveryCode(changeToken);
      setNewCode(code);
      setSaved(false);
      setCopied(false);
      setSaveFailed(false);
      setScreen('newcode');
    } catch (e) {
      const err = e instanceof PhoneAuthError ? e : null;
      if (err?.code === 'FRESH_PROOF_REQUIRED' && !changeToken) {
        setProofExpired(false);
        startProof();
      } else if (changeToken && (err?.code === 'CHANGE_TOKEN_EXPIRED' || err?.code === 'NOT_FOUND' || err?.code === 'FRESH_PROOF_REQUIRED')) {
        // The proof ran out: ask for a new code.
        setProofExpired(true);
        startProof();
      } else {
        setScreen('recovery');
        setNote('failed');
      }
    }
  };
  const onMake = () => {
    // The confirm sheet is only for replacing a code that exists.
    if (recovery?.state === 'none') void makeCode();
    else setMakeSheet(true);
  };
  const onCodeDone = async () => {
    setSavingCode(true);
    setSaveFailed(false);
    try {
      await d.current.client.confirmRecoveryCode();
      setNewCode(null);
      setScreen('recovery');
      await reload();
      setToast(t('rc.saved'));
    } catch {
      setSaveFailed(true);
    } finally {
      setSavingCode(false);
    }
  };

  // ---- D: phones ----
  const signOutOne = async () => {
    const target = selected;
    if (!target) return;
    setConfirmOne(false);
    setSelected(null);
    setNote(null);
    const r = await d.current.recheck(t('dev.recheckReason'));
    if (r !== 'ok') {
      setNote(r === 'noLock' ? 'noLock' : 'cancelled');
      return;
    }
    try {
      await d.current.client.signOutDevice(target.id);
      setToast(t('dev.signedOutToast', { phone: target.platform === 'web' ? t('dev.webBrowser') : target.label }));
    } catch (e) {
      // Already gone (404): the list refreshes silently.
      if (!(e instanceof PhoneAuthError && e.code === 'NOT_FOUND')) setNote('failed');
    }
    await refreshDevices();
  };
  const signOutAll = async () => {
    setConfirmAll(false);
    setNote(null);
    const r = await d.current.recheck(t('dev.recheckReason'));
    if (r !== 'ok') {
      setNote(r === 'noLock' ? 'noLock' : 'cancelled');
      return;
    }
    try {
      await d.current.client.signOutOtherDevices();
      setToast(t('dev.allSignedOutToast'));
    } catch {
      setNote('failed');
    }
    await refreshDevices();
  };

  const now = deps.now();
  switch (screen) {
    case 'home':
      return (
        <PrivacyHome
          load={load}
          lockOn={lockOn}
          lockMethod={lockMethodName(method)}
          phoneMasked={maskCurrentNumber(deps.phone())}
          recovery={recovery}
          devices={devices}
          now={now}
          rootedCard={rooted === 'card'}
          onRootedOk={onRootedOk}
          onBack={onExit}
          onLock={() => setScreen('lock')}
          onPhone={onChangeNumber}
          onRecovery={() => setScreen('recovery')}
          onPhones={() => setScreen('phones')}
          onYourData={onYourData}
          whoRow={familyOn ? <WhoRow /> : undefined}
          onRetry={() => void reload()}
        />
      );
    case 'lock':
      return (
        <AppLockView
          on={lockOn}
          method={lockMethodName(method)}
          canLock={canLock}
          confirmOff={confirmOff}
          removedSheet={removedSheet}
          failed={lockFailed}
          lockAfter={lockAfter}
          onLockAfter={(choice) => {
            setLockAfterState(choice);
            void d.current.lock.setAfter(choice);
          }}
          screenshots={deps.screenshots.available() ? { allowed: allowShots, onToggle: onToggleScreenshots } : undefined}
          rootedLine={rooted === 'line'}
          onBack={goHome}
          onToggle={(on) => void onToggleLock(on)}
          onKeepOn={() => setConfirmOff(false)}
          onTurnOff={() => void onTurnOff()}
          onOpenSettings={() => d.current.openPhoneSettings()}
          onDismissRemoved={() => setRemovedSheet(false)}
        />
      );
    case 'recovery':
      return (
        <RecoveryView
          load={load}
          info={recovery}
          now={now}
          sheet={makeSheet}
          note={note}
          toast={toast !== null}
          onBack={goHome}
          onMake={onMake}
          onConfirmMake={() => void makeCode()}
          onCancelSheet={() => setMakeSheet(false)}
          onRetry={() => void reload()}
          onHideToast={() => setToast(null)}
        />
      );
    case 'phones':
      return (
        <PhonesView
          load={load}
          devices={devices ?? []}
          now={now}
          selected={selected}
          confirmOne={confirmOne}
          confirmAll={confirmAll}
          note={note}
          toast={toast}
          onBack={goHome}
          onSelect={(dev) => {
            setNote(null);
            setSelected(dev);
          }}
          onCloseSheet={() => setSelected(null)}
          onAskSignOut={() => setConfirmOne(true)}
          onConfirmOne={() => void signOutOne()}
          onAskSignOutAll={() => setConfirmAll(true)}
          onConfirmAll={() => void signOutAll()}
          onCancelConfirm={() => {
            setConfirmOne(false);
            setConfirmAll(false);
            setSelected(null);
          }}
          onRetry={() => void reload()}
          onHideToast={() => setToast(null)}
        />
      );
    case 'proof': {
      const sent = otp.sent;
      const phone = splitE164(deps.phone());
      const masked = maskCurrentNumber(deps.phone());
      return (
        <S02Code
          region={phone?.region ?? DEFAULT_REGION}
          phone={phone?.national ?? ''}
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
          onResend={(channel) => void sendProof(channel)}
          onVerify={() => void verifyProof()}
          onBack={() => {
            otp.reset();
            setScreen('recovery');
          }}
          onChangeNumber={() => {}}
          onContactSupport={() => {}}
          copy={{
            title: t('rc.proofTitle'),
            subtitle: proofExpired ? t('rc.proofExpired') : t(sent?.channel === 'SMS' ? 'rc.proofSentSms' : 'rc.proofSent', { phone: masked }),
            changeNumberLabel: null,
            verifyLabel: t('cn.continue'),
          }}
        />
      );
    }
    case 'newcode':
      // No back and no close: the old code is already replaced, so the only way out is the tick and Continue.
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
          onContinue={() => void onCodeDone()}
        />
      );
  }
}
