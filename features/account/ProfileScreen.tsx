import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../design/theme';
import { AccountContent } from './AccountContent';

// The Profile tab: the same account content as the sheet opened from Today.
export default function ProfileScreen() {
  const { color } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: color.bg.screen }]}>
      <AccountContent />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
