import React from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MedicineFlowPreview } from '../../../features/dev-preview/MedicinesPreview';
import { isPreviewEnabled, parsePreviewFontScale, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { applyPreviewFontScale } from '../../../features/dev-preview/previewFontScale';
import { ThemeProvider } from '../../../design/theme';
import { useAppFonts } from '../../../design/fonts';
import { ConnectivityContext } from '../../../services/network/useConnectivity';

// Dev only: /dev/preview/medicine?state=detail-active&theme=dark&fontScale=2. Release builds redirect.
export default function MedicinePreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string; fontScale?: string }>();
  const { loaded } = useAppFonts();
  const scale = parsePreviewFontScale(params.fontScale);
  const [ready, setReady] = React.useState(scale <= 1);
  React.useEffect(() => {
    const undo = applyPreviewFontScale(scale);
    setReady(true);
    return undo;
  }, [scale]);
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!loaded || !ready) return null;
  const state = typeof params.state === 'string' ? params.state : 'detail-active';
  const offline = state === 'schedule-offline' || state === 'record-offline';
  return (
    <SafeAreaProvider>
      <ThemeProvider scheme={parsePreviewTheme(params.theme)}>
        <ConnectivityContext.Provider value={{ status: offline ? 'offline' : 'online', refresh: async () => {}, refreshing: false }}>
          <View style={{ flex: 1 }} testID={`medicine-preview-${state}`}>
            <MedicineFlowPreview key={state} state={state} />
          </View>
        </ConnectivityContext.Provider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
