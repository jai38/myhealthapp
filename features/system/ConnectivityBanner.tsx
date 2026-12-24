import React from 'react';
import { View } from 'react-native';
import { usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OfflineBanner } from '../../design/components/Feedback/OfflineBanner';
import { useTheme } from '../../design/theme';
import { shouldShowOfflineBanner } from '../../services/network/connectivity';
import { useConnectivity } from '../../services/network/useConnectivity';

/** Today (the tab's index route) shows its own slim offline line instead of this banner (owner, 21 Dec 2026). */
export const TODAY_PATH = '/';

/** True when the banner is drawn: offline, anywhere but Today. A header drops its status-bar space only then (T01-32). */
export function useOfflineBannerShown(hidden?: boolean): boolean {
  const pathname = usePathname();
  const { status } = useConnectivity();
  return !(hidden ?? pathname === TODAY_PATH) && shouldShowOfflineBanner(status);
}

// Shown above the signed-in app. Clears on its own when the connection returns. `hidden` overrides the route check (the dev preview).
export function ConnectivityBanner({ hidden }: { hidden?: boolean } = {}) {
  const shown = useOfflineBannerShown(hidden);
  const { refresh, refreshing } = useConnectivity();
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  if (!shown) return null;
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: color.dose.upcoming.bg }}>
      <OfflineBanner onRetry={refresh} retrying={refreshing} testID="offline-banner" />
    </View>
  );
}
