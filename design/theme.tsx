import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { legacyColor, themes } from './tokens';
import type { LegacyColor, Theme, ThemeName } from './tokens';

// The v4 theme follows the phone's light or dark setting. A ThemeProvider with `scheme` pins it,
// for the gallery's side-by-side boards, the dev preview and tests.
//
// Every screen reads useTheme() (Phase 10 D19), so the app root no longer pins a theme: it follows
// the phone, or the Appearance setting (system, light or dark) when the person chose one.

/** The theme the app root pins; undefined follows the system and the Appearance setting. */
export const APP_THEME_PIN: ThemeName | undefined = undefined;

const ThemeOverride = createContext<ThemeName | null>(null);

export function resolveThemeName(
  system: string | null | undefined,
  override: ThemeName | null,
): ThemeName {
  if (override) return override;
  return system === 'dark' ? 'dark' : 'light';
}

export function ThemeProvider({
  scheme,
  children,
}: {
  scheme?: ThemeName;
  children: React.ReactNode;
}) {
  const parent = useContext(ThemeOverride);
  return (
    <ThemeOverride.Provider value={scheme ?? parent}>{children}</ThemeOverride.Provider>
  );
}

export function useTheme(): Theme {
  const override = useContext(ThemeOverride);
  const system = useColorScheme();
  return themes[resolveThemeName(system, override)];
}

/** The same colours in the Phase 3 shape (bg.card, border.subtle, tone.*), for the older design parts. */
export function useLegacyColor(): LegacyColor {
  return legacyColor(useTheme().name);
}
