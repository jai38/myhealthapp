// Phase 8 T2: the one place that touches `expo-notifications`. Everything else asks this file, so tests can
// hand in a fake module and the web build and unit tests never load the native one.
import { Platform } from 'react-native';
import { t } from '../../design/strings';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type NotificationsModule = any;

let override: NotificationsModule | null = null;

/** TEST ONLY: hand in a fake native module. Pass null to go back to none. */
export function setNotificationsModuleForTesting(mock: NotificationsModule | null): void {
  override = mock;
  handlerSet = false;
  channelsReady = false;
}

export function getNotifications(): NotificationsModule | null {
  if (override !== null) return override;
  if (Platform.OS === 'web' || (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return typeof require !== 'undefined' ? require('expo-notifications') : null;
  } catch {
    return null;
  }
}

// D4: three Android channels. Ids are new; the old "medication-reminders" channel is removed.
export const CHANNEL_MEDICINE = 'medicine-reminders';
export const CHANNEL_RECORD = 'record-reminders';
// Matches the channel id the server sends account pushes on (api.md, Phase 8 T1). Do not change one without the other.
export const CHANNEL_ACCOUNT = 'account_security';
const OLD_CHANNEL = 'medication-reminders';

export const CATEGORY_MEDICINE = 'medicine-reminder';
export const ACTION_SNOOZE = 'SNOOZE';

let channelsReady = false;

/** Android channels and the Snooze action. Safe to call often; does nothing the second time. */
export async function ensureSetup(): Promise<void> {
  const N = getNotifications();
  if (!N || channelsReady) return;
  try {
    if (Platform.OS === 'android' || override !== null) {
      if (typeof N.setNotificationChannelAsync === 'function') {
        const imp = N.AndroidImportance ?? { HIGH: 4, DEFAULT: 3 };
        await N.setNotificationChannelAsync(CHANNEL_MEDICINE, {
          name: t('reminders.channel.medicine'),
          importance: imp.HIGH,
          sound: 'default',
          enableVibrate: true,
          vibrationPattern: [0, 250, 250, 250],
          // No medicine name or health text ever shows on a locked screen unless the person turned names on.
          lockscreenVisibility: N.AndroidNotificationVisibility?.PRIVATE,
        });
        await N.setNotificationChannelAsync(CHANNEL_RECORD, { name: t('reminders.channel.record'), importance: imp.DEFAULT });
        await N.setNotificationChannelAsync(CHANNEL_ACCOUNT, { name: t('reminders.channel.account'), importance: imp.HIGH });
      }
      if (typeof N.deleteNotificationChannelAsync === 'function') await N.deleteNotificationChannelAsync(OLD_CHANNEL).catch(() => {});
    }
    if (typeof N.setNotificationCategoryAsync === 'function') {
      // One action. There is no Taken or Skip button (D3).
      await N.setNotificationCategoryAsync(CATEGORY_MEDICINE, [
        { identifier: ACTION_SNOOZE, buttonTitle: t('reminders.action.snooze'), options: { opensAppToForeground: false } },
      ]);
    }
    channelsReady = true;
  } catch {
    // A failed setup is retried on the next call; scheduling still works with the default channel.
  }
}

let handlerSet = false;

/**
 * How a notification shows while Ayoreni is open. Display options only: it never touches a dose.
 * No app-icon badge (D11).
 */
export function configureForegroundHandler(): void {
  const N = getNotifications();
  if (!N || handlerSet || typeof N.setNotificationHandler !== 'function') return;
  handlerSet = true;
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * D8: every scheduled and delivered notification on this phone. Used when the person leaves (sign-out,
 * deactivate, delete, another user) so the next person sees nobody's medicines. Best effort; never throws.
 * A leaf function on purpose: the auth service calls it, so it must not import the engine.
 */
export async function cancelEverything(): Promise<void> {
  const N = getNotifications();
  if (!N) return;
  try {
    if (typeof N.cancelAllScheduledNotificationsAsync === 'function') await N.cancelAllScheduledNotificationsAsync();
    else if (typeof N.getAllScheduledNotificationsAsync === 'function') {
      for (const n of await N.getAllScheduledNotificationsAsync()) await N.cancelScheduledNotificationAsync(n.identifier).catch(() => {});
    }
    if (typeof N.dismissAllNotificationsAsync === 'function') await N.dismissAllNotificationsAsync();
  } catch {
    // Best effort.
  }
}
