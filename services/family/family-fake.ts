// A fake `FamilyApi` for the dev preview and tests: synthetic people only ("Asha Test", "Mom Test"), no network,
// nothing that looks like a real number. The reply to a number is the same whether or not it is "registered".
import { ApiError } from '../api/client';
import type { FamilyApi } from './family-client';
import type { AccessEntry, ActivityList, BlockedNumber, ClosedRequest,
  EndedDependent, ConsentReceipt, DeletionWarning, HandoverStatus, IncomingRequest, ManagedProfile, SentRequest } from './family-types';

export const FAKE_MOM: ManagedProfile = {
  grantId: 'grant-mom-0001',
  profileId: 'profile-mom-0001',
  name: 'Mom Test',
  kind: 'SELF',
  role: 'MANAGER',
  accessLevel: 'FULL',
  alertLevel: 'ALL',
  status: 'ACTIVE',
  available: true,
  consentedAt: '2026-12-01T09:00:00.000Z',
  dependent: null,
};

export const FAKE_CHILD: ManagedProfile = {
  grantId: 'grant-riya-0001',
  profileId: 'profile-riya-0001',
  name: 'Riya Test',
  kind: 'DEPENDENT',
  role: 'GUARDIAN',
  accessLevel: 'FULL',
  alertLevel: 'ALL',
  status: 'ACTIVE',
  available: true,
  consentedAt: '2026-12-02T09:00:00.000Z',
  dependent: {
    dateOfBirth: '2015-05-05',
    turnsEighteenOn: '2033-05-05',
    canHandOver: false,
    aiReadingEnabled: false,
    guardianCount: 1,
    soleGuardian: true,
  },
};

const INVITE = {
  requestId: 'request-fake-0001',
  status: 'REQUEST_RECEIVED',
  message: "If they use Ayoreni, they'll get a request. Otherwise you can send an invite.",
  shareText: 'Asha Test invites you to share a health profile on Ayoreni.',
};
const CODE = { requestId: 'code-fake-0001', codeLength: 6, expiresInSeconds: 300, resendAfterSeconds: 30, channel: 'SMS', smsAvailable: true };

export const FAKE_INCOMING: IncomingRequest = {
  kind: 'access',
  grantId: 'grant-req-0001',
  role: 'MANAGER',
  accessLevel: 'FULL',
  requestedAt: '2026-12-18T09:00:00.000Z',
  expiresAt: '2026-12-25T09:00:00.000Z',
  requester: { name: 'Asha Test' },
  profile: null,
};

export const FAKE_ACCESS: AccessEntry[] = [
  {
    grantId: 'grant-asha-0001',
    role: 'MANAGER',
    name: 'Asha Test',
    accessLevel: 'FULL',
    alertLevel: 'ALL',
    status: 'ACTIVE',
    requestedAt: '2026-12-01T08:00:00.000Z',
    consentedAt: '2026-12-01T09:00:00.000Z',
    isYou: false,
    canChange: true,
    canRemove: true,
    needsDecision: false,
  },
  {
    grantId: 'grant-ravi-0001',
    role: 'MANAGER',
    name: 'Ravi Test',
    accessLevel: 'VIEW',
    alertLevel: 'CRITICAL_ONLY',
    status: 'ACTIVE',
    requestedAt: '2026-12-05T08:00:00.000Z',
    consentedAt: '2026-12-05T09:00:00.000Z',
    isYou: false,
    canChange: true,
    canRemove: true,
    needsDecision: false,
  },
];

export const FAKE_ACTIVITY: ActivityList = [
  { actorId: 'user-asha', actorName: 'Asha Test', isYou: false, action: 'FAMILY_GRANT_CONSENTED', at: '2026-12-01T09:00:00.000Z' },
  { actorId: 'user-me', actorName: 'Riya Test', isYou: true, action: 'FAMILY_GRANT_LEVEL_CHANGED', at: '2026-12-10T10:30:00.000Z' },
];

