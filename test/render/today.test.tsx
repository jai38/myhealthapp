// S06 Today (04b task 13), every state through the dev preview: the real screen, synthetic
// fixtures (Testmed, Asha Test), a frozen clock at 10:30 and a fake backend.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { t } from '../../design/strings';
import { renderPreview } from './support/renderPreview';

const DAY = '2026-11-06';
const DUE = `tm-b-${DAY}-1000`; // Testmed B 20 mg, 10:00, due now at 10:30
const NOT_CONFIRMED = `tm-a-${DAY}-0800`; // Testmed A, 08:00, nobody recorded it
const TAKEN = `tm-d-${DAY}-0900`; // Testmed D, recorded at 09:05

async function hero() {
  return screen.findByTestId('today-hero');
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('S06 Today', () => {
  it('returning: greeting with the first name, hero, groups, one Due now and one Not confirmed', async () => {
    await renderPreview('today', 'returning');
    expect(await hero()).toBeTruthy();
    expect(screen.getByTestId('today-greeting')).toHaveTextContent(/^Good morning, Asha/);
    expect(screen.getByTestId('today-hero-headline')).toHaveTextContent('1 of 5 taken');
    expect(screen.getByTestId('today-hero')).toHaveTextContent(/Next: Testmed C 10 mg · 1:00 PM/);
    expect(screen.getByTestId('today-hero')).toHaveTextContent(/1 needs confirming/);
    // S06: the ring says the percentage (1 of 5 taken), and "1 needs confirming" is the hero's pill.
    expect(screen.getByTestId('today-hero-ring-label', { includeHiddenElements: true })).toHaveTextContent('20%');
    expect(screen.getByTestId('today-hero-pill')).toHaveTextContent('1 needs confirming');

    expect(screen.getByTestId('today-group-morning')).toBeTruthy();
    expect(screen.getByTestId('today-group-afternoon')).toBeTruthy();
    expect(screen.getByTestId('today-group-evening')).toBeTruthy();

    expect(screen.getByTestId(`today-row-${DUE}-status`)).toHaveTextContent(t('status.dueNow'));
    expect(screen.getByTestId(`today-row-${NOT_CONFIRMED}-status`)).toHaveTextContent('Not confirmed');
    expect(screen.getByTestId(`today-row-${TAKEN}-status`)).toHaveTextContent('Taken');
    expect(screen.getByTestId(`today-row-${TAKEN}-sub`)).toHaveTextContent(/at \d/);
    expect(screen.queryByText(/missed/i)).toBeNull();
  });

  it('rows: the chip is a word, its time line sits under it, Upcoming carries no time (A-S06-01, A-S06-05)', async () => {
    await renderPreview('today', 'returning');
    await hero();
    expect(screen.getByTestId(`today-row-${NOT_CONFIRMED}-status`)).toHaveTextContent(/^Not confirmed$/);
    expect(screen.getByTestId(`today-row-${NOT_CONFIRMED}`)).toHaveTextContent(/Tap to update/);
    expect(screen.getByTestId(`today-row-${TAKEN}-status`)).toHaveTextContent(/^Taken$/);
    expect(screen.getByTestId(`today-row-${TAKEN}-sub`)).toHaveTextContent(/^at 9:05 AM$/);
    expect(screen.getByTestId(`today-row-tm-c-${DAY}-1300-status`)).toHaveTextContent(/^Upcoming$/);
  });

  it('Quick Actions are 2×2 row tiles: Upload, Add Medication and Add Reading', async () => {
    await renderPreview('today', 'returning');
    await hero();
    const grid = screen.getByTestId('today-quick-actions');
    for (const id of ['today-quick-upload', 'today-quick-add', 'today-quick-reading']) {
      expect(within(grid).getByTestId(id)).toBeTruthy();
    }
  });

  it('one Mark as Taken, under the Due now row only', async () => {
    await renderPreview('today', 'returning');
    await hero();
    expect(screen.getAllByTestId('today-mark-taken')).toHaveLength(1);
    expect(screen.getByTestId('today-mark-taken')).toHaveAccessibleName('Mark as Taken');
  });

  it('nothing is recorded until the tap; the tap logs Taken now, shows Undo and updates the hero', async () => {
    await renderPreview('today', 'returning');
    await hero();
    expect(screen.getByTestId(`today-row-${DUE}-status`)).toHaveTextContent(t('status.dueNow'));

    await fireEvent.press(screen.getByTestId('today-mark-taken'));
    await waitFor(() => expect(screen.getByTestId('today-undo-toast')).toBeTruthy());
    expect(screen.getByTestId('today-undo-toast')).toHaveTextContent(/Testmed B 20 mg marked as taken at 10:30/);
    expect(screen.getByTestId(`today-row-${DUE}-status`)).toHaveTextContent('Taken');
    expect(screen.getByTestId(`today-row-${DUE}-sub`)).toHaveTextContent(/at 10:30/);
    expect(screen.getByTestId('today-hero-headline')).toHaveTextContent('2 of 5 taken');
    // The Not confirmed dose is untouched.
    expect(screen.getByTestId(`today-row-${NOT_CONFIRMED}-status`)).toHaveTextContent('Not confirmed');
  });

  it('Undo returns the dose to Due now and the count back', async () => {
    await renderPreview('today', 'returning');
    await hero();
    await fireEvent.press(screen.getByTestId('today-mark-taken'));
    await waitFor(() => expect(screen.getByTestId('today-undo-toast-undo')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('today-undo-toast-undo'));
    await waitFor(() =>
      expect(screen.getByTestId(`today-row-${DUE}-status`)).toHaveTextContent(t('status.dueNow')),
    );
    expect(screen.getByTestId('today-hero-headline')).toHaveTextContent('1 of 5 taken');
    expect(screen.queryByTestId('today-undo-toast')).toBeNull();
    expect(screen.getAllByTestId('today-mark-taken')).toHaveLength(1);
  });

  it('all recorded with a skipped dose: says recorded and counts, never "All done ✓" (M05)', async () => {
    await renderPreview('today', 'allDone');
    expect(await hero()).toHaveTextContent(/All of today’s doses are recorded/);
    expect(await hero()).toHaveTextContent(/2 taken, 1 skipped/);
    expect(await hero()).not.toHaveTextContent(/All done/);
    expect(screen.queryByTestId('today-mark-taken')).toBeNull();
  });

  it('nothing due today: the hero says so, with Quick Actions', async () => {
    await renderPreview('today', 'nothingDue');
    expect(await hero()).toHaveTextContent(new RegExp(t('today.nothingDueTitle')));
    expect(screen.getByTestId('today-quick-upload')).toHaveAccessibleName('Upload Record');
    expect(screen.getByTestId('today-quick-add')).toHaveAccessibleName('Add Medication');
    expect(screen.getByTestId('today-quick-reading')).toHaveAccessibleName('Add Reading');
  });

  it('Upload Record is live whatever the old records-library switch says (Phase 4)', async () => {
    vi.stubEnv('EXPO_PUBLIC_APP_ENV', 'dev');
    await renderPreview('today', 'nothingDue');
    await hero();
    expect(screen.getByTestId('today-quick-upload')).toBeTruthy();
    expect(screen.getByTestId('today-quick-add')).toBeTruthy();
  });

  it('new user: the first-time Today (S05) with the profile card, and nothing that leads nowhere', async () => {
    await renderPreview('today', 'newUser');
    await screen.findByTestId('s05');
    expect(screen.getByTestId('s05-greeting')).toHaveTextContent(/Welcome, Asha 👋/);
    expect(screen.getByTestId('s05-hero')).toBeTruthy();
    expect(await screen.findByTestId('profile-card')).toHaveTextContent(/5\/8/);
    // Quick Actions: Upload Record, Add Medication (M03) and Add Reading (HM-01). Appointment is unbuilt, so hidden.
    expect(screen.getByTestId('s05-quick-actions')).toBeTruthy();
    expect(screen.getByTestId('s05-upload')).toBeTruthy();
    expect(screen.getByTestId('s05-add-medication')).toBeTruthy();
    expect(screen.getByTestId('s05-add-reading')).toBeTruthy();
    expect(screen.queryByText(/Appointment/)).toBeNull();
    expect(screen.getByTestId('s05-get-started')).toBeTruthy();
    expect(screen.queryByTestId('today-new-user')).toBeNull();
    expect(screen.queryByTestId('today-hero')).toBeNull();
  });

  it('new user: Get Started offers Health Record, Medication or Supplement, and Reading', async () => {
    await renderPreview('today', 'newUser');
    await fireEvent.press(await screen.findByTestId('s05-get-started'));
    expect(screen.getByTestId('s05-sheet-record')).toBeTruthy();
    expect(screen.getByTestId('s05-sheet-medication')).toBeTruthy();
    expect(screen.getByTestId('s05-sheet-reading')).toBeTruthy();
    expect(screen.queryByText(/Appointment/)).toBeNull();
  });

  it('new user with a complete profile: the completion card is gone', async () => {
    await renderPreview('today', 'newUserComplete');
    await screen.findByTestId('s05');
    await act(async () => {});
    expect(screen.queryByTestId('profile-card')).toBeNull();
  });

  it('many doses: a group shows five rows, then Show all', async () => {
    await renderPreview('today', 'manyDue');
    await hero();
    const morning = screen.getByTestId('today-group-morning');
    const rows = () => within(morning).queryAllByTestId(/^today-row-[^-].*-open$/);
    expect(rows()).toHaveLength(5);
    await fireEvent.press(screen.getByTestId('today-group-morning-toggle'));
    expect(rows().length).toBeGreaterThan(5);
  });

  it('loading: skeleton hero and rows', async () => {
    // Nothing saved on the phone yet: with a saved day from today, Today draws that instead (T02-26).
    await (await import('@react-native-async-storage/async-storage')).default.clear();
    await renderPreview('today', 'loading');
    expect(await screen.findByTestId('today-loading')).toBeTruthy();
    expect(screen.queryByTestId('today-hero')).toBeNull();
  });

  it('offline: cached day, one slim line instead of the banner, and Mark as Taken kept on the phone (D14)', async () => {
    await renderPreview('today', 'offline');
    await hero();
    expect(screen.queryByTestId('offline-banner')).toBeNull();
    expect(screen.queryByTestId('today-notice-offline')).toBeNull();
    expect(screen.queryByTestId('today-last-updated')).toBeNull();
    expect(screen.getByTestId('today-offline-note')).toHaveTextContent(/^Offline · last updated /);
    await fireEvent.press(screen.getByTestId('today-mark-taken'));
    expect(await screen.findByTestId('today-undo-toast')).toBeTruthy();
    expect(await screen.findByTestId('today-unsent-line')).toHaveTextContent(t('edge.updateWaiting'));
  });

  it('offline: other screens keep the full banner', async () => {
    await renderPreview('medicines', 'offline');
    expect(await screen.findByTestId('offline-banner')).toBeTruthy();
  });

  it('uploading: progress in the notice slot, nothing stacked', async () => {
    await renderPreview('today', 'uploading');
    await hero();
    expect(screen.getByTestId('today-notice-uploading')).toBeTruthy();
  });

  it('shows no appointment card and no Appointment tile; the Add Reading tile is the one reading entry (T9)', async () => {
    await renderPreview('today', 'returning');
    await hero();
    expect(screen.queryByText(/appointment/i)).toBeNull();
    expect(screen.getByTestId('today-quick-reading')).toHaveTextContent('Add Reading');
  });

  it('a row menu offers Update dose for a Not confirmed dose, and records nothing by itself', async () => {
    await renderPreview('today', 'returning');
    await hero();
    await fireEvent.press(screen.getByTestId(`today-row-${NOT_CONFIRMED}-more`));
    expect(screen.getByTestId('today-row-menu')).toBeTruthy();
    expect(screen.queryByTestId('today-row-menu-taken')).toBeNull();
    await fireEvent.press(screen.getByTestId('today-row-menu-update'));
    expect(screen.getByTestId('dose-update')).toBeTruthy();
    expect(screen.getByTestId(`today-row-${NOT_CONFIRMED}-status`)).toHaveTextContent('Not confirmed');
  });

  it('a Not confirmed row says "Tap to update"; an upcoming row does not', async () => {
    await renderPreview('today', 'returning');
    await hero();
    expect(screen.getByTestId(`today-row-${NOT_CONFIRMED}`)).toHaveTextContent(/Tap to update/);
    expect(screen.getByTestId(`today-row-tm-c-${DAY}-1300`)).not.toHaveTextContent(/Tap to update/);
  });
});

// DA-09: at 360×800 the next dose sat below a recovery card, the hero and a reminders card. The doses now come straight
// after the hero, and any notice card (one at most) and the records-to-review row sit under them.
describe('DA-09: doses first on Today', () => {
  it('the first dose group comes before the review row and any notice card, and at most one notice card shows', async () => {
    await renderPreview('today', 'returning');
    await screen.findByTestId('today-hero');
    const tree = JSON.stringify(screen.toJSON());
    const at = (id: string) => tree.indexOf(`"testID":"${id}"`);
    const firstGroup = Math.min(...['morning', 'afternoon', 'evening'].map((p) => at(`today-group-${p}`)).filter((i) => i >= 0));
    expect(firstGroup).toBeGreaterThan(at('today-hero'));
    for (const id of ['today-review-row', 'today-reminders-card', 'today-schedule-back', 'today-recovery-card']) {
      if (at(id) >= 0) expect(at(id)).toBeGreaterThan(firstGroup);
    }
    const cards = ['today-reminders-card', 'today-schedule-back', 'today-recovery-card'].filter((id) => at(id) >= 0);
    expect(cards.length).toBeLessThanOrEqual(1);
  });
});
