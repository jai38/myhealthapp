// Drafts (a half-typed form, an unsent edit) are kept per (account, profile) (Phase 12, A1), in memory only: a draft
// written while acting for Mom is never read back on your own profile, nor the other way round, and every draft is
// dropped on sign-out. Nothing is written to disk and nothing is logged (rule 8). Keys are the caller's own labels.
import { currentScopeKey, subscribeScope } from './scope';
import { registerProfileWipeStep } from './profile-wipe';
import { scopeKeyFor } from './acting-profile';

export interface ScopedDrafts<T> {
  get(key: string): T | undefined;
  set(key: string, value: T): void;
  delete(key: string): void;
  clear(): void;
}

export function createScopedDrafts<T>(scope: () => string | null = currentScopeKey): ScopedDrafts<T> {
  const byScope = new Map<string, Map<string, T>>();
  const bucket = (create: boolean): Map<string, T> | undefined => {
    const s = scope();
    if (s === null) return undefined;
    let b = byScope.get(s);
    if (!b && create) {
      b = new Map();
      byScope.set(s, b);
    }
    return b;
  };
  // Signed out: every profile's drafts go. A switch keeps them apart by scope, so each profile finds its own again.
  subscribeScope(() => {
    if (scope() === null) byScope.clear();
  });
  registerProfileWipeStep((userId, profileId) => void byScope.delete(scopeKeyFor(userId, profileId)));
  return {
    get: (key) => bucket(false)?.get(key),
    set: (key, value) => void bucket(true)?.set(key, value),
    delete: (key) => void bucket(false)?.delete(key),
    clear: () => byScope.clear(),
  };
}
