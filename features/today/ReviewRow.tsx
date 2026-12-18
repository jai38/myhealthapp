// S06 v1.1 "Records to Review": one row on Today, shown only when something needs checking.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';

export function ReviewRow({ count, offline, onPress }: { count: number; offline?: boolean; onPress: () => void }) {
  const { color: c } = useTheme();
  if (count <= 0) return null;
  const sub = `${count === 1 ? t('review.subOne') : t('review.sub', { count })}${offline ? ` ${t('review.mayBeOld')}` : ''}`;
  return (
    <Pressable
      testID="today-review-row"
      accessibilityRole="button"
      accessibilityLabel={`${t('review.title')}. ${sub}`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.dim}
    >
      <GlassCard style={styles.row}>
        {/* The board's document with a check mark, in a blue-tint tile (A-S06R-01). */}
        <View style={[styles.tile, { backgroundColor: c.bg.tintBlue }]}>
          <MaterialCommunityIcons name="file-check-outline" size={22} color={c.action.blue} accessible={false} />
        </View>
        <View style={styles.words}>
          <Text variant="title3" style={{ color: c.text.primary }}>
            {t('review.title')}
          </Text>
          <Text variant="callout" style={{ color: c.text.secondary }} testID="today-review-sub">
            {sub}
          </Text>
        </View>
        <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
      </GlassCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68 },
  tile: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
  dim: { opacity: 0.7 },
});
