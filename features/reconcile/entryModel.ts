// Whether a record has anything to review on S-RX-04, estimated on the phone from what the person
// confirmed (S-RX-03). The server decides the real list (GET /records/:id/reconcile); this only picks
// the button words. A medicine with an unclear field, or one the person couldn't verify, is not counted.
import type { DocumentType, ReadingItem } from '../../services/records/reading-types';

export const RECONCILE_TYPES: readonly DocumentType[] = ['prescription', 'consultation', 'hospitalization'];

export type ReconcileEntry = { kind: 'medicines'; medicines: number } | { kind: 'followups'; medicines: 0 } | null;

const CONFIRMED = new Set(['confirmed', 'edited', 'added_by_you']);

export function eligibleMedicine(i: Pick<ReadingItem, 'kind' | 'state' | 'fields'>): boolean {
  return i.kind === 'medicine' && CONFIRMED.has(i.state) && !i.fields.some((f) => f.unclear || f.source === 'unable');
}

export function reconcileEntry(type: DocumentType | null, items: ReadingItem[]): ReconcileEntry {
  if (!type || !RECONCILE_TYPES.includes(type)) return null;
  const medicines = items.filter(eligibleMedicine).length;
  if (medicines > 0) return { kind: 'medicines', medicines };
  const followups = items.some((i) => (i.kind === 'test' || i.kind === 'followup' || i.kind === 'referral') && CONFIRMED.has(i.state));
  return followups ? { kind: 'followups', medicines: 0 } : null;
}
