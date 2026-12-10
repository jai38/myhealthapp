import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { color, layout, size, space } from '../../design/tokens';
import { t } from '../../design/strings';
import TimelineView from './TimelineView';
import { TypeTile } from '../recordsLibrary/RecordsParts';
import { useRecordsNav } from '../recordsLibrary/useRecordsNav';

// The Records tab: the Documents entry (R-DOC-01, Plan v2 Phase 4) above the Timeline, which
// stays until Phase 5 replaces it.
export default function RecordsScreen() {
  const nav = useRecordsNav();
  return (
    <View style={styles.root}>
      <View style={styles.entry}>
        <Pressable
          testID="records-documents"
          accessibilityRole="button"
          accessibilityLabel={`${t('documents.title')}. ${t('documents.entryBody')}`}
          onPress={nav.openDocuments}
          style={({ pressed }) => pressed && styles.dim}
        >
          <GlassCard style={styles.card}>
            <TypeTile icon="document-text-outline" />
            <View style={styles.words}>
              <Text variant="bodyStrong">{t('documents.title')}</Text>
              <Text variant="caption" tone="secondary">
                {t('documents.entryBody')}
              </Text>
            </View>
            <Icon name="chevron-forward" size="md" tone="secondary" />
          </GlassCard>
        </Pressable>
      </View>
      <TimelineView />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.bg.screen },
  entry: { paddingHorizontal: layout.screenMargin, paddingTop: space.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin },
  words: { flex: 1, gap: 2 },
  dim: { opacity: 0.7 },
});
