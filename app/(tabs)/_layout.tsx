import React from 'react';
import { Tabs } from 'expo-router';
import { t } from '../../design/strings';
import { TabBarClearanceProvider } from '../../design/components/Navigation/TabBarClearance';
import { AppReconsentGate } from '../../features/consent/ReconsentGate';
import { TabsNavigatorLayout } from '../../features/shell/leaveTab';
import { RouterTabBar } from '../../features/shell/RouterTabBar';
import type { RouterTabBarProps } from '../../features/shell/RouterTabBar';
import { shellTabs } from '../../features/shell/tabs';
import { isFrontTab, sceneStyleFor } from '../../features/shell/sceneStyle';
import { Platform } from 'react-native';

export default function TabLayout() {
  return (
    <TabBarClearanceProvider>
    <Tabs
      // Leaving a tab, by a tap or by a jump from code, closes the screens pushed in it (owner's phone feedback,
      // 30 Dec 2026: Profile kept showing Notification settings after a trip to Today).
      layout={(props) => <TabsNavigatorLayout {...(props as unknown as React.ComponentProps<typeof TabsNavigatorLayout>)} />}
      tabBar={(props) => <RouterTabBar {...(props as unknown as RouterTabBarProps)} />}
      screenOptions={({ route, navigation }) => ({
        // The mesh is drawn behind the whole tab stack screen; the scene and header leave it showing.
        // NAV-04: "in front" is read from this tab navigator's own state, not navigation.isFocused(), which is false for
        // every tab while a full-screen page covers the tabs; options read then went stale and Today came back blank.
        sceneStyle: sceneStyleFor(Platform.OS, isFrontTab(navigation.getState(), route.key)),
        // Each tab's own stack draws its headers (the root its title or Today's logo, pushed screens their own).
        headerShown: false,
      })}
    >
      {shellTabs.map((tab) => (
        <Tabs.Screen
          key={tab.key}
          name={tab.routeName}
          options={{
            title: t(tab.titleKey),
          }}
        />
      ))}
    </Tabs>
    <AppReconsentGate />
    </TabBarClearanceProvider>
  );
}
