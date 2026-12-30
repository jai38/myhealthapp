import React from 'react';
import { Stack } from 'expo-router';
import { rootScreenOptions, tabStackLayout, tabStackNavigatorLayout, tabStackScreenOptions } from '../../../features/shell/tabStackLayout';
import { useTheme } from '../../../design/theme';
import { ProfileHeader } from '../../../features/profile/ProfileHeader';

// The Profile tab's own stack (D6): Health Details, Emergency contact, Privacy & Security, Notifications,
// Settings, Your data, Consent, Units, Help and Legal & privacy are pushed inside the tab, so the floating tab bar
// stays under them with Profile selected, as every board for these screens shows. Paths are unchanged (the group name
// is not part of the URL), so deep links and the notification centre's links still land here. The Emergency card,
// forms and flows (Personal details, Change number) stay full screen outside it.
export const unstable_settings = { initialRouteName: 'profile' };

// A pushed screen is opaque (its own mesh), so the screen under it never shows through the transition.
const screenLayout = tabStackLayout('profile');
// NAV-03: a link from another tab opens this stack with its first screen under the linked one.
const navigatorLayout = tabStackNavigatorLayout('profile');

export default function ProfileStack() {
  const { color } = useTheme();
  return (
    <Stack screenLayout={screenLayout} screenOptions={tabStackScreenOptions(color.bg.screen)} layout={navigatorLayout}>
      <Stack.Screen name="profile" options={{ ...rootScreenOptions, headerShown: true, header: () => <ProfileHeader /> }} />
    </Stack>
  );
}
