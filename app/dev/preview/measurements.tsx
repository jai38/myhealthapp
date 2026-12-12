import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MeasurementsPreview } from '../../../features/dev-preview/MeasurementsPreview';
import { isPreviewEnabled, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/measurements?state=h1-list&theme=dark, the readings screens (HM-01).
// Release builds redirect to the root.
export default function MeasurementsPreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string }>();
  const { loaded } = useAppFonts();
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded) return null;
  const state = typeof params.state === 'string' ? params.state : 'h1-list';
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }} testID={`measurements-preview-${state}`}>
        <MeasurementsPreview state={state} theme={parsePreviewTheme(params.theme)} />
      </View>
    </SafeAreaProvider>
  );
}
