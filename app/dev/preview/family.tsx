import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FamilyPreview } from '../../../features/dev-preview/FamilyPreview';
import { isPreviewEnabled, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/family?state=manage&theme=dark, every Phase 12 family screen. Release builds redirect to the root.
export default function FamilyPreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string }>();
  const { loaded } = useAppFonts();
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded) return null;
  const state = typeof params.state === "string" ? params.state : "manage";
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }}>
        <FamilyPreview state={state} theme={parsePreviewTheme(params.theme)} />
      </View>
    </SafeAreaProvider>
  );
}
