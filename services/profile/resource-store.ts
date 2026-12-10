// Shared helpers for the Profile screens' server data (Plan v2 Phase 3, T4): a `{ data }` reply
// checked against its schema, and a small shared copy so the Profile tab and its detail screens
// show the same values. Nothing here logs: health values never reach a log (rule 8).
import { z } from 'zod';
import { ApiError } from '../api/client';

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

export function createResourceStore<T>(fetchValue: () => Promise<T>): ResourceStore<T> {
  let current: T | null = null;
  const listeners = new Set<Listener<T>>();
  const emit = () => listeners.forEach((l) => l(current));
  return {
    get: () => current,
    set(value) {
      current = value;
      emit();
    },
    async load() {
      const value = await fetchValue();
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
