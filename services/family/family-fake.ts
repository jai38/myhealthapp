// A fake `FamilyApi` for the dev preview and tests: synthetic people only ("Asha Test", "Mom Test"), no network,
// nothing that looks like a real number. The reply to a number is the same whether or not it is "registered".
import { ApiError } from '../api/client';
import type { FamilyApi } from './family-client';
import type { ManagedProfile } from './family-types';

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

export function createFakeFamilyApi(opts: { profiles?: ManagedProfile[]; enabled?: boolean } = {}): FamilyApi & { setProfiles(p: ManagedProfile[]): void } {
  let profiles = opts.profiles ?? [FAKE_MOM];
  const off = () => {
    if (opts.enabled === false) throw new ApiError(404, 'NOT_FOUND', 'Not found');
  };
  return {
    setProfiles: (p) => {
      profiles = p;
    },
    async listManaged() {
      off();
      return { profiles, sentRequests: [], limits: { maxProfiles: 5, used: profiles.length, canAdd: profiles.length < 5 } };
    },
    async requestAdult() {
      off();
      return INVITE;
    },
    async incomingRequests() {
      off();
      return [];
    },
    async consentCode() {
      off();
      return CODE;
    },
    async consent(grantId, _body) {
      off();
      return { grantId, status: 'ACTIVE', accessLevel: 'FULL' };
    },
    async decline(grantId) {
      off();
      return { grantId, status: 'REVOKED' };
    },
    async cancelRequest(requestId) {
      off();
      return { requestId, status: 'CANCELLED' };
    },
    async changeAccess(grantId, body) {
      off();
      return { grantId, accessLevel: body.accessLevel };
    },
    async removeAccess(grantId) {
      off();
      return { grantId, status: 'REVOKED' };
    },
    async stopManaging(grantId) {
      off();
      return { grantId, status: 'REVOKED' };
    },
    async listAccess(profileId) {
      off();
      return { profileId: profileId ?? 'profile-own-0001', isOwner: true, entries: [] };
    },
    async accessActivity() {
      off();
      return [];
    },
    async childConsentCode() {
      off();
      return CODE;
    },
    async createChild(input) {
      off();
      return { profileId: 'profile-child-new', grantId: 'grant-child-new', name: input.fullName, role: 'GUARDIAN', accessLevel: 'FULL' };
    },
    async inviteGuardian() {
      off();
      return INVITE;
    },
    async setChildAiReading(profileId, enabled) {
      off();
      return { profileId, enabled, changedAt: '2026-12-19T10:00:00.000Z' };
    },
    async startHandover() {
      off();
      return INVITE;
    },
    async decideFormerGuardian() {
      off();
      return {};
    },
    async deletionWarning() {
      off();
      return { deletesChildProfiles: false, children: [], suggestion: null };
    },
    async setAlertLevel(grantId, alertLevel) {
      off();
      return { grantId, alertLevel };
    },
    async setLockScreenNames() {
      return {};
    },
    async claim() {
      throw new ApiError(404, 'NOT_FOUND', 'Not found');
    },
  };
}
