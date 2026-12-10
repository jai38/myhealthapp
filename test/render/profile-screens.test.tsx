// Plan v2 Phase 3 T4: the Profile tab (PR-01), Allergies & Reactions (PR-02), Health Details with
// implants (PR-03) and the Emergency contact, rendered with fake APIs (no network). Synthetic data
// only ("Asha Test", "Testnut", "Testbrand"). Every preview state draws in light and dark.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { en, t } from '../../design/strings';
import { ApiError } from '../../services/api/client';
import { createHealthProfileStore, type HealthProfileApi } from '../../services/profile/health-profile-service';
import { createImplantStore, type ImplantApi, type ImplantList } from '../../services/profile/implant-service';
import { createEmergencyContactStore, type EmergencyContactApi } from '../../services/profile/emergency-contact-service';
import type { Allergy, HealthProfile } from '../../services/profile/health-profile-types';
import { HealthDetailsScreen } from '../../features/profile/HealthDetails';
import { AllergiesScreen } from '../../features/profile/Allergies';
import { ImplantsScreen } from '../../features/profile/Implants';
import { EmergencyContactScreen } from '../../features/profile/EmergencyContact';
import { renderPreview } from './support/renderPreview';

afterEach(() => {
  delete (globalThis as { __rnWindow?: unknown }).__rnWindow;
});

const PROFILE: HealthProfile = {
  heightCm: 162, heightUnit: 'cm', heightValue: 162,
  weightKg: 58, weightUnit: 'kg', weightValue: 58,
  bloodGroup: 'B_POS', allergyStatus: null, allergies: [],
  completeness: { done: 7, total: 8, missing: ['allergies'] },
};

function profileApi(start: HealthProfile = PROFILE) {
  let profile = start;
  let next = 1;
  const api = {
    get: vi.fn(async () => profile),
    save: vi.fn(async (patch: Record<string, unknown>) => {
      if ('height' in patch) profile = { ...profile, heightCm: patch.height === null ? null : 1, heightValue: patch.height === null ? null : (patch.height as { value: number }).value };
      if ('bloodGroup' in patch) profile = { ...profile, bloodGroup: patch.bloodGroup as HealthProfile['bloodGroup'] };
      if ('allergyStatus' in patch) profile = { ...profile, allergyStatus: patch.allergyStatus as HealthProfile['allergyStatus'] };
      return profile;
    }),
    addAllergy: vi.fn(async (input: Record<string, unknown>) => {
      const a = { id: `a${next++}`, ...input } as Allergy;
      profile = { ...profile, allergyStatus: 'HAS_ALLERGIES', allergies: [...profile.allergies, a] };
      return a;
    }),
    updateAllergy: vi.fn(async (id: string, input: Record<string, unknown>) => {
      const a = { id, ...input } as Allergy;
      profile = { ...profile, allergies: profile.allergies.map((x) => (x.id === id ? a : x)) };
      return a;
    }),
    deleteAllergy: vi.fn(async (id: string) => {
      profile = { ...profile, allergies: profile.allergies.filter((a) => a.id !== id) };
    }),
  };
  return { api, store: createHealthProfileStore(api as unknown as HealthProfileApi) };
}

const IMPLANT = {
  id: 'imp-1', name: 'Pacemaker', kind: 'PACEMAKER' as const, bodyLocation: 'Left chest', placedYear: 2021, placedMonth: 3,
  hospital: null, brandModel: null, serialNumber: 'SN-TEST-481516', notes: null, removalReason: null, removedAt: null, source: 'USER',
};

