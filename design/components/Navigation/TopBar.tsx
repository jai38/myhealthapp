import { useCrampedRow } from '../../useFontScale';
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
  // Large text: the title takes the room it needs and the actions sit under it, so nothing is cut (T10-06).
  const cramped = useCrampedRow();
  return (
    <View testID={testID} style={[styles.bar, cramped && styles.barWraps]}>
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
          <Text variant="title1" numberOfLines={3} accessibilityRole="header" testID={testID && `${testID}-title`}>
            {title}
          </Text>
        ) : null}
      </View>
      {right ? <View style={[styles.actions, cramped && styles.actionsBelow]}>{right}</View> : null}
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
  barWraps: { flexWrap: 'wrap' },
  actionsBelow: { width: '100%', justifyContent: 'flex-end' },
  titleWrap: { flex: 1, justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
