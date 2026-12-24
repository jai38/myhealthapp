// Plan v2 Phase 6: the medicine engine's shapes (api.md, "Medicines"). Course, schedule version,
// intake entry and dose. Dose status is worked out on the server (D2); nothing here derives one.
// `nameAsWritten` is kept exactly as typed and `normalizedMedicineName` is never filled (rule 12).
import { z } from 'zod';

export const KindSchema = z.enum(['medicine', 'supplement']);
export type Kind = z.infer<typeof KindSchema>;

export const FoodTimingSchema = z.enum(['BEFORE_FOOD', 'WITH_FOOD', 'AFTER_FOOD', 'ANY_TIME']);
export type FoodTiming = z.infer<typeof FoodTimingSchema>;

export const CourseStatusSchema = z.enum(['ACTIVE', 'PAUSED', 'DISCONTINUED', 'COMPLETED', 'INACTIVE']);
export type CourseStatus = z.infer<typeof CourseStatusSchema>;

export const SkipReasonSchema = z.enum(['FELT_UNWELL', 'DOCTOR_ADVISED', 'RAN_OUT', 'SIDE_EFFECTS', 'OTHER']);
export type SkipReason = z.infer<typeof SkipReasonSchema>;

export const DoseStatusSchema = z.enum(['UPCOMING', 'DUE_NOW', 'TAKEN', 'SKIPPED', 'MISSED', 'NOT_CONFIRMED']);
export type ServerDoseStatus = z.infer<typeof DoseStatusSchema>;

export const ScheduleSchema = z.object({
  version: z.number().int(),
  asNeeded: z.boolean(),
  /** 'HH:mm', sorted. '24:00' (every few hours, until 12 AM) is midnight ending its date. */
  times: z.array(z.string()),
  /** ISO weekdays, 1 Monday to 7 Sunday. Empty means every day. */
  days: z.array(z.number().int()).default([]),
  intervalDays: z.number().int().nullable().default(null),
  everyHours: z
    .object({ hours: z.number().int(), from: z.string(), to: z.string() })
    .nullable()
    .default(null),
  startDate: z.string(),
  endDate: z.string().nullable().default(null),
  timeZone: z.string(),
  /** Phase 7 T1: the person's own reminders switch. Off unless they turned it on. */
  remindersOn: z.boolean().default(false),
  /** Phase 8 T1 (coming): for every-few-hours courses, ring at every dose or only the first of the day. Absent means every dose. */
  everyHoursReminder: z.enum(['every_dose', 'first_dose']).nullish(),
  /** Phase 8 D14: an amount for a time, kept as typed (never parsed or converted). `{}` (or absent from an older server) when none. Keys are times in `times`. */
  amounts: z.record(z.string(), z.string()).optional(),
});
export type Schedule = z.infer<typeof ScheduleSchema>;

export const IntakeEntrySchema = z.object({
  id: z.string(),
  courseId: z.string(),
  status: z.enum(['taken', 'skipped', 'missed']),
  scheduledDate: z.string().nullable().default(null),
  scheduledTime: z.string().nullable().default(null),
  /** T03-02: the instant of the scheduled dose; absent on older entries. */
  scheduledAt: z.string().nullish(),
  actualAt: z.string().nullable().default(null),
  occurredAt: z.string(),
  skipReason: SkipReasonSchema.nullable().default(null),
  precision: z.enum(['exact', 'day', 'approximate', 'period']).default('exact'),
  approximate: z.boolean().default(false),
  approxLabel: z.string().nullable().default(null),
  rangeFrom: z.string().nullable().default(null),
  rangeTo: z.string().nullable().default(null),
});
export type IntakeEntry = z.infer<typeof IntakeEntrySchema>;

export const DoseSchema = z.object({
  courseId: z.string(),
  nameAsWritten: z.string(),
  kind: KindSchema,
  strength: z.string().nullable().default(null),
  form: z.string().nullable().default(null),
  /** The course's amount, unchanged. */
  amountPerDose: z.string().nullable().default(null),
  /** Phase 8 D14: the amount for this time: the one typed for it, else the course's, else null. Worked out by the server; the app never works one out. */
  amount: z.string().nullable().optional(),
  scheduledDate: z.string(),
  scheduledTime: z.string(),
  scheduledAt: z.string(),
  displayTime: z.string(),
  group: z.enum(['morning', 'afternoon', 'evening']),
  status: DoseStatusSchema,
  /** Backend #98: the same matcher as GET /courses. Information only. */
  reactionOnRecord: z.boolean().optional(),
  dueFrom: z.string().optional(),
  dueUntil: z.string().optional(),
  entry: z
    .object({
      id: z.string(),
      status: z.enum(['taken', 'skipped', 'missed']),
      actualAt: z.string().nullable().default(null),
      skipReason: SkipReasonSchema.nullable().default(null),
      /** Who recorded it (B3). Shown as "by Asha" when it was not you. */
      recordedBy: z.object({ name: z.string(), isYou: z.boolean(), isProfileOwner: z.boolean() }).nullish(),
    })
    .nullable()
    .default(null),
});
export type Dose = z.infer<typeof DoseSchema>;