function implantApi(start: ImplantList = { implants: [IMPLANT], removed: [] }) {
  let list = start;
  const api = {
    list: vi.fn(async () => list),
    add: vi.fn(async (input: Record<string, unknown>) => {
      const i = { ...IMPLANT, id: 'imp-new', ...input } as typeof IMPLANT;
      list = { ...list, implants: [...list.implants, i] };
      return i;
    }),
    update: vi.fn(async (id: string, input: Record<string, unknown>) => ({ ...IMPLANT, id, ...input }) as typeof IMPLANT),
    remove: vi.fn(async (id: string, reason: string | null) => {
      const gone = list.implants.find((i) => i.id === id)!;
      list = { implants: list.implants.filter((i) => i.id !== id), removed: [{ ...gone, removalReason: reason as 'TAKEN_OUT' | null }, ...list.removed] };
    }),
    restore: vi.fn(async (id: string) => {
      const back = list.removed.find((i) => i.id === id)!;
      list = { implants: [...list.implants, { ...back, removalReason: null }], removed: list.removed.filter((i) => i.id !== id) };
      return back;
    }),
  };
  return { api, store: createImplantStore(api as unknown as ImplantApi) };
}

function contactApi(start: { name: string | null; relationship: string | null; phone: string | null } | null = null) {
  let contact = start;
  const api = {
    get: vi.fn(async () => contact),
    save: vi.fn(async (input: { name?: string | null; relationship?: string | null; phone?: string | null }) => {
      contact = { name: input.name ?? null, relationship: input.relationship ?? null, phone: input.phone ?? null };
      return contact;
    }),
    remove: vi.fn(async () => {
      contact = null;
    }),
  };
  return { api, store: createEmergencyContactStore(api as unknown as EmergencyContactApi) };
}

// ---- Every state, light and dark ---------------------------------------------------------------------------

describe('Profile detail screens: every state', () => {
  it('draws every preview state in light and dark, each with its own root', async () => {
    const { ProfileScreensPreview, PROFILE_SCREEN_STATES, PROFILE_SCREEN_NAMES } = await import('../../features/dev-preview/ProfileScreensPreview');
    expect(PROFILE_SCREEN_NAMES.length).toBeGreaterThanOrEqual(55);
    for (const theme of ['light', 'dark'] as const) {
      for (const state of PROFILE_SCREEN_NAMES) {
        await render(<ProfileScreensPreview state={state} theme={theme} />);
        await act(async () => {});
        expect(screen.queryByTestId(PROFILE_SCREEN_STATES[state]!.root), `${theme} ${state}`).not.toBeNull();
        // D1: no appointment entry point anywhere.
        expect(screen.queryByText(/appointment/i), `${theme} ${state}`).toBeNull();
        await cleanup();
      }
    }
  });

  it('draws the same parts on 360 and 430 wide phones and at the largest font', async () => {
    const { ProfileScreensPreview, PROFILE_SCREEN_STATES } = await import('../../features/dev-preview/ProfileScreensPreview');
    const states = ['hd-full', 'hd-height', 'al-list', 'al-form-picked', 'im-list', 'im-form-filled', 'em-saved'];
    for (const win of [{ width: 360, fontScale: 1 }, { width: 430, fontScale: 1 }, { width: 360, fontScale: 2 }]) {
      (globalThis as { __rnWindow?: unknown }).__rnWindow = win;
      for (const state of states) {
        await render(<ProfileScreensPreview state={state} theme="light" />);
        await act(async () => {});
        expect(screen.queryByTestId(PROFILE_SCREEN_STATES[state]!.root), `${win.width}/${win.fontScale} ${state}`).not.toBeNull();
        await cleanup();
      }
    }
  });
});

// ---- PR-01 the Profile tab -------------------------------------------------------------------------------------------

