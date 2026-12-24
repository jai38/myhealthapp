// Plan v2 Phase 6 T2: the app's side of /courses, /intakes and /medicine-records (api.md,
// "Medicines"). Identity comes from the token: no patient id is ever sent. Nothing here logs
// names, strengths, reasons or notes (rule 8). An intake is written only by an explicit call.
import { z } from 'zod';
import { api, ApiError, type ApiClient } from '../api/client';
import { notifyCoursesChanged } from '../reminders/changes';
import { markDoseRecorded, unmarkDoseRecorded } from '../reminders/recorded';
import {
  CourseDetailSchema,
  CourseListSchema,
  IntakePageSchema,
  IntakeResultSchema,
  TodaySchema,
  type Today,
  type CourseDetail,
  type CourseList,
  type CourseTab,
  type CreateCourseBody,
  type EditDetailsBody,
  type IntakeBody,
  type IntakePatch,
  type IntakePage,
  type IntakeResult,
  type KindFilter,
  type NewCourseBody,
  type RecordMedicineBody,
  type RemindersBody,
  type StartCourseBody,
  type ScheduleInput,
} from './medicine-types';

async function data<S extends z.ZodTypeAny>(reply: Promise<unknown>, schema: S): Promise<z.output<S>> {
  const parsed = z.object({ data: schema }).safeParse(await reply);
  if (!parsed.success) throw new ApiError(422, 'SCHEMA_VALIDATION_ERROR', 'API response did not match expected schema');
  return parsed.data.data as z.output<S>;
}

export interface MedicinesApi {
  /** GET /today?timeZone= : today's doses, statuses worked out on the server (D2). */
  getToday(timeZone: string): Promise<Today>;
  /** GET /courses?tab=&kind= : counts are for the kind asked. */
  listCourses(tab: CourseTab, kind: KindFilter): Promise<CourseList>;
  /** GET /courses/:id : today's doses are for `timeZone`. */
  getCourse(id: string, timeZone: string): Promise<CourseDetail>;
  /** POST /courses (M03). The schedule is required and carries only times the person picked. */
  createCourse(body: CreateCourseBody): Promise<CourseDetail>;
  /** PATCH /courses/:id (Edit Details, D7). Earlier values are kept by the server. `ifMatch` is the `updatedAt` of the last read (D15). */
  editDetails(id: string, body: EditDetailsBody, ifMatch?: string | null): Promise<CourseDetail>;
  /** PUT /courses/:id/schedule: a new version from now. */
  editSchedule(id: string, schedule: ScheduleInput, ifMatch?: string | null): Promise<CourseDetail>;
  /** PATCH /courses/:id/reminders (Phase 8): the reminder switch. In place: no new schedule version, times and amounts untouched. */
  setReminders(id: string, body: RemindersBody): Promise<CourseDetail>;
  pause(id: string, reason?: string): Promise<CourseDetail>;
  resume(id: string): Promise<CourseDetail>;
  stop(id: string, input: { stoppedOn?: string; reason?: string }): Promise<CourseDetail>;
  complete(id: string): Promise<CourseDetail>;
  extend(id: string, endDate: string): Promise<CourseDetail>;
  /** POST /courses/:id/new-course: a separate course; the earlier one stays as it is. */
  newCourse(id: string, body: NewCourseBody): Promise<CourseDetail>;
  /**
   * POST /courses/:id/start (Start Taking): an INACTIVE ("Prescribed, not started") course becomes ACTIVE with its first
   * schedule. Only this explicit action does it (rule 11). `ifMatch` is the `updatedAt` of the last read (D15). A course
   * that is no longer INACTIVE answers 409 COURSE_NOT_INACTIVE.
   */
  startCourse(id: string, body: StartCourseBody, ifMatch?: string | null): Promise<CourseDetail>;
  deleteCourse(id: string): Promise<void>;
  /** GET /courses/:id/intakes: newest first. */
  listIntakes(id: string, opts?: { limit?: number; before?: string }): Promise<IntakePage>;
  /** POST /courses/:id/intakes: only an explicit action by the person calls this. */
  recordIntake(id: string, body: IntakeBody): Promise<IntakeResult>;
  /** PATCH /intakes/:id: the person changes a dose they already recorded. */
  updateIntake(entryId: string, patch: IntakePatch): Promise<IntakeResult>;
  /** DELETE /intakes/:id (Undo): the dose goes back to its time-based word with no trace of Taken. */
  deleteIntake(entryId: string): Promise<void>;
  /** POST /medicine-records (M04). */
  recordMedicine(body: RecordMedicineBody): Promise<CourseDetail>;
}

