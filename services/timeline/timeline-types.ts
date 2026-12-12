// Medical Timeline (Plan v2 Phase 9 T10). Shapes follow ayoreni-docs docs/contracts/api.md, "Course events
// and the Medical Timeline". The server builds every entry from checked fields and the person's own entries
// (D1, D4). The app only places them: it never makes a date, a title or a count of its own.
import { z } from 'zod';

export const FILTER_TYPES = ['VISITS', 'HOSPITAL', 'TESTS', 'MEDICINES', 'VACCINATIONS', 'CONDITIONS', 'REACTIONS'] as const;
export const FilterTypeSchema = z.enum(FILTER_TYPES);
export type FilterType = z.infer<typeof FilterTypeSchema>;

export const ENTRY_TYPES = [
  'VISIT',
  'HOSPITAL_STAY',
  'PROCEDURE',
  'LAB_REPORT',
  'SCAN',
  'PRESCRIPTION',
  'VACCINATION',
  'MEDICINE',
  'MEDICINE_TAKEN',
  'CONDITION',
  'REACTION',
  'OTHER_DOCUMENT',
  'RESTRICTED',
] as const;
export const EntryTypeSchema = z.enum(ENTRY_TYPES);
export type EntryType = z.infer<typeof EntryTypeSchema>;

export const DateInfoSchema = z.object({
  /** 'YYYY-MM-DD', 'YYYY-MM' or 'YYYY': exactly as precise as it was written. */
  from: z.string(),
  to: z.string().nullable().default(null),
  precision: z.enum(['day', 'month', 'year']),
  approximate: z.boolean().default(false),
  basis: z.string().default('DOCUMENT'),
});
export type DateInfo = z.infer<typeof DateInfoSchema>;

const StatusSchema = z.enum(['verified', 'partially_verified', 'unverified']);

export const EntrySchema = z.object({
  id: z.string().min(1),
  type: EntryTypeSchema,
  filterType: FilterTypeSchema.nullable().default(null),
  kind: z.string().nullable().default(null),
  title: z.string(),
  detail: z.string().nullable().default(null),
  date: DateInfoSchema.nullable().default(null),
  ongoing: z.boolean().default(false),
  subject: z.string().nullable().default(null),
  reason: z.string().nullable().default(null),
  newEndDate: z.string().nullable().default(null),
  status: StatusSchema.nullable().default(null),
  progress: z.object({ checked: z.number(), total: z.number() }).nullable().default(null),
  notChecked: z.boolean().default(false),
  restricted: z.boolean().default(false),
  isPrivate: z.boolean().default(false),
  certainty: z.enum(['CONFIRMED', 'SUSPECTED']).nullable().default(null),
  opens: z.object({ type: z.enum(['RECORD', 'MEDICINE', 'CONDITION', 'REACTION']), id: z.string() }),
  parentEntryId: z.string().nullable().default(null),
  contains: z
    .array(z.object({ itemId: z.string(), entryId: z.string().nullable(), title: z.string(), date: DateInfoSchema.nullable().default(null) }))
    .default([]),
  matched: z.array(z.object({ field: z.string(), text: z.string() })).optional(),
});
export type Entry = z.infer<typeof EntrySchema>;

const MonthYear = z.object({ year: z.number(), month: z.number().nullable().default(null) });
export const ConditionCardSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(['CURRENT', 'PAST', 'NOT_SURE']),
  certainty: z.enum(['CONFIRMED', 'SUSPECTED']),
  isPrivate: z.boolean().default(false),
  since: MonthYear.nullable().default(null),
  until: MonthYear.nullable().default(null),
  counts: z.object({
    visits: z.number().default(0),
    hospitalStays: z.number().default(0),
    medicines: z.number().default(0),
    tests: z.number().default(0),
    vaccinations: z.number().default(0),
    prescriptions: z.number().default(0),
    otherDocuments: z.number().default(0),
  }),
  includesNotChecked: z.number().default(0),
  moreRecordsMention: z.number().default(0),
});
export type ConditionCard = z.infer<typeof ConditionCardSchema>;

export const TimelinePageSchema = z.object({
  entries: z.array(EntrySchema),
  nextCursor: z.string().nullable().default(null),
  total: z.number().int().nonnegative().default(0),
  notices: z.object({ needsChecking: z.number().default(0), noDate: z.number().default(0) }).default({ needsChecking: 0, noDate: 0 }),
  years: z.array(z.object({ year: z.number(), count: z.number() })).default([]),
  typesPresent: z.array(FilterTypeSchema).default([]),
  conditionCard: ConditionCardSchema.nullable().default(null),
});
export type TimelinePage = z.infer<typeof TimelinePageSchema>;

export interface TimelineQuery {
  types?: readonly FilterType[];
  conditionId?: string | null;
  needsChecking?: boolean;
  /** T12 sends it; this task never does. */
  q?: string;
  /** The day view: 'YYYY-MM-DD'. */
  date?: string;
  limit?: number;
  cursor?: string | null;
}

const PreviewFieldSchema = z.object({ key: z.string(), value: z.string().nullable().default(null), checked: z.boolean().default(false) });
export const PreviewSchema = z.object({
  entry: EntrySchema,
  open: z.object({ type: z.enum(['RECORD', 'MEDICINE', 'CONDITION', 'REACTION']), id: z.string() }),
  status: StatusSchema.nullable().default(null),
  progress: z.object({ checked: z.number(), total: z.number() }).nullable().default(null),
  notChecked: z.boolean().default(false),
  hasUncheckedFields: z.boolean().default(false),
  fields: z.array(PreviewFieldSchema).default([]),
  lists: z
    .array(z.object({ key: z.string(), items: z.array(z.object({ itemId: z.string(), checked: z.boolean().default(false), fields: z.array(PreviewFieldSchema).default([]) })).default([]) }))
    .default([]),
});
export type Preview = z.infer<typeof PreviewSchema>;
export type PreviewField = z.infer<typeof PreviewFieldSchema>;

/** GET /records/summary, the `timeline` row: a count, and the newest dated entry's type and date. Never a title (D1). */
export const TimelineSummarySchema = z
  .object({
    count: z.number().int().nonnegative().default(0),
    latest: z
      .object({ type: EntryTypeSchema, kind: z.string().nullable().default(null), filterType: FilterTypeSchema.nullable().default(null), date: DateInfoSchema })
      .nullable()
      .default(null),
  })
  .default({ count: 0, latest: null });
export type TimelineSummary = z.infer<typeof TimelineSummarySchema>;
