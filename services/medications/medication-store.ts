import AsyncStorage from '@react-native-async-storage/async-storage';
import { MedicationRecord, DoseLog, SkipReason, medicationService } from './medication-service';
import { authService } from '../auth/auth-service';
import { currentScopeKey, subscribeScope } from '../profile/scope';
import { openFromStorage, sealForStorage } from '../security/at-rest';
import { doseDisplayStateFor, nextSameMedicineMs } from './dose-model';

export interface AdherenceCounts {
  taken: number;
  skipped: number;
  /** Marked missed by the patient. Never inferred. */
  missed: number;
  /** Unrecorded and past the due window. Not taken, not presumed missed. */
  notConfirmed: number;
  /** Not yet due, due now, or snoozed. */
  upcoming: number;
  total: number;
}

const STORAGE_KEYS = {
  MEDS: '@myhealthapp/persisted_meds',
  DOSES: '@myhealthapp/persisted_doses',
  INITIALIZED: '@myhealthapp/store_initialized_v2',
} as const;

// In-memory fallback for environments without AsyncStorage
const memoryStore = new Map<string, string>();

const safeStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const v = await AsyncStorage.getItem(key);
      if (v !== null && v !== undefined) return v;
    } catch {
      // ignore
    }
    if (typeof localStorage !== 'undefined') {
      try {
        const v = localStorage.getItem(key);
        if (v !== null && v !== undefined) return v;
      } catch {
        // ignore
      }
    }
    return memoryStore.get(key) || null;
  },
  async setItem(key: string, value: string): Promise<void> {
    memoryStore.set(key, value);
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // ignore
    }
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(key, value);
      } catch {
        // ignore
      }
    }
  },
  async removeItem(key: string): Promise<void> {
    memoryStore.delete(key);
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // ignore
    }
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
    }
  },
};

function getStorageKeys(userId: string | null) {
  const suffix = userId ? `_user_${userId}` : '_guest';
  return {
    MEDS: `@myhealthapp/persisted_meds${suffix}`,
    DOSES: `@myhealthapp/persisted_doses${suffix}`,
  };
}

