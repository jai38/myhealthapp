import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TopBar } from '../../design/components/Navigation/TopBar';
import { AppHeader } from '../../design/components/Glass/AppHeader';
import { useTheme } from '../../design/theme';
import { shouldShowOfflineBanner } from '../../services/network/connectivity';
import { useConnectivity } from '../../services/network/useConnectivity';
import { TodayBell } from '../notificationCentre/TodayBell';

export interface ScreenHeaderProps {
  title: string;
  /** 'brand': the v4 logo lockup (Today, S06); 'title': the tab's name. */
  variant?: 'title' | 'brand';
  testID?: string;
}

// Shared header for every tab. When the offline banner is showing it already covers
// the status bar area, so the header drops its own top inset.
/** The status-bar space a screen's own header must leave: none while the offline banner covers it. */
export function useHeaderTopInset(): number {
  const insets = useSafeAreaInsets();
  const { status } = useConnectivity();
  return shouldShowOfflineBanner(status) ? 0 : insets.top;
}

export function ScreenHeader({ title, variant = 'title', testID }: ScreenHeaderProps) {
  const { color: c } = useTheme();
  const topInset = useHeaderTopInset();
  return (
    <View style={{ paddingTop: topInset, backgroundColor: c.bg.screen }}>
      {variant === 'brand' ? <AppHeader testID={testID} right={<TodayBell />} /> : <TopBar title={title} testID={testID} />}
    </View>
  );
}
