import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LogoMark } from '../../assets/LogoMark';
import { layout, space } from '../../tokens';
import { useTheme } from '../../theme';
import { t } from '../../strings';
import { Text } from '../Foundations/Text';

export interface AppHeaderProps {
  testID?: string;
  /** Today's bell (NB-01). Search stays hidden until its phase (decision D3). */
  right?: React.ReactNode;
  /** PR-06: the profile switcher, before the lockup. */
  left?: React.ReactNode;
}

// v4 header: the logo lockup on the left and, on Today, the notification bell on the right. There is no profile icon.
// The lockup is its own header element so the bell stays reachable by a screen reader.
export function AppHeader({ testID, right, left }: AppHeaderProps) {
  const { color: c } = useTheme();
  return (
    <View style={styles.bar} testID={testID && `${testID}-bar`}>
      {left}
      <View
        testID={testID}
        style={styles.lockup}
        accessible
        accessibilityRole="header"
        accessibilityLabel={t('brand.name')}
      >
        <LogoMark size={30} />
        <Text variant="wordmark" style={{ color: c.text.primary }}>
          {t('brand.name').toUpperCase()}
        </Text>
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // PF-20: the lockup has flex 1, so it sits straight after the switcher; the gap keeps them apart.
    gap: space.sm,
    paddingHorizontal: layout.screenMargin,
    minHeight: 48,
  },
  lockup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
  },
});
