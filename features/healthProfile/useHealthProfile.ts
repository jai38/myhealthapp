// The shared health profile for Today's card and the Profile tab (Phase 6). Loads once when the
// dev switch is on and a screen asks; HealthProfileFlow updates the same copy after a save.
import { useCallback, useEffect, useState } from 'react';
import { isHealthProfileEnabled } from '../../services/config/healthProfile';
import { healthProfileStore, type HealthProfileStore } from '../../services/profile/health-profile-service';
import type { HealthProfile } from '../../services/profile/health-profile-types';

export interface UseHealthProfile {
  enabled: boolean;
  profile: HealthProfile | null;
  loading: boolean;
  failed: boolean;
  reload: () => void;
}

export function useHealthProfile(
  options: { enabled?: boolean; store?: HealthProfileStore } = {},
): UseHealthProfile {
  const enabled = options.enabled ?? isHealthProfileEnabled();
  const store = options.store ?? healthProfileStore;
  const [profile, setProfile] = useState<HealthProfile | null>(store.get());
  const [loading, setLoading] = useState(enabled && store.get() === null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(() => {
    if (!enabled) return;
    setLoading(true);
    setFailed(false);
    store
      .load()
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, [enabled, store]);

  useEffect(() => {
    if (!enabled) return;
    const unsubscribe = store.subscribe(setProfile);
    reload();
    return unsubscribe;
  }, [enabled, store, reload]);

  return { enabled, profile: enabled ? profile : null, loading, failed, reload };
}
