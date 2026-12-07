// Phase 6 tasks 9–11, rendered with a fake API (no network): S04 in sign-up, in "missing" mode
// and in edit mode; S05 with Appointment and Reading hidden (R5); the Profile tab's details.
// Synthetic allergens only ("Penicillin" as a suggestion, "Testnut").
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { HealthProfileFlow } from '../../features/healthProfile/HealthProfileFlow';
import { GetStartedSheet, WelcomeToday } from '../../features/today/WelcomeToday';
import { HealthProfileSection } from '../../features/account/HealthProfileSection';
import { profileCard } from '../../features/healthProfile/healthProfileModel';
import { createHealthProfileStore, type HealthProfileApi } from '../../services/profile/health-profile-service';
import type { Allergy, HealthProfile } from '../../services/profile/health-profile-types';

const EMPTY: HealthProfile = {
  heightCm: null,
  heightUnit: null,
  weightKg: null,
  weightUnit: null,
  bloodGroup: null,
  allergyStatus: null,
  allergies: [],
  completeness: { done: 4, total: 8, missing: ['height', 'weight', 'bloodGroup', 'allergies'] },
};

function fakeApi(start: HealthProfile = EMPTY) {
  let profile = start;
  let nextId = 1;
  const api = {
    get: vi.fn(async () => profile),
    save: vi.fn(async (patch: Partial<HealthProfile>) => {
      profile = { ...profile, ...patch };
      return profile;
    }),
    suggestions: vi.fn(async (q: string) => (q.toLowerCase().startsWith('pen') ? [{ name: 'Penicillin', category: 'MEDICINE' as const }] : [])),
    addAllergy: vi.fn(async (input: Omit<Allergy, 'id'>) => {
      const a = { id: `a${nextId++}`, ...input } as Allergy;
      profile = { ...profile, allergies: [...profile.allergies, a] };
      return a;
    }),
    updateAllergy: vi.fn(async (id: string, input: Omit<Allergy, 'id'>) => ({ id, ...input }) as Allergy),
    deleteAllergy: vi.fn(async (id: string) => {
      profile = { ...profile, allergies: profile.allergies.filter((a) => a.id !== id) };
    }),
  };
  return { api, store: createHealthProfileStore(api as unknown as HealthProfileApi) };
}

async function open(mode: 'onboarding' | 'missing' | 'edit', start?: HealthProfile) {
  const fake = fakeApi(start);
  const onDone = vi.fn();
  await render(<HealthProfileFlow mode={mode} store={fake.store} onDone={onDone} onBack={vi.fn()} suggestDelayMs={0} />);
  await screen.findByTestId('s04');
  return { ...fake, onDone };
}

