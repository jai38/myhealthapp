import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../Foundations/Text';
import { elevation, radius, space } from '../../tokens';
import { useTheme } from '../../theme';
import { TOAST_DURATION_MS } from './feedbackStyle';
import { useKeyboardHeight } from '../../useKeyboardHeight';
import { useTabBarClearance } from '../Navigation/TabBarClearance';

export interface ToastProps {
  message: string;
  visible: boolean;
  onHide: () => void;
  testID?: string;
}

// For a toast with an action, use UndoToast instead.
export function Toast({ message, visible, onHide, testID }: ToastProps) {
  const { name, color: c } = useTheme();
  // A dark surface in both themes, as UndoToast: in dark, text.primary is near white and the words are white (T4-03).
  const toastBg = name === 'light' ? c.text.primary : c.bg.surface;
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  // On a tab screen it sits above the floating tab bar, as UndoToast does (T11-14).
  const clearance = useTabBarClearance();

  // Keep the latest callback in a ref so a parent re-render does not restart the timer.
  const hideRef = useRef(onHide);
  hideRef.current = onHide;

  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => hideRef.current(), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [visible, message]);

  if (!visible) return null;

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.toast, elevation.raised, { bottom: keyboard > 0 ? keyboard + space.lg : clearance > 0 ? clearance - space.sm : insets.bottom + space.lg, backgroundColor: toastBg, borderColor: c.bg.glassEdge }]}
    >
      <Text variant="body" tone="inverse" testID={testID && `${testID}-message`}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
