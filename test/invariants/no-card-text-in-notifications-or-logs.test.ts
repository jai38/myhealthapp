import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { createEmergencyCardStore } from '../../services/emergency/emergency-card-store';
import { createCardSnapshotStore } from '../../services/emergency/card-snapshot';
import { ASHA, CARD_NOW, fakeAuth, fakeCardApi, freshState, memoryStorage } from '../../features/dev-preview/emergencyFixtures';

// CLAUDE.md rule 8, EM-01 §8 and D15: no emergency card text in any notification, log or analytics, and nothing
// of the card on the lock screen. The card lives only on its own screen and in the secure copy.
const DIRS = ['../../features/emergency/', '../../services/emergency/'];
const files = DIRS.flatMap((d) => readdirSync(new URL(d, import.meta.url)).filter((f) => /\.tsx?$/.test(f)).map((f) => new URL(d + f, import.meta.url)));

describe('no card text in a notification or a log', () => {
  it('the card code never logs, and never touches notifications, widgets or analytics', () => {
    expect(files.length).toBeGreaterThanOrEqual(8);
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      expect(source, file.pathname).not.toMatch(/console\.(log|warn|error|info|debug|trace)/);
      expect(source, file.pathname).not.toMatch(/expo-notifications|services\/notifications|services\/reminders|scheduleNotification|presentNotification|analytics|Sentry|crashlytics|widget/i);
    }
  });

  it('opening, changing and signing out of the card writes nothing to any console and sends no notification', async () => {
    const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const notifications = await import('../mocks/expo-notifications');
    const scheduled = vi.spyOn(notifications, 'scheduleNotificationAsync');
    const auth = fakeAuth('user-a');
    const storage = memoryStorage();
    const snapshot = createCardSnapshotStore({ storage, auth, now: () => CARD_NOW });
    const store = createEmergencyCardStore({ api: fakeCardApi({ state: freshState() }), snapshot, auth, now: () => CARD_NOW });
    await store.load();
    await store.saveSettings({ hiddenCourseIds: ['c-h'] });
    await store.markReviewed();
    await createEmergencyCardStore({ api: fakeCardApi({ fail: true }), snapshot, auth, now: () => CARD_NOW }).load({ offline: true });
    auth.signIn(null);
    await snapshot.clear();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    expect(scheduled).not.toHaveBeenCalled();
    // And a failure on the way (a refused save) does not put the card in an error message either.
    const failing = createEmergencyCardStore({ api: fakeCardApi({ fail: true }), snapshot, auth: fakeAuth('user-a'), now: () => CARD_NOW });
    await failing.saveSettings({ showGender: false }).catch((e: unknown) => {
      expect(String((e as Error).message)).not.toContain(ASHA.name);
    });
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
