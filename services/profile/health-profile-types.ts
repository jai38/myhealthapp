// Health profile and allergies (Plan v2 Phase 3). Shapes follow ayoreni-docs docs/contracts/api.md,
// "Health profile and allergies".
//
// Plan v2 Phase 7 (T3): the full PR-02 detail (kind, how sure, several reactions, notes, source,
// the Removed list). Warnings are information only (D8): nothing here says a medicine is safe.
import { z } from 'zod';

export const BLOOD_GROUPS = ['A_POS', 'A_NEG', 'B_POS', 'B_NEG', 'AB_POS', 'AB_NEG', 'O_POS', 'O_NEG'] as const;
export const BloodGroupSchema = z.enum([...BLOOD_GROUPS, 'UNKNOWN']);
export type BloodGroup = z.infer<typeof BloodGroupSchema>;

export const AllergyStatusSchema = z.enum(['HAS_ALLERGIES', 'NONE_KNOWN', 'NOT_SURE']);
export type AllergyStatus = z.infer<typeof AllergyStatusSchema>;

export const SeveritySchema = z.enum(['MILD', 'MODERATE', 'SEVERE', 'NOT_SURE']);
export type Severity = z.infer<typeof SeveritySchema>;

export const AllergenCategorySchema = z.enum(['MEDICINE', 'FOOD', 'ENVIRONMENT']);
export type AllergenCategory = z.infer<typeof AllergenCategorySchema>;

export const HeightUnitSchema = z.enum(['cm', 'in']);
export const WeightUnitSchema = z.enum(['kg', 'lb']);
export type HeightUnit = z.infer<typeof HeightUnitSchema>;
export type WeightUnit = z.infer<typeof WeightUnitSchema>;

/** The S04 items the S05 card can open on its own. */
export const PROFILE_ITEMS = ['height', 'weight', 'bloodGroup', 'allergies'] as const;
export type ProfileItem = (typeof PROFILE_ITEMS)[number];

export const AllergyKindSchema = z.enum(['ALLERGY', 'SIDE_EFFECT', 'NOT_SURE']);
export type AllergyKind = z.infer<typeof AllergyKindSchema>;

/** Suspected or Confirmed, as the person said. Never merged with the kind, and never assumed Confirmed. */
export const AllergyCertaintySchema = z.enum(['SUSPECTED', 'CONFIRMED']);
export type AllergyCertainty = z.infer<typeof AllergyCertaintySchema>;

export const WhatWasDoneSchema = z.enum(['STOPPED_IT', 'TREATED_BY_DOCTOR', 'HOSPITAL_VISIT', 'NOTHING', 'OTHER']);
export type WhatWasDone = z.infer<typeof WhatWasDoneSchema>;

export const RemovalReasonSchema = z.enum(['ADDED_BY_MISTAKE', 'RULED_OUT', 'OTHER']);
export type RemovalReason = z.infer<typeof RemovalReasonSchema>;

/** One reaction under an entry. `when` is a year (and maybe a month) the person gave: never guessed. */
export const ReactionSchema = z.object({
  id: z.string(),
  whatHappened: z.string().nullish(),
  severity: SeveritySchema.nullish(),
  when: z.object({ year: z.number().int(), month: z.number().int().nullish() }).nullish(),
  whatWasDone: z.string().nullish().transform((v) => (v && WhatWasDoneSchema.safeParse(v).success ? (v as WhatWasDone) : null)),
  whatWasDoneNote: z.string().nullish(),
  createdAt: z.string().optional(),
});
export type Reaction = z.infer<typeof ReactionSchema>;

