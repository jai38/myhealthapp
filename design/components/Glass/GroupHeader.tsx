import React from 'react';
import { StyleSheet, View } from 'react-native';
import { space } from '../../tokens';
import { useTheme } from '../../theme';
import { Icon } from '../Foundations/Icon';
import type { IconName } from '../Foundations/iconNames';
import { Text } from '../Foundations/Text';

export interface GroupHeaderProps {
  title: string;
  /** Shown at the right edge, e.g. "3 medicines". Omit for none. */
  count?: string;
  /** The section icon at the left of the title (Today: sun, sunset, moon). Decorative. */
  icon?: IconName;
  testID?: string;
}

// v4 section header: Title 2 (20/25 bold), an optional section icon, and the count right-aligned in tertiary (A-SH-07).
export function GroupHeader({ title, count, icon, testID }: GroupHeaderProps) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={styles.row}>
      <View style={styles.title}>
        {icon ? <Icon name={icon} size="md" color={c.text.secondary} /> : null}
        <Text variant="title2" style={{ color: c.text.primary }}>
          {title}
        </Text>
      </View>
      {count ? (
        <Text variant="caption" tabular style={{ color: c.text.tertiary }}>
          {count}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.xs },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
});