export const INITIAL_PRESCRIBED_MEDS: MedicationRecord[] = [
  {
    id: 'med-metformin-1',
    patientProfileId: 'patient-local',
    nameAsWritten: 'Metformin 500mg',
    normalizedMedicineName: 'Metformin Hydrochloride',
    strength: '500 mg',
    dosageForm: 'Oral Tablet',
    route: 'Oral',
    prescribedInstructions: 'Take 1 tablet every morning with breakfast.',
    status: 'ACTIVE',
    startDate: new Date(Date.now() - 30 * 86400000).toISOString(),
    reminderTimes: ['08:00'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'med-atorvastatin-2',
    patientProfileId: 'patient-local',
    nameAsWritten: 'Atorvastatin 20mg',
    normalizedMedicineName: 'Atorvastatin Calcium',
    strength: '20 mg',
    dosageForm: 'Oral Tablet',
    route: 'Oral',
    prescribedInstructions: 'Take 1 tablet in the afternoon after lunch.',
    status: 'ACTIVE',
    startDate: new Date(Date.now() - 30 * 86400000).toISOString(),
    reminderTimes: ['13:00'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'med-lisinopril-3',
    patientProfileId: 'patient-local',
    nameAsWritten: 'Lisinopril 10mg',
    normalizedMedicineName: 'Lisinopril',
    strength: '10 mg',
    dosageForm: 'Oral Tablet',
    route: 'Oral',
    prescribedInstructions: 'Take 1 tablet in the evening before sleep.',
    status: 'ACTIVE',
    startDate: new Date(Date.now() - 30 * 86400000).toISOString(),
    reminderTimes: ['20:00'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export function toLocalDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function generateWeekDoses(meds: MedicationRecord[]): DoseLog[] {
  return generateUpcomingDoses(meds);
}

/**
 * Generates PENDING dose occurrences for today and the next 6 days only.
 * Past occurrences are never generated: a dose the patient did not record is
 * not a taken dose, and only an explicit TAKEN/SKIPPED action changes status.
 */
export function generateUpcomingDoses(meds: MedicationRecord[]): DoseLog[] {
  const doses: DoseLog[] = [];
  const today = new Date();

  for (let offset = 0; offset <= 6; offset++) {
    const dayDate = new Date(today);
    dayDate.setDate(today.getDate() + offset);
    const dateStr = toLocalDateString(dayDate);

    for (const med of meds) {
      if (med.status !== 'ACTIVE' || !med.reminderTimes) continue;
      for (const timeStr of med.reminderTimes) {
        const timeClean = timeStr.trim();
        const [hh, mm] = timeClean.split(':').map(Number);
        const schedTime = `${dateStr}T${String(hh || 0).padStart(2, '0')}:${String(mm || 0).padStart(2, '0')}:00`;

        doses.push({
          id: `dose-${med.id}-${dateStr}-${timeClean.replace(':', '')}`,
          medicationId: med.id,
          patientProfileId: med.patientProfileId,
          scheduledTime: schedTime,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }
  }

  return doses;
}

/**
 * Detects dose records fabricated by the removed trailing-week backfill.
 * The backfill wrote TAKEN with an `actionTime` of scheduled time + 5 minutes
 * as a zone-less, second-precision string (`YYYY-MM-DDTHH:mm:00`). Real user
 * actions store `new Date().toISOString()` (millisecond precision, trailing Z),
 * so a record only matches when every signature below holds.
 */
export function isFabricatedBackfillDose(dose: DoseLog, now: Date = new Date()): boolean {
  if (dose.status !== 'TAKEN' || !dose.actionTime) return false;
  if (!dose.id.startsWith('dose-')) return false;
  const sched = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):00$/.exec(dose.scheduledTime);
  const action = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):00$/.exec(dose.actionTime);
  if (!sched || !action) return false;
  if (sched[1] !== action[1] || sched[2] !== action[2]) return false;
  if (Number(action[3]) !== (Number(sched[3]) + 5) % 60) return false;
  return sched[1] < toLocalDateString(now);
}

type StoreListener = () => void;

class MedicationStore {
  // The (account, profile) the stored medicines and doses belong to (Phase 12): `userId:profileId`.
  private currentUserId: string | null = currentScopeKey();
  private meds: MedicationRecord[] = [];
  private doses: DoseLog[] = [];
  private initialized = false;
  private listeners = new Set<StoreListener>();

  constructor() {
    this.init();
    // React to sign-ins, sign-outs and a change of the current profile.
    subscribeScope(() => {
      const next = currentScopeKey();
      if (next !== this.currentUserId) {
        void this.switchUser(next);
      }
    });
  }

  async switchUser(newUserId: string | null): Promise<void> {
    this.currentUserId = newUserId;
    this.meds = [];
    this.doses = [];
    this.initialized = false;
    // Tell listeners now, so nothing keeps showing the previous user's records while init() loads.
    this.notify();
    await this.init();
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    const keys = getStorageKeys(this.currentUserId);

    try {
      const rawMeds = await safeStorage.getItem(keys.MEDS);
      const rawDoses = await safeStorage.getItem(keys.DOSES);
      // M6: the cache is sealed on the phone. An old plain copy is read once and saved again sealed (below).
      const openedMeds = rawMeds ? await openFromStorage(rawMeds) : null;
      const openedDoses = rawDoses ? await openFromStorage(rawDoses) : null;
      const storedMeds = openedMeds && openedMeds.kind !== 'unreadable' ? openedMeds.text : null;
      const storedDoses = openedDoses && openedDoses.kind !== 'unreadable' ? openedDoses.text : null;
      const migrate = openedMeds?.kind === 'plain' || openedDoses?.kind === 'plain';

      if (storedMeds && storedDoses) {
        const parsedMeds = JSON.parse(storedMeds);
        const parsedDoses = JSON.parse(storedDoses);
        this.meds = Array.isArray(parsedMeds) ? parsedMeds : [];
        const loadedDoses: DoseLog[] = Array.isArray(parsedDoses) ? parsedDoses : [];
        // Purge past TAKEN records that were synthesized by the old backfill
        this.doses = loadedDoses.filter((d) => !isFabricatedBackfillDose(d));
        if (migrate || this.doses.length !== loadedDoses.length) {
          await this.persist();
        }
      } else {
        // Authenticated users start with a clean slate: NO fake cross-user medications!
        if (this.currentUserId) {
          this.meds = [];
          this.doses = [];
        } else {
          // Unauthenticated demo/guest mode preview
          this.meds = [...INITIAL_PRESCRIBED_MEDS];
          this.doses = generateUpcomingDoses(this.meds);
          await this.persist();
        }
      }
    } catch {
      this.meds = this.currentUserId ? [] : [...INITIAL_PRESCRIBED_MEDS];
      this.doses = this.meds.length > 0 ? generateUpcomingDoses(this.meds) : [];
    } finally {
      this.initialized = true;
      this.notify();
    }
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const l of this.listeners) {
      try {
        l();
      } catch {
        // ignore listener errors
      }
    }
  }

  private async persist(): Promise<void> {
    const keys = getStorageKeys(this.currentUserId);
    try {
      // If the key cannot be used this throws, and nothing is written: never fall back to plain text.
      const sealedMeds = await sealForStorage(JSON.stringify(this.meds));
      const sealedDoses = await sealForStorage(JSON.stringify(this.doses));
      await safeStorage.setItem(keys.MEDS, sealedMeds);
      await safeStorage.setItem(keys.DOSES, sealedDoses);
    } catch {
      // ignore
    }
    this.notify();
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  getMedications(): MedicationRecord[] {
    // Return only active user's actual medications (do NOT fallback to INITIAL_PRESCRIBED_MEDS for real users)
    return this.meds;
  }

  getMedicationById(id: string): MedicationRecord | undefined {
    return this.meds.find((m) => m.id === id);
  }

  getAllDoses(): DoseLog[] {
    return this.doses;
  }

  getDosesForDate(dateString: string): DoseLog[] {
    return this.doses
      .filter((d) => {
        if (d.scheduledTime.startsWith(dateString)) return true;
        try {
          const local = toLocalDateString(new Date(d.scheduledTime));
          return local === dateString;
        } catch {
          return false;
        }
      })
      .sort((a, b) => new Date(a.scheduledTime).getTime() - new Date(b.scheduledTime).getTime());
  }

  getTodayDoses(): DoseLog[] {
    const todayStr = toLocalDateString(new Date());
    return this.getDosesForDate(todayStr);
  }

  /**
   * Optimistically records Taken, Snoozed, Skipped or Missed: only ever from the patient's tap.
   * `options.actionTime` is when a dose was taken (S07: as scheduled or another time; never
   * the future, which the caller and the server both refuse). `options.skipReason` goes with
   * SKIPPED only. MISSED is only the patient's own answer.
   * Signed in, the server save must succeed: on failure the dose is restored and the
   * error is thrown. Signed out, it is kept on the phone only.
   */
  async recordAction(
    doseId: string,
    action: 'TAKEN' | 'SKIPPED' | 'SNOOZED' | 'MISSED',
    snoozeMinutes: number = 15,
    options: { actionTime?: string; skipReason?: SkipReason } = {}
  ): Promise<DoseLog> {
    const targetIdx = this.doses.findIndex((d) => d.id === doseId);
    const nowIso = new Date().toISOString();
    const actionTime = options.actionTime ?? nowIso;
    const skipReason = action === 'SKIPPED' ? options.skipReason : undefined;

    if (targetIdx >= 0) {
      const existing = this.doses[targetIdx];
      const updated: DoseLog = {
        ...existing,
        status: action,
        actionTime: action === 'TAKEN' || action === 'MISSED' ? actionTime : existing.actionTime,
        snoozeMinutes: action === 'SNOOZED' ? snoozeMinutes : existing.snoozeMinutes,
        skipReason: skipReason ?? null,
        updatedAt: nowIso,
      };

      this.doses = [
        ...this.doses.slice(0, targetIdx),
        updated,
        ...this.doses.slice(targetIdx + 1),
      ];

      await this.persist();

      // Signed in: the server must save it. If it does not, put the dose back as it was
      // and tell the caller, so the screen and the next sync agree (nothing looks saved
      // that is not). Signed out (guest demo) the dose is saved on the phone only.
      if (authService.isAuthenticated()) {
        try {
          await medicationService.recordDoseAction(doseId, {
            action,
            ...(action === 'SNOOZED' ? { snoozeMinutes } : {}),
            actionTime,
            ...(skipReason ? { skipReason } : {}),
          });
        } catch (err) {
          const idx = this.doses.findIndex((d) => d.id === doseId);
          if (idx >= 0 && this.doses[idx] === updated) {
            this.doses = [...this.doses.slice(0, idx), existing, ...this.doses.slice(idx + 1)];
            await this.persist();
          }
          throw err;
        }
      }

      return updated;
    }

    throw new Error(`Dose ${doseId} not found`);
  }

  /**
   * Undoes a Taken or Skip the user just recorded (S06's Undo, about 5 s): the dose goes back
   * to PENDING, so Today shows it as Due now (or Not confirmed) again. Never Missed.
   * Signed in, the server must save it (PATCH back to PENDING); on failure the recorded state
   * is restored and the error is thrown. Signed out, it is kept on the phone only.
   */
  async undoAction(doseId: string): Promise<DoseLog> {
    const idx = this.doses.findIndex((d) => d.id === doseId);
    if (idx < 0) throw new Error(`Dose ${doseId} not found`);
    const existing = this.doses[idx];
    const reverted: DoseLog = {
      ...existing,
      status: 'PENDING',
      actionTime: null,
      skipReason: null,
      updatedAt: new Date().toISOString(),
    };
    this.doses = [...this.doses.slice(0, idx), reverted, ...this.doses.slice(idx + 1)];
    await this.persist();

    if (authService.isAuthenticated()) {
      try {
        await medicationService.correctDoseAction(doseId, { action: 'PENDING' });
      } catch (err) {
        const at = this.doses.findIndex((d) => d.id === doseId);
        if (at >= 0 && this.doses[at] === reverted) {
          this.doses = [...this.doses.slice(0, at), existing, ...this.doses.slice(at + 1)];
          await this.persist();
        }
        throw err;
      }
    }
    return reverted;
  }

  /**
   * Honest dose counts for a date (CLAUDE.md rule 15). An unrecorded dose is never
   * counted as missed: it is `upcoming` until its due window ends, then `notConfirmed`.
   * Counts only, no percentage: nothing here is a score. Doses of paused or stopped
   * medicines are left out, as on Today.
   */
  getAdherenceForDate(dateString: string, nowMs: number): AdherenceCounts {
    const counts: AdherenceCounts = {
      taken: 0,
      skipped: 0,
      missed: 0,
      notConfirmed: 0,
      upcoming: 0,
      total: 0,
    };
    for (const dose of this.getDosesForDate(dateString)) {
      const state = doseDisplayStateFor(
        dose,
        nowMs,
        this.getMedicationById(dose.medicationId),
        nextSameMedicineMs(dose, this.doses),
      );
      switch (state.kind) {
        case 'taken':
          counts.taken++;
          break;
        case 'skipped':
          counts.skipped++;
          break;
        case 'missedByUser':
          counts.missed++;
          break;
        case 'notConfirmed':
          counts.notConfirmed++;
          break;
        case 'pausedOrStopped':
          continue;
        default:
          // upcoming, dueNow: still awaiting the patient.
          counts.upcoming++;
      }
      counts.total++;
    }
    return counts;
  }

  /**
   * Synchronizes server-loaded medications into the store.
   */
  async syncFromServer(serverMeds: MedicationRecord[], serverDoses: DoseLog[]): Promise<void> {
    if (serverMeds.length > 0) {
      this.meds = serverMeds;
    }
    if (serverDoses.length > 0) {
      this.doses = serverDoses;
    }
    await this.persist();
  }

  /**
   * Adds a new medication and schedules its doses.
   */
  async addMedication(med: MedicationRecord): Promise<void> {
    this.meds = [med, ...this.meds.filter((m) => m.id !== med.id)];
    const newDoses = generateWeekDoses([med]);
    const existingDoseIds = new Set(this.doses.map((d) => d.id));
    const uniqueNewDoses = newDoses.filter((d) => !existingDoseIds.has(d.id));
    this.doses = [...this.doses, ...uniqueNewDoses];
    await this.persist();
  }

  /**
   * Directly logs an on-demand dose (e.g. for As-Needed / SOS medicines).
   */
  async addDoseLog(dose: DoseLog): Promise<void> {
    this.doses = [dose, ...this.doses.filter((d) => d.id !== dose.id)];
    await this.persist();
  }

  /**
   * Clears the current user's local storage completely.
   */
  /** Removes the saved copy of one (account, profile): access to that profile ended. */
  async clearScope(scopeKey: string): Promise<void> {
    const keys = getStorageKeys(scopeKey);
    await safeStorage.removeItem(keys.MEDS);
    await safeStorage.removeItem(keys.DOSES);
  }

  async clearUserStorage(): Promise<void> {
    const keys = getStorageKeys(this.currentUserId);
    await safeStorage.removeItem(keys.MEDS);
    await safeStorage.removeItem(keys.DOSES);
    this.meds = [];
    this.doses = [];
    this.notify();
  }
}

export const medicationStore = new MedicationStore();
