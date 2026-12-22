// What the phone deletes when access to ONE managed profile ends (removed, stopped, or the dependent turned 18): that
// profile's data only, never the person's own. This is just the registry and the runner, like local-wipe.ts; the steps
// that know what to delete are registered in security/default-wipe-steps.ts. Ids only, nothing logged (rule 8).
export type ProfileWipeStep = (userId: string, profileId: string) => void | Promise<void>;

const steps = new Set<ProfileWipeStep>();

export function registerProfileWipeStep(step: ProfileWipeStep): () => void {
  steps.add(step);
  return () => steps.delete(step);
}

/** Runs every step; one that fails does not stop the others. Never throws. */
export async function wipeProfileData(userId: string, profileId: string): Promise<void> {
  for (const step of [...steps]) {
    try {
      await step(userId, profileId);
    } catch {
      // Leaving some data is better than leaving all of it.
    }
  }
}
