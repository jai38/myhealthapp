// The bell on Today (NB-01 section 2, D11, D12). The count is the server's `count` of unfinished Attention items,
// plus 1 when the phone-side "Reminders can't reach you" applies. It shows only inside the app: there is no
// app-icon badge, so nothing here ever sets one (see test/invariants/no-app-icon-badge.test.ts).
import { useSyncExternalStore } from 'react';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { feedStore, type BellState } from '../../services/notifications/feed-store';
import { notificationsApi, type NotificationsApi } from '../../services/notifications/notifications-client';
import { createPhoneProblemReader, type PhoneProblemReader } from './phoneProblem';

export function useBellState(): BellState {
  return useSyncExternalStore(feedStore.subscribe, feedStore.getBell, feedStore.getBell);
}

export interface BellRefreshDeps {
  api?: Pick<NotificationsApi, 'list'>;
  medicines?: Pick<MedicinesApi, 'listCourses'>;
  readPhoneProblem?: PhoneProblemReader;
  now?: () => number;
}

/**
 * Reads the feed and the phone-side problem and updates the bell. Called when Today comes into focus. A failed read
 * keeps what the bell had: it never invents a count and never hides one it knew about.
 */
export async function refreshBell(deps: BellRefreshDeps = {}): Promise<void> {
  const api = deps.api ?? notificationsApi;
  const readPhone = deps.readPhoneProblem ?? createPhoneProblemReader(deps.medicines ?? medicinesApi);
  const now = deps.now ?? Date.now;
  await Promise.all([
    api
      .list()
      .then((feed) => feedStore.setFeed(feed, now()))
      .catch(() => {}),
    readPhone().then((reason) => feedStore.setPhoneProblem(reason)),
  ]);
}
