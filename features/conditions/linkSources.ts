// Where the Link a Record and Link a Medicine pickers read from (R-CON-01 §4): the person's own saved records
// and medicines, through the same routes the rest of the app uses. Read only; a link is made by the
// conditions routes, and a link never changes a record or a medicine.
import { healthRecordsApi, type HealthRecordsApi } from '../../services/records/health-records-service';
import { medicinesApi, type MedicinesApi } from '../../services/medicines/medicines-service';
import { linkableCourses, linkableRecords, type PickCourse, type PickRecord } from './suggestionsModel';

export interface LinkSources {
  /** Saved, not-restricted records, newest first. */
  records(): Promise<PickRecord[]>;
  /** Every medicine the person has, scheduled, paused or in history, once each. */
  courses(): Promise<PickCourse[]>;
}

export function createLinkSources(records: Pick<HealthRecordsApi, 'listRecords'> = healthRecordsApi, medicines: Pick<MedicinesApi, 'listCourses'> = medicinesApi): LinkSources {
  return {
    records: async () => linkableRecords(await records.listRecords(), []),
    courses: async () => {
      const lists = await Promise.all((['scheduled', 'paused', 'history'] as const).map((tab) => medicines.listCourses(tab, 'all')));
      const seen = new Set<string>();
      const all: PickCourse[] = [];
      for (const l of lists) {
        for (const c of l.courses) {
          if (seen.has(c.id)) continue;
          seen.add(c.id);
          all.push({ id: c.id, nameAsWritten: c.nameAsWritten });
        }
      }
      return linkableCourses(all, []);
    },
  };
}

export const linkSources = createLinkSources();
