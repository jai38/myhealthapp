// Medical Timeline API (api.md, "Course events and the Medical Timeline"). Two reads, nothing written.
// Identity comes from the token: no patient id is ever sent (rule 3). Nothing here logs an entry, a title,
// a date or a search word (rule 8).
import { api, ApiError, type ApiClient } from '../api/client';
import { replyData } from '../profile/resource-store';
import { PreviewSchema, TimelinePageSchema, type Preview, type TimelinePage, type TimelineQuery } from './timeline-types';

export interface TimelineApi {
  /** GET /medical-timeline. */
  list(q?: TimelineQuery): Promise<TimelinePage>;
  /** GET /medical-timeline/entries/:entryId/preview. 404 for any entry that is not the person's. */
  preview(entryId: string): Promise<Preview>;
}

const enc = encodeURIComponent;

export function timelinePath(q: TimelineQuery = {}): string {
  const params: string[] = [];
  if (q.types && q.types.length > 0) params.push(`types=${enc(q.types.join(','))}`);
  if (q.conditionId) params.push(`conditionId=${enc(q.conditionId)}`);
  if (q.needsChecking) params.push('needsChecking=true');
  if (q.q) params.push(`q=${enc(q.q)}`);
  if (q.date) params.push(`date=${enc(q.date)}`);
  if (q.limit) params.push(`limit=${q.limit}`);
  if (q.cursor) params.push(`cursor=${enc(q.cursor)}`);
  return params.length ? `/medical-timeline?${params.join('&')}` : '/medical-timeline';
}

export function createTimelineApi(client: ApiClient = api): TimelineApi {
  return {
    list: (q) => replyData(client.get(timelinePath(q)), TimelinePageSchema),
    preview: (entryId) => replyData(client.get(`/medical-timeline/entries/${enc(entryId)}/preview`), PreviewSchema),
  };
}
export const timelineApi = createTimelineApi();

export const isNotFound = (e: unknown): boolean => e instanceof ApiError && e.statusCode === 404;
