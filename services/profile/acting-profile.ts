// The one "current profile" the whole app acts on (Phase 12, A1). This module is only the state and what is
// derived from it: no network, no storage, no imports from the auth service, so the API client, the session
// caches and the offline queue can all read it without an import cycle. The controller that fills it (switching,
// the managed list, the saved choice) is `current-profile.ts`.
//
// Nothing here holds a medicine, a dose or a record: ids, a display name and an access level only (rule 8).

export type ProfileKind = 'self' | 'managed';
/** OWNER is the person's own profile; FULL and VIEW are the grant levels (api.md, "Acting profile"). */
export type AccessLevel = 'OWNER' | 'FULL' | 'VIEW';

export interface ActingProfile {
  /** The signed-in account. */
  userId: string;
  /** The signed-in user's own profile id (the one in the token). */
  ownProfileId: string;
  /** The profile every patient-data request is about. */
  profileId: string;
  kind: ProfileKind;
  accessLevel: AccessLevel;
  /** The name to show ("Mom"). Never logged. */
  name: string | null;
  grantId: string | null;
}

let state: ActingProfile | null = null;
const listeners = new Set<() => void>();

export function getActingProfile(): ActingProfile | null {
  return state;
}

/** Sets the acting profile (null: nobody signed in). Tells listeners only when the account or profile changed. */
export function setActingProfile(next: ActingProfile | null): void {
  const same =
    state === next ||
    (state !== null &&
      next !== null &&
      state.userId === next.userId &&
      state.profileId === next.profileId &&
      state.ownProfileId === next.ownProfileId &&
      state.kind === next.kind &&
      state.accessLevel === next.accessLevel &&
      state.name === next.name &&
      state.grantId === next.grantId);
  if (same) return;
  state = next;
  listeners.forEach((l) => {
    try {
      l();
    } catch {
      // A listener never changes what the others get.
    }
  });
}

export function subscribeActingProfile(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `userId:profileId`: what every on-phone cache, the offline queue and a draft are keyed by. null when signed out. */
export function actingScopeKey(): string | null {
  return state ? `${state.userId}:${state.profileId}` : null;
}

/** The scope of a given account and profile (for data that is not about the current profile). */
export function scopeKeyFor(userId: string, profileId: string): string {
  return `${userId}:${profileId}`;
}

/**
 * Whether the person may change the acting profile's data. VIEW may not (api.md: 403 `VIEW_ONLY`). Signed out
 * there is nothing to protect, so it answers true; the routes refuse an anonymous write on their own.
 */
export function canWriteActing(profile: ActingProfile | null = state): boolean {
  return profile === null ? true : profile.accessLevel !== 'VIEW';
}

export const PROFILE_HEADER = 'X-Profile-Id';

/** `X-Profile-Id` for the signed-in person's OWN profile, whatever the current profile is (the reminder engine uses it). */
export function ownProfileHeader(): Record<string, string> {
  return state ? { [PROFILE_HEADER]: state.ownProfileId } : {};
}

// Routes that act on the login, not on a managed profile: with another profile's id they are 404 (api.md,
// "Owner-only routes"), so they always carry the person's own id.
const OWNER_ONLY = [/^\/auth(\/|\?|$)/, /^\/family(\/|\?|$)/, /^\/account\/deactivate/, /^\/account\/deletion/];

export function isOwnerOnlyPath(endpoint: string): boolean {
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return OWNER_ONLY.some((re) => re.test(path));
}

/** The writes a VIEW manager may still make: the viewer's own notification marks, and telling the owner a card was shared. */
const VIEW_WRITES = [/^\/notifications\/[^/?]+\/read(\?|$)/, /^\/notifications\/read-all(\?|$)/, /^\/notifications\/[^/?]+\/dismiss(\?|$)/, /^\/patient\/emergency-card\/share(\?|$)/];

export function viewOnlyMayCall(method: string, endpoint: string): boolean {
  if (method.toUpperCase() === 'GET' || method.toUpperCase() === 'HEAD') return true;
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return VIEW_WRITES.some((re) => re.test(path));
}

// ---- Access lost ---------------------------------------------------------------------------------------------

type AccessLostHandler = (profileId: string) => void;
let accessLost: AccessLostHandler | null = null;

/** The controller registers what happens when a request for a managed profile came back 404. */
export function setAccessLostHandler(handler: AccessLostHandler | null): void {
  accessLost = handler;
}

export function reportPossibleAccessLoss(profileId: string): void {
  try {
    accessLost?.(profileId);
  } catch {
    // Never changes the error the caller gets.
  }
}
