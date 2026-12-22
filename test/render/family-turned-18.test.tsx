// Turning 18 (owner decision, 22 Dec 2026): the guardian's access ends; the profile waits to be claimed and the only
// action left is "Resend invite". Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { FAKE_MOM, createFakeFamilyApi, type FakeFamilyOptions } from '../../services/family/family-fake';
import type { EndedDependent } from '../../services/family/family-types';
import { FamilyApiProvider } from '../../features/family/FamilyApiContext';
import { ManageProfilesScreen } from '../../features/family/ManageProfilesScreen';
import { HandoverScreen } from '../../features/family/HandoverScreen';
import { AfterClaimStep } from '../../features/family/AfterClaimStep';
import { AddAdultScreen } from '../../features/family/AddAdultScreen';
import { ApiError } from '../../services/api/client';
import { TurnedEighteenNotice } from '../../features/family/ViewingBar';
import { noFamilyNav } from '../../features/family/familyNav';

const id = (s: string) => screen.getByTestId(s);
const maybe = (s: string) => screen.queryByTestId(s);
const ENDED: EndedDependent = { profileId: 'profile-riya-0001', name: 'Riya Test', claimStatus: 'INVITE_SENT', phoneMasked: '+91 ••••• ••310', inviteExpiresAt: '2027-01-05T10:00:00.000Z', sentByYou: true };

afterEach(async () => {
  await cleanup();
});

async function mount(ui: React.ReactElement, opts: FakeFamilyOptions = {}) {
  const api = createFakeFamilyApi(opts);
  await render(
    <ThemeProvider scheme="light">
      <FamilyApiProvider api={api}>{ui}</FamilyApiProvider>
    </ThemeProvider>,
  );
  return api;
}

describe('Family & profiles after a dependent turns 18', () => {
  it('shows the waiting row with Resend invite only: no way into the profile', async () => {
    const toLink = vi.fn();
    const toHandover = vi.fn();
    await mount(<ManageProfilesScreen nav={{ ...noFamilyNav, toLink, toHandover }} />, { profiles: [], endedAtEighteen: [ENDED] });
    await waitFor(() => id('ended-profile-riya-0001'));
    expect(screen.getByText('Turned 18 · waiting for Riya to claim')).toBeTruthy();
    expect(maybe('profile-row-profile-riya-0001')).toBeNull();
    expect(maybe('ended-row-profile-riya-0001-press')).toBeNull();
    expect(maybe('manage-empty')).toBeNull();
    await fireEvent.press(id('ended-resend-profile-riya-0001'));
    expect(toHandover).toHaveBeenCalledWith('profile-riya-0001');
    expect(toLink).not.toHaveBeenCalled();
  });

  it('Resend invite asks for the number again and makes a new code', async () => {
    const api = await mount(<HandoverScreen nav={noFamilyNav} profileId="profile-riya-0001" />, { profiles: [FAKE_MOM], endedAtEighteen: [{ ...ENDED, claimStatus: 'NOT_CLAIMED', phoneMasked: null, sentByYou: null }] });
    const start = vi.spyOn(api, 'startHandover');
    await waitFor(() => id('handover-phone'));
    expect(maybe('handover-gone')).toBeNull();
    expect(maybe('handover-not-yet')).toBeNull();
    await fireEvent.changeText(id('handover-phone'), '9000000310');
    await fireEvent.press(id('handover-start-button'));
    await waitFor(() => id('handover-code'));
    expect(start).toHaveBeenCalledWith('profile-riya-0001', '+919000000310');
  });

  it('while an invite of yours is pending you can send it again; the other guardian’s can only be objected to', async () => {
    const pending = { status: 'PENDING' as const, requestId: 'r1', phoneMasked: '+91 ••••• ••310', startedByYou: true, startedByName: null, startedAt: '2026-12-22T08:00:00.000Z', expiresAt: '2027-01-05T08:00:00.000Z', claimableAfter: null, canCancel: true, canObject: false };
    await mount(<HandoverScreen nav={noFamilyNav} profileId="profile-riya-0001" />, { profiles: [], endedAtEighteen: [ENDED], handover: pending });
    await waitFor(() => id('handover-pending'));
    expect(id('handover-phone')).toBeTruthy();
    await cleanup();
    await mount(<HandoverScreen nav={noFamilyNav} profileId="profile-riya-0001" />, { profiles: [], endedAtEighteen: [ENDED], handover: { ...pending, startedByYou: false, startedByName: 'Ravi Test', canCancel: false, canObject: true } });
    await waitFor(() => id('handover-object'));
    expect(maybe('handover-phone')).toBeNull();
  });

  it('the notice is one plain line that can be dismissed', async () => {
    const dismiss = vi.fn();
    await mount(<TurnedEighteenNotice notice={{ kind: 'turned_18', name: 'Riya Test' }} onDismiss={dismiss} topInset={0} />);
    expect(screen.getByText('Riya turned 18, so you’re back on your own profile.')).toBeTruthy();
    await fireEvent.press(id('family-turned18-ok'));
    expect(dismiss).toHaveBeenCalled();
  });

  it('says "Send invite" when none was sent yet', async () => {
    await mount(<ManageProfilesScreen nav={noFamilyNav} />, { profiles: [], endedAtEighteen: [{ ...ENDED, claimStatus: 'NOT_CLAIMED' }] });
    await waitFor(() => id('ended-profile-riya-0001'));
    expect(screen.getByText('Send invite')).toBeTruthy();
    expect(screen.queryByText('Resend invite')).toBeNull();
  });

  it('after a claim, tells the young adult a parent can send a request', async () => {
    const done = vi.fn();
    await mount(<AfterClaimStep onDone={done} />);
    expect(screen.getByText(/they can send you a request/)).toBeTruthy();
    await fireEvent.press(id('claimed-continue'));
    expect(done).toHaveBeenCalled();
  });

  it('the store review account is told family profiles are not available', async () => {
    await mount(<AddAdultScreen nav={noFamilyNav} />, { failWith: { requestAdult: new ApiError(403, 'NOT_AVAILABLE_FOR_THIS_ACCOUNT', 'x') } });
    await fireEvent.changeText(id('add-adult-phone'), '9000000310');
    await fireEvent.changeText(id('add-adult-name'), 'Mom');
    await fireEvent.press(id('add-adult-level-VIEW'));
    await fireEvent.press(id('add-adult-send'));
    await waitFor(() => screen.getByText('Family profiles aren’t available on this account.'));
  });
});
