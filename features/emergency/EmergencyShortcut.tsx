// The app-icon shortcut "Emergency card" (long-press the Ayoreni icon), through expo-quick-actions (D22: it is
// not an Expo SDK package; if it does not build, this file and the config plugin come out and ✚ Emergency on
// Profile stays the way in). Rendered inside the app lock gate, so a tap opens the card only after app lock
// (shortcutModel.ts). The shortcut's title and params carry no card content (D15). Renders nothing.
import { useContext, useEffect, useRef } from 'react';
import { router } from 'expo-router';
import * as QuickActions from 'expo-quick-actions';
import { t } from '../../design/strings';
import { currentProfile } from '../../services/profile/current-profile';
import { isAppLockOn, unlockWithDevice } from '../../services/security/app-lock';
import { AppLockStateContext, justUnlocked } from '../signin/AppLockGate';
import { EMERGENCY_ROUTE, EMERGENCY_SHORTCUT_ID, shortcutStep } from './shortcutModel';

export interface QuickActionsLike {
  initial?: { id: string } | undefined;
  setItems(items: QuickActions.Action[]): Promise<void>;
  addListener(listener: (action: { id: string }) => void): { remove: () => void };
}

export interface EmergencyShortcutProps {
  quickActions?: QuickActionsLike;
  open?: () => void;
  unlock?: (prompt: string) => Promise<boolean>;
  lockOn?: () => Promise<boolean>;
}

// The phone hands the launching shortcut to the app once per run: it is acted on once, however often this remounts.
let initialHandled = false;
export function resetInitialShortcutForTests(): void {
  initialHandled = false;
}

const openCard = () => {
  // The lock-screen and app-icon shortcut is always the phone owner's own card (PR-06 §11).
  currentProfile.switchToSelf();
  // After the tree has mounted, as the reminder taps do.
  setTimeout(() => router.push(EMERGENCY_ROUTE as never), 100);
};

export function EmergencyShortcut({
  quickActions = QuickActions as unknown as QuickActionsLike,
  open = openCard,
  unlock = unlockWithDevice,
  lockOn = isAppLockOn,
}: EmergencyShortcutProps) {
  const gateLocked = useContext(AppLockStateContext);
  const lockedNow = useRef(gateLocked);
  lockedNow.current = gateLocked;
  const waiting = useRef(false);
  const latest = useRef({ open, unlock, lockOn });
  latest.current = { open, unlock, lockOn };

  useEffect(() => {
    const run = async () => {
      const step = shortcutStep({ lockOn: await latest.current.lockOn(), gateLocked: lockedNow.current });
      if (step === 'open') latest.current.open();
      else if (step === 'wait') waiting.current = true;
      else if (justUnlocked()) latest.current.open();
      else if (await latest.current.unlock(t('a01.prompt'))) latest.current.open();
    };
    // The shortcut's words never hold card content. A phone that cannot show shortcuts just has none.
    void quickActions
      .setItems([{ id: EMERGENCY_SHORTCUT_ID, title: t('ecard.shortcut'), icon: 'symbol:cross.case.fill', params: { href: EMERGENCY_ROUTE } }])
      .catch(() => {});
    const sub = quickActions.addListener((action) => {
      if (action.id === EMERGENCY_SHORTCUT_ID) void run();
    });
    if (!initialHandled && quickActions.initial?.id === EMERGENCY_SHORTCUT_ID) {
      initialHandled = true;
      void run();
    }
    return () => sub.remove();
  }, [quickActions]);

  // The lock screen was up when the shortcut was tapped: open the card as soon as the person has unlocked.
  useEffect(() => {
    if (!gateLocked && waiting.current) {
      waiting.current = false;
      latest.current.open();
    }
  }, [gateLocked]);

  return null;
}
