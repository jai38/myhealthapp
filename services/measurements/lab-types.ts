// Lab results (Plan v2 Phase 9 T10). Shapes follow ayoreni-docs docs/contracts/api.md, "Readings, lab
// results and units": `GET /measurements/lab`, join and separate. Every value is the lab's own, as printed:
// the app never converts, compares, judges or charts it (D3, D10). Only checked result items are sent.
import { z } from 'zod';

export const LabResultSchema = z.object({
  itemId: z.string().min(1),
  recordId: z.string().min(1),
  recordTitle: z.string().default(''),
  testName: z.string(),
  value: z.string(),
  unit: z.string().nullish(),
  referenceRange: z.string().nullish(),
  flag: z.string().nullish(),
  panel: z.string().nullish(),
  labName: z.string().nullish(),
  /** The checked date: 'YYYY-MM-DD', 'YYYY-MM' or 'YYYY'. A partial date stays partial. Null: not known. */
  date: z.string().nullish(),
});
export type LabResult = z.infer<typeof LabResultSchema>;

export const LabTestSchema = z.object({
  groupKey: z.string().min(1),
  name: z.string(),
  panel: z.string().nullish(),
  latest: LabResultSchema,
  results: z.array(LabResultSchema),
  count: z.number().int().nonnegative(),
  members: z
    .array(z.object({ testKey: z.string(), printedNames: z.array(z.string()), count: z.number().int().nonnegative() }))
    .default([]),
});
export type LabTest = z.infer<typeof LabTestSchema>;

export const LabListSchema = z.object({ tests: z.array(LabTestSchema), count: z.number().int().nonnegative() });
export type LabList = z.infer<typeof LabListSchema>;
