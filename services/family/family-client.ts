// The app's side of every /family route and POST /auth/claim (api.md, "Family flows"). Identity is the token's:
// these routes are owner-only, so the API client sends the person's own profile id on them whatever the current
// profile is. No screen calls this yet (Phase 12 A1). Nothing here logs a name, a number or a code (rule 8).
import { z } from 'zod';
import { api as defaultApi, ApiError, type ApiClient } from '../api/client';
import {
  AccessChangeSchema,
  AccessListSchema,
  ActivityListSchema,
  AiReadingSchema,
  AlertChangeSchema,
  ClaimResultSchema,
  ConsentCodeSchema,
  ConsentResultSchema,
  CreatedChildSchema,
  DeletionWarningSchema,
  GrantStatusReplySchema,
  HandoverEndedSchema,
  HandoverStartedSchema,
  HandoverStatusSchema,
  IncomingRequestSchema,
  InviteReplySchema,
  ManagedListSchema,
  RequestCancelSchema,
  type AccessList,
  type ActivityList,
  type AlertLevel,
  type AlertSwitches,
  type BlockedNumber,
  type ConsentReceipt,
  BlockedNumberSchema,
  ConsentReceiptSchema,
  type ClaimResult,
  type ConsentCode,
  type DeletionWarning,
  type FamilyAccessLevel,
  type HandoverStarted,
  type HandoverStatus,
  type IncomingRequest,
  type InviteReply,
  type ManagedList,
  type NewChildInput,
  type RequesterRelationship,
} from './family-types';

