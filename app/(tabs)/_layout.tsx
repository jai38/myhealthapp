import React from 'react';
import { Tabs } from 'expo-router';
import { t } from '../../design/strings';
import { TabBarClearanceProvider } from '../../design/components/Navigation/TabBarClearance';
import { AppReconsentGate } from '../../features/consent/ReconsentGate';
import { RouterTabBar } from '../../features/shell/RouterTabBar';
import type { RouterTabBarProps } from '../../features/shell/RouterTabBar';
import { ScreenHeader } from '../../features/shell/ScreenHeader';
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
        header: ({ options }) => <ScreenHeader title={String(options.title ?? '')} />,
      })}
    >
      {shellTabs.map((tab) => (
        <Tabs.Screen
          key={tab.key}
          name={tab.routeName}
          options={{
            title: t(tab.titleKey),
            // S06: Today's header is the logo lockup; the other tabs keep their title.
            header:
              tab.key === 'today'
                ? () => <ScreenHeader title={t(tab.titleKey)} variant="brand" />
                : // M01: the Large Title and its search circle are drawn by the screen, which owns the search.
                  tab.key === 'medicines'
                  ? () => null
                  : // Records: its own stack draws the headers (the root has the Large Title, pushed screens their own).
                    tab.key === 'records' || tab.key === 'profile'
                    ? () => null
                  : ({ options }) => <ScreenHeader title={String(options.title ?? '')} />,
          }}
        />
      ))}
    </Tabs>
    <AppReconsentGate />
    </TabBarClearanceProvider>
  );
}
