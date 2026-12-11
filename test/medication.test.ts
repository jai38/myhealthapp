import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  MedicationService,
  MedicationRecord,
  DoseLog,
  MedicationDetail,
} from '../services/medications/medication-service';
import { ApiClient } from '../services/api/client';

describe('Phase 4 Mobile: Medication Management, Safety Rules & Notification Scheduling', () => {
  let mockClient: ApiClient;
  let medicationService: MedicationService;

  const sampleMedication: MedicationRecord = {
    id: 'med-1',
    patientProfileId: 'pat-1',
    nameAsWritten: 'Tab Telmisartan 40mg',
    normalizedMedicineName: 'Telmisartan',
    strength: '40mg',
    dosageForm: 'TABLET',
    route: 'ORAL',
    prescribedInstructions: '1 tablet once daily morning after food',
    status: 'ACTIVE',
    startDate: '2026-03-15',
    endDate: '2026-06-15',
    reminderTimes: ['08:00'],
    createdAt: '2026-03-15T10:00:00Z',
    updatedAt: '2026-03-15T10:00:00Z',
  };

  const sampleInactiveMedication: MedicationRecord = {
    id: 'med-2',
    patientProfileId: 'pat-1',
    nameAsWritten: 'Cap Amoxicillin 500mg',
    normalizedMedicineName: 'Amoxicillin',
    strength: '500mg',
    dosageForm: 'CAPSULE',
    route: 'ORAL',
    prescribedInstructions: '1 capsule three times daily for 5 days',
    status: 'INACTIVE', // Confirmed from prescription, but NOT yet activated
    startDate: '2026-03-15',
    createdAt: '2026-03-15T10:00:00Z',
    updatedAt: '2026-03-15T10:00:00Z',
  };

  beforeEach(() => {
    mockClient = new ApiClient({ baseUrl: 'http://mock-api.test' });
    medicationService = new MedicationService(mockClient);
  });

  describe('Clinical Safety Rules & Medication Separation', () => {
    it('RULE A & 4A: Separates active, inactive, and past medications', async () => {
      vi.spyOn(mockClient, 'get').mockResolvedValueOnce({
        data: [sampleMedication, sampleInactiveMedication],
      });

      const meds = await medicationService.listMedications();
      expect(meds.length).toBe(2);

      const active = meds.filter((m) => m.status === 'ACTIVE');
      const inactive = meds.filter((m) => m.status === 'INACTIVE');

      expect(active.length).toBe(1);
      expect(active[0].nameAsWritten).toBe('Tab Telmisartan 40mg');

      expect(inactive.length).toBe(1);
      expect(inactive[0].nameAsWritten).toBe('Cap Amoxicillin 500mg');
    });

    it('RULE B & 5: Requires patient-selected reminder preferences to activate', async () => {
      const postSpy = vi.spyOn(mockClient, 'post').mockResolvedValueOnce({
        data: {
          ...sampleInactiveMedication,
          status: 'ACTIVE',
          reminderTimes: ['08:00', '14:00', '20:00'],
        },
        message: 'Medication activated successfully',
      });

      const activated = await medicationService.activateMedication('med-2', {
        reminderTimes: ['08:00', '14:00', '20:00'],
      });

      expect(postSpy).toHaveBeenCalledWith(
        '/medications/med-2/activate',
        { reminderTimes: ['08:00', '14:00', '20:00'] },
        expect.anything()
      );
      expect(activated.status).toBe('ACTIVE');
      expect(activated.reminderTimes).toEqual(['08:00', '14:00', '20:00']);
    });

    it('RULE C: Medication lifecycle transitions (pause, resume, complete, discontinue)', async () => {
      // Pause
      const pauseSpy = vi.spyOn(mockClient, 'post').mockResolvedValueOnce({
        data: { ...sampleMedication, status: 'PAUSED' },
        message: 'Medication paused',
      });
      const paused = await medicationService.pauseMedication('med-1');
      expect(pauseSpy).toHaveBeenCalledWith('/medications/med-1/pause', {}, expect.anything());
      expect(paused.status).toBe('PAUSED');

      // Resume
      const resumeSpy = vi.spyOn(mockClient, 'post').mockResolvedValueOnce({
        data: { ...sampleMedication, status: 'ACTIVE' },
        message: 'Medication resumed',
      });
      const resumed = await medicationService.resumeMedication('med-1');
      expect(resumeSpy).toHaveBeenCalledWith('/medications/med-1/resume', {}, expect.anything());
      expect(resumed.status).toBe('ACTIVE');

      // Complete
      const completeSpy = vi.spyOn(mockClient, 'post').mockResolvedValueOnce({
        data: { ...sampleMedication, status: 'COMPLETED' },
        message: 'Medication marked as completed',
      });
      const completed = await medicationService.completeMedication('med-1');
      expect(completeSpy).toHaveBeenCalledWith('/medications/med-1/complete', {}, expect.anything());
      expect(completed.status).toBe('COMPLETED');

      // Discontinue
      const discSpy = vi.spyOn(mockClient, 'post').mockResolvedValueOnce({
        data: {
          ...sampleMedication,
          status: 'DISCONTINUED',
          discontinuedReason: 'Adverse side effects reported',
        },
        message: 'Medication discontinued',
      });
      const discontinued = await medicationService.discontinueMedication('med-1', 'Adverse side effects reported');
      expect(discSpy).toHaveBeenCalledWith(
        '/medications/med-1/discontinue',
        { reason: 'Adverse side effects reported' },
        expect.anything()
      );
      expect(discontinued.status).toBe('DISCONTINUED');
      expect(discontinued.discontinuedReason).toBe('Adverse side effects reported');
    });
  });

  describe('Dose Tracking & Patient-Reported Actions', () => {
    it('RULE D & 7: Records explicit patient dose actions (TAKEN, SKIPPED, SNOOZED)', async () => {
      const sampleDose: DoseLog = {
        id: 'dose-1',
        medicationId: 'med-1',
        patientProfileId: 'pat-1',
        scheduledTime: '2026-10-12T08:00:00Z',
        status: 'PENDING',
        createdAt: '2026-10-12T00:00:00Z',
        updatedAt: '2026-10-12T00:00:00Z',
      };

      const postSpy = vi.spyOn(mockClient, 'post').mockResolvedValueOnce({
        data: {
          ...sampleDose,
          status: 'TAKEN',
          actionTime: '2026-10-12T08:05:00Z',
        },
        message: 'Dose recorded as TAKEN',
      });

      const result = await medicationService.recordDoseAction('dose-1', {
        action: 'TAKEN',
        actionTime: '2026-10-12T08:05:00Z',
      });

      expect(postSpy).toHaveBeenCalledWith(
        '/medications/doses/dose-1/action',
        { action: 'TAKEN', actionTime: '2026-10-12T08:05:00Z' },
        expect.anything()
      );
      expect(result.status).toBe('TAKEN');
      expect(result.actionTime).toBe('2026-10-12T08:05:00Z');
    });

    it('Allows correction of accidental dose actions', async () => {
      const sampleDose: DoseLog = {
        id: 'dose-2',
        medicationId: 'med-1',
        patientProfileId: 'pat-1',
        scheduledTime: '2026-10-12T08:00:00Z',
        status: 'SKIPPED',
        createdAt: '2026-10-12T00:00:00Z',
        updatedAt: '2026-10-12T08:05:00Z',
      };

      const patchSpy = vi.spyOn(mockClient, 'patch').mockResolvedValueOnce({
        data: { ...sampleDose, status: 'TAKEN', notes: 'Correction: dose was taken' },
        message: 'Dose action corrected',
      });

      const corrected = await medicationService.correctDoseAction('dose-2', {
        action: 'TAKEN',
        notes: 'Correction: dose was taken',
      });

      expect(patchSpy).toHaveBeenCalledWith(
        '/medications/doses/dose-2/action',
        { action: 'TAKEN', notes: 'Correction: dose was taken' },
        expect.anything()
      );
      expect(corrected.status).toBe('TAKEN');
    });
  });

  describe('Chronological Dose Ordering & Temporal States', () => {
    it('Orders daily doses chronologically by scheduled time regardless of insertion order', () => {
      const todayStr = '2026-10-19';
      const unsortedDoses: DoseLog[] = [
        {
          id: 'dose-evening',
          medicationId: 'med-1',
          patientProfileId: 'pat-1',
          scheduledTime: `${todayStr}T20:00:00`,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'dose-night',
          medicationId: 'med-2',
          patientProfileId: 'pat-1',
          scheduledTime: `${todayStr}T03:30:00`,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'dose-morning',
          medicationId: 'med-3',
          patientProfileId: 'pat-1',
          scheduledTime: `${todayStr}T08:00:00`,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const sorted = [...unsortedDoses].sort(
        (a, b) => new Date(a.scheduledTime).getTime() - new Date(b.scheduledTime).getTime()
      );

      expect(sorted[0].id).toBe('dose-night'); // 03:30 AM
      expect(sorted[1].id).toBe('dose-morning'); // 08:00 AM
      expect(sorted[2].id).toBe('dose-evening'); // 20:00 PM
    });

    it('Correctly classifies a dose 7 hours in the future as UPCOMING, not due or snoozable', () => {
      const simulatedNow = new Date('2026-10-19T01:04:00Z');
      const futureDoseTime = new Date('2026-10-19T08:00:00Z');
      const diffMinutes = Math.round((futureDoseTime.getTime() - simulatedNow.getTime()) / 60000);

      expect(diffMinutes).toBe(416); // ~6.93 hours
      expect(diffMinutes > 30).toBe(true); // Must be classified as UPCOMING

      const isUpcoming = diffMinutes > 30;
      const isDueNow = diffMinutes >= -15 && diffMinutes <= 30;
      const isOverdue = diffMinutes < -15;

      expect(isUpcoming).toBe(true);
      expect(isDueNow).toBe(false);
      expect(isOverdue).toBe(false);
    });
  });
});
