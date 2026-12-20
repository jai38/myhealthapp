// The "Names of people" switch (Settings → Notifications): whether a push about a family profile may name the person on
// THIS phone's lock screen. Off by default. The state lives on the server per phone, so it is read once and each change
// is sent; a failed change goes back to what it was and says so.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FamilyApi } from '../../services/family/family-client';

export interface LockScreenNames {
  /** null until read, or when it could not be read (the switch is then not shown, never guessed). */
  on: boolean | null;
  failed: boolean;
  change: (next: boolean) => void;
}

export function useLockScreenNames(api: Pick<FamilyApi, 'lockScreenNames' | 'setLockScreenNames'>, enabled: boolean): LockScreenNames {
  const [on, setOn] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    if (!enabled) return;
    api
      .lockScreenNames()
      .then((v) => alive.current && setOn(v))
      .catch(() => alive.current && setOn(null));
    return () => {
      alive.current = false;
    };
  }, [api, enabled]);
  const change = useCallback(
    (next: boolean) => {
      const before = on;
      setOn(next);
      setFailed(false);
      api.setLockScreenNames(next).catch(() => {
        if (!alive.current) return;
        setOn(before);
        setFailed(true);
      });
    },
    [api, on],
  );
  return { on, failed, change };
}
