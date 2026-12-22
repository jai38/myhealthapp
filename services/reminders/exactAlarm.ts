// Android 12+ "Alarms & reminders". The app declares SCHEDULE_EXACT_ALARM; expo-notifications then sets exact alarms when
// the phone allows it and inexact ones (which can ring many minutes late) when it does not. Android 14 no longer allows it
// for a new install by default, and there is no JS way to read it, so the person is asked once, in plain words, to check
// it in Settings. USE_EXACT_ALARM is deliberately not declared: Google Play limits it to alarm clock, timer and calendar
// apps, and a medicine app is not clearly one of them.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Platform } from 'react-native';

export const EXACT_ALARM_ASKED_KEY = '@ayoreni/reminders/exact_alarm_asked';
/** The first Android version that leaves the permission off for a new install. */
export const EXACT_ALARM_OFF_BY_DEFAULT_API = 34;

let visible = false;
const listeners = new Set<() => void>();
function set(next: boolean): void {
  visible = next;
  for (const l of listeners) l();
}
export const exactAlarmPromptVisible = (): boolean => visible;
export function subscribeExactAlarmPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const closeExactAlarmPrompt = (): void => set(false);

/** Shows the explanation once on this phone, where the permission starts off. Never throws. */
export async function offerExactAlarm(os: string = Platform.OS, version: unknown = Platform.Version): Promise<void> {
  if (os !== 'android' || typeof version !== 'number' || version < EXACT_ALARM_OFF_BY_DEFAULT_API) return;
  try {
    if ((await AsyncStorage.getItem(EXACT_ALARM_ASKED_KEY)) === '1') return;
    await AsyncStorage.setItem(EXACT_ALARM_ASKED_KEY, '1');
    set(true);
  } catch {
    // The help screen still has the row.
  }
}

type Launcher = { startActivityAsync: (action: string, params?: { data?: string }) => Promise<unknown> };

/** Opens this app's "Alarms & reminders" page; resolves when the person comes back. Falls back to the app's settings. */
export async function openExactAlarmSettings(): Promise<void> {
  try {
    const launcher: Launcher = require('expo-intent-launcher');
    // Loaded only here: both pull in native code that unit tests and the web build do not need.
    const pkg: string | undefined = require('expo-constants').default?.expoConfig?.android?.package;
    await launcher.startActivityAsync('android.settings.REQUEST_SCHEDULE_EXACT_ALARM', pkg ? { data: `package:${pkg}` } : undefined);
  } catch {
    await Linking.openSettings().catch(() => {});
  }
}
