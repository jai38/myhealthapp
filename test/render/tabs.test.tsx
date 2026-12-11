// One render test per tab, through the dev screen preview: the real screens with synthetic
// fixtures and no backend. They check what renders in each preview state, not how it looks.
import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react-native';
import { t } from '../../design/strings';
import { renderPreview } from './support/renderPreview';
import { searchParams } from './support/router';

afterEach(() => {
  searchParams.current = {};
});

describe('Today tab', () => {
  // S06 states in detail: test/render/today.test.tsx.
  it('new user: the first-time Today (S05) and no day hero', async () => {
    await renderPreview('today', 'newUser');
    expect(await screen.findByTestId('s05')).toBeTruthy();
    expect(screen.queryByTestId('today-hero')).toBeNull();
  });

  it('error: the error in the notice slot with Retry, not an empty day', async () => {
    await renderPreview('today', 'error');
    expect(await screen.findByTestId('today-notice-error')).toBeTruthy();
    expect(screen.getByTestId('today-notice-action')).toBeTruthy();
    expect(screen.queryByTestId('s05')).toBeNull();
    expect(screen.queryByTestId('today-hero')).toBeNull();
  });
});

describe('Records tab', () => {
  it('timeline: search and the synthetic events', async () => {
    await renderPreview('records', 'timeline');
    expect(await screen.findByTestId('timeline-search')).toBeTruthy();
    expect(await screen.findByText('Testclinic review visit')).toBeTruthy();
  });

  it('a search with no match shows the no-results state', async () => {
    await renderPreview('records', 'timeline');
    await screen.findByText('Testclinic review visit');
    await fireEvent.changeText(screen.getByTestId('timeline-search'), 'zzz-no-such-record');
    expect(await screen.findByTestId('timeline-no-match')).toBeTruthy();
  });

  it('has no Reports segment any more', async () => {
    await renderPreview('records', 'timeline');
    await screen.findByTestId('timeline-search');
    expect(screen.queryByTestId('records-view')).toBeNull();
  });
});

describe('Medicines tab', () => {
  it('list: the medicines list with the synthetic medicines', async () => {
    await renderPreview('medicines', 'list');
    expect(await screen.findByTestId('med-list')).toBeTruthy();
    expect((await screen.findAllByText('Testmed A 500 mg')).length).toBeGreaterThan(0);
  });

  it('empty: the empty list state', async () => {
    await renderPreview('medicines', 'empty');
    expect(await screen.findByTestId('med-first')).toBeTruthy();
  });
});

describe('Profile tab', () => {
  it('signed in: the synthetic patient and sign out', async () => {
    await renderPreview('profile', 'signedIn');
    expect(await screen.findByText('Asha Test')).toBeTruthy();
    expect(await screen.findByText(t('profile.signOut'))).toBeTruthy();
  });
});

describe('tab bar (04b task 9)', () => {
  it('has four tabs, Today, Records, Medications and Profile, and no Health Plan', async () => {
    await renderPreview('today', 'nothingDue');
    for (const key of ['today', 'records', 'medicines', 'profile']) {
      expect(screen.getByTestId(`tab-bar-${key}`)).toBeTruthy();
    }
    expect(screen.queryByTestId('tab-bar-healthPlan')).toBeNull();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByTestId('tab-bar-medicines')).toHaveAccessibleName('Medications');
  });

  // D3 hid search until its phase. The bell came back with NB-01 (Phase 8 T4): Today's header only.
  it('shows no search; the bell is in the Today header only (NB-01)', async () => {
    await renderPreview('today', 'nothingDue');
    expect(screen.queryByLabelText(/search/i)).toBeNull();
    expect(screen.getByLabelText(/^Notifications/)).toBeTruthy();
    await renderPreview('records', 'timeline');
    expect(screen.queryByLabelText(/^Notifications/)).toBeNull();
  });
});
