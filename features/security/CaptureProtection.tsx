// Phone protections that run behind every screen (Phase v2-11 T1, PR-04): the screenshot block on health
// screens, the always-on block on the recovery code screens, and the app-switcher cover. None of them shows
// health data or logs anything.
import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Logo } from '../../design/components/Foundations/Logo';
import { useTheme } from '../../design/theme';
import {
  HEALTH_CAPTURE_KEY,
  RECOVERY_CAPTURE_KEY,
  blockCapture,
  getAllowScreenshots,
  releaseCapture,
  setNativeSwitcherBlur,
  shouldBlockHealthScreens,
  subscribeAllowScreenshots,
} from '../../services/security/screen-capture';

/**
 * Mount inside the signed-in app. Blocks screenshots and screen sharing from the first render until the person
 * turns on Allow screenshots on this phone. While the setting is still loading it stays blocked.
 */
export function ScreenCaptureGuard() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    let alive = true;
    void getAllowScreenshots().then((on) => {
      if (alive) setAllowed(on);
    });
    const off = subscribeAllowScreenshots((on) => setAllowed(on));
    return () => {
      alive = false;
      off();
    };
  }, []);
  const block = shouldBlockHealthScreens(allowed);
  useEffect(() => {
    if (!block) return;
    void blockCapture(HEALTH_CAPTURE_KEY);
    return () => void releaseCapture(HEALTH_CAPTURE_KEY);
  }, [block]);
  return null;
}

/** For the recovery code screens (A02): blocked while mounted, whatever Allow screenshots says (AT-PR4-16). */
export function useBlockRecoveryCodeCapture(): void {
  useEffect(() => {
    void blockCapture(RECOVERY_CAPTURE_KEY);
    return () => void releaseCapture(RECOVERY_CAPTURE_KEY);
  }, []);
}

/** The app is not in front of the person: inactive (iPhone: switcher, calls, Control Center) or background. */
export function coverShows(state: string): boolean {
  return state === 'inactive' || state === 'background';
}

/**
 * A full-screen cover over the whole app while it is not active, so the app switcher never shows records.
 * Always on, with no setting (PR4-OD-7). On iPhone the native blur from expo-screen-capture backs it up.
 */
export function AppSwitcherCover() {
  const [covered, setCovered] = useState(() => coverShows(AppState.currentState));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setCovered(coverShows(next)));
    void setNativeSwitcherBlur(true);
    return () => {
      sub.remove();
      void setNativeSwitcherBlur(false);
    };
  }, []);
  return covered ? <SwitcherCoverView /> : null;
}

/** What the cover looks like: the screen colour with the logo mark, nothing from the app. */
export function SwitcherCoverView() {
  const { color: c } = useTheme();
  return (
    <View
      testID="app-switcher-cover"
      style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: c.bg.screen }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Logo variant="mark" size={72} />
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
});
