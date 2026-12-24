import React from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import type { SwitchProps } from 'react-native';
import { size } from '../../tokens';

/**
 * The native switch with a 48×48 touch area around it (T09-08). The area handles the touch and the switch only draws,
 * so one tap changes the value once; a screen reader still hears and toggles the switch itself.
 */
export function TouchSwitch(props: SwitchProps) {
  const { value, disabled, onValueChange } = props;
  return (
    <Pressable accessible={false} disabled={disabled} onPress={() => void onValueChange?.(!value)} style={styles.area}>
      <View pointerEvents="none">
        <Switch {...props} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  area: { minWidth: size.touchMin, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
});
