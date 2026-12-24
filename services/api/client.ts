import { z, ZodSchema } from 'zod';
import { fetchWithTimeout } from './fetchWithTimeout';
import { noteRefusal, noteThrottled, retryThrottled, THROTTLED } from './throttle';
import { sharedReads, type SharedReads } from './shared-read';
import { t } from '../../design/strings';
import { CONSENT_REQUIRED, reportConsentRequired } from '../consent/consentSignal';
import { appHeaders } from '../app-status/appHeaders';
import { ACCOUNT_INACTIVE, gateSignalFor, reportGateSignal, responseCode } from '../app-status/gateSignal';
import {
  getActingProfile,
  isOwnerOnlyPath,
  PROFILE_HEADER,
  reportPossibleAccessLoss,
  subscribeActingProfile,
  viewOnlyMayCall,
  type AccessLevel,
} from '../profile/acting-profile';

export const VIEW_ONLY = 'VIEW_ONLY';
export const PROFILE_REQUIRED = 'PROFILE_REQUIRED';

/** Which profile one request is about, worked out when it starts so a later switch cannot change it. */
function profileFor(endpoint: string, fixed: string | null): { id: string; managed: boolean; level: AccessLevel | null } | null {
  const acting = getActingProfile();
  if (fixed) {
    const managed = acting ? fixed !== acting.ownProfileId : false;
    return { id: fixed, managed, level: acting && acting.profileId === fixed ? acting.accessLevel : null };
  }
  if (!acting) return null;
  // Owner-only routes act on the login: always the person's own profile.
  if (isOwnerOnlyPath(endpoint)) return { id: acting.ownProfileId, managed: false, level: 'OWNER' };
  return { id: acting.profileId, managed: acting.kind === 'managed', level: acting.accessLevel };
}

// Listeners told after any request the server accepted (2xx). The offline dose queue uses this to replay "after each
// successful request" (D14). Nothing about the request is passed on (rule 8).
const successListeners = new Set<() => void>();
export function onApiSuccess(listener: () => void): () => void {
  successListeners.add(listener);
  return () => successListeners.delete(listener);
}

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
    /** A 400 VALIDATION_ERROR's list of fields that failed (api.md, "Validation errors"). */
    public readonly fields?: { path: string; message?: string }[]
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getToken?: () => Promise<string | null>;
  onUnauthorized?: () => void;
  // The server answered 401 ACCOUNT_INACTIVE (deactivated or pending deletion, Phase 10 D5): the phone ends the
  // session and also cancels medicine reminders.
  onAccountInactive?: () => void | Promise<void>;
  /** 403 ACCOUNT_INCOMPLETE: the person's own details are not finished, so they are sent to finish them. */
  onAccountIncomplete?: () => unknown;
  // On a 401, renews the session. 'retry' sends the request once more with the current token;
  // 'rejected' means the session ended; 'unreachable' means it could not be renewed right now.
  refreshSession?: (failedToken: string | null) => Promise<'retry' | 'rejected' | 'unreachable'>;
  /**
   * When set, the same GET asked again while it is in flight, or within a moment of its answer, shares that one
   * answer (shared-read.ts). Any write through this client empties it. Off unless given, so a test's client sends
   * every request.
   */
  sharedReads?: SharedReads;
}

/**
 * Phase 10 D15: the `updatedAt` of the last read, as the optional `If-Match` of a covered edit. Nothing is sent when
 * there was no read to go by (a null `updatedAt`), so the route behaves as it always did.
 */
export function ifMatchHeader(updatedAt: string | null | undefined): { headers?: Record<string, string> } {
  return updatedAt ? { headers: { 'If-Match': `"${updatedAt}"` } } : {};
}

function checked<T>(json: unknown, schema?: ZodSchema<T>): T {
  if (!schema) return json as T;
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema', parsed.error.format());
  }
  return parsed.data;
}

export class ApiClient {
  private baseUrl: string;
  private getToken?: () => Promise<string | null>;
  private onUnauthorized?: () => void;
  private onAccountInactive?: ApiClientConfig['onAccountInactive'];
  private refreshSession?: ApiClientConfig['refreshSession'];
  private config: ApiClientConfig;
  /** When set, every request is about this profile, not the current one (the offline queue's replay). */
  private fixedProfileId: string | null = null;

