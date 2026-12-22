// Account security API (Phase v2-2 T7): recovery code state, signed-in phones, change number (P01)
// and recover on a new number (P02). Every call here lives in the auth service, so the screens
// never build a request. Shapes follow ayoreni-docs docs/contracts/api.md (backend T4, PR #25);
// keep any change inside this file.
//
// Nothing here logs. Numbers, codes and recovery codes never reach a log (rule 8), and no
// patientProfileId is ever sent: identity comes from the token.
import { z } from 'zod';
import { authService } from './auth-service';
import { sharedReads } from '../api/shared-read';
import { PhoneAuthError, call } from './phone-auth-client';
import type { Account, AccountClosing, AccountPause, AiReading, ConsentRecord, DataExport, DeviceInfo, ExportEstimate, OtpChannel, ProfilePatch, RecoveryCodeInfo, RequestCodeResult, SavedProfile, SignedIn } from './phone-auth-client';
import { phoneAuthClient } from './phone-auth-client';

type Fetch = typeof fetch;

/** What /auth/recover/confirm answers: the sign-in, plus the NEW recovery code (shown once). */
export type RecoveredIn = SignedIn & { recoveryCodeUsed: true; recoveryCode: string };

export type RecoveryCodeState = RecoveryCodeInfo['state'];

/** The recovery code's state from the account: the server's field, else what `hasRecoveryCode` implies. */
export function recoveryCodeOf(account: Pick<Account, 'hasRecoveryCode' | 'recoveryCode'>): RecoveryCodeInfo {
  return account.recoveryCode ?? { state: account.hasRecoveryCode ? 'set' : 'none' };
}

const DeviceSchema = z.object({
  id: z.string(),
  name: z.string(),
  model: z.string().nullish(),
  platform: z.string(),
  createdAt: z.string(),
  lastSeenAt: z.string().nullish(),
  current: z.boolean(),
});
export type SignedInDevice = Omit<z.infer<typeof DeviceSchema>, 'model' | 'lastSeenAt' | 'platform'> & {
  platform: 'ios' | 'android' | 'web' | 'other';
  /** What the row shows: the phone's model when the server has it, else the name it signed in with. */
  label: string;
  lastSeenAt: string | null;
};

const RequestSchema = z.object({
  requestId: z.string(),
  codeLength: z.number(),
  expiresInSeconds: z.number(),
  resendAfterSeconds: z.number(),
  channel: z.string(),
  smsAvailable: z.boolean().optional(),
});
const toRequest = (r: z.infer<typeof RequestSchema>): RequestCodeResult => ({ ...r, channel: r.channel === 'SMS' ? 'SMS' : 'WHATSAPP' });

const ChangeTokenSchema = z.object({ changeToken: z.string(), expiresInSeconds: z.number() });
const ChangeDoneSchema = z.object({
  phone: z.string(),
  otherDevicesSignedOut: z.number(),
  recoveryCodeUsed: z.boolean().optional(),
  /** Only when the recovery code was the proof: the NEW code, shown once. Never call POST /auth/recovery-code after it. */
  recoveryCode: z.string().optional(),
});
export type ChangeNumberResult = z.infer<typeof ChangeDoneSchema>;

const RecoverStartSchema = z.object({ recoveryToken: z.string(), expiresInSeconds: z.number() });

const MoveDoneSchema = z.object({
  status: z.literal('SIGNED_IN').optional(),
  isNewUser: z.boolean(),
  profileComplete: z.boolean(),
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresAt: z.number(),
  deviceId: z.string(),
  recoveryCodeUsed: z.boolean().optional(),
  phone: z.string().optional(),
  otherDevicesSignedOut: z.number().optional(),
  /** The NEW recovery code, shown once. */
  recoveryCode: z.string(),
});

export interface SecurityDeps {
  token: () => Promise<string | null>;
  /** A 401 renews the session once and retries, as the API client does. */
  refresh: (failedToken: string | null) => Promise<'retry' | 'rejected' | 'unreachable'>;
  fetch?: Fetch;
}

const defaultDeps: SecurityDeps = {
  token: () => authService.getToken(),
  refresh: (failed) => authService.refreshSession(failed),
};