export const FAKE_SENT: SentRequest = {
  requestId: 'request-sent-0001',
  kind: 'ADULT_MANAGE',
  phoneMasked: '+91 ••••• ••210',
  accessLevel: 'VIEW',
  profileId: null,
  expiresAt: '2026-12-26T09:00:00.000Z',
  shareText: 'Asha Test invites you to share a health profile on Ayoreni.',
};

export interface FakeFamilyOptions {
  profiles?: ManagedProfile[];
  enabled?: boolean;
  sentRequests?: SentRequest[];
  incoming?: IncomingRequest[];
  access?: AccessEntry[];
  activity?: ActivityList;
  deletionWarning?: DeletionWarning;
  handover?: HandoverStatus;
  endedAtEighteen?: EndedDependent[];
  blocked?: BlockedNumber[];
  closed?: ClosedRequest[];
  receipt?: ConsentReceipt;
  lockScreenNames?: boolean;
  /** What `claim` does: succeed, or throw this error. Default: 404 (no handover waits). */
  claim?: 'ok' | ApiError;
  /** Makes the next call of the named method fail (previews of error states). */
  failWith?: Partial<Record<keyof FamilyApi, ApiError>>;
}

export function createFakeFamilyApi(opts: FakeFamilyOptions = {}): FamilyApi & { setProfiles(p: ManagedProfile[]): void } {
  let profiles = opts.profiles ?? [FAKE_MOM];
  let sent = opts.sentRequests ?? [];
  let incoming = opts.incoming ?? [];
  let access = opts.access ?? [];
  let lockNames = opts.lockScreenNames ?? false;
  let handover: HandoverStatus = opts.handover ?? { status: 'NONE' };
  let blocked = opts.blocked ?? [];
  const off = (name?: keyof FamilyApi) => {
    if (opts.enabled === false) throw new ApiError(404, 'NOT_FOUND', 'Not found');
    const fail = name ? opts.failWith?.[name] : undefined;
    if (fail) throw fail;
  };
  const base: FamilyApi & { setProfiles(p: ManagedProfile[]): void } = {
    setProfiles: (p) => {
      profiles = p;
    },
    async listManaged() {
      off('listManaged');
      return { profiles, sentRequests: sent, limits: { maxProfiles: 5, used: profiles.length + sent.length, canAdd: profiles.length + sent.length < 5 }, ...(opts.closed ? { closedRequests: opts.closed } : {}), ...(opts.endedAtEighteen ? { endedAtEighteen: opts.endedAtEighteen } : {}) };
    },
    async requestAdult() {
      off('requestAdult');
      return INVITE;
    },
    async incomingRequests() {
      off('incomingRequests');
      return incoming;
    },
    async consentCode() {
      off('consentCode');
      return CODE;
    },
    async consent(grantId, _body) {
      off('consent');
      incoming = incoming.filter((r) => r.grantId !== grantId);
      return { grantId, status: 'ACTIVE', accessLevel: 'FULL' };
    },
    async decline(grantId) {
      off('decline');
      incoming = incoming.filter((r) => r.grantId !== grantId);
      return { grantId, status: 'REVOKED' };
    },
    async cancelRequest(requestId) {
      off('cancelRequest');
      sent = sent.filter((r) => r.requestId !== requestId);
      return { requestId, status: 'CANCELLED' };
    },
    async changeAccess(grantId, body) {
      off('changeAccess');
      access = access.map((e) => (e.grantId === grantId ? { ...e, accessLevel: body.accessLevel, asksForFullAccess: false } : e));
      incoming = incoming.filter((r) => !(r.kind === 'full_access' && r.grantId === grantId));
      return { grantId, accessLevel: body.accessLevel };
    },
    async setSharePrivate(grantId, share) {
      off('setSharePrivate');
      access = access.map((e) => (e.grantId === grantId ? { ...e, sharePrivateConditions: share } : e));
      return { grantId, sharePrivateConditions: share };
    },
    async removeAccess(grantId) {
      off('removeAccess');
      access = access.filter((e) => e.grantId !== grantId);
      return { grantId, status: 'REVOKED' };
    },
    async stopManaging(grantId) {
      off('stopManaging');
      profiles = profiles.filter((p) => p.grantId !== grantId);
      return { grantId, status: 'REVOKED' };
    },
    async listAccess(profileId) {
      off('listAccess');
      return { profileId: profileId ?? 'profile-own-0001', isOwner: !profileId, entries: access };
    },
    async accessActivity() {
      off('accessActivity');
      return opts.activity ?? [];
    },
    async childConsentCode() {
      off('childConsentCode');
      return CODE;
    },
    async createChild(input) {
      off('createChild');
      return { profileId: 'profile-child-new', grantId: 'grant-child-new', name: input.fullName, role: 'GUARDIAN', accessLevel: 'FULL', displayName: input.displayName ?? null, relationship: input.relationship ?? null };
    },
    async inviteGuardian() {
      off('inviteGuardian');
      return INVITE;
    },
    async setChildAiReading(profileId, enabled) {
      off('setChildAiReading');
      return { profileId, enabled, changedAt: '2026-12-19T10:00:00.000Z' };
    },
    async startHandover() {
      off('startHandover');
      return { ...INVITE, handoverCode: 'K7M3QX9R', expiresAt: '2027-01-03T10:00:00.000Z', claimableAfter: null };
    },
    async handoverStatus() {
      off('handoverStatus');
      return handover;
    },
    async cancelHandover(profileId) {
      off('cancelHandover');
      handover = { status: 'NONE' };
      return { profileId, status: 'CANCELLED' };
    },
    async objectHandover(profileId) {
      off('objectHandover');
      handover = { status: 'NONE' };
      return { profileId, status: 'CANCELLED' };
    },
    async decideFormerGuardian(grantId) {
      off('decideFormerGuardian');
      access = access.filter((e) => e.grantId !== grantId);
      return {};
    },
    async deletionWarning() {
      off('deletionWarning');
      return opts.deletionWarning ?? { deletesChildProfiles: false, children: [], suggestion: null };
    },
    async setAlertLevel(grantId, alertLevel) {
      off('setAlertLevel');
      return { grantId, alertLevel };
    },
    async setLockScreenNames(enabled) {
      lockNames = enabled;
      return {};
    },
    async lockScreenNames() {
      return lockNames;
    },
    async resendRequest() {
      off('resendRequest');
      return INVITE;
    },
    async askFullAccess(grantId) {
      off('askFullAccess');
      return { grantId, requestedAt: '2026-12-20T09:00:00.000Z', expiresAt: '2026-12-27T09:00:00.000Z' };
    },
    async declineFullAccess(grantId) {
      off('declineFullAccess');
      incoming = incoming.filter((r) => !(r.kind === 'full_access' && r.grantId === grantId));
      return {};
    },
    async listBlocked() {
      off('listBlocked');
      return blocked;
    },
    async unblockNumber(blockId) {
      off('unblockNumber');
      blocked = blocked.filter((b) => b.blockId !== blockId);
      return { blockId, status: 'UNBLOCKED' };
    },
    async setAlertSwitches() {
      off('setAlertSwitches');
      return {};
    },
    async consentReceipt() {
      off('consentReceipt');
      if (!opts.receipt) throw new ApiError(404, 'NOT_FOUND', 'Not found');
      return opts.receipt;
    },
    async claim() {
      if (opts.claim === 'ok') {
        return { profileId: 'profile-riya-0001', name: 'Riya Test', accessToken: 'preview-access', refreshToken: 'preview-refresh', expiresAt: Date.now() + 900_000, deviceId: 'device-preview' };
      }
      throw opts.claim ?? new ApiError(404, 'NOT_FOUND', 'Not found');
    },
  };
  return base;
}
