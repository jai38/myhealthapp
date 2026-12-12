import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Icon } from '../Foundations/Icon';
import type { IconName } from '../Foundations/iconNames';
import type { TextTone } from '../../tokens';
import { useLegacyColor } from '../../theme';
import type { LegacyColor } from '../../tokens';
import { iconButtonLayout } from './buttonStyle';

export interface IconButtonProps {
  icon: IconName;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: TextTone;
  testID?: string;
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  disabled = false,
  tone = 'primary',
  testID,
}: IconButtonProps) {
  const color = useLegacyColor();
  const styles = React.useMemo(() => makeStyles(color), [color]);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        iconButtonLayout,
        styles.base,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Icon
        name={icon}
        size="lg"
        color={disabled ? color.border.input : (tone === 'danger' ? color.action.danger : color.text[tone])}
      />
    </Pressable>
  );
}

const makeStyles = (color: LegacyColor) =>
  StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: color.bg.subtle,
  },
});
