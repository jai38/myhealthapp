// Plan v2 Phase 9 T9: Health Details (weight is a reading, history lines) and Implants (taken-out date, suggestions).
// AT-PR3-01, 02, 09 and 10, the D13 history lines, D16 suggestions (nothing is added without a tap, where in the
// body and the date are never prefilled), and the removal date rules. Synthetic data only; no network.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { createHealthProfileStore, type HealthProfileApi } from '../../services/profile/health-profile-service';
import { createImplantStore, type ImplantApi, type ImplantList, type ImplantSuggestions } from '../../services/profile/implant-service';
import type { HealthProfile } from '../../services/profile/health-profile-types';
import { HealthDetailsScreen } from '../../features/profile/HealthDetails';
import { ImplantsScreen } from '../../features/profile/Implants';
import { validateRemoval, removedWhen, draftFromSuggestion } from '../../features/profile/profileModel';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);

const PROFILE: HealthProfile = {
  heightCm: 162, heightUnit: 'cm', heightValue: 162,
  weightKg: null, weightUnit: 'kg', weightValue: 72.4, weightTakenAt: '2026-12-03T02:00:00.000Z', weightReadingId: 'wt-1', weightSource: 'USER', weightRecordedBy: null,
  bloodGroup: 'B_POS', allergyStatus: null, allergies: [],
  completeness: { done: 7, total: 8, missing: ['allergies'] },
  changes: { height: { changedAt: '2026-10-14T08:00:00.000Z', previous: { value: 160, unit: 'cm' } }, bloodGroup: null },
} as HealthProfile;

const emptyList: ImplantList = { implants: [], removed: [] };
const IMPLANT = {
  id: 'imp-1', name: 'Pacemaker', kind: 'PACEMAKER' as const, bodyLocation: 'Left chest', placedYear: 2021, placedMonth: 3,
  hospital: null, brandModel: null, serialNumber: null, notes: null, removalReason: null, removedAt: null, removedYear: null, removedMonth: null, source: 'USER',
};
const SUGGESTION = {
  itemId: 'item-1', wording: 'Pacemaker (Testmed A)', dismissedAt: null,
  record: { id: 'rec-1', title: 'Discharge summary', documentDate: '2026-10-09', hospital: 'Testclinic' },
  procedures: [{ name: 'Pacemaker insertion', date: '2026-09-30' }],
};

function profileStore(p: HealthProfile) {
  const api = { get: vi.fn(async () => p), save: vi.fn(async () => p) };
  return createHealthProfileStore(api as unknown as HealthProfileApi);
}

function implantApi(start: ImplantList, suggestions: ImplantSuggestions = { count: 0, suggestions: [], dismissedCount: 0, dismissed: [] }) {
  let list = start;
  let sug = suggestions;
  const api = {
    list: vi.fn(async () => list),
    add: vi.fn(async () => IMPLANT),
    update: vi.fn(async () => IMPLANT),
    remove: vi.fn(async (_id: string, _reason: string | null, _when?: unknown) => {
      const gone = list.implants.find((i) => i.id === _id)!;
      list = { implants: list.implants.filter((i) => i.id !== _id), removed: [gone, ...list.removed] };
    }),
    restore: vi.fn(async () => IMPLANT),
    suggestions: vi.fn(async () => sug),
    addSuggestion: vi.fn(async (_itemId: string, input: Record<string, unknown>) => {
      const made = { ...IMPLANT, id: 'imp-s', ...input };
      list = { ...list, implants: [...list.implants, made as typeof IMPLANT] };
      sug = { ...sug, count: 0, suggestions: [] };
      return made;
    }),
    dismissSuggestion: vi.fn(async (itemId: string) => {
      sug = { count: 0, suggestions: [], dismissedCount: 1, dismissed: [{ ...SUGGESTION, itemId, dismissedAt: '2026-12-10T00:00:00.000Z' }] };
      return { itemId, dismissed: true };
    }),
    restoreSuggestion: vi.fn(async (itemId: string) => {
      sug = { count: 1, suggestions: [SUGGESTION], dismissedCount: 0, dismissed: [] };
      return { itemId, dismissed: false };
    }),
  };
  return { api, store: createImplantStore(api as unknown as ImplantApi) };
}

async function openDetails(p: HealthProfile = PROFILE) {
  const onOpenWeight = vi.fn();
  const onAddWeight = vi.fn();
  const i = implantApi(emptyList);
  await render(<HealthDetailsScreen onBack={vi.fn()} onOpenImplants={vi.fn()} onOpenWeight={onOpenWeight} onAddWeight={onAddWeight} profileStore={profileStore(p)} implants={i.store} />);
  await screen.findByTestId('health-details-rows');
  return { onOpenWeight, onAddWeight };
}

afterEach(() => {
  cleanup();
});

