// The session the app saves after POST /auth/claim: the same account and phone, the new tokens and the profile that was
// handed over (the token's profile changed, so the old access token stops working). Pure, so it can be tested.
import type { ClaimResult } from '../../services/family/family-types';

export interface ClaimBase {
  userId: string;
  phone?: string;
}

/** The token's `expiresAt` is epoch ms (a number) or an ISO string, depending on the route. */
export function expiresAtMs(v: string | number): number {
  if (typeof v === 'number') return v;
  const n = Date.parse(v);
  return Number.isFinite(n) ? n : Date.now() + 15 * 60 * 1000;
}

export function claimedSession(current: ClaimBase, r: ClaimResult) {
  return {
    accessToken: r.accessToken,
    refreshToken: r.refreshToken,
    expiresAt: expiresAtMs(r.expiresAt),
    userId: current.userId,
    patientProfileId: r.profileId,
    phone: current.phone,
    fullName: r.name,
    profileComplete: true,
    // Stays 'pending' until "Who keeps access" is done; the flow ends the onboarding itself.
    onboarding: 'pending' as const,
  };
}
