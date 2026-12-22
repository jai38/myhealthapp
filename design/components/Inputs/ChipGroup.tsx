import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from '../Foundations';
import { radius, space } from '../../tokens';
import { useTheme } from '../../theme';
import { STACK_AT_FONT_SCALE, useFontScale } from '../../useFontScale';
import { buttonChipMinHeight, chipColors, choiceCheckIcon, choiceLayout } from './choiceStyle';
import type { ChipVariant } from './choiceStyle';

export interface ChipGroupProps {
  options: { value: string; label: string; /** Draws an icon before the label in the chip's colour (Medicine, Supplement). */ icon?: (color: string) => React.ReactNode }[];
  /** 'button': 48 pt outlined option buttons that share the row (A-SH-08). Default 'chip'. */
  variant?: ChipVariant;
  selected: string[];
  onChange: (next: string[]) => void;
  multi?: boolean;
  // Single mode only: lets tapping the selected chip clear the choice.
  allowNone?: boolean;
  /** how many chips share a row before wrapping. A fixed share of the width per chip, so a wrapped row never draws one chip over another at any font size (default: 'button' variant all in one row, 'chip' free-flowing). */
  columns?: number;
  disabled?: boolean;
  label?: string;
  testID?: string;
}

export function ChipGroup({
  options,
  selected,
  onChange,
  multi = false,
  variant = 'chip',
  allowNone = false,
  columns,
  disabled = false,
  label,
  testID,
}: ChipGroupProps) {
  const theme = useTheme();
  // T4-19: a label that wraps spills out of a fully round chip, so large text gets squarer corners.
  const large = useFontScale() >= STACK_AT_FONT_SCALE;
  const pick = (value: string, isSelected: boolean) => {
    if (multi) {
      onChange(isSelected ? selected.filter((v) => v !== value) : [...selected, value]);
      return;
    }
    onChange(isSelected && allowNone ? [] : [value]);
  };

  return (
    <View testID={testID}>
      {label ? (
        <Text variant="caption" tone="secondary">
          {label}
        </Text>
      ) : null}
      <View style={styles.wrap}>
        {options.map((option) => {
          const isSelected = selected.includes(option.value);
          const c = chipColors({ selected: isSelected, disabled, variant, theme: theme.color });
          const solid = variant === 'solid';
          const asButton = variant === 'button' || solid;
          return (
            <Pressable
              key={option.value}
              testID={testID ? `${testID}-${option.value}` : undefined}
              accessibilityRole={multi ? 'checkbox' : 'radio'}
              accessibilityLabel={option.label}
              accessibilityState={{ checked: isSelected, disabled }}
              disabled={disabled}
              hitSlop={choiceLayout.hitSlop}
              onPress={() => pick(option.value, isSelected)}
              style={[styles.chip, asButton ? styles.button : null, columns ? { flexBasis: `${Math.floor(100 / columns) - 3}%` as `${number}%`, flexGrow: 1, flexShrink: 1, justifyContent: 'center' as const } : null, large ? styles.large : null, { backgroundColor: c.bg, borderColor: c.border, borderWidth: c.borderWidth }]}
            >
              {isSelected && (solid || (!asButton && !option.icon)) ? <Icon name={choiceCheckIcon} size="sm" color={c.icon} testID={testID ? `${testID}-${option.value}-check` : undefined} /> : null}
              {option.icon ? option.icon(c.icon) : null}
              <Text variant="callout" style={[styles.label, large ? styles.centred : null, { color: c.fg }]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: choiceLayout.minHeight,
    paddingHorizontal: space.lg,
    paddingVertical: space.xs,
    borderRadius: radius.full,
    maxWidth: '100%',
  },
  large: { borderRadius: radius.input, paddingHorizontal: space.sm, paddingVertical: space.sm },
  centred: { textAlign: 'center' },
  button: { flexGrow: 1, flexBasis: 0, justifyContent: 'center', minHeight: buttonChipMinHeight },
  // A long label wraps inside its chip instead of running past the screen edge.
  label: { flexShrink: 1 },
});
