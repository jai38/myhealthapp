// Screenshot and screen-recording protection (Phase v2-11 T1, PR-04 Screen B, AT-PR4-04, 16 and 18).
// Health screens block screenshots and screen sharing unless the person turned on "Allow screenshots" on this
// phone. The recovery code screens (A02) block them always: a screenshot syncs to the photo cloud.
// expo-screen-capture keeps one block per key, so releasing the health key never lifts the A02 key.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';

const KEY = '@myhealthapp/allow_screenshots';

/** The key the signed-in app holds while screenshots are not allowed. */
export const HEALTH_CAPTURE_KEY = 'health';
/** The key the recovery code screens hold, whatever the setting says. */
export const RECOVERY_CAPTURE_KEY = 'recovery-code';

// PR4-OD-7. expo-screen-capture 57 blocks screenshots (a secure layer on the key window) and recordings (a black
// cover while the screen is captured) on iOS, from its source. Not yet confirmed on a real iPhone, so this one
// switch hides the row and the A02 block on iPhone if the device check says otherwise.
export const IOS_CAPTURE_BLOCK_CONFIRMED = true;

/** True where the phone can block screenshots, so the setting row means something. */
export function captureBlockable(os: string = Platform.OS): boolean {
  return os === 'android' || (os === 'ios' && IOS_CAPTURE_BLOCK_CONFIRMED);
}

/** Whether health screens are blocked for this setting. Pure. */
export function shouldBlockHealthScreens(allowScreenshots: boolean): boolean {
  return !allowScreenshots;
}

export async function getAllowScreenshots(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === 'on';
  } catch {
    // Unreadable: stay blocked.
    return false;
  }
}

type Listener = (allow: boolean) => void;
const listeners = new Set<Listener>();

/** Follows the setting as it changes, so the Screen B switch takes effect at once. Returns the unsubscribe. */
export function subscribeAllowScreenshots(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export async function setAllowScreenshots(allow: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, allow ? 'on' : 'off');
  } catch {
    // Storage unavailable: the setting stays as it was.
    return;
  }
  for (const listener of [...listeners]) listener(allow);
}

/** Starts a block under `key`. Never throws: where blocking is unavailable it does nothing. */
export async function blockCapture(key: string): Promise<void> {
  if (!captureBlockable()) return;
  try {
    await ScreenCapture.preventScreenCaptureAsync(key);
  } catch {
    // No key window yet, or the module is missing: nothing more can be done here.
  }
}

/** Ends the block held under `key`; the phone stays blocked while any other key holds one. */
export async function releaseCapture(key: string): Promise<void> {
  if (!captureBlockable()) return;
  try {
    await ScreenCapture.allowScreenCaptureAsync(key);
  } catch {
    // Nothing was blocked.
  }
}

/** iPhone only: the native blur over the app switcher preview, on top of the in-app cover. */
export async function setNativeSwitcherBlur(on: boolean): Promise<void> {
  if (Platform.OS !== 'ios') return;
  try {
    if (on) await ScreenCapture.enableAppSwitcherProtectionAsync(0.9);
    else await ScreenCapture.disableAppSwitcherProtectionAsync();
  } catch {
    // The in-app cover still works.
  }
}
