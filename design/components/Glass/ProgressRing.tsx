import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Text } from '../Foundations/Text';

export interface ProgressRingProps {
  /** 0 to 1. */
  progress: number;
  size?: number;
  stroke?: number;
  color: string;
  trackColor: string;
  /** Printed in the middle, e.g. "33%". The hero's words still say "N of M taken", so this repeats them. */
  label?: string;
  labelColor?: string;
  testID?: string;
}

// The hero's ring, with the percentage in the middle as S06 draws it (A-S06-02; this replaces D7's "no %").
// The headline says "N of M taken" in words, so the ring stays decorative for a screen reader.
export function ProgressRing({ progress, size = 72, stroke = 8, color, trackColor, label, labelColor, testID }: ProgressRingProps) {
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  return (
    <View style={{ width: size, height: size }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} testID={testID}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={trackColor} strokeWidth={stroke} fill="none" />
        {p > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - p)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {label ? (
        <View style={styles.label}>
          <Text variant="title3" tabular style={{ color: labelColor ?? color }} testID={testID && `${testID}-label`} maxFontSizeMultiplier={1.2}>
            {label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
