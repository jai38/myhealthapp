// Phase 8 T2 (D7, D9): the two things the server will know about this phone once T1 lands. Both sit behind
// small interfaces so the engine works before then.
//
// 1. "Reminders on this phone". The server stores `remindersEnabled` per device. Until it is connected,
//    this phone counts as on.
//    TODO(lead, after T1): call setDeviceRemindersSource({ isOn }) with the server's get, and add the setter T3
//    needs. The endpoint path is not in api.md yet, so none is invented here.
// 2. The Expo push token. Registered per device, for account alerts only. No-op until a sink is set.
//    TODO(lead, after T1): call setPushTokenSink({ register, remove }) with the token endpoints.
// Neither sends a patient id or any health text. The token is never logged.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getNotifications } from './native';

export interface DeviceRemindersSource {
  /** True when reminders should ring on this phone. */
  isOn(): Promise<boolean>;
  /**
   * Phase 8 T3 (PR-05 Screen A and C): turn reminders on or off for this phone. Absent until T1's `PUT` is
   * connected; the screens then show the switch as not changeable rather than pretend.
   */
  setOn?(on: boolean): Promise<void>;
  /** D7: `{ useDefault: true }` when a reminder is first turned on here (on only if no other phone is on). */
  claim?(): Promise<void>;
  /** How many phones are signed in (Screen A shows its row only when more than 1), or null when unknown. */
  phonesSignedIn?(): Promise<number | null>;
  /** The name of the phone that rings, for "Reminders ring on iPhone 15" when this one is off. */
  ringingPhoneName?(): Promise<string | null>;
}

let remindersSource: DeviceRemindersSource = { isOn: async () => true };

export function setDeviceRemindersSource(source: DeviceRemindersSource | null): void {
  remindersSource = source ?? { isOn: async () => true };
}

/** True once the server's set call is connected (T1). Until then the Screen A switch cannot change anything. */
export function canSetRemindersOnThisPhone(): boolean {
  return typeof remindersSource.setOn === 'function';
}

/** Turns reminders on or off for this phone, then tells the caller to top up. Throws when not connected or failed. */
export async function setRemindersOnThisPhone(on: boolean): Promise<void> {
  const set = remindersSource.setOn;
  if (typeof set !== 'function') throw new Error('reminders-on-this-phone is not connected');
  await set.call(remindersSource, on);
}

/** Set when the person turned "Reminders on this phone" off: saving a medicine must not turn it back on. */
export const PHONE_OFF_KEY = '@ayoreni/reminders/phone_off_by_choice';

export async function setPhoneOffByChoice(off: boolean): Promise<void> {
  try {
    if (off) await AsyncStorage.setItem(PHONE_OFF_KEY, '1');
    else await AsyncStorage.removeItem(PHONE_OFF_KEY);
  } catch {
    // The server still holds the switch.
  }
}

/** D7: asked when a reminder is first turned on (M03, M02, Screen B). Best effort and never throws. */
export async function claimRemindersOnThisPhone(): Promise<void> {
  try {
    if ((await AsyncStorage.getItem(PHONE_OFF_KEY)) === '1') return;
    await remindersSource.claim?.();
  } catch {
    // The person can still turn it on in Notifications.
  }
}

/** Phones signed in, or null when unknown (not connected, not a phone session, offline). */
export async function phonesSignedIn(): Promise<number | null> {
  try {
    return (await remindersSource.phonesSignedIn?.()) ?? null;
  } catch {
    return null;
  }
}

/** The phone that rings when this one is off, or null when unknown. Never throws. */
export async function ringingPhoneName(): Promise<string | null> {
  try {
    return (await remindersSource.ringingPhoneName?.()) ?? null;
  } catch {
    return null;
  }
}

/** A failed or slow read counts as on: a dose reminder must not go missing because a lookup failed. */
export async function remindersOnThisPhone(): Promise<boolean> {
  try {
    return await remindersSource.isOn();
  } catch {
    return true;
  }
}

export interface PushTokenSink {
  register(input: { token: string; platform: 'ios' | 'android' }): Promise<void>;
  remove(): Promise<void>;
}

let sink: PushTokenSink | null = null;

export function setPushTokenSink(next: PushTokenSink | null): void {
  sink = next;
}

/**
 * Gets this phone's Expo push token and hands it to the sink. Does nothing without a sink or a
 * permission, never throws and never blocks the caller: call it without awaiting.
 */
export async function registerPushToken(opts: { projectId?: string; platform?: string } = {}): Promise<void> {
  const target = sink;
  const N = getNotifications();
  if (!target || !N || typeof N.getExpoPushTokenAsync !== 'function') return;
  const platform = opts.platform ?? Platform.OS;
  if (platform !== 'ios' && platform !== 'android') return;
  const projectId = opts.projectId ?? defaultProjectId();
  try {
    const perm = await N.getPermissionsAsync();
    if (perm.status !== 'granted') return;
    const res = await N.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    if (res?.data) await target.register({ token: String(res.data), platform });
  } catch {
    // Account alerts still reach the bell. Try again at the next app open.
  }
}

/** Takes this phone's token off the server on sign-out. Best effort. */
export async function removePushToken(): Promise<void> {
  const target = sink;
  if (!target) return;
  try {
    await target.remove();
  } catch {
    // ignore
  }
}

function defaultProjectId(): string | undefined {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Constants = require('expo-constants').default;
    const id = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    return typeof id === 'string' ? id : undefined;
  } catch {
    return undefined;
  }
}
