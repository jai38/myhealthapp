// NB-01 / api.md "Notifications" (Plan v2 Phase 8 T1). The feed is written by the server and carries no health
// data. The app shows item text as sent (the one exception, the course name, is looked up on the phone).
import { z } from 'zod';

const nullableString = z.string().nullish().transform((v) => v ?? null);

export const NotificationItemSchema = z.object({
  id: z.string(),
  // Open strings: a type or place a newer server adds must not break the list. The model has a fallback.
  type: z.string(),
  group: z.enum(['attention', 'updates']),
  title: z.string(),
  detail: nullableString,
  createdAt: z.string(),
  read: z.boolean(),
  readAt: nullableString,
  done: z.boolean(),
  doneAt: nullableString,
  doneLabel: nullableString,
  dismissed: z.boolean().default(false),
  opens: z.string(),
  actions: z.array(z.string()).default([]),
  recordId: nullableString,
  courseId: nullableString,
  deviceId: nullableString,
  // Phase 12: the family items carry ids and plain names here (api.md, "New bell types"). Open: absent on every other type.
  params: z.record(z.string(), z.unknown()).nullish(),
});
export type NotificationItem = z.infer<typeof NotificationItemSchema>;

export const FeedSchema = z.object({
  count: z.number(),
  unreadCount: z.number(),
  attention: z.array(NotificationItemSchema),
  updates: z.array(NotificationItemSchema),
});
export type Feed = z.infer<typeof FeedSchema>;

export const EMPTY_FEED: Feed = { count: 0, unreadCount: 0, attention: [], updates: [] };
