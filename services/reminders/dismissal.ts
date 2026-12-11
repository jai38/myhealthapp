// Phase 8 T3 (D12): "Not Now" on the Today card hides it for 7 days. Kept on this phone only. It changes no
// dose, no reminder and nothing on the server.
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TODAY_CARD_DISMISS_KEY = '@ayoreni/reminders/today_card_dismissed_at';
export const TODAY_CARD_HIDE_MS = 7 * 24 * 60 * 60 * 1000;

/** True while the card is still hidden. Anything unreadable shows the card (a problem should not stay hidden). */
export function isDismissed(storedAt: string | null | undefined, nowMs: number): boolean {
  const at = Number(storedAt);
  if (!storedAt || !Number.isFinite(at)) return false;
  return nowMs >= at && nowMs - at < TODAY_CARD_HIDE_MS;
}

export async function readTodayCardDismissed(nowMs: number): Promise<boolean> {
  try {
    return isDismissed(await AsyncStorage.getItem(TODAY_CARD_DISMISS_KEY), nowMs);
  } catch {
    return false;
  }
}

export async function dismissTodayCard(nowMs: number): Promise<void> {
  try {
    await AsyncStorage.setItem(TODAY_CARD_DISMISS_KEY, String(nowMs));
  } catch {
    // The card comes back at the next open. Safe.
  }
}

/** Used when the person leaves, so the next person on this phone starts with the card able to show. */
export async function resetTodayCardDismissal(): Promise<void> {
  try {
    await AsyncStorage.removeItem(TODAY_CARD_DISMISS_KEY);
  } catch {
    // ignore
  }
}
