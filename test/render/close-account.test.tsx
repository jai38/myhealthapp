// Phase 10 T10: Deactivate and Delete (confirm, then re-check), the download offer, the waiting banner, the sign-in
// outcomes, the Sign Out sheet's "Deactivate instead", the Today card and the "Account paused" line. Synthetic data
// only. Every new screen state draws in light and dark.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { en, t } from '../../design/strings';
import { familyApi } from '../../services/family/family-client';
import { CloseAccountFlow, type CloseAccountDeps, type CloseRequest } from '../../features/account/CloseAccountFlow';
import { SignOutSection } from '../../features/account/AccountSignOutSection';
import { SettingsScreen } from '../../features/settings/SettingsScreen';
import { ScheduleBackCardView, useScheduleBack } from '../../features/today/ScheduleBackCard';
import { PROFILE_SCREEN_STATES, ProfileScreensPreview } from '../../features/dev-preview/ProfileScreensPreview';
import { SigninFlow } from '../../features/signin/SigninFlow';
import type { SigninDeps } from '../../features/signin/SigninFlow';
import { PhoneAuthError } from '../../services/auth/phone-auth-client';
import { renderPreview } from './support/renderPreview';

// The deletion warning is asked for while the family list is not loaded (T07-01): these accounts have no child.
beforeEach(() => {
  vi.spyOn(familyApi, 'deletionWarning').mockResolvedValue({ deletesChildProfiles: false } as Awaited<ReturnType<typeof familyApi.deletionWarning>>);
});

const THEMES: ThemeName[] = ['light', 'dark'];
const noop = () => {};
const has = (s: string) => new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const withTheme = (theme: ThemeName, node: React.ReactElement) => <ThemeProvider scheme={theme}>{node}</ThemeProvider>;

afterEach(async () => {
  await cleanup();
  vi.restoreAllMocks();
});

function closeDeps(over: Partial<CloseAccountDeps['client']> = {}, recheck: CloseAccountDeps['recheck'] = async () => 'ok') {
  const client = {
    deactivate: vi.fn(async () => {}),
    requestDeletion: vi.fn(async () => ({ accountState: 'PENDING_DELETION' as const, purgeAfter: '2027-01-04T00:00:00.000Z' })),
    cancelDeletionWaiting: vi.fn(async () => {}),
    startDeletionExport: vi.fn(async () => ({ id: 'e1', status: 'queued' as const })),
    latestExport: vi.fn(async () => ({ id: 'e1', status: 'queued' as const })),
    ...over,
  };
  const order: string[] = [];
  const recheckFn = vi.fn(async (reason: string) => {
    order.push('recheck');
    return recheck(reason);
  });
  for (const k of ['deactivate', 'requestDeletion'] as const) {
    const orig = client[k] as () => Promise<unknown>;
    (client as Record<string, unknown>)[k] = vi.fn(async () => {
      order.push(k);
      return orig();
    });
  }
  const endSession = vi.fn(async () => {
    order.push('wipe');
  });
  const deps: Partial<CloseAccountDeps> = { client: client as never, recheck: recheckFn, endSession, now: () => new Date(2026, 11, 5, 12).getTime(), pollMs: 10 };
  return { deps, client, recheck: recheckFn, endSession, order };
}

function Host({ request, deps, onClose = noop }: { request: CloseRequest; deps: Partial<CloseAccountDeps>; onClose?: () => void }) {
  return <CloseAccountFlow request={request} onClose={onClose} deps={deps} />;
}

