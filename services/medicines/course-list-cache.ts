// The last medicine lists loaded in this app run, kept in memory for one signed-in person and profile
// (session-cache.ts). Today asks for the same list the Medications tab opens on, so the tab draws at once from the
// copy and refreshes behind it, instead of waiting on a second request for what the phone already has.
// Nothing is written to disk and nothing is logged (rule 8).
import { createSessionCache } from '../auth/session-cache';
import type { CourseList, CourseTab, KindFilter } from './medicine-types';

const lists = createSessionCache<CourseList>();
const key = (tab: CourseTab, kind: KindFilter) => `${tab}|${kind}`;

export const courseListCache = {
  get: (tab: CourseTab, kind: KindFilter): CourseList | null => lists.get(key(tab, kind)) ?? null,
  set: (tab: CourseTab, kind: KindFilter, list: CourseList): void => lists.set(key(tab, kind), list),
  clear: (): void => lists.clear(),
};
