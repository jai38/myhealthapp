import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../Foundations/Icon';
import { Text } from '../Foundations/Text';
import { space } from '../../tokens';
import { useLegacyColor } from '../../theme';
import type { LegacyColor } from '../../tokens';
import { listRowLayout } from './containerStyle';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  testID?: string;
}

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  showChevron,
  testID,
}: ListRowProps) {
  const color = useLegacyColor();
  const styles = React.useMemo(() => makeStyles(color), [color]);
  const chevron = showChevron ?? onPress !== undefined;
  const label = subtitle !== undefined ? `${title}, ${subtitle}` : title;

  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <Text variant="title3" tone="primary" testID={testID && `${testID}-title`}>
          {title}
        </Text>
        {subtitle !== undefined && (
          <Text variant="callout" tone="secondary" testID={testID && `${testID}-subtitle`}>
            {subtitle}
          </Text>
        )}
      </View>
      {trailing !== undefined && <View style={styles.trailing}>{trailing}</View>}
      {chevron && <Icon name="chevron-forward" size="sm" tone="tertiary" />}
    </>
  );

  if (onPress === undefined) {
    return (
      <View testID={testID} accessible accessibilityLabel={label} style={[listRowLayout, styles.row]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [listRowLayout, styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

// The row itself is transparent, so it sits on whatever card or group holds it.
const makeStyles = (color: LegacyColor) =>
  StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: 'transparent',
  },
  pressed: {
    backgroundColor: color.bg.subtle,
  },
  // The title keeps at least half the row; a long trailing pill wraps instead.
  text: {
    flex: 1,
    minWidth: '50%',
  },
  trailing: {
    flexShrink: 1,
    alignItems: 'flex-end',
  },
});
