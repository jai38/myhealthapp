import React from 'react';
import { Stack } from 'expo-router';
import { rootScreenOptions, tabStackLayout, tabStackNavigatorLayout, tabStackScreenOptions } from '../../../features/shell/tabStackLayout';
import { useTheme } from '../../../design/theme';

// The Medications tab's own stack (owner's phone feedback, 30 Dec 2026): M02 Medicine detail is pushed inside the tab,
// so the tab bar stays under it with Medications selected, as Records does for a record. Before, it was pushed over the
// whole app with no tab bar. The path /medicine/[id] is unchanged. Schedule (M03) and Record (M04) are forms and stay
// full screen at the root (app/medicine/).
export const unstable_settings = { initialRouteName: 'medications' };

const screenLayout = tabStackLayout('medications');
// NAV-03: a link from another tab opens this stack with its first screen under the linked one.
const navigatorLayout = tabStackNavigatorLayout('medications');

export default function MedicationsStack() {
  const { color } = useTheme();
  return (
    <Stack screenLayout={screenLayout} screenOptions={tabStackScreenOptions(color.bg.screen)} layout={navigatorLayout}>
      {/* M01: the Large Title and its search circle are drawn by the screen. */}
      <Stack.Screen name="medications" options={rootScreenOptions} />
    </Stack>
  );
}