export interface FamilyApi {
  /** GET /family/managed. 404 when `FAMILY_PROFILES_ENABLED` is off. */
  listManaged(): Promise<ManagedList>;
  /** POST /family/requests: the reply is the same for any number (no lookup). */
  requestAdult(phone: string, accessLevel: FamilyAccessLevel, who?: { displayName?: string; relationship?: RequesterRelationship }): Promise<InviteReply>;
  /** GET /family/requests/incoming */
  incomingRequests(): Promise<IncomingRequest[]>;
  /** POST /family/requests/:grantId/consent/code: a code to the consenting person's own number. */
  consentCode(grantId: string, installId: string, channel?: 'SMS' | 'WHATSAPP'): Promise<ConsentCode>;
  /** POST /family/requests/:grantId/consent */
  consent(grantId: string, body: { requestId: string; code: string; noticeVersion: string; accessLevel?: FamilyAccessLevel; relationship?: 'CHILD' | 'PARTNER' | 'SIBLING' | 'OTHER'; guardianDeclaration?: true }): Promise<{ grantId: string; status: 'ACTIVE'; accessLevel: FamilyAccessLevel }>;
  /** POST /family/requests/:grantId/decline */
  decline(grantId: string, opts?: { blockNumber?: boolean }): Promise<{ grantId: string; status: string }>;
  /** DELETE /family/requests/:requestId: the sender withdraws a waiting request. */
  cancelRequest(requestId: string): Promise<{ requestId: string; status: string }>;
  /** PATCH /family/access/:grantId: raising to FULL needs `requestId` and `code`. */
  changeAccess(grantId: string, body: { accessLevel: FamilyAccessLevel; requestId?: string; code?: string }): Promise<{ grantId: string; accessLevel?: FamilyAccessLevel }>;
  /** PATCH /family/access/:grantId { sharePrivateConditions }: the owner only, no code. */
  setSharePrivate(grantId: string, share: boolean): Promise<{ grantId: string; sharePrivateConditions?: boolean | null }>;
  /** DELETE /family/access/:grantId: the owner removes a manager. */
  removeAccess(grantId: string): Promise<{ grantId: string; status: string }>;
  /** DELETE /family/grants/:grantId: the person ends their own link. */
  stopManaging(grantId: string): Promise<{ grantId: string; status: string }>;
  /** GET /family/access?profileId= */
  listAccess(profileId?: string): Promise<AccessList>;
  /** GET /family/access/activity */
  accessActivity(limit?: number): Promise<ActivityList>;
  /** POST /family/children/consent/code */
  childConsentCode(installId: string, channel?: 'SMS' | 'WHATSAPP'): Promise<ConsentCode>;
  /** POST /family/children. 404 when the child switch is off. */
  createChild(input: NewChildInput): Promise<{ profileId: string; grantId: string; name: string; role: 'GUARDIAN'; accessLevel: 'FULL' }>;
  /** POST /family/children/:profileId/guardians */
  inviteGuardian(profileId: string, phone: string): Promise<InviteReply>;
  /** PUT /family/children/:profileId/ai-reading */
  setChildAiReading(profileId: string, enabled: boolean): Promise<{ profileId: string; enabled: boolean; changedAt: string }>;
  /** POST /family/children/:profileId/handover (from the 18th birthday). */
  startHandover(profileId: string, phone: string): Promise<HandoverStarted>;
  /** GET /family/children/:profileId/handover */
  handoverStatus(profileId: string): Promise<HandoverStatus>;
  /** DELETE /family/children/:profileId/handover: only the guardian who started it. */
  cancelHandover(profileId: string): Promise<{ profileId: string; status: string }>;
  /** POST /family/children/:profileId/handover/object: only the other guardian. */
  objectHandover(profileId: string): Promise<{ profileId: string; status: string }>;
  /** GET /auth/devices/current/reminders: only the `lockScreenNames` flag is read here. */
  lockScreenNames(): Promise<boolean>;
  /** POST /family/access/:grantId/decision: the new owner keeps or removes a former guardian. */
  decideFormerGuardian(grantId: string, decision: 'KEEP' | 'REMOVE', accessLevel?: FamilyAccessLevel): Promise<unknown>;
  /** GET /family/deletion-warning: show before POST /account/deletion. */
  deletionWarning(): Promise<DeletionWarning>;
  /** PATCH /family/grants/:grantId: the person's own alerts for that link. */
  setAlertLevel(grantId: string, alertLevel: AlertLevel): Promise<{ grantId: string; alertLevel: AlertLevel }>;
  /** PUT /auth/devices/current/lock-screen-names */
  setLockScreenNames(enabled: boolean): Promise<unknown>;
  /** POST /family/requests/:requestId/resend (2 days after the last send; earlier is 409 RESEND_TOO_SOON). */
  resendRequest(requestId: string): Promise<InviteReply>;
  /** POST /family/grants/:grantId/full-access-request: a View-only manager asks the owner for Full access. */
  askFullAccess(grantId: string): Promise<{ grantId: string; requestedAt: string; expiresAt: string }>;
  /** POST /family/access/:grantId/full-access/decline: the owner declines; the manager is not told. */
  declineFullAccess(grantId: string): Promise<unknown>;
  /** GET /family/blocked */
  listBlocked(): Promise<BlockedNumber[]>;
  /** DELETE /family/blocked/:blockId */
  unblockNumber(blockId: string): Promise<{ blockId: string; status: string }>;
  /** PATCH /family/grants/:grantId with the four switches (never together with an alert level). */
  setAlertSwitches(grantId: string, switches: Partial<AlertSwitches>): Promise<unknown>;
  /** GET /family/children/:profileId/consent-receipt (the guardian's own receipt). */
  consentReceipt(profileId: string): Promise<ConsentReceipt>;
  /** POST /auth/claim: a new session. The caller saves it through the auth service. The code is the one the guardian read out (the server accepts it with or without a dash, any case). */
  claim(dateOfBirth: string, handoverCode: string): Promise<ClaimResult>;
}

async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

const enc = encodeURIComponent;

