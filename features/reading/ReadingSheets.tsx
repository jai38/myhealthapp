// The decision sheets of S-RX-03: P (some details aren't checked yet), D (look-alike), M (not
// your document) and the back-before-saving sheet. Each one asks and waits: nothing happens by
// itself, and closing a sheet decides nothing.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { Dialog } from '../../design/components/Containers/Dialog';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { LookAlike } from '../../services/records/reading-types';
import type { ThumbState } from '../recordsLibrary/RecordDetail';
import { InlineNote, PageThumb } from './ReadingParts';
import { formatDocumentDate, type SaveSummary } from './readingModel';

// ---- Sheet P ----------------------------------------------------------------------------------------

export function PendingSheet({ visible, summary, groupTitles, busy, onSaveLater, onKeep, continueCount, onContinue }: { visible: boolean; summary: SaveSummary | null; groupTitles: Record<string, string>; busy: boolean; onSaveLater: () => void; onKeep: () => void; continueCount?: number; onContinue?: () => void }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={visible && summary !== null} onClose={onKeep} title={t('reading.pending.title')} testID="pending-sheet">
      {summary ? (
        <View style={styles.body}>
          <Text variant="body" style={{ color: c.text.secondary }} testID="pending-sheet-body">
            {summary.checked === 0 ? t('reading.pending.nothing') : t('reading.pending.body', { headline: summary.headline })}
          </Text>
          <View style={styles.lines}>
            {summary.open.map((line) => (
              <View key={line.id} style={styles.line} testID={`pending-line-${line.id}`}>
                <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
                  {line.title}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {line.reason === 'unable' ? t('reading.pending.unable') : t('reading.pending.notChecked')}
                </Text>
              </View>
            ))}
            {summary.emptyRequired.map((group) => (
              <View key={group} style={styles.line} testID={`pending-section-${group}`}>
                <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
                  {t('reading.pending.section', { group: groupTitles[group] ?? group })}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('reading.pending.notChecked')}
                </Text>
              </View>
            ))}
          </View>
          {onContinue && continueCount && continueCount > 0 ? <Button testID="pending-continue" label={continueCount === 1 ? t('rx4.pending.continueOne') : t('rx4.pending.continue', { count: continueCount })} loading={busy} fullWidth onPress={onContinue} /> : null}
          <Button testID="pending-save-later" label={t('reading.pending.saveLater')} loading={busy} fullWidth onPress={onSaveLater} />
          <Button testID="pending-keep" label={t('reading.pending.keep')} variant="secondary" disabled={busy} fullWidth onPress={onKeep} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

// ---- Sheet D ----------------------------------------------------------------------------------------

export interface DuplicateSheetProps {
  visible: boolean;
  /** The look-alike being compared. */
  candidate: LookAlike | null;
  thisThumb: ThumbState | undefined;
  thisIsPdf: boolean;
  thisDate: string | null;
  thisPages: number;
  candidateThumb: ThumbState | undefined;
  busy: boolean;
  error: string | null;
  onOpenSaved: () => void;
  onUpdatedCopy: () => void;
  onDifferent: () => void;
  onClose: () => void;
}

function pagesText(count: number) {
  return count === 1 ? t('documents.pageOne') : t('documents.pages', { count });
}

export function DuplicateSheet(p: DuplicateSheetProps) {
  const { color: c } = useTheme();
  const restricted = p.candidate !== null && p.candidate.title === undefined;
  const side = (title: string, date: string | null, extra: string, thumb: ThumbState | undefined, isPdf: boolean, testID: string, label: string) => (
    <View style={styles.side} testID={testID}>
      <PageThumb thumb={thumb} isPdf={isPdf} width={88} height={116} label={label} testID={`${testID}-thumb`} />
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {title}
      </Text>
      <Text variant="callout" tabular style={{ color: c.text.primary }}>
        {date ? t('reading.dup.dated', { date }) : t('reading.dup.noDate')}
      </Text>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {extra}
      </Text>
    </View>
  );
  const cand = p.candidate;
  return (
    <BottomSheet visible={p.visible && cand !== null} onClose={p.onClose} title={restricted ? t('reading.dup.titleRestricted') : t('reading.dup.title')} testID="duplicate-sheet">
      {cand ? (
        <View style={styles.body}>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('reading.dup.body')}
          </Text>
          <View style={styles.compare}>
            {side(t('reading.dup.thisUpload'), p.thisDate, pagesText(p.thisPages), p.thisThumb, p.thisIsPdf, 'duplicate-this', t('reading.dup.thumbA11y', { which: t('reading.dup.thisUpload') }))}
            {side(
              t('reading.dup.savedRecord', { date: formatSaved(cand.savedAt) }),
              formatDocumentDate(cand.documentDate),
              [cand.provider, pagesText(cand.pageCount)].filter(Boolean).join(' · '),
              p.candidateThumb,
              false,
              'duplicate-saved',
              t('reading.dup.thumbA11y', { which: t('reading.dup.savedRecord', { date: formatSaved(cand.savedAt) }) }),
            )}
          </View>
          {p.error ? <InlineNote testID="duplicate-error" tone="error" icon="warning-outline" text={p.error} /> : null}
          <Button testID="duplicate-open" label={t('reading.dup.open')} loading={p.busy} fullWidth onPress={p.onOpenSaved} />
          <Button testID="duplicate-copy" label={t('reading.dup.copy')} variant="secondary" disabled={p.busy} fullWidth onPress={p.onUpdatedCopy} />
          <Button testID="duplicate-different" label={t('reading.dup.different')} variant="secondary" disabled={p.busy} fullWidth onPress={p.onDifferent} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

function formatSaved(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return '';
  return formatDocumentDate(`${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}`) ?? '';
}

// ---- Sheet M ----------------------------------------------------------------------------------------

export function MismatchSheet({ visible, name, busy, error, onMine, onNotMine, onClose }: { visible: boolean; name: string | null; busy: boolean; error: string | null; onMine: () => void; onNotMine: () => void; onClose: () => void }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('reading.mismatch.title')} testID="mismatch-sheet">
      <View style={styles.body}>
        <Icon name="person-outline" size="lg" color={c.text.secondary} />
        {name ? (
          <Text variant="body" style={{ color: c.text.secondary }} testID="mismatch-body">
            {t('reading.mismatch.body', { name })}
          </Text>
        ) : null}
        {error ? <InlineNote testID="mismatch-error" tone="error" icon="warning-outline" text={error} /> : null}
        <Button testID="mismatch-mine" label={t('reading.mismatch.mine')} loading={busy} fullWidth onPress={onMine} />
        <Button testID="mismatch-not-mine" label={t('reading.mismatch.notMine')} variant="secondary" disabled={busy} fullWidth onPress={onNotMine} />
      </View>
    </BottomSheet>
  );
}

// ---- Back before saving -------------------------------------------------------------------------------

export function LeaveSheet({ visible, busy, error, onSaveLater, onDiscard, onKeep }: { visible: boolean; busy: boolean; error: string | null; onSaveLater: () => void; onDiscard: () => void; onKeep: () => void }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onKeep} title={t('reading.back.title')} testID="leave-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('reading.back.body')}
        </Text>
        {error ? <InlineNote testID="leave-error" tone="error" icon="warning-outline" text={error} /> : null}
        <Button testID="leave-save" label={t('reading.back.save')} loading={busy} fullWidth onPress={onSaveLater} />
        <Button testID="leave-discard" label={t('reading.back.discard')} variant="secondary" disabled={busy} fullWidth onPress={onDiscard} />
        <Button testID="leave-keep" label={t('reading.back.keep')} variant="text" disabled={busy} fullWidth onPress={onKeep} />
      </View>
    </BottomSheet>
  );
}

// ---- Keep restricted? (v1.7 §5) and Change type ------------------------------------------------------------

export function KeepRestrictedSheet({ visible, onKeep, onRemove, onCancel }: { visible: boolean; onKeep: () => void; onRemove: () => void; onCancel: () => void }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onCancel} title={t('reading.restricted.title')} testID="restricted-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('reading.restricted.body')}
        </Text>
        <Button testID="restricted-keep" label={t('reading.restricted.keep')} fullWidth onPress={onKeep} />
        <Button testID="restricted-remove" label={t('reading.restricted.remove')} variant="secondary" fullWidth onPress={onRemove} />
        <Button testID="restricted-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={onCancel} />
      </View>
    </BottomSheet>
  );
}