export function createAccountSecurityClient(deps: SecurityDeps = defaultDeps) {
  async function authed<T>(run: (token: string) => Promise<T>): Promise<T> {
    const token = await deps.token();
    if (!token) throw new PhoneAuthError('SERVER', 401);
    try {
      return await run(token);
    } catch (e) {
      if (!(e instanceof PhoneAuthError) || e.status !== 401) throw e;
      if ((await deps.refresh(token)) !== 'retry') throw e;
      const next = await deps.token();
      if (!next) throw e;
      return run(next);
    }
  }
  const f = deps.fetch;
  // The account is read by many parts of one screen at once (the recovery reminder, the consent gate, the claim
  // offer, the profile summary): they share one request. Only the app's own client does, so a test's sends all.
  function read<T>(name: string, run: (token: string) => Promise<T>): Promise<T> {
    if (deps !== defaultDeps) return authed(run);
    return sharedReads.share(`account|${authService.getSession()?.userId ?? ''}|${name}`, () => authed(run));
  }

  return {
    // ---- PR-04: the recovery code and the signed-in phones ---------------------------------
    account(): Promise<Account> {
      return read('account', (token) => phoneAuthClient.account(token, f));
    },
    // ---- Phase 10 D7: personal details and consent ------------------------------------------
    /** Personal details. `ifMatch` is the `updatedAt` from the last read (D15). No patientProfileId is ever sent. */
    patchProfile(body: ProfilePatch, ifMatch: string | null): Promise<SavedProfile> {
      return authed((token) => phoneAuthClient.patchProfile(token, body, ifMatch, f));
    },
    grantHealthDataConsent(version: string): Promise<ConsentRecord> {
      return authed((token) => phoneAuthClient.grantHealthDataConsent(token, version, f));
    },
    /** Withdraw and Deactivate: the server records the withdrawal and deactivates the account in one step. */
    withdrawHealthDataConsent(): Promise<{ purgeAfter?: string }> {
      return authed((token) => phoneAuthClient.withdrawHealthDataConsent(token, f));
    },
    setAiReading(enabled: boolean): Promise<AiReading> {
      return authed((token) => phoneAuthClient.setAiReading(token, enabled, f));
    },
    // ---- Phase 10 D2, D3, D5: close the account, and the paused spans ------------------------
    /** Deactivate. The server signs out every phone and removes the push tokens; the caller wipes this phone. */
    deactivate(): Promise<void> {
      return authed((token) => phoneAuthClient.deactivate(token, f));
    },
    /** Delete: deactivated now, deleted for good on `purgeAfter`. The caller wipes this phone. */
    requestDeletion(): Promise<AccountClosing> {
      return authed((token) => phoneAuthClient.requestDeletion(token, f));
    },
    /** Cancel Deletion on the "waiting for your file" banner. */
    cancelDeletionWaiting(): Promise<void> {
      return authed((token) => phoneAuthClient.cancelDeletionWaiting(token, f));
    },
    pauses(): Promise<AccountPause[]> {
      return read('pauses', (token) => phoneAuthClient.pauses(token, f));
    },
    /** "Download your data first?" → Download. Starts a `forDeletion` export; it schedules no deletion. */
    startDeletionExport(): Promise<DataExport> {
      return authed((token) => phoneAuthClient.startExport(token, { includeGenetic: false, forDeletion: true }, f));
    },
    latestExport(): Promise<DataExport | null> {
      return authed((token) => phoneAuthClient.latestExport(token, f));
    },
    // ---- Phase 10 T12: Download my data (PR-01 §5.1) ----------------------------------------
    exportEstimate(): Promise<ExportEstimate> {
      return authed((token) => phoneAuthClient.exportEstimate(token, f));
    },
    /** Request my file. `includeGenetic` is sent exactly as the switch says (off by default, D33). */
    requestExport(includeGenetic: boolean): Promise<DataExport> {
      return authed((token) => phoneAuthClient.startExport(token, { includeGenetic }, f));
    },
    /** A fresh signed link on every Save. The caller uses it once and drops it: nothing here stores it. */
    exportDownloadUrl(exportId: string): Promise<string> {
      return authed((token) => phoneAuthClient.exportDownloadUrl(token, exportId, f));
    },
    /** A02 "show": makes a new code (the old one stops working at once). Shown once. */
    makeRecoveryCode(changeToken?: string): Promise<string> {
      return authed((token) => phoneAuthClient.createRecoveryCode(token, f, changeToken));
    },
    /** The person ticked "I've saved my recovery code" and went on. Clears "unconfirmed". */
    async confirmRecoveryCode(): Promise<void> {
      await authed((token) => phoneAuthClient.confirmRecoveryCode(token, f));
    },
    async devices(): Promise<SignedInDevice[]> {
      const rows = await authed((token) => call('/auth/devices', { method: 'GET', token }, z.array(DeviceSchema), f));
      return rows.map((d) => ({
        id: d.id,
        name: d.name,
        platform: d.platform === 'ios' || d.platform === 'android' || d.platform === 'web' ? d.platform : 'other',
        createdAt: d.createdAt,
        current: d.current,
        lastSeenAt: d.lastSeenAt ?? null,
        label: d.model && d.model.trim() ? d.model.trim() : d.name,
      }));
    },
    async signOutDevice(id: string): Promise<void> {
      await authed((token) =>
        call(`/auth/devices/${encodeURIComponent(id)}`, { method: 'DELETE', token }, z.object({ revoked: z.boolean() }), f),
      );
    },
    /** Every phone but this one, in one call. */
    async signOutOtherDevices(): Promise<number> {
      const r = await authed((token) =>
        call('/auth/devices/revoke-others', { method: 'POST', token }, z.object({ revoked: z.number() }), f),
      );
      return r.revoked;
    },

    // ---- P01: change number, signed in -----------------------------------------------------
    /** C1: a code to the CURRENT number (WhatsApp first, as sign-in). */
    startChange(req: { installId: string; channel: OtpChannel }): Promise<RequestCodeResult> {
      return authed((token) =>
        call('/auth/phone-change/current/request', { method: 'POST', token, body: req }, RequestSchema, f).then(toRequest),
      );
    },
    /** C1 or C1b: the current-number code, or the recovery code. Answers a short-lived change token. */
    verifyCurrent(proof: { requestId: string; code: string } | { recoveryCode: string; installId?: string }): Promise<{ changeToken: string; expiresInSeconds: number }> {
      return authed((token) => call('/auth/phone-change/current/verify', { method: 'POST', token, body: proof }, ChangeTokenSchema, f));
    },
    /** C2: a code to the NEW number. `newPhone` is E.164. */
    requestNewNumber(req: { newPhone: string; installId: string; channel: OtpChannel; changeToken: string }): Promise<RequestCodeResult> {
      return authed((token) => call('/auth/phone-change/request', { method: 'POST', token, body: req }, RequestSchema, f).then(toRequest));
    },
    deliveryOf(requestId: string) {
      return phoneAuthClient.delivery(requestId, f);
    },
    /** C3 Change Number. Nothing changes before this call. */
    confirmChange(req: { requestId: string; code: string; changeToken: string }): Promise<ChangeNumberResult> {
      return authed((token) => call('/auth/phone-change/confirm', { method: 'POST', token, body: req }, ChangeDoneSchema, f));
    },

    // ---- P02: recover on a new number, signed out -------------------------------------------
    /** R1: the OLD number and the recovery code. 400 RECOVERY_NO_MATCH is the same for an unknown number. */
    recoverStart(req: { phone: string; recoveryCode: string; installId: string }): Promise<{ recoveryToken: string; expiresInSeconds: number }> {
      return call('/auth/recover/start', { method: 'POST', body: req }, RecoverStartSchema, f);
    },
    /** R2: a code to the NEW number. */
    recoverRequest(req: { recoveryToken: string; newPhone: string; installId: string; channel: OtpChannel }): Promise<RequestCodeResult> {
      return call('/auth/recover/request', { method: 'POST', body: req }, RequestSchema, f).then(toRequest);
    },
    /** R3 Move Account: signs in on the new number; the used recovery code stops working. */
    recoverConfirm(req: { recoveryToken: string; requestId: string; code: string; device: DeviceInfo }): Promise<RecoveredIn> {
      return call('/auth/recover/confirm', { method: 'POST', body: req }, MoveDoneSchema, f).then((r) => ({ ...r, status: 'SIGNED_IN' as const, recoveryCodeUsed: true as const }));
    },
  };
}

export type AccountSecurityClient = ReturnType<typeof createAccountSecurityClient>;
export const accountSecurity = createAccountSecurityClient();
