// What this phone shows or will ring about ONE managed profile, so it can be taken off when access to it ends.
// Two kinds: the server's pushes (their data names the profile) and the record-check reminders set while acting on it
// (their ids are noted here, on this phone only; the notification itself carries no patient id). Dose reminders are
// only ever the phone owner's own medicines. Ids only, nothing logged (rule 8).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getActingProfile } from '../profile/acting-profile';
import { getNotifications } from '../reminders/native';

/** `persisted_`, so the sign-out wipe sweeps it. */
export const PROFILE_REMINDERS_KEY = '@myhealthapp/persisted_profile_reminders';

async function read(): Promise<Record<string, string>> {
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(PROFILE_REMINDERS_KEY)) ?? '{}') as unknown;
    return raw && typeof raw === 'object' ? (raw as Record<string, string>) : {};
  } catch {
    return {};
  }
}

let chain: Promise<unknown> = Promise.resolve();
function change(edit: (map: Record<string, string>) => void): Promise<void> {
  const next = chain.then(async () => {
    const map = await read();
    edit(map);
    await AsyncStorage.setItem(PROFILE_REMINDERS_KEY, JSON.stringify(map));
  });
  chain = next.catch(() => undefined);
  return chain as Promise<void>;
}

/** Notes that a local reminder was set while acting on a managed profile. Does nothing on the person's own. */
export function noteProfileReminder(notificationId: string): Promise<void> {
  const acting = getActingProfile();
  if (acting?.kind !== 'managed') return Promise.resolve();
  return change((map) => void (map[notificationId] = acting.profileId));
}

/** Takes off this phone every notification, waiting or already shown, about this profile. Never throws. */
export async function cancelProfileNotifications(profileId: string): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  const noted = Object.entries(await read())
    .filter(([, p]) => p === profileId)
    .map(([id]) => id);
  type Named = { identifier: string; content?: { data?: { patientProfileId?: unknown } | null } };
  const about = (r: Named | undefined) => !!r && (noted.includes(r.identifier) || r.content?.data?.patientProfileId === profileId);
  try {
    for (const id of noted) await N.cancelScheduledNotificationAsync?.(id)?.catch(() => {});
    for (const r of ((await N.getAllScheduledNotificationsAsync?.()) ?? []) as Named[]) {
      if (about(r) && !noted.includes(r.identifier)) await N.cancelScheduledNotificationAsync?.(r.identifier)?.catch(() => {});
    }
    for (const n of ((await N.getPresentedNotificationsAsync?.()) ?? []) as Array<{ request?: Named }>) {
      if (about(n.request)) await N.dismissNotificationAsync?.(n.request!.identifier)?.catch(() => {});
    }
    if (noted.length > 0) await change((map) => noted.forEach((id) => delete map[id]));
  } catch {
    // Nothing to read here.
  }
}
