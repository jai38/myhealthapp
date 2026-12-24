// Plan v2 Phase 3 T3, rendered with a fake API (no network): S04 in sign-up, in "missing" mode
// and in edit mode; S05 with Quick Actions, Get Started, Search and Notifications hidden; the
// Profile tab's details.
// Synthetic allergens only ("Penicillin" as a suggestion, "Testnut").
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { HealthProfileFlow } from '../../features/healthProfile/HealthProfileFlow';
import { GetStartedSheet, WelcomeToday } from '../../features/today/WelcomeToday';
import { ReviewRow } from '../../features/today/ReviewRow';
import { profileCard } from '../../features/healthProfile/healthProfileModel';
import { createHealthProfileStore, type HealthProfileApi } from '../../services/profile/health-profile-service';
import type { Allergy, HealthProfile, ProfileItem } from '../../services/profile/health-profile-types';

const EMPTY: HealthProfile = {
  heightCm: null,
  heightUnit: null,
  heightValue: null,
  weightKg: null,
  weightUnit: null,
  weightValue: null,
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
  await render(<HealthProfileFlow mode={mode} store={fake.store} onDone={onDone} onBack={vi.fn()} />);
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

  it('sends height in inches as typed, with its unit (the server converts), and blood group', async () => {
    const { api, onDone } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-height-unit-in'));
    // ft/in: two small fields; the form and the request keep total inches, so 5 ft 4 in is 64 in (S04 v1.1).
    expect(screen.queryByTestId('s04-height')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('s04-height-ft'), '5');
    await fireEvent.changeText(screen.getByTestId('s04-height-in'), '4');
    await fireEvent.press(screen.getByTestId('s04-blood-B_POS'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.save).toHaveBeenCalledWith({ height: { value: 64, unit: 'in' }, bloodGroup: 'B_POS' }, null);
  });

  it('an out-of-range value stops Continue with a message; Skip for Now saves nothing', async () => {
    const { api, onDone } = await open('onboarding');
    await fireEvent.changeText(screen.getByTestId('s04-height'), '900');
    await fireEvent.press(screen.getByTestId('s04-blood-O_NEG'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    expect(screen.getByTestId('s04-height-error')).toHaveTextContent('Enter a height between 30 and 250 cm.');
    expect(onDone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s04-skip'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.save).not.toHaveBeenCalled();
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

  // DA-04: "Yes, I have known allergies" + Continue with nothing typed used to save nothing and say nothing; Profile then
  // showed "Not answered yet". A safety answer is never dropped silently.
  it('DA-04: "Yes, I have known allergies" with none saved: Continue asks for one and does not move on', async () => {
    const { api, onDone } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-allergy-HAS_ALLERGIES'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    expect(screen.getByTestId('s04-allergen-error')).toHaveTextContent(/Type at least one allergy and tap Save Allergy, or choose “I’m not sure”/);
    expect(onDone).not.toHaveBeenCalled();
    expect(api.save).not.toHaveBeenCalled();
    // Saving one answers it: Continue then goes on.
    await fireEvent.changeText(screen.getByTestId('s04-allergen'), 'Testnut');
    await fireEvent.press(screen.getByTestId('s04-save-allergy'));
    await screen.findByTestId('s04-allergy-a1');
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('DA-04: choosing "I’m not sure" instead clears the ask and Continue goes on', async () => {
    const { onDone } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-allergy-HAS_ALLERGIES'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    expect(onDone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('s04-allergy-NOT_SURE'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('No known allergies and Not sure show their notes', async () => {
    await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-allergy-NONE_KNOWN'));
    expect(screen.getByTestId('s04-none-note')).toHaveTextContent(/No known allergies/);
    await fireEvent.press(screen.getByTestId('s04-allergy-NOT_SURE'));
    expect(screen.getByTestId('s04-notsure-note')).toHaveTextContent(/Unknown/);
  });

  it('default: nothing chosen, no allergy form and no notes, Continue still on', async () => {
    await open('onboarding');
    expect(screen.getByText('Step 2 of 2')).toBeTruthy();
    expect(screen.getByText('Your Health Profile')).toBeTruthy();
    expect(screen.getByTestId('s04-height').props.value).toBe('');
    expect(screen.queryByTestId('s04-allergy-form')).toBeNull();
    expect(screen.queryByTestId('s04-none-note')).toBeNull();
    expect(screen.queryByTestId('s04-notsure-note')).toBeNull();
    expect(screen.getByTestId('s04-continue').props.accessibilityState?.disabled).toBeFalsy();
  });

  it('"I don\'t know" blood group and "I\'m not sure" allergy are saved as unknown', async () => {
    const { api } = await open('onboarding');
    await fireEvent.press(screen.getByTestId('s04-blood-UNKNOWN'));
    await fireEvent.press(screen.getByTestId('s04-allergy-NOT_SURE'));
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith({ bloodGroup: 'UNKNOWN', allergyStatus: 'NOT_SURE' }, null));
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
    expect(screen.getByTestId('s04-height-ft').props.value).toBe('5');
    expect(screen.getByTestId('s04-height-in').props.value).toBe('4');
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

describe('S05 Welcome (Phase 3)', () => {
  const FIVE = { done: 5, total: 8, missing: ['weight', 'bloodGroup', 'allergies'] as const };
  const card = (c: { done: number; total: number; missing: readonly ProfileItem[] }) => profileCard({ ...c, missing: [...c.missing] });

  it('greets by first name, with the subtitle and the hero card', async () => {
    await render(<WelcomeToday firstName="Asha" profileCard={card(FIVE)} onOpenProfileCard={vi.fn()} />);
    expect(screen.getByTestId('s05-greeting')).toHaveTextContent(/Welcome, Asha 👋/);
    expect(screen.getByTestId('s05-greeting')).toHaveTextContent(/Your personal health companion\./);
    expect(screen.getByTestId('s05-hero')).toHaveTextContent(/Welcome to Ayoreni/i);
    expect(screen.getByTestId('s05-hero')).toHaveTextContent(/Let’s get your health organized/);
  });

  it('draws no Quick Actions, no Get Started, no Search and no Notifications when nothing is live', async () => {
    await render(<WelcomeToday firstName="Asha" profileCard={card(FIVE)} onOpenProfileCard={vi.fn()} />);
    expect(screen.queryByTestId('s05-quick-actions')).toBeNull();
    expect(screen.queryByTestId('s05-upload')).toBeNull();
    expect(screen.queryByTestId('s05-add-reading')).toBeNull();
    expect(screen.queryByTestId('s05-add-medication')).toBeNull();
    expect(screen.queryByTestId('s05-get-started')).toBeNull();
    expect(screen.queryByText(/Appointment/)).toBeNull();
    expect(screen.queryByLabelText('Search')).toBeNull();
    expect(screen.queryByLabelText('Notifications')).toBeNull();
  });

  it('the profile card reads 5/8 with its spoken label, and opens the profile', async () => {
    const onOpen = vi.fn();
    await render(<WelcomeToday firstName="Asha" profileCard={card(FIVE)} onOpenProfileCard={onOpen} />);
    expect(screen.getByTestId('profile-card')).toHaveTextContent(/5\/8/);
    expect(screen.getByTestId('profile-card').props.accessibilityLabel).toContain('5 of 8 details complete');
    expect(screen.getByTestId('profile-card')).toHaveTextContent(/Complete Your Health Profile/);
    expect(screen.getByTestId('profile-card-left')).toHaveTextContent('3 details left · about 1 min');
    await fireEvent.press(screen.getByTestId('profile-card'));
    expect(onOpen).toHaveBeenCalled();
  });

  it('the profile card hides when the profile is complete', async () => {
    await render(<WelcomeToday firstName={null} profileCard={card({ done: 8, total: 8, missing: [] })} onOpenProfileCard={vi.fn()} />);
    expect(screen.queryByTestId('profile-card')).toBeNull();
    expect(screen.getByTestId('s05-greeting')).toHaveTextContent(/Welcome 👋/);
  });

  it('Quick Actions and Get Started come back only when their phases pass handlers', async () => {
    const onGetStarted = vi.fn();
    await render(<WelcomeToday firstName="Asha" profileCard={null} onOpenProfileCard={vi.fn()} onGetStarted={onGetStarted} onUpload={vi.fn()} onAddMedication={vi.fn()} onAddReading={vi.fn()} />);
    expect(screen.getByTestId('s05-upload')).toBeTruthy();
    expect(screen.getByTestId('s05-add-medication')).toBeTruthy();
    expect(screen.getByTestId('s05-add-reading')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('s05-get-started'));
    expect(onGetStarted).toHaveBeenCalled();
    expect(screen.queryByText(/Appointment/)).toBeNull();
  });

  it('the Records to Review row sits under the hero and above Quick Actions (S05 v1.1)', async () => {
    await render(
      <WelcomeToday
        firstName="Asha"
        profileCard={null}
        onOpenProfileCard={vi.fn()}
        onUpload={vi.fn()}
        reviewRow={<ReviewRow count={1} onPress={vi.fn()} />}
      />,
    );
    const at = (id: string) => JSON.stringify(screen.toJSON()).indexOf(`"testID":"${id}"`);
    expect(at('s05-hero')).toBeGreaterThan(-1);
    expect(at('today-review-row')).toBeGreaterThan(at('s05-hero'));
    expect(at('s05-quick-actions')).toBeGreaterThan(at('today-review-row'));
  });

  it('the Get Started sheet lists only what is live, with Maybe Later', async () => {
    const onClose = vi.fn();
    await render(<GetStartedSheet visible onClose={onClose} onMedication={vi.fn()} onReading={vi.fn()} />);
    expect(screen.queryByTestId('s05-sheet-record')).toBeNull();
    expect(screen.getByTestId('s05-sheet-medication')).toBeTruthy();
    expect(screen.getByTestId('s05-sheet-reading')).toBeTruthy();
    expect(screen.queryByText(/Appointment/)).toBeNull();
    await fireEvent.press(screen.getByTestId('s05-sheet-later'));
    expect(onClose).toHaveBeenCalled();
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
      : 'profile-card';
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

// The look at the phones the brief names: 360 and 430 wide, and the largest system font. The
// render stand-in doesn't lay anything out, so these check that every state still draws all its
// parts and that large text stacks the Quick Action tiles (the layout rule); the look itself is
// checked with scripts/screens.mjs.
describe('S04 and S05 at 360, 430 and the large font', () => {
  const PHONES = [
    { name: '360 wide', width: 360, fontScale: 1 },
    { name: '430 wide', width: 430, fontScale: 1 },
    { name: '360 wide, large font', width: 360, fontScale: 2 },
    { name: '430 wide, large font', width: 430, fontScale: 2 },
  ];
  const STATES: Record<string, string> = {
    's04-default': 's04',
    's04-yes': 's04',
    's04-saved': 's04',
    's04-no': 's04',
    's04-notsure': 's04',
    's04-imperial': 's04',
    's04-errors': 's04',
    's05-incomplete': 's05',
    's05-complete': 's05',
    's05-no-name': 's05',
    's05-live-actions': 's05',
    's05-sheet': 's05',
  };
  afterEach(() => {
    delete (globalThis as { __rnWindow?: unknown }).__rnWindow;
  });

  for (const phone of PHONES) {
    it(`every state draws its parts on a ${phone.name} phone, light and dark`, async () => {
      (globalThis as { __rnWindow?: unknown }).__rnWindow = { width: phone.width, fontScale: phone.fontScale };
      const { HealthPreview } = await import('../../features/dev-preview/HealthPreview');
      for (const theme of ['light', 'dark'] as const) {
        for (const [state, root] of Object.entries(STATES)) {
          await render(<HealthPreview state={state} theme={theme} />);
          await act(async () => {});
          const label = `${phone.name} ${theme} ${state}`;
          expect(screen.queryByTestId(root), label).not.toBeNull();
          if (root === 's04') {
            // The same parts at every size: title, the footer button and the three allergy rows.
            expect(screen.queryByText('Your Health Profile'), label).not.toBeNull();
            expect(screen.queryByTestId('s04-continue'), label).not.toBeNull();
            expect(screen.queryByTestId('s04-allergy-NOT_SURE'), label).not.toBeNull();
            expect(screen.queryByTestId('s04-blood-UNKNOWN'), label).not.toBeNull();
          } else {
            expect(screen.queryByTestId('s05-greeting'), label).not.toBeNull();
            expect(screen.queryByTestId('s05-hero'), label).not.toBeNull();
          }
          if (state === 's05-live-actions') {
            expect(screen.queryByTestId('s05-upload'), label).not.toBeNull();
            expect(screen.queryByTestId('s05-add-medication'), label).not.toBeNull();
          }
          await cleanup();
        }
      }
    });
  }

  it('large text stacks the Quick Action tiles one per row', async () => {
    const { HealthPreview } = await import('../../features/dev-preview/HealthPreview');
    const flexDirection = () => {
      const style = screen.getByTestId('s05-quick-actions').children.at(-1);
      return JSON.stringify((style as { props?: { style?: unknown } } | undefined)?.props?.style ?? null);
    };
    await render(<HealthPreview state="s05-live-actions" theme="light" />);
    await act(async () => {});
    expect(flexDirection()).toContain('"row"');
    await cleanup();
    (globalThis as { __rnWindow?: unknown }).__rnWindow = { width: 360, fontScale: 2 };
    await render(<HealthPreview state="s05-live-actions" theme="light" />);
    await act(async () => {});
    expect(flexDirection()).toContain('"column"');
  });
});
