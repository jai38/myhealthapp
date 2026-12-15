// The emergency card as the server assembles it (api.md, "The emergency card", Phase 9 T4). Everything on it
// is confirmed data with the person's Edit Card choices already applied (D14). Nothing here logs: a name, an
// allergy, a medicine, a condition, an implant or a contact never reaches a log (rule 8). No patient id is
// ever sent (rule 3).
import { z } from 'zod';

const AllergySchema = z.object({
  id: z.string(),
  /** As typed. */
  name: z.string(),
  kind: z.enum(['ALLERGY', 'SIDE_EFFECT', 'NOT_SURE']),
  /** null until the person says how sure: never assumed (rule 13). */
  howSure: z.enum(['SUSPECTED', 'CONFIRMED']).nullish().default(null),
  severity: z.enum(['MILD', 'MODERATE', 'SEVERE']).nullish().default(null),
  /** What happened, as typed. */
  reactions: z.array(z.string()).default([]),
});

const CardScheduleSchema = z.object({
  asNeeded: z.boolean().default(false),
  times: z.array(z.string()).default([]),
  days: z.array(z.number().int()).default([]),
  intervalDays: z.number().int().nullish().default(null),
  everyHours: z.object({ hours: z.number().int(), from: z.string(), to: z.string() }).nullish().default(null),
  endDate: z.string().nullish().default(null),
});
export type CardSchedule = z.infer<typeof CardScheduleSchema>;

const MedicineSchema = z.object({
  id: z.string(),
  kind: z.enum(['medicine', 'supplement']).default('medicine'),
  nameAsWritten: z.string(),
  strength: z.string().nullish().default(null),
  form: z.string().nullish().default(null),
  amountPerDose: z.string().nullish().default(null),
  whenNeeded: z.boolean().default(false),
  schedule: CardScheduleSchema.nullish().default(null),
});

const ConditionSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(['CURRENT', 'NOT_SURE']),
  certainty: z.enum(['CONFIRMED', 'SUSPECTED']),
  notConfirmed: z.boolean().default(false),
});

const ImplantSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.string().nullish().default(null),
  bodyLocation: z.string().nullish().default(null),
  placedYear: z.number().int().nullish().default(null),
  placedMonth: z.number().int().nullish().default(null),
  brandModel: z.string().nullish().default(null),
});

export const CHECKLIST_KEYS = ['BLOOD_GROUP', 'ALLERGIES', 'MEDICINES', 'EMERGENCY_CONTACT'] as const;
export type ChecklistKey = (typeof CHECKLIST_KEYS)[number];

export const EmergencyCardSchema = z.object({
  /** ISO 8601 UTC. */
  generatedAt: z.string(),
  person: z.object({
    name: z.string().nullish().default(null),
    dateOfBirth: z.string().nullish().default(null),
    age: z.number().int().nullish().default(null),
    gender: z.string().nullish().default(null),
  }),
  bloodGroup: z.object({ code: z.string(), label: z.string() }).nullish().default(null),
  allergies: z.object({
    status: z.enum(['HAS_ALLERGIES', 'NONE_KNOWN', 'NOT_RECORDED']),
    emptyText: z.string().nullish().default(null),
    items: z.array(AllergySchema).default([]),
  }),
  medicines: z.object({ emptyText: z.string().nullish().default(null), items: z.array(MedicineSchema).default([]) }),
  conditions: z.object({ emptyText: z.string().nullish().default(null), items: z.array(ConditionSchema).default([]) }),
  implants: z.object({ items: z.array(ImplantSchema).default([]) }),
  emergencyContact: z
    .object({ name: z.string().nullish().default(null), relationship: z.string().nullish().default(null), phone: z.string().nullish().default(null) })
    .nullish()
    .default(null),
  checklist: z.object({
    needed: z.boolean(),
    items: z.array(z.object({ key: z.enum(CHECKLIST_KEYS), done: z.boolean() })).default([]),
  }),
  review: z.object({
    reviewedAt: z.string().nullish().default(null),
    needsReview: z.boolean(),
    reason: z.enum(['NEVER_REVIEWED', 'OVER_6_MONTHS', 'CHANGED']).nullish().default(null),
  }),
  /** Phase 10 D15: when the choices last changed (null until the first save): the If-Match of the next PUT. Not part of the review fingerprint. */
  settingsUpdatedAt: z.string().nullish(),
  settings: z.object({
    showGender: z.boolean(),
    includeNotSureConditions: z.boolean(),
    hiddenCourseIds: z.array(z.string()).default([]),
    hiddenConditionIds: z.array(z.string()).default([]),
    hiddenImplantIds: z.array(z.string()).default([]),
  }),
});
export type EmergencyCard = z.infer<typeof EmergencyCardSchema>;
export type CardAllergy = EmergencyCard['allergies']['items'][number];
export type CardMedicine = EmergencyCard['medicines']['items'][number];
export type CardCondition = EmergencyCard['conditions']['items'][number];
export type CardImplant = EmergencyCard['implants']['items'][number];

/** The keys Edit Card may change. A key sent replaces that setting; a key left out stays (api.md). */
export interface CardSettingsPatch {
  showGender?: boolean;
  includeNotSureConditions?: boolean;
  hiddenCourseIds?: string[];
  hiddenConditionIds?: string[];
  hiddenImplantIds?: string[];
}
