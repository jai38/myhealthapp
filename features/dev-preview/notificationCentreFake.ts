// DEV AND TEST ONLY. A fake notifications API for NB-01 (Phase 8 T4): the same shapes and rules as the server's
// (api.md, "Notifications"), over a list in memory, with every call recorded. Synthetic data only (Testmed A,
// Asha Test). It never knows a dose: a test can check that no call reaches an intake route.
import { ApiError } from '../../services/api/client';
import type { NotificationsApi } from '../../services/notifications/notifications-client';
import type { Feed, NotificationItem } from '../../services/notifications/notifications-types';

/** 11:20 on 11 December 2026, India time: the clock every NB-01 preview and test uses. */
export const NB_NOW = Date.parse('2026-12-11T11:20:00+05:30');
export const NB_ZONE = 'Asia/Kolkata';

const ago = (ms: number): string => new Date(NB_NOW - ms).toISOString();
const H = 3_600_000;
const D = 24 * H;

let seq = 0;
export function nbItem(over: Partial<NotificationItem> & Pick<NotificationItem, 'type'>): NotificationItem {
  seq += 1;
  return {
    id: over.id ?? `n${seq}`,
    group: 'attention',
    title: 'Notification',
    detail: null,
    createdAt: ago(H),
    read: false,
    readAt: null,
    done: false,
    doneAt: null,
    doneLabel: null,
    dismissed: false,
    opens: 'profile',
    actions: [],
    recordId: null,
    courseId: null,
    deviceId: null,
    ...over,
  };
}

export const readyItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'ready', type: 'record_ready', title: 'Your prescription is ready to check', detail: 'Dr. Rao · 7 Dec · 3 items to check', createdAt: ago(2 * H), opens: 'record_review', recordId: 'rec-1', ...over });
export const courseItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'course', type: 'course_ended', title: 'A course ended today', detail: 'Still taking it?', createdAt: ago(5 * H), opens: 'course', courseId: 'course-a', actions: ['extend', 'finished'], ...over });
export const phoneItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'phone', type: 'new_phone', title: 'Signed in on a new phone · Pixel 7', detail: 'If this wasn’t you, sign it out', createdAt: ago(D + H), opens: 'signed_in_phones', deviceId: 'dev-7', actions: ['this_was_me', 'not_me'], ...over });
export const failedItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'failed', type: 'reading_failed', title: 'We couldn’t read your document', detail: 'Photo added 5 Dec · 2 pages', createdAt: ago(H), opens: 'upload_retry', recordId: 'rec-2', ...over });
export const recoveryItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'recovery', type: 'recovery_code_used', title: 'Your recovery code was used', detail: 'Make a new one', createdAt: ago(2 * D), opens: 'recovery_code', ...over });
export const scheduleItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'schedule', type: 'schedule_back', title: 'Your schedule is back', detail: 'Check your times', createdAt: ago(7 * D), opens: 'medications_scheduled', ...over });
/** api.md `download_ready`: generic text, no counts or names; opens Download my data. */
export const downloadItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'download', type: 'download_ready', title: 'Your Ayoreni file is ready', detail: null, createdAt: ago(3 * H), opens: 'download_data', ...over });
export const scanItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'scan', type: 'reading_nothing_to_check', group: 'updates', title: 'Your scan report is saved', detail: 'City Imaging · 9 Jan', createdAt: ago(2 * H), opens: 'record_check', recordId: 'rec-3', ...over });
export const accountItem = (over: Partial<NotificationItem> = {}) =>
  nbItem({ id: 'account', type: 'account_restored', group: 'updates', title: 'Your account was restored', createdAt: ago(20 * D), opens: 'profile', read: true, ...over });
export const doneItem = (id: string, label: string, daysAgo: number, over: Partial<NotificationItem> = {}) =>
  nbItem({ id, type: 'record_ready', group: 'updates', title: 'Your prescription is ready to check', detail: 'Dr. Meera Iyer · 12 Oct', createdAt: ago((daysAgo + 1) * D), read: true, done: true, doneAt: ago(daysAgo * D + H), doneLabel: label, opens: 'record_review', recordId: `rec-${id}`, ...over });

export interface FakeNotifications extends NotificationsApi {
  items: NotificationItem[];
  calls: { method: string; id?: string }[];
  /** While true, list() fails as it does with no connection. */
  offline: boolean;
  /** Make the next call to this method fail with this status. */
  failNext: Record<string, ApiError | undefined>;
}

export function feedOf(items: readonly NotificationItem[]): Feed {
  const live = items.filter((i) => !i.dismissed);
  const attention = live.filter((i) => i.group === 'attention' && !i.done);
  const updates = live.filter((i) => i.group === 'updates' || i.done);
  return {
    count: attention.length,
    unreadCount: live.filter((i) => !i.read && !i.done).length,
    attention,
    updates,
  };
}

export function createFakeNotifications(seed: readonly NotificationItem[]): FakeNotifications {
  const items = seed.map((i) => ({ ...i }));
  const calls: FakeNotifications['calls'] = [];
  const find = (id: string): NotificationItem => {
    const found = items.find((i) => i.id === id);
    if (!found) throw new ApiError(404, 'NOT_FOUND', 'Not found');
    return found;
  };
  const fake: FakeNotifications = {
    items,
    calls,
    offline: false,
    failNext: {},
    async list() {
      calls.push({ method: 'list' });
      if (fake.offline) throw new ApiError(0, 'NETWORK_ERROR', 'offline');
      return feedOf(items);
    },
    async markRead(id) {
      calls.push({ method: 'markRead', id });
      const e = fake.failNext.markRead;
      if (e) throw e;
      const i = find(id);
      i.read = true;
      i.readAt = new Date(NB_NOW).toISOString();
      return { ...i };
    },
    async markAllRead() {
      calls.push({ method: 'markAllRead' });
      const e = fake.failNext.markAllRead;
      if (e) throw e;
      let marked = 0;
      for (const i of items) if (!i.read) ((i.read = true), marked++);
      return marked;
    },
    async dismiss(id) {
      calls.push({ method: 'dismiss', id });
      const e = fake.failNext.dismiss;
      if (e) throw e;
      const i = find(id);
      i.dismissed = true;
      i.read = true;
      return { ...i };
    },
    async undoDismiss(id) {
      calls.push({ method: 'undoDismiss', id });
      const i = find(id);
      i.dismissed = false;
      return { ...i };
    },
    async thisWasMe(id) {
      calls.push({ method: 'thisWasMe', id });
      const e = fake.failNext.thisWasMe;
      if (e) throw e;
      const i = find(id);
      if (i.type !== 'new_phone') throw new ApiError(409, 'ACTION_NOT_AVAILABLE', 'No');
      Object.assign(i, { done: true, doneAt: new Date(NB_NOW).toISOString(), doneLabel: 'Phone confirmed', group: 'updates', read: true, actions: [] });
      return { ...i };
    },
    async finishCourse(id) {
      calls.push({ method: 'finishCourse', id });
      const e = fake.failNext.finishCourse;
      if (e) throw e;
      const i = find(id);
      if (i.type !== 'course_ended') throw new ApiError(409, 'ACTION_NOT_AVAILABLE', 'No');
      Object.assign(i, { done: true, doneAt: new Date(NB_NOW).toISOString(), doneLabel: 'Course finished', group: 'updates', read: true, actions: [] });
      return { ...i };
    },
  };
  return fake;
}
