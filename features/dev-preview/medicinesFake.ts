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
  IntakeBody,
  IntakeEntry,
  Today,
  TodayCompact,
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
      remindersOn: false,
    },
    nextDose: null,
    pausedSince: null,
    pauseReason: null,
    stoppedOn: null,
    stopReason: null,
    completedOn: null,
    endedAsPlanned: false,
    reactionOnRecord: false,
    reactionDetails: [],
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
      schedule: { version: 1, asNeeded: false, times: ['09:00'], days: [], intervalDays: null, everyHours: null, startDate: '2026-10-01', endDate: null, timeZone: FAKE_TZ, remindersOn: false },
    }),
    fakeCourse({
      id: 'c3',
      nameAsWritten: 'Testmed P as needed',
      whenNeeded: true,
      schedule: { version: 1, asNeeded: true, times: [], days: [], intervalDays: null, everyHours: null, startDate: '2026-10-01', endDate: null, timeZone: FAKE_TZ, remindersOn: false },
    }),
    fakeCourse({ id: 'c4', nameAsWritten: 'Testmed B paused', status: 'PAUSED', pausedSince: '2026-11-04' }),
    fakeCourse({ id: 'c5', nameAsWritten: 'Testmed C stopped', status: 'DISCONTINUED', stoppedOn: '2026-10-20', stopReason: 'Side effects' }),
    fakeCourse({
      id: 'c6',
      nameAsWritten: 'Testmed D finished',
      status: 'COMPLETED',
      completedOn: '2026-11-05',
      endedAsPlanned: true,
      schedule: { version: 1, asNeeded: false, times: ['08:00'], days: [], intervalDays: null, everyHours: null, startDate: '2026-10-29', endDate: '2026-11-04', timeZone: FAKE_TZ, remindersOn: false },
    }),
    fakeCourse({ id: 'c7', nameAsWritten: 'Testmed E recorded', status: 'INACTIVE', source: 'RECORDED', schedule: null, takenCount: 1, lastTakenAt: '2026-10-30T09:00:00.000Z' }),
  ];
}

export interface FakeMedicines {
  api: MedicinesApi;
  courses: CourseDetail[];
  /** Every call, by name and ids. Never a name, a reason or a note. */
  calls: { method: string; id?: string; status?: string }[];
  /** Every intake body sent (dates, times and reasons: synthetic only), so tests can prove what was sent. */
  intakeBodies: IntakeBody[];
  /** Every PATCH /courses/:id/reminders body sent. */
  reminderBodies: object[];
  /** The If-Match each edit (details, schedule) was sent with (D15). */
  ifMatches: (string | null | undefined)[];
  /** Every schedule body sent to editSchedule, create or new-course (times and amounts only matter to tests). */
  scheduleBodies: ScheduleInput[];
  startBodies: unknown[];
  /** Make the next calls fail: 'network' (no reply) or an ApiError. */
  failWith: Error | null;
  /** Only recordIntake: never answers (the S07 saving state) or fails (save failed, Retry). */
  holdIntake: boolean;
  failIntake: Error | null;
  /** When set, calls wait until released (for loading and double-tap tests). */
  hold: boolean;
  release: () => void;
}

