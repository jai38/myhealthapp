// Shared helpers for the Profile screens' server data (Plan v2 Phase 3, T4): a `{ data }` reply
// checked against its schema, and a small shared copy so the Profile tab and its detail screens
// show the same values. Nothing here logs: health values never reach a log (rule 8).
import { z } from 'zod';
import { ApiError } from '../api/client';
import { currentScopeKey, subscribeScope } from './scope';

/** The `data` of a `{ data }` reply, checked against its schema. */
export async function replyData<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

type Listener<T> = (value: T | null) => void;

export interface ResourceStore<T> {
  get(): T | null;
  set(value: T | null): void;
  load(): Promise<T>;
  subscribe(listener: Listener<T>): () => void;
}

/**
 * The copy belongs to one signed-in person AND one profile (T3-01): it is emptied when the session ends, the user
 * changes or the current profile changes, and a reply asked for under another one is not kept.
 */
export function createResourceStore<T>(fetchValue: () => Promise<T>): ResourceStore<T> {
  let current: T | null = null;
  let owner: string | null = currentScopeKey();
  const listeners = new Set<Listener<T>>();
  const emit = () => listeners.forEach((l) => l(current));
  const sync = (): void => {
    const scope = currentScopeKey();
    if (scope === owner) return;
    owner = scope;
    if (current === null) return;
    current = null;
    emit();
  };
  subscribeScope(sync);
  return {
    get: () => (sync(), current),
    set(value) {
      sync();
      current = value;
      emit();
    },
    async load() {
      sync();
      const asked = owner;
      const value = await fetchValue();
      sync();
      if (asked !== owner) return value;
      current = value;
      emit();
      return value;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
