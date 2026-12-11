// An in-memory cache that belongs to one signed-in person. It is emptied when the session ends or the
// signed-in user changes, and every read and write is checked against the current user as well, so
// one person's doses or medicines can never be shown to another on the same phone. Nothing is
// written to disk. The clearing is not left to a screen.
import { authService } from './auth-service';

export interface SessionCache<T> {
  get(key: string): T | undefined;
  set(key: string, value: T): void;
  clear(): void;
}

export function createSessionCache<T>(): SessionCache<T> {
  const entries = new Map<string, T>();
  // The user the entries belong to. null means nobody is signed in: a sign-in as anyone clears them.
  let owner: string | null = authService.getSession()?.userId ?? null;

  // Re-check on every access: the user may have changed between two events.
  const sync = (): void => {
    const current = authService.getSession()?.userId ?? null;
    if (current !== owner) {
      entries.clear();
      owner = current;
    }
  };

  // Signing out or switching user clears at once, whether or not any screen is mounted.
  authService.subscribe(() => {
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