  /** A client for one given profile, sharing this one's session handling. */
  forProfile(profileId: string): ApiClient {
    const c = new ApiClient(this.config);
    c.fixedProfileId = profileId;
    return c;
  }

  constructor(config: ApiClientConfig) {
    this.config = config;
    this.baseUrl = config.baseUrl;
    this.getToken = config.getToken;
    this.onUnauthorized = config.onUnauthorized;
    this.onAccountInactive = config.onAccountInactive;
    this.refreshSession = config.refreshSession;
  }

  async request<T>(
    endpoint: string,
    options: RequestInit & { schema?: ZodSchema<T> } = {},
    retried = false
  ): Promise<T> {
    const { schema, headers: customHeaders, ...fetchOptions } = options;
    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

    // Every request names the profile it is about, including the person's own (api.md, "Acting profile").
    // A caller that names the profile itself (a delete sent after a switch, T3-14) is bound to it like forProfile.
    const named = (customHeaders as Record<string, string> | undefined)?.[PROFILE_HEADER] ?? this.fixedProfileId;
    const target = profileFor(endpoint, named);
    const method = (fetchOptions.method ?? 'GET').toUpperCase();
    // A write changes what the next read must show: no earlier answer is handed out after it starts.
    if (method !== 'GET') this.config.sharedReads?.clear();
    // View only: nothing is sent for a write, so nothing can be written (the server refuses it as well).
    if (target?.level === 'VIEW' && !viewOnlyMayCall(method, endpoint)) {
      throw new ApiError(403, VIEW_ONLY, t('api.viewOnly'));
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Timezone-Offset': String(new Date().getTimezoneOffset()),
      ...appHeaders(),
      ...(target ? { [PROFILE_HEADER]: target.id } : {}),
      ...((customHeaders as Record<string, string>) || {}),
    };
    const sentProfile = headers[PROFILE_HEADER] ?? null;

    let sentToken: string | null = null;
    if (this.getToken) {
      const token = await this.getToken();
      sentToken = token;
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    let response: Response;
    try {
      response = await retryThrottled(() => fetchWithTimeout(url, { ...fetchOptions, headers }));
    } catch (err) {
      throw new ApiError(0, 'NETWORK_ERROR', t('api.networkError'), err);
    }

    if (response.status === 401) {
      if (this.onAccountInactive && (await responseCode(response)) === ACCOUNT_INACTIVE) {
        await this.onAccountInactive();
        throw new ApiError(401, ACCOUNT_INACTIVE, t('api.sessionExpired'));
      }
      if (this.refreshSession && !retried) {
        const outcome = await this.refreshSession(sentToken);
        if (outcome === 'retry') return this.request<T>(endpoint, options, true);
        if (outcome === 'unreachable') {
          throw new ApiError(0, 'NETWORK_ERROR', t('api.networkError'));
        }
      } else if (this.onUnauthorized) {
        this.onUnauthorized();
      }
      throw new ApiError(401, 'UNAUTHORIZED', t('api.sessionExpired'));
    }

    noteThrottled(response.status);

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      if (!response.ok) {
        const gate = gateSignalFor(response.status, undefined);
        if (gate) reportGateSignal(gate);
        throw new ApiError(response.status, 'HTTP_ERROR', t('api.httpError', { status: response.status }));
      }
      json = null;
    }

    if (!response.ok) {
      const errorPayload = json as {
        error?: { code?: string; message?: string; details?: unknown; fields?: { path: string; message?: string }[] };
      };
      // A 429 still without a code after the retries is the gateway's (see throttle.ts).
      const code = errorPayload?.error?.code || (response.status === 429 ? THROTTLED : 'UNKNOWN_ERROR');
      noteRefusal(code);
      const message =
        code === THROTTLED ? t('api.throttled') : errorPayload?.error?.message || `Request failed with status ${response.status}`;
      // 426 and 503 MAINTENANCE put the whole app behind its gate screen (D11, ED-01 §2, §3).
      const gate = gateSignalFor(response.status, code, errorPayload?.error?.message);
      if (gate) reportGateSignal(gate);
      // The code only is logged (rule 8). A build that sends the header on every request should never see this.
      // Only the person's own consent is theirs to give: a refusal about a managed profile is not asked of them.
      if (response.status === 403 && code === CONSENT_REQUIRED && !target?.managed) reportConsentRequired();
      if (code === 'ACCOUNT_INCOMPLETE' && !target?.managed) void this.config.onAccountIncomplete?.();
      if (code === PROFILE_REQUIRED) console.warn(`[api] ${PROFILE_REQUIRED}`);
      // 404 while acting for someone else: access may have been removed. The controller checks the list.
      if (response.status === 404 && target?.managed && sentProfile) reportPossibleAccessLoss(sentProfile);
      throw new ApiError(
        response.status,
        code,
        code === VIEW_ONLY ? t('api.viewOnly') : message,
        errorPayload?.error?.details,
        errorPayload?.error?.fields
      );
    }

    // A reply for another profile than the one asked is never handed on to a cache (api.md: the echoed header).
    const echoed = response.headers?.get?.(PROFILE_HEADER);
    if (echoed && sentProfile && echoed.toLowerCase() !== sentProfile.toLowerCase()) {
      throw new ApiError(0, 'PROFILE_MISMATCH', t('api.networkError'));
    }

    // A read asked about the current person and profile that lands after either changed is never handed on, so no
    // cache or screen keeps it as the new one's (T3-02).
    if (method === 'GET' && !named && target && profileFor(endpoint, null)?.id !== target.id) {
      throw new ApiError(0, 'PROFILE_CHANGED', t('api.networkError'));
    }

    if (method !== 'GET') this.config.sharedReads?.clear();

    successListeners.forEach((l) => {
      try {
        l();
      } catch {
        // A listener never changes what the caller gets.
      }
    });

    return checked(json, schema);
  }

