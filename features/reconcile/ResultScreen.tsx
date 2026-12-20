// S-RX-05 after Confirm (S-RX-05 §3 to §6): what happened, said exactly and read back from what the
// server answered. Never "all done" unless every line was applied or already in place. A change
// that didn't finish is listed with Retry (only those are sent again); a medicine that changed
// while the person was choosing reopens for review and nothing is overwritten.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { RecordStatusChip } from '../recordsLibrary/RecordsParts';
import { recordStatus } from '../reading/readingModel';
import type { SummaryLine } from '../reading/summaryModel';
import type { VerificationStatus } from '../../services/records/reading-types';
import { ReminderStateLine } from '../notifications/ReminderStateLine';
import { Frame, ActionButton, Note, rxStyles } from './ReconcileParts';
import type { ResultLine, ResultView } from './reconcileModel';

export interface ResultScreenProps {
  /** "Prescription saved". */
  what: string;
  /** The record's status, meta line and RECORD group, once read back; null until then or when it can't be read. */
  recordSummary?: { status: VerificationStatus; meta: string; record: SummaryLine[] } | null;
  result: ResultView;
  /** Undecided lines remain open on the record. */
  laterCount: number;
  retrying: boolean;
  offline: boolean;
  onRetry: () => void;
  onReviewAgain: () => void;
  onDone: () => void;
  onViewRecord: () => void;
  onViewMedicines: () => void;
  onReviewMedicines: () => void;
}

function Group({ title, icon, lines, testID, children }: { title: string; icon: IconName; lines: ResultLine[]; testID: string; children?: React.ReactNode }) {
  const { color: c } = useTheme();
  return (
    <GlassCard testID={testID} style={rxStyles.card}>
      <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
        {title}
      </Text>
      {lines.map((l) => (
        <View key={l.id} style={rxStyles.row} testID={`${testID}-${l.id}`}>
          <Icon name={icon} size="md" color={c.text.secondary} />
          <Text variant="body" style={[rxStyles.flex, { color: c.text.primary }]}>
            {l.text}
          </Text>
        </View>
      ))}
      {children}
    </GlassCard>
  );
}

