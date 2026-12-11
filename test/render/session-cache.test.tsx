// The in-memory Today and Medications caches belong to the signed-in person. After a sign-out, or a
// sign-in as another number on the same phone, the next person's first render shows none of the last
// person's doses or medicines. Synthetic data only.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { authService, type UserSession } from '../../services/auth/auth-service';
import { createSessionCache } from '../../services/auth/session-cache';
import { ConnectivityContext } from '../../services/network/useConnectivity';
import { installPreviewApi } from '../../features/dev-preview/previewApi';
import { previewScenario } from '../../features/dev-preview/fixtures';
import { createFakeMedicines, fakeSeed } from '../../features/dev-preview/medicinesFake';
import { todayFake } from '../../features/dev-preview/todayFixtures';
import HomeScreen from '../../features/today/HomeScreen';
import { MedicationsContainer } from '../../features/medicines/MedicationsScreen';
import { MedicineNoticeStore } from '../../features/medicines/medicineNotice';
import { ApiError } from '../../services/api/client';

const NOW = Date.parse('2026-11-06T10:30:00+05:30');
const now = () => NOW;
const session = (userId: string, fullName: string): UserSession => ({
  userId,
  email: `${userId}@example.invalid`,
  fullName,
  patientProfileId: `p-${userId}`,
  accessToken: 'not-a-real-token',
  expiresAt: 4_102_444_800,
});
type Internals = { currentSession: UserSession | null; notifyListeners: () => void };
const signInAs = (s: UserSession | null) =>
  act(async () => {
    const i = authService as unknown as Internals;
    i.currentSession = s;
    i.notifyListeners();
  });

const A = session('user-a', 'Asha Test');
const B = session('user-b', 'Bina Test');
const noop = { openCourse: () => {}, schedule: () => {}, record: () => {}, scan: () => {} };
const wrap = (node: React.ReactNode, offline = false) => (
  <ThemeProvider scheme="light">
    <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>{node}</ConnectivityContext.Provider>
  </ThemeProvider>
);

let restore: (() => void) | null = null;
beforeEach(() => {
  restore = installPreviewApi(previewScenario('today', 'returning'));
});
afterEach(async () => {
  restore?.();
  await signInAs(null);
});

describe('session cache', () => {
  it('is emptied when the user changes or the session ends, and never shows A to B', async () => {
    await signInAs(A);
    const cache = createSessionCache<string>();
    cache.set('k', 'A data');
    expect(cache.get('k')).toBe('A data');
    // A refreshed token for the same person keeps it.
    await signInAs({ ...A, accessToken: 'another-token' });
    expect(cache.get('k')).toBe('A data');
    await signInAs(B);
    expect(cache.get('k')).toBeUndefined();
    cache.set('k', 'B data');
    await signInAs(null);
    expect(cache.get('k')).toBeUndefined();
    await signInAs(A);
    expect(cache.get('k')).toBeUndefined();
  });
});

describe('Today after another person signs in', () => {
  it('B (offline, nothing loadable) sees none of A\'s doses on the first render', async () => {
    await signInAs(A);
    const a = await render(wrap(<HomeScreen api={todayFake('returning').api} now={now} />));
    expect(await screen.findByTestId('today-hero')).toBeTruthy();
    expect(screen.getByText('Testmed B 20 mg')).toBeTruthy();
    await act(async () => {
      a.unmount();
    });
    expect(screen.queryAllByTestId('today-screen')).toHaveLength(0);

    await signInAs(B);
    const failing = todayFake('returning');
    failing.failWith = new ApiError(0, 'NETWORK_ERROR', 'offline');
    await render(wrap(<HomeScreen api={failing.api} now={now} />, true));
    await waitFor(() => expect(failing.calls.some((c) => c.method === 'getToday')).toBe(true));
    expect(screen.queryByText('Testmed B 20 mg')).toBeNull();
    expect(screen.queryByText('Testmed A 500 mg')).toBeNull();
    expect(screen.queryByTestId('today-hero')).toBeNull();
  });

  it('signing out while Today is open clears the doses at once', async () => {
    await signInAs(A);
    await render(wrap(<HomeScreen api={todayFake('returning').api} now={now} />));
    expect(await screen.findByText('Testmed B 20 mg')).toBeTruthy();
    await signInAs(null);
    await act(async () => {});
    await waitFor(() => expect(screen.queryByText('Testmed B 20 mg')).toBeNull());
    expect(screen.queryByTestId('today-hero')).toBeNull();
  });

  it('switching to B while Today is open shows B\'s own day, not A\'s', async () => {
    await signInAs(A);
    const f = todayFake('returning');
    await render(wrap(<HomeScreen api={f.api} now={now} />));
    expect(await screen.findByText('Testmed B 20 mg')).toBeTruthy();
    f.courses.splice(0, f.courses.length); // B has no medicines
    await signInAs(B);
    await waitFor(() => expect(screen.queryByText('Testmed B 20 mg')).toBeNull());
  });
});

describe('Medications list after another person signs in', () => {
  it('B offline sees none of A\'s medicines on the first render', async () => {
    await signInAs(A);
    const a = await render(wrap(<MedicationsContainer nav={noop} api={createFakeMedicines(fakeSeed()).api} notices={new MedicineNoticeStore()} now={now} />));
    expect(await screen.findByTestId('med-list')).toBeTruthy();
    expect(screen.getAllByText('Testmed A 500 mg').length).toBeGreaterThan(0);
    await act(async () => {
      a.unmount();
    });

    await signInAs(B);
    const failing = createFakeMedicines(fakeSeed());
    failing.failWith = new ApiError(0, 'NETWORK_ERROR', 'offline');
    await render(wrap(<MedicationsContainer nav={noop} api={failing.api} notices={new MedicineNoticeStore()} now={now} />, true));
    await waitFor(() => expect(failing.calls.some((c) => c.method === 'listCourses')).toBe(true));
    expect(screen.queryByText('Testmed A 500 mg')).toBeNull();
  });

  it('signing out while the list is open clears it', async () => {
    await signInAs(A);
    await render(wrap(<MedicationsContainer nav={noop} api={createFakeMedicines(fakeSeed()).api} notices={new MedicineNoticeStore()} now={now} />));
    expect((await screen.findAllByText('Testmed A 500 mg')).length).toBeGreaterThan(0);
    await signInAs(null);
    await waitFor(() => expect(screen.queryByText('Testmed A 500 mg')).toBeNull());
  });
});