  async get<T>(endpoint: string, schema?: ZodSchema<T>): Promise<T> {
    const shared = this.config.sharedReads;
    if (!shared) return this.request<T>(endpoint, { method: 'GET', schema });
    // Keyed by who is asked about, so an answer is only ever shared for the same person and profile. Each caller
    // checks the answer against its own schema.
    const target = profileFor(endpoint, this.fixedProfileId);
    const key = `${this.baseUrl}|${target?.id ?? ''}|${endpoint}`;
    return checked(await shared.share(key, () => this.request<unknown>(endpoint, { method: 'GET' })), schema);
  }

  post<T>(endpoint: string, body?: unknown, schema?: ZodSchema<T>, ifMatch?: string | null): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      schema,
      ...ifMatchHeader(ifMatch),
    });
  }

  put<T>(endpoint: string, body?: unknown, schema?: ZodSchema<T>, ifMatch?: string | null): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
      schema,
      ...ifMatchHeader(ifMatch),
    });
  }

  patch<T>(endpoint: string, body?: unknown, schema?: ZodSchema<T>, ifMatch?: string | null): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
      schema,
      ...ifMatchHeader(ifMatch),
    });
  }

  /** `body` is for the few DELETE routes that take one (a removal reason). */
  delete<T>(endpoint: string, schema?: ZodSchema<T>, body?: unknown): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE', body: body ? JSON.stringify(body) : undefined, schema });
  }
}

import { authService } from '../auth/auth-service';
import { resolveApiBaseUrl } from '../config/environment';

/** prod, dev or local, picked by EXPO_PUBLIC_APP_ENV (services/config/environment.ts). */
export const getApiBaseUrl = (): string => resolveApiBaseUrl();

// Default production-ready client instance with dynamic URL and persisted token
export const api = new ApiClient({
  baseUrl: getApiBaseUrl(),
  getToken: () => authService.getToken(),
  // A 401 renews the session once and retries; only a server-rejected refresh ends it.
  refreshSession: (failedToken) => authService.refreshSession(failedToken),
  onAccountInactive: () => authService.expireSession({ accountInactive: true }),
  onAccountIncomplete: () => authService.markProfileIncomplete(),
  sharedReads,
});
// A sign-out, another person or another profile: nothing answered before is handed to what comes after.
authService.subscribe(() => sharedReads.clear());
subscribeActingProfile(() => sharedReads.clear());

