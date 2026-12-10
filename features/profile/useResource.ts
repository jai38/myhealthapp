// The shared copy of one piece of server data (health profile, implants, emergency contact) for a
// screen: loads when the screen opens, follows later saves, and keeps what it last had when a
// reload fails ("Saved on this phone", PR-03 §5).
import { useCallback, useEffect, useState } from 'react';
import type { ResourceStore } from '../../services/profile/resource-store';

export interface Resource<T> {
  data: T | null;
  loading: boolean;
  /** The last load failed. With `data` set, the screen shows the older copy and says so. */
  failed: boolean;
  reload: () => void;
}

export function useResource<T>(store: ResourceStore<T>): Resource<T> {
  const [data, setData] = useState<T | null>(store.get());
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
    const unsubscribe = store.subscribe(setData);
    reload();
    return unsubscribe;
  }, [store, reload]);

  return { data, loading, failed, reload };
}
