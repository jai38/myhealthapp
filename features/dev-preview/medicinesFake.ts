// DEV AND TESTS ONLY. An in-memory stand-in for the medicines API that follows the contract
// (api.md, "Medicines"): statuses come from here the way they come from the server, a paused or
// stopped course has no doses today, and a dose is Taken only when `recordIntake` is called. Every
// call is logged in `calls` (names and ids only) so tests can prove what was and was not sent.
// Synthetic data only: "Asha Test", "Testmed A 500 mg".
import { ApiError } from '../../services/api/client';
import type { MedicinesApi } from '../../services/medicines/medicines-service';
import type {
  Course,
  CourseDetail,
  CourseStatus,
  CourseTab,
  Dose,
  IntakeEntry,
  KindFilter,
  RecordMedicineBody,
  ScheduleInput,
} from '../../services/medicines/medicine-types';
import { addDays, dateInZone, hhmmInZone } from '../medicines/medicineFormat';

export const FAKE_NOW_ISO = '2026-11-06T10:30:00+05:30';
export const FAKE_TZ = 'Asia/Kolkata';
const NOW = Date.parse(FAKE_NOW_ISO);
const TODAY = '2026-11-06';

export function fakeCourse(over: Partial<CourseDetail> & { id: string; nameAsWritten: string }): CourseDetail {
  return {
    kind: 'medicine',
    normalizedMedicineName: null,
    strength: null,
    form: null,
    amountPerDose: null,
    foodTiming: null,
    instructions: null,
    notes: null,
    status: 'ACTIVE',
    source: 'ADDED_BY_YOU',
    takenFor: null,
    route: null,
    systemOfMedicine: null,
    suggestedBy: null,
    whenNeeded: false,
    schedule: {
      version: 1,
      asNeeded: false,
      times: ['08:00', '20:00'],
      days: [],
      intervalDays: null,
      everyHours: null,
      startDate: '2026-11-01',
      endDate: null,
      timeZone: FAKE_TZ,
    },
    nextDose: null,
    pausedSince: null,
    pauseReason: null,
    stoppedOn: null,
    stopReason: null,
    completedOn: null,
    endedAsPlanned: false,
    reactionOnRecord: false,
    previousCourseId: null,
    takenCount: 0,
    lastTakenAt: null,
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z',
    scheduleVersions: [],
    todaysDoses: [],
    history: [],
    historyCount: 0,
    earlierDetails: [],
    ...over,
  };
}

export function fakeSeed(): CourseDetail[] {
  return [
    fakeCourse({ id: 'c1', nameAsWritten: 'Testmed A 500 mg', strength: '500 mg', form: 'Tablet', amountPerDose: '1 tablet' }),
    fakeCourse({
      id: 'c2',
      nameAsWritten: 'Testsupp D',
      kind: 'supplement',
      schedule: { version: 1, asNeeded: false, times: ['09:00'], days: [], intervalDays: null, everyHours: null, startDate: '2026-10-01', endDate: null, timeZone: FAKE_TZ },
    }),
    fakeCourse({
      id: 'c3',
      nameAsWritten: 'Testmed P as needed',
      whenNeeded: true,
      schedule: { version: 1, asNeeded: true, times: [], days: [], intervalDays: null, everyHours: null, startDate: '2026-10-01', endDate: null, timeZone: FAKE_TZ },
    }),
    fakeCourse({ id: 'c4', nameAsWritten: 'Testmed B paused', status: 'PAUSED', pausedSince: '2026-11-04' }),
    fakeCourse({ id: 'c5', nameAsWritten: 'Testmed C stopped', status: 'DISCONTINUED', stoppedOn: '2026-10-20', stopReason: 'Side effects' }),
    fakeCourse({
      id: 'c6',
      nameAsWritten: 'Testmed D finished',
      status: 'COMPLETED',
      completedOn: '2026-11-05',
      endedAsPlanned: true,
      schedule: { version: 1, asNeeded: false, times: ['08:00'], days: [], intervalDays: null, everyHours: null, startDate: '2026-10-29', endDate: '2026-11-04', timeZone: FAKE_TZ },
    }),
    fakeCourse({ id: 'c7', nameAsWritten: 'Testmed E recorded', status: 'INACTIVE', source: 'RECORDED', schedule: null, takenCount: 1, lastTakenAt: '2026-10-30T09:00:00.000Z' }),
  ];
}

export interface FakeMedicines {
  api: MedicinesApi;
  courses: CourseDetail[];
  /** Every call, by name and ids. Never a name, a reason or a note. */
  calls: { method: string; id?: string; status?: string }[];
  /** Make the next calls fail: 'network' (no reply) or an ApiError. */
  failWith: Error | null;
  /** When set, calls wait until released (for loading and double-tap tests). */
  hold: boolean;
  release: () => void;
}