describe('S04 in sign-up', () => {
  it('every item is optional: Continue with nothing sends nothing and moves on', async () => {
    const { api, onDone } = await open('onboarding');
    expect(screen.getByTestId('s04-skip')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.save).not.toHaveBeenCalled();
  });

  it('saves height in inches as cm with the unit, and blood group', async () => {
    const { api, onDone } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-height-unit-in'));
    await fireEvent.changeText(screen.getByTestId('s04-height'), '64');
    await fireEvent.press(screen.getByTestId('s04-blood-B_POS'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const patch = api.save.mock.calls[0]![0];
    expect(patch.heightCm).toBeCloseTo(162.56, 10);
    expect(patch).toMatchObject({ heightUnit: 'in', bloodGroup: 'B_POS' });
  });

  it('an out-of-range value stops Continue with a message; Skip saves only the valid parts', async () => {
    const { api, onDone } = await open('onboarding');
    await fireEvent.changeText(screen.getByTestId('s04-height'), '900');
    await fireEvent.press(screen.getByTestId('s04-blood-O_NEG'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    expect(screen.getByTestId('s04-height-error')).toHaveTextContent('Enter a height between 30 and 250 cm.');
    expect(onDone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s04-skip'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.save).toHaveBeenCalledWith({ bloodGroup: 'O_NEG' });
  });

  it('adds an allergy from a suggestion, keeping the typing apart from the match', async () => {
    const { api } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-allergy-HAS_ALLERGIES'));
    await fireEvent.changeText(screen.getByTestId('s04-allergen'), 'Penic');
    await fireEvent.press(await screen.findByTestId('s04-suggestion-Penicillin'));
    await fireEvent.changeText(screen.getByTestId('s04-reaction'), 'Rash');
    await fireEvent.press(screen.getByTestId('s04-severity-MODERATE'));
    await fireEvent.press(screen.getByTestId('s04-save-allergy'));
    await screen.findByTestId('s04-allergy-a1');
    expect(api.addAllergy).toHaveBeenCalledWith({
      allergenAsTyped: 'Penic',
      matchedName: 'Penicillin',
      category: 'MEDICINE',
      reaction: 'Rash',
      severity: 'MODERATE',
    });
    expect(screen.getByTestId('s04-allergy-a1')).toHaveTextContent(/Penicillin.*Rash · Moderate/);
    expect(screen.getByTestId('s04-add-another')).toBeTruthy();
  });

  it('"Add as typed" saves the typing alone', async () => {
    const { api } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-allergy-HAS_ALLERGIES'));
    await fireEvent.changeText(screen.getByTestId('s04-allergen'), 'Testnut');
    await fireEvent.press(await screen.findByTestId('s04-add-as-typed'));
    expect(screen.queryByTestId('s04-suggestions')).toBeNull();
    await fireEvent.press(screen.getByTestId('s04-save-allergy'));
    await waitFor(() => expect(api.addAllergy).toHaveBeenCalledWith({ allergenAsTyped: 'Testnut' }));
  });

  it('removing asks first, then removes; No known allergies waits until none are saved', async () => {
    const { api } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-allergy-HAS_ALLERGIES'));
    await fireEvent.changeText(screen.getByTestId('s04-allergen'), 'Testnut');
    await fireEvent.press(screen.getByTestId('s04-save-allergy'));
    await screen.findByTestId('s04-allergy-a1');
    expect(screen.getByTestId('s04-allergy-NONE_KNOWN').props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('s04-remove-first')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('s04-delete-a1'));
    expect(screen.getByTestId('s04-remove-a1')).toHaveTextContent(/Remove Testnut from your allergies\?/);
    expect(api.deleteAllergy).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s04-remove-confirm-a1'));
    await waitFor(() => expect(screen.queryByTestId('s04-allergy-a1')).toBeNull());
    expect(api.deleteAllergy).toHaveBeenCalledWith('a1');
    expect(screen.getByTestId('s04-allergy-NONE_KNOWN').props.accessibilityState?.disabled).toBe(false);
  });

  it('Continue with an allergy typed but not saved asks to save or clear it', async () => {
    const { onDone } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-allergy-HAS_ALLERGIES'));
    await fireEvent.changeText(screen.getByTestId('s04-allergen'), 'Testnut');
    await fireEvent.press(screen.getByTestId('s04-continue'));
    expect(screen.getByTestId('s04-allergen-error')).toHaveTextContent('Save this allergy first, or clear it.');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('No known allergies and Not sure show their notes', async () => {
    await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-allergy-NONE_KNOWN'));
    expect(screen.getByTestId('s04-none-note')).toHaveTextContent(/No known allergies/);
    await fireEvent.press(screen.getByTestId('s04-allergy-NOT_SURE'));
    expect(screen.getByTestId('s04-notsure-note')).toHaveTextContent(/Unknown/);
  });

  it('a failed save says so and stays', async () => {
    const { api, onDone } = await open('onboarding');
    api.save.mockRejectedValueOnce(new Error('offline'));
    await fireEvent.press(screen.getByTestId('s04-blood-A_POS'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    expect(await screen.findByTestId('s04-save-failed')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe('S04 from the S05 card and from Profile', () => {
  it('missing mode draws only the missing items, with Save and no Skip', async () => {
    await open('missing', { ...EMPTY, heightCm: 162, heightUnit: 'cm', weightKg: 58, weightUnit: 'kg', completeness: { done: 6, total: 8, missing: ['bloodGroup', 'allergies'] } });
    expect(screen.queryByTestId('s04-height')).toBeNull();
    expect(screen.queryByTestId('s04-weight')).toBeNull();
    expect(screen.getByTestId('s04-blood-A_POS')).toBeTruthy();
    expect(screen.getByTestId('s04-allergy-HAS_ALLERGIES')).toBeTruthy();
    expect(screen.queryByTestId('s04-skip')).toBeNull();
    expect(screen.getByTestId('s04-continue')).toHaveTextContent('Save');
  });

  it('edit mode shows saved values in the unit used, and saved allergies', async () => {
    await open('edit', {
      ...EMPTY,
      heightCm: 162.56,
      heightUnit: 'in',
      allergyStatus: 'HAS_ALLERGIES',
      allergies: [{ id: 'x1', allergenAsTyped: 'Testnut', severity: 'SEVERE' }],
    });
    expect(screen.getByTestId('s04-height').props.value).toBe('64');
    expect(screen.getByTestId('s04-allergy-x1')).toHaveTextContent(/Testnut.*Severe/);
  });

  it('a profile that fails to load offers Retry', async () => {
    const fake = fakeApi();
    fake.api.get.mockRejectedValueOnce(new Error('offline'));
    await render(<HealthProfileFlow mode="edit" store={fake.store} onDone={vi.fn()} />);
    await fireEvent.press(await screen.findByTestId('s04-retry'));
    await screen.findByTestId('s04');
  });
});

describe('S05 Welcome', () => {
  const props = { onOpenProfileCard: vi.fn(), onGetStarted: vi.fn(), onUpload: vi.fn(), onAddMedication: vi.fn() };

  it('without an upload entry (records switch off) hides Upload Record', async () => {
    const { onUpload: _omit, ...noUpload } = props;
    await render(<WelcomeToday {...noUpload} firstName="Asha" profileCard={profileCard(EMPTY.completeness)} />);
    expect(screen.queryByTestId('s05-upload')).toBeNull();
    expect(screen.getByTestId('s05-add-medication')).toBeTruthy();
  });

  it('the Get Started sheet without a record entry offers only Medication', async () => {
    await render(<GetStartedSheet visible onClose={vi.fn()} onMedication={vi.fn()} />);
    expect(screen.queryByTestId('s05-sheet-record')).toBeNull();
    expect(screen.getByTestId('s05-sheet-medication')).toBeTruthy();
  });

  it('greets by first name; only Upload Record and Add Medication (R5)', async () => {
    await render(<WelcomeToday {...props} firstName="Asha" profileCard={profileCard(EMPTY.completeness)} />);
    expect(screen.getByTestId('s05-greeting')).toHaveTextContent(/Welcome, Asha/);
    expect(screen.getByTestId('s05-upload')).toBeTruthy();
    expect(screen.getByTestId('s05-add-medication')).toBeTruthy();
    expect(screen.queryByText(/Appointment/)).toBeNull();
    expect(screen.queryByText(/Reading/)).toBeNull();
    expect(screen.getByTestId('profile-card-left')).toHaveTextContent('4 details left · about 1 min');
    await fireEvent.press(screen.getByTestId('profile-card'));
    expect(props.onOpenProfileCard).toHaveBeenCalled();
  });

  it('the profile card hides when the profile is complete', async () => {
    await render(<WelcomeToday {...props} firstName={null} profileCard={profileCard({ done: 8, total: 8, missing: [] })} />);
    expect(screen.queryByTestId('profile-card')).toBeNull();
    expect(screen.getByTestId('s05-greeting')).toHaveTextContent(/Welcome 👋/);
  });
});

describe('Profile tab health details', () => {
  it('shows values in the unit used, and allergies as plain text', async () => {
    const onEdit = vi.fn();
    await render(
      <HealthProfileSection
        profile={{
          ...EMPTY,
          heightCm: 162.56,
          heightUnit: 'in',
          weightKg: 58,
          weightUnit: 'kg',
          bloodGroup: 'UNKNOWN',
          allergyStatus: 'HAS_ALLERGIES',
          allergies: [{ id: 'a1', allergenAsTyped: 'Penic', matchedName: 'Penicillin', reaction: 'Rash', severity: 'SEVERE' }],
        }}
        loading={false}
        failed={false}
        onEdit={onEdit}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByTestId('profile-health-height')).toHaveTextContent(/64 in/);
    expect(screen.getByTestId('profile-health-weight')).toHaveTextContent(/58 kg/);
    expect(screen.getByTestId('profile-health-blood')).toHaveTextContent(/I don’t know/);
    expect(screen.getByTestId('profile-allergy-a1')).toHaveTextContent(/Penicillin.*Rash · Severe/);
    await fireEvent.press(screen.getByTestId('profile-health-edit'));
    expect(onEdit).toHaveBeenCalled();
  });

  it('unanswered items say Not added', async () => {
    await render(<HealthProfileSection profile={EMPTY} loading={false} failed={false} onEdit={vi.fn()} onRetry={vi.fn()} />);
    expect(screen.getByTestId('profile-health-height')).toHaveTextContent(/Not added/);
    expect(screen.getByTestId('profile-health-allergies')).toHaveTextContent(/Not added/);
  });
});

describe('health preview states', () => {
  it('every state renders in light and dark', async () => {
    const { HealthPreview, HEALTH_PREVIEW_NAMES } = await import('../../features/dev-preview/HealthPreview');
    expect(HEALTH_PREVIEW_NAMES.length).toBeGreaterThanOrEqual(25);
    const rootFor = (s: string) =>
      s === 's04-loading' || s === 's04-load-failed' ? 's04-loading'
      : s.startsWith('s04') ? 's04'
      : s.startsWith('s05') ? 's05'
      : s === 's06-card' ? 'profile-card'
      : 'profile-health';
    for (const theme of ['light', 'dark'] as const) {
      for (const state of HEALTH_PREVIEW_NAMES) {
        await render(<HealthPreview state={state} theme={theme} />);
        await act(async () => {});
        expect(screen.queryByTestId(rootFor(state)), `${theme} ${state}`).not.toBeNull();
        await cleanup();
      }
    }
  });
});
