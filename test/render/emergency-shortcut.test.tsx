// Plan v2 Phase 9 T13, D15 and D22: the "Emergency card" app-icon shortcut opens the card only after app lock.
// The component is drawn inside the lock gate with a fake expo-quick-actions; nothing native is touched.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react-native';
import { AppLockGate } from '../../features/signin/AppLockGate';
import { EmergencyShortcut, resetInitialShortcutForTests, type QuickActionsLike } from '../../features/emergency/EmergencyShortcut';
import { EMERGENCY_SHORTCUT_ID } from '../../features/emergency/shortcutModel';

type Listener = (a: { id: string }) => void;
function fakeQuickActions(initial?: { id: string }) {
  const listeners = new Set<Listener>();
  const items: unknown[] = [];
  const qa: QuickActionsLike & { fire: (id: string) => void; items: unknown[] } = {
    initial,
    items,
    setItems: async (next) => void items.splice(0, items.length, ...next),
    addListener: (l) => (listeners.add(l), { remove: () => listeners.delete(l) }),
    fire: (id) => listeners.forEach((l) => l({ id })),
  };
  return qa;
}
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });

beforeEach(() => resetInitialShortcutForTests());
afterEach(async () => {
  await cleanup();
});

describe('the Emergency card shortcut', () => {
  it('registers one shortcut whose words hold no card content', async () => {
    const qa = fakeQuickActions();
    await render(<EmergencyShortcut quickActions={qa} open={vi.fn()} lockOn={async () => false} />);
    await settle();
    expect(qa.items).toEqual([expect.objectContaining({ id: EMERGENCY_SHORTCUT_ID, title: 'Emergency card', params: { href: '/emergency-card' } })]);
  });

  it('with no app lock, a tap opens the card', async () => {
    const qa = fakeQuickActions();
    const open = vi.fn();
    await render(<EmergencyShortcut quickActions={qa} open={open} lockOn={async () => false} />);
    await act(async () => qa.fire(EMERGENCY_SHORTCUT_ID));
    await settle();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('a tap on some other shortcut does nothing', async () => {
    const qa = fakeQuickActions();
    const open = vi.fn();
    await render(<EmergencyShortcut quickActions={qa} open={open} lockOn={async () => false} />);
    await act(async () => qa.fire('something-else'));
    await settle();
    expect(open).not.toHaveBeenCalled();
  });

  it('with app lock on and the lock screen up, the card waits for the unlock and does not open before it', async () => {
    const qa = fakeQuickActions();
    const open = vi.fn();
    let unlockNow!: (ok: boolean) => void;
    const unlock = vi.fn(() => new Promise<boolean>((r) => (unlockNow = r)));
    await render(
      <AppLockGate initiallyLocked unlock={unlock}>
        <EmergencyShortcut quickActions={qa} open={open} lockOn={async () => true} unlock={vi.fn(async () => true)} />
      </AppLockGate>,
    );
    await act(async () => qa.fire(EMERGENCY_SHORTCUT_ID));
    await settle();
    expect(open).not.toHaveBeenCalled();
    await act(async () => unlockNow(true));
    await settle();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('a failed unlock never opens the card', async () => {
    const qa = fakeQuickActions();
    const open = vi.fn();
    await render(
      <AppLockGate initiallyLocked unlock={async () => false}>
        <EmergencyShortcut quickActions={qa} open={open} lockOn={async () => true} />
      </AppLockGate>,
    );
    await act(async () => qa.fire(EMERGENCY_SHORTCUT_ID));
    await settle();
    expect(open).not.toHaveBeenCalled();
  });

  it('with app lock on and no lock screen (a cold start from the shortcut), the phone is asked first; a "no" keeps the card closed', async () => {
    const qa = fakeQuickActions({ id: EMERGENCY_SHORTCUT_ID });
    const open = vi.fn();
    const unlock = vi.fn(async () => false);
    await render(<EmergencyShortcut quickActions={qa} open={open} lockOn={async () => true} unlock={unlock} />);
    await settle();
    expect(unlock).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
    await cleanup();
    resetInitialShortcutForTests();
    const yes = vi.fn(async () => true);
    await render(<EmergencyShortcut quickActions={fakeQuickActions({ id: EMERGENCY_SHORTCUT_ID })} open={open} lockOn={async () => true} unlock={yes} />);
    await settle();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('the shortcut that launched the app is acted on once, however often the screen is rebuilt', async () => {
    const open = vi.fn();
    const props = { open, lockOn: async () => false } as const;
    await render(<EmergencyShortcut quickActions={fakeQuickActions({ id: EMERGENCY_SHORTCUT_ID })} {...props} />);
    await settle();
    await render(<EmergencyShortcut quickActions={fakeQuickActions({ id: EMERGENCY_SHORTCUT_ID })} {...props} />);
    await settle();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('a phone that cannot make shortcuts does not break the app', async () => {
    const qa = fakeQuickActions();
    qa.setItems = async () => {
      throw new Error('unsupported');
    };
    await render(<EmergencyShortcut quickActions={qa} open={vi.fn()} lockOn={async () => false} />);
    await settle();
  });
});
