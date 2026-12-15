// DEV AND TESTS ONLY. The synthetic Today worlds (S06, S07) over the in-memory medicines API (Asha Test,
// "Testmed A 500 mg") and a fixed clock of 10:30 on 6 November 2026 (Asia/Kolkata).
import { ApiError } from '../../services/api/client';
import type { CourseDetail, IntakeEntry } from '../../services/medicines/medicine-types';
import { FAKE_TODAY, FAKE_TZ, createFakeMedicines, fakeCourse, type FakeMedicines } from './medicinesFake';


function sched(times: string[], extra: Partial<NonNullable<CourseDetail['schedule']>> = {}): CourseDetail['schedule'] {
  return {
    version: 1,
    asNeeded: false,
    times,
    days: [],
    intervalDays: null,
    everyHours: null,
    startDate: '2026-11-01',
    endDate: null,
    timeZone: FAKE_TZ,
    remindersOn: false,
    ...extra,
  };
}

function course(id: string, name: string, strength: string, times: string[], over: Partial<CourseDetail> = {}): CourseDetail {
  return fakeCourse({ id, nameAsWritten: name, strength, form: 'Tablet', amountPerDose: '1 tablet', schedule: sched(times), ...over });
}

function entry(courseId: string, time: string, status: IntakeEntry['status'], actualHm: string | null): IntakeEntry {
  const at = actualHm ? `${FAKE_TODAY}T${actualHm}:00+05:30` : null;
  return {
    id: `e-${courseId}-${time}`,
    courseId,
    status,
    scheduledDate: FAKE_TODAY,
    scheduledTime: time,
    actualAt: at,
    occurredAt: at ?? `${FAKE_TODAY}T${time}:00+05:30`,
    skipReason: null,
    precision: 'exact',
    approximate: false,
    approxLabel: null,
    rangeFrom: null,
    rangeTo: null,
  };
}

const A = (times = ['08:00', '20:00'], history: IntakeEntry[] = []) => course('tm-a', 'Testmed A 500 mg', '500 mg', times, { history });
const B = (times = ['10:00']) => course('tm-b', 'Testmed B 20 mg', '20 mg', times);
const C = (times = ['13:00'], history: IntakeEntry[] = []) => course('tm-c', 'Testmed C 10 mg', '10 mg', times, { history });
const D = (times = ['09:00'], history: IntakeEntry[] = []) => course('tm-d', 'Testmed D 5 mg', '5 mg', times, { history });

function returning(): CourseDetail[] {
  return [A(), B(), C(), D(['09:00'], [entry('tm-d', '09:00', 'taken', '09:05')])];
}

export const TODAY_STATES_WITH_DOSES = ['returning', 'scheduleBack', 'afterTaken', 'toReview', 'toReview-one', 'toReview-offline', 'uploading', 'offline', 'offline-queued', 'refused'];

/** The synthetic world for one Today state. */
export function todayWorld(state: string): CourseDetail[] {
  if (state.startsWith('update-')) return returning();
  if (TODAY_STATES_WITH_DOSES.includes(state)) return returning();
  switch (state) {
    case 'dueNow':
      return [A(['08:00', '20:00'], [entry('tm-a', '08:00', 'taken', '08:05')]), B(), C()];
    case 'manyDue':
      return [
        course('tm-a', 'Testmed A 500 mg', '500 mg', ['06:30', '13:00']),
        course('tm-b', 'Testmed B 20 mg', '20 mg', ['07:00', '20:00']),
        course('tm-c', 'Testmed C 10 mg', '10 mg', ['08:00'], { history: [entry('tm-c', '08:00', 'taken', '08:05')] }),
        course('tm-d', 'Testmed D 5 mg', '5 mg', ['09:45', '21:30']),
        course('tm-e', 'Testmed E 40 mg', '40 mg', ['10:00']),
        course('tm-f', 'Testmed F 250 mg', '250 mg', ['10:15']),
      ];
    case 'allDone':
    case 'allDone-uploading':
      return [
        course('tm-a', 'Testmed A 500 mg', '500 mg', ['07:00'], { history: [entry('tm-a', '07:00', 'taken', '07:04')] }),
        course('tm-b', 'Testmed B 20 mg', '20 mg', ['08:00'], { history: [entry('tm-b', '08:00', 'taken', '08:10')] }),
        course('tm-c', 'Testmed C 10 mg', '10 mg', ['09:30'], { history: [entry('tm-c', '09:30', 'skipped', null)] }),
      ];
    case 'compact':
      return [
        B(),
        course('tm-h', 'Testmed H 5 mg', '5 mg', ['06:00', '12:00', '18:00', '24:00'], {
          schedule: sched(['06:00', '12:00', '18:00', '24:00'], { everyHours: { hours: 6, from: '06:00', to: '24:00' } }),
          history: [entry('tm-h', '06:00', 'taken', '06:10')],
        }),
        course('tm-s', 'Testsupp D', '1000 IU', ['09:00'], { kind: 'supplement', form: 'Capsule', history: [entry('tm-s', '09:00', 'taken', '09:02')] }),
      ];
    case 'amounts':
      return [
        // 1 tablet at 8:00 (Not confirmed), 1½ at 1:00 PM and ½ at 9:00 PM: as typed, never worked out.
        course('tm-a', 'Testmed A 500 mg', '500 mg', ['08:00', '13:00', '21:00'], {
          schedule: sched(['08:00', '13:00', '21:00'], { amounts: { '08:00': '1 tablet', '13:00': '1½ tablets', '21:00': '½ tablet' } }),
        }),
        // No amount typed for its time: the course's amount, exactly as before.
        course('tm-b', 'Testmed B 20 mg', '20 mg', ['10:00', '22:00'], { schedule: sched(['10:00', '22:00'], { amounts: { '22:00': '2 tablets' } }) }),
        // No amount anywhere: nothing is shown, nothing is invented.
        course('tm-c', 'Testmed C 10 mg', '10 mg', ['14:00'], { amountPerDose: null }),
      ];
    case 'nothingDue':
      return [course('tm-p', 'Testmed B paused', '20 mg', ['08:00'], { status: 'PAUSED', pausedSince: '2026-11-04' })];
    default:
      // newUser, newUserComplete, toReview-newUser, loading, error: no medicines at all.
      return [];
  }
}

export function todayFake(state: string): FakeMedicines {
  const f = createFakeMedicines(todayWorld(state));
  if (state === 'loading') f.hold = true;
  if (state === 'error') f.failWith = new ApiError(500, 'PREVIEW_FORCED_ERROR', 'Synthetic server error.');
  if (state === 'update-saving') f.holdIntake = true;
  if (state === 'update-failed') f.failIntake = new ApiError(500, 'PREVIEW_FORCED_ERROR', 'Synthetic server error.');
  return f;
}

