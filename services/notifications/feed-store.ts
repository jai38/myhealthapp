// What the bell and the Notifications screen share on this phone: the last feed the server sent, and whether the
// phone-side "Reminders can't reach you" applies (D12). Both live in memory only, in a session cache that is
// emptied when the session ends or the user changes (services/auth/session-cache.ts), so one person's list can
// never show for another. Nothing is written to disk and nothing here is logged.
import { authService } from '../auth/auth-service';
import { createSessionCache } from '../auth/session-cache';
import { subscribeActingProfile } from '../profile/acting-profile';
import type { TodayCardReason } from '../reminders/problem';
import type { Feed } from './notifications-types';

export interface CachedFeed {
  feed: Feed;
  /** When the phone got it (ms). */
  at: number;
}

export interface BellState {
  /** Server `count` of unfinished Attention items, plus 1 when the phone-side item applies. */
  count: number;
  /** Unread Updates, shown as a dot only when `count` is 0. */
  updatesDot: boolean;
}

const feedCache = createSessionCache<CachedFeed>();
const courseNameCache = createSessionCache<string>();
const phoneCache = createSessionCache<{ reason: TodayCardReason | null }>();
const FEED = 'feed';
const PHONE = 'phone';

/** D12: the bell number is the server count plus one for the phone-side item. */
export function bellStateOf(feed: Feed | null, phoneProblem: TodayCardReason | null): BellState {
  const count = (feed?.count ?? 0) + (phoneProblem ? 1 : 0);
  return { count, updatesDot: count === 0 && (feed?.unreadCount ?? 0) > 0 };
}

const EMPTY_BELL: BellState = { count: 0, updatesDot: false };
let snapshot: BellState = EMPTY_BELL;
const listeners = new Set<() => void>();

function recompute(): void {
  const next = bellStateOf(feedCache.get(FEED)?.feed ?? null, phoneCache.get(PHONE)?.reason ?? null);
  if (next.count === snapshot.count && next.updatesDot === snapshot.updatesDot) return;
  snapshot = next;
  listeners.forEach((l) => l());
}

// Signing out or switching user empties the caches; the bell follows at once.
authService.subscribe(() => recompute());
// ...and so does switching to another profile: Mom's bell is never shown on yours (Phase 12).
subscribeActingProfile(() => recompute());

export const feedStore = {
  getFeed: (): CachedFeed | undefined => feedCache.get(FEED),
  setFeed(feed: Feed, at: number): void {
    feedCache.set(FEED, { feed, at });
    recompute();
  },
  getPhoneProblem: (): TodayCardReason | null => phoneCache.get(PHONE)?.reason ?? null,
  setPhoneProblem(reason: TodayCardReason | null): void {
    phoneCache.set(PHONE, { reason });
    recompute();
  },
  /** Drops the cached feed and phone item (tests and sign-out). */
  clear(): void {
    feedCache.clear();
    phoneCache.clear();
    courseNameCache.clear();
    recompute();
  },
  getBell: (): BellState => snapshot,
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

// Medicine names for course-ended rows, looked up on this phone from the person's own courses. In memory, per
// signed-in person, never logged.
export const courseNames = {
  get: (courseId: string): string | undefined => courseNameCache.get(courseId),
  set: (courseId: string, name: string): void => courseNameCache.set(courseId, name),
  clear: (): void => courseNameCache.clear(),
};
