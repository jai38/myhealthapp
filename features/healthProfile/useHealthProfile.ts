// The shared health profile for Today's card and the Profile tab. Loads when a screen asks;
// HealthProfileFlow updates the same copy after a save.
import { useCallback, useEffect, useState } from 'react';
import { healthProfileStore, type HealthProfileStore } from '../../services/profile/health-profile-service';
import type { HealthProfile } from '../../services/profile/health-profile-types';

export interface UseHealthProfile {
  profile: HealthProfile | null;
  loading: boolean;
  failed: boolean;
  reload: () => void;
}

export function useHealthProfile(options: { store?: HealthProfileStore } = {}): UseHealthProfile {
  const store = options.store ?? healthProfileStore;
  const [profile, setProfile] = useState<HealthProfile | null>(store.get());
  const [loading, setLoading] = useState(store.get() === null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(() => {
    setLoading(true);
    setFailed(false);
    store
      .load()
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, [store]);

  useEffect(() => {
    const unsubscribe = store.subscribe(setProfile);
    reload();
    return unsubscribe;
  }, [store, reload]);

  return { profile, loading, failed, reload };
}
