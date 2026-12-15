// The emergency card for the signed-in person: what is on screen now, whether it is the live card or the
// phone's copy, and the three things that change it (open, Edit Card choices, It's Correct). Shared by the
// card and Edit Card, so a choice made on Edit Card is already there when the person goes back.
//
// Every card the server sends is also saved as the phone's copy (D18). When the server cannot be reached the
// card opens from that copy and says when it was updated. The state belongs to one person: it is emptied
// when the session ends or the user changes, and read again for the new person. Nothing here logs: no card
// text ever reaches a log (rule 8).
import { authService } from '../auth/auth-service';
import { cardSnapshot, type CardSnapshotStore } from './card-snapshot';
import { emergencyCardApi, type EmergencyCardApi } from './emergency-card-service';
import type { CardSettingsPatch, EmergencyCard } from './emergency-card-types';

export type CardLoad = 'idle' | 'loading' | 'ready' | 'failed';

export interface CardState {
  load: CardLoad;
  card: EmergencyCard | null;
  /** The card on screen is the phone's copy (or the last one received), not a fresh one. */
  fromPhone: boolean;
  /** ISO 8601: when this phone last received the card on screen. */
  receivedAt: string | null;
}

const EMPTY: CardState = { load: 'idle', card: null, fromPhone: false, receivedAt: null };

export interface CardStoreAuth {
  getSession(): { userId: string } | null;
  subscribe(listener: () => void): () => void;
}

export interface EmergencyCardStore {
  get(): CardState;
  subscribe(listener: () => void): () => void;
  /** Opens the card. `offline` skips the request and goes straight to the phone's copy. */
  load(opts?: { offline?: boolean }): Promise<void>;
  /** Edit Card: sends only the keys in `patch`. Rejects when the server refuses; the card stays as it was. */
  saveSettings(patch: CardSettingsPatch): Promise<void>;
  /** "It's Correct". Rejects when the server refuses. */
  markReviewed(): Promise<void>;
}

export function createEmergencyCardStore(deps: {
  api?: EmergencyCardApi;
  snapshot?: CardSnapshotStore;
  auth?: CardStoreAuth;
  now?: () => Date;
} = {}): EmergencyCardStore {
  const api = deps.api ?? emergencyCardApi;
  const snapshot = deps.snapshot ?? cardSnapshot;
  const auth = deps.auth ?? authService;
  const now = deps.now ?? (() => new Date());
  let state: CardState = EMPTY;
  let owner: string | null = auth.getSession()?.userId ?? null;
  // Bumped when the person changes, so a reply for the last person is dropped.
  let epoch = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const set = (next: CardState) => {
    state = next;
    emit();
  };
  // `quiet` is for a read during a render, which must not tell the screens anything.
  const sync = (quiet = false) => {
    const current = auth.getSession()?.userId ?? null;
    if (current !== owner) {
      owner = current;
      epoch += 1;
      state = EMPTY;
      if (!quiet) emit();
    }
  };
  auth.subscribe(() => sync());

  const received = async (card: EmergencyCard): Promise<void> => {
    set({ load: 'ready', card, fromPhone: false, receivedAt: now().toISOString() });
    await snapshot.write(card);
  };

  return {
    get: () => (sync(true), state),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async load(opts) {
      sync();
      const mine = epoch;
      set({ ...state, load: 'loading' });
      if (!opts?.offline) {
        try {
          const card = await api.get();
          if (mine !== epoch) return;
          await received(card);
          return;
        } catch {
          if (mine !== epoch) return;
          // Fall through to what this phone already has.
        }
      }
      if (state.card && state.receivedAt) {
        // A card is already on screen from earlier: keep it and say it is the older copy.
        set({ ...state, load: 'ready', fromPhone: true });
        return;
      }
      const saved = await snapshot.read();
      if (mine !== epoch) return;
      if (saved) set({ load: 'ready', card: saved.card, fromPhone: true, receivedAt: saved.savedAt });
      else set({ load: 'failed', card: null, fromPhone: false, receivedAt: null });
    },

    async saveSettings(patch) {
      sync();
      const mine = epoch;
      // D15: the choices' updatedAt as the card on screen has it. A stale one is 409 CHANGED_ELSEWHERE, nothing stored.
      const card = await api.saveSettings(patch, state.card?.settingsUpdatedAt ?? null);
      if (mine !== epoch) return;
      await received(card);
    },

    async markReviewed() {
      sync();
      const mine = epoch;
      const card = await api.markReviewed();
      if (mine !== epoch) return;
      await received(card);
    },
  };
}

export const emergencyCardStore: EmergencyCardStore = createEmergencyCardStore();
