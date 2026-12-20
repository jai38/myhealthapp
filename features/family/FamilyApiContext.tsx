// The family calls the screens use. The default is the real client; the dev preview and tests give a fake one.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { familyApi, type FamilyApi } from '../../services/family/family-client';

const Ctx = createContext<FamilyApi>(familyApi);

export function FamilyApiProvider({ api, children }: { api: FamilyApi; children: React.ReactNode }) {
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useFamilyApi(): FamilyApi {
  return useContext(Ctx);
}

export type LoadState<T> = { status: 'loading' } | { status: 'failed'; error: unknown } | { status: 'ready'; data: T };

/** Loads once, and again on `reload()`. A failed reload keeps nothing: the screen shows Try Again (no stale health data here). */
export function useLoad<T>(load: () => Promise<T>): { state: LoadState<T>; reload: () => void } {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' });
  const alive = useRef(true);
  const loader = useRef(load);
  loader.current = load;
  const run = useCallback(() => {
    setState((s) => (s.status === 'ready' ? s : { status: 'loading' }));
    loader
      .current()
      .then((data) => alive.current && setState({ status: 'ready', data }))
      .catch((error) => alive.current && setState({ status: 'failed', error }));
  }, []);
  useEffect(() => {
    alive.current = true;
    run();
    return () => {
      alive.current = false;
    };
  }, [run]);
  return { state, reload: run };
}
