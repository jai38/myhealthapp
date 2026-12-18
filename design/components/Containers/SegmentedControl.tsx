import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../Foundations/Text';
import { radius, space } from '../../tokens';
import { useTheme } from '../../theme';

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: string;
  /** A small count beside the label (Pending Verification 3). Read out with the label. */
  badge?: number;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testID,
}: SegmentedControlProps<T>) {
  const { color: c, shadow } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.track, { backgroundColor: c.dose.upcoming.bg }]}
      testID={testID}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={testID && `${testID}-${option.value}`}
            accessibilityRole="tab"
            accessibilityLabel={option.badge !== undefined ? `${option.label}, ${option.badge}` : option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            hitSlop={SEGMENT_HIT_SLOP}
            style={[styles.segment, selected && [{ backgroundColor: c.bg.surface }, shadow.card]]}
          >
            <View style={styles.labelRow}>
              <Text
                variant={selected ? 'bodyStrong' : 'body'}
                align="center"
                numberOfLines={1}
                style={{ color: selected ? c.text.primary : c.text.secondary }}
              >
                {option.label}
              </Text>
              {option.badge !== undefined ? (
                <View style={[styles.badge, { backgroundColor: c.dose.notConfirmed.bg }]} testID={testID && `${testID}-${option.value}-badge`}>
                  <Text variant="chip" tabular style={{ color: c.dose.notConfirmed.fg }}>
                    {option.badge}
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// Segments are 36 tall; 6dp of slop above and below keeps the touch target at 48.
const SEGMENT_HIT_SLOP = { top: 6, bottom: 6 } as const;

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs },
  badge: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  track: {
    flexDirection: 'row',
    // Large text: segments that no longer fit wrap to a new row instead of cutting words off.
    flexWrap: 'wrap',
    // v4: a pill track with a pill segment. The card radius is a pill at one row (44 high) and
    // stays a rounded box when the segments wrap.
    borderRadius: radius.card,
    padding: space.xxs,
  },
  segment: {
    // Sized by its label, then the spare width is shared: a short label ("All") gives room to a
    // long one ("Supplements"), which equal thirds cut off on a 360-wide phone.
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 'auto',
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    paddingHorizontal: space.sm,
  },
});
