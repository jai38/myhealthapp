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
import { Platform } from 'react-native';
import { getNotifications } from './native';

export interface DeviceRemindersSource {
  /** True when reminders should ring on this phone. */
  isOn(): Promise<boolean>;
}

let remindersSource: DeviceRemindersSource = { isOn: async () => true };

export function setDeviceRemindersSource(source: DeviceRemindersSource | null): void {
  remindersSource = source ?? { isOn: async () => true };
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
