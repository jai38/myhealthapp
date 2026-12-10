// Allergen suggestions for S04, searched on the phone (Phase 3: no server lookup). The names and
// types are the same as the backend's reviewed short list (a clinician reviews it later), so a
// picked name is always one the server accepts as `matchedName`. The typed text can always be
// saved as typed, and is kept apart from any matched name (rule 12).
import type { AllergenSuggestion } from '../../services/profile/health-profile-types';

export const ALLERGEN_LIST: readonly AllergenSuggestion[] = [
  { name: 'Penicillin', category: 'MEDICINE' },
  { name: 'Amoxicillin', category: 'MEDICINE' },
  { name: 'Cephalosporins', category: 'MEDICINE' },
  { name: 'Sulfa drugs', category: 'MEDICINE' },
  { name: 'Aspirin', category: 'MEDICINE' },
  { name: 'Ibuprofen', category: 'MEDICINE' },
  { name: 'Diclofenac', category: 'MEDICINE' },
  { name: 'Codeine', category: 'MEDICINE' },
  { name: 'Local anaesthetics', category: 'MEDICINE' },
  { name: 'Iodine contrast', category: 'MEDICINE' },
  { name: 'Peanuts', category: 'FOOD' },
  { name: 'Tree nuts', category: 'FOOD' },
  { name: 'Milk', category: 'FOOD' },
  { name: 'Eggs', category: 'FOOD' },
  { name: 'Wheat (gluten)', category: 'FOOD' },
  { name: 'Soy', category: 'FOOD' },
  { name: 'Fish', category: 'FOOD' },
  { name: 'Shellfish', category: 'FOOD' },
  { name: 'Sesame', category: 'FOOD' },
  { name: 'Dust mites', category: 'ENVIRONMENT' },
  { name: 'Pollen', category: 'ENVIRONMENT' },
  { name: 'Mould', category: 'ENVIRONMENT' },
  { name: 'Pet dander', category: 'ENVIRONMENT' },
  { name: 'Insect stings', category: 'ENVIRONMENT' },
  { name: 'Latex', category: 'ENVIRONMENT' },
];

/** Prefix matches first, then matches anywhere in the name; at most `limit`. Empty typing gives none. */
export function suggestAllergens(query: string, limit = 10): AllergenSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const starts = ALLERGEN_LIST.filter((a) => a.name.toLowerCase().startsWith(q));
  const inside = ALLERGEN_LIST.filter((a) => !a.name.toLowerCase().startsWith(q) && a.name.toLowerCase().includes(q));
  return [...starts, ...inside].slice(0, limit).map((a) => ({ ...a }));
}