describe('Deactivate: confirm, then re-check, then wipe (AT-PR1-06 line, D2, D12)', () => {
  it('asks first; a cancelled re-check changes nothing; a good one deactivates then wipes', async () => {
    const results = ['cancelled', 'ok'] as const;
    let i = 0;
    const { deps, client, endSession, order } = closeDeps({}, async () => results[i++]!);
    await render(withTheme('light', <Host request="deactivate" deps={deps} />));
    expect(screen.getByText(en['deactivate.confirmTitle'])).toBeTruthy();
    expect(screen.getByText(en['deactivate.lead'])).toBeTruthy();
    expect(client.deactivate).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('deactivate-confirm'));
    expect(await screen.findByTestId('deactivate-note')).toHaveTextContent(en['dev.recheckFailed']);
    expect(client.deactivate).not.toHaveBeenCalled();
    expect(endSession).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('deactivate-confirm'));
    await waitFor(() => expect(endSession).toHaveBeenCalledTimes(1));
    expect(order).toEqual(['recheck', 'recheck', 'deactivate', 'wipe']);
  });

  it('a phone with no screen lock says so and changes nothing; a failed call keeps the person signed in', async () => {
    const a = closeDeps({}, async () => 'noLock');
    await render(withTheme('light', <Host request="deactivate" deps={a.deps} />));
    await fireEvent.press(screen.getByTestId('deactivate-confirm'));
    expect(await screen.findByTestId('deactivate-note')).toHaveTextContent(en['dev.noScreenLock']);
    expect(a.client.deactivate).not.toHaveBeenCalled();
    await cleanup();

    const b = closeDeps({ deactivate: vi.fn(async () => { throw new PhoneAuthError('NETWORK', 0); }) });
    await render(withTheme('light', <Host request="deactivate" deps={b.deps} />));
    await fireEvent.press(screen.getByTestId('deactivate-confirm'));
    expect(await screen.findByTestId('deactivate-note')).toHaveTextContent(en['deactivate.failed']);
    expect(b.endSession).not.toHaveBeenCalled();
  });

  it('Cancel closes the sheet with nothing sent', async () => {
    const { deps, client, recheck } = closeDeps();
    const onClose = vi.fn();
    await render(withTheme('light', <Host request="deactivate" deps={deps} onClose={onClose} />));
    await fireEvent.press(screen.getByTestId('deactivate-cancel'));
    expect(onClose).toHaveBeenCalled();
    expect(recheck).not.toHaveBeenCalled();
    expect(client.deactivate).not.toHaveBeenCalled();
  });
});

