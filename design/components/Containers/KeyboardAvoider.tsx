// T4-05: screens and sheets with a field make room for the keyboard the same way the sign-in layout does (Android draws
// edge to edge, so the window does not shrink by itself).
import React from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { keyboardBehavior } from '../Foundations/keyboardBehavior';

export function KeyboardAvoider({ children, style, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <KeyboardAvoidingView behavior={keyboardBehavior(Platform.OS)} style={[styles.fill, style]} testID={testID}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
