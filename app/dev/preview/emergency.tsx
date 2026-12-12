import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { EmergencyPreview } from '../../../features/dev-preview/EmergencyPreview';
import { isPreviewEnabled, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/emergency?state=card-full&theme=dark, the emergency card screens (EM-01).
// Release builds redirect to the root.
export default function EmergencyPreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string }>();
  const { loaded } = useAppFonts();
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded) return null;
  const state = typeof params.state === 'string' ? params.state : 'card-full';
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }} testID={`emergency-preview-${state}`}>
        <EmergencyPreview state={state} theme={parsePreviewTheme(params.theme)} />
      </View>
    </SafeAreaProvider>
  );
}
