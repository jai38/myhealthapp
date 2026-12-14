// Phone sign-in API (Phase 5; ayoreni-docs docs/contracts/api.md "Phone sign-in", backend
// PR #12). Not live yet: the app reaches these only behind the dev switch in
// services/config/phoneSignIn.ts (working agreement rule 5).
//
// Nothing here logs: numbers, codes, names and recovery codes never reach a log (rule 8).
import { z } from 'zod';
import { resolveApiBaseUrl } from '../config/environment';

export type PhoneAuthErrorCode =
  | 'INVALID_PHONE'
  | 'COUNTRY_NOT_SUPPORTED'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'OTP_UNAVAILABLE'
  | 'WHATSAPP_UNAVAILABLE'
  | 'SMS_UNAVAILABLE'
  | 'WRONG_CODE'
  | 'CODE_EXPIRED'
  | 'LOCKED'
  | 'WRONG_RECOVERY_CODE'
  | 'CHALLENGE_EXPIRED'
  | 'SAME_NUMBER'
  | 'CHANGE_TOKEN_EXPIRED'
  | 'RECOVERY_EXPIRED'
  | 'NO_RECOVERY_CODE'
  | 'PHONE_IN_USE'
  | 'RECOVERY_NO_MATCH'
  | 'UNDER_18'
  | 'NOT_FOUND'
  | 'CHANGED_ELSEWHERE'
  | 'NETWORK'
  | 'SERVER';

export type RateLimitReason = 'RESEND_TOO_SOON' | 'TOO_MANY_CODES' | 'NUMBER_LOCKED' | 'DAILY_LIMIT';

/** How a code travels. WhatsApp is always tried first; SMS is the backup (S01/S02 v1.2). */
export type OtpChannel = 'WHATSAPP' | 'SMS';

/** A failed call, with what the screens need to choose a state. */
export class PhoneAuthError extends Error {
  constructor(
    readonly code: PhoneAuthErrorCode,
    readonly status: number,
    readonly details: { attemptsLeft?: number; retryAfterSeconds?: number; reason?: RateLimitReason; field?: string; smsAvailable?: boolean; updatedAt?: string | null } = {},
  ) {
    super(code);
    this.name = 'PhoneAuthError';
  }
}

const KNOWN: ReadonlySet<string> = new Set<PhoneAuthErrorCode>([
  'INVALID_PHONE',
  'COUNTRY_NOT_SUPPORTED',
  'VALIDATION_ERROR',
  'RATE_LIMITED',
  'OTP_UNAVAILABLE',
  'WHATSAPP_UNAVAILABLE',
  'SMS_UNAVAILABLE',
  'WRONG_CODE',
  'CODE_EXPIRED',
  'LOCKED',
  'WRONG_RECOVERY_CODE',
  'CHALLENGE_EXPIRED',
  'SAME_NUMBER',
  'CHANGE_TOKEN_EXPIRED',
  'RECOVERY_EXPIRED',
  'NO_RECOVERY_CODE',
  'PHONE_IN_USE',
  'RECOVERY_NO_MATCH',
  'UNDER_18',
  'NOT_FOUND',
  'CHANGED_ELSEWHERE',
]);

const RequestCodeSchema = z.object({
  requestId: z.string(),
  codeLength: z.number(),
  expiresInSeconds: z.number(),
  resendAfterSeconds: z.number(),
  channel: z.string(),
  // PROPOSED (docs/contracts/ui-needs.md, 7 Dec 2026): whether SMS may be offered for this number
  // now. Missing means no, so the screens look exactly like the WhatsApp-only ones.
  smsAvailable: z.boolean().optional(),
});
export type RequestCodeResult = Omit<z.infer<typeof RequestCodeSchema>, 'channel'> & { channel: OtpChannel };

export type Delivery = 'PENDING' | 'SENT' | 'DELIVERED' | 'WHATSAPP_UNAVAILABLE' | 'FAILED';
const DeliverySchema = z.object({
  delivery: z.enum(['PENDING', 'SENT', 'DELIVERED', 'WHATSAPP_UNAVAILABLE', 'FAILED']),
  smsAvailable: z.boolean().optional(),
});
export interface DeliveryStatus {
  delivery: Delivery;
  smsAvailable?: boolean;
}

const SignedInSchema = z.object({
  status: z.literal('SIGNED_IN'),
  isNewUser: z.boolean(),
  profileComplete: z.boolean(),
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresAt: z.number(),
  deviceId: z.string(),
  recoveryCodeUsed: z.boolean().optional(),
});
const SecondFactorSchema = z.object({
  status: z.literal('SECOND_FACTOR_REQUIRED'),
  secondFactorToken: z.string(),
  methods: z.array(z.string()),
  expiresInSeconds: z.number(),
  withoutCode: z.enum(['RECORDS_HIDDEN', 'CONTACT_SUPPORT']),
});
const SupportSchema = z.object({ status: z.literal('SUPPORT_REQUIRED') });
const VerifySchema = z.discriminatedUnion('status', [SignedInSchema, SecondFactorSchema, SupportSchema]);

