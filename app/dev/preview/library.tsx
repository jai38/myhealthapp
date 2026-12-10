import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LibraryPreview } from '../../../features/dev-preview/RecordsLibraryPreview';
import { isPreviewEnabled, parsePreviewFontScale, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/library?state=rdoc-all&theme=dark&fontScale=2. Release builds redirect.
export default function LibraryPreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string; fontScale?: string }>();
  const { loaded } = useAppFonts();
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded) return null;
  const state = typeof params.state === 'string' ? params.state : 'rdoc-grouped';
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }} testID={`library-preview-${state}`}>
        <LibraryPreview state={state} theme={parsePreviewTheme(params.theme)} fontScale={parsePreviewFontScale(params.fontScale)} />
      </View>
    </SafeAreaProvider>
  );
}
