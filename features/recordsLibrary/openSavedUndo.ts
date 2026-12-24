// Undo for "Open Saved Record" (T05-13, api.md POST /records/:id/restore): the server hid the new upload and can
// bring it back for 10 minutes. Kept in memory only: two record ids and a time, never anything from the record.
import { getActingProfile } from '../../services/profile/acting-profile';

export const RESTORE_WINDOW_MS = 10 * 60 * 1000;

export interface OpenSavedUndo {
  hiddenId: string;
  openedId: string;
  profileId: string | null;
  until: number;
}

let pending: OpenSavedUndo | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function offerUndo(ids: { hiddenId: string; openedId: string }, now: number = Date.now()): void {
  pending = { ...ids, profileId: getActingProfile()?.profileId ?? null, until: now + RESTORE_WINDOW_MS };
  emit();
}
export const pendingUndo = (): OpenSavedUndo | null => pending;
export function clearUndo(): void {
  pending = null;
  emit();
}
export function subscribeUndo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
