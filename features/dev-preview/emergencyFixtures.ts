// DEV AND TEST ONLY. Synthetic data for the emergency card screens (Plan v2 Phase 9 T13): "Asha Test",
// "Testmed", "Testnut". A fake server that builds the card the way the real one does (api.md, "The emergency
// card"): confirmed data only, a private condition never on it, a hidden id gone, Not sure only when switched
// on, an unanswered allergy question reading "Allergies not recorded". No network, no real person.
import { CourseSchema, type Course } from '../../services/medicines/medicine-types';
import { ConditionRowSchema, type ConditionRow } from '../../services/conditions/conditions-types';
import { ImplantSchema, type Implant } from '../../services/profile/implant-service';
import { ApiError } from '../../services/api/client';
import {
  EmergencyCardSchema,
  type CardAllergy,
  type CardMedicine,
  type CardSettingsPatch,
  type ChecklistKey,
  type EmergencyCard,
} from '../../services/emergency/emergency-card-types';
import type { EmergencyCardApi } from '../../services/emergency/emergency-card-service';
import { createCardSnapshotStore, type CardSnapshotStore, type SnapshotAuth, type SnapshotStorage } from '../../services/emergency/card-snapshot';
import type { CardStoreAuth } from '../../services/emergency/emergency-card-store';
import type { EditSources } from '../emergency/EmergencyCardScreen';

export const CARD_NOW = new Date('2026-12-11T05:50:00.000Z'); // 11:20 on 11 December 2026, India
const STAMP = '2026-12-01T00:00:00.000Z';

// ---- The person's own lists (what Edit Card builds its switches from) ----------------------------------------------

const course = (id: string, nameAsWritten: string, extra: Record<string, unknown> = {}): Course =>
  CourseSchema.parse({ id, kind: 'medicine', nameAsWritten, status: 'ACTIVE', source: 'ADDED_BY_YOU', createdAt: STAMP, updatedAt: STAMP, ...extra });

const sched = (extra: Record<string, unknown>) => ({ version: 1, asNeeded: false, times: [], days: [], startDate: '2026-11-01', timeZone: 'Asia/Kolkata', ...extra });

export const COURSES: Course[] = [
  course('c-a', 'Testmed A', { strength: '500 mg', schedule: sched({ times: ['08:00', '20:00'] }) }),
  course('c-e', 'Testmed E inhaler', { whenNeeded: true, schedule: sched({ asNeeded: true }) }),
  course('c-h', 'Testmed H', { strength: '10 mg', schedule: sched({ times: ['09:00'] }) }),
];

const condition = (id: string, nameAsTyped: string, extra: Record<string, unknown> = {}): ConditionRow =>
  ConditionRowSchema.parse({ id, nameAsTyped, status: 'CURRENT', certainty: 'CONFIRMED', ...extra });

export const CONDITIONS: ConditionRow[] = [
  condition('k-asthma', 'Asthma'),
  condition('k-t2d', 'Type 2 diabetes'),
  condition('k-migraine', 'Migraine', { certainty: 'SUSPECTED' }),
  condition('k-anxiety', 'Anxiety', { isPrivate: true }),
  condition('k-notsure', 'Testflutter', { status: 'NOT_SURE' }),
];

export const IMPLANTS: Implant[] = [
  ImplantSchema.parse({ id: 'i-pace', name: 'Pacemaker', kind: 'PACEMAKER', bodyLocation: 'Left chest', placedYear: 2022, brandModel: 'Medtronic Azure', serialNumber: 'SN-TEST-0001' }),
  ImplantSchema.parse({ id: 'i-knee', name: 'Knee replacement', kind: 'JOINT_REPLACEMENT', bodyLocation: 'Left knee', placedYear: 2018 }),
];

// ---- The person's facts, and how the fake server builds the card ---------------------------------------------------

export interface FakePerson {
  name: string;
  dateOfBirth: string | null;
  age: number | null;
  gender: string | null;
  bloodGroup: { code: string; label: string } | null;
  allergyStatus: 'HAS_ALLERGIES' | 'NONE_KNOWN' | 'NOT_RECORDED';
  allergies: CardAllergy[];
  courses: Course[];
  conditions: ConditionRow[];
  implants: Implant[];
  contact: { name: string | null; relationship: string | null; phone: string | null } | null;
}

export const PENICILLIN: CardAllergy = { id: 'a-pen', name: 'Penicillin', kind: 'ALLERGY', howSure: 'CONFIRMED', severity: 'SEVERE', reactions: ['rash', 'swelling'] };
export const IBUPROFEN: CardAllergy = { id: 'a-ibu', name: 'Ibuprofen', kind: 'SIDE_EFFECT', howSure: 'SUSPECTED', severity: null, reactions: ['stomach upset'] };