/** After saving a genetic report (v1.7 §6): three plain rows, then Done. No toggles in this release. */
export function KeptRestrictedSheet({ visible, onDone }: { visible: boolean; onDone: () => void }) {
  const { color: c } = useTheme();
  const rows: Array<{ icon: 'eye-off-outline' | 'lock-closed-outline' | 'shield-outline'; text: string }> = [
    { icon: 'eye-off-outline', text: t('reading.kept.hidden') },
    { icon: 'lock-closed-outline', text: t('reading.kept.opens') },
    { icon: 'shield-outline', text: t('reading.kept.sharing') },
  ];
  return (
    <BottomSheet visible={visible} onClose={onDone} title={t('reading.kept.title')} testID="kept-restricted-sheet">
      <View style={styles.body}>
        {rows.map((row) => (
          <View key={row.text} style={styles.line} testID={`kept-row-${row.icon}`}>
            <Icon name={row.icon} size="md" color={c.text.secondary} />
            <Text variant="body" style={[styles.flex, { color: c.text.primary }]}>
              {row.text}
            </Text>
          </View>
        ))}
        <Button testID="kept-restricted-done" label={t('summary.done')} fullWidth onPress={onDone} />
      </View>
    </BottomSheet>
  );
}

export function ChangeTypeDialog({ visible, onConfirm, onCancel }: { visible: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Dialog
      visible={visible}
      title={t('reading.changeType.title')}
      body={t('reading.changeType.body')}
      primaryLabel={t('reading.changeType.confirm')}
      onPrimary={onConfirm}
      secondaryLabel={t('common.cancel')}
      onSecondary={onCancel}
      onClose={onCancel}
      testID="change-type-dialog"
    />
  );
}

export function ReadAgainDialog({ visible, onConfirm, onCancel, notRead }: { visible: boolean; onConfirm: () => void; onCancel: () => void; notRead?: boolean }) {
  return (
    <Dialog
      visible={visible}
      title={t(notRead ? 'notread.readTitle' : 'reading.readAgainTitle')}
      body={t(notRead ? 'notread.readBody' : 'reading.readAgainBody')}
      primaryLabel={t(notRead ? 'notread.readConfirm' : 'reading.readAgainConfirm')}
      onPrimary={onConfirm}
      secondaryLabel={t('common.cancel')}
      onSecondary={onCancel}
      destructive
      onClose={onCancel}
      testID="read-again-dialog"
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: space.md, paddingVertical: space.md },
  lines: { gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  compare: { flexDirection: 'row', gap: space.lg, justifyContent: 'space-between' },
  side: { flex: 1, gap: space.xs },
});
