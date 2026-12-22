// The invite count on a contested profile, and a waiting claim offered to someone already signed in. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { t } from '../../design/strings';
import { createFakeFamilyApi, type FakeFamilyOptions } from '../../services/family/family-fake';
import type { EndedDependent } from '../../services/family/family-types';
import { clearClaimOffer } from '../../services/family/claim-offer';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { ManageProfilesScreen } from '../../features/family/ManageProfilesScreen';
import { HandoverScreen } from '../../features/family/HandoverScreen';
import { SignedInClaim } from '../../features/family/SignedInClaim';
import { noFamilyNav } from '../../features/family/familyNav';
import { emitAppState } from './support/react-native';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const ENDED: EndedDependent = { profileId: 'profile-riya-0001', name: 'Riya Test', claimStatus: 'NOT_CLAIMED', phoneMasked: null, inviteExpiresAt: null, sentByYou: null };
const USER = 'user-claim-test';

afterEach(async () => {
  await cleanup();
  clearClaimOffer(USER);
});

async function mount(ui: React.ReactElement, opts: FakeFamilyOptions = {}) {
  await render(
    <ThemeProvider scheme="light">
      <FamilyApiProvider api={createFakeFamilyApi(opts)}>{ui}</FamilyApiProvider>
    </ThemeProvider>,
  );
}

describe('invites left after a dependent turns 18', () => {
  const list = async (invitesLeft: number | null | undefined) =>
    mount(<ManageProfilesScreen nav={noFamilyNav} />, { profiles: [], endedAtEighteen: [{ ...ENDED, invitesLeft }] });
  const handover = async (invitesLeft: number | null) =>
    mount(<HandoverScreen nav={noFamilyNav} profileId="profile-riya-0001" />, { profiles: [], endedAtEighteen: [{ ...ENDED, invitesLeft }] });

  it.each([
    [2, 'You can send 2 more invites'],
    [1, 'You can send 1 more invite'],
  ])('says %i on the row and above the number', async (n, text) => {
    await list(n);
    await waitFor(() => id('ended-invites-profile-riya-0001'));
    expect(screen.getByText(text)).toBeTruthy();
    await cleanup();
    await handover(n);
    await waitFor(() => id('handover-phone'));
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('says nothing when no cap applies', async () => {
    for (const n of [null, undefined]) {
      await list(n);
      await waitFor(() => id('ended-resend-profile-riya-0001'));
      expect(maybe('ended-invites-profile-riya-0001')).toBeNull();
      await cleanup();
    }
  });

  it('offers no sending at 0', async () => {
    await list(0);
    await waitFor(() => id('ended-invites-profile-riya-0001'));
    expect(maybe('ended-resend-profile-riya-0001')).toBeNull();
    await cleanup();
    await handover(0);
    await waitFor(() => id('handover-no-invites'));
    expect(maybe('handover-phone')).toBeNull();
    expect(maybe('handover-start-button')).toBeNull();
  });
});

describe('a claim waiting for someone already signed in', () => {
  const session = () => ({ kind: 'phone' as const, userId: USER, phone: '+919000000310' });
  const auth = () => ({ getSession: vi.fn(session), signInWithPhone: vi.fn(async () => undefined) });
  const waiting = () => vi.fn(async () => ({ claimAvailable: true }));
  const resume = async () => {
    await act(async () => {
      emitAppState('background');
      emitAppState('active');
    });
  };

  it('is offered when the app opens', async () => {
    await mount(<SignedInClaim account={waiting()} auth={auth()} />);
    await waitFor(() => id('claim-step'));
  });

  it('is found on a return to the app, and "Not now" holds for later returns', async () => {
    let value = false;
    const account = vi.fn(async () => ({ claimAvailable: value }));
    await mount(<SignedInClaim account={account} auth={auth()} />);
    await waitFor(() => expect(account).toHaveBeenCalledTimes(1));
    expect(maybe('claim-step')).toBeNull();
    value = true;
    await resume();
    await waitFor(() => id('claim-step'));
    await fireEvent.press(id('claim-skip'));
    expect(maybe('claim-step')).toBeNull();
    await resume();
    expect(account).toHaveBeenCalledTimes(3);
    expect(maybe('claim-step')).toBeNull();
    // Gone, then a new handover: offered again.
    value = false;
    await resume();
    value = true;
    await resume();
    await waitFor(() => id('claim-step'));
  });

  it('claims from there: the new session keeps the app open, and says how to let a parent back', async () => {
    const a = auth();
    await mount(<SignedInClaim account={waiting()} auth={a} />, { claim: 'ok' });
    await waitFor(() => id('claim-step'));
    await fireEvent.press(id('claim-dob'));
    await fireEvent.press(screen.getByText(t('s03.dobDone')));
    await fireEvent.changeText(id('claim-code'), 'K7M3QX9R');
    await fireEvent.press(id('claim-submit'));
    await waitFor(() => id('keep-step'));
    expect(a.signInWithPhone).toHaveBeenCalledWith(expect.objectContaining({ onboarding: 'done', patientProfileId: 'profile-riya-0001', accessToken: 'preview-access', userId: USER }));
    await fireEvent.press(id('claimed-continue'));
    expect(maybe('signed-in-claim')).toBeNull();
  });

  it('stays quiet when the account cannot be read, and for a session that is not a phone one', async () => {
    const failing = vi.fn(async () => {
      throw new Error('offline');
    });
    await mount(<SignedInClaim account={failing} auth={auth()} />);
    await waitFor(() => expect(failing).toHaveBeenCalled());
    expect(maybe('claim-step')).toBeNull();
    await cleanup();
    const account = waiting();
    await mount(<SignedInClaim account={account} auth={{ ...auth(), getSession: vi.fn(() => ({ kind: 'email' as never, userId: USER })) }} />);
    expect(account).not.toHaveBeenCalled();
  });
});
