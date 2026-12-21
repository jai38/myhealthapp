// The "+91" beside a mobile number field. Ayoreni opens in India only (owner, 21 Dec 2026), so
// there is nothing to pick: the code is shown, not a button.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { countryName, dialCode } from './countries';
import type { Region } from './countries';

export function DialCodeChip({ region, testID, codeTestID }: { region: Region; testID: string; codeTestID?: string }) {
  const { color: c } = useTheme();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={t('s01.countryButton', { country: countryName(region), code: dialCode(region) })}
      style={[styles.cc, { backgroundColor: c.bg.surface, borderColor: c.bg.fieldEdge }]}
    >
      <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID={codeTestID}>
        {dialCode(region)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cc: { minWidth: 64, height: 52, borderRadius: radius.input, borderWidth: 1.5, paddingHorizontal: space.sm, alignItems: 'center', justifyContent: 'center' },
});