export const ASHA: FakePerson = {
  name: 'Asha Test',
  dateOfBirth: '1992-03-12',
  age: 34,
  gender: 'Female',
  bloodGroup: { code: 'B_POS', label: 'B+' },
  allergyStatus: 'HAS_ALLERGIES',
  allergies: [PENICILLIN, IBUPROFEN],
  courses: COURSES,
  conditions: CONDITIONS,
  implants: IMPLANTS,
  contact: { name: 'Ravi Test', relationship: 'Brother', phone: '+919876501234' },
};

/** A new person: nothing added yet, so the checklist is on screen. */
export const NEW_PERSON: FakePerson = {
  ...ASHA,
  gender: null,
  bloodGroup: null,
  allergyStatus: 'NOT_RECORDED',
  allergies: [],
  courses: [COURSES[0] as Course],
  conditions: [],
  implants: [],
  contact: null,
};

/** Little on file: no allergy answer, no conditions, no implants, no contact. */
export const SPARSE_PERSON: FakePerson = { ...ASHA, allergyStatus: 'NOT_RECORDED', allergies: [], courses: [], conditions: [], implants: [], contact: null };

export interface FakeState {
  person: FakePerson;
  settings: EmergencyCard['settings'];
  reviewedAt: string | null;
  review: EmergencyCard['review'] | null;
}

export const DEFAULT_SETTINGS: EmergencyCard['settings'] = { showGender: true, includeNotSureConditions: false, hiddenCourseIds: [], hiddenConditionIds: [], hiddenImplantIds: [] };
const REVIEWED = '2026-12-05T04:00:00.000Z';

export function freshState(person: FakePerson = ASHA, over: Partial<FakeState> = {}): FakeState {
  return { person, settings: { ...DEFAULT_SETTINGS }, reviewedAt: REVIEWED, review: { reviewedAt: REVIEWED, needsReview: false, reason: null }, ...over };
}

function medicineOf(c: Course): CardMedicine {
  const s = c.schedule;
  return {
    id: c.id,
    kind: c.kind,
    nameAsWritten: c.nameAsWritten,
    strength: c.strength,
    form: c.form,
    amountPerDose: c.amountPerDose,
    whenNeeded: c.whenNeeded,
    schedule: s ? { asNeeded: s.asNeeded, times: s.times, days: s.days, intervalDays: s.intervalDays, everyHours: s.everyHours, endDate: s.endDate } : null,
  };
}

/** The card the real server would send for these facts and choices. */
export function buildCard(state: FakeState, generatedAt: Date = CARD_NOW): EmergencyCard {
  const { person, settings } = state;
  const medicines = person.courses.filter((c) => c.status === 'ACTIVE' && !settings.hiddenCourseIds.includes(c.id)).map(medicineOf);
  const conditions = person.conditions
    .filter((c) => !c.isPrivate && !settings.hiddenConditionIds.includes(c.id) && (c.status === 'CURRENT' || (c.status === 'NOT_SURE' && settings.includeNotSureConditions)))
    .map((c) => ({ id: c.id, name: c.nameAsTyped, status: c.status as 'CURRENT' | 'NOT_SURE', certainty: c.certainty, notConfirmed: c.certainty === 'SUSPECTED' }));
  const implants = person.implants
    .filter((i) => !settings.hiddenImplantIds.includes(i.id))
    // The serial number is never on the card.
    .map((i) => ({ id: i.id, name: i.name, kind: i.kind ?? null, bodyLocation: i.bodyLocation ?? null, placedYear: i.placedYear ?? null, placedMonth: i.placedMonth ?? null, brandModel: i.brandModel ?? null }));
  const done: Record<ChecklistKey, boolean> = {
    BLOOD_GROUP: person.bloodGroup !== null,
    ALLERGIES: person.allergies.length > 0 || person.allergyStatus === 'NONE_KNOWN',
    // Hiding a medicine never reopens the checklist.
    MEDICINES: person.courses.some((c) => c.status === 'ACTIVE'),
    EMERGENCY_CONTACT: person.contact !== null,
  };
  const keys: ChecklistKey[] = ['BLOOD_GROUP', 'ALLERGIES', 'MEDICINES', 'EMERGENCY_CONTACT'];
  return EmergencyCardSchema.parse({
    generatedAt: generatedAt.toISOString(),
    person: { name: person.name, dateOfBirth: person.dateOfBirth, age: person.age, gender: settings.showGender ? person.gender : null },
    bloodGroup: person.bloodGroup,
    allergies: {
      status: person.allergies.length > 0 ? 'HAS_ALLERGIES' : person.allergyStatus === 'NONE_KNOWN' ? 'NONE_KNOWN' : 'NOT_RECORDED',
      emptyText: person.allergies.length > 0 ? null : person.allergyStatus === 'NONE_KNOWN' ? 'No known allergies' : 'Allergies not recorded',
      items: person.allergies,
    },
    medicines: { emptyText: medicines.length === 0 ? 'No current medicines recorded.' : null, items: medicines },
    conditions: { emptyText: conditions.length === 0 ? 'No current conditions recorded.' : null, items: conditions },
    implants: { items: implants },
    emergencyContact: person.contact,
    checklist: { needed: keys.some((k) => !done[k]), items: keys.map((key) => ({ key, done: done[key] })) },
    review: state.review ?? { reviewedAt: state.reviewedAt, needsReview: false, reason: null },
    settings,
  });
}

