import React from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassCircleButton } from '../Actions/GlassCircleButton';
import { Text } from '../Foundations/Text';
import { glassCircleSize } from '../Actions/GlassCircleButton';
import { font, radius, space } from '../../tokens';
import { useTheme } from '../../theme';
import { badgeText, bellLabel } from './navStyle';

export interface NotificationBellProps {
  /** Things to sort out (unfinished Attention items, plus the phone-side one). 0 shows no number. */
  count: number;
  /** NB-01 section 2: a small dot for unread Updates, shown only when there is no count. */
  updatesDot?: boolean;
  onPress: () => void;
  testID?: string;
}

// The count and the dot show only inside the app: there is no app-icon badge (NB-OD-3).
export function NotificationBell({ count, updatesDot = false, onPress, testID }: NotificationBellProps) {
  const { color: c } = useTheme();
  const badge = badgeText(count);
  const dot = badge === null && updatesDot;
  return (
    <View style={styles.wrap}>
      <GlassCircleButton
        icon="notifications-outline"
        accessibilityLabel={bellLabel(count, dot)}
        onPress={onPress}
        testID={testID}
      />
      {badge !== null ? (
        // The badge is decorative: the button label already carries the count.
        <View
          testID={testID && `${testID}-badge`}
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[styles.badge, { backgroundColor: c.brand.alertDot }]}
        >
          <Text variant="caption" style={[styles.badgeText, { color: c.text.inverse }]}>
            {badge}
          </Text>
        </View>
      ) : null}
      {dot ? (
        <View
          testID={testID && `${testID}-dot`}
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[styles.dot, { backgroundColor: c.brand.alertDot }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: glassCircleSize,
    height: glassCircleSize,
  },
  badge: {
    position: 'absolute',
    top: -space.xxs,
    right: -space.xxs,
    minWidth: 18,
    height: 18,
    paddingHorizontal: space.xxs,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: font.bold,
  },
  dot: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 10,
    height: 10,
    borderRadius: radius.full,
  },
});
