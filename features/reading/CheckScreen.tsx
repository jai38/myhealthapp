// 3C Check what we read: the shell around a type's review (S-RX-03 §6, §10 and v1.1 to v1.8). The
// header, the type with Change, View Original, the progress line, the type's disclaimer, and the
// pinned Save Record. The body is the per-type review from the registry (checkViews.tsx).
import { saveErrorText } from '../../services/api/save-error';
import { KeyboardAvoider } from '../../design/components/Containers/KeyboardAvoider';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import type { DocumentType } from '../../services/records/reading-types';
import { ScreenHeader, TypeTile } from '../recordsLibrary/RecordsParts';
import type { ReconcileEntry } from '../reconcile/entryModel';
import { Footer, FooterButton, InlineNote, readingStyles } from './ReadingParts';
import { checkViewFor, type CheckViewProps } from './checkViews';
import { activeItems, valueOf } from './readingModel';
import { billTitleKey, progressCounts, progressLineFor, saveBlockedHint } from './typedModel';
import { ProgressBar } from '../../design/components/Feedback/ProgressBar';
import { GlassCard } from '../../design/components/Glass';
import { TYPE_META, TYPE_REVIEWS } from './typeRegistry';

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
  /** S-RX-03 "Save & Continue to Medicines" / "Save & Review Follow-ups": the confirmed items can be reviewed next. */
  reconcile?: ReconcileEntry;
  onSaveContinue?: () => void;
  /** Saved without AI reading: the person is typing the details. */
  notRead?: boolean;
  /** Not read because the record is restricted. */
  withheld?: boolean;
  onRead?: () => void;
}

