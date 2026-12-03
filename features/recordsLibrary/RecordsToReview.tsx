// S06 v1.1 / S05 v1.1 "Records to Review" (LOCKED 2026-11-24,
// designes/design/specs/S06-v1.1-records-to-review.md): one conditional row under the Today hero,
// only when unique pending documents > 0. Not an alert: no amber, no badge, not dismissible.
// Tap opens Documents with Pending Verification selected (Back returns to Today).
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { isRecordsLibraryEnabled } from '../../services/config/recordsLibrary';
import { recordsApi, type RecordsApi } from '../../services/records/records-service';
import { useConnectivity } from '../../services/network/useConnectivity';
import { reviewRowSubtitle } from './recordsModel';
import { TypeTile } from './RecordsParts';

export function RecordsToReviewRow({ count, stale, onPress }: { count: number; stale: boolean; onPress: () => void }) {
  const { color: c } = useTheme();
  if (count <= 0) return null;
  const subtitle = reviewRowSubtitle(count, stale);
  return (
    <Pressable
      testID="records-review-row"
      accessibilityRole="button"
      accessibilityLabel={`${t('records.review.title')}, ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.dim}
    >
      <GlassCard style={styles.row}>
        <TypeTile icon="document-attach-outline" />
        <View style={styles.words}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {t('records.review.title')}
          </Text>
          <Text variant="callout" tabular style={{ color: c.text.secondary }} testID="records-review-subtitle">
            {subtitle}
          </Text>
        </View>
        <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
      </GlassCard>
    </Pressable>
  );
}

/**
 * The pending count for Today, refreshed whenever Today comes into view. Offline, the last
 * count stays with "may not be up to date" (VER-AC-09.6). Off without the dev switch.
 */
export function usePendingRecords({ enabled = isRecordsLibraryEnabled(), api = recordsApi }: { enabled?: boolean; api?: RecordsApi } = {}) {
  const offline = useConnectivity().status === 'offline';
  const [count, setCount] = useState(0);
  const [stale, setStale] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return undefined;
      let live = true;
      api
        .pendingCount()
        .then((n) => {
          if (!live) return;
          setCount(n);
          setStale(false);
        })
        .catch(() => live && setStale(true));
      return () => {
        live = false;
      };
    }, [enabled, api]),
  );
  return { enabled, count: enabled ? count : 0, stale: stale || offline };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68 },
  words: { flex: 1, gap: 2 },
  dim: { opacity: 0.7 },
});
