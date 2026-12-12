import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TimelinePreview } from '../../../features/dev-preview/TimelinePreview';
import { isPreviewEnabled, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/timeline?state=…&theme=dark. Release builds redirect to the root.
export default function TimelinePreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string }>();
  const { loaded } = useAppFonts();
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded) return null;
  const state = typeof params.state === 'string' ? params.state : 'tla-list';
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }} testID={`timeline-preview-${state}`}>
        <TimelinePreview state={state} theme={parsePreviewTheme(params.theme)} />
      </View>
    </SafeAreaProvider>
  );
}
