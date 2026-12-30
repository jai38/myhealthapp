import React from 'react';
import { Tabs } from 'expo-router';
import { t } from '../../design/strings';
import { TabBarClearanceProvider } from '../../design/components/Navigation/TabBarClearance';
import { AppReconsentGate } from '../../features/consent/ReconsentGate';
import { RouterTabBar } from '../../features/shell/RouterTabBar';
import type { RouterTabBarProps } from '../../features/shell/RouterTabBar';
import { shellTabs } from '../../features/shell/tabs';
import { sceneStyleFor } from '../../features/shell/sceneStyle';
import { Platform } from 'react-native';

export default function TabLayout() {
  return (
    <TabBarClearanceProvider>
    <Tabs
      tabBar={(props) => <RouterTabBar {...(props as unknown as RouterTabBarProps)} />}
      screenOptions={({ navigation }) => ({
        // The mesh is drawn behind the whole tab stack screen; the scene and header leave it showing.
        sceneStyle: sceneStyleFor(Platform.OS, navigation.isFocused()),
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
            // Tapping a tab shows that tab's first screen: the screens you had pushed in the tab you leave are closed
            // (owner's phone feedback, 30 Dec 2026: Profile kept showing Notification settings after a trip to Today).
            popToTopOnBlur: true,
          }}
        />
      ))}
    </Tabs>
    <AppReconsentGate />
    </TabBarClearanceProvider>
  );
}
