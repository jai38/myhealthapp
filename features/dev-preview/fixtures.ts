// DEV ONLY. Synthetic fixtures for the screen preview. Everything here is invented:
// medicines are called "Testmed ...", the user is "Asha Test", the email is on the
// reserved .invalid domain. None of it is, or was derived from, real patient data.
import type { HealthRecord } from '../../services/records/health-records-service';
import { RECORDS } from './recordsFixtures';
import type { DoseLog, MedicationRecord } from '../../services/medications/medication-service';
import type { UserSession } from '../../services/auth/auth-service';
import type { HealthProfile } from '../../services/profile/health-profile-types';
import type { EmergencyContact } from '../../services/profile/emergency-contact-service';
import type { ImplantList } from '../../services/profile/implant-service';
import { FAKE_NOW_ISO } from './medicinesFake';
import type { PreviewScreen } from './previewGuard';
import type { PreviewDoseDraft, PreviewSeam } from './previewSeam';

/** The frozen clock: Friday 6 November 2026, 10:30 local time. */
export const FROZEN_NOW = { year: 2026, month: 11, day: 6, hour: 10, minute: 30 } as const;

/** Epoch ms of the frozen moment, read in the browser's own time zone. */
export function frozenNowMs(): number {
  const n = FROZEN_NOW;
  return new Date(n.year, n.month - 1, n.day, n.hour, n.minute, 0, 0).getTime();
}

const PATIENT = 'preview-patient';
const STAMP = '2026-11-01T00:00:00.000Z';

export const PREVIEW_SESSION: UserSession = {
  userId: 'preview-user',
  email: 'asha.test@example.invalid',
  fullName: 'Asha Test',
  patientProfileId: PATIENT,
  accessToken: 'preview-not-a-real-token',
  expiresAt: 4_102_444_800, // year 2100: this session never needs a refresh
};

// ---- Dates ---------------------------------------------------------------------------------

/** YYYY-MM-DD for the frozen day plus an offset, with no time-zone arithmetic. */
function dayString(offset: number): string {
  const n = FROZEN_NOW;
  return new Date(Date.UTC(n.year, n.month - 1, n.day + offset)).toISOString().slice(0, 10);
}

/** A zone-less local timestamp, the same shape the app's own store writes. */
function localAt(offset: number, hhmm: string): string {
  return `${dayString(offset)}T${hhmm}:00`;
}

// ---- Medicines -----------------------------------------------------------------------------

