import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProfileScreensPreview } from '../../../features/dev-preview/ProfileScreensPreview';
import { isPreviewEnabled, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/details?state=hd-full&theme=dark, the Profile detail screens (PR-02, PR-03,
// emergency contact). Release builds redirect to the root.
export default function ProfileDetailsPreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string }>();
  const { loaded } = useAppFonts();
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded) return null;
  const state = typeof params.state === 'string' ? params.state : 'hd-full';
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }} testID={`details-preview-${state}`}>
        <ProfileScreensPreview state={state} theme={parsePreviewTheme(params.theme)} />
      </View>
    </SafeAreaProvider>
  );
}