export function CheckScreen(p: CheckScreenProps) {
  const { color: c } = useTheme();
  const View3C = checkViewFor(p.type);
  const meta = TYPE_META[p.type];
  const review = TYPE_REVIEWS[p.type];
  const readingNow = p.reading.readingStatus === 'reading';
  const details = activeItems(p.reading).find((i) => i.group === 'details');
  const titleKey = p.type === 'medical_bill' ? billTitleKey(details ? valueOf(details, 'billType') : null) : review.titleKey;
  const counts = progressCounts(p.type, p.reading);
  // S-RX-03 §11: with nothing confirmed yet the one button is Save & Verify Later; otherwise Save Record.
  const nothingConfirmed = counts.total > 0 && counts.checked === 0 && !review.saveKey;
  const blockedHint = !p.saved ? saveBlockedHint(p.type, p.reading) : null;
  // S-RX-03 §11: beside Save & Verify Later, Keep Checking scrolls to the first open item.
  const scrollRef = React.useRef<ScrollView>(null);
  const itemsY = React.useRef(0);
  return (
    <KeyboardAvoider style={styles.fill} testID="check-screen">
      <ScreenHeader
        title={p.notRead ? t('notread.add') : t(titleKey)}
        onBack={p.onBack}
        actions={
          // The board has "Original" as a small pill at the top right of the header (R03 check).
          <View style={styles.headRight}>
            {review.restricted ? <Icon name="lock-closed-outline" size="md" color={c.text.secondary} /> : null}
            <Pressable testID="check-view-original" hitSlop={8} accessibilityRole="button" accessibilityLabel={t('reading.viewOriginal')} onPress={p.onViewOriginal} style={({ pressed }) => [styles.originalPill, { backgroundColor: c.bg.tintBlue }, pressed && styles.dim]}>
              <Icon name="images-outline" size="sm" color={c.text.link} />
              <Text variant="chip" style={{ color: c.text.link }}>
                {t('reading.original')}
              </Text>
            </Pressable>
          </View>
        }
      />
      <ScrollView ref={scrollRef} contentContainerStyle={readingStyles.page} keyboardShouldPersistTaps="handled">
        {p.note ? <InlineNote testID="check-note" text={p.note} /> : null}
        <Text variant="callout" style={{ color: c.text.secondary }} testID="check-lead">
          {p.notRead ? t(p.withheld ? 'notread.restrictedBody' : 'notread.checkLead') : p.verify && !p.showAll ? t('reading.check.leadVerify') : t(review.leadKey)}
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

        {p.verify ? (
          <View style={styles.tools}>
            <Button testID="check-toggle-all" label={p.showAll ? t('reading.check.showLeft') : t('reading.check.showAll')} variant="text" onPress={p.onToggleShowAll} />
          </View>
        ) : null}
        {p.notRead ? (
          <View style={{ gap: space.sm }} testID="check-notread">
            {p.withheld ? null : <InlineNote text={t('notread.body')} />}
            {p.onRead ? <Button testID="check-read-document" label={t('notread.read')} variant="secondary" fullWidth disabled={p.offline} onPress={p.onRead} /> : null}
          </View>
        ) : (
          <>
        {/* A progress card with a bar, not a plain line (board R03 check, B-SRX03-01). */}
        <GlassCard testID="check-progress-card" style={styles.progressCard}>
          <Text variant="callout" tabular style={{ color: c.text.primary }} testID="check-progress" accessibilityLiveRegion="polite">
            {progressLineFor(p.type, p.reading)}
          </Text>
          <ProgressBar testID="check-progress-bar" progress={progressFraction(p.type, p.reading)} />
        </GlassCard>
          </>
        )}

        {p.notice ? <InlineNote testID="check-notice" tone="error" icon="warning-outline" text={p.notice} /> : null}
        {readingNow ? <InlineNote testID="check-reading-again" text={t('reading.readingTitle')} /> : null}

        <View style={{ gap: space.lg }} onLayout={(e) => { itemsY.current = e.nativeEvent.layout.y; }}>
          <View3C {...p} />
        </View>
        {/* B-SRX-HDR: the disclaimer follows the items, so the first one is on the first screen. */}
        {review.disclaimerKey ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="check-disclaimer">
            {t(review.disclaimerKey)}
          </Text>
        ) : null}
      </ScrollView>
      <Footer>
        {!p.saved && p.save === 'failed' ? <InlineNote testID="check-save-failed" tone="error" icon="warning-outline" text={saveErrorText('reading.save.failed')} /> : null}
        {!p.saved && p.offline ? <InlineNote testID="check-offline" icon="cloud-offline-outline" text={t('reading.save.offline')} /> : null}
        {blockedHint ? <InlineNote testID="check-save-blocked" text={t(blockedHint)} /> : null}
        {!p.saved && p.reconcile && p.onSaveContinue ? (
          <>
            <FooterButton
              testID="check-save-continue"
              label={p.offline ? t('reading.save.whenOnline') : p.save === 'failed' ? t('reading.tryAgain') : t(p.reconcile.kind === 'medicines' ? 'rx4.save.continue' : 'rx4.save.followups')}
              loading={p.save === 'saving'}
              disabled={p.offline || blockedHint !== null}
              onPress={p.onSaveContinue}
            />
            <Button testID="check-save" label={t('rx4.save.recordOnly')} variant="secondary" fullWidth disabled={p.offline || blockedHint !== null || p.save === 'saving'} onPress={p.onSave} />
          </>
        ) : (
          <FooterButton
            testID="check-save"
            label={p.saved ? t('summary.done') : p.offline ? t('reading.save.whenOnline') : p.save === 'failed' ? t('reading.tryAgain') : t(nothingConfirmed ? 'reading.pending.saveLater' : (review.saveKey ?? 'reading.save.record'))}
            loading={p.save === 'saving'}
            disabled={(!p.saved && p.offline) || blockedHint !== null}
            onPress={p.onSave}
          />
        )}
        {!p.saved && nothingConfirmed && !(p.reconcile && p.onSaveContinue) ? (
          <Button
            testID="check-keep-checking"
            label={t('reading.pending.keep')}
            variant="secondary"
            fullWidth
            disabled={p.save === 'saving'}
            onPress={() => scrollRef.current?.scrollTo?.({ y: Math.max(0, itemsY.current - space.md), animated: true })}
          />
        ) : null}
      </Footer>
    </KeyboardAvoider>
  );
}

/** Checked over total for the card's bar; 0 when there is nothing to check yet. */
function progressFraction(type: Parameters<typeof progressCounts>[0], reading: Parameters<typeof progressCounts>[1]): number {
  const { checked, total } = progressCounts(type, reading);
  return total > 0 ? Math.min(1, checked / total) : 0;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  originalPill: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 32, paddingHorizontal: space.md, borderRadius: 9999 },
  progressCard: { gap: space.xs, paddingVertical: space.sm },
  flex: { flex: 1 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
  linkButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.sm },
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  dim: { opacity: 0.7 },
});
