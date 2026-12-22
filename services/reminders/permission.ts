// Phase 8 T2 (D4, D5): notification permission and the status Screen A and C read.
// The system prompt is shown by the "Allow reminders" step after sign-in (allowStep.ts), or when the person first
// turns a reminder on, never by a top-up. A decline changes nothing the person chose: `remindersOn` stays as it was.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ensureSetup, getNotifications } from './native';

export type ReminderPermission = 'granted' | 'blocked' | 'not_asked';
/** Android 12 and later "Alarms & reminders". expo-notifications does not expose it yet, so it reads 'unknown'. */
export type ExactAlarm = 'allowed' | 'blocked' | 'unknown' | 'not_applicable';

export interface ReminderStatus {
  permission: ReminderPermission;
  exactAlarm: ExactAlarm;
}

const ASKED_KEY = '@ayoreni/reminders/permission_asked';

async function wasAsked(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ASKED_KEY)) === '1';
  } catch {
    return false;
  }
}

async function markAsked(): Promise<void> {
  try {
    await AsyncStorage.setItem(ASKED_KEY, '1');
  } catch {
    // Not remembering is safe: the system itself does not show the prompt twice on iPhone.
  }
}

/** TEST ONLY: forget that the prompt was shown. */
export async function resetPermissionAskedForTesting(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ASKED_KEY);
  } catch {
    // ignore
  }
}

/** Whether notifications can reach this phone now. Never prompts. */
export async function getReminderStatus(): Promise<ReminderStatus> {
  const exactAlarm: ExactAlarm = Platform.OS === 'android' ? 'unknown' : 'not_applicable';
  const N = getNotifications();
  if (!N || typeof N.getPermissionsAsync !== 'function') return { permission: 'blocked', exactAlarm };
  try {
    const p = await N.getPermissionsAsync();
    if (p.status === 'granted') return { permission: 'granted', exactAlarm };
    // Not yet asked on this phone is not a block: no problem card should show before the person turns one on.
    const undetermined = p.status === 'undetermined' && !(await wasAsked());
    return { permission: undetermined ? 'not_asked' : 'blocked', exactAlarm };
  } catch {
    return { permission: 'blocked', exactAlarm };
  }
}

/** True when Ayoreni may send notifications to this phone right now. Never prompts. */
export async function canNotify(): Promise<boolean> {
  return (await getReminderStatus()).permission === 'granted';
}

export type PermissionResult = 'granted' | 'denied';

type AfterGrant = () => void;
let afterGrant: AfterGrant | null = null;
/** The engine registers here so a granted permission starts scheduling at once. */
export function onPermissionGranted(fn: AfterGrant | null): void {
  afterGrant = fn;
}

/**
 * The "Allow reminders" step: asks whenever the system will still show the prompt, also after an earlier ask (the
 * person tapped the button). Never throws.
 */
export async function promptForNotifications(): Promise<PermissionResult> {
  const N = getNotifications();
  if (!N || typeof N.getPermissionsAsync !== 'function') return 'denied';
  try {
    await ensureSetup();
    const current = await N.getPermissionsAsync();
    if (current.status !== 'granted') {
      if (current.canAskAgain === false) return 'denied';
      await markAsked();
      const next = await N.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
      if (next.status !== 'granted') return 'denied';
    }
    afterGrant?.();
    return 'granted';
  } catch {
    return 'denied';
  }
}

/**
 * Asks for notification permission once, when the person first turns a reminder on. Later calls never
 * prompt again: a blocked phone is sent to its settings by the screen (Screen A and C). Safe to call when
 * already granted, and never throws.
 */
export async function requestReminderPermission(): Promise<PermissionResult> {
  const N = getNotifications();
  if (!N || typeof N.getPermissionsAsync !== 'function') return 'denied';
  try {
    // Android 13 and later: the channel must exist before the prompt.
    await ensureSetup();
    const current = await N.getPermissionsAsync();
    if (current.status === 'granted') return 'granted';
    if (current.canAskAgain === false || (await wasAsked())) return 'denied';
    await markAsked();
    const next = await N.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    if (next.status === 'granted') {
      afterGrant?.();
      return 'granted';
    }
    return 'denied';
  } catch {
    return 'denied';
  }
}
