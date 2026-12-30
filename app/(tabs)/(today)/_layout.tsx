import React from 'react';
import { Stack } from 'expo-router';
import { rootScreenOptions, tabStackLayout, tabStackNavigatorLayout, tabStackScreenOptions } from '../../../features/shell/tabStackLayout';
import { t } from '../../../design/strings';
import { useTheme } from '../../../design/theme';
import { ScreenHeader } from '../../../features/shell/ScreenHeader';

// The Today tab's own stack (owner's phone feedback, 30 Dec 2026). The bell's Notifications (NB-01) and, from there,
// Notification settings, Medicine reminders and Reminders not arriving? are pushed inside the tab, so the tab bar
// stays under them with Today selected, and tapping another tab shows that tab, not these screens. Before, the
// Notifications screen was pushed over the whole app (no tab bar), and its settings landed in the Profile tab's stack,
// so Profile kept showing Notification settings. Paths are unchanged (the group name is not part of the URL).
// The settings screens are shared with the Profile stack (app/(tabs)/(today,profile)/): the router opens the copy in the
// stack you are in.
export const unstable_settings = { initialRouteName: 'index' };

// A pushed screen is opaque (its own mesh), so the screen under it never shows through the transition.
const screenLayout = tabStackLayout('index');
// NAV-03: a link from another tab opens this stack with its first screen under the linked one.
const navigatorLayout = tabStackNavigatorLayout('index');

export default function TodayStack() {
  const { color } = useTheme();
  return (
    <Stack screenLayout={screenLayout} screenOptions={tabStackScreenOptions(color.bg.screen)} layout={navigatorLayout}>
      {/* S06: Today's header is the logo lockup. */}
      <Stack.Screen name="index" options={{ ...rootScreenOptions, headerShown: true, header: () => <ScreenHeader title={t('nav.today')} variant="brand" /> }} />
    </Stack>
  );
}
