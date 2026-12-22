import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppHeader } from '../../design/components/Glass/AppHeader';
import { Text } from '../../design/components/Foundations/Text';
import { layout, space } from '../../design/tokens';
import { shouldShowOfflineBanner } from '../../services/network/connectivity';
import { useConnectivity } from '../../services/network/useConnectivity';
import { HeaderSwitcher } from '../family/HeaderSwitcher';
import { TodayBell } from '../notificationCentre/TodayBell';

export interface ScreenHeaderProps {
  title: string;
  /** 'brand': the v4 logo lockup (Today, S06); 'title': the tab's left-aligned Large Title. */
  variant?: 'title' | 'brand';
  /** Glass circles at the right of a Large Title (search). Use GlassCircleButton. */
  right?: React.ReactNode;
  /** False on the Profile tab, which has its own Switch under the name. */
  switcher?: boolean;
  testID?: string;
}

/** The status-bar space a screen's own header must leave: none while the offline banner covers it. */
export function useHeaderTopInset(): number {
  const insets = useSafeAreaInsets();
  const { status } = useConnectivity();
  return shouldShowOfflineBanner(status) ? 0 : insets.top;
}

// Shared header for every tab, and the only place a tab screen pads the status bar (the Screen under it
// pads nothing, A-SH-01). Transparent, so the mesh behind the tab shows through. When the offline banner is
// showing it already covers the status bar area, so the header drops its own top inset.
export function ScreenHeader({ title, variant = 'title', right, switcher = true, testID }: ScreenHeaderProps) {
  const topInset = useHeaderTopInset();
  return (
    <View style={{ paddingTop: topInset }} testID={testID && `${testID}-inset`}>
      {variant === 'brand' ? (
        <AppHeader testID={testID} left={switcher ? <HeaderSwitcher /> : undefined} right={<TodayBell />} />
      ) : (
        <View style={styles.large}>
          {switcher ? <HeaderSwitcher /> : null}
          <Text variant="display" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} accessibilityRole="header" style={styles.largeTitle} testID={testID}>
            {title}
          </Text>
          {right ? <View style={styles.right}>{right}</View> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  large: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenMargin,
    paddingTop: space.xs,
    paddingBottom: space.xs,
  },
  largeTitle: { flex: 1 },
  right: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
