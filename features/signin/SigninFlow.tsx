// The Phase 5 sign-in flow container: S01 → S02 → S03 → A01 → A02, and the new-phone path
// A03 → A02 enter. It drives signinReducer with the API results and keeps the views stateless.
// Reached only behind the dev switch (services/config/phoneSignIn.ts) until backend PR #12 is
// live. Nothing here logs: numbers, codes, names and recovery codes never reach a log (rule 8).
import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { BackHandler, Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { t } from '../../design/strings';
import { authService } from '../../services/auth/auth-service';
import { getInstallId } from '../../services/auth/install-id';
import { PhoneAuthError, phoneAuthClient } from '../../services/auth/phone-auth-client';
import type { InactiveOutcome, OtpChannel, SignedIn } from '../../services/auth/phone-auth-client';
import { currentDevice } from '../../services/auth/device-info';
import { SUPPORT_EMAIL } from '../../services/config/support';
import { setAppLock } from '../../services/security/app-lock';
import { INITIAL_SIGNIN, signinReducer } from './signinFlow';
import type { SigninEvent, SigninState } from './signinFlow';
import {
  CODE_LENGTH,
  EMPTY_S03,
  TERMS_VERSION,
  accountBody,
  canContinueS01,
  codeFromPaste,
  formatRecoveryCode,
  isUnder18,
  resendSecondsLeft,
  validateS03,
} from './signinModel';
import type { S03Form } from './signinModel';
import { DEFAULT_REGION, countryOf, deviceRegion } from './countries';
import type { Region } from './countries';
import { waitWords } from './signinModel';
import { fieldDigits, maskMobile, splitE164, parseFieldNumber } from './phoneNumber';
import type { PhoneNumber } from './phoneNumber';
import { S01MobileNumber } from './S01MobileNumber';
import type { S01Status } from './S01MobileNumber';
import { S02Code } from './S02Code';
import type { S02Status } from './S02Code';
import { S03CreateAccount } from './S03CreateAccount';
import type { S03Status } from './S03CreateAccount';
import { A01Offer, A02Enter, A02Show, A03Check, A03Hidden, A04Under18 } from './SecurityScreens';
import { DeletionScheduled, NotMyAccount, ReactivatePrompt, RestorePrompt } from './ComingBackScreens';
import type { ComeBackStatus } from './ComingBackScreens';
import { purgeDateText } from '../account/closeAccountModel';
import { accountSecurity } from '../../services/auth/account-security-client';
import type { AccountSecurityClient, SignedInDevice } from '../../services/auth/account-security-client';
import { SignOutOthers } from '../security/SignOutOthers';
import { ClaimStep } from '../family/ClaimStep';
import { AfterClaimStep } from '../family/AfterClaimStep';
import { claimedSession } from '../family/claimSession';
import { dismissClaimOffer } from '../../services/family/claim-offer';
import { notifyAccountChanged } from '../../services/auth/account-changes';
import { RecoverFlow } from '../security/RecoverFlow';
import type { RecoverDeps } from '../security/RecoverFlow';
import { useOtpPage } from '../security/useOtpPage';
import { HealthProfileFlow } from '../healthProfile/HealthProfileFlow';
import type { HealthProfileStore } from '../../services/profile/health-profile-service';

export interface SigninDeps {
  client: typeof phoneAuthClient;
  auth: Pick<typeof authService, 'signInWithPhone' | 'markProfileComplete' | 'finishOnboarding' | 'getSession' | 'logout'> & Partial<Pick<typeof authService, 'setOnboardingStep'>>;
  installId: () => Promise<string>;
  readClipboard: () => Promise<string>;
  writeClipboard: (text: string) => Promise<unknown>;
  openSupport: () => void;
  setAppLock: (on: boolean) => Promise<void>;
  now: () => number;
  /** The region S01 opens on (always India). */
  region: () => Region;
  /** How often S02 asks whether the code was delivered (the late "no WhatsApp"). */
  pollMs: number;
  /** S04 after S03 for a new account; the shared store unless a test passes its own. */
  healthProfileStore?: HealthProfileStore;
  /** P02: the recover flow's own calls, for tests. */
  recover?: Partial<RecoverDeps>;
  /** PR-04 §5: the signed-in phones, after a new-phone sign-in. */
  security: Pick<AccountSecurityClient, 'devices' | 'signOutDevice' | 'startChange' | 'verifyCurrent' | 'deliveryOf'>;
}

const defaultDeps: SigninDeps = {
  client: phoneAuthClient,
  auth: authService,
  installId: getInstallId,
  readClipboard: () => Clipboard.getStringAsync(),
  writeClipboard: (text) => Clipboard.setStringAsync(text),
  openSupport: () => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => {}),
  setAppLock,
  now: () => Date.now(),
  region: deviceRegion,
  pollMs: 5000,
  security: accountSecurity,
};

/** A number from its country and national digits (what the flow state keeps). */
function toPhone(region: Region, national: string): PhoneNumber {
  return { region, national, e164: `+${countryOf(region).dial}${national}` };
}