export type SignedIn = z.infer<typeof SignedInSchema>;
export type VerifyResult = z.infer<typeof VerifySchema>;

// api.md `GET /auth/account` (T4, PR-04): the recovery code's state. A server without the field
// falls back to `hasRecoveryCode` ("none" or "set").
const RecoveryCodeStateSchema = z.object({
  state: z.enum(['none', 'set', 'used', 'unconfirmed']),
  madeAt: z.string().optional(),
  usedAt: z.string().optional(),
  confirmedAt: z.string().optional(),
});
export type RecoveryCodeInfo = z.infer<typeof RecoveryCodeStateSchema>;

// A recorded consent as the server gives it. Shown as given, never guessed (Phase 10 T9).
const ConsentRecordSchema = z.object({ version: z.string(), recordedAt: z.string() });
export type ConsentRecord = z.infer<typeof ConsentRecordSchema>;
const AiReadingSchema = z.object({ enabled: z.boolean(), changedAt: z.string().optional() });
export type AiReading = z.infer<typeof AiReadingSchema>;

const AccountSchema = z.object({
  phone: z.string(),
  profileComplete: z.boolean(),
  hasRecoveryCode: z.boolean(),
  recoveryCode: RecoveryCodeStateSchema.optional(),
  // Phase 10 D7 (api.md "GET /auth/account"). Each is optional so an older server still parses.
  accountState: z.string().optional(),
  aiReading: AiReadingSchema.optional(),
  supportReference: z.string().optional(),
  healthDataConsent: ConsentRecordSchema.optional(),
  termsConsent: ConsentRecordSchema.optional(),
  deletionWaiting: z.object({ exportId: z.string() }).optional(),
  /** The profile row's last change: sent back as If-Match on the next PATCH /auth/account/profile (D15). */
  updatedAt: z.string().optional(),
  fullName: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  genderSelfDescription: z.string().optional(),
  email: z.string().optional(),
});
export type Account = z.infer<typeof AccountSchema>;

/** PATCH /auth/account/profile (D7): the profile fields after the change, with the new updatedAt. */
const ProfileSchema = z.object({
  fullName: z.string(),
  dateOfBirth: z.string(),
  gender: z.string(),
  genderSelfDescription: z.string().optional(),
  email: z.string().optional(),
  updatedAt: z.string(),
});
export type SavedProfile = z.infer<typeof ProfileSchema>;
export interface ProfilePatch {
  fullName?: string;
  /** YYYY-MM-DD */
  dateOfBirth?: string;
  gender?: string;
  genderSelfDescription?: string;
  /** null clears the email. */
  email?: string | null;
}

const MeSchema = z.object({
  userId: z.string(),
  patientProfileId: z.string(),
  fullName: z.string().optional(),
  phone: z.string().optional(),
  profileComplete: z.boolean().optional(),
});
export type Me = z.infer<typeof MeSchema>;

export interface DeviceInfo {
  installId: string;
  name: string;
  /** PROPOSED (ui-needs): the phone's model name ("iPhone 15"), a label only, 64 characters at most. */
  model?: string;
  platform: 'ios' | 'android' | 'web' | 'other';
}

type Fetch = typeof fetch;

