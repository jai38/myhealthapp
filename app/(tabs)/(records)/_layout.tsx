import React from 'react';
import { Stack } from 'expo-router';
import { rootScreenOptions, tabStackLayout, tabStackNavigatorLayout, tabStackScreenOptions } from '../../../features/shell/tabStackLayout';
import { t } from '../../../design/strings';
import { useTheme } from '../../../design/theme';
import { ScreenHeader } from '../../../features/shell/ScreenHeader';

// The Records tab's own stack (D5): Documents, Record detail, Medical Conditions, Medical Timeline and Health
// Measurements are pushed inside the tab, so the floating tab bar stays under them with Records selected, as every
// board for these screens shows. Paths are unchanged (the group name is not part of the URL), so deep links and the
// notification centre's links still land here. A deep link to a pushed screen has Records home under it.
export const unstable_settings = { initialRouteName: 'records' };

// A pushed screen is opaque (its own mesh), so the screen under it never shows through the transition.
const screenLayout = tabStackLayout('records');
// NAV-03: a link from another tab opens this stack with its first screen under the linked one.
const navigatorLayout = tabStackNavigatorLayout('records');

export default function RecordsStack() {
  const { color } = useTheme();
  return (
    <Stack screenLayout={screenLayout} screenOptions={tabStackScreenOptions(color.bg.screen)} layout={navigatorLayout}>
      {/* R-00: the tab root keeps the tab's Large Title; the pushed screens draw their own headers. */}
      <Stack.Screen name="records" options={{ ...rootScreenOptions, headerShown: true, header: () => <ScreenHeader title={t('nav.records')} /> }} />
    </Stack>
  );
}
