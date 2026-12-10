// Health profile and allergies (Plan v2 Phase 3). Shapes follow ayoreni-docs docs/contracts/api.md,
// "Health profile and allergies".
//
// Allergies are stored only. Nothing in the app reads them for a warning, block or highlight
// until Phase 16 (06 brief, hard rule 4).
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

export const AllergySchema = z.object({
  id: z.string(),
  /** Exactly what the person typed. Never replaced by the matched name. */
  allergenAsTyped: z.string(),
  /** Set only when the person picked a suggestion. */
  matchedName: z.string().nullish(),
  category: AllergenCategorySchema.nullish(),
  reaction: z.string().nullish(),
  severity: SeveritySchema.nullish(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export type Allergy = z.infer<typeof AllergySchema>;

export const CompletenessSchema = z.object({
  done: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  // Unknown keys from a newer server are kept out rather than breaking the screen.
  missing: z.array(z.string()).transform((keys) => keys.filter((k): k is ProfileItem => (PROFILE_ITEMS as readonly string[]).includes(k))),
});
export type Completeness = z.infer<typeof CompletenessSchema>;

export const HealthProfileSchema = z.object({
  heightCm: z.number().nullable(),
  heightUnit: HeightUnitSchema.nullable(),
  /** The height in `heightUnit`, as the server shows it back (at most one decimal place). */
  heightValue: z.number().nullish(),
  weightKg: z.number().nullable(),
  weightUnit: WeightUnitSchema.nullable(),
  weightValue: z.number().nullish(),
  bloodGroup: BloodGroupSchema.nullable(),
  allergyStatus: AllergyStatusSchema.nullable(),
  allergies: z.array(AllergySchema),
  completeness: CompletenessSchema,
});
export type HealthProfile = z.infer<typeof HealthProfileSchema>;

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

export interface AllergyInput {
  allergenAsTyped: string;
  /** On PATCH, null clears the field. */
  matchedName?: string | null;
  category?: AllergenCategory | null;
  reaction?: string | null;
  severity?: Severity | null;
}

export interface AllergenSuggestion {
  name: string;
  category: AllergenCategory;
}
