// The app's side of /notifications (api.md, Phase 8 T1). Identity is the token's: no patient id is ever sent.
// Nothing here logs an item, a title or an id (rule 8). No route here writes an intake or changes a dose
// (rule 14): "I've Finished" goes through the server's course complete rule, and Extend stays on M02.
import { z } from 'zod';
import { api as defaultApi, ApiError, type ApiClient } from '../api/client';
import { FeedSchema, NotificationItemSchema, type Feed, type NotificationItem } from './notifications-types';

export interface NotificationsApi {
  /** GET /notifications */
  list(): Promise<Feed>;
  /** POST /notifications/:id/read */
  markRead(id: string): Promise<NotificationItem>;
  /** POST /notifications/read-all: clears the dots, never completes or dismisses an Attention item. */
  markAllRead(): Promise<number>;
  /** POST /notifications/:id/dismiss */
  dismiss(id: string): Promise<NotificationItem>;
  /** POST /notifications/:id/undo-dismiss */
  undoDismiss(id: string): Promise<NotificationItem>;
  /** POST /notifications/:id/this-was-me (new phone). */
  thisWasMe(id: string): Promise<NotificationItem>;
  /** POST /notifications/:id/finish-course ("I've Finished", course ended). */
  finishCourse(id: string): Promise<NotificationItem>;
}

async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

const enc = encodeURIComponent;

export function createNotificationsApi(client: Pick<ApiClient, 'get' | 'post'> = defaultApi): NotificationsApi {
  const item = (path: string) => data(client.post(path), NotificationItemSchema);
  return {
    list: () => data(client.get('/notifications'), FeedSchema),
    markRead: (id) => item(`/notifications/${enc(id)}/read`),
    markAllRead: async () => (await data(client.post('/notifications/read-all'), z.object({ marked: z.number() }))).marked,
    dismiss: (id) => item(`/notifications/${enc(id)}/dismiss`),
    undoDismiss: (id) => item(`/notifications/${enc(id)}/undo-dismiss`),
    thisWasMe: (id) => item(`/notifications/${enc(id)}/this-was-me`),
    finishCourse: (id) => item(`/notifications/${enc(id)}/finish-course`),
  };
}

export const notificationsApi: NotificationsApi = createNotificationsApi();
