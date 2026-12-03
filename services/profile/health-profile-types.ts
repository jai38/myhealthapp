// Health profile and allergies (Phase 6 tasks 5 and 6). Draft shapes from backend issue #14;
// the backend finalises them in ayoreni-docs docs/contracts/api.md.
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
  weightKg: z.number().nullable(),
  weightUnit: WeightUnitSchema.nullable(),
  bloodGroup: BloodGroupSchema.nullable(),
  allergyStatus: AllergyStatusSchema.nullable(),
  allergies: z.array(AllergySchema),
  completeness: CompletenessSchema,
});
export type HealthProfile = z.infer<typeof HealthProfileSchema>;

/** PUT body: a field left out stays as it is; null clears it. */
export type HealthProfilePatch = Partial<
  Pick<HealthProfile, 'heightCm' | 'heightUnit' | 'weightKg' | 'weightUnit' | 'bloodGroup' | 'allergyStatus'>
>;

export interface AllergyInput {
  allergenAsTyped: string;
  matchedName?: string;
  category?: AllergenCategory;
  reaction?: string;
  severity?: Severity;
}

export const SuggestionSchema = z.object({ name: z.string(), category: AllergenCategorySchema });
export type AllergenSuggestion = z.infer<typeof SuggestionSchema>;
