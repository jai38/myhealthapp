// An in-memory cache that belongs to one signed-in person AND one profile (Phase 12: the profile the person is
// acting on). It is emptied when the session ends, the signed-in user changes or the current profile changes, and every read and write is checked against the current user as well, so
// one person's doses or medicines can never be shown to another on the same phone. Nothing is
// written to disk. The clearing is not left to a screen.
import { currentScopeKey, subscribeScope } from '../profile/scope';

export interface SessionCache<T> {
  get(key: string): T | undefined;
  set(key: string, value: T): void;
  clear(): void;
}

export function createSessionCache<T>(): SessionCache<T> {
  const entries = new Map<string, T>();
  // The (account, profile) the entries belong to. null means nobody is signed in: a sign-in as anyone clears them.
  const scope = currentScopeKey;
  let owner: string | null = scope();

  // Re-check on every access: the user or the profile may have changed between two events.
  const sync = (): void => {
    const current = scope();
    if (current !== owner) {
      entries.clear();
      owner = current;
    }
  };

  // Signing out or switching user clears at once, whether or not any screen is mounted.
  subscribeScope(() => {
    sync();
  });

  return {
    get: (key) => (sync(), entries.get(key)),
    set: (key, value) => {
      sync();
      entries.set(key, value);
    },
    clear: () => entries.clear(),
  };
}
