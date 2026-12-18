import React from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GlassCircleButton } from '../Actions/GlassCircleButton';
import { Text } from '../Foundations/Text';
import { layout, space } from '../../tokens';
import { t } from '../../strings';

export interface TopBarProps {
  title?: string;
  onBack?: () => void;
  /** Glass circles on the right: ⋯, search. Use GlassCircleButton. */
  right?: ReactNode;
  testID?: string;
}

// The designed nav bar for a pushed screen (NB-01, M02, PAAllergies boards): a 44 pt glass circle back
// button, then the title left-aligned at Title 1 size, and the action circles at the right.
export function TopBar({ title, onBack, right, testID }: TopBarProps) {
  return (
    <View testID={testID} style={styles.bar}>
      {onBack ? (
        <GlassCircleButton
          icon="chevron-back"
          accessibilityLabel={t('common.back')}
          onPress={onBack}
          testID={testID && `${testID}-back`}
        />
      ) : null}
      <View style={styles.titleWrap}>
        {title ? (
          <Text variant="title1" numberOfLines={1} accessibilityRole="header" testID={testID && `${testID}-title`}>
            {title}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.actions}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: layout.screenMargin,
    paddingVertical: space.xs,
  },
  titleWrap: { flex: 1, justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