export const AllergySchema = z.object({
  id: z.string(),
  /** Exactly what the person typed. Never replaced by the matched name. */
  allergenAsTyped: z.string(),
  /** Set only when the person picked a suggestion. */
  matchedName: z.string().nullish(),
  category: AllergenCategorySchema.nullish(),
  /** The older single reaction and severity (S04). New entries use `reactions`. */
  reaction: z.string().nullish(),
  severity: SeveritySchema.nullish(),
  kind: AllergyKindSchema.default('NOT_SURE'),
  certainty: AllergyCertaintySchema.default('SUSPECTED'),
  /** False until the person says how sure: the list then offers "Add how sure". */
  howSureAnswered: z.boolean().default(false),
  notes: z.string().nullish(),
  source: z.enum(['ADDED_BY_YOU', 'DOCUMENT']).default('ADDED_BY_YOU'),
  sourceRecordId: z.string().nullish(),
  editedFromDocument: z.boolean().default(false),
  mostSevere: SeveritySchema.nullish(),
  reactions: z.array(ReactionSchema).default([]),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
type AllergyParsed = z.output<typeof AllergySchema>;
type Defaulted = 'kind' | 'certainty' | 'howSureAnswered' | 'source' | 'editedFromDocument' | 'reactions';
/**
 * An entry as the server sends it. The PR-02 detail fields are filled in by parsing; they are optional
 * in the type so an entry built by hand (a fixture, or an older S04 save) still fits. Read them with
 * the accessors in features/profile/allergyModel.ts, which apply the same defaults.
 */
export type Allergy = Omit<AllergyParsed, Defaulted> & Partial<Pick<AllergyParsed, Defaulted>>;

/** GET /patient/allergies/:id: the entry, its history (action codes and times only) and the medicines with that name. */
export const AllergyDetailSchema = AllergySchema.extend({
  history: z.array(z.object({ action: z.string(), at: z.string() })).default([]),
  medicines: z.array(z.object({ courseId: z.string(), nameAsWritten: z.string(), status: z.string() })).default([]),
});
export type AllergyDetail = Allergy & Pick<z.output<typeof AllergyDetailSchema>, 'history' | 'medicines'>;

/** GET /patient/allergies/removed. */
export const RemovedAllergySchema = AllergySchema.extend({
  removedAt: z.string(),
  removalReason: RemovalReasonSchema.nullish().catch(null),
});
export type RemovedAllergy = Allergy & Pick<z.output<typeof RemovedAllergySchema>, 'removedAt' | 'removalReason'>;

export const CompletenessSchema = z.object({
  done: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  // Unknown keys from a newer server are kept out rather than breaking the screen.
  missing: z.array(z.string()).transform((keys) => keys.filter((k): k is ProfileItem => (PROFILE_ITEMS as readonly string[]).includes(k))),
});
export type Completeness = z.infer<typeof CompletenessSchema>;

/** D13: the one history line, "Last changed 3 Dec · was 167 cm". Null when the field never changed from a value. */
export const ProfileChangeSchema = z.object({
  changedAt: z.string(),
  previousSource: z.string().nullish(),
  previous: z.object({ value: z.union([z.number(), z.string()]), unit: z.string().nullish() }),
});
export type ProfileChange = z.infer<typeof ProfileChangeSchema>;

export const HealthProfileSchema = z.object({
  heightCm: z.number().nullable(),
  heightUnit: HeightUnitSchema.nullable(),
  /** The height in `heightUnit`, as the server shows it back (at most one decimal place). */
  heightValue: z.number().nullish(),
  /** Legacy and unused (Phase 9 D12): the app reads `weightValue` and `weightUnit`, as typed. */
  weightKg: z.number().nullish(),
  /** 'kg' or 'lb' for the person's own readings; a doctor's note keeps its own wording. */
  weightUnit: z.string().nullable(),
  /** The latest weight reading, as typed and in its own unit (HM-01 §11.2). */
  weightValue: z.number().nullish(),
  weightTakenAt: z.string().nullish(),
  weightReadingId: z.string().nullish(),
  weightSource: z.enum(['USER', 'DOCTOR_NOTE']).nullish(),
  weightRecordedBy: z.string().nullish(),
  changes: z
    .object({ height: ProfileChangeSchema.nullish(), bloodGroup: ProfileChangeSchema.nullish() })
    .nullish(),
  bloodGroup: BloodGroupSchema.nullable(),
  allergyStatus: AllergyStatusSchema.nullable(),
  allergies: z.array(AllergySchema),
  completeness: CompletenessSchema,
  /** Phase 10 D15: the last change to the profile (null until the first save): the If-Match of the next PUT. */
  updatedAt: z.string().nullish(),
});
export type HealthProfile = Omit<z.output<typeof HealthProfileSchema>, 'allergies'> & { allergies: Allergy[] };

/**
 * PUT body: a field left out stays as it is; null clears it. Height and weight go as the person
 * typed them, in their unit: the server converts exactly and stores centimetres and kilograms.
 */
export interface HealthProfilePatch {
  height?: { value: number; unit: HeightUnit } | null;
  weight?: { value: number; unit: WeightUnit } | null;
  bloodGroup?: BloodGroup | null;
  allergyStatus?: AllergyStatus | null;
}

/** A reaction as sent: `when` only when the person gave a year (a month needs a year). */
export interface ReactionInput {
  whatHappened?: string | null;
  severity?: Severity | null;
  when?: { year: number; month?: number | null } | null;
  whatWasDone?: WhatWasDone | null;
  whatWasDoneNote?: string | null;
}

export interface AllergyInput {
  allergenAsTyped: string;
  /** On PATCH, null clears the field. */
  matchedName?: string | null;
  category?: AllergenCategory | null;
  reaction?: string | null;
  severity?: Severity | null;
  kind?: AllergyKind;
  certainty?: AllergyCertainty;
  notes?: string | null;
  /** POST only. */
  reactions?: ReactionInput[];
  /** POST only: add the reactions to the entry with the same name instead of failing with ALLERGY_ALREADY_LISTED. */
  mergeIntoExisting?: boolean;
}

export interface AllergenSuggestion {
  name: string;
  category: AllergenCategory;
}

/** What the server's name check returns for a medicine name. Information only; the server decides what matches. */
export const AllergyMatchSchema = z.object({
  allergyId: z.string(),
  allergenAsTyped: z.string(),
  kind: AllergyKindSchema,
  certainty: AllergyCertaintySchema,
  howSureAnswered: z.boolean().default(true),
  mostSevere: z.enum(['MILD', 'MODERATE', 'SEVERE', 'NOT_SURE']).nullable().default(null),
});
export const AllergyMatchesSchema = z.object({ matches: z.array(AllergyMatchSchema) });
export type AllergyMatch = z.output<typeof AllergyMatchSchema>;