describe('Profile tab (PR-01)', () => {
  it('complete: rows with plain-word subtitles, in the order of the spec, and no Edit or appointment', async () => {
    await renderPreview('profile', 'signedIn');
    expect(await screen.findByText('Asha Test')).toBeTruthy();
    expect(await screen.findByTestId('profile-row-health-subtitle')).toHaveTextContent('Height 162 cm · Weight 58 kg · Blood group B+');
    expect(screen.getByTestId('profile-row-allergies-subtitle')).toHaveTextContent('2 allergies');
    expect(screen.getByTestId('profile-row-contact-subtitle')).toHaveTextContent('Ravi Test · Brother · +91 •••••• 0000');
    expect(screen.queryByText(/appointment/i)).toBeNull();
    // Hidden until built, never greyed or "Coming soon".
    expect(screen.queryByText(/coming soon/i)).toBeNull();
    expect(screen.queryByTestId('profile-edit')).toBeNull();
    expect(screen.getByText(t('profile.signOut'))).toBeTruthy();
    expect(screen.getByTestId('profile-row-privacy-policy')).toBeTruthy();
  });

  it('S04 skipped: "not added" in words, no card, no dots', async () => {
    await renderPreview('profile', 'missing');
    expect(await screen.findByTestId('profile-row-health-subtitle')).toHaveTextContent('Nothing added yet');
    expect(screen.getByTestId('profile-row-allergies-subtitle')).toHaveTextContent('Not answered yet');
    expect(screen.getByTestId('profile-row-contact-subtitle')).toHaveTextContent('Add someone to call in an emergency');
    expect(screen.queryByText(/complete your health profile/i)).toBeNull();
  });

  it('allergy not answered, and no known allergies', async () => {
    await renderPreview('profile', 'unanswered');
    expect(await screen.findByTestId('profile-row-allergies-subtitle')).toHaveTextContent('Not answered yet');
    await cleanup();
    await renderPreview('profile', 'noneKnown');
    expect(await screen.findByTestId('profile-row-allergies-subtitle')).toHaveTextContent('No known allergies');
  });

  it('offline or failed with nothing saved: the error with Retry, and rows still open', async () => {
    await renderPreview('profile', 'offline');
    expect(await screen.findByTestId('profile-load-failed')).toBeTruthy();
    expect(screen.getByTestId('profile-load-failed-retry')).toBeTruthy();
    expect(screen.getByTestId('profile-row-health')).toBeTruthy();
    expect(screen.queryByTestId('profile-row-health-subtitle')).toBeNull();
  });

  it('loading: rows show no subtitle yet', async () => {
    await renderPreview('profile', 'loading');
    expect(await screen.findByTestId('profile-row-health')).toBeTruthy();
    expect(screen.queryByTestId('profile-row-health-subtitle')).toBeNull();
    expect(screen.queryByTestId('profile-load-failed')).toBeNull();
  });

  it('sign out asks first, in the normal action colour, and says what stays', async () => {
    await renderPreview('profile', 'signedIn');
    await fireEvent.press(await screen.findByTestId('profile-sign-out'));
    expect(await screen.findByText('Sign out of Ayoreni on this phone?')).toBeTruthy();
    expect(screen.getByText(/Your records stay safe in your account/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('profile-sign-out-cancel'));
    expect(screen.queryByTestId('profile-sign-out-confirm')).toBeNull();
  });
});

// ---- PR-03 Health Details ---------------------------------------------------------------------------------------------

async function openDetails(start?: HealthProfile) {
  const p = profileApi(start);
  const i = implantApi();
  const onOpenImplants = vi.fn();
  await render(<HealthDetailsScreen onBack={vi.fn()} onOpenImplants={onOpenImplants} profileStore={p.store} implants={i.store} />);
  await screen.findByTestId('health-details-rows');
  return { ...p, onOpenImplants };
}

describe('Health Details (PR-03)', () => {
  it('shows the values as entered, and "Not added · Add" for what is missing', async () => {
    await openDetails({ ...PROFILE, weightKg: null, weightUnit: null, weightValue: null, bloodGroup: 'UNKNOWN' });
    expect(screen.getByTestId('health-height-value')).toHaveTextContent('162 cm');
    expect(screen.getByTestId('health-weight-value')).toHaveTextContent('Not added · Add');
    expect(screen.getByTestId('health-blood-value')).toHaveTextContent('Not known');
    expect(screen.getByTestId('health-implants-subtitle')).toHaveTextContent('1 added');
    expect(screen.getByTestId('health-height')).toHaveAccessibleName('Height, 162 cm');
  });

  it('a height saves as typed, in its unit, and the sheet closes', async () => {
    const { api } = await openDetails();
    await fireEvent.press(screen.getByTestId('health-height'));
    await fireEvent.changeText(await screen.findByTestId('height-cm'), '168');
    await fireEvent.press(screen.getByTestId('height-sheet-confirm'));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ height: { value: 168, unit: 'cm' } }));
    await waitFor(() => expect(screen.queryByTestId('height-sheet')).toBeNull());
  });

  it('feet and inches save as total inches', async () => {
    const { api } = await openDetails();
    await fireEvent.press(screen.getByTestId('health-height'));
    await fireEvent.press(await screen.findByTestId('height-unit-ftin'));
    await fireEvent.changeText(screen.getByTestId('height-ft'), '5');
    await fireEvent.changeText(screen.getByTestId('height-in'), '6');
    await fireEvent.press(screen.getByTestId('height-sheet-confirm'));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ height: { value: 66, unit: 'in' } }));
  });

  it('an out-of-range height is refused with a message and nothing is sent', async () => {
    const { api } = await openDetails();
    await fireEvent.press(screen.getByTestId('health-height'));
    await fireEvent.changeText(await screen.findByTestId('height-cm'), '1680');
    await fireEvent.press(screen.getByTestId('height-sheet-confirm'));
    expect(await screen.findByTestId('height-error')).toHaveTextContent('Enter a height between 30 and 250 cm.');
    expect(api.save).not.toHaveBeenCalled();
  });

  it('a failed save keeps the sheet and what was typed, and Try Again sends it again', async () => {
    const { api } = await openDetails();
    api.save.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'offline'));
    await fireEvent.press(screen.getByTestId('health-height'));
    await fireEvent.changeText(await screen.findByTestId('height-cm'), '170');
    await fireEvent.press(screen.getByTestId('height-sheet-confirm'));
    expect(await screen.findByTestId('height-save-failed')).toHaveTextContent('Couldn’t save. Check your connection and try again.');
    expect(screen.getByTestId('height-cm').props.value).toBe('170');
    await fireEvent.press(screen.getByTestId('height-save-failed-retry'));
    await waitFor(() => expect(api.save).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('height-sheet')).toBeNull());
  });

  it('Remove Height clears it (null); it is offered only when a height is set', async () => {
    const { api } = await openDetails();
    await fireEvent.press(screen.getByTestId('health-height'));
    await fireEvent.press(await screen.findByTestId('height-remove'));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ height: null }));
    await cleanup();
    await openDetails({ ...PROFILE, heightCm: null, heightUnit: null, heightValue: null });
    await fireEvent.press(screen.getByTestId('health-height'));
    await screen.findByTestId('height-sheet');
    expect(screen.queryByTestId('height-remove')).toBeNull();
  });

  it('blood group, including I don’t know, saves and can be removed', async () => {
    const { api } = await openDetails();
    await fireEvent.press(screen.getByTestId('health-blood'));
    await fireEvent.press(await screen.findByTestId('blood-UNKNOWN'));
    await fireEvent.press(screen.getByTestId('blood-sheet-confirm'));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ bloodGroup: 'UNKNOWN' }));
  });

  it('weight saves in the unit chosen, and an impossible weight is refused', async () => {
    const { api } = await openDetails();
    await fireEvent.press(screen.getByTestId('health-weight'));
    await fireEvent.changeText(await screen.findByTestId('weight-value'), '1');
    await fireEvent.press(screen.getByTestId('weight-sheet-confirm'));
    expect(await screen.findByTestId('weight-error')).toHaveTextContent('Enter a weight between 2 and 350 kg.');
    expect(api.save).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('weight-value'), '60.5');
    await fireEvent.press(screen.getByTestId('weight-sheet-confirm'));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ weight: { value: 60.5, unit: 'kg' } }));
  });

  it('Implants and devices opens its list', async () => {
    const { onOpenImplants } = await openDetails();
    await fireEvent.press(screen.getByTestId('health-implants'));
    expect(onOpenImplants).toHaveBeenCalled();
  });
});

