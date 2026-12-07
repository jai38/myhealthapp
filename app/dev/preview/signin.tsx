import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SigninPreview } from '../../../features/dev-preview/SigninPreview';
import { isPreviewEnabled, parsePreviewFontScale, parsePreviewTheme } from '../../../features/dev-preview/previewGuard';
import { applyPreviewFontScale } from '../../../features/dev-preview/previewFontScale';
import { useAppFonts } from '../../../design/fonts';

// Dev only: /dev/preview/signin?state=s02-wrong&theme=dark&fontScale=2. Release builds redirect to the
// root. scripts/screens.mjs reads the state names from SigninPreview and waits for __previewSettled.
export default function SigninPreviewRoute() {
  const params = useLocalSearchParams<{ state?: string; theme?: string; fontScale?: string }>();
  const { loaded } = useAppFonts();
  const fontScale = parsePreviewFontScale(params.fontScale);
  const [scaled, setScaled] = useState(false);
  useEffect(() => {
    if (!isPreviewEnabled(__DEV__)) return undefined;
    // The text scale is applied before the first draw, as the tab previews do.
    const undo = applyPreviewFontScale(fontScale);
    setScaled(true);
    return undo;
  }, [fontScale]);
  const ready = loaded && scaled;
  useEffect(() => {
    if (!ready) return undefined;
    const g = globalThis as unknown as Record<string, unknown>;
    g.__previewSettled = false;
    g.__previewBlocked = [];
    const id = setTimeout(() => {
      g.__previewSettled = true;
    }, 1200);
    return () => clearTimeout(id);
  }, [ready]);
  if (!isPreviewEnabled(__DEV__)) return <Redirect href="/" />;
  if (!ready) return null;
  const state = typeof params.state === 'string' ? params.state : 's01-default';
  return (
    <SafeAreaProvider>
      <View style={{ flex: 1 }} testID={`preview-signin-${state}`}>
        <SigninPreview key={`${state}|${fontScale}`} state={state} theme={parsePreviewTheme(params.theme)} />
      </View>
    </SafeAreaProvider>
  );
}
