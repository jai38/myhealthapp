// App lock (Phase 5 task 12, P1; screens.md A01). The phone's own biometrics or PIN through
// expo-local-authentication: the face or fingerprint never leaves the phone, and Ayoreni
// stores only whether the lock is on.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';

const KEY = '@myhealthapp/app_lock';

export type AppStateName = 'active' | 'background' | 'inactive' | 'unknown' | 'extension';

/** Locks when the app goes to the background (A01 "Locks when you leave"). */
export function shouldLock(next: AppStateName, enabled: boolean): boolean {
  return enabled && next === 'background';
}

// Lock after (Phase 10 D13, PR-04 Screen B). Right away is the default and keeps the behaviour
// above; 1 and 5 minutes wait that long after the app was left. Stored per phone, next to the lock flag.
export type LockAfter = 'now' | '1m' | '5m';
export const LOCK_AFTER_VALUES: readonly LockAfter[] = ['now', '1m', '5m'];
const LOCK_AFTER_KEY = '@myhealthapp/app_lock_after';
const LOCK_AFTER_MS: Record<LockAfter, number> = { now: 0, '1m': 60_000, '5m': 300_000 };

export function lockAfterMs(choice: LockAfter): number {
  return LOCK_AFTER_MS[choice];
}

export function parseLockAfter(raw: string | null | undefined): LockAfter {
  return raw === '1m' || raw === '5m' ? raw : 'now';
}

export async function getLockAfter(): Promise<LockAfter> {
  try {
    return parseLockAfter(await AsyncStorage.getItem(LOCK_AFTER_KEY));
  } catch {
    return 'now';
  }
}

export async function setLockAfter(choice: LockAfter): Promise<void> {
  try {
    await AsyncStorage.setItem(LOCK_AFTER_KEY, choice);
  } catch {
    // Storage unavailable: the choice stays as it was.
  }
}

/**
 * On return to the foreground: lock when the app was away for at least the chosen time. `leftAt` is when it
 * went to the background (null when that move did not count: see withAyoreniOpenedUi). Pure, so it is tested
 * in node; the clock is the caller's.
 */
export function shouldLockOnReturn({
  enabled,
  choice,
  leftAt,
  now,
  ownUi = false,
}: {
  enabled: boolean;
  choice: LockAfter;
  leftAt: number | null;
  now: number;
  /** The app was left for something Ayoreni opened (camera, picker, share sheet): a short grace, not a free pass. */
  ownUi?: boolean;
}): boolean {
  if (!enabled || leftAt === null) return false;
  // A clock that moved backwards is not proof the person was away briefly: lock.
  if (now < leftAt) return true;
  // S06: the grace for Ayoreni's own pickers is brief. Once the chosen time has passed, and the grace with it, lock.
  const wait = ownUi ? Math.max(lockAfterMs(choice), OWN_UI_GRACE_AWAY_MS) : lockAfterMs(choice);
  return now - leftAt >= wait;
}

/** The longest a person can be in the camera, a picker or the share sheet before the lock applies on return. */
export const OWN_UI_GRACE_AWAY_MS = 60_000;

// Leaving for something Ayoreni opened (the camera, a picker, the share sheet, the phone's settings) doesn't
// start the timer (PR-04 Screen B, AT-PR4-03 and 11). Anything else the person switches to does.
let openedUiDepth = 0;

export function isAyoreniOpenedUiActive(): boolean {
  return openedUiDepth > 0;
}

/** Wraps a call that sends the person to something Ayoreni opened. Always closes, even when `fn` throws. */
export async function withAyoreniOpenedUi<T>(fn: () => Promise<T>): Promise<T> {
  openedUiDepth += 1;
  try {
    return await fn();
  } finally {
    // The foreground event can land just after the promise settles; hold the window open a moment longer.
    setTimeout(() => {
      openedUiDepth = Math.max(0, openedUiDepth - 1);
    }, OPENED_UI_GRACE_MS);
  }
}

const OPENED_UI_GRACE_MS = 1000;

export async function isAppLockOn(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === 'on';
  } catch {
    return false;
  }
}

/** For the cold start: a setting that cannot be read counts as "on", so the lock fails closed (H4). */
export async function isAppLockOnFailClosed(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === 'on';
  } catch {
    return true;
  }
}

export async function setAppLock(on: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Storage unavailable: the lock stays as it was.
  }
}

/** True when the phone has a biometric or a PIN/passcode set, so app lock can work. */
export async function canUseAppLock(): Promise<boolean> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    return level > LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

export type LockMethod = 'faceId' | 'fingerprint' | 'pin';

export async function lockMethod(): Promise<LockMethod> {
  try {
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'faceId';
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint';
  } catch {
    // Fall through.
  }
  return 'pin';
}

/**
 * Asks the phone to confirm it's the owner. The system prompt also offers the phone's PIN or
 * passcode (device fallback is allowed), which is what "Use Phone PIN" relies on:
 * expo-local-authentication can't open the PIN prompt on its own. Returns true only on success.
 */
export async function unlockWithDevice(promptMessage: string): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      disableDeviceFallback: false,
    });
    return result.success === true;
  } catch {
    return false;
  }
}
