import React from 'react';
import { Stack } from 'expo-router';
import { ProfileHeader } from '../../../features/profile/ProfileHeader';

// The Profile tab's own stack (D6): Health Details, Emergency contact, Privacy & Security, Notifications,
// Settings, Your data, Consent, Units, Help and Legal & privacy are pushed inside the tab, so the floating tab bar
// stays under them with Profile selected, as every board for these screens shows. Paths are unchanged (the group name
// is not part of the URL), so deep links and the notification centre's links still land here. The Emergency card,
// forms and flows (Personal details, Change number) stay full screen outside it.
export const unstable_settings = { initialRouteName: 'profile' };

export default function ProfileStack() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
      <Stack.Screen name="profile" options={{ headerShown: true, header: () => <ProfileHeader /> }} />
    </Stack>
  );
}
