import React from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from '../../tokens';
import { useTheme } from '../../theme';

export interface DividerProps {
  inset?: keyof typeof space;
  testID?: string;
}

export function Divider({ inset, testID }: DividerProps) {
  const { color } = useTheme();
  return (
    <View
      testID={testID}
      accessible={false}
      style={[styles.line, { backgroundColor: color.bg.divider }, inset ? { marginLeft: space[inset] } : null]}
    />
  );
}

const styles = StyleSheet.create({
  line: {
    height: StyleSheet.hairlineWidth,
  },
});
