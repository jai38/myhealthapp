// What Records home (R-00) reads: the Documents count and the 3 newest records, and later one line
// per section (D20). Today it is built from the existing `GET /records` list. When
// `GET /records/summary` is on main, only `createSummaryApi` below changes: the screen, the
// sections and the tests read `RecordsSummary` and nothing else.
//
// D1: only counts, and the latest entry's type and date, ever reach a summary line. Types and dates
// are used only when the server vouches for them (`typeConfirmed`, `documentDate`). Nothing here
// logs a title or a count (rule 8).
import { healthRecordsApi, type HealthRecord, type HealthRecordsApi } from './health-records-service';

export const RECENT_COUNT = 3;

export interface RecordsSummary {
  documents: {
    /** Every record in Documents, restricted ones included and not named (R-00 §7). */
    count: number;
    /** The newest added, newest first, at most RECENT_COUNT. */
    recent: HealthRecord[];
  };
}

export interface RecordsSummaryApi {
  getSummary(): Promise<RecordsSummary>;
}

/** The newest `limit` records by the day they were added, whatever order the list came in. */
export function newestAdded(records: HealthRecord[], limit = RECENT_COUNT): HealthRecord[] {
  return [...records].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)).slice(0, limit);
}

/** The adapter over the list route. Swap this one function for `GET /records/summary`. */
export function createSummaryApi(records: Pick<HealthRecordsApi, 'listRecords'> = healthRecordsApi): RecordsSummaryApi {
  return {
    async getSummary() {
      const list = await records.listRecords();
      return { documents: { count: list.length, recent: newestAdded(list) } };
    },
  };
}

export const recordsSummaryApi = createSummaryApi();