export function createFamilyApi(client: Pick<ApiClient, 'get' | 'post' | 'put' | 'patch' | 'delete'> = defaultApi): FamilyApi {
  return {
    listManaged: () => data(client.get('/family/managed'), ManagedListSchema),
    requestAdult: (phone, accessLevel, who) => data(client.post('/family/requests', { phone, accessLevel, ...(who?.displayName ? { displayName: who.displayName } : {}), ...(who?.relationship ? { relationship: who.relationship } : {}) }), InviteReplySchema),
    incomingRequests: () => data(client.get('/family/requests/incoming'), z.array(IncomingRequestSchema)),
    consentCode: (grantId, installId, channel) =>
      data(client.post(`/family/requests/${enc(grantId)}/consent/code`, { installId, ...(channel ? { channel } : {}) }), ConsentCodeSchema),
    consent: (grantId, body) => data(client.post(`/family/requests/${enc(grantId)}/consent`, body), ConsentResultSchema),
    decline: (grantId, opts) => data(opts?.blockNumber ? client.post(`/family/requests/${enc(grantId)}/decline`, { blockNumber: true }) : client.post(`/family/requests/${enc(grantId)}/decline`), GrantStatusReplySchema),
    cancelRequest: (requestId) => data(client.delete(`/family/requests/${enc(requestId)}`), RequestCancelSchema),
    changeAccess: (grantId, body) => data(client.patch(`/family/access/${enc(grantId)}`, body), AccessChangeSchema),
    setSharePrivate: (grantId, share) => data(client.patch(`/family/access/${enc(grantId)}`, { sharePrivateConditions: share }), AccessChangeSchema),
    removeAccess: (grantId) => data(client.delete(`/family/access/${enc(grantId)}`), GrantStatusReplySchema),
    stopManaging: (grantId) => data(client.delete(`/family/grants/${enc(grantId)}`), GrantStatusReplySchema),
    listAccess: (profileId) => data(client.get(profileId ? `/family/access?profileId=${enc(profileId)}` : '/family/access'), AccessListSchema),
    accessActivity: (limit) => data(client.get(limit ? `/family/access/activity?limit=${limit}` : '/family/access/activity'), ActivityListSchema),
    childConsentCode: (installId, channel) =>
      data(client.post('/family/children/consent/code', { installId, ...(channel ? { channel } : {}) }), ConsentCodeSchema),
    createChild: (input) => data(client.post('/family/children', input), CreatedChildSchema),
    inviteGuardian: (profileId, phone) => data(client.post(`/family/children/${enc(profileId)}/guardians`, { phone }), InviteReplySchema),
    setChildAiReading: (profileId, enabled) => data(client.put(`/family/children/${enc(profileId)}/ai-reading`, { enabled }), AiReadingSchema),
    startHandover: (profileId, phone) => data(client.post(`/family/children/${enc(profileId)}/handover`, { phone }), HandoverStartedSchema),
    handoverStatus: (profileId) => data(client.get(`/family/children/${enc(profileId)}/handover`), HandoverStatusSchema),
    cancelHandover: (profileId) => data(client.delete(`/family/children/${enc(profileId)}/handover`), HandoverEndedSchema),
    objectHandover: (profileId) => data(client.post(`/family/children/${enc(profileId)}/handover/object`), HandoverEndedSchema),
    lockScreenNames: async () => {
      const r = await data(client.get('/auth/devices/current/reminders'), z.object({ lockScreenNames: z.boolean().optional() }).passthrough());
      return r.lockScreenNames === true;
    },
    decideFormerGuardian: (grantId, decision, accessLevel) =>
      data(client.post(`/family/access/${enc(grantId)}/decision`, { decision, ...(accessLevel ? { accessLevel } : {}) }), z.unknown()),
    deletionWarning: () => data(client.get('/family/deletion-warning'), DeletionWarningSchema),
    setAlertLevel: (grantId, alertLevel) => data(client.patch(`/family/grants/${enc(grantId)}`, { alertLevel }), AlertChangeSchema),
    setLockScreenNames: (enabled) => data(client.put('/auth/devices/current/lock-screen-names', { enabled }), z.unknown()),
    resendRequest: (requestId) => data(client.post(`/family/requests/${enc(requestId)}/resend`), InviteReplySchema.passthrough()),
    askFullAccess: (grantId) => data(client.post(`/family/grants/${enc(grantId)}/full-access-request`), z.object({ grantId: z.string(), requestedAt: z.string(), expiresAt: z.string() })),
    declineFullAccess: (grantId) => data(client.post(`/family/access/${enc(grantId)}/full-access/decline`), z.unknown()),
    listBlocked: () => data(client.get('/family/blocked'), z.array(BlockedNumberSchema)),
    unblockNumber: (blockId) => data(client.delete(`/family/blocked/${enc(blockId)}`), z.object({ blockId: z.string(), status: z.string() })),
    setAlertSwitches: (grantId, switches) => data(client.patch(`/family/grants/${enc(grantId)}`, switches), z.unknown()),
    consentReceipt: (profileId) => data(client.get(`/family/children/${enc(profileId)}/consent-receipt`), ConsentReceiptSchema),
    claim: (dateOfBirth, handoverCode) => data(client.post('/auth/claim', { dateOfBirth, handoverCode }), ClaimResultSchema),
  };
}

export const familyApi: FamilyApi = createFamilyApi();