function todayParts(ms: number) {
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

export interface SigninFlowProps {
  deps?: Partial<SigninDeps>;
  /** Resume a phone session whose onboarding isn't finished (the app was closed part-way). */
  resume?: boolean;
  /** Close (A04 Close): leave the flow without an account. */
  onExit?: () => void;
  /** Shown at the top of S01 after a refused refresh (ED-01 §4). */
  notice?: React.ReactNode;
}

export function SigninFlow({ deps: overrides, resume = false, onExit, notice }: SigninFlowProps) {
  const deps: SigninDeps = { ...defaultDeps, ...overrides };
  const depsRef = useRef(deps);
  depsRef.current = deps;

  const [state, dispatch] = useReducer(signinReducer, undefined, (): SigninState => {
    if (!resume) return INITIAL_SIGNIN;
    const s = deps.auth.getSession();
    const split = splitE164(s?.phone);
    const phone = split?.national ?? null;
    const region = split?.region ?? DEFAULT_REGION;
    // Profile not finished: back to S03, then A01 and A02 as for a new account.
    // An email account (T01-23) has only its details to finish: no health profile step or recovery code.
    if (s && s.profileComplete === false) return { ...INITIAL_SIGNIN, step: 'S03', phone, region, isNewUser: s.kind === 'phone' || Boolean(phone) };
    // DA-04: closed on S04 before answering it: back to S04, not past it.
    if (s?.onboarding === 'pending' && s.onboardingStep === 'S04') return { ...INITIAL_SIGNIN, step: 'S04', phone, region, isNewUser: true };
    // Closed during the steps after S03 (T3-27): the lock offer and recovery code are still to do.
    if (s?.onboarding === 'pending') return { ...INITIAL_SIGNIN, step: 'A01_OFFER', phone, region, isNewUser: true };
    return { ...INITIAL_SIGNIN, step: 'DONE', phone, region };
  });

  // S01
  const [phoneField, setPhoneField] = useState(state.phone ?? '');
  const [region, setRegion] = useState<Region>(() => (state.phone ? state.region : deps.region()));
  const [terms, setTerms] = useState(false);
  const [s01, setS01] = useState<S01Status>('idle');
  const [outageSms, setOutageSms] = useState(false);
  const [sendingBy, setSendingBy] = useState<OtpChannel>('WHATSAPP');
  // WhatsApp was tried for this number and could not deliver; `sms` says whether SMS may be offered.
  const [noWhatsappFor, setNoWhatsappFor] = useState<{ key: string; sms: boolean } | null>(null);
  const [cooldownEndsAt, setCooldownEndsAt] = useState<number | null>(null);
  const [rateLimitText, setRateLimitText] = useState<string | undefined>(undefined);
  // The last code that went out and can still be entered. A limit on asking again goes back to it instead of leaving
  // the person on S01 with a wait (T3-15). Dropped once that code can no longer work.
  const lastSent = useRef<{ key: string; expiresAtMs: number; action: Extract<SigninEvent, { type: 'CODE_SENT' }> } | null>(null);
  // One code request at a time: two taps before the button greys out must not ask twice.
  const requesting = useRef(false);
  // S02
  const [code, setCode] = useState('');
  const [s02, setS02] = useState<S02Status>({ kind: 'idle' });
  const [nowMs, setNowMs] = useState(deps.now());
  // S03
  const [form, setForm] = useState<S03Form>(EMPTY_S03);
  const [showErrors, setShowErrors] = useState(false);
  const [s03, setS03] = useState<S03Status>('idle');
  const [dobOpen, setDobOpen] = useState(false);
  // A01, A02
  const [lockOn, setLockOn] = useState(true);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [codeSaved, setCodeSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [enterValue, setEnterValue] = useState('');
  const [enterError, setEnterError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savingCode, setSavingCode] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [others, setOthers] = useState<SignedInDevice[]>([]);
  const [signedOutIds, setSignedOutIds] = useState<ReadonlySet<string>>(new Set());
  const [confirmingOther, setConfirmingOther] = useState<SignedInDevice | null>(null);
  // D4: how the last Reactivate, Restore, Delete Instead or Keep Deletion tap went.
  const [comeBack, setComeBack] = useState<ComeBackStatus>('idle');

  // The S02 timer.
  useEffect(() => {
    if (state.step !== 'S02') return undefined;
    const id = setInterval(() => setNowMs(depsRef.current.now()), 1000);
    return () => clearInterval(id);
  }, [state.step]);

  // S02: "no WhatsApp on this number" arrives late (api.md). Poll while the code is pending.
  useEffect(() => {
    if (state.step !== 'S02' || !state.requestId) return undefined;
    const requestId = state.requestId;
    const key = `${state.region}:${state.phone}`;
    let stopped = false;
    const id = setInterval(async () => {
      try {
        const { delivery, smsAvailable } = await depsRef.current.client.delivery(requestId);
        if (stopped) return;
        if (typeof smsAvailable === 'boolean') dispatch({ type: 'SMS_AVAILABILITY', value: smsAvailable });
        if (delivery === 'WHATSAPP_UNAVAILABLE' && state.channel === 'WHATSAPP') {
          lastSent.current = null;
          setS02({ kind: 'noWhatsapp' });
          setNoWhatsappFor({ key, sms: smsAvailable ?? state.smsAvailable });
        } else if (delivery === 'FAILED') {
          lastSent.current = null;
          setS02((cur) => (cur.kind === 'idle' ? { kind: 'sendFailed' } : cur));
        }
        if (delivery !== 'PENDING' && delivery !== 'SENT') clearInterval(id);
      } catch {
        // A failed poll changes nothing; the next one tries again.
      }
    }, depsRef.current.pollMs);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [state.step, state.requestId, state.phone, state.region, state.channel, state.smsAvailable]);

  // When the flow ends, the app opens (the gate shows the tabs).
  useEffect(() => {
    if (state.step === 'DONE' && depsRef.current.auth.getSession()) void depsRef.current.auth.finishOnboarding();
  }, [state.step]);

  // A02 show: the code is made only when the person asks for one (T3-34). A code made just by opening the screen stayed
  // on the account after Skip, and a new phone then asked for a code nobody had saved.
  const [makingCode, setMakingCode] = useState(false);
  const [makeFailed, setMakeFailed] = useState(false);
  // The app was closed on the code screen: the unsaved code on the account is replaced only after a code to this
  // number (H1), as in Privacy & Security.
  const [proving, setProving] = useState(false);
  const proof = useOtpPage({ now: () => depsRef.current.now(), pollMs: deps.pollMs, delivery: (id) => depsRef.current.security.deliveryOf(id) });
  const onSetUpCode = async (changeToken?: string) => {
    const token = depsRef.current.auth.getSession()?.accessToken;
    if (!token || makingCode) return;
    setMakingCode(true);
    setMakeFailed(false);
    try {
      setRecoveryCode(await depsRef.current.client.createRecoveryCode(token, undefined, changeToken));
      setProving(false);
    } catch (e) {
      if (e instanceof PhoneAuthError && e.code === 'FRESH_PROOF_REQUIRED' && !changeToken) {
        proof.reset();
        setProving(true);
        void sendProof('WHATSAPP');
      } else {
        setProving(false);
        setMakeFailed(true);
      }
    } finally {
      setMakingCode(false);
    }
  };
  const sendProof = async (channel: OtpChannel) => {
    const d = depsRef.current;
    proof.sending(channel);
    try {
      proof.onSent(await d.security.startChange({ installId: await d.installId(), channel }));
    } catch (e) {
      proof.onSendError(e);
    }
  };
  const verifyProof = async () => {
    const sent = proof.sent;
    if (!sent || proof.code.length !== CODE_LENGTH) return;
    proof.setStatus({ kind: 'verifying' });
    try {
      const r = await depsRef.current.security.verifyCurrent({ requestId: sent.requestId, code: proof.code });
      proof.setStatus({ kind: 'idle' });
      await onSetUpCode(r.changeToken);
    } catch (e) {
      proof.onVerifyError(e);
    }
  };

  // ---- S01 ----------------------------------------------------------------------------------

  const sendCode = useCallback(async (phone: PhoneNumber, channel: OtpChannel, from: 'S01' | 'S02') => {
    if (requesting.current) return;
    requesting.current = true;
    const d = depsRef.current;
    if (from === 'S01') {
      setSendingBy(channel);
      setS01('sending');
    } else {
      setS02({ kind: 'sending', by: channel });
    }
    try {
      const r = await d.client.requestCode({ phone: phone.e164, installId: await d.installId(), termsVersion: TERMS_VERSION, channel });
      setCode('');
      setS02({ kind: 'idle' });
      setCooldownEndsAt(null);
      setNowMs(d.now());
      const action = {
        type: 'CODE_SENT' as const,
        phone: phone.national,
        region: phone.region,
        channel: r.channel,
        smsAvailable: r.smsAvailable ?? false,
        requestId: r.requestId,
        sentAtMs: d.now(),
        resendAfterSeconds: r.resendAfterSeconds,
      };
      lastSent.current = { key: `${phone.region}:${phone.national}`, expiresAtMs: action.sentAtMs + r.expiresInSeconds * 1000, action };
      dispatch(action);
      setS01('idle');
    } catch (e) {
      const err = e instanceof PhoneAuthError ? e : null;
      const code = err?.code ?? 'SERVER';
      const key = `${phone.region}:${phone.national}`;
      if (code === 'WHATSAPP_UNAVAILABLE') {
        // The number has no WhatsApp. SMS is offered only when the server says it is switched on.
        lastSent.current = null;
        setNoWhatsappFor({ key, sms: err?.details.smsAvailable === true });
        if (from === 'S01') setS01('idle');
        else setS02({ kind: 'noWhatsapp' });
        return;
      }
      if (from === 'S02') {
        if (code === 'NETWORK') setS02({ kind: 'noInternet' });
        else if (code === 'RATE_LIMITED' && err?.details.reason === 'RESEND_TOO_SOON') setS02({ kind: 'idle' });
        else if (code === 'RATE_LIMITED') {
          setCooldownEndsAt(d.now() + (err?.details.retryAfterSeconds ?? 600) * 1000);
          setNowMs(d.now());
          setS02({ kind: 'idle' });
        } else setS02({ kind: 'sendFailed' });
        return;
      }
      if (code === 'RATE_LIMITED') {
        const reason = err?.details.reason;
        const tooSoon = reason === 'RESEND_TOO_SOON';
        const last = lastSent.current;
        // A locked number can't verify anything, so there is nothing to go back to.
        if (reason !== 'NUMBER_LOCKED' && last?.key === key && d.now() < last.expiresAtMs) {
          // The code asked for earlier is still good: back to it. A longer limit keeps Resend waiting.
          setS02({ kind: 'idle' });
          setCooldownEndsAt(tooSoon ? null : d.now() + (err?.details.retryAfterSeconds ?? 600) * 1000);
          setNowMs(d.now());
          dispatch(last.action);
          setS01('idle');
          return;
        }
        setRateLimitText(t(tooSoon ? 's01.tooSoon' : 's01.rateLimited', { wait: waitWords(err?.details.retryAfterSeconds) }));
      }
      if (code === 'OTP_UNAVAILABLE') setOutageSms(err?.details.smsAvailable === true);
      setS01(
        code === 'INVALID_PHONE' || code === 'VALIDATION_ERROR'
          ? 'invalid'
          : code === 'RATE_LIMITED'
            ? 'rateLimited'
            : code === 'COUNTRY_NOT_SUPPORTED'
              ? 'countryUnsupported'
              : code === 'OTP_UNAVAILABLE'
              ? 'unavailable'
              : code === 'NETWORK'
                ? 'noInternet'
                : 'failed',
      );
    } finally {
      requesting.current = false;
    }
  }, []);

  const fieldKey = `${region}:${phoneField}`;
  /** A01: ask the server again with the number that is typed. */
  const onS01CheckAgain = () => {
    const phone = parseFieldNumber(phoneField, region);
    if (!phone || !terms) {
      setS01('idle');
      return;
    }
    void sendCode(phone, 'WHATSAPP', 'S01');
  };
  const noWhatsappHere = noWhatsappFor?.key === fieldKey;

  /** S01 Continue: the number is checked now, not while typing. WhatsApp is always tried first. */
  const onS01Continue = () => {
    const phone = parseFieldNumber(phoneField, region);
    if (!phone) {
      setS01('invalid');
      return;
    }
    if (!canContinueS01(phoneField, terms)) return;
    void sendCode(phone, 'WHATSAPP', 'S01');
  };

  /** S01 "Send Code by SMS": only offered after WhatsApp could not deliver to this number. */
  const onS01Sms = () => {
    const phone = parseFieldNumber(phoneField, region);
    const offered = (noWhatsappHere && noWhatsappFor?.sms === true) || (s01 === 'unavailable' && outageSms);
    if (!phone || !terms || !offered) return;
    void sendCode(phone, 'SMS', 'S01');
  };

  // ---- S02 ----------------------------------------------------------------------------------

  const finishSignIn = useCallback(async (r: SignedIn, opts: { recovered?: boolean; newCode?: string } = {}) => {
    const d = depsRef.current;
    const me = await d.client.me(r.accessToken);
    // A waiting handover keeps the flow open, or the app would open over the claim step.
    const pending = r.isNewUser || !r.profileComplete || Boolean(r.recoveryCodeUsed) || Boolean(r.claimAvailable);
    await d.auth.signInWithPhone({
      accessToken: r.accessToken,
      refreshToken: r.refreshToken,
      expiresAt: r.expiresAt,
      userId: me.userId,
      patientProfileId: me.patientProfileId,
      phone: me.phone,
      fullName: me.fullName,
      profileComplete: r.profileComplete,
      onboarding: pending ? 'pending' : 'done',
    });
    // P02: the move already issued the new code, shown once on A02. POST /auth/recovery-code is not called.
    if (opts.newCode) setRecoveryCode(opts.newCode);
    dispatch({ type: 'SIGNED_IN', isNewUser: r.isNewUser, profileComplete: r.profileComplete, recoveryCodeUsed: r.recoveryCodeUsed, recovered: opts.recovered, claimAvailable: r.claimAvailable });
  }, []);

  /** D4: the account is deactivated or waiting for deletion. Shows the prompt; keeps the action token in memory only. */
  const onInactive = useCallback((r: InactiveOutcome) => {
    setComeBack('idle');
    setS02({ kind: 'idle' });
    dispatch({ type: 'INACTIVE', kind: r.status === 'RESTORE_REQUIRED' ? 'restore' : 'reactivate', actionToken: r.actionToken, purgeAfter: r.purgeAfter });
  }, []);

  const verify = useCallback(
    async (value: string) => {
      const d = depsRef.current;
      if (value.length !== CODE_LENGTH || !state.requestId) return;
      setS02({ kind: 'verifying' });
      try {
        const r = await d.client.verify(state.requestId, value, currentDevice(await d.installId()));
        // The code is used up.
        lastSent.current = null;
        if (r.status === 'SIGNED_IN') {
          setS02({ kind: 'verified' });
          // "Mobile number verified" for about 0.6 s, then on.
          await new Promise((res) => setTimeout(res, 600));
          await finishSignIn(r);
        } else if (r.status === 'SECOND_FACTOR_REQUIRED') {
          dispatch({ type: 'SECOND_FACTOR', secondFactorToken: r.secondFactorToken, withoutCode: r.withoutCode });
        } else if (r.status === 'REACTIVATE_REQUIRED' || r.status === 'RESTORE_REQUIRED') {
          // D4: no session. The person is asked, and nothing comes back without a tap.
          onInactive(r);
        } else {
          dispatch({ type: 'SUPPORT_REQUIRED' });
        }
      } catch (e) {
        const err = e instanceof PhoneAuthError ? e : null;
        // A wrong code stays in the boxes, outlined red, so the person can see which digit to fix (A-S02-01).
        if (err?.code !== 'WRONG_CODE') setCode('');
        if (err?.code === 'CODE_EXPIRED' || err?.code === 'LOCKED') lastSent.current = null;
        if (err?.code === 'WRONG_CODE') setS02({ kind: 'wrong', attemptsLeft: err.details.attemptsLeft ?? 0 });
        else if (err?.code === 'CODE_EXPIRED') setS02({ kind: 'expired' });
        else if (err?.code === 'LOCKED' && (err.details.retryAfterSeconds ?? 0) > 0) {
          setCooldownEndsAt(d.now() + (err.details.retryAfterSeconds ?? 0) * 1000);
          setNowMs(d.now());
          setS02({ kind: 'idle' });
        } else if (err?.code === 'LOCKED') setS02({ kind: 'locked' });
        else if (err?.code === 'NETWORK') setS02({ kind: 'noInternet' });
        else setS02({ kind: 'sendFailed' });
      }
    },
    [state.requestId, finishSignIn, onInactive],
  );

  const onPaste = async () => {
    const found = codeFromPaste(await depsRef.current.readClipboard());
    if (!found) return;
    setCode(found);
    // Paste fills all six boxes and verifies at once (S02).
    void verify(found);
  };

  // ---- S03 ----------------------------------------------------------------------------------

  const onS03Continue = async () => {
    const d = depsRef.current;
    const today = todayParts(d.now());
    setShowErrors(true);
    if (Object.keys(validateS03(form, today)).length > 0) return;
    // Under 18: A04, and nothing entered is sent or stored.
    if (form.dateOfBirth && isUnder18(form.dateOfBirth, today)) {
      setForm(EMPTY_S03);
      setShowErrors(false);
      dispatch({ type: 'UNDER_18' });
      return;
    }
    const token = d.auth.getSession()?.accessToken;
    if (!token) return;
    setS03('saving');
    try {
      await d.client.saveAccount(token, accountBody(form));
      // DA-04, T02-22: remember that S04 is still to answer BEFORE the profile counts as complete, so reopening or
      // remounting between the two never skips it.
      if (state.isNewUser) await d.auth.setOnboardingStep?.('S04');
      await d.auth.markProfileComplete(form.fullName.trim());
      setS03('idle');
      dispatch({ type: 'ACCOUNT_SAVED' });
    } catch (e) {
      if (e instanceof PhoneAuthError && e.code === 'UNDER_18') {
        setForm(EMPTY_S03);
        setShowErrors(false);
        setS03('idle');
        dispatch({ type: 'UNDER_18' });
      } else if (e instanceof PhoneAuthError && e.code === 'UNKNOWN_NOTICE_VERSION') {
        setS03('updateApp');
      } else {
        setS03('saveFailed');
      }
    }
  };

  // ---- A01, A02, A03 -------------------------------------------------------------------------

  const onA01 = async (on: boolean) => {
    await depsRef.current.setAppLock(on);
    dispatch({ type: 'APP_LOCK_DECIDED' });
  };

  const onCopy = async () => {
    if (!recoveryCode) return;
    await depsRef.current.writeClipboard(recoveryCode);
    setCopied(true);
    setCodeSaved(true);
  };

  const onEnterSubmit = async () => {
    const d = depsRef.current;
    if (!state.secondFactorToken) return;
    setSubmitting(true);
    setEnterError(null);
    try {
      const r = await d.client.secondFactor(state.secondFactorToken, enterValue);
      if (r.status === 'SIGNED_IN') await finishSignIn(r);
      else {
        // A new phone on a closed account: the second factor came first (A03), and now the prompt (D4).
        setEnterValue('');
        onInactive(r);
      }
    } catch (e) {
      const err = e instanceof PhoneAuthError ? e : null;
      if (err?.code === 'WRONG_RECOVERY_CODE') {
        const left = err.details.attemptsLeft;
        setEnterError(typeof left === 'number' && left > 0 ? t('a02.wrongLeft', { count: String(left) }) : t('a02.wrong'));
      } else if (err?.code === 'CHALLENGE_EXPIRED' || err?.code === 'LOCKED') {
        setEnterError(t('a02.expired'));
      } else {
        setEnterError(t('s02.noInternet'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  /** A02 Continue: tell the server the code is saved (PR-04 "not confirmed"), then on. */
  const onCodeSaved = async () => {
    const d = depsRef.current;
    const token = d.auth.getSession()?.accessToken;
    setSavingCode(true);
    setSaveFailed(false);
    try {
      // The code is treated as saved only once the server has taken the confirmation.
      if (token) await d.client.confirmRecoveryCode?.(token);
      setRecoveryCode(null);
      // After a new-phone sign-in, other signed-in phones may be ones the person no longer has.
      let list: SignedInDevice[] = [];
      if (state.recoveryCodeUsed && !state.recovered) {
        try {
          list = (await d.security.devices()).filter((x) => !x.current);
        } catch {
          list = [];
        }
      }
      setOthers(list);
      dispatch({ type: 'RECOVERY_CODE_SAVED', hasOtherPhones: list.length > 0 });
    } catch {
      setSaveFailed(true);
    } finally {
      setSavingCode(false);
    }
  };

  const onSignOutOther = async () => {
    const target = confirmingOther;
    if (!target) return;
    setConfirmingOther(null);
    try {
      await depsRef.current.security.signOutDevice(target.id);
    } catch (e) {
      // Already gone (404) counts as signed out; anything else leaves the row as it was.
      if (!(e instanceof PhoneAuthError && e.code === 'NOT_FOUND')) return;
    }
    setSignedOutIds((cur) => new Set(cur).add(target.id));
  };

  // ---- D4: Reactivate, Restore, Delete Instead, Keep Deletion ----------------------------------------

  /** Maps a failed coming-back call. 410 means the token ran out; a 404 on Restore means the 30 days are over. */
  const comeBackFailure = (e: unknown, restoring: boolean): ComeBackStatus => {
    const err = e instanceof PhoneAuthError ? e : null;
    if (err?.code === 'ACTION_TOKEN_EXPIRED') return 'expired';
    if (err?.code === 'NOT_FOUND') return restoring ? 'gone' : 'expired';
    return 'failed';
  };

  const onComeBack = async (kind: 'reactivate' | 'restore') => {
    const d = depsRef.current;
    if (!state.actionToken) return;
    setComeBack('working');
    try {
      const r = kind === 'restore' ? await d.client.restore(state.actionToken) : await d.client.reactivate(state.actionToken);
      setComeBack('idle');
      // Signs in this phone. Reminders stay off on the server until the person checks their schedule (D5).
      await finishSignIn(r);
    } catch (e) {
      setComeBack(comeBackFailure(e, kind === 'restore'));
    }
  };

  const onCloseInstead = async (kind: 'deleteInstead' | 'keepDeletion') => {
    const d = depsRef.current;
    if (!state.actionToken) return;
    setComeBack('working');
    try {
      const r = kind === 'deleteInstead' ? await d.client.deleteInstead(state.actionToken) : await d.client.keepDeletion(state.actionToken);
      setComeBack('idle');
      dispatch({ type: 'ACCOUNT_CLOSING', purgeAfter: r.purgeAfter });
    } catch (e) {
      setComeBack(comeBackFailure(e, kind === 'keepDeletion'));
    }
  };

  const signInAgain = () => {
    setComeBack('idle');
    setCode('');
    dispatch({ type: 'RESTART' });
  };

  const onNoCode = () => {
    if (state.withoutCode === 'CONTACT_SUPPORT') depsRef.current.openSupport();
    else dispatch({ type: 'NO_RECOVERY_CODE' });
  };

  /** S02's own Back. A02: nothing from this code attempt is kept: not the digits, the error, nor a cooldown. */
  const backFromCode = () => {
    setCode('');
    setS02({ kind: 'idle' });
    setCooldownEndsAt(null);
    dispatch({ type: 'BACK' });
  };

  // T09-03: Android Back does one step, like the screen's own back, and leaves the app only from S01. After the code
  // is accepted (S03 onwards) there is no earlier step to return to, so Back does nothing rather than leave.
  const hardwareBack = useRef<() => boolean>(() => false);
  hardwareBack.current = () => {
    switch (state.step) {
      case 'S01':
      case 'DONE':
        return false;
      case 'S02':
        if (s02.kind !== 'verifying' && s02.kind !== 'verified') backFromCode();
        return true;
      case 'A02_SHOW':
        if (proving) {
          proof.reset();
          setProving(false);
        }
        return true;
      case 'REACTIVATE':
      case 'RESTORE':
      case 'CLOSING':
        signInAgain();
        return true;
      case 'A03_CHECK':
      case 'A03_HIDDEN':
      case 'A02_ENTER':
      case 'A04':
      case 'NOT_MINE':
        dispatch({ type: 'BACK' });
        return true;
      default:
        return true;
    }
  };
  // Registered once, so a screen inside the flow that registers later (Recover's own steps) is asked first.
  useEffect(() => {
    const sub = BackHandler?.addEventListener('hardwareBackPress', () => hardwareBack.current());
    return () => sub?.remove();
  }, []);

  // ---- render --------------------------------------------------------------------------------

  switch (state.step) {
    case 'S01':
      return (
        <S01MobileNumber
          notice={notice}
          region={region}
          phone={phoneField}
          onPhoneChange={(text) => {
            const next = fieldDigits(text, region, phoneField);
            if (next.region !== region) setRegion(next.region);
            setPhoneField(next.digits);
            // A sign-in outage is the server's: typing doesn't clear it, Check Again does.
            if (s01 !== 'sending' && s01 !== 'unavailable') setS01('idle');
          }}
          termsAccepted={terms}
          onToggleTerms={() => setTerms((v) => !v)}
          status={noWhatsappHere && s01 === 'idle' ? 'noWhatsapp' : s01}
          rateLimitText={rateLimitText}
          smsOffered={(noWhatsappHere && noWhatsappFor?.sms === true) || (s01 === 'unavailable' && outageSms)}
          sendingBy={sendingBy}
          onContinue={onS01Continue}
          onSendSms={onS01Sms}
          onCheckAgain={onS01CheckAgain}
          onContactSupport={() => depsRef.current.openSupport()}
        />
      );
    case 'S02': {
      const cooling = cooldownEndsAt !== null && nowMs < cooldownEndsAt;
      const status: S02Status = cooling ? { kind: 'cooldown', secondsLeft: Math.ceil(((cooldownEndsAt ?? 0) - nowMs) / 1000) } : s02;
      return (
        <S02Code
          region={state.region}
          phone={state.phone ?? ''}
          channel={state.channel}
          smsAvailable={state.smsAvailable}
          code={code}
          onCodeChange={(digits) => {
            setCode(digits);
            if (s02.kind === 'wrong' || s02.kind === 'sendFailed' || s02.kind === 'noInternet') setS02({ kind: 'idle' });
          }}
          onPaste={() => void onPaste()}
          status={status}
          resendSecondsLeft={state.sentAtMs === null ? 0 : resendSecondsLeft(state.sentAtMs, state.resendAfterSeconds, nowMs)}
          onResend={(channel) => state.phone && void sendCode(toPhone(state.region, state.phone), channel, 'S02')}
          onVerify={() => void verify(code)}
          onBack={backFromCode}
          onChangeNumber={() => {
            setCode('');
            setS02({ kind: 'idle' });
            setCooldownEndsAt(null);
            setPhoneField(state.phone ?? '');
            setRegion(state.region);
            dispatch({ type: 'CHANGE_NUMBER' });
          }}
          onContactSupport={() => depsRef.current.openSupport()}
          copy={{ footerLink: { label: t('rec.link'), testID: 's02-recover', onPress: () => dispatch({ type: 'OPEN_RECOVER' }) } }}
        />
      );
    }
    case 'RECOVER':
      return (
        <RecoverFlow
          oldPhone={`+${countryOf(state.region).dial}${state.phone ?? ''}`}
          deps={deps.recover}
          onBack={() => dispatch({ type: 'BACK' })}
          onCreateNew={() => {
            setPhoneField('');
            dispatch({ type: 'RESTART' });
          }}
          onMoved={(r) => void finishSignIn(r, { recovered: true, newCode: r.recoveryCode })}
        />
      );
    case 'S03':
      return (
        <S03CreateAccount
          region={state.region}
          phone={state.phone ?? splitE164(depsRef.current.auth.getSession()?.phone)?.national ?? ''}
          form={form}
          onChange={setForm}
          showErrors={showErrors}
          status={s03}
          onContinue={() => void onS03Continue()}
          today={todayParts(deps.now())}
          dobOpen={dobOpen}
          onDobOpenChange={setDobOpen}
        />
      );
    case 'S04':
      return (
        <HealthProfileFlow
          mode="onboarding"
          store={deps.healthProfileStore}
          onDone={() => {
            void depsRef.current.auth.setOnboardingStep?.(null);
            dispatch({ type: 'HEALTH_PROFILE_DONE' });
          }}
        />
      );
    case 'A04':
      return (
        <A04Under18
          onBack={() => dispatch({ type: 'BACK' })}
          onCheckDob={() => {
            dispatch({ type: 'CHECK_DOB' });
            setDobOpen(true);
          }}
          onClose={() => {
            void depsRef.current.auth.logout();
            dispatch({ type: 'RESTART' });
            onExit?.();
          }}
        />
      );
    case 'A01_OFFER':
      return (
        <A01Offer
          enabled={lockOn}
          onToggle={setLockOn}
          onTurnOn={() => void onA01(true)}
          onNotNow={() => void onA01(false)}
        />
      );
    case 'A02_SHOW':
      if (proving) {
        return (
          <S02Code
            region={state.region}
            phone={state.phone ?? ''}
            channel={proof.sent?.channel ?? 'WHATSAPP'}
            smsAvailable={proof.sent?.smsAvailable ?? false}
            code={proof.code}
            onCodeChange={proof.setCode}
            onPaste={() => void depsRef.current.readClipboard().then((text) => {
              const found = codeFromPaste(text);
              if (found) proof.setCode(found);
            })}
            status={proof.status}
            resendSecondsLeft={proof.resendLeft}
            onResend={(channel) => void sendProof(channel)}
            onVerify={() => void verifyProof()}
            onBack={() => {
              proof.reset();
              setProving(false);
            }}
            onChangeNumber={() => {}}
            onContactSupport={() => depsRef.current.openSupport()}
            copy={{
              title: t('rc.proofTitle'),
              subtitle: t(proof.sent?.channel === 'SMS' ? 'rc.proofSentSms' : 'rc.proofSent', { phone: maskMobile(state.region, state.phone ?? '') }),
              changeNumberLabel: null,
              verifyLabel: t('cn.continue'),
            }}
          />
        );
      }
      return (
        <A02Show
          code={recoveryCode}
          saved={codeSaved}
          copied={copied}
          usedUp={state.recoveryCodeUsed}
          onCopy={() => void onCopy()}
          onToggleSaved={() => setCodeSaved((v) => !v)}
          submitting={savingCode}
          error={saveFailed ? t('a02.savingFailed') : makeFailed ? t('a02.setUpFailed') : null}
          onSetUp={() => void onSetUpCode()}
          settingUp={makingCode}
          onContinue={() => void onCodeSaved()}
          // Once a code is on the account it has to be saved: skipping then would be the lock-out.
          onSkip={state.recoveryCodeUsed || state.recovered || recoveryCode ? undefined : () => dispatch({ type: 'RECOVERY_CODE_SKIPPED' })}
        />
      );
    case 'A03_OTHERS':
      return (
        <SignOutOthers
          devices={others}
          signedOut={signedOutIds}
          confirming={confirmingOther}
          now={new Date(deps.now())}
          onAsk={setConfirmingOther}
          onConfirm={() => void onSignOutOther()}
          onCancel={() => setConfirmingOther(null)}
          onDone={() => dispatch({ type: 'OTHERS_DONE' })}
        />
      );
    case 'A03_CHECK':
      return (
        <A03Check
          region={state.region}
          phone={state.phone ?? ''}
          hasPasskey={false}
          hasRecoveryCode
          onPasskey={() => {}}
          onRecoveryCode={() => dispatch({ type: 'CHOOSE_RECOVERY_CODE' })}
          onContactSupport={() => depsRef.current.openSupport()}
          onBack={() => dispatch({ type: 'BACK' })}
        />
      );
    case 'A02_ENTER':
      return (
        <A02Enter
          value={enterValue}
          onChange={(text) => {
            setEnterValue(formatRecoveryCode(text));
            setEnterError(null);
          }}
          error={enterError}
          submitting={submitting}
          onSubmit={() => void onEnterSubmit()}
          onBack={() => dispatch({ type: 'BACK' })}
          onNoCode={onNoCode}
        />
      );
    case 'REACTIVATE':
      return (
        <ReactivatePrompt
          status={comeBack}
          onReactivate={() => void onComeBack('reactivate')}
          onDeleteInstead={() => void onCloseInstead('deleteInstead')}
          onSignInAgain={signInAgain}
          onBack={signInAgain}
        />
      );
    case 'RESTORE':
      return (
        <RestorePrompt
          date={purgeDateText(state.purgeAfter, deps.now())}
          status={comeBack}
          onRestore={() => void onComeBack('restore')}
          onKeepDeletion={() => void onCloseInstead('keepDeletion')}
          onNotMine={() => dispatch({ type: 'NOT_MY_ACCOUNT' })}
          onSignInAgain={signInAgain}
          onBack={signInAgain}
        />
      );
    case 'NOT_MINE':
      return <NotMyAccount date={purgeDateText(state.purgeAfter, deps.now())} onBack={() => dispatch({ type: 'BACK' })} />;
    case 'CLOSING':
      return <DeletionScheduled date={purgeDateText(state.purgeAfter, deps.now())} onDone={signInAgain} />;
    case 'A03_HIDDEN':
      return (
        <A03Hidden
          onContactSupport={() => depsRef.current.openSupport()}
          onSignOut={() => {
            void depsRef.current.auth.logout();
            dispatch({ type: 'RESTART' });
          }}
        />
      );
    case 'CLAIM':
      return (
        <ClaimStep
          onSkip={() => {
            // "Not now" holds once the app opens too: it is not offered again straight away.
            const session = depsRef.current.auth.getSession();
            if (session) dismissClaimOffer(session.userId);
            dispatch({ type: 'CLAIM_SKIPPED' });
          }}
          onClaimed={async (r) => {
            // The claim returns a NEW session: this phone now acts as the profile that was handed over. The profile is
            // complete, so sign-in goes straight to "Who keeps access".
            const current = depsRef.current.auth.getSession();
            if (!current) return;
            await depsRef.current.auth.signInWithPhone(claimedSession(current, r));
            // The name and date of birth are now the claimed profile's: anything showing them reads the account again.
            notifyAccountChanged();
            dispatch({ type: 'CLAIMED' });
          }}
        />
      );
    case 'KEEP':
      return (
        // No guardian carries over (access ended on the birthday), so there is nothing to decide: say how to let one back.
        <AfterClaimStep onDone={() => dispatch({ type: 'KEEP_DONE' })} />
      );
    case 'DONE':
      return null;
  }
}
