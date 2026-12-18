// R-DOC-01 §6 Filter Documents (RX-VER-10): all nine types as multi-select chips, Date, Doctor or provider
// (only when the person's records name at least two), Sort, and a footer with Reset and "Show N Records".
// The choices are held here until Show; Reset clears them. The count is live. Nothing is sent anywhere.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { DocumentType } from '../../services/records/reading-types';
import { TYPE_META, DOCUMENT_TYPES } from '../reading/typeRegistry';
import { NO_FACETS, dateFacetLabel, type DateFacet, type DocumentsFacets, type SortFacet } from './recordsModel';

export interface DocumentsFilterSheetProps {
  visible: boolean;
  facets: DocumentsFacets;
  providers: string[];
  /** How many records the choices would show (the primary filter already applied). */
  countFor: (facets: DocumentsFacets) => number;
  onApply: (facets: DocumentsFacets) => void;
  onClose: () => void;
}

const DATES: DateFacet[] = ['any', 'month', 'last3', 'year'];

export function DocumentsFilterSheet({ visible, facets, providers, countFor, onApply, onClose }: DocumentsFilterSheetProps) {
  const [draft, setDraft] = useState<DocumentsFacets>(facets);
  useEffect(() => {
    if (visible) setDraft(facets);
  }, [visible, facets]);
  const count = countFor(draft);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('documents.filterSheet')}
      testID="rdoc-filter-sheet"
      footer={
        <View style={styles.footer}>
          <Button testID="rdoc-filter-reset" label={t('documents.filter.reset')} variant="text" onPress={() => setDraft(NO_FACETS)} />
          <View style={styles.show}>
            <Button
              testID="rdoc-filter-show"
              label={count === 0 ? t('documents.filter.none') : count === 1 ? t('documents.filter.showOne') : t('documents.filter.show', { count })}
              onPress={() => onApply(draft)}
            />
          </View>
        </View>
      }
    >
      <View style={styles.body}>
        <Group title={t('documents.filter.type')}>
          <ChipGroup
            testID="rdoc-facet-type"
            multi
            options={DOCUMENT_TYPES.map((type) => ({ value: type, label: t(TYPE_META[type].titleKey) }))}
            selected={draft.types}
            onChange={(next) => setDraft((d) => ({ ...d, types: next as DocumentType[] }))}
          />
        </Group>
        <Group title={t('documents.filter.date')}>
          <ChipGroup
            testID="rdoc-facet-date"
            options={DATES.map((d) => ({ value: d, label: dateFacetLabel(d) }))}
            selected={[draft.date]}
            onChange={(next) => setDraft((d) => ({ ...d, date: (next[0] as DateFacet | undefined) ?? 'any' }))}
          />
        </Group>
        {providers.length > 0 ? (
          <Group title={t('documents.filter.provider')}>
            <ChipGroup
              testID="rdoc-facet-provider"
              allowNone
              options={providers.map((p) => ({ value: p, label: p }))}
              selected={draft.provider ? [draft.provider] : []}
              onChange={(next) => setDraft((d) => ({ ...d, provider: next[0] ?? null }))}
            />
          </Group>
        ) : null}
        <Group title={t('documents.filter.sort')}>
          <ChipGroup
            testID="rdoc-facet-sort"
            options={[
              { value: 'date', label: t('documents.filter.sortDate') },
              { value: 'added', label: t('documents.filter.sortAdded') },
            ]}
            selected={[draft.sort]}
            onChange={(next) => setDraft((d) => ({ ...d, sort: (next[0] as SortFacet | undefined) ?? 'date' }))}
          />
        </Group>
      </View>
    </BottomSheet>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.group}>
      <Text variant="bodyStrong" accessibilityRole="header" style={{ color: c.text.secondary }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.lg, paddingBottom: space.lg },
  group: { gap: space.sm },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md },
  show: { flex: 1 },
});
