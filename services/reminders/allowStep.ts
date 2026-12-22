// The "Allow reminders" step: shown after the code is verified and before the profile is made, and once to someone
// already signed in whose phone has not allowed reminders. It asks for notification permission, then opens Android's
// "Alarms & reminders" page. It reads and writes no dose and no course (rules 14 and 15).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Platform } from 'react-native';
import { claimRemindersOnThisPhone } from './device';
import { notifyCoursesChanged } from './changes';
import { EXACT_ALARM_ASKED_KEY, EXACT_ALARM_OFF_BY_DEFAULT_API, openExactAlarmSettings } from './exactAlarm';
import { getNotifications } from './native';
import { getReminderStatus, promptForNotifications } from './permission';

/** Who answered the step on this phone, and how. Holds the account id only. */
export const ALLOW_STEP_KEY = '@ayoreni/reminders/allow_step';

export type AllowAnswer = 'allowed' | 'declined';

export interface PhoneOs {
  os: string;
  version: unknown;
}
export const phoneOs = (): PhoneOs => ({ os: Platform.OS, version: Platform.Version });

/** Android 14 and later leave "Alarms & reminders" off for a new install. It cannot be read from here. */
export const needsAlarmPage = ({ os, version }: PhoneOs): boolean => os === 'android' && typeof version === 'number' && version >= EXACT_ALARM_OFF_BY_DEFAULT_API;

async function readAnswer(userId: string): Promise<AllowAnswer | null> {
  try {
    const raw = await AsyncStorage.getItem(ALLOW_STEP_KEY);
    const v = raw ? (JSON.parse(raw) as { userId?: string; answer?: AllowAnswer }) : null;
    return v && v.userId === userId ? (v.answer ?? null) : null;
  } catch {
    return null;
  }
}

export async function saveAllowAnswer(userId: string, answer: AllowAnswer): Promise<void> {
  try {
    await AsyncStorage.setItem(ALLOW_STEP_KEY, JSON.stringify({ userId, answer }));
  } catch {
    // The step shows again at the next open. Safe.
  }
  changed();
}

/** True while the person has not answered and something is still missing on this phone. */
export async function needsAllowStep(userId: string, phone: PhoneOs = phoneOs()): Promise<boolean> {
  if ((phone.os !== 'android' && phone.os !== 'ios') || !getNotifications()) return false;
  if ((await readAnswer(userId)) !== null) return false;
  if ((await getReminderStatus()).permission !== 'granted') return true;
  if (!needsAlarmPage(phone)) return false;
  try {
    return (await AsyncStorage.getItem(EXACT_ALARM_ASKED_KEY)) !== '1';
  } catch {
    return false;
  }
}

/** True when this person said no (Not now, or Don't allow): Today then offers to turn reminders on. */
export async function declinedAllowStep(userId: string): Promise<boolean> {
  return (await readAnswer(userId)) === 'declined';
}

export interface AllowDeps {
  openAlarmPage?: () => Promise<void>;
  openAppSettings?: () => Promise<void>;
  /** Runs when permission is there: the engine sets every medicine reminder again. */
  schedule?: () => Promise<unknown>;
}

/** Asks in order: notifications, then "Alarms & reminders". Never throws. */
export async function runAllowStep(userId: string, phone: PhoneOs = phoneOs(), deps: AllowDeps = {}): Promise<AllowAnswer> {
  const openAppSettings = deps.openAppSettings ?? (() => Linking.openSettings());
  let granted = (await promptForNotifications()) === 'granted';
  if (!granted) {
    // Android stops showing the prompt after two refusals: only the app's settings page can turn it on then.
    const current = await getNotifications()?.getPermissionsAsync?.().catch(() => null);
    if (current && current.canAskAgain === false) {
      await openAppSettings().catch(() => {});
      granted = (await getReminderStatus()).permission === 'granted';
    }
  }
  const answer: AllowAnswer = granted ? 'allowed' : 'declined';
  if (granted) {
    await claimRemindersOnThisPhone();
    if (needsAlarmPage(phone)) {
      try {
        await AsyncStorage.setItem(EXACT_ALARM_ASKED_KEY, '1');
      } catch {
        // The one-time dialog may ask again later.
      }
      await (deps.openAlarmPage ?? openExactAlarmSettings)().catch(() => {});
    }
    notifyCoursesChanged();
    await deps.schedule?.().catch(() => {});
  }
  await saveAllowAnswer(userId, answer);
  return answer;
}

// The step can be opened again from Today and from Settings. `revision` also tells those screens to read again
// after the step closes.
let requests = 0;
let revision = 0;
const listeners = new Set<() => void>();
function changed(): void {
  revision += 1;
  for (const l of [...listeners]) l();
}
export function openAllowStep(): void {
  requests += 1;
  changed();
}
export const allowStepRequests = (): number => requests;
export const allowStepRevision = (): number => revision;
export function subscribeAllowStep(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
