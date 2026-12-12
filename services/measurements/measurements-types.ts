// Readings (Plan v2 Phase 9 T9). Shapes follow ayoreni-docs docs/contracts/api.md, "Readings, lab
// results and units". Values and units are exactly what the person typed: `value` is text and is never
// turned into a number for display. `chart` is a numeric copy for the chart only (D9, rule 12).
import { z } from 'zod';

export const READING_TYPES = ['BLOOD_PRESSURE', 'BLOOD_SUGAR', 'WEIGHT', 'TEMPERATURE', 'PULSE', 'SPO2', 'OTHER'] as const;
export const ReadingTypeSchema = z.enum(READING_TYPES);
export type ReadingType = z.infer<typeof ReadingTypeSchema>;

export const RANGES = ['1M', '3M', '1Y', 'ALL'] as const;
export type Range = (typeof RANGES)[number];

export const ReadingSchema = z.object({
  id: z.string(),
  type: ReadingTypeSchema,
  otherName: z.string().nullish(),
  /** As typed: "72.4", "128/82". */
  value: z.string(),
  systolic: z.string().nullish(),
  diastolic: z.string().nullish(),
  /** The pulse typed with a blood pressure, as typed. */
  pulse: z.string().nullish(),
  chart: z.object({ value: z.number().nullable(), diastolic: z.number().nullable() }).default({ value: null, diastolic: null }),
  unit: z.string(),
  takenAt: z.string(),
  /** False: only the day is known (a doctor's note). Show the date with no time. */
  timeKnown: z.boolean().default(true),
  context: z.string().nullish(),
  notes: z.string().nullish(),
  source: z.enum(['USER', 'DOCTOR_NOTE']).default('USER'),
  recordedBy: z.string().nullish(),
  sourceRecordId: z.string().nullish(),
  sourceItemId: z.string().nullish(),
  canEdit: z.boolean().default(false),
  /** True only on a Pulse history row made from a BP reading ("From BP reading"). */
  fromBloodPressure: z.boolean().default(false),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type Reading = z.infer<typeof ReadingSchema>;

export const UnitsSchema = z.object({
  weight: z.enum(['kg', 'lb']).nullable().catch(null),
  bloodSugar: z.enum(['mg/dL', 'mmol/L']).nullable().catch(null),
  temperature: z.enum(['°C', '°F']).nullable().catch(null),
});
export type Units = z.infer<typeof UnitsSchema>;
export type UnitsPatch = Partial<{ [K in keyof Units]: NonNullable<Units[K]> }>;

/** GET /measurements (H1): only types with data, in the server's order. */
export const MeasurementsListSchema = z.object({
  types: z.array(z.object({ type: ReadingTypeSchema, count: z.number().int().nonnegative(), latest: ReadingSchema })),
  units: UnitsSchema,
});
export type MeasurementsList = z.infer<typeof MeasurementsListSchema>;

/** GET /measurements/history (H2). */
export const HistorySchema = z.object({
  type: ReadingTypeSchema,
  range: z.string(),
  readings: z.array(ReadingSchema),
  count: z.number().int().nonnegative(),
  nextCursor: z.string().nullable().default(null),
  latest: ReadingSchema.nullable().default(null),
  units: z.array(z.object({ unit: z.string(), count: z.number().int().nonnegative() })).default([]),
});
export type History = z.infer<typeof HistorySchema>;

export interface HistoryQuery {
  type: ReadingType;
  range?: Range;
  context?: string | null;
  limit?: number;
  cursor?: string | null;
}

/** What the unusual-value check returns: codes only. The app words it as "Check this number." */
export type Flag =
  | { code: 'UNUSUAL_VALUE'; field: 'value' | 'systolic' | 'diastolic' | 'pulse' }
  | { code: 'CHECK_ORDER' }
  | { code: 'WEIGHT_CHANGE'; previous: { value: string; unit: string; takenAt: string } };

/** POST body. Numbers go as strings, to keep trailing zeros. Never a patient id (the token is the identity). */
export interface ReadingBody {
  type: ReadingType;
  value?: string;
  systolic?: string;
  diastolic?: string;
  pulse?: string | null;
  otherName?: string;
  unit: string;
  takenAt?: string;
  context?: string | null;
  notes?: string | null;
  saveAnyway?: boolean;
  addAnyway?: boolean;
}

/** PATCH body: only what changed. The type cannot change. */
export interface ReadingPatch {
  value?: string;
  systolic?: string;
  diastolic?: string;
  pulse?: string | null;
  otherName?: string;
  unit?: string;
  takenAt?: string;
  context?: string | null;
  notes?: string | null;
  saveAnyway?: boolean;
  useUnitFromNowOn?: boolean;
}

/** GET /records/summary, the `measurements` row (counts, and the newest one's type and date only). */
export const MeasurementsSummarySchema = z
  .object({
    readings: z.number().int().nonnegative().default(0),
    labResults: z.number().int().nonnegative().default(0),
    latest: z
      .object({ type: z.union([ReadingTypeSchema, z.literal('LAB_RESULT')]), at: z.string(), timeKnown: z.boolean().default(true) })
      .nullable()
      .default(null),
  })
  .default({ readings: 0, labResults: 0, latest: null });
export type MeasurementsSummary = z.infer<typeof MeasurementsSummarySchema>;
