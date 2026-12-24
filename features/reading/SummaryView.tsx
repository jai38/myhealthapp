// S-RX-05 Completion summary (Plan v2 Phase 5, D6/D7): what was saved, said exactly. The end of
// the journey: no Back, only Done. In this phase saving starts no medicine, schedule, reminder,
// task or dose, so confirmed medicines are listed as saved with the record and nothing more.
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { Pressable } from 'react-native';
import { RecordStatusChip } from '../recordsLibrary/RecordsParts';
import { recordStatus } from './readingModel';
import { Footer, FooterButton, InlineNote, readingStyles } from './ReadingParts';
import type { SummaryLine, SummaryModel } from './summaryModel';

export interface SummaryViewProps {
  model: SummaryModel;
  /** The follow-up read didn't load: the record is saved, the details of it are not shown. */
  detailsFailed: boolean;
  onDone: () => void;
  onViewRecord: () => void;
  onFinish: () => void;
  /** S-RX-04 Review Medicines / Review Follow-ups. */
  onReview?: () => void;
  /** D13: the optional "finish checking" reminder, offered only while the record is not fully checked. */
  reminderSlot?: React.ReactNode;
}

function Group({ title, icon, lines, testID }: { title: string; icon: IconName; lines: SummaryLine[]; testID: string }) {
  const { color: c } = useTheme();
  return (
    <GlassCard testID={testID} style={styles.card}>
      <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
        {title}
      </Text>
      {lines.map((l) => (
        <View key={l.id} style={styles.line} testID={`${testID}-${l.id}`}>
          <Icon name={icon} size="md" color={c.text.secondary} />
          <View style={styles.flex}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {l.title}
            </Text>
            {l.sub ? (
              <Text variant="callout" style={{ color: c.text.secondary }}>
                {l.sub}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </GlassCard>
  );
}

export function SummaryView({ model, detailsFailed, onDone, onViewRecord, onFinish, onReview, reminderSlot }: SummaryViewProps) {
  const { color: c } = useTheme();
  const attention = model.status !== 'verified';
  const tone = attention ? c.dose.notConfirmed : c.dose.taken;
  return (
    <View style={styles.fill} testID="summary">
      <View style={styles.bar}>
        <View style={styles.doneSpacer} />
        <Text variant="title3" accessibilityRole="header" style={[styles.flex, { color: c.text.primary, textAlign: 'center' }]}>
          {t('summary.title')}
        </Text>
        <Pressable testID="summary-done" accessibilityRole="button" accessibilityLabel={t('summary.done')} onPress={onDone} style={({ pressed }) => [styles.done, pressed && styles.dim]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('summary.done')}
          </Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={readingStyles.page}>
        <View style={styles.result}>
          <View style={[styles.resultIcon, { backgroundColor: tone.bg }]}>
            <Icon name={attention ? 'time-outline' : 'checkmark-circle'} size="lg" color={tone.fg} />
          </View>
          <Text variant="title1" align="center" style={{ color: c.text.primary }} testID="summary-headline">
            {model.headline}
          </Text>
          <RecordStatusChip testID="summary-status" view={recordStatus({ readingStatus: 'read', typeConfirmed: true, verificationStatus: model.status, progress: undefined })} />
          {model.meta ? (
            <Text variant="callout" tabular align="center" style={{ color: c.text.secondary }} testID="summary-meta">
              {model.meta}
            </Text>
          ) : null}
        </View>

        {detailsFailed ? <InlineNote testID="summary-details-failed" icon="warning-outline" text={t('summary.loadFailed')} /> : null}

        <Group testID="summary-record" title={t('summary.group.record')} icon="checkmark-circle" lines={model.record} />

        {model.stillReading ? (
          <GlassCard testID="summary-reading" style={styles.card}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('summary.reading.title')}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('summary.reading.body')}
            </Text>
          </GlassCard>
        ) : null}
        {model.notRead ? (
          <GlassCard testID="summary-notread" style={styles.card}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('notread.title')}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('notread.body')}
            </Text>
          </GlassCard>
        ) : null}
        {model.readingFailed ? (
          <GlassCard testID="summary-failed" style={styles.card}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('summary.failed.title')}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('summary.failed.body')}
            </Text>
          </GlassCard>
        ) : null}

        {model.showMedicines ? (
          <>
            {model.medicines.length > 0 ? <Group testID="summary-medicines" title={t('summary.meds.title')} icon="medkit-outline" lines={model.medicines} /> : null}
            <Group testID="summary-meds-none" title={t('summary.meds.none')} icon="information-circle-outline" lines={[{ id: 'none', title: t('summary.meds.noneBody') }]} />
          </>
        ) : null}
        {model.review && onReview ? (
          <GlassCard testID="summary-review" style={styles.card}>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('rx4.summary.line')}
            </Text>
            <Button testID="summary-review-button" label={t(model.review === 'medicines' ? 'rx4.summary.review' : 'rx4.summary.reviewFollowups')} variant="secondary" fullWidth onPress={onReview} />
          </GlassCard>
        ) : null}
        {attention && model.canFinish && reminderSlot ? reminderSlot : null}
        {model.tests.length > 0 ? <Group testID="summary-tests" title={t('summary.tests.title')} icon="clipboard-outline" lines={model.tests} /> : null}
        {model.kept.map((g) => (
          <Group key={g.id} testID={`summary-kept-${g.id}`} title={g.title} icon="document-text-outline" lines={g.lines} />
        ))}
      </ScrollView>
      <Footer>
        <FooterButton testID="summary-view-record" label={t('summary.viewRecord')} onPress={onViewRecord} />
        {model.canFinish ? <Button testID="summary-finish" label={t('summary.finish')} variant="text" fullWidth onPress={onFinish} /> : null}
      </Footer>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingTop: space.sm },
  done: { minHeight: size.touchMin, minWidth: 56, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: space.sm },
  doneSpacer: { minWidth: 56 },
  result: { alignItems: 'center', gap: space.sm },
  resultIcon: { width: 64, height: 64, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  card: { gap: space.md },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  dim: { opacity: 0.7 },
});