function medicine(
  id: string,
  nameAsWritten: string,
  strength: string,
  status: MedicationRecord['status'],
  reminderTimes: string[],
  instructions: string,
): MedicationRecord {
  return {
    id,
    patientProfileId: PATIENT,
    nameAsWritten,
    normalizedMedicineName: null,
    strength,
    dosageForm: 'Oral Tablet',
    route: 'Oral',
    prescribedInstructions: instructions,
    status,
    startDate: STAMP,
    endDate: null,
    reminderTimes: status === 'ACTIVE' ? reminderTimes : null,
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

const A = medicine('tm-a', 'Testmed A 500 mg', '500 mg', 'ACTIVE', ['08:00', '20:00'], 'Take 1 tablet twice a day.');
const B = medicine('tm-b', 'Testmed B 20 mg', '20 mg', 'ACTIVE', ['10:00'], 'Take 1 tablet in the morning.');
const C = medicine('tm-c', 'Testmed C 10 mg', '10 mg', 'ACTIVE', ['13:00'], 'Take 1 tablet after lunch.');
const D = medicine('tm-d', 'Testmed D 5 mg', '5 mg', 'ACTIVE', ['09:45', '21:30'], 'Take 1 tablet twice a day.');
const E = medicine('tm-e', 'Testmed E 40 mg', '40 mg', 'ACTIVE', ['10:00'], 'Take 1 tablet with water.');
const F = medicine('tm-f', 'Testmed F 250 mg', '250 mg', 'ACTIVE', ['10:15'], 'Take 1 tablet with food.');
// Prescribed but not started: a historical or unconfirmed prescription (CLAUDE.md rule 11).
const P1 = medicine('tm-p1', 'Samplecillin 250 mg', '250 mg', 'INACTIVE', [], 'Course ended; kept as a record.');
const P2 = medicine('tm-p2', 'Demopril 5 mg', '5 mg', 'INACTIVE', [], 'Prescribed; not started.');

const SIX_ACTIVE = [A, B, C, D, E, F];
const ALL_MEDICINES = [...SIX_ACTIVE, P1, P2];

// ---- Doses ---------------------------------------------------------------------------------

type Mark = 'pending' | 'taken' | 'skipped';

function dose(med: MedicationRecord, offset: number, hhmm: string, mark: Mark): DoseLog {
  const actionTime =
    mark === 'taken'
      ? // Recorded five minutes after the scheduled time.
        new Date(new Date(localAt(offset, hhmm)).getTime() + 5 * 60_000).toISOString()
      : null;
  return {
    id: `preview-dose-${med.id}-${dayString(offset)}-${hhmm.replace(':', '')}`,
    medicationId: med.id,
    patientProfileId: PATIENT,
    scheduledTime: localAt(offset, hhmm),
    status: mark === 'taken' ? 'TAKEN' : mark === 'skipped' ? 'SKIPPED' : 'PENDING',
    actionTime,
    snoozeMinutes: null,
    createdAt: STAMP,
    updatedAt: actionTime ?? STAMP,
  };
}

/** Pending doses for each active medicine on the days after the frozen day. */
function comingDays(meds: MedicationRecord[], from = 1, to = 6): DoseLog[] {
  const out: DoseLog[] = [];
  for (let offset = from; offset <= to; offset++) {
    for (const m of meds) for (const time of m.reminderTimes ?? []) out.push(dose(m, offset, time, 'pending'));
  }
  return out;
}

/** Recorded doses on the days before the frozen day. Nothing here is invented as "missed". */
function recentDays(meds: MedicationRecord[]): DoseLog[] {
  const out: DoseLog[] = [];
  for (const offset of [-3, -2, -1]) {
    for (const m of meds) for (const time of m.reminderTimes ?? []) out.push(dose(m, offset, time, 'taken'));
  }
  return out;
}

// One due now, one taken, two later (10:30 is the frozen time).
const DUE_NOW_TODAY: DoseLog[] = [
  dose(A, 0, '08:00', 'taken'),
  dose(B, 0, '10:00', 'pending'),
  dose(C, 0, '13:00', 'pending'),
  dose(A, 0, '20:00', 'pending'),
];

// Three due now, two earlier doses nobody recorded ("Not confirmed"), one taken, three later.
const MANY_DUE_TODAY: DoseLog[] = [
  dose(A, 0, '06:30', 'pending'),
  dose(B, 0, '07:00', 'pending'),
  dose(C, 0, '08:00', 'taken'),
  dose(D, 0, '09:45', 'pending'),
  dose(E, 0, '10:00', 'pending'),
  dose(F, 0, '10:15', 'pending'),
  dose(A, 0, '13:00', 'pending'),
  dose(B, 0, '20:00', 'pending'),
  dose(D, 0, '21:30', 'pending'),
];

// S06 default: one taken, one nobody recorded ("Not confirmed"), one due now, two later.
const RETURNING_TODAY: DoseLog[] = [
  dose(A, 0, '08:00', 'pending'),
  dose(D, 0, '09:00', 'taken'),
  dose(B, 0, '10:00', 'pending'),
  dose(C, 0, '13:00', 'pending'),
  dose(A, 0, '20:00', 'pending'),
];

// Everything scheduled today is recorded.
const ALL_DONE_TODAY: DoseLog[] = [
  dose(A, 0, '07:00', 'taken'),
  dose(B, 0, '08:00', 'taken'),
  dose(C, 0, '09:30', 'skipped'),
];

// ---- Scenarios -----------------------------------------------------------------------------

export interface PreviewScenario {
  /** What the fake `/medications` returns. */
  medications: MedicationRecord[];
  /** What the fake `/medications/doses` returns. */
  doses: DoseLog[];
  /** What the fake `GET /records` (the full list, newest first) returns: Records home and Documents. */
  records: HealthRecord[];
  /** True: the fake backend answers every request with a server error. */
  apiFails: boolean;
  /** True: the connectivity context says offline. */
  offline: boolean;
  /** True: an upload is already running when Today opens. */
  uploading: boolean;
  /** True: the fake backend never answers, so the screen stays loading. */
  loading: boolean;
  /** S07: a dose action never answers (saving) or fails (save failed with Retry). */
  actionHangs: boolean;
  actionFails: boolean;
  /** What the fake `/patient/health-profile` returns (synthetic: Asha Test). */
  healthProfile: HealthProfile;
  /** What the fake `/patient/emergency-contact` returns: null when none is saved. */
  emergencyContact: EmergencyContact | null;
  /** What the fake `/patient/implants` returns. */
  implants: ImplantList;
  /** S07: open the Dose update sheet for this dose with this answer chosen. */
  doseUpdate: PreviewSeam['doseUpdate'];
  getStarted?: boolean;
  /** What the fake `GET /records?pending=true` returns: Records to Review on Today (S06 v1.1). */
  reviewRecords: HealthRecord[];
  /** The conditions counts in the fake `GET /records/summary` (Plan v2 Phase 9 T7). Counts only, never a name. */
  conditionsSummary: { current: number; notSure: number; past: number; toReview: number };
  /** The readings counts in the fake `GET /records/summary` (T9): counts, latest type and date, never a value. */
  measurementsSummary: { readings: number; labResults: number; latest: { type: string; at: string; timeKnown: boolean } | null };
}

/** A phone account past S03 (4 of 8 done) that has also entered a height: 5 of 8. */
const PROFILE_FIVE_OF_EIGHT: HealthProfile = {
  heightCm: 162,
  heightUnit: 'cm',
  heightValue: 162,
  weightKg: null,
  weightUnit: null,
  weightValue: null,
  bloodGroup: null,
  allergyStatus: null,
  allergies: [],
  completeness: { done: 5, total: 8, missing: ['weight', 'bloodGroup', 'allergies'] },
};
const PROFILE_COMPLETE: HealthProfile = {
  ...PROFILE_FIVE_OF_EIGHT,
  weightKg: 58,
  weightUnit: 'kg',
  weightValue: 58,
  bloodGroup: 'B_POS',
  allergyStatus: 'NONE_KNOWN',
  completeness: { done: 8, total: 8, missing: [] },
};

/** A saved profile with allergies, for the Profile tab (synthetic: Asha Test, "Testnut"). */
const PROFILE_WITH_ALLERGIES: HealthProfile = {
  ...PROFILE_COMPLETE,
  allergyStatus: 'HAS_ALLERGIES',
  allergies: [
    { id: 'alg-1', allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE', reaction: 'Rash', severity: 'MODERATE' },
    { id: 'alg-2', allergenAsTyped: 'Testnut', matchedName: null, category: null, reaction: null, severity: 'SEVERE' },
  ],
};
const CONTACT: EmergencyContact = { name: 'Ravi Test', relationship: 'Brother', phone: '+919876540000', updatedAt: STAMP };

/** Two saved records that still need checking (synthetic). */
const REVIEW_RECORDS: HealthRecord[] = [
  { ...RECORDS[0]!, id: 'preview-review-1', saved: true, verificationStatus: 'unverified', typeConfirmed: true, documentType: 'prescription' },
  { ...RECORDS[1]!, id: 'preview-review-2', saved: true, verificationStatus: 'partially_verified', typeConfirmed: true, documentType: 'laboratory_report' },
];

const BASE: PreviewScenario = {
  emergencyContact: null,
  implants: { implants: [], removed: [] },
  healthProfile: PROFILE_FIVE_OF_EIGHT,
  medications: [],
  doses: [],
  records: [],
  apiFails: false,
  offline: false,
  uploading: false,
  loading: false,
  actionHangs: false,
  actionFails: false,
  doseUpdate: null,
  reviewRecords: [],
  conditionsSummary: { current: 0, notSure: 0, past: 0, toReview: 0 },
  measurementsSummary: { readings: 0, labResults: 0, latest: null },
};

/** The Not confirmed dose in the returning day: Testmed A 500 mg at 08:00. */
export const PREVIEW_NOT_CONFIRMED_DOSE = `tm-a-${dayString(0)}-0800`;

function sheet(draft: Partial<PreviewDoseDraft>): PreviewSeam['doseUpdate'] {
  return { doseId: PREVIEW_NOT_CONFIRMED_DOSE, draft };
}

function withDoses(today: DoseLog[]): Partial<PreviewScenario> {
  return { medications: SIX_ACTIVE, doses: [...today, ...comingDays(SIX_ACTIVE)] };
}

/** The synthetic world for one screen state. Unknown states fall back to the default one. */
export function previewScenario(screen: PreviewScreen, state: string): PreviewScenario {
  if (screen === 'today') {
    switch (state) {
      case 'returning':
      case 'afterTaken':
      case 'scheduleBack':
        return { ...BASE, ...withDoses(RETURNING_TODAY) };
      case 'toReview':
        return { ...BASE, ...withDoses(RETURNING_TODAY), reviewRecords: REVIEW_RECORDS.slice(0, 2) };
      case 'toReview-one':
        return { ...BASE, ...withDoses(RETURNING_TODAY), reviewRecords: REVIEW_RECORDS.slice(0, 1) };
      case 'toReview-offline':
        return { ...BASE, ...withDoses(RETURNING_TODAY), reviewRecords: REVIEW_RECORDS.slice(0, 2), offline: true };
      case 'getStarted':
        return { ...BASE, getStarted: true };
      case 'toReview-newUser':
        return { ...BASE, reviewRecords: REVIEW_RECORDS.slice(0, 1) };
      case 'uploading':
        return { ...BASE, ...withDoses(RETURNING_TODAY), uploading: true };
      case 'loading':
        return { ...BASE, loading: true };
      case 'update-ask':
        return { ...BASE, ...withDoses(RETURNING_TODAY), doseUpdate: sheet({}) };
      case 'update-taken':
        return { ...BASE, ...withDoses(RETURNING_TODAY), doseUpdate: sheet({ choice: 'took', when: 'scheduled' }) };
      case 'update-other':
        return {
          ...BASE,
          ...withDoses(RETURNING_TODAY),
          // Never later than the frozen "now": a browser in another zone would otherwise open the wheel in the future.
          doseUpdate: sheet({
            choice: 'took',
            when: 'other',
            otherTime: new Date(Math.min(new Date(localAt(0, '09:15')).getTime(), Date.parse(FAKE_NOW_ISO))),
          }),
        };
      case 'update-skipped':
        return { ...BASE, ...withDoses(RETURNING_TODAY), doseUpdate: sheet({ choice: 'skipped', reason: 'FELT_UNWELL' }) };
      case 'update-missed':
        return { ...BASE, ...withDoses(RETURNING_TODAY), doseUpdate: sheet({ choice: 'missed' }) };
      case 'update-saving':
        return { ...BASE, ...withDoses(RETURNING_TODAY), actionHangs: true, doseUpdate: sheet({ choice: 'missed' }) };
      case 'update-failed':
        return { ...BASE, ...withDoses(RETURNING_TODAY), actionFails: true, doseUpdate: sheet({ choice: 'missed' }) };
      case 'update-offline':
        return { ...BASE, ...withDoses(RETURNING_TODAY), offline: true, doseUpdate: sheet({ choice: 'took' }) };
      case 'nothingDue':
        return { ...BASE, ...withDoses([]) };
      case 'dueNow':
        return { ...BASE, ...withDoses(DUE_NOW_TODAY) };
      case 'manyDue':
        return { ...BASE, ...withDoses(MANY_DUE_TODAY) };
      case 'allDone':
        return { ...BASE, ...withDoses(ALL_DONE_TODAY) };
      case 'allDone-uploading':
        return { ...BASE, ...withDoses(ALL_DONE_TODAY), uploading: true };
      case 'error':
        return { ...BASE, apiFails: true };
      case 'offline':
      case 'offline-queued':
        return { ...BASE, ...withDoses(DUE_NOW_TODAY), offline: true };
      case 'refused':
        return { ...BASE, ...withDoses(RETURNING_TODAY) };
      case 'newUserComplete':
        return { ...BASE, healthProfile: PROFILE_COMPLETE };
      case 'newUser':
      default:
        return BASE;
    }
  }
  if (screen === 'medicines') {
    // The Medications tab reads /courses through the fake medicines API (MedicinesPreview.tsx).
    // This scenario only drives the shell around it: the offline banner.
    return { ...BASE, offline: state === 'offline' };
  }
  if (screen === 'profile') {
    const full = { ...BASE, healthProfile: PROFILE_WITH_ALLERGIES, emergencyContact: CONTACT };
    switch (state) {
      case 'missing':
        // S04 skipped: plain "not added" words, no card, no dots (PR-01 v1.2).
        return { ...BASE, healthProfile: { ...PROFILE_FIVE_OF_EIGHT, heightCm: null, heightUnit: null, heightValue: null } };
      case 'unanswered':
        return { ...BASE, healthProfile: { ...PROFILE_COMPLETE, allergyStatus: null }, emergencyContact: CONTACT };
      case 'noneKnown':
        return { ...full, healthProfile: PROFILE_COMPLETE };
      case 'loading':
        return { ...BASE, loading: true };
      case 'loadFailed':
        return { ...BASE, apiFails: true };
      case 'offline':
        return { ...BASE, apiFails: true, offline: true };
      case 'signedIn':
      default:
        return full;
    }
  }
  if (screen === 'records') {
    // R-00 Records home: the list of records feeds the Documents count and Recently added.
    switch (state) {
      case 'firstTime':
        return { ...BASE, records: [] };
      case 'loading':
        return { ...BASE, loading: true };
      case 'loadFailed':
        return { ...BASE, apiFails: true };
      case 'offline':
        // Offline with the records already loaded: the banner and the counts kept from this phone.
        return { ...BASE, offline: true, records: RECORDS, conditionsSummary: { current: 2, notSure: 1, past: 2, toReview: 2 } };
      case 'offlineEmpty':
        return { ...BASE, offline: true, apiFails: true };
      case 'homeNoReview':
        return { ...BASE, records: RECORDS, conditionsSummary: { current: 3, notSure: 0, past: 2, toReview: 0 } };
      default:
        return { ...BASE, records: RECORDS, conditionsSummary: { current: 2, notSure: 1, past: 2, toReview: 2 } };
    }
  }
  return { ...BASE, medications: ALL_MEDICINES, doses: [...DUE_NOW_TODAY] };
}