export function ResultScreen(p: ResultScreenProps) {
  const { color: c } = useTheme();
  const r = p.result;
  const med = r.lines.filter((l) => l.group === 'medicines');
  const rem = r.lines.filter((l) => l.group === 'reminders');
  const tests = r.lines.filter((l) => l.group === 'tests');
  const failed = r.failed.length > 0;
  const retryable = r.failed.some((f) => f.retryable);
  const conflicts = r.conflicts.length > 0;
  const turnedDown = r.failed.some((f) => !f.retryable);
  const attention = failed || conflicts;
  const tone = attention ? c.dose.notConfirmed : c.dose.taken;
  const headline = failed ? t('rx4.r.partial', { what: p.what }) : conflicts ? t('rx4.r.reopen', { what: p.what }) : p.what;
  return (
    <Frame
      title={t('summary.title')}
      right={
        <Pressable testID="rx4-result-done" accessibilityRole="button" accessibilityLabel={t('rx4.done')} onPress={p.onDone} style={({ pressed }) => [styles.done, pressed && styles.dim]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('rx4.done')}
          </Text>
        </Pressable>
      }
      testID="rx4-result"
      footer={
        <>
          {r.medicinesChanged && !attention ? <ActionButton testID="rx4-result-medicines" variant="primary" label={t('rx4.r.viewMedicines')} onPress={p.onViewMedicines} /> : null}
          <ActionButton testID="rx4-result-record" variant={r.medicinesChanged && !attention ? 'secondary' : 'primary'} label={t('rx4.viewRecord')} onPress={p.onViewRecord} />
          {p.laterCount > 0 ? <ActionButton testID="rx4-result-review" variant="text" label={t('rx4.r.reviewMedicines')} onPress={p.onReviewMedicines} /> : null}
        </>
      }
    >
      <View style={styles.result}>
        <View style={[styles.icon, { backgroundColor: tone.bg }]}>
          <Icon name={attention ? 'time-outline' : 'checkmark-circle'} size="lg" color={tone.fg} />
        </View>
        <Text variant="title1" style={[rxStyles.flex, { color: c.text.primary }]} testID="rx4-result-headline">
          {headline}
        </Text>
      </View>
      {p.recordSummary ? (
        <View style={styles.meta}>
          <RecordStatusChip testID="rx4-result-status" view={recordStatus({ readingStatus: 'read', typeConfirmed: true, verificationStatus: p.recordSummary.status, progress: undefined })} />
          {p.recordSummary.meta ? (
            <Text variant="callout" tabular style={{ color: c.text.secondary }} testID="rx4-result-meta">
              {p.recordSummary.meta}
            </Text>
          ) : null}
        </View>
      ) : null}

      {failed ? (
        <GlassCard testID="rx4-result-failed" style={[rxStyles.card, { backgroundColor: c.dose.notConfirmed.bg }]}>
          <Text variant="title3" style={{ color: c.dose.notConfirmed.fg }}>
            {r.failed.length === 1 ? t('rx4.r.didnt.one') : t('rx4.r.didnt.many', { count: r.failed.length })}
          </Text>
          {r.failed.map((f) => (
            <Text key={f.lineId} variant="body" style={{ color: c.text.primary }} testID={`rx4-result-failed-${f.lineId}`}>
              {t('rx4.r.didnt.line', { name: f.name, what: f.what })}
            </Text>
          ))}
          {p.offline ? <Note icon="cloud-offline-outline" text={t('rx4.offline')} /> : null}
          {retryable ? <ActionButton testID="rx4-result-retry" variant="secondary" label={p.retrying ? t('rx4.r.retrying') : t('rx4.r.retry')} loading={p.retrying} disabled={p.offline} onPress={p.onRetry} /> : null}
          {turnedDown && !conflicts ? <ActionButton testID="rx4-result-review-again" variant="secondary" label={t('rx4.r.reviewAgain')} onPress={p.onReviewAgain} /> : null}
        </GlassCard>
      ) : null}

      {conflicts ? (
        <GlassCard testID="rx4-result-conflicts" style={[rxStyles.card, { backgroundColor: c.dose.notConfirmed.bg }]}>
          <Text variant="title3" style={{ color: c.dose.notConfirmed.fg }}>
            {t('rx4.r.group.changed')}
          </Text>
          <Text variant="body" style={{ color: c.text.primary }}>
            {t('rx4.r.changedBody', { count: r.conflicts.length })}
          </Text>
          <ActionButton testID="rx4-result-review-again" variant="secondary" label={t('rx4.r.reviewAgain')} onPress={p.onReviewAgain} />
        </GlassCard>
      ) : null}

      {med.length > 0 ? <Group testID="rx4-result-medicines-group" title={t('rx4.r.group.medicines')} icon="medkit-outline" lines={med} /> : null}
      {!r.medicinesChanged && med.length === 0 && !attention ? (
        <GlassCard testID="rx4-result-nochange" style={rxStyles.card}>
          <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
            {t('rx4.r.noChange')}
          </Text>
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {t('rx4.r.noChangeBody')}
          </Text>
        </GlassCard>
      ) : null}
      {p.recordSummary ? <Group testID="rx4-result-record" title={t('summary.group.record')} icon="checkmark-circle" lines={p.recordSummary.record.map((l) => ({ id: l.id, group: 'medicines' as const, text: [l.title, l.sub].filter(Boolean).join(' · ') }))} /> : null}
      {rem.length > 0 ? (
        <Group testID="rx4-result-reminders" title={t('rx4.r.group.reminders')} icon="notifications-outline" lines={rem}>
          <ReminderStateLine testID="rx4-result-reminder-state" remindersOn times={rem.flatMap((l) => l.times ?? [])} />
        </Group>
      ) : null}
      {tests.length > 0 ? <Group testID="rx4-result-tests" title={t('rx4.r.group.tests')} icon="clipboard-outline" lines={tests} /> : null}
      {r.later.length > 0 ? (
        <GlassCard testID="rx4-result-later" style={rxStyles.card}>
          <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
            {t('rx4.d.group.later')}
          </Text>
          {r.later.map((n, i) => (
            <Text key={`${n}-${i}`} variant="body" style={{ color: c.text.primary }}>
              {t('rx4.r.later', { name: n })}
            </Text>
          ))}
        </GlassCard>
      ) : null}
      {p.laterCount > 0 && r.later.length === 0 ? <Note testID="rx4-result-later-note" text={t('rx4.r.laterLine', { count: p.laterCount })} /> : null}
    </Frame>
  );
}

const styles = StyleSheet.create({
  done: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.sm },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  meta: { gap: space.xs, alignItems: 'flex-start' },
  dim: { opacity: 0.7 },
});
