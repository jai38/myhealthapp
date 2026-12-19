// The (account, profile) scope that on-phone data is keyed by (Phase 12, A1). While the current-profile controller
// has not run yet, the scope is the signed-in person's own profile, which is also what it will be set to, so a
// cold start never looks like a profile change and nothing is cleared for it.
import { authService } from '../auth/auth-service';
import { actingScopeKey, scopeKeyFor, subscribeActingProfile } from './acting-profile';

export function currentScopeKey(): string | null {
  const acting = actingScopeKey();
  if (acting) return acting;
  const s = authService.getSession();
  return s ? scopeKeyFor(s.userId, s.patientProfileId) : null;
}

/** Tells `listener` when the account or the profile changes. Returns the unsubscribe. */
export function subscribeScope(listener: () => void): () => void {
  const a = authService.subscribe(() => listener());
  const b = subscribeActingProfile(listener);
  return () => {
    a();
    b();
  };
}
