// T3-27 and T3-29. Synthetic data only.
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../../design/theme';
import { DoseUpdateSheet } from '../../../features/today/DoseUpdateSheet';
import { SigninFlow } from '../../../features/signin/SigninFlow';

describe('T3-27 the app was closed during the steps after sign-up', () => {
  it('reopens at the lock offer, not at Today', async () => {
    const auth = {
      getSession: () => ({ kind: 'phone', userId: 'usr_t3', patientProfileId: 'pat_t3', profileComplete: true, onboarding: 'pending', accessToken: 'a' }),
      finishOnboarding: vi.fn(),
    };
    await render(
      <ThemeProvider scheme="light">
        <SigninFlow resume deps={{ auth: auth as never }} />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('a01-not-now')).toBeTruthy();
    expect(auth.finishOnboarding).not.toHaveBeenCalled();
  });
});

describe('T3-29 the phone clock is behind', () => {
  it('says why Save is off', async () => {
    const dose = { courseId: 'c1', nameAsWritten: 'Testmed A', scheduledDate: '2026-12-22', scheduledTime: '08:00', displayTime: '08:00', scheduledAt: '2026-12-22T02:30:00.000Z', status: 'DUE_NOW', entry: null };
    await render(
      <ThemeProvider scheme="light">
        <DoseUpdateSheet dose={dose as never} nowMs={Date.parse('2026-12-22T02:20:00.000Z')} offline={false} formatTime={() => '7:50 AM'} zone="Asia/Kolkata" onClose={() => undefined} onSave={async () => undefined} initialDraft={{ choice: 'took', when: 'scheduled', otherTime: null, reason: null }} />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('dose-update-clock')).toBeTruthy();
  });
});