describe('Delete: download offer, date message, re-check (AT-PR1-08, 13)', () => {
  it('re-checks first, then offers the download; Skip shows the date; Delete Account deletes, then wipes (AT-PR1-08)', async () => {
    const { deps, client, order } = closeDeps();
    await render(withTheme('dark', <Host request="delete" deps={deps} />));
    // Confirm first, then Face ID (PR-04): the full screen asks nothing until Continue is pressed.
    expect(await screen.findByText(en['delete.title'])).toBeTruthy();
    expect(order).toEqual([]);
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    expect(await screen.findByText(en['delete.downloadFirstTitle'])).toBeTruthy();
    expect(order).toEqual(['recheck']);
    await fireEvent.press(screen.getByTestId('delete-skip'));
    expect(await screen.findByTestId('delete-final-body')).toHaveTextContent(has('Your account will be permanently deleted on 4 Jan 2027.'));
    expect(client.requestDeletion).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('delete-account'));
    // One re-check for the whole Delete, before the offer: none again at the end.
    await waitFor(() => expect(order).toEqual(['recheck', 'requestDeletion', 'wipe']));
    expect(client.startDeletionExport).not.toHaveBeenCalled();
  });

  it('Download starts a forDeletion export, shows preparing, waits for ready, then Continue Deleting', async () => {
    const latest = vi.fn().mockResolvedValueOnce({ id: 'e1', status: 'building' }).mockResolvedValue({ id: 'e1', status: 'ready' });
    const { deps, client } = closeDeps({ latestExport: latest as never });
    await render(withTheme('light', <Host request="delete" deps={deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(screen.getByTestId('delete-download'));
    expect(client.startDeletionExport).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('delete-preparing')).toBeTruthy();
    // The deletion is not scheduled while the file is made.
    expect(client.requestDeletion).not.toHaveBeenCalled();
    expect(await screen.findByText(en['download.readyTitle'])).toBeTruthy();
    // T12: "Your file is ready" offers Download as well as Continue Deleting.
    expect(screen.getByTestId('delete-ready-download')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('delete-continue'));
    expect(screen.getByTestId('delete-final-body')).toBeTruthy();
    expect(client.requestDeletion).not.toHaveBeenCalled();
  });

  it('a file already being made counts as preparing; a limit and a failure show their notes', async () => {
    const a = closeDeps({ startDeletionExport: vi.fn(async () => { throw new PhoneAuthError('EXPORT_IN_PROGRESS', 409); }) as never });
    await render(withTheme('light', <Host request="delete" deps={a.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(screen.getByTestId('delete-download'));
    expect(await screen.findByTestId('delete-preparing')).toBeTruthy();
    await cleanup();
    const b = closeDeps({ startDeletionExport: vi.fn(async () => { throw new PhoneAuthError('RATE_LIMITED', 429); }) as never });
    await render(withTheme('light', <Host request="delete" deps={b.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(screen.getByTestId('delete-download'));
    expect(await screen.findByTestId('delete-note')).toHaveTextContent(en['delete.exportLimit']);
    await cleanup();
    const c = closeDeps({ startDeletionExport: vi.fn(async () => { throw new PhoneAuthError('NETWORK', 0); }) as never });
    await render(withTheme('light', <Host request="delete" deps={c.deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    await fireEvent.press(screen.getByTestId('delete-download'));
    expect(await screen.findByTestId('delete-note')).toHaveTextContent(en['delete.exportFailed']);
  });

  it('a cancelled re-check on Continue stays on the Delete screen with nothing offered or sent', async () => {
    const { deps, client } = closeDeps({}, async () => 'cancelled');
    await render(withTheme('light', <Host request="delete" deps={deps} />));
    await fireEvent.press(await screen.findByTestId('delete-intro-continue'));
    expect(await screen.findByTestId('delete-note')).toHaveTextContent(en['dev.recheckFailed']);
    expect(screen.queryByText(en['delete.downloadFirstTitle'])).toBeNull();
    expect(client.startDeletionExport).not.toHaveBeenCalled();
    expect(client.requestDeletion).not.toHaveBeenCalled();
  });

  it('the final step: the red Delete Account is the main button and Cancel the quiet link under it (PF delfinal)', async () => {
    const { deps } = closeDeps();
    await render(withTheme('light', <Host request="continue-delete" deps={deps} />));
    const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(labels.indexOf(en['delete.action'])).toBeGreaterThanOrEqual(0);
    expect(labels.indexOf(en['delete.action'])).toBeLessThan(labels.indexOf(en['common.cancel']));
  });

  it('Deactivate: the action is the main button above the Cancel link (PF deactivate)', async () => {
    const { deps } = closeDeps();
    await render(withTheme('light', <Host request="deactivate" deps={deps} />));
    const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(labels.indexOf(en['deactivate.screenAction'])).toBeLessThan(labels.indexOf(en['common.cancel']));
  });

  it('a cancelled re-check at the end deletes nothing', async () => {
    const { deps, client, endSession } = closeDeps({}, async () => 'cancelled');
    await render(withTheme('light', <Host request="continue-delete" deps={deps} />));
    await fireEvent.press(screen.getByTestId('delete-account'));
    expect(await screen.findByTestId('delete-note')).toBeTruthy();
    expect(client.requestDeletion).not.toHaveBeenCalled();
    expect(endSession).not.toHaveBeenCalled();
  });
});

describe('Settings: deletion waiting banner (AT-PR1-19)', () => {
  const account = (extra: object = {}) => ({ phone: '+919999900001', profileComplete: true, hasRecoveryCode: false, ...extra });

  it('shows Continue and Cancel Deletion while the file is waited for; Continue opens the date message', async () => {
    const accountClient = { account: vi.fn(async () => account({ deletionWaiting: { exportId: 'e1' } })), cancelDeletionWaiting: vi.fn(async () => {}) };
    const { deps } = closeDeps();
    await render(withTheme('light', <SettingsScreen onBack={noop} onConsent={noop} accountClient={accountClient as never} closeDeps={deps} />));
    expect(await screen.findByTestId('settings-deletion-waiting')).toBeTruthy();
    expect(screen.getByText(en['delete.waitingTitle'])).toBeTruthy();
    await fireEvent.press(screen.getByTestId('settings-deletion-continue'));
    expect(await screen.findByTestId('delete-final-body')).toHaveTextContent(has('permanently deleted on 4 Jan 2027'));
  });

  it('Cancel Deletion tells the server and drops the banner; a failure keeps it with a note', async () => {
    const cancel = vi.fn().mockRejectedValueOnce(new PhoneAuthError('NETWORK', 0)).mockResolvedValue(undefined);
    const accountClient = { account: vi.fn(async () => account({ deletionWaiting: { exportId: 'e1' } })), cancelDeletionWaiting: cancel };
    await render(withTheme('dark', <SettingsScreen onBack={noop} onConsent={noop} accountClient={accountClient as never} closeDeps={closeDeps().deps} />));
    await fireEvent.press(await screen.findByTestId('settings-deletion-cancel'));
    expect(await screen.findByTestId('settings-deletion-waiting-failed')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('settings-deletion-cancel'));
    await waitFor(() => expect(screen.queryByTestId('settings-deletion-waiting')).toBeNull());
    expect(cancel).toHaveBeenCalledTimes(2);
  });

  it('no banner without a waiting file; the Deactivate and Delete rows open their flows', async () => {
    const accountClient = { account: vi.fn(async () => account()), cancelDeletionWaiting: vi.fn() };
    await render(withTheme('light', <SettingsScreen onBack={noop} onConsent={noop} accountClient={accountClient as never} closeDeps={closeDeps().deps} />));
    await waitFor(() => expect(accountClient.account).toHaveBeenCalled());
    expect(screen.queryByTestId('settings-deletion-waiting')).toBeNull();
    expect(screen.getByTestId('settings-close-difference')).toHaveTextContent(en['deactivate.difference']);
    await fireEvent.press(screen.getByTestId('settings-row-deactivate'));
    expect(await screen.findByTestId('deactivate-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('deactivate-cancel'));
    await fireEvent.press(screen.getByTestId('settings-row-delete'));
    expect(await screen.findByTestId('delete-intro')).toBeTruthy();
  });
});

describe('Sign Out sheet: "Deactivate instead" (PR-01 §2)', () => {
  const props = { isConfirmingSignOut: true, isSigningOut: false, onRequestSignOut: noop, onCancelSignOut: noop, onConfirmSignOut: noop };
  for (const theme of THEMES) {
    it(`shows the line and opens Deactivate in ${theme}`, async () => {
      const onInstead = vi.fn();
      await render(withTheme(theme, <SignOutSection {...props} onDeactivateInstead={onInstead} />));
      expect(screen.getByText(en['profile.signOutDeactivateLead'])).toBeTruthy();
      await fireEvent.press(screen.getByTestId('profile-sign-out-deactivate'));
      expect(onInstead).toHaveBeenCalledTimes(1);
    });
  }
  it('N01: warns what is lost when dose updates are waiting, and says nothing when none are', async () => {
    await render(withTheme('light', <SignOutSection {...props} unsentCount={2} />));
    expect(screen.getByTestId('profile-sign-out-unsent')).toHaveTextContent('2 dose updates on this phone haven’t been sent yet. If you sign out now, they will be lost.');
    await render(withTheme('light', <SignOutSection {...props} unsentCount={1} />));
    expect(screen.getByTestId('profile-sign-out-unsent')).toHaveTextContent(en['edge.signOutUnsentOne']);
    await render(withTheme('light', <SignOutSection {...props} unsentCount={0} />));
    expect(screen.queryByTestId('profile-sign-out-unsent')).toBeNull();
  });

  it('is left out for sessions that cannot deactivate', async () => {
    await render(withTheme('light', <SignOutSection {...props} />));
    expect(screen.queryByTestId('profile-sign-out-instead')).toBeNull();
  });
});

// ---- Sign-in outcomes -------------------------------------------------------------------------------------

const NOW = new Date(2026, 11, 5, 10).getTime();
const SIGNED_IN = { status: 'SIGNED_IN' as const, isNewUser: false, profileComplete: true, accessToken: 'a', refreshToken: 'r', expiresAt: NOW + 900_000, deviceId: 'd' };
const inactive = (status: 'REACTIVATE_REQUIRED' | 'RESTORE_REQUIRED') => ({ status, needsSecondFactor: false, actionToken: 'tok', ...(status === 'RESTORE_REQUIRED' ? { purgeAfter: new Date(2027, 0, 4, 12).toISOString() } : {}) });

function signinDeps(over: Record<string, unknown> = {}) {
  const client = {
    requestCode: vi.fn(async () => ({ requestId: 'req-1', codeLength: 6, expiresInSeconds: 600, resendAfterSeconds: 30, channel: 'WHATSAPP' })),
    delivery: vi.fn(async () => ({ delivery: 'DELIVERED' })),
    verify: vi.fn(async () => inactive('REACTIVATE_REQUIRED')),
    secondFactor: vi.fn(),
    me: vi.fn(async () => ({ userId: 'u1', patientProfileId: 'p1', phone: '+919876543210', profileComplete: true })),
    reactivate: vi.fn(async () => SIGNED_IN),
    restore: vi.fn(async () => SIGNED_IN),
    deleteInstead: vi.fn(async () => ({ accountState: 'PENDING_DELETION', purgeAfter: new Date(2027, 0, 4, 12).toISOString() })),
    keepDeletion: vi.fn(async () => ({ accountState: 'PENDING_DELETION' })),
    ...over,
  };
  let session: unknown = null;
  const auth = {
    signInWithPhone: vi.fn(async (s: object) => (session = { ...s, kind: 'phone' }) as never),
    markProfileComplete: vi.fn(),
    finishOnboarding: vi.fn(async () => {}),
    getSession: vi.fn(() => session as never),
    logout: vi.fn(async () => {}),
  };
  const deps: Partial<SigninDeps> = {
    client: client as never,
    auth: auth as never,
    installId: async () => '00000000-0000-4000-8000-000000000001',
    readClipboard: async () => 'Your Ayoreni code is 123 456.',
    openSupport: vi.fn(),
    now: () => NOW,
    pollMs: 20,
  };
  return { deps, client, auth };
}

async function toCode(deps: Partial<SigninDeps>) {
  await render(<SigninFlow deps={deps} />);
  await fireEvent.changeText(screen.getByTestId('s01-number'), '+91 98765 43210');
  await fireEvent.press(screen.getByTestId('s01-terms'));
  await fireEvent.press(screen.getByTestId('s01-continue'));
  await screen.findByTestId('s02');
  await fireEvent.press(screen.getByTestId('s02-paste'));
}

describe('Sign-in to a closed account: never silent (AT-PR1-09, 14, 16, 18)', () => {
  it('a deactivated account asks Reactivate; nothing signs in before the tap, then it does', async () => {
    const { deps, client, auth } = signinDeps();
    await toCode(deps);
    expect(await screen.findByTestId('cb-reactivate')).toBeTruthy();
    expect(screen.getByText(en['deactivate.reactivateTitle'])).toBeTruthy();
    expect(auth.signInWithPhone).not.toHaveBeenCalled();
    expect(client.reactivate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('cb-reactivate-action'));
    await waitFor(() => expect(client.reactivate).toHaveBeenCalledWith('tok'));
    await waitFor(() => expect(auth.signInWithPhone).toHaveBeenCalledTimes(1));
  });

  it('Delete Instead schedules the deletion with no session and shows the date', async () => {
    const { deps, client, auth } = signinDeps();
    await toCode(deps);
    await fireEvent.press(await screen.findByTestId('cb-delete-instead'));
    expect(await screen.findByTestId('cb-closing')).toHaveTextContent(has('permanently deleted on 4 Jan 2027'));
    expect(client.deleteInstead).toHaveBeenCalledWith('tok');
    expect(auth.signInWithPhone).not.toHaveBeenCalled();
  });

  it('a waiting deletion asks Restore with its date; Keep Deletion changes nothing and signs nobody in', async () => {
    const { deps, client, auth } = signinDeps({ verify: vi.fn(async () => inactive('RESTORE_REQUIRED')) });
    await toCode(deps);
    expect(await screen.findByTestId('cb-restore')).toHaveTextContent(has('waiting to be deleted on 4 Jan 2027'));
    await fireEvent.press(screen.getByTestId('cb-keep-deletion'));
    expect(await screen.findByTestId('cb-closing')).toHaveTextContent(has('4 Jan 2027'));
    expect(client.keepDeletion).toHaveBeenCalledWith('tok');
    expect(client.restore).not.toHaveBeenCalled();
    expect(auth.signInWithPhone).not.toHaveBeenCalled();
  });

  it('"This isn\'t my account" shows the date and gives no way into the old account', async () => {
    const { deps, client, auth } = signinDeps({ verify: vi.fn(async () => inactive('RESTORE_REQUIRED')) });
    await toCode(deps);
    await fireEvent.press(await screen.findByTestId('cb-not-mine'));
    expect(await screen.findByTestId('cb-not-mine-screen')).toHaveTextContent(has('You can create a new account with it after 4 Jan 2027.'));
    expect(screen.queryByTestId('cb-restore-action')).toBeNull();
    expect(client.restore).not.toHaveBeenCalled();
    expect(auth.signInWithPhone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('cb-not-mine-back'));
    expect(await screen.findByTestId('cb-restore')).toBeTruthy();
  });

  it('on a new phone the recovery code comes first, then Restore; Restore signs in on a tap', async () => {
    const { deps, client, auth } = signinDeps({
      verify: vi.fn(async () => ({ status: 'SECOND_FACTOR_REQUIRED', needsSecondFactor: true, secondFactorToken: 'sf', methods: ['RECOVERY_CODE'], expiresInSeconds: 600, withoutCode: 'RECORDS_HIDDEN' })),
      secondFactor: vi.fn(async () => inactive('RESTORE_REQUIRED')),
    });
    await toCode(deps);
    await fireEvent.press(await screen.findByTestId('a03-recovery'));
    expect(client.restore).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('a02-input'), 'k7qf29xdm4pn8rwc');
    await fireEvent.press(screen.getByTestId('a02-submit'));
    expect(await screen.findByTestId('cb-restore')).toBeTruthy();
    expect(auth.signInWithPhone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('cb-restore-action'));
    await waitFor(() => expect(client.restore).toHaveBeenCalledWith('tok'));
    await waitFor(() => expect(auth.signInWithPhone).toHaveBeenCalledTimes(1));
  });

  it('a used token and a restore after the 30 days end the prompt with a way back to sign-in', async () => {
    const a = signinDeps({ reactivate: vi.fn(async () => { throw new PhoneAuthError('ACTION_TOKEN_EXPIRED', 410); }) });
    await toCode(a.deps);
    await fireEvent.press(await screen.findByTestId('cb-reactivate-action'));
    expect(await screen.findByTestId('cb-note')).toHaveTextContent(en['comeback.expired']);
    expect(screen.queryByTestId('cb-reactivate-action')).toBeNull();
    await fireEvent.press(screen.getByTestId('cb-sign-in-again'));
    expect(await screen.findByTestId('s01')).toBeTruthy();
    await cleanup();

    const b = signinDeps({ verify: vi.fn(async () => inactive('RESTORE_REQUIRED')), restore: vi.fn(async () => { throw new PhoneAuthError('NOT_FOUND', 404); }) });
    await toCode(b.deps);
    await fireEvent.press(await screen.findByTestId('cb-restore-action'));
    expect(await screen.findByTestId('cb-note')).toHaveTextContent(en['comeback.gone']);
    await cleanup();

    const c = signinDeps({ reactivate: vi.fn(async () => { throw new PhoneAuthError('NETWORK', 0); }) });
    await toCode(c.deps);
    await fireEvent.press(await screen.findByTestId('cb-reactivate-action'));
    expect(await screen.findByTestId('cb-note')).toHaveTextContent(en['comeback.failed']);
    expect(screen.getByTestId('cb-reactivate-action')).toBeTruthy();
  });
});

// ---- Today card (AT-PR1-16) -----------------------------------------------------------------------------------

describe('Today "Your schedule is back"', () => {
  for (const theme of THEMES) {
    it(`draws with Check Schedule and Turn On All in ${theme}`, async () => {
      const onCheck = vi.fn();
      const onAll = vi.fn();
      await render(withTheme(theme, <ScheduleBackCardView busy={false} failed={false} onCheck={onCheck} onTurnOnAll={onAll} />));
      expect(screen.getByText(en['pause.scheduleBackTitle'])).toBeTruthy();
      await fireEvent.press(screen.getByTestId('today-schedule-back-action'));
      await fireEvent.press(screen.getByTestId('today-schedule-back-secondary'));
      expect(onCheck).toHaveBeenCalledTimes(1);
      expect(onAll).toHaveBeenCalledTimes(1);
    });
  }

  it('shows nothing turned on by itself: the card appears with the item and reminders stay as the server has them', async () => {
    await renderPreview('today', 'scheduleBack');
    expect(await screen.findByTestId('today-schedule-back')).toBeTruthy();
    expect(screen.getByText(en['pause.scheduleBackTitle'])).toBeTruthy();
  }, 20000);

  it('is not on Today without the item', async () => {
    await renderPreview('today', 'returning');
    expect(screen.queryByTestId('today-schedule-back')).toBeNull();
  }, 20000);

  it('Turn On All switches each medicine on with one tap each; Check Schedule dismisses the item only', async () => {
    const { feedStore } = await import('../../services/notifications/feed-store');
    const { scheduleItem } = await import('../../features/dev-preview/notificationCentreFake');
    // renderPreview resets the module registry, so the hook comes from the same registry as the feed store.
    const { useScheduleBack: useSB } = await import('../../features/today/ScheduleBackCard');
    feedStore.setFeed({ count: 1, unreadCount: 1, attention: [scheduleItem()], updates: [] }, NOW);
    const sched = (on: boolean) => ({ version: 1, asNeeded: false, times: ['08:00'], days: [], intervalDays: null, everyHours: null, startDate: '2026-10-01', endDate: null, timeZone: 'Asia/Kolkata', remindersOn: on });
    const course = (id: string, on: boolean) => ({ id, nameAsWritten: `Testmed ${id}`, strength: null, status: 'ACTIVE', whenNeeded: false, schedule: sched(on) });
    const medicines = {
      listCourses: vi.fn(async () => ({ courses: [course('a', false), course('b', false), course('c', true)], counts: { scheduled: 3, paused: 0, history: 0 } })),
      setReminders: vi.fn(async (id: string) => ({ id, schedule: sched(true) })),
    };
    const api = { dismiss: vi.fn(async (id: string) => ({ id })) };
    let hook!: ReturnType<typeof useScheduleBack>;
    function Probe() {
      hook = useSB({ api: api as never, medicines: medicines as never });
      return null;
    }
    await render(<Probe />);
    expect(hook.item?.type).toBe('schedule_back');
    // Showing the card turned nothing on.
    expect(medicines.setReminders).not.toHaveBeenCalled();
    await act(async () => {
      await hook.turnOnAll();
    });
    expect(medicines.setReminders.mock.calls.map((c) => c[0]).sort()).toEqual(['a', 'b']);
    expect(api.dismiss).toHaveBeenCalledTimes(1);
    expect(hook.item).toBeNull();
    feedStore.clear();
  });
});

// ---- Account paused (AT-PR1-16) ---------------------------------------------------------------------------------

describe('"Account paused" line in Medicines and History', () => {
  it('shows the span on Scheduled and on History, and nowhere without a pause', async () => {
    await renderPreview('medicines', 'accountPaused');
    expect(await screen.findByTestId('med-account-paused')).toHaveTextContent(has('Account paused 1–20 Oct'));
    await cleanup();
    await renderPreview('medicines', 'accountPaused-history');
    expect(await screen.findByTestId('med-account-paused')).toHaveTextContent(has('Account paused 1–20 Oct'));
    await cleanup();
    await renderPreview('medicines', 'list');
    await screen.findByTestId('med-list');
    expect(screen.queryByTestId('med-account-paused')).toBeNull();
  });
});

// ---- Every new state, light and dark ----------------------------------------------------------------------

describe('Close account previews: every state, light and dark', () => {
  const states = Object.keys(PROFILE_SCREEN_STATES).filter((k) => k.startsWith('ca-'));
  it('has every §10 Close account state', () => {
    expect(states).toEqual(
      expect.arrayContaining(['ca-default', 'ca-deactivate', 'ca-delete-offer', 'ca-delete-preparing', 'ca-delete-ready', 'ca-delete-final', 'ca-waiting']),
    );
  });
  for (const theme of THEMES) {
    for (const state of states) {
      it(`${state} draws in ${theme}`, async () => {
        await render(<ProfileScreensPreview state={state} theme={theme} />);
        expect(screen.getByTestId(PROFILE_SCREEN_STATES[state]!.root)).toBeTruthy();
      });
    }
  }
  it('every string the screens use is in the catalog', () => {
    for (const key of ['delete.confirmTitle', 'delete.downloadFirstBody', 'comeback.failed', 'pause.pausedDay'] as const) expect(t(key)).not.toBe(key);
  });
});
