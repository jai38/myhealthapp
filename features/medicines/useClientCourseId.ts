// T3-11: the id a create form sends with its course. The same form sent again (a retry after a lost reply, a double
// tap) carries the same id, so the server returns the course it already made. A changed form gets a new id, or the
// server would answer with the old course and the change would be lost.
import { useCallback, useRef } from 'react';
import { newClientEntryId } from '../../services/offline/dose-queue';

export function useClientCourseId(): <T extends object>(body: T) => T & { clientCourseId: string } {
  const last = useRef<{ json: string; id: string } | null>(null);
  return useCallback(<T extends object>(body: T) => {
    const json = JSON.stringify(body);
    if (last.current?.json !== json) last.current = { json, id: newClientEntryId() };
    return { ...body, clientCourseId: last.current.id };
  }, []);
}
