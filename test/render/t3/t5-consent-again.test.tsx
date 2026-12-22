// T5-02: after a withdrawal and Reactivate the server answers 403 CONSENT_REQUIRED; the app must ask again and post
// the grant. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

vi.mock('../../../services/config/phoneSignIn', () => ({ isPhoneSignInEnabled: () => true }));

import { ThemeProvider } from '../../../design/theme';
import { ApiClient } from '../../../services/api/client';
import { authService } from '../../../services/auth/auth-service';
import { ReconsentGate } from '../../../features/consent/ReconsentGate';

const json = (status: number, body: unknown) =>
  ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body), clone() { return this; }, headers: { get: () => null } }) as unknown as Response;

const signIn = () =>
  authService.signInWithPhone({ accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 900_000, userId: 'usr_t5', patientProfileId: 'pat_t5', profileComplete: true, onboarding: 'done' });

afterEach(async () => {
  await authService.logout();
});

const gate = (client: unknown) => (
  <ThemeProvider scheme="light">
    <ReconsentGate client={client as never} />
  </ThemeProvider>
);

describe('T5-02 consent after a withdrawal', () => {
  it('an account with no consent on record is asked, and agreeing posts the grant', async () => {
    await signIn();
    const client = {
      account: vi.fn(async () => ({ profileComplete: true })),
      grantHealthDataConsent: vi.fn(async () => ({})),
      withdrawHealthDataConsent: vi.fn(),
    };
    await render(gate(client));
    await fireEvent.press(await screen.findByTestId('reconsent-agree'));
    await waitFor(() => expect(client.grantHealthDataConsent).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId('reconsent-agree')).toBeNull());
  });

  it('a 403 CONSENT_REQUIRED from any request opens the sheet', async () => {
    await signIn();
    const client = {
      account: vi.fn(async () => {
        throw new Error('offline');
      }),
      grantHealthDataConsent: vi.fn(),
      withdrawHealthDataConsent: vi.fn(),
    };
    await render(gate(client));
    expect(screen.queryByTestId('reconsent-agree')).toBeNull();
    global.fetch = vi.fn().mockResolvedValue(json(403, { error: { code: 'CONSENT_REQUIRED', message: 'x' } })) as never;
    await new ApiClient({ baseUrl: 'http://localhost/api' }).get('/today').catch(() => undefined);
    expect(await screen.findByTestId('reconsent-agree')).toBeTruthy();
  });
});
