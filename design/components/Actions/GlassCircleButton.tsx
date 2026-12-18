import React from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import { Icon } from '../Foundations/Icon';
import type { IconName } from '../Foundations/iconNames';
import { useTheme } from '../../theme';

/** The design's header circle: 44 pt, glass fill, glass edge (back, search, ⋯ and the bell). */
export const glassCircleSize = 44;

export interface GlassCircleButtonProps {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  /** A badge or dot drawn over the circle's corner. */
  children?: React.ReactNode;
  testID?: string;
}

export function GlassCircleButton({ icon, accessibilityLabel, onPress, disabled = false, children, testID }: GlassCircleButtonProps) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      // 44 drawn, 48 to tap.
      hitSlop={2}
      style={({ pressed }) => [
        styles.circle,
        {
          backgroundColor: Platform.OS === 'android' ? c.bg.surface : c.bg.glass,
          borderColor: c.bg.glassEdge,
        },
        Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)' } as object) : null,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Icon name={icon} size="md" color={disabled ? c.text.disabled : c.text.primary} />
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: glassCircleSize,
    height: glassCircleSize,
    borderRadius: glassCircleSize / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
});
