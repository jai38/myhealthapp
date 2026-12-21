// Today's recovery-code reminder (owner, 21 Dec 2026): shows until a code is set, Not now hides it for the
// session, Set it up opens the recovery screen. Synthetic data only.
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { RecoveryReminderCard, needsRecoveryReminder, resetRecoveryReminderSession, useRecoveryReminder } from '../../features/security/RecoveryReminder';

const account = (state: 'none' | 'set' | 'unconfirmed' | 'used') => ({ hasRecoveryCode: state === 'set', recoveryCode: { state } }) as never;

function Harness({ api, onSetUp = () => {}, enabled = true }: { api: Parameters<typeof useRecoveryReminder>[0]; onSetUp?: () => void; enabled?: boolean }) {
  const r = useRecoveryReminder(api, enabled);
  return <ThemeProvider scheme="light">{r.show ? <RecoveryReminderCard onSetUp={onSetUp} onNotNow={r.dismiss} /> : null}</ThemeProvider>;
}

beforeEach(() => resetRecoveryReminderSession());

describe('recovery-code reminder on Today', () => {
  it('is wanted until the code is set', () => {
    expect(needsRecoveryReminder('none')).toBe(true);
    expect(needsRecoveryReminder('unconfirmed')).toBe(true);
    expect(needsRecoveryReminder('used')).toBe(true);
    expect(needsRecoveryReminder('set')).toBe(false);
  });

  it('shows the card with the one-line warning, and Set it up opens the flow', async () => {
    const onSetUp = vi.fn();
    await render(<Harness api={{ account: async () => account('none') }} onSetUp={onSetUp} />);
    expect(await screen.findByTestId('today-recovery-card')).toBeTruthy();
    expect(screen.getByTestId('today-recovery-card-body')).toHaveTextContent('If you lose this number, you may lose your account.');
    await fireEvent.press(screen.getByText('Set it up'));
    expect(onSetUp).toHaveBeenCalledTimes(1);
  });

  it('Not now hides it for the rest of the session', async () => {
    await render(<Harness api={{ account: async () => account('unconfirmed') }} />);
    await fireEvent.press(await screen.findByText('Not now'));
    expect(screen.queryByTestId('today-recovery-card')).toBeNull();
  });

  it('shows nothing once a code is set, when it cannot be read, or for a profile that is not your own', async () => {
    const api = { account: vi.fn(async () => account('set')) };
    await render(<Harness api={api} />);
    await waitFor(() => expect(api.account).toHaveBeenCalled());
    expect(screen.queryByTestId('today-recovery-card')).toBeNull();
    await render(<Harness api={{ account: async () => { throw new Error('offline'); } }} />);
    expect(screen.queryByTestId('today-recovery-card')).toBeNull();
    await render(<Harness api={{ account: async () => account('none') }} enabled={false} />);
    expect(screen.queryByTestId('today-recovery-card')).toBeNull();
  });
});