const enc = encodeURIComponent;

export function createMedicinesApi(client: ApiClient = api): MedicinesApi {
  const raw: MedicinesApi = {
    getToday: (timeZone) => data(client.get(`/today?timeZone=${enc(timeZone)}`), TodaySchema),
    listCourses: (tab, kind) => data(client.get(`/courses?tab=${tab}&kind=${kind}`), CourseListSchema),
    getCourse: (id, timeZone) => data(client.get(`/courses/${enc(id)}?timeZone=${enc(timeZone)}`), CourseDetailSchema),
    createCourse: (body) => data(client.post('/courses', body), CourseDetailSchema),
    editDetails: (id, body, ifMatch) => data(client.patch(`/courses/${enc(id)}`, body, undefined, ifMatch), CourseDetailSchema),
    editSchedule: (id, schedule, ifMatch) => data(client.put(`/courses/${enc(id)}/schedule`, schedule, undefined, ifMatch), CourseDetailSchema),
    setReminders: (id, body) => data(client.patch(`/courses/${enc(id)}/reminders`, body), CourseDetailSchema),
    pause: (id, reason) => data(client.post(`/courses/${enc(id)}/pause`, reason ? { reason } : undefined), CourseDetailSchema),
    resume: (id) => data(client.post(`/courses/${enc(id)}/resume`), CourseDetailSchema),
    stop: (id, input) => data(client.post(`/courses/${enc(id)}/stop`, input.stoppedOn || input.reason ? input : undefined), CourseDetailSchema),
    complete: (id) => data(client.post(`/courses/${enc(id)}/complete`), CourseDetailSchema),
    extend: (id, endDate) => data(client.post(`/courses/${enc(id)}/extend`, { endDate }), CourseDetailSchema),
    newCourse: (id, body) => data(client.post(`/courses/${enc(id)}/new-course`, body), CourseDetailSchema),
    startCourse: (id, body, ifMatch) => data(client.post(`/courses/${enc(id)}/start`, body, undefined, ifMatch), CourseDetailSchema),
    async deleteCourse(id) {
      await client.delete(`/courses/${enc(id)}`);
    },
    listIntakes(id, opts) {
      const q = new URLSearchParams();
      if (opts?.limit) q.set('limit', String(opts.limit));
      if (opts?.before) q.set('before', opts.before);
      const qs = q.toString();
      return data(client.get(`/courses/${enc(id)}/intakes${qs ? `?${qs}` : ''}`), IntakePageSchema);
    },
    recordIntake: (id, body) => data(client.post(`/courses/${enc(id)}/intakes`, body), IntakeResultSchema),
    updateIntake: (entryId, patch) => data(client.patch(`/intakes/${enc(entryId)}`, patch), IntakeResultSchema),
    async deleteIntake(entryId) {
      await client.delete(`/intakes/${enc(entryId)}`);
    },
    recordMedicine: (body) => data(client.post('/medicine-records', body), CourseDetailSchema),
  };
  // Phase 8 T2 (D1): after a course or schedule write succeeds, the reminder engine tops up. Intake writes
  // are handled below.
  const changing = ['createCourse', 'editDetails', 'editSchedule', 'setReminders', 'pause', 'resume', 'stop', 'complete', 'extend', 'newCourse', 'startCourse', 'deleteCourse', 'recordMedicine'] as const;
  const wrapped: MedicinesApi = { ...raw };
  for (const name of changing) {
    const fn = raw[name] as (...a: unknown[]) => Promise<unknown>;
    (wrapped as unknown as Record<string, unknown>)[name] = async (...a: unknown[]) => {
      const out = await fn(...a);
      notifyCoursesChanged();
      return out;
    };
  }
  // T3-12: a recorded dose drops its reminder and snooze; an Undo brings the reminder back.
  wrapped.recordIntake = async (id, body) => {
    const out = await raw.recordIntake(id, body);
    if (body.scheduledDate && body.scheduledTime) {
      void markDoseRecorded({ courseId: id, date: body.scheduledDate, time: body.scheduledTime, entryId: out.entry.id });
    }
    return out;
  };
  wrapped.deleteIntake = async (entryId) => {
    await raw.deleteIntake(entryId);
    void unmarkDoseRecorded({ entryId });
  };
  return wrapped;
}

export const medicinesApi = createMedicinesApi();