export const NextDoseSchema = z.object({
  scheduledDate: z.string(),
  scheduledTime: z.string(),
  scheduledAt: z.string(),
});
export type NextDose = z.infer<typeof NextDoseSchema>;

export const CourseSchema = z.object({
  id: z.string(),
  kind: KindSchema,
  nameAsWritten: z.string(),
  normalizedMedicineName: z.null().default(null),
  strength: z.string().nullable().default(null),
  form: z.string().nullable().default(null),
  amountPerDose: z.string().nullable().default(null),
  foodTiming: FoodTimingSchema.nullable().default(null),
  instructions: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
  status: CourseStatusSchema,
  source: z.enum(['ADDED_BY_YOU', 'RECORDED', 'PRESCRIBED']),
  takenFor: z.string().nullable().default(null),
  route: z.string().nullable().default(null),
  systemOfMedicine: z.string().nullable().default(null),
  suggestedBy: z.enum(['MYSELF', 'DOCTOR', 'PHARMACIST', 'FAMILY_FRIEND']).nullable().default(null),
  whenNeeded: z.boolean().default(false),
  schedule: ScheduleSchema.nullable().default(null),
  nextDose: NextDoseSchema.nullable().default(null),
  pausedSince: z.string().nullable().default(null),
  pauseReason: z.string().nullable().default(null),
  stoppedOn: z.string().nullable().default(null),
  stopReason: z.string().nullable().default(null),
  completedOn: z.string().nullable().default(null),
  endedAsPlanned: z.boolean().default(false),
  reactionOnRecord: z.boolean().default(false),
  /** Which recorded entries matched, kind and how sure kept apart. Decided by the server. api.md also lists `mostSevere`; the server does not send it yet. */
  reactionDetails: z.array(z.object({ allergyId: z.string(), kind: z.string().optional(), certainty: z.string().optional() })).default([]),
  previousCourseId: z.string().nullable().default(null),
  takenCount: z.number().int().default(0),
  lastTakenAt: z.string().nullable().default(null),
  /** Only on a History row. */
  historySection: z.enum(['taken', 'prescribed_not_started']).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Course = z.infer<typeof CourseSchema>;

export const EarlierDetailsSchema = z.object({
  replacedAt: z.string(),
  kind: KindSchema.nullable().default(null),
  nameAsWritten: z.string().nullable().default(null),
  strength: z.string().nullable().default(null),
  form: z.string().nullable().default(null),
  amountPerDose: z.string().nullable().default(null),
  foodTiming: FoodTimingSchema.nullable().default(null),
  instructions: z.string().nullable().default(null),
  notes: z.string().nullable().default(null),
});
export type EarlierDetails = z.infer<typeof EarlierDetailsSchema>;

export const CourseDetailSchema = CourseSchema.extend({
  scheduleVersions: z.array(ScheduleSchema.extend({ effectiveFrom: z.string().nullable().default(null), effectiveUntil: z.string().nullable().default(null) })).default([]),
  todaysDoses: z.array(DoseSchema).default([]),
  history: z.array(IntakeEntrySchema).default([]),
  historyCount: z.number().int().default(0),
  earlierDetails: z.array(EarlierDetailsSchema).default([]),
});
export type CourseDetail = z.infer<typeof CourseDetailSchema>;

export type CourseTab = 'scheduled' | 'paused' | 'history';
export type KindFilter = 'all' | 'medicine' | 'supplement';

export const CourseListSchema = z.object({
  tab: z.enum(['scheduled', 'paused', 'history']),
  counts: z.object({ scheduled: z.number().int(), paused: z.number().int(), history: z.number().int() }),
  courses: z.array(CourseSchema),
});
export type CourseList = z.infer<typeof CourseListSchema>;

export const IntakePageSchema = z.object({ entries: z.array(IntakeEntrySchema), nextBefore: z.string().nullable().default(null) });
export type IntakePage = z.infer<typeof IntakePageSchema>;

export const IntakeResultSchema = z.object({ entry: IntakeEntrySchema, dose: DoseSchema.nullable().default(null) });
export type IntakeResult = z.infer<typeof IntakeResultSchema>;

// ---- GET /today (api.md, "Medicines") -------------------------------------------------------

export const TodayNextDoseSchema = z.object({
  courseId: z.string(),
  nameAsWritten: z.string(),
  scheduledAt: z.string(),
  displayTime: z.string(),
});

export const TodayCompactSchema = z.object({
  courseId: z.string(),
  nameAsWritten: z.string(),
  kind: KindSchema,
  strength: z.string().nullable().default(null),
  intervalHours: z.number(),
  reactionOnRecord: z.boolean().optional(),
  taken: z.number().int(),
  total: z.number().int(),
  dueNow: z.number().int().default(0),
  needsConfirming: z.number().int().default(0),
  nextDose: z
    .object({ scheduledAt: z.string(), displayTime: z.string(), status: z.enum(['DUE_NOW', 'UPCOMING']) })
    .nullable()
    .default(null),
  doses: z.array(DoseSchema).default([]),
});
export type TodayCompact = z.infer<typeof TodayCompactSchema>;

export const TodaySchema = z.object({
  date: z.string(),
  timeZone: z.string(),
  hero: z.object({
    taken: z.number().int(),
    total: z.number().int(),
    dueNow: z.number().int().default(0),
    needsConfirming: z.number().int().default(0),
    nextDose: TodayNextDoseSchema.nullable().default(null),
    allDone: z.boolean().default(false),
  }),
  groups: z.array(z.object({ group: z.enum(['morning', 'afternoon', 'evening']), doses: z.array(DoseSchema) })).default([]),
  compact: z.array(TodayCompactSchema).default([]),
});
export type Today = z.infer<typeof TodaySchema>;

// ---- Request bodies (api.md) -----------------------------------------------------------------

export interface ScheduleInput {
  asNeeded?: boolean;
  times?: string[];
  days?: number[];
  intervalDays?: number;
  everyHours?: { hours: number; from: string; to: string };
  startDate?: string;
  endDate?: string | null;
  timeZone?: string;
  remindersOn?: boolean;
  /** Phase 8 T1 (coming): sent back unchanged only when the server returned one. */
  everyHoursReminder?: 'every_dose' | 'first_dose';
  /** Phase 8 D14: per-time amounts as typed, keys only times in `times`. Never with `asNeeded` or `everyHours`. */
  amounts?: Record<string, string>;
}

/** PATCH /courses/:id/reminders: one switch, no new schedule version. At least one key. */
export type RemindersBody = { remindersOn: boolean } | { everyHoursReminder: 'every_dose' | 'first_dose' };

export interface CourseDetails {
  kind: Kind;
  nameAsWritten: string;
  strength?: string | null;
  form?: string | null;
  amountPerDose?: string | null;
  foodTiming?: FoodTiming | null;
  instructions?: string | null;
  notes?: string | null;
}

export type CreateCourseBody = CourseDetails & { schedule: ScheduleInput; clientCourseId?: string };
export type EditDetailsBody = Partial<CourseDetails>;
export type NewCourseBody = Partial<CourseDetails> & { schedule: ScheduleInput };
/**
 * POST /courses/:id/start (Start Taking, from "Prescribed, not started"). Strict on the server: the name and the kind
 * can't be sent, and neither can a patient id. The schedule is required and its times are never defaulted.
 */
export type StartCourseBody = Partial<Omit<CourseDetails, 'kind' | 'nameAsWritten'>> & {
  schedule: ScheduleInput;
  takenFor?: string | null;
  suggestedBy?: string | null;
  route?: string | null;
  systemOfMedicine?: string | null;
};

export type RecordWhen =
  | { type: 'once'; date: string; time: string }
  | {
      type: 'once';
      approximate: { label: 'today' | 'yesterday' | 'this_week' | 'about_2_weeks_ago' | 'this_month' | 'earlier'; month?: string };
    }
  | { type: 'few_days'; from: string; to: string; timesPerDay: 1 | 2 | 3 | 4 }
  | { type: 'period'; fromMonth: string; toMonth: string; approximate?: boolean };

export interface RecordMedicineBody {
  /** A uuid for this create (T5-18): the same id again returns the course already made. */
  clientCourseId?: string;
  kind: Kind;
  nameAsWritten: string;
  strength?: string | null;
  form?: string | null;
  amountPerDose?: string | null;
  takenFor?: string | null;
  suggestedBy?: 'MYSELF' | 'DOCTOR' | 'PHARMACIST' | 'FAMILY_FRIEND' | null;
  route?: string | null;
  systemOfMedicine?: string | null;
  notes?: string | null;
  timeZone?: string;
  when: RecordWhen;
}

/** `PATCH /intakes/:id`: a change to a recorded dose. */
export type IntakePatch = Partial<Pick<IntakeBody, 'status' | 'actualAt' | 'skipReason'>>;

export interface IntakeBody {
  status: 'taken' | 'skipped' | 'missed';
  scheduledDate?: string;
  scheduledTime?: string;
  /** T5-04: the instant of the dose shown, so two doses with one wall-clock time in two zones stay apart. */
  scheduledAt?: string;
  actualAt?: string;
  skipReason?: SkipReason;
  /** Phase 10 D14: the phone's own UUID for this tap, so a send repeated after a lost reply is one entry. */
  clientEntryId?: string;
}