export function createFakeMedicines(seed: CourseDetail[] = fakeSeed(), opts: { nowMs?: number } = {}): FakeMedicines {
  const nowMs = opts.nowMs ?? NOW;
  let counter = 100;
  const clientIds = new Map<string, { courseId: string; body: unknown; entryId: string; scheduledDate: string | null; scheduledTime: string | null }>();
  let held: (() => void)[] = [];
  const f: FakeMedicines = {
    courses: seed.map((c) => ({ ...c })),
    calls: [],
    intakeBodies: [],
    reminderBodies: [],
    scheduleBodies: [],
    startBodies: [],
    ifMatches: [],
    failWith: null,
    holdIntake: false,
    failIntake: null,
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

  const atMs = (date: string, time: string): number =>
    time === '24:00' ? Date.parse(`${addDays(date, 1)}T00:00:00+05:30`) : Date.parse(`${date}T${time}:00+05:30`);
  function dosesToday(c: CourseDetail): Dose[] {
    // Active scheduled courses only (D2): no dose for paused, stopped, completed or inactive.
    if (c.status !== 'ACTIVE' || !c.schedule || c.schedule.asNeeded) return [];
    const amounts = c.schedule.amounts;
    const times = [...c.schedule.times].sort();
    return times.map((time, i): Dose => {
      const entry = c.history.find((h) => h.scheduledDate === today && h.scheduledTime === time) ?? null;
      const at = atMs(today, time);
      const next = times[i + 1] ? atMs(today, times[i + 1] as string) : Infinity;
      const dueUntil = Math.min(at + 2 * 3_600_000, next);
      const status: Dose['status'] = entry
        ? entry.status === 'taken'
          ? 'TAKEN'
          : entry.status === 'skipped'
            ? 'SKIPPED'
            : 'MISSED'
        : nowMs < at
          ? 'UPCOMING'
          : nowMs < dueUntil
            ? 'DUE_NOW'
            : 'NOT_CONFIRMED';
      const shown = time === '24:00' ? '00:00' : time;
      return {
        courseId: c.id,
        nameAsWritten: c.nameAsWritten,
        kind: c.kind,
        strength: c.strength,
        form: c.form,
        amountPerDose: c.amountPerDose,
        // D14: the amount typed for this time on the schedule, else the course's, else null (as the server works it out).
        amount: amounts?.[time] ?? c.amountPerDose ?? null,
        scheduledDate: today,
        scheduledTime: time,
        scheduledAt: new Date(at).toISOString(),
        displayTime: shown,
        group: shown < '12:00' ? 'morning' : shown < '17:00' ? 'afternoon' : 'evening',
        status,
        dueFrom: new Date(at).toISOString(),
        dueUntil: new Date(dueUntil).toISOString(),
        entry: entry ? { id: entry.id, status: entry.status, actualAt: entry.actualAt, skipReason: entry.skipReason } : null,
      };
    });
  }
  const doseOf = (courseId: string, date: string | null, time: string | null): Dose | null =>
    date === today && time ? (dosesToday(find(courseId)).find((d) => d.scheduledTime === time) ?? null) : null;
  function buildToday(): Today {
    const grouped: Dose[] = [];
    const compact: TodayCompact[] = [];
    for (const c of f.courses) {
      const doses = dosesToday(c);
      if (doses.length === 0) continue;
      if (c.schedule?.everyHours) {
        const nextOne = doses.find((d) => d.status === 'DUE_NOW') ?? doses.find((d) => d.status === 'UPCOMING') ?? null;
        compact.push({
          courseId: c.id,
          nameAsWritten: c.nameAsWritten,
          kind: c.kind,
          strength: c.strength,
          intervalHours: c.schedule.everyHours.hours,
          taken: doses.filter((d) => d.status === 'TAKEN').length,
          total: doses.length,
          dueNow: doses.filter((d) => d.status === 'DUE_NOW').length,
          needsConfirming: doses.filter((d) => d.status === 'NOT_CONFIRMED').length,
          nextDose: nextOne ? { scheduledAt: nextOne.scheduledAt, displayTime: nextOne.displayTime, status: nextOne.status as 'DUE_NOW' | 'UPCOMING' } : null,
          doses,
        });
      } else grouped.push(...doses);
    }
    grouped.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    const all = [...grouped, ...compact.flatMap((x) => x.doses)];
    const count = (st: Dose['status']) => all.filter((d) => d.status === st).length;
    const upcoming = all.filter((d) => d.status === 'UPCOMING').sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
    return {
      date: today,
      timeZone: FAKE_TZ,
      hero: {
        taken: count('TAKEN'),
        total: all.length,
        dueNow: count('DUE_NOW'),
        needsConfirming: count('NOT_CONFIRMED'),
        nextDose: upcoming ? { courseId: upcoming.courseId, nameAsWritten: upcoming.nameAsWritten, scheduledAt: upcoming.scheduledAt, displayTime: upcoming.displayTime } : null,
        allDone: all.length > 0 && count('UPCOMING') + count('DUE_NOW') + count('NOT_CONFIRMED') === 0,
      },
      groups: (['morning', 'afternoon', 'evening'] as const)
        .map((group) => ({ group, doses: grouped.filter((d) => d.group === group) }))
        .filter((g) => g.doses.length > 0),
      compact,
    };
  }
  const view = (c: CourseDetail): CourseDetail => ({
    ...c,
    todaysDoses: dosesToday(c),
    historyCount: c.history.length,
    takenCount: c.history.filter((h) => h.status === 'taken').length || c.takenCount,
  });
  // The server sends a when-needed course to History, never Scheduled (M01 v1.1 §3, A-M01-05).
  const tabOfCourse = (c: CourseDetail): CourseTab => (c.status === 'ACTIVE' && !c.whenNeeded ? 'scheduled' : c.status === 'PAUSED' ? 'paused' : 'history');
  const strip = (c: CourseDetail): Course => {
    const { scheduleVersions: _a, todaysDoses: _b, history: _c, historyCount: _d, earlierDetails: _e, ...course } = view(c);
    // The preview's clock is 6 Nov 2026, 10:30 IST: the next dose is the first time after that, else the first time tomorrow.
    const times = course.schedule && !course.schedule.asNeeded && !course.whenNeeded ? course.schedule.times : [];
    if (course.status === 'ACTIVE' && times.length > 0 && !course.nextDose) {
      const later = times.find((x) => x > '10:30');
      const date = later ? '2026-11-06' : '2026-11-07';
      const time = later ?? (times[0] as string);
      course.nextDose = { scheduledDate: date, scheduledTime: time, scheduledAt: `${date}T${time}:00+05:30` };
    }
    return course as Course;
  };

  f.api = {
    async getToday() {
      await enter('getToday');
      return buildToday();
    },
    async listCourses(tab, kind: KindFilter) {
      await enter('listCourses', undefined, tab);
      const ofKind = f.courses.filter((c) => kind === 'all' || c.kind === kind);
      const count = (x: CourseTab) => ofKind.filter((c) => tabOfCourse(c) === x).length;
      return {
        tab,
        counts: { scheduled: count('scheduled'), paused: count('paused'), history: count('history') },
        courses: ofKind.filter((c) => tabOfCourse(c) === tab).map((c) => ({ ...strip(c), historySection: tab === 'history' ? ('taken' as const) : undefined })),
      };
    },
    async getCourse(id) {
      await enter('getCourse', id);
      return view(find(id));
    },
    async createCourse(body) {
      await enter('createCourse');
      f.scheduleBodies.push(JSON.parse(JSON.stringify(body.schedule)));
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
    async editDetails(id, body, ifMatch) {
      await enter('editDetails', id);
      const c = find(id);
      f.ifMatches.push(ifMatch);
      if (ifMatch && ifMatch !== c.updatedAt) throw new ApiError(409, 'CHANGED_ELSEWHERE', 'Changed elsewhere', { updatedAt: c.updatedAt });
      return touch(c, { ...body } as Partial<CourseDetail>);
    },
    async editSchedule(id, schedule, ifMatch) {
      await enter('editSchedule', id);
      f.scheduleBodies.push(JSON.parse(JSON.stringify(schedule)));
      const c = find(id);
      f.ifMatches.push(ifMatch);
      if (ifMatch && ifMatch !== c.updatedAt) throw new ApiError(409, 'CHANGED_ELSEWHERE', 'Changed elsewhere', { updatedAt: c.updatedAt });
      if (c.status === 'PAUSED') throw new ApiError(409, 'COURSE_PAUSED', 'Paused');
      if (c.status !== 'ACTIVE') throw new ApiError(409, 'COURSE_NOT_ACTIVE', 'Not active');
      return touch(c, { schedule: scheduleFrom(schedule, (c.schedule?.version ?? 0) + 1), whenNeeded: Boolean(schedule.asNeeded) });
    },
    async setReminders(id, body) {
      await enter('setReminders', id);
      const c = find(id);
      if (!c.schedule) throw new ApiError(409, 'COURSE_NOT_SCHEDULED', 'Not scheduled');
      if (c.status === 'PAUSED') throw new ApiError(409, 'COURSE_PAUSED', 'Paused');
      if (c.status !== 'ACTIVE') throw new ApiError(409, 'COURSE_NOT_ACTIVE', 'Not active');
      f.reminderBodies.push({ ...body });
      if ('remindersOn' in body && body.remindersOn && c.schedule.asNeeded) throw new ApiError(400, 'VALIDATION_ERROR', 'When-needed has no reminders');
      if ('everyHoursReminder' in body && body.everyHoursReminder === 'first_dose' && !c.schedule.everyHours) throw new ApiError(400, 'VALIDATION_ERROR', 'Not every few hours');
      // In place: same version, times, days, dates and amounts; no new version.
      const schedule = { ...c.schedule, ...body };
      return touch(c, { schedule });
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
      f.scheduleBodies.push(JSON.parse(JSON.stringify(body.schedule)));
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
    async startCourse(id, body, ifMatch) {
      await enter('startCourse', id);
      f.scheduleBodies.push(JSON.parse(JSON.stringify(body.schedule)));
      f.startBodies.push(JSON.parse(JSON.stringify(body)));
      const c = find(id);
      f.ifMatches.push(ifMatch);
      if (ifMatch && ifMatch !== c.updatedAt) throw new ApiError(409, 'CHANGED_ELSEWHERE', 'Changed elsewhere', { updatedAt: c.updatedAt });
      if (c.status !== 'INACTIVE') throw new ApiError(409, 'COURSE_NOT_INACTIVE', 'Not inactive');
      return touch(c, { status: 'ACTIVE', schedule: scheduleFrom(body.schedule, 1), whenNeeded: Boolean(body.schedule.asNeeded) });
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
    async updateIntake(entryId, patch) {
      await enter('updateIntake', entryId, patch.status);
      const c = f.courses.find((x) => x.history.some((h) => h.id === entryId));
      if (!c) throw new ApiError(404, 'NOT_FOUND', 'No such entry');
      const old = c.history.find((h) => h.id === entryId) as IntakeEntry;
      const status = patch.status ?? old.status;
      const entry: IntakeEntry = {
        ...old,
        status,
        actualAt: status === 'taken' ? (patch.actualAt ?? old.actualAt ?? new Date(nowMs).toISOString()) : null,
        skipReason: status === 'skipped' ? (patch.skipReason ?? old.skipReason) : null,
      };
      c.history = c.history.map((h) => (h.id === entryId ? entry : h));
      return { entry, dose: entry.scheduledDate && entry.scheduledTime ? doseOf(c.id, entry.scheduledDate, entry.scheduledTime) : null };
    },
    async recordIntake(id, body) {
      await enter('recordIntake', id, body.status);
      f.intakeBodies.push({ ...body });
      if (f.holdIntake) await new Promise<void>(() => {});
      if (f.failIntake) throw f.failIntake;
      // D14: the same clientEntryId again is the first entry (200); with another body it is refused.
      const { clientEntryId, ...plain } = body;
      const seen = clientEntryId ? clientIds.get(clientEntryId) : undefined;
      if (seen) {
        if (seen.courseId !== id || JSON.stringify(seen.body) !== JSON.stringify(plain)) {
          throw new ApiError(409, 'IDEMPOTENCY_KEY_REUSED', 'Same id, different body');
        }
        return { entry: find(id).history.find((h) => h.id === seen.entryId) as IntakeEntry, dose: doseOf(id, seen.scheduledDate, seen.scheduledTime) };
      }
      const c = find(id);
      if (c.status !== 'ACTIVE') throw new ApiError(409, c.status === 'PAUSED' ? 'COURSE_PAUSED' : 'COURSE_NOT_ACTIVE', 'Not active');
      // Never in the future (up to 2 minutes of phone clock drift is read as now).
      if (body.actualAt && Date.parse(body.actualAt) > nowMs + 120_000) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'actualAt is in the future');
      }
      if (body.scheduledDate && c.history.some((h) => h.scheduledDate === body.scheduledDate && h.scheduledTime === (body.scheduledTime ?? null))) {
        throw new ApiError(409, 'INTAKE_EXISTS', 'Already recorded');
      }
      const when = body.status === 'taken' ? (body.actualAt ?? new Date(nowMs).toISOString()) : null;
      const entry: IntakeEntry = {
        id: `e${++counter}`,
        courseId: id,
        status: body.status,
        scheduledDate: body.scheduledDate ?? null,
        scheduledTime: body.scheduledTime ?? null,
        actualAt: when,
        occurredAt: when ?? new Date(nowMs).toISOString(),
        skipReason: body.status === 'skipped' ? (body.skipReason ?? null) : null,
        precision: 'exact',
        approximate: false,
        approxLabel: null,
        rangeFrom: null,
        rangeTo: null,
      };
      c.history.push(entry);
      if (clientEntryId) clientIds.set(clientEntryId, { courseId: id, body: plain, entryId: entry.id, scheduledDate: entry.scheduledDate, scheduledTime: entry.scheduledTime });
      return { entry, dose: doseOf(id, entry.scheduledDate, entry.scheduledTime) };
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
      remindersOn: Boolean(s.remindersOn) && !s.asNeeded,
      amounts: s.amounts ?? {},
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