export async function call<T>(
  path: string,
  init: { method: string; body?: unknown; token?: string; headers?: Record<string, string> },
  schema: z.ZodType<T>,
  doFetch: Fetch = fetch,
): Promise<T> {
  let res: Response;
  try {
    res = await doFetch(`${resolveApiBaseUrl()}${path}`, {
      method: init.method,
      headers: {
        Accept: 'application/json',
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
        ...(init.headers ?? {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new PhoneAuthError('NETWORK', 0);
  }
  const json = (await res.json().catch(() => null)) as
    | { data?: unknown; error?: { code?: string; details?: Record<string, unknown>; fields?: { path?: string }[] } }
    | null;
  if (!res.ok) {
    const code = json?.error?.code;
    const d = json?.error?.details ?? {};
    throw new PhoneAuthError(code && KNOWN.has(code) ? (code as PhoneAuthErrorCode) : 'SERVER', res.status, {
      attemptsLeft: typeof d.attemptsLeft === 'number' ? d.attemptsLeft : undefined,
      retryAfterSeconds: typeof d.retryAfterSeconds === 'number' ? d.retryAfterSeconds : undefined,
      reason: typeof d.reason === 'string' ? (d.reason as RateLimitReason) : undefined,
      smsAvailable: typeof d.smsAvailable === 'boolean' ? d.smsAvailable : undefined,
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : d.updatedAt === null ? null : undefined,
      field: json?.error?.fields?.[0]?.path,
    });
  }
  const parsed = schema.safeParse(json?.data);
  if (!parsed.success) throw new PhoneAuthError('SERVER', res.status);
  return parsed.data;
}

export const phoneAuthClient = {
  /**
   * S01 Continue, and every S02 resend. `phone` is E.164 ("+919876543210", "+447911123456").
   * `channel` is WHATSAPP for the first send of a sign-in and SMS only as a backup the user chose
   * after WhatsApp was tried (S01/S02 v1.2). The reply is the same for known and unknown numbers.
   * The request shape here is the one proposed in docs/contracts/ui-needs.md (backend T3).
   */
  async requestCode(
    req: { phone: string; installId: string; termsVersion: string; channel: OtpChannel },
    doFetch?: Fetch,
  ): Promise<RequestCodeResult> {
    const r = await call(
      '/auth/otp/request',
      { method: 'POST', body: { phone: req.phone, installId: req.installId, termsVersion: req.termsVersion, channel: req.channel } },
      RequestCodeSchema,
      doFetch,
    );
    return { ...r, channel: r.channel === 'SMS' ? 'SMS' : 'WHATSAPP' };
  },
  /** S02 polls this: "no WhatsApp on this number" arrives late. */
  async delivery(requestId: string, doFetch?: Fetch): Promise<DeliveryStatus> {
    return call(`/auth/otp/request/${encodeURIComponent(requestId)}`, { method: 'GET' }, DeliverySchema, doFetch);
  },
  verify(requestId: string, code: string, device: DeviceInfo, doFetch?: Fetch): Promise<VerifyResult> {
    return call('/auth/otp/verify', { method: 'POST', body: { requestId, code, device } }, VerifySchema, doFetch);
  },
  /** A02 "enter", on a new phone. */
  secondFactor(secondFactorToken: string, recoveryCode: string, doFetch?: Fetch): Promise<SignedIn> {
    return call('/auth/second-factor', { method: 'POST', body: { secondFactorToken, recoveryCode } }, SignedInSchema, doFetch);
  },
  /** Who the new tokens belong to (verify returns tokens only). */
  me(token: string, doFetch?: Fetch): Promise<Me> {
    return call('/auth/me', { method: 'GET', token }, MeSchema, doFetch);
  },
  account(token: string, doFetch?: Fetch): Promise<Account> {
    return call('/auth/account', { method: 'GET', token }, AccountSchema, doFetch);
  },
  /** S03 Continue. 422 UNDER_18 stores nothing. */
  saveAccount(token: string, body: unknown, doFetch?: Fetch) {
    return call('/auth/account', { method: 'PUT', body, token }, z.object({ profileComplete: z.boolean() }), doFetch);
  },
  /**
   * api.md (T4): the person ticked "I've saved my recovery code" and went on. Until the
   * backend has the route (404), this is a no-op, so sign-in never waits on a missing endpoint.
   */
  async confirmRecoveryCode(token: string, doFetch?: Fetch): Promise<void> {
    try {
      await call('/auth/recovery-code/confirm', { method: 'POST', token }, z.object({ confirmed: z.boolean() }), doFetch);
    } catch (e) {
      if (!(e instanceof PhoneAuthError && e.status === 404)) throw e;
    }
  },
  /** A02 "show": the code is shown once. */
  async createRecoveryCode(token: string, doFetch?: Fetch): Promise<string> {
    const r = await call('/auth/recovery-code', { method: 'POST', token }, z.object({ recoveryCode: z.string() }), doFetch);
    return r.recoveryCode;
  },
  /**
   * Phase 10 D7, D15: change the personal details. `ifMatch` is the `updatedAt` from the last read; a stale one is
   * 409 CHANGED_ELSEWHERE with nothing saved. 422 UNDER_18 saves nothing. Records no consent.
   */
  patchProfile(token: string, body: ProfilePatch, ifMatch: string | null, doFetch?: Fetch): Promise<SavedProfile> {
    return call(
      '/auth/account/profile',
      { method: 'PATCH', body, token, headers: ifMatch ? { 'If-Match': `"${ifMatch}"` } : undefined },
      ProfileSchema,
      doFetch,
    );
  },
  /** D7: agree to the health data consent again (a newer text). */
  async grantHealthDataConsent(token: string, version: string, doFetch?: Fetch): Promise<ConsentRecord> {
    const r = await call('/auth/account/consents/health-data', { method: 'POST', body: { version }, token }, z.object({ healthDataConsent: ConsentRecordSchema }), doFetch);
    return r.healthDataConsent;
  },
  /** D7: withdraw health data consent. The server deactivates the account in the same step. */
  async withdrawHealthDataConsent(token: string, doFetch?: Fetch): Promise<void> {
    await call('/auth/account/consents/health-data/withdraw', { method: 'POST', body: {}, token }, z.object({ accountState: z.string() }), doFetch);
  },
  /** D7: AI reading on or off. */
  async setAiReading(token: string, enabled: boolean, doFetch?: Fetch): Promise<AiReading> {
    const r = await call('/auth/account/ai-reading', { method: 'PUT', body: { enabled }, token }, z.object({ aiReading: AiReadingSchema }), doFetch);
    return r.aiReading;
  },
};
