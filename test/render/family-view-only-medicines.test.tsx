// PF-05 regression: a profile that is View only sees no + Add and no change action on Medications or a medicine's
// details (PR-06 §12). Own and Full access keep them. Synthetic data only.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../design/theme';
import { MedicationsView, type MedicationsViewProps } from '../../features/medicines/MedicationsView';
import { MedicineDetailView } from '../../features/medicines/MedicineDetailView';
import { fakeCourse } from '../../features/dev-preview/medicinesFake';
import { setActingProfile, type ActingProfile } from '../../services/profile/acting-profile';

const profile = (level: 'OWNER' | 'FULL' | 'VIEW'): ActingProfile => ({
  userId: 'usr_t_1',
  ownProfileId: 'profile-own-0001',
  profileId: level === 'OWNER' ? 'profile-own-0001' : 'profile-mom-0001',
  kind: level === 'OWNER' ? 'self' : 'managed',
  accessLevel: level,
  name: level === 'OWNER' ? 'Asha Test' : 'Mom Test',
  grantId: null,
});
afterEach(() => setActingProfile(null));

const course = fakeCourse({
  id: 'c1',
  nameAsWritten: 'Testmed A',
  schedule: { version: 1, asNeeded: false, times: ['08:00'], days: [], intervalDays: null, everyHours: null, startDate: '2026-11-01', endDate: null, timeZone: 'Asia/Kolkata', remindersOn: true },
});

async function list(counts = { scheduled: 1, paused: 0, history: 0 }) {
  const p = {
    tab: 'scheduled', onTab: vi.fn(), kind: 'all', onKind: vi.fn(), counts, courses: counts.scheduled ? [course] : [], failed: false, offline: false,
    today: '2026-11-07', timeZone: 'Asia/Kolkata', search: null, onOpenSearch: vi.fn(), onSearchChange: vi.fn(), onCloseSearch: vi.fn(), earlierExpanded: false, onToggleEarlier: vi.fn(),
    notStartedExpanded: false, onToggleNotStarted: vi.fn(), onOpenCourse: vi.fn(), onTookThis: vi.fn(), onRetry: vi.fn(), addOpen: false, onOpenAdd: vi.fn(), onCloseAdd: vi.fn(), onChoose: vi.fn(),
  } as unknown as MedicationsViewProps;
  await render(
    <ThemeProvider scheme="light">
      <MedicationsView {...p} />
    </ThemeProvider>,
  );
}
async function detail() {
  await render(
    <ThemeProvider scheme="light">
      <MedicineDetailView load="ready" course={course} today="2026-11-07" timeZone="Asia/Kolkata" onBack={vi.fn()} onRetry={vi.fn()} onAction={vi.fn()} onViewReaction={vi.fn()} onToggleReminders={vi.fn()} />
    </ThemeProvider>,
  );
}

describe('Medications on a View only profile', () => {
  it('hides + Add on the list', async () => {
    setActingProfile(profile('VIEW'));
    await list();
    expect(screen.getByTestId('med-list')).toBeTruthy();
    expect(screen.queryByTestId('med-add')).toBeNull();
  });

  it('hides the first-time Add buttons', async () => {
    setActingProfile(profile('VIEW'));
    await list({ scheduled: 0, paused: 0, history: 0 });
    expect(screen.queryByTestId('med-first-scan')).toBeNull();
    expect(screen.queryByTestId('med-first-schedule')).toBeNull();
  });

  it('hides every change action on the medicine details and says View only', async () => {
    setActingProfile(profile('VIEW'));
    await detail();
    for (const id of ['med-more', 'med-action-pause', 'med-action-complete', 'med-action-stop', 'med-action-editSchedule', 'med-detail-edit-reminders', 'med-detail-reminders-switch', 'med-detail-notes-edit', 'med-detail-manage']) {
      expect(screen.queryByTestId(id), id).toBeNull();
    }
    expect(screen.getByTestId('med-detail-view-only')).toBeTruthy();
  });

  it.each(['FULL', 'OWNER'] as const)('keeps + Add and the actions with %s access', async (level) => {
    setActingProfile(profile(level));
    await list();
    expect(screen.getByTestId('med-add')).toBeTruthy();
  });

  it('keeps the change actions on the details for the owner', async () => {
    setActingProfile(profile('OWNER'));
    await detail();
    expect(screen.getByTestId('med-more')).toBeTruthy();
    expect(screen.getByTestId('med-action-pause')).toBeTruthy();
    expect(screen.getByTestId('med-detail-reminders-switch')).toBeTruthy();
    expect(screen.queryByTestId('med-detail-view-only')).toBeNull();
  });
});
