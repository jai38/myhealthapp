// 3C Check what we read: the shell around a type's review (S-RX-03 §6, §10). The header, the type
// with Change, View Original, the progress line, and the pinned Save Record. The body is the
// per-type review from the registry (checkViews.tsx).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { TextField } from '../../design/components/Inputs/TextField';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import type { DocumentType } from '../../services/records/reading-types';
import { ScreenHeader, TypeTile } from '../recordsLibrary/RecordsParts';
import { Footer, FooterButton, InlineNote, readingStyles } from './ReadingParts';
import { checkViewFor, type CheckViewProps } from './checkViews';
import { progressLine } from './readingModel';
import { FULL_REVIEW_TYPES, TYPE_META } from './typeRegistry';

export type SaveState = 'idle' | 'saving' | 'failed';

export interface CheckScreenProps extends Omit<CheckViewProps, 'type'> {
  type: DocumentType;
  save: SaveState;
  offline: boolean;
  /** Already saved (Continue Verification): every change is kept as it is made, so the button is Done. */
  saved: boolean;
  /** Why the last change didn't go through, above the review. */
  notice: string | null;
  note: string | null;
  onBack: () => void;
  onViewOriginal: () => void;
  onChangeType: () => void;
  onToggleShowAll: () => void;
  onSave: () => void;
}

export function CheckScreen(p: CheckScreenProps) {
  const { color: c } = useTheme();
  const full = FULL_REVIEW_TYPES.has(p.type);
  const View3C = checkViewFor(p.type);
  const meta = TYPE_META[p.type];
  const readingNow = p.reading.readingStatus === 'reading';
  return (
    <View style={styles.fill} testID={`check-${p.type}`}>
      <ScreenHeader title={full ? t('reading.check.title') : t('reading.check.titleBasic')} onBack={p.onBack} />
      <ScrollView contentContainerStyle={readingStyles.page} keyboardShouldPersistTaps="handled">
        {p.note ? <InlineNote testID="check-note" text={p.note} /> : null}
        <Text variant="body" style={{ color: c.text.secondary }} testID="check-lead">
          {p.verify && !p.showAll ? t('reading.check.leadVerify') : full ? t('reading.check.lead') : t('reading.check.leadBasic')}
        </Text>

        <View style={styles.typeRow} testID="check-type-row">
          <TypeTile icon={meta.icon} />
          <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]} testID="check-type-name">
            {t(meta.titleKey)}
          </Text>
          <Pressable testID="check-change-type" accessibilityRole="button" accessibilityLabel={t('reading.type.change')} onPress={p.onChangeType} style={({ pressed }) => [styles.linkButton, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('reading.changeTypeLink')}
            </Text>
          </Pressable>
        </View>

        <View style={styles.tools}>
          <Button testID="check-view-original" label={t('reading.viewOriginal')} variant="secondary" icon="images-outline" onPress={p.onViewOriginal} />
          {p.verify ? <Button testID="check-toggle-all" label={p.showAll ? t('reading.check.showLeft') : t('reading.check.showAll')} variant="text" onPress={p.onToggleShowAll} /> : null}
        </View>
        {full ? (
          <Text variant="callout" tabular style={{ color: c.text.primary }} testID="check-progress" accessibilityLiveRegion="polite">
            {progressLine(p.reading.progress)}
          </Text>
        ) : null}

        {p.notice ? <InlineNote testID="check-notice" tone="error" icon="warning-outline" text={p.notice} /> : null}
        {readingNow ? <InlineNote testID="check-reading-again" text={t('reading.readingTitle')} /> : null}

        <View3C {...p} />
      </ScrollView>
      <Footer>
        {!p.saved && p.save === 'failed' ? <InlineNote testID="check-save-failed" tone="error" icon="warning-outline" text={t('reading.save.failed')} /> : null}
        {!p.saved && p.offline ? <InlineNote testID="check-offline" icon="cloud-offline-outline" text={t('reading.save.offline')} /> : null}
        <FooterButton
          testID="check-save"
          label={p.saved ? t('summary.done') : p.offline ? t('reading.save.whenOnline') : p.save === 'failed' ? t('reading.tryAgain') : t('reading.save.record')}
          loading={p.save === 'saving'}
          disabled={!p.saved && p.offline}
          onPress={p.onSave}
        />
      </Footer>
    </View>
  );
}

export function TitleSheet({ visible, value, error, busy, onChange, onSave, onClose }: { visible: boolean; value: string; error: string | null; busy: boolean; onChange: (v: string) => void; onSave: () => void; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('reading.check.titleEdit')} confirm={{ label: t('record.renameSave'), onPress: onSave, disabled: busy }} testID="title-sheet">
      <View style={styles.sheet}>
        <TextField testID="title-sheet-input" label={t('record.renameLabel')} value={value} onChangeText={onChange} error={error ?? undefined} maxLength={120} autoFocus />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  linkButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm },
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  sheet: { paddingVertical: space.sm, gap: space.md },
  dim: { opacity: 0.7 },
});