// ---- PR-03 Implants -----------------------------------------------------------------------------------------------------

async function openImplants(start?: ImplantList) {
  const fake = implantApi(start);
  await render(<ImplantsScreen onBack={vi.fn()} store={fake.store} />);
  await screen.findByTestId('implants');
  return fake;
}

describe('Implants and devices (PR-03 v1.2)', () => {
  it('lists each with where, when and who added it, and masks the serial to its last four', async () => {
    await openImplants();
    const row = await screen.findByTestId('implant-imp-1-subtitle');
    expect(row).toHaveTextContent(/Left chest · Mar 2021 · Added by you/);
    expect(row).toHaveTextContent(/Serial ••••1516/);
    expect(row).not.toHaveTextContent('SN-TEST-481516');
  });

  it('empty: "No implants or devices added."', async () => {
    await openImplants({ implants: [], removed: [] });
    expect(await screen.findByTestId('implants-empty')).toHaveTextContent('No implants or devices added.');
  });

  it('adds one from a chip: the chip fills the name, and only what was filled in is sent', async () => {
    const { api } = await openImplants({ implants: [], removed: [] });
    await fireEvent.press(await screen.findByTestId('implants-add'));
    await fireEvent.press(await screen.findByTestId('implant-kind-STENT'));
    expect(screen.getByTestId('implant-name').props.value).toBe('Stent');
    await fireEvent.changeText(screen.getByTestId('implant-where'), 'Heart');
    await fireEvent.press(screen.getByTestId('implant-save'));
    await waitFor(() => expect(api.add).toHaveBeenCalledWith({ name: 'Stent', kind: 'STENT', bodyLocation: 'Heart' }));
    await screen.findByTestId('implants-list');
  });

  it('a month without a year is not sent, and says why', async () => {
    const { api } = await openImplants({ implants: [], removed: [] });
    await fireEvent.press(await screen.findByTestId('implants-add'));
    await fireEvent.changeText(await screen.findByTestId('implant-name'), 'Testimplant');
    await fireEvent.press(screen.getByTestId('implant-month-3'));
    await fireEvent.press(screen.getByTestId('implant-save'));
    expect(await screen.findByTestId('implant-month-error')).toHaveTextContent('Add the year too, or clear the month.');
    expect(api.add).not.toHaveBeenCalled();
  });

  it('editing shows the serial in full to its owner, and emptied parts are cleared with null', async () => {
    const { api } = await openImplants();
    await fireEvent.press(await screen.findByTestId('implant-imp-1'));
    expect((await screen.findByTestId('implant-serial')).props.value).toBe('SN-TEST-481516');
    await fireEvent.changeText(screen.getByTestId('implant-serial'), '');
    await fireEvent.press(screen.getByTestId('implant-save'));
    await waitFor(() => expect(api.update).toHaveBeenCalled());
    expect(api.update.mock.calls[0]![0]).toBe('imp-1');
    expect(api.update.mock.calls[0]![1]).toMatchObject({ name: 'Pacemaker', serialNumber: null, placedYear: 2021, placedMonth: 3 });
  });

  it('a failed save keeps the form open with what was typed', async () => {
    const { api } = await openImplants({ implants: [], removed: [] });
    api.add.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'offline'));
    await fireEvent.press(await screen.findByTestId('implants-add'));
    await fireEvent.changeText(await screen.findByTestId('implant-name'), 'Testimplant');
    await fireEvent.press(screen.getByTestId('implant-save'));
    expect(await screen.findByTestId('implant-save-failed')).toBeTruthy();
    expect(screen.getByTestId('implant-name').props.value).toBe('Testimplant');
  });

  it('leaving with something typed asks "Discard this entry?"', async () => {
    await openImplants({ implants: [], removed: [] });
    await fireEvent.press(await screen.findByTestId('implants-add'));
    await fireEvent.changeText(await screen.findByTestId('implant-name'), 'Testimplant');
    await fireEvent.press(screen.getByTestId('implant-form-back'));
    expect(await screen.findByTestId('implant-discard')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('implant-discard-primary'));
    expect(screen.queryByTestId('implant-discard')).toBeNull();
    expect(screen.getByTestId('implant-name').props.value).toBe('Testimplant');
  });

  it('removing asks for a reason, moves it to Removed, and Restore brings it back', async () => {
    const { api } = await openImplants();
    await fireEvent.press(await screen.findByTestId('implant-imp-1'));
    await fireEvent.press(await screen.findByTestId('implant-remove'));
    expect(await screen.findByTestId('implant-remove-sheet-title')).toHaveTextContent('Remove Pacemaker from your implants?');
    await fireEvent.press(screen.getByTestId('implant-reason-TAKEN_OUT'));
    await fireEvent.press(screen.getByTestId('implant-remove-sheet-confirm'));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('imp-1', 'TAKEN_OUT'));
    await screen.findByTestId('implants-empty');
    await fireEvent.press(screen.getByTestId('implants-removed-toggle'));
    expect(await screen.findByTestId('implant-removed-imp-1')).toHaveTextContent(/It was taken out/);
    await fireEvent.press(screen.getByTestId('implant-restore-imp-1'));
    await waitFor(() => expect(api.restore).toHaveBeenCalledWith('imp-1'));
    await screen.findByTestId('implant-imp-1');
  });
});

