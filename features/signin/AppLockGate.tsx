// App lock gate (Phase 5 task 12; screens.md A01 "locked" and "failed"). Wraps the signed-in app.
// When app lock is on and the app goes to the background, it locks: the app stays mounted (so
// nothing is lost) but is hidden from view and from screen readers, and A01 "Ayoreni is locked"
// covers it. The phone's prompt opens on its own when the lock screen appears.
import React, { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { t } from '../../design/strings';
import { getLockAfter, isAppLockOn, isAyoreniOpenedUiActive, shouldLockOnReturn, unlockWithDevice } from '../../services/security/app-lock';
import type { AppStateName } from '../../services/security/app-lock';
import { A01Locked } from './SecurityScreens';

/** True while app lock is covering the app. Read by anything that must wait for the person to unlock (the Emergency card shortcut). */
export const AppLockStateContext = createContext<boolean>(false);

export interface AppLockGateProps {
  children: React.ReactNode;
  /** For tests and the preview: start locked, and use this unlock instead of the phone's. */
  initiallyLocked?: boolean;
  unlock?: (prompt: string) => Promise<boolean>;
}

export function AppLockGate({ children, initiallyLocked = false, unlock = unlockWithDevice }: AppLockGateProps) {
  const [locked, setLocked] = useState(initiallyLocked);
  const [failed, setFailed] = useState(false);
  const enabled = useRef(false);
  // When the app went to the background, or null when that move did not count (opened UI, or not left at all).
  const leftAt = useRef<number | null>(null);
  // The app was left for something Ayoreni opened: the lock waits a short grace, then applies on return (S06).
  const leftForOwnUi = useRef(false);
  const prompting = useRef(false);

  useEffect(() => {
    let alive = true;
    void isAppLockOn().then((on) => {
      if (alive) enabled.current = on;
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
      void Promise.all([isAppLockOn(), getLockAfter()]).then(([on, choice]) => {
        enabled.current = on;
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
        setLocked(false);
        setFailed(false);
      } else {
        setFailed(true);
      }
    } finally {
      prompting.current = false;
    }
  }, [unlock]);

  // A01: "The system prompt opens on its own when the screen appears."
  useEffect(() => {
    if (locked && !failed) void tryUnlock();
  }, [locked, failed, tryUnlock]);

  return (
    <View style={styles.root}>
      <View
        style={[styles.root, locked ? styles.hidden : null]}
        accessibilityElementsHidden={locked}
        importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        testID="app-lock-content"
      >
        <AppLockStateContext.Provider value={locked}>{children}</AppLockStateContext.Provider>
      </View>
      {locked ? (
        <View style={StyleSheet.absoluteFill} testID="app-lock-screen">
          <A01Locked failed={failed} onUnlock={() => void tryUnlock()} onUsePin={() => void tryUnlock()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hidden: { display: 'none' },
});
