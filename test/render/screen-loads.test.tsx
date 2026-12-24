// Screen-load performance (owner's report, 22 December 2026). Rendered with fake APIs: no network. Synthetic data.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { HealthProfileFlow } from '../../features/healthProfile/HealthProfileFlow';
import { createHealthProfileStore, type HealthProfileApi } from '../../services/profile/health-profile-service';
import type { HealthProfile } from '../../services/profile/health-profile-types';
import { isPushedScreen, tabStackLayout } from '../../features/shell/tabStackLayout';
import { warmLabList } from '../../features/measurements/Lab';
import { createSessionCache } from '../../services/auth/session-cache';
import type { LabList } from '../../services/measurements/lab-types';
import type { LabApi } from '../../services/measurements/lab-service';

afterEach(cleanup);

const PROFILE: HealthProfile = {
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

/** A store whose server answer arrives only when the test says so. */
function slowStore(cached: HealthProfile | null) {
  let answer: (p: HealthProfile) => void = () => undefined;
  let fail: (e: Error) => void = () => undefined;
  const api = {
    get: vi.fn(() => new Promise<HealthProfile>((ok, no) => ((answer = ok), (fail = no)))),
    save: vi.fn(async (patch: Partial<HealthProfile>) => ({ ...PROFILE, ...patch })),
  };
  const store = createHealthProfileStore(api as unknown as HealthProfileApi);
  if (cached) store.set(cached);
  return { api, store, answer: (p: HealthProfile) => answer(p), fail: () => fail(new Error('throttled')) };
}

describe('Complete your profile opens from the copy on the phone', () => {
  it('shows the form at once when the profile is already loaded, without waiting for the server', async () => {
    const { store, api } = slowStore(PROFILE);
    await render(<HealthProfileFlow mode="missing" store={store} onDone={vi.fn()} onBack={vi.fn()} />);
    // The server has not answered: the form is there all the same, and no spinner.
    expect(screen.getByTestId('s04')).toBeTruthy();
    expect(screen.queryByTestId('s04-loading')).toBeNull();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('still waits on a first open with nothing loaded', async () => {
    const { store, answer } = slowStore(null);
    await render(<HealthProfileFlow mode="missing" store={store} onDone={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByTestId('s04-loading')).toBeTruthy();
    answer(PROFILE);
    await screen.findByTestId('s04');
  });

  it('a late answer never replaces what the person already chose', async () => {
    const { store, answer, api } = slowStore(PROFILE);
    const onDone = vi.fn();
    await render(<HealthProfileFlow mode="missing" store={store} onDone={onDone} onBack={vi.fn()} />);
    await fireEvent.press(screen.getByTestId('s04-blood-B_POS'));
    answer({ ...PROFILE, bloodGroup: 'O_NEG' });
    await Promise.resolve();
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.save).toHaveBeenCalledWith({ bloodGroup: 'B_POS' }, null);
  });

  it('an untouched form takes the fresh copy when it arrives', async () => {
    const { store, answer, api } = slowStore(PROFILE);
    const onDone = vi.fn();
    await render(<HealthProfileFlow mode="edit" store={store} onDone={onDone} onBack={vi.fn()} />);
    answer({ ...PROFILE, bloodGroup: 'O_NEG' });
    await waitFor(() => expect(store.get()?.bloodGroup).toBe('O_NEG'));
    // Nothing changed on screen, so Save has nothing to send.
    await fireEvent.press(screen.getByTestId('s04-continue'));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.save).not.toHaveBeenCalled();
  });

  it('a failed refresh leaves the open form alone', async () => {
    const { store, fail } = slowStore(PROFILE);
    await render(<HealthProfileFlow mode="missing" store={store} onDone={vi.fn()} onBack={vi.fn()} />);
    fail();
    await Promise.resolve();
    expect(screen.getByTestId('s04')).toBeTruthy();
    expect(screen.queryByTestId('s04-load-failed')).toBeNull();
  });
});

describe('a tab’s own stack (Records, Profile)', () => {
  it('only the stack’s root is see-through', () => {
    expect(isPushedScreen('records', 'records')).toBe(false);
    for (const name of ['timeline', 'documents', 'conditions/index', 'measurements/index', 'records/[id]']) {
      expect(isPushedScreen(name, 'records')).toBe(true);
    }
  });

  it('a pushed screen draws its own opaque mesh, so the screen under it cannot show through the transition', async () => {
    const Layout = tabStackLayout('records');
    await render(<Layout route={{ name: 'timeline' }}><Text>Medical Timeline</Text></Layout>);
    expect(screen.getByTestId('tab-stack-mesh')).toBeTruthy();
    expect(screen.getByTestId('mesh-background', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Medical Timeline')).toBeTruthy();
  });

  it('the root screen adds nothing: it sits on the mesh behind the tabs', async () => {
    const Layout = tabStackLayout('records');
    await render(<Layout route={{ name: 'records' }}><Text>Records</Text></Layout>);
    expect(screen.queryByTestId('tab-stack-mesh')).toBeNull();
    expect(screen.getByText('Records')).toBeTruthy();
  });
});

describe('Health Measurements asks for both lists together', () => {
  it('the lab list is asked for as the screen opens and kept for the Lab group', async () => {
    const list = { groups: [] } as unknown as LabList;
    const api = { list: vi.fn(async () => list) } as unknown as LabApi;
    const cache = createSessionCache<LabList>();
    warmLabList(api, cache);
    expect(api.list).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(cache.get('lab')).toBe(list));
  });

  it('a failure is left to the Lab group’s own load', async () => {
    const api = { list: vi.fn(async () => Promise.reject(new Error('offline'))) } as unknown as LabApi;
    expect(() => warmLabList(api, createSessionCache<LabList>())).not.toThrow();
  });
});
