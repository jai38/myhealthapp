import React, { useEffect } from 'react';
import { Appearance } from 'react-native';
import { APP_THEME_PIN, ThemeProvider } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import { usePreferences } from '../../services/settings/preferences';
import type { AppearancePreference } from '../../services/settings/preferences';

/** The theme the Appearance setting asks for. `system` follows the phone (undefined); Light and Dark pin it. */
export function schemeForAppearance(appearance: AppearancePreference): ThemeName | undefined {
  return appearance === 'system' ? APP_THEME_PIN : appearance;
}

// The root theme (Phase 10 D19): the phone's light or dark setting, or the person's Appearance choice. Choosing
// Dark with the phone in light makes the whole app dark. The emergency card, the record viewer and the Share Card
// pin their own scheme inside this.
export function AppearanceThemeProvider({ children }: { children: React.ReactNode }) {
  const { appearance } = usePreferences();
  const scheme = schemeForAppearance(appearance);
  // System dialogs, the keyboard and native controls follow the same choice.
  useEffect(() => {
    try {
      Appearance.setColorScheme?.(scheme ?? 'unspecified');
    } catch {
      // Not available here (web, tests): the app's own theme still applies.
    }
  }, [scheme]);
  return <ThemeProvider scheme={scheme}>{children}</ThemeProvider>;
}