export interface FakeCardApi extends EmergencyCardApi {
  state: FakeState;
  calls: { get: number; saveSettings: CardSettingsPatch[]; markReviewed: number };
}

/** A fake server. `fail` makes every call fail like a dropped connection; `never` never answers. */
export function fakeCardApi(opts: { state?: FakeState; fail?: boolean; never?: boolean; now?: () => Date } = {}): FakeCardApi {
  const state = opts.state ?? freshState();
  const now = opts.now ?? (() => CARD_NOW);
  const calls = { get: 0, saveSettings: [] as CardSettingsPatch[], markReviewed: 0 };
  const gate = async () => {
    if (opts.never) await new Promise(() => {});
    if (opts.fail) throw new ApiError(0, 'NETWORK_ERROR', 'offline');
  };
  const known = (patch: CardSettingsPatch): boolean => {
    const ids = (list?: string[]) => list ?? [];
    return (
      ids(patch.hiddenCourseIds).every((id) => state.person.courses.some((c) => c.id === id)) &&
      ids(patch.hiddenConditionIds).every((id) => state.person.conditions.some((c) => c.id === id)) &&
      ids(patch.hiddenImplantIds).every((id) => state.person.implants.some((i) => i.id === id))
    );
  };
  return {
    state,
    calls,
    async get() {
      calls.get += 1;
      await gate();
      return buildCard(state, now());
    },
    async saveSettings(patch) {
      calls.saveSettings.push(patch);
      await gate();
      // An id that is not the person's is 404, and nothing is stored (rule 4).
      if (!known(patch)) throw new ApiError(404, 'NOT_FOUND', 'Not found');
      state.settings = { ...state.settings, ...patch };
      // Anything on the card changing after the review asks for another one.
      state.review = { reviewedAt: state.reviewedAt, needsReview: true, reason: 'CHANGED' };
      return buildCard(state, now());
    },
    async markReviewed() {
      calls.markReviewed += 1;
      await gate();
      state.reviewedAt = now().toISOString();
      state.review = { reviewedAt: state.reviewedAt, needsReview: false, reason: null };
      return buildCard(state, now());
    },
  };
}

export function fakeEditSources(person: FakePerson = ASHA, opts: { fail?: boolean } = {}): EditSources {
  const answer = <T,>(items: T[]) => async () => {
    if (opts.fail) throw new ApiError(0, 'NETWORK_ERROR', 'offline');
    return items;
  };
  return {
    courses: answer(person.courses.filter((c) => c.status === 'ACTIVE')),
    conditions: answer(person.conditions),
    implants: answer(person.implants),
  };
}

// ---- The phone's copy, in memory ----------------------------------------------------------------------------------

export function memoryStorage(): SnapshotStorage & { entries: Map<string, string> } {
  const entries = new Map<string, string>();
  return {
    entries,
    get: async (k) => entries.get(k) ?? null,
    set: async (k, v) => void entries.set(k, v),
    remove: async (k) => void entries.delete(k),
  };
}

/** A person who can be signed in, signed out, or swapped for someone else, for the store and the phone's copy. */
export function fakeAuth(userId: string | null = 'preview-user'): SnapshotAuth &
  CardStoreAuth & { signIn: (userId: string | null) => void } {
  let current = userId;
  const listeners = new Set<() => void>();
  return {
    getSession: () => (current ? { userId: current } : null),
    subscribe(l) {
      listeners.add(l);
      l();
      return () => listeners.delete(l);
    },
    signIn(next) {
      current = next;
      listeners.forEach((l) => l());
    },
  };
}

export function fakeSnapshot(auth: SnapshotAuth, storage: SnapshotStorage = memoryStorage(), now: () => Date = () => CARD_NOW): CardSnapshotStore {
  return createCardSnapshotStore({ storage, auth, now });
}
