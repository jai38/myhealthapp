import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LabsPreview } from '../../../features/dev-preview/LabsPreview';
import { isPreviewEnabled, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/labs?state=…&theme=dark. Release builds redirect to the root.
export default function LabsPreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string }>();
  const { loaded } = useAppFonts();
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded) return null;
  const state = typeof params.state === 'string' ? params.state : 'lab-list';
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }} testID={`labs-preview-${state}`}>
        <LabsPreview state={state} theme={parsePreviewTheme(params.theme)} />
      </View>
    </SafeAreaProvider>
  );
}