export function createFakeMedicines(seed: CourseDetail[] = fakeSeed(), opts: { nowMs?: number } = {}): FakeMedicines {
  const nowMs = opts.nowMs ?? NOW;
  let counter = 100;
  let held: (() => void)[] = [];
  const f: FakeMedicines = {
    courses: seed.map((c) => ({ ...c })),
    calls: [],
    failWith: null,
    hold: false,
    release: () => {
      const waiting = held;
      held = [];
      f.hold = false;
      waiting.forEach((r) => r());
    },
    api: null as unknown as MedicinesApi,
  };

  async function enter(method: string, id?: string, status?: string): Promise<void> {
    f.calls.push({ method, id, status });
    if (f.hold) await new Promise<void>((r) => held.push(r));
    if (f.failWith) throw f.failWith;
  }
  const find = (id: string): CourseDetail => {
    const c = f.courses.find((x) => x.id === id);
    if (!c) throw new ApiError(404, 'NOT_FOUND', 'Not found');
    return c;
  };
  const touch = (c: CourseDetail, patch: Partial<CourseDetail>): CourseDetail => {
    Object.assign(c, patch, { updatedAt: new Date(nowMs).toISOString() });
    return view(c);
  };
  const today = dateInZone(nowMs, FAKE_TZ);

  function dosesToday(c: CourseDetail): Dose[] {
    // Active scheduled courses only (D2): no dose for paused, stopped, completed or inactive.
    if (c.status !== 'ACTIVE' || !c.schedule || c.schedule.asNeeded) return [];
    const nowHm = hhmmInZone(nowMs, FAKE_TZ);
    return c.schedule.times.map((time): Dose => {
      const entry = c.history.find((h) => h.scheduledDate === today && h.scheduledTime === time) ?? null;
      const status: Dose['status'] = entry ? (entry.status === 'taken' ? 'TAKEN' : entry.status === 'skipped' ? 'SKIPPED' : 'MISSED') : time > nowHm ? 'UPCOMING' : 'NOT_CONFIRMED';
      return {
        courseId: c.id,
        nameAsWritten: c.nameAsWritten,
        kind: c.kind,
        strength: c.strength,
        form: c.form,
        amountPerDose: c.amountPerDose,
        scheduledDate: today,
        scheduledTime: time,
        scheduledAt: `${today}T${time}:00+05:30`,
        displayTime: time,
        group: time < '12:00' ? 'morning' : time < '17:00' ? 'afternoon' : 'evening',
        status,
        entry: entry ? { id: entry.id, status: entry.status, actualAt: entry.actualAt, skipReason: entry.skipReason } : null,
      };
    });
  }
  const view = (c: CourseDetail): CourseDetail => ({
    ...c,
    todaysDoses: dosesToday(c),
    historyCount: c.history.length,
    takenCount: c.history.filter((h) => h.status === 'taken').length || c.takenCount,
  });
  const tabOf = (s: CourseStatus): CourseTab => (s === 'ACTIVE' ? 'scheduled' : s === 'PAUSED' ? 'paused' : 'history');
  const strip = (c: CourseDetail): Course => {
    const { scheduleVersions: _a, todaysDoses: _b, history: _c, historyCount: _d, earlierDetails: _e, ...course } = view(c);
    return course as Course;
  };

  f.api = {
    async listCourses(tab, kind: KindFilter) {
      await enter('listCourses', undefined, tab);
      const ofKind = f.courses.filter((c) => kind === 'all' || c.kind === kind);
      const count = (x: CourseTab) => ofKind.filter((c) => tabOf(c.status) === x).length;
      return {
        tab,
        counts: { scheduled: count('scheduled'), paused: count('paused'), history: count('history') },
        courses: ofKind.filter((c) => tabOf(c.status) === tab).map((c) => ({ ...strip(c), historySection: tab === 'history' ? ('taken' as const) : undefined })),
      };
    },
    async getCourse(id) {
      await enter('getCourse', id);
      return view(find(id));
    },
    async createCourse(body) {
      await enter('createCourse');
      const id = `n${++counter}`;
      const c = fakeCourse({
        id,
        kind: body.kind,
        nameAsWritten: body.nameAsWritten,
        strength: body.strength ?? null,
        form: body.form ?? null,
        amountPerDose: body.amountPerDose ?? null,
        foodTiming: body.foodTiming ?? null,
        instructions: body.instructions ?? null,
        notes: body.notes ?? null,
        whenNeeded: Boolean(body.schedule.asNeeded),
        schedule: scheduleFrom(body.schedule),
      });
      f.courses.push(c);
      return view(c);
    },
    async editDetails(id, body) {
      await enter('editDetails', id);
      const c = find(id);
      return touch(c, { ...body } as Partial<CourseDetail>);
    },
    async editSchedule(id, schedule) {
      await enter('editSchedule', id);
      const c = find(id);
      if (c.status === 'PAUSED') throw new ApiError(409, 'COURSE_PAUSED', 'Paused');
      if (c.status !== 'ACTIVE') throw new ApiError(409, 'COURSE_NOT_ACTIVE', 'Not active');
      return touch(c, { schedule: scheduleFrom(schedule, (c.schedule?.version ?? 0) + 1), whenNeeded: Boolean(schedule.asNeeded) });
    },
    async pause(id) {
      await enter('pause', id);
      const c = find(id);
      if (c.status !== 'ACTIVE') throw new ApiError(409, 'COURSE_NOT_ACTIVE', 'Not active');
      return touch(c, { status: 'PAUSED', pausedSince: today });
    },
    async resume(id) {
      await enter('resume', id);
      const c = find(id);
      if (c.status !== 'PAUSED') throw new ApiError(409, 'COURSE_NOT_ACTIVE', 'Not paused');
      return touch(c, { status: 'ACTIVE', pausedSince: null });
    },
    async stop(id, input) {
      await enter('stop', id);
      const c = find(id);
      if (c.status !== 'ACTIVE' && c.status !== 'PAUSED') throw new ApiError(409, 'COURSE_NOT_ACTIVE', 'Not active');
      return touch(c, { status: 'DISCONTINUED', stoppedOn: input.stoppedOn ?? today, stopReason: input.reason ?? null });
    },
    async complete(id) {
      await enter('complete', id);
      const c = find(id);
      if (c.status !== 'ACTIVE' && c.status !== 'PAUSED') throw new ApiError(409, 'COURSE_NOT_ACTIVE', 'Not active');
      return touch(c, { status: 'COMPLETED', completedOn: today, endedAsPlanned: false });
    },
    async extend(id, endDate) {
      await enter('extend', id);
      const c = find(id);
      if (c.status !== 'COMPLETED' || !c.schedule) throw new ApiError(409, 'COURSE_NOT_ACTIVE', 'Not finished');
      return touch(c, { status: 'ACTIVE', completedOn: null, endedAsPlanned: false, schedule: { ...c.schedule, endDate } });
    },
    async newCourse(id, body) {
      await enter('newCourse', id);
      const prev = find(id);
      const made = fakeCourse({
        ...prev,
        id: `n${++counter}`,
        status: 'ACTIVE',
        stoppedOn: null,
        stopReason: null,
        completedOn: null,
        endedAsPlanned: false,
        previousCourseId: prev.id,
        history: [],
        kind: body.kind ?? prev.kind,
        nameAsWritten: body.nameAsWritten ?? prev.nameAsWritten,
        schedule: scheduleFrom(body.schedule),
      });
      f.courses.push(made);
      return view(made);
    },
    async deleteCourse(id) {
      await enter('deleteCourse', id);
      find(id);
      f.courses = f.courses.filter((c) => c.id !== id);
    },
    async listIntakes(id) {
      await enter('listIntakes', id);
      return { entries: [...find(id).history].reverse(), nextBefore: null };
    },
    async recordIntake(id, body) {
      await enter('recordIntake', id, body.status);
      const c = find(id);
      if (c.status !== 'ACTIVE') throw new ApiError(409, c.status === 'PAUSED' ? 'COURSE_PAUSED' : 'COURSE_NOT_ACTIVE', 'Not active');
      const entry: IntakeEntry = {
        id: `e${++counter}`,
        courseId: id,
        status: body.status,
        scheduledDate: body.scheduledDate ?? null,
        scheduledTime: body.scheduledTime ?? null,
        actualAt: body.actualAt ?? new Date(nowMs).toISOString(),
        occurredAt: body.actualAt ?? new Date(nowMs).toISOString(),
        skipReason: body.skipReason ?? null,
        precision: 'exact',
        approximate: false,
        approxLabel: null,
        rangeFrom: null,
        rangeTo: null,
      };
      c.history.push(entry);
      return { entry, dose: null };
    },
    async deleteIntake(entryId) {
      await enter('deleteIntake', entryId);
      for (const c of f.courses) c.history = c.history.filter((h) => h.id !== entryId);
    },
    async recordMedicine(body: RecordMedicineBody) {
      await enter('recordMedicine');
      // A recorded medicine is inactive history with no schedule and no reminder (rule 11).
      const c = fakeCourse({
        id: `n${++counter}`,
        kind: body.kind,
        nameAsWritten: body.nameAsWritten,
        strength: body.strength ?? null,
        form: body.form ?? null,
        amountPerDose: body.amountPerDose ?? null,
        takenFor: body.takenFor ?? null,
        route: body.route ?? null,
        suggestedBy: body.suggestedBy ?? null,
        notes: body.notes ?? null,
        status: 'INACTIVE',
        source: 'RECORDED',
        schedule: null,
        takenCount: body.when.type === 'few_days' ? (daysCount(body.when.from, body.when.to) * body.when.timesPerDay) : 1,
      });
      f.courses.push(c);
      return view(c);
    },
  };

  function scheduleFrom(s: ScheduleInput, version = 1): NonNullable<Course['schedule']> {
    return {
      version,
      asNeeded: Boolean(s.asNeeded),
      times: s.times ?? [],
      days: s.days ?? [],
      intervalDays: s.intervalDays ?? null,
      everyHours: s.everyHours ?? null,
      startDate: s.startDate ?? today,
      endDate: s.endDate ?? null,
      timeZone: s.timeZone ?? FAKE_TZ,
    };
  }
  return f;
}

function daysCount(from: string, to: string): number {
  let n = 1;
  for (let d = from; d < to && n < 400; d = addDays(d, 1)) n++;
  return n;
}

export { TODAY as FAKE_TODAY };
