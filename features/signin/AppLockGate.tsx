// App lock gate (Phase 5 task 12; screens.md A01 "locked" and "failed"). Wraps the signed-in app.
// When app lock is on and the app goes to the background, it locks: the app stays mounted (so
// nothing is lost) but is hidden from view and from screen readers, and A01 "Ayoreni is locked"
// covers it. The phone's prompt opens on its own when the lock screen appears.
import React, { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { t } from '../../design/strings';
import { canUseAppLock, getLockAfter, isAppLockOn, isAppLockOnFailClosed, isAyoreniOpenedUiActive, shouldLockOnReturn, unlockWithDevice } from '../../services/security/app-lock';
import type { AppStateName } from '../../services/security/app-lock';
import { LockCoverContext } from '../../design/components/Containers/LockAware';
import { authService } from '../../services/auth/auth-service';
import { A01Locked } from './SecurityScreens';

/** True while app lock is covering the app. Read by anything that must wait for the person to unlock (the Emergency card shortcut). */
export const AppLockStateContext = createContext<boolean>(false);

// Navigation asked for while the gate is covering the app (a tapped reminder on a cold start) waits here and runs once
// the app is open. Outside a gate (tests, previews) nothing waits.
let gateOpen = true;
let recentUnlockAt = 0;
const waitingForOpen: Array<() => void> = [];

/** Runs `fn` now when no lock is covering the app, else right after the person unlocks. */
export function runWhenUnlocked(fn: () => void): void {
  if (gateOpen) fn();
  else waitingForOpen.push(fn);
}

function setGateOpen(open: boolean): void {
  gateOpen = open;
  if (!open) return;
  const run = waitingForOpen.splice(0);
  // After the tree has mounted, as the reminder taps always did.
  if (run.length) {
    setTimeout(() => run.forEach((fn) => { try { fn(); } catch { /* the screen is not there */ } }), 150);
  }
}

/** True for a few seconds after the person passed the lock, so one launch never asks twice. */
export function justUnlocked(): boolean {
  return Date.now() - recentUnlockAt < 10_000;
}

export interface AppLockGateProps {
  children: React.ReactNode;
  /** For tests and the preview: start locked, and use this unlock instead of the phone's. */
  initiallyLocked?: boolean;
  unlock?: (prompt: string) => Promise<boolean>;
  canUnlock?: () => Promise<boolean>;
}

export function AppLockGate({ children, initiallyLocked = false, unlock = unlockWithDevice, canUnlock = canUseAppLock }: AppLockGateProps) {
  const [locked, setLocked] = useState(initiallyLocked);
  // Cold start: until the lock setting has been read, and until the first unlock when it is on, the app is not
  // rendered at all, so no health data is mounted, fetched or readable behind the cover (MASVS-AUTH-2).
  // `initiallyLocked` (tests and the preview) keeps the old shape: mounted, hidden and covered.
  const [started, setStarted] = useState(initiallyLocked);
  const [firstUnlockDone, setFirstUnlockDone] = useState(initiallyLocked);
  const [failed, setFailed] = useState(false);
  const [noPhoneLock, setNoPhoneLock] = useState(false);
  const enabled = useRef(false);
  // The lock delay as last read, so a return can be decided at once, before anything shows (T3-20).
  const delay = useRef<Awaited<ReturnType<typeof getLockAfter>> | null>(null);
  // When the app went to the background, or null when that move did not count (opened UI, or not left at all).
  const leftAt = useRef<number | null>(null);
  // The app was left for something Ayoreni opened: the lock waits a short grace, then applies on return (S06).
  const leftForOwnUi = useRef(false);
  const prompting = useRef(false);

  useEffect(() => {
    let alive = true;
    // A read that fails counts as "on": the lock fails closed.
    void isAppLockOnFailClosed()
      .then((on) => {
        if (!alive) return;
        enabled.current = on;
        if (on) setLocked(true);
        else setFirstUnlockDone(true);
        setStarted(true);
      });
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') {
        // Something Ayoreni opened (camera, picker, share sheet, phone settings) doesn't lock as the app leaves,
        // but the time away is still counted, so the lock is checked when the person comes back.
        leftForOwnUi.current = isAyoreniOpenedUiActive();
        leftAt.current = Date.now();
      }
      if (next !== 'active') {
        // "Right away" locks as the app leaves, before anything can be seen in the app switcher.
        if (next === 'background' && !leftForOwnUi.current) {
          void Promise.all([isAppLockOn(), getLockAfter()]).then(([on, choice]) => {
            enabled.current = on;
            delay.current = choice;
            if (on && choice === 'now') {
              setFailed(false);
              setLocked(true);
            }
          });
        }
        return;
      }
      // Back in the foreground. Re-read, so turning the lock on or off in Profile takes effect without a restart.
      const left = leftAt.current;
      const ownUi = leftForOwnUi.current;
      leftAt.current = null;
      leftForOwnUi.current = false;
      if (delay.current && shouldLockOnReturn({ enabled: enabled.current, choice: delay.current, leftAt: left, now: Date.now(), ownUi })) {
        setFailed(false);
        setLocked(true);
      }
      void Promise.all([isAppLockOn(), getLockAfter()]).then(([on, choice]) => {
        enabled.current = on;
        delay.current = choice;
        if (shouldLockOnReturn({ enabled: on, choice, leftAt: left, now: Date.now(), ownUi })) {
          setFailed(false);
          setLocked(true);
        }
      });
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  const tryUnlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      const ok = await unlock(t('a01.prompt'));
      if (ok) {
        recentUnlockAt = Date.now();
        setLocked(false);
        setFirstUnlockDone(true);
        setFailed(false);
      } else {
        setFailed(true);
        setNoPhoneLock(!(await canUnlock()));
      }
    } finally {
      prompting.current = false;
    }
  }, [unlock, canUnlock]);

  // A01: "The system prompt opens on its own when the screen appears."
  useEffect(() => {
    if (locked && !failed) void tryUnlock();
  }, [locked, failed, tryUnlock]);

  const open = started && firstUnlockDone && !locked;
  useEffect(() => {
    setGateOpen(open);
  }, [open]);
  useEffect(() => () => { gateOpen = true; recentUnlockAt = 0; }, []);

  // Signing out deletes this phone's copy of the data, so the lock gives nothing away.
  const signInAgain = () => {
    void authService.logout().then(() => {
      setLocked(false);
      setFirstUnlockDone(true);
    });
  };
  const lockScreen = <A01Locked failed={failed} onUnlock={() => void tryUnlock()} onUsePin={() => void tryUnlock()} onSignInAgain={noPhoneLock ? signInAgain : undefined} />;

  return (
    <View style={styles.root}>
      {started && firstUnlockDone ? (
        <View
          style={[styles.root, locked ? styles.hidden : null]}
          accessibilityElementsHidden={locked}
          importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
          testID="app-lock-content"
        >
          <AppLockStateContext.Provider value={locked}>
            <LockCoverContext.Provider value={locked ? lockScreen : null}>{children}</LockCoverContext.Provider>
          </AppLockStateContext.Provider>
        </View>
      ) : null}
      {!started ? <View style={StyleSheet.absoluteFill} testID="app-lock-loading" /> : null}
      {locked ? (
        <View style={StyleSheet.absoluteFill} testID="app-lock-screen">
          {lockScreen}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hidden: { display: 'none' },
});
