// Small parts of the PR-02 screens (Plan v2 Phase 7 T3). Plain words in a calm pill: no colour is
// chosen from what an entry says, so "Confirmed" and "Suspected" look alike and are told apart by
// their words (ST-01, never merged).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';

export function Pill({ label, testID, quiet = false }: { label: string; testID?: string; quiet?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={[styles.pill, { backgroundColor: quiet ? c.bg.glass : c.bg.tintBlue }]}>
      <Text variant="chip" style={{ color: quiet ? c.text.secondary : c.text.primary }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: space.sm, paddingVertical: space.xxs, borderRadius: radius.full },
});
