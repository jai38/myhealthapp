// What Records home (R-00) reads, from one route: `GET /records/summary` (api.md, D20). Counts, and
// the 3 newest saved records with their type and date only. The screen, the sections and the tests
// read `RecordsSummary` and nothing else.
//
// D1: only counts, and the latest entry's type and date, ever reach a summary line. A condition's
// name is never in it. Nothing here logs a title or a count (rule 8).
import { z } from 'zod';
import { api, type ApiClient } from '../api/client';
import { replyData } from '../profile/resource-store';
import { RecordsSummaryReplySchema, type RecordsSummaryReply } from '../conditions/conditions-types';
import { HealthRecordSchema, type HealthRecord } from './health-records-service';
import { isServerDefaultTitle } from '../../features/recordsLibrary/recordsModel';
import { DocumentTypeSchema } from './reading-types';
import type { MeasurementsSummary } from '../measurements/measurements-types';
import type { TimelineSummary } from '../timeline/timeline-types';

export const RECENT_COUNT = 3;

export interface RecordsSummary {
  documents: {
    /** Every saved record in Documents, restricted ones included and not named (R-00 §7). */
    count: number;
    /** The newest saved, newest first, at most RECENT_COUNT. */
    recent: HealthRecord[];
  };
  conditions: {
    current: number;
    notSure: number;
    past: number;
    /** Wordings waiting in "Check what your doctors wrote". */
    toReview: number;
  };
  /** Counts, and the newest one's type and date. Never a value or a result (D1). */
  measurements: MeasurementsSummary;
  /** A count, and the newest dated entry's type and date. Never a title (D1). */
  timeline: TimelineSummary;
}

export interface RecordsSummaryApi {
  getSummary(): Promise<RecordsSummary>;
}

/** The newest `limit` records by the day they were added, whatever order the list came in. */
export function newestAdded(records: HealthRecord[], limit = RECENT_COUNT): HealthRecord[] {
  return [...records].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)).slice(0, limit);
}

/**
 * One summary row as a list row. The summary sends no file type or page count (ui-needs), so those stay
 * unknown (0 pages: the row then names the type and nothing about pages). Every record in it is saved,
 * so its type is the one the person confirmed.
 */
export function recentRecord(r: RecordsSummaryReply['recent'][number]): HealthRecord {
  const type = DocumentTypeSchema.safeParse(r.documentType);
  return {
    id: r.id,
    title: r.title,
    // The summary sends no flag: an unrenamed server title is the upload date, which is never shown (AT-R01-12).
    titleIsDefault: isServerDefaultTitle(r.title),
    readingStatus: 'read',
    verificationStatus: r.verificationStatus,
    documentType: type.success ? type.data : null,
    typeConfirmed: true,
    saved: true,
    savedAt: r.savedAt,
    isRestricted: r.isRestricted,
    documentDate: r.documentDate,
    fileType: 'IMAGES',
    pageCount: 0,
    createdAt: r.savedAt,
    updatedAt: r.savedAt,
  };
}

export function summaryFromReply(reply: RecordsSummaryReply): RecordsSummary {
  return {
    documents: { count: reply.documents.count, recent: reply.recent.slice(0, RECENT_COUNT).map(recentRecord) },
    conditions: { ...reply.conditions },
    measurements: { ...reply.measurements },
    timeline: { ...reply.timeline },
  };
}

/** The adapter over `GET /records/summary`. */
export function createSummaryApi(client: Pick<ApiClient, 'get'> = api): RecordsSummaryApi {
  return {
    async getSummary() {
      const summary = summaryFromReply(await replyData(client.get('/records/summary'), RecordsSummaryReplySchema));
      if (summary.documents.count > 0) return summary;
      // The summary counts saved records only, but Documents also lists an upload not saved yet: without this the
      // home says "Nothing yet" over it. A failed list read leaves the summary as it was.
      const listed = await replyData(client.get('/records'), z.array(HealthRecordSchema)).catch(() => []);
      if (listed.length === 0) return summary;
      return { ...summary, documents: { count: listed.length, recent: newestAdded(listed) } };
    },
  };
}

export const recordsSummaryApi = createSummaryApi();
