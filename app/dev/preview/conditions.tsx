import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ConditionsPreview } from '../../../features/dev-preview/ConditionsPreview';
import { isPreviewEnabled, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/conditions?state=list-default&theme=dark, the Medical Conditions screens (R-CON-01).
// Release builds redirect to the root.
export default function ConditionsPreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string }>();
  const { loaded } = useAppFonts();
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded) return null;
  const state = typeof params.state === 'string' ? params.state : 'list-default';
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }} testID={`conditions-preview-${state}`}>
        <ConditionsPreview state={state} theme={parsePreviewTheme(params.theme)} />
      </View>
    </SafeAreaProvider>
  );
}