describe('Health Details: weight is a reading (D12)', () => {
  it('AT-PR3-01: the row shows the latest reading as typed, its source line, and Update opens Add Reading', async () => {
    const { onAddWeight } = await openDetails();
    expect(id('health-weight-value')).toHaveTextContent('72.4 kg');
    expect(id('health-weight-source')).toHaveTextContent(/Latest reading/);
    await fireEvent.press(id('health-weight-update'));
    expect(onAddWeight).toHaveBeenCalledTimes(1);
  });

  it('AT-PR3-02: no weight reading shows "Not added · Add" and opens Add Reading; there is no weight field', async () => {
    const { onAddWeight } = await openDetails({ ...PROFILE, weightValue: null, weightUnit: null, weightTakenAt: null, weightReadingId: null, weightSource: null });
    expect(id('health-weight-value')).toHaveTextContent('Not added');
    expect(id('health-weight-add')).toHaveTextContent('Add');
    expect(maybe('weight-value')).toBeNull();
    await fireEvent.press(id('health-weight'));
    expect(onAddWeight).toHaveBeenCalledTimes(1);
  });

  it('AT-PR3-09: the weight row opens the weight history', async () => {
    const { onOpenWeight } = await openDetails();
    await fireEvent.press(id('health-weight'));
    expect(onOpenWeight).toHaveBeenCalledTimes(1);
  });

  it('AT-PR3-10: a reading from an earlier year shows the year', async () => {
    await openDetails({ ...PROFILE, weightTakenAt: '2025-03-04T02:00:00.000Z' });
    expect(id('health-weight-source')).toHaveTextContent(/2025/);
  });

  it('a doctor-recorded weight says who recorded it', async () => {
    await openDetails({ ...PROFILE, weightSource: 'DOCTOR_NOTE', weightRecordedBy: 'Dr. Meera Iyer' });
    expect(id('health-weight-source')).toHaveTextContent(/Dr\. Meera Iyer/);
  });
});

describe('Health Details: height and blood group history (D13)', () => {
  it('the height sheet shows "Last changed … · was 160 cm"', async () => {
    await openDetails();
    await fireEvent.press(id('health-height'));
    expect(await screen.findByTestId('height-history')).toHaveTextContent(/was 160 cm/);
  });

  it('a field that never changed shows no history line', async () => {
    await openDetails();
    await fireEvent.press(id('health-blood'));
    await screen.findByTestId('blood-sheet');
    expect(maybe('blood-history')).toBeNull();
  });
});

describe('Implants: taken-out date (D16)', () => {
  const now = new Date(2026, 11, 11);
  it('a month needs a year; not in the future; not before it was placed', () => {
    expect(validateRemoval('', 5, {}, now).month).toBeTruthy();
    expect(validateRemoval('2027', null, {}, now).year).toBeTruthy();
    expect(validateRemoval('2026', 12, {}, new Date(2026, 5, 1)).month).toBeTruthy();
    expect(validateRemoval('2020', null, { year: 2021 }, now).year).toBeTruthy();
    expect(validateRemoval('2021', 2, { year: 2021, month: 3 }, now).month).toBeTruthy();
    expect(validateRemoval('2023', 4, { year: 2021, month: 3 }, now)).toEqual({});
    expect(validateRemoval('', null, {}, now)).toEqual({});
  });

  it('the date is optional and a month never goes without a year', () => {
    expect(removedWhen('', null)).toBeNull();
    expect(removedWhen('', 5)).toBeNull();
    expect(removedWhen('2024', 6)).toEqual({ year: 2024, month: 6 });
  });

  it('Taken out with a year sends it; a bad date is refused before anything is sent', async () => {
    const { api, store } = implantApi({ implants: [IMPLANT], removed: [] });
    await render(<ImplantsScreen onBack={vi.fn()} store={store} now={() => new Date(2026, 11, 11)} />);
    await fireEvent.press(await screen.findByTestId('implant-imp-1'));
    await fireEvent.press(await screen.findByTestId('implant-remove'));
    await fireEvent.press(await screen.findByTestId('implant-reason-TAKEN_OUT'));
    await fireEvent.changeText(id('implant-out-year'), '2019');
    await fireEvent.press(id('implant-remove-sheet-confirm'));
    expect(api.remove).not.toHaveBeenCalled();
    await fireEvent.changeText(id('implant-out-year'), '2024');
    await fireEvent.press(id('implant-remove-sheet-confirm'));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('imp-1', 'TAKEN_OUT', { year: 2024, month: null }));
  });
});

describe('Implants: suggestions from checked hospital records (D16)', () => {
  const withSuggestion = (): ImplantSuggestions => ({ count: 1, suggestions: [SUGGESTION], dismissedCount: 0, dismissed: [] });

  it('the list offers a review card; reading suggestions adds nothing', async () => {
    const { api, store } = implantApi(emptyList, withSuggestion());
    await render(<ImplantsScreen onBack={vi.fn()} store={store} />);
    expect(await screen.findByTestId('implants-suggest')).toBeTruthy();
    expect(api.add).not.toHaveBeenCalled();
    expect(api.addSuggestion).not.toHaveBeenCalled();
  });

  it('Add opens the form with the wording as the name; where in the body and the date are never prefilled', () => {
    const d = draftFromSuggestion('Pacemaker (Testmed A)');
    expect(d.name).toBe('Pacemaker (Testmed A)');
    expect(d.bodyLocation).toBe('');
    expect(d.year).toBe('');
    expect(d.month).toBeNull();
  });

  it('Dismiss and Restore call the routes and change nothing else', async () => {
    const { api, store } = implantApi(emptyList, withSuggestion());
    await render(<ImplantsScreen onBack={vi.fn()} store={store} />);
    await fireEvent.press(await screen.findByTestId('implants-suggest-review'));
    expect(await screen.findByTestId('implant-suggestion-item-1-wording')).toHaveTextContent('Pacemaker (Testmed A)');
    await fireEvent.press(id('implant-suggestion-item-1-dismiss'));
    await waitFor(() => expect(api.dismissSuggestion).toHaveBeenCalledWith('item-1'));
    await fireEvent.press(await screen.findByTestId('implant-dismissed-toggle'));
    await fireEvent.press(await screen.findByTestId('implant-suggestion-item-1-restore'));
    await waitFor(() => expect(api.restoreSuggestion).toHaveBeenCalledWith('item-1'));
    expect(api.add).not.toHaveBeenCalled();
    expect(api.addSuggestion).not.toHaveBeenCalled();
  });
});