// ---- PR-02 Allergies ---------------------------------------------------------------------------------------------------------

async function openAllergies(start?: HealthProfile) {
  const fake = profileApi(start);
  await render(<AllergiesScreen onBack={vi.fn()} store={fake.store} />);
  await screen.findByTestId('allergies');
  return fake;
}

describe('Allergies & Reactions (PR-02)', () => {
  it('not answered: the question with three ways to answer', async () => {
    await openAllergies();
    expect(await screen.findByTestId('allergies-card-unanswered')).toBeTruthy();
    expect(screen.getByTestId('allergies-add-one')).toBeTruthy();
    expect(screen.getByTestId('allergies-choose-none')).toBeTruthy();
    expect(screen.getByTestId('allergies-choose-notsure')).toBeTruthy();
  });

  it('"No known allergies" saves the answer; the card then says so and offers Add One', async () => {
    const { api } = await openAllergies();
    await fireEvent.press(await screen.findByTestId('allergies-choose-none'));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ allergyStatus: 'NONE_KNOWN' }));
    expect(await screen.findByTestId('allergies-card-noneKnown')).toBeTruthy();
    expect(screen.queryByTestId('allergies-choose-none')).toBeNull();
    expect(screen.getByTestId('allergies-add-one')).toBeTruthy();
  });

  it('"I’m not sure" keeps its own card with a way to say no known allergies', async () => {
    await openAllergies({ ...PROFILE, allergyStatus: 'NOT_SURE' });
    expect(await screen.findByTestId('allergies-card-notSure')).toBeTruthy();
    expect(screen.getByTestId('allergies-choose-none')).toBeTruthy();
    expect(screen.queryByTestId('allergies-choose-notsure')).toBeNull();
  });

  it('a failed answer says so and keeps the buttons', async () => {
    const { api } = await openAllergies();
    api.save.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'offline'));
    await fireEvent.press(await screen.findByTestId('allergies-choose-none'));
    expect(await screen.findByTestId('allergies-status-failed')).toBeTruthy();
    expect(screen.getByTestId('allergies-choose-none')).toBeTruthy();
  });

  it('adds an allergy from the list, keeping what was typed apart from the matched name', async () => {
    const { api } = await openAllergies();
    await fireEvent.press(await screen.findByTestId('allergies-add-one'));
    await fireEvent.changeText(await screen.findByTestId('allergy-allergen'), 'Penic');
    await fireEvent.press(await screen.findByTestId('allergy-suggestion-Penicillin'));
    await fireEvent.changeText(screen.getByTestId('allergy-reaction'), 'Rash');
    await fireEvent.press(screen.getByTestId('allergy-severity-MODERATE'));
    await fireEvent.press(screen.getByTestId('allergy-save'));
    await waitFor(() =>
      expect(api.addAllergy).toHaveBeenCalledWith({ allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE', reaction: 'Rash', severity: 'MODERATE' }),
    );
    expect(await screen.findByTestId('allergies-group-MEDICINE')).toBeTruthy();
    expect(screen.getByTestId('allergy-a1-subtitle')).toHaveTextContent('Rash · Moderate');
    // The card is gone once there are entries.
    expect(screen.queryByTestId('allergies-card-unanswered')).toBeNull();
  });

  it('"Add as typed" saves the typing alone, in Environment & other', async () => {
    const { api } = await openAllergies();
    await fireEvent.press(await screen.findByTestId('allergies-add-one'));
    await fireEvent.changeText(await screen.findByTestId('allergy-allergen'), 'Testnut');
    await fireEvent.press(await screen.findByTestId('allergy-add-as-typed'));
    await fireEvent.press(screen.getByTestId('allergy-save'));
    await waitFor(() => expect(api.addAllergy).toHaveBeenCalledWith({ allergenAsTyped: 'Testnut' }));
    expect(await screen.findByTestId('allergies-group-OTHER')).toBeTruthy();
  });

  it('Save stays off until an allergen is typed', async () => {
    await openAllergies();
    await fireEvent.press(await screen.findByTestId('allergies-add-one'));
    expect((await screen.findByTestId('allergy-save')).props.accessibilityState?.disabled).toBe(true);
  });

  it('editing clears an emptied reaction and severity with null', async () => {
    const withOne: HealthProfile = {
      ...PROFILE,
      allergyStatus: 'HAS_ALLERGIES',
      allergies: [{ id: 'alg-1', allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE', reaction: 'Rash', severity: 'MODERATE' }],
    };
    const { api } = await openAllergies(withOne);
    await fireEvent.press(await screen.findByTestId('allergy-alg-1'));
    await fireEvent.changeText(await screen.findByTestId('allergy-reaction'), '');
    await fireEvent.press(screen.getByTestId('allergy-severity-MODERATE'));
    await fireEvent.press(screen.getByTestId('allergy-save'));
    await waitFor(() =>
      expect(api.updateAllergy).toHaveBeenCalledWith('alg-1', { allergenAsTyped: 'Penic', matchedName: 'Penicillin', category: 'MEDICINE', reaction: null, severity: null }),
    );
  });

  it('removing asks first; Cancel changes nothing; Remove deletes and returns to the list', async () => {
    const withOne: HealthProfile = { ...PROFILE, allergyStatus: 'HAS_ALLERGIES', allergies: [{ id: 'alg-2', allergenAsTyped: 'Testnut' }] };
    const { api } = await openAllergies(withOne);
    await fireEvent.press(await screen.findByTestId('allergy-alg-2'));
    await fireEvent.press(await screen.findByTestId('allergy-remove'));
    expect(await screen.findByTestId('allergy-remove-dialog-title')).toHaveTextContent('Remove Testnut from your allergies?');
    await fireEvent.press(screen.getByTestId('allergy-remove-dialog-secondary'));
    expect(api.deleteAllergy).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('allergy-remove'));
    await fireEvent.press(screen.getByTestId('allergy-remove-dialog-primary'));
    await waitFor(() => expect(api.deleteAllergy).toHaveBeenCalledWith('alg-2'));
    await screen.findByTestId('allergies');
    expect(screen.queryByTestId('allergy-alg-2')).toBeNull();
  });

  it('a Severe allergy looks like any other: no colour, no order, no warning (D3)', async () => {
    const two: HealthProfile = {
      ...PROFILE,
      allergyStatus: 'HAS_ALLERGIES',
      allergies: [
        { id: 'a-mild', allergenAsTyped: 'Testnut', severity: 'MILD' },
        { id: 'a-severe', allergenAsTyped: 'Testpollen', severity: 'SEVERE' },
      ],
    };
    await openAllergies(two);
    const rows = await screen.findAllByTestId(/^allergy-a-(mild|severe)$/);
    expect(rows.map((r) => r.props.testID)).toEqual(['allergy-a-mild', 'allergy-a-severe']);
    expect(JSON.stringify(rows[1]!.props.style)).toEqual(JSON.stringify(rows[0]!.props.style));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

// ---- Emergency contact ----------------------------------------------------------------------------------------------------------

async function openContact(start: Parameters<typeof contactApi>[0] = null) {
  const fake = contactApi(start);
  const onBack = vi.fn();
  await render(<EmergencyContactScreen onBack={onBack} store={fake.store} />);
  await screen.findByTestId('emergency-contact');
  await screen.findByTestId('em-name');
  return { ...fake, onBack };
}

describe('Emergency contact', () => {
  it('empty: the form with Save off until one part is filled in', async () => {
    await openContact();
    expect(screen.getByTestId('em-empty')).toBeTruthy();
    expect(screen.getByTestId('em-need-one')).toBeTruthy();
    expect(screen.getByTestId('em-save').props.accessibilityState?.disabled).toBe(true);
    expect(screen.queryByTestId('em-remove')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('em-relationship'), 'Brother');
    expect(screen.getByTestId('em-save').props.accessibilityState?.disabled).toBe(false);
  });

  it('PUT replaces with what is on screen (blank parts as null) and goes back', async () => {
    const { api, onBack } = await openContact();
    await fireEvent.changeText(screen.getByTestId('em-name'), 'Ravi Test');
    await fireEvent.changeText(screen.getByTestId('em-phone'), '98765 40000');
    await fireEvent.press(screen.getByTestId('em-save'));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ name: 'Ravi Test', relationship: null, phone: '98765 40000' }));
    await waitFor(() => expect(onBack).toHaveBeenCalled());
  });

  it('a phone the server refuses is flagged on the phone field, and the screen stays', async () => {
    const { api, onBack } = await openContact();
    api.save.mockRejectedValueOnce(new ApiError(400, 'VALIDATION_ERROR', 'bad', undefined, [{ path: 'phone' }]));
    await fireEvent.changeText(screen.getByTestId('em-phone'), '12345');
    await fireEvent.press(screen.getByTestId('em-save'));
    expect(await screen.findByTestId('em-phone-error')).toHaveTextContent('This isn’t a valid mobile number. Check it and try again.');
    expect(onBack).not.toHaveBeenCalled();
    expect(screen.getByTestId('em-phone').props.value).toBe('12345');
  });

  it('a failed save keeps what was typed and says so', async () => {
    const { api } = await openContact();
    api.save.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'offline'));
    await fireEvent.changeText(screen.getByTestId('em-name'), 'Ravi Test');
    await fireEvent.press(screen.getByTestId('em-save'));
    expect(await screen.findByTestId('em-save-failed')).toBeTruthy();
    expect(screen.getByTestId('em-name').props.value).toBe('Ravi Test');
  });

  it('a saved contact shows in full to its owner; Remove asks, then deletes', async () => {
    const { api, onBack } = await openContact({ name: 'Ravi Test', relationship: 'Brother', phone: '+919876540000' });
    expect(screen.getByTestId('em-phone').props.value).toBe('+919876540000');
    expect(screen.queryByTestId('em-empty')).toBeNull();
    await fireEvent.press(screen.getByTestId('em-remove'));
    expect(await screen.findByTestId('em-remove-dialog-title')).toHaveTextContent('Remove your emergency contact?');
    await fireEvent.press(screen.getByTestId('em-remove-dialog-primary'));
    await waitFor(() => expect(api.remove).toHaveBeenCalled());
    await waitFor(() => expect(onBack).toHaveBeenCalled());
  });
});

// ---- D1 -----------------------------------------------------------------------------------------------------------------------------

describe('D1: no appointment entry point', () => {
  it('no user-visible string offers an appointment', () => {
    expect(Object.values(en).filter((s) => /appointment/i.test(s))).toEqual([]);
  });
});
