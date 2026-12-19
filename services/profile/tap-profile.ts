// Which profile a notification tap is about (Phase 12, A1). A server push (the follow-up for a dose that is still not
// confirmed) carries `{ type, patientProfileId }` only; a reminder this phone scheduled carries no profile and is
// the person's own. This only READS the id out of a push to decide where the tap goes: no request here sends it
// (identity is the token's; the X-Profile-Id header comes from the current profile).
import { getActingProfile } from './acting-profile';

/** The profile id a push names, or null when it names none. */
export function profileNamedBy(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const id = (data as { patientProfileId?: unknown }).patientProfileId;
  return typeof id === 'string' && id !== '' ? id : null;
}

/**
 * Makes the profile a tap is about the current one. `switchProfile` resolves false when that profile is not open to
 * this person any more. Returns false when nothing should be opened.
 */
export async function switchForTap(data: unknown, switchProfile: ((profileId: string) => Promise<boolean>) | undefined): Promise<boolean> {
  const acting = getActingProfile();
  if (!switchProfile || !acting) return true;
  const wanted = profileNamedBy(data) ?? acting.ownProfileId;
  if (wanted === acting.profileId) return true;
  try {
    return await switchProfile(wanted);
  } catch {
    return false;
  }
}
