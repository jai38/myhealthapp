// R-CON-01 Screen B, one condition (Plan v2 Phase 9 T7), with its Keep private confirm, "It's Over Now"
// and Remove sheets. A view: the container in Conditions.tsx loads the condition and runs the changes.
// Nothing here diagnoses, explains, grades or advises. Wordings are shown exactly as written.
// T8 adds Link a Record, Link a Medicine, Merge with Undo, and the See on Timeline button (shown only once
// the timeline screen exists).
import { useHardwareBack } from '../shell/useHardwareBack';
import { saveErrorText } from '../../services/api/save-error';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ViewOnlyNote } from '../family/ViewOnlyGate';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { Switch } from '../../design/components/Inputs/Switch';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Condition, ConditionRemovalReason } from '../../services/conditions/conditions-types';
import { ErrorNote, InfoNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, LoadFailed, LoadingBlock, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { LinkSheets } from './LinkSheets';
import { Pill, PrivateMark, YearMonthFields } from './ConditionParts';
import type { DetailLinking } from './useDetailLinking';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import {
  REMOVAL_REASONS,
  certaintyWord,
  formatYearMonth,
  historyLines,
  isOnEmergencyCard,
  reasonKey,
  recordTitle,
  statusWord,
  wordingLine,
  formatYmd,
  type DateErrors,
} from './conditionsModel';

export type DetailLoad = 'loading' | 'failed' | 'notFound' | 'ready';
export type Work = 'idle' | 'working' | 'failed';

export interface ConditionDetailViewProps {
  load: DetailLoad;
  detail: Condition | null;
  onRetry: () => void;
  onBack: () => void;
  onEdit: () => void;
  onOpenRecord: (recordId: string) => void;
  onOpenMedicine: (courseId: string) => void;
  onUnlink: (recordId: string) => void;
  unlinkingId: string | null;
  unlinkFailed: boolean;
  /** The Keep private switch. Turning it on asks first (§6): the container opens the confirm. */
  onTogglePrivate: (next: boolean) => void;
  privateConfirmOpen: boolean;
  onConfirmPrivate: () => void;
  onCancelPrivate: () => void;
  /** A change (private, current, restore) that did not save. */
  actionFailed: boolean;
  /** 403 PRIVATE_NOT_SHARED on making a condition private. */
  privateBlocked?: boolean;
  /** D15: the "Updated on another device" banner and its refresh sheet. */
  changedSlot?: React.ReactNode;
  /** "It's Over Now": asks "When did it end?". */
  overOpen: boolean;
  overYear: string;
  overMonth: number | null;
  overErrors: DateErrors;
  overCanSave: boolean;
  overWork: Work;
  onItsOver: () => void;
  onOverChange: (year: string, month: number | null) => void;
  onOverSave: () => void;
  onOverCancel: () => void;
  onMarkCurrent: () => void;
  onRemove: () => void;
  removeOpen: boolean;
  removeReason: ConditionRemovalReason | null;
  onReasonChange: (reason: ConditionRemovalReason | null) => void;
  removing: boolean;
  removeFailed: boolean;
  onConfirmRemove: () => void;
  onCancelRemove: () => void;
  onRestore: () => void;
  restoring: boolean;
  /** Link a Record, Link a Medicine, Merge and Undo (T8). */
  linking: DetailLinking;
  /** "See on Timeline": absent until the timeline screen exists (T10), so no button shows. */
  onSeeTimeline?: () => void;
}

export function ConditionDetailView(p: ConditionDetailViewProps) {
  useHardwareBack(p.onBack);
  const { color: c } = useTheme();
  const d = p.detail;
  return (
    <>
      <DetailLayout testID="con-detail" title={d ? d.nameAsTyped : t('con.title')} onBack={p.onBack}>
        {p.changedSlot ?? null}
        {p.load === 'loading' && !d ? (
          <LoadingBlock testID="con-detail-loading" />
        ) : p.load === 'notFound' ? (
          <View style={styles.stack} testID="con-detail-notfound">
            <Text variant="body" style={{ color: c.text.secondary }}>
              {t('con.detail.notFound')}
            </Text>
            <Button testID="con-detail-toList" label={t('con.detail.backToList')} variant="secondary" fullWidth onPress={p.onBack} />
          </View>
        ) : !d ? (
          <LoadFailed testID="con-detail-failed" onRetry={p.onRetry} />
        ) : (
          <Body {...p} detail={d} />
        )}
      </DetailLayout>

      <Dialog
        visible={p.privateConfirmOpen}
        testID="con-private-confirm"
        title={t('con.private.confirmTitle')}
        primaryLabel={t('con.private.confirmKeep')}
        onPrimary={p.onConfirmPrivate}
        secondaryLabel={t('con.private.confirmCancel')}
        onSecondary={p.onCancelPrivate}
        onClose={p.onCancelPrivate}
      />

      <LinkSheets l={p.linking} />
      <UndoToast testID="con-merge-toast" visible={p.linking.toast.visible} message={p.linking.toast.message} onUndo={p.linking.onToastUndo} onDismiss={p.linking.onToastDismiss} />

      <BottomSheet visible={p.overOpen} onClose={p.onOverCancel} title={t('con.over.title')} testID="con-over-sheet">
        <View style={styles.stack}>
          <YearMonthFields
            prefix="con-over"
            year={p.overYear}
            month={p.overMonth}
            onYear={(y) => p.onOverChange(y, p.overMonth)}
            onMonth={(m) => p.onOverChange(p.overYear, m)}
            yearError={p.overErrors.untilYear}
            monthError={p.overErrors.untilMonth}
            extraError={p.overErrors.untilOrder}
          />
          {p.overWork === 'failed' ? <ErrorNote testID="con-over-failed" body={saveErrorText('con.actionFailed')} /> : null}
          <Button testID="con-over-save" label={t('con.form.save')} variant="primary" fullWidth onPress={p.onOverSave} disabled={!p.overCanSave || p.overWork === 'working'} />
          <Button testID="con-over-cancel" label={t('common.cancel')} variant="secondary" fullWidth onPress={p.onOverCancel} />
        </View>
      </BottomSheet>

      <BottomSheet visible={p.removeOpen} onClose={p.onCancelRemove} title={t('con.remove.title', { name: d?.nameAsTyped ?? t('con.form.thisCondition') })} testID="con-remove-sheet">
        <View style={styles.stack}>
          {d && isOnEmergencyCard(d) ? (
            <Text variant="body" style={{ color: c.text.secondary }} testID="con-remove-emergency">
              {t('con.remove.emergency')}
            </Text>
          ) : null}
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('con.remove.reasonLabel')}
          </Text>
          <ChipGroup
            testID="con-remove-reason"
            allowNone
            options={REMOVAL_REASONS.map((r) => ({ value: r, label: t(reasonKey(r)) }))}
            selected={p.removeReason ? [p.removeReason] : []}
            onChange={(next) => p.onReasonChange((next[0] as ConditionRemovalReason | undefined) ?? null)}
          />
          {p.removeFailed ? <ErrorNote testID="con-remove-failed" body={saveErrorText('con.remove.failed')} /> : null}
          <Button testID="con-remove-confirm" label={p.removing ? t('con.remove.removing') : t('con.remove.confirm')} variant="danger" fullWidth onPress={p.onConfirmRemove} disabled={p.removing} />
          <Button testID="con-remove-cancel" label={t('common.cancel')} variant="secondary" fullWidth onPress={p.onCancelRemove} />
        </View>
      </BottomSheet>
    </>
  );
}

function Body(p: ConditionDetailViewProps & { detail: Condition }) {
  const { color: c } = useTheme();
  const d = p.detail;
  const since = formatYearMonth(d.since);
  const until = formatYearMonth(d.until);
  const history = historyLines(d.history);
  const different = d.differentRecords.length > 0;
  const source = d.source === 'DOCUMENT' ? t('con.detail.sourceDocument') : t('con.detail.sourceYou');
  const l = p.linking;
  const canWrite = useCanWrite();
  return (
    <>
      {l.notice ? <InfoNote testID="con-detail-notice" body={l.notice} /> : null}
      <View style={styles.chips} testID="con-detail-chips" accessible accessibilityLabel={[statusWord(d.status), certaintyWord(d.certainty), d.isPrivate ? t('con.private') : null].filter(Boolean).join(', ')}>
        <Pill testID="con-detail-status" label={statusWord(d.status)} />
        <Pill testID="con-detail-certainty" label={certaintyWord(d.certainty)} amber={d.certainty === 'SUSPECTED'} />
        {d.isPrivate ? <PrivateMark testID="con-detail-private" /> : null}
      </View>
      {!canWrite ? <ViewOnlyNote /> : null}

      {d.removed ? (
        <GlassCard testID="con-detail-removed" style={styles.stack}>
          <Text variant="body" style={{ color: c.text.primary }}>
            {t('con.detail.removedNote')}
          </Text>
          {p.actionFailed ? <ErrorNote testID="con-detail-action-failed" body={saveErrorText('con.restoreFailed')} /> : null}
          {canWrite ? <Button testID="con-detail-restore" label={p.restoring ? t('con.restoring') : t('con.restore')} variant="primary" fullWidth onPress={p.onRestore} disabled={p.restoring} /> : null}
        </GlassCard>
      ) : null}

      <View style={styles.stack} testID="con-detail-details">
        <SectionLabel>{t('con.detail.details')}</SectionLabel>
        <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
          {t('con.detail.detailsHelp')}
        </Text>
        <GlassCard style={styles.details}>
          <DetailLine label={t('con.detail.since')} value={since ?? t('con.detail.dateNotSure')} testID="con-detail-since" quiet={since === null} />
          {d.status === 'PAST' ? <DetailLine label={t('con.detail.until')} value={until ?? t('con.detail.dateNotSure')} testID="con-detail-until" quiet={until === null} /> : null}
          <DetailLine label={t('con.detail.notes')} value={d.notes?.trim() || t('con.detail.noNotes')} testID="con-detail-notes" quiet={!d.notes?.trim()} />
          <DetailLine
            label={t('con.detail.source')}
            value={d.editedFromDocument ? t('con.detail.sourceEdited', { source, edited: t('con.source.edited') }) : source}
            testID="con-detail-source"
          />
          {canWrite && !d.removed ? (
            <Switch
              testID="con-detail-private-switch"
              label={t('con.detail.keepPrivate')}
              helper={t('con.private.helper')}
              value={d.isPrivate}
              onValueChange={p.onTogglePrivate}
            />
          ) : null}
          {p.privateBlocked ? <ErrorNote testID="con-private-not-shared" body={t('con.privateNotShared')} /> : null}
          {p.actionFailed && !d.removed ? <ErrorNote testID="con-detail-action-failed" body={saveErrorText('con.actionFailed')} /> : null}
        </GlassCard>
      </View>

      {d.wordings.length > 0 ? (
        <View style={styles.stack} testID="con-detail-wordings">
          <SectionLabel>{t('con.detail.doctorsWords')}</SectionLabel>
          <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
            {t('con.detail.doctorsWordsHelp')}
          </Text>
          <RowGroup>
            {d.wordings.map((w) => (
              <Pressable key={w.id} testID={`con-wording-${w.id}`} accessibilityRole="button" accessibilityLabel={wordingLine(w)} onPress={() => p.onOpenRecord(w.recordId)} style={styles.line}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                    {w.wording}
                  </Text>
                  <Text variant="caption" style={{ color: c.text.secondary }}>
                    {[w.recordTitle?.trim() || null, formatYmd(w.documentDate)].filter(Boolean).join(' · ')}
                  </Text>
                  {w.oftenMeans.length > 0 ? (
                    <Text variant="caption" style={{ color: c.text.secondary }}>
                      {t('con.suggest.oftenMeans', { meaning: w.oftenMeans.join(', ') })}
                    </Text>
                  ) : null}
                </View>
                <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
              </Pressable>
            ))}
          </RowGroup>
        </View>
      ) : null}

      {different ? (
        <GlassCard testID="con-detail-different" style={styles.stack}>
          <View style={styles.differentHead}>
            <Icon name="information-circle-outline" size="md" color={c.text.secondary} />
            <Text variant="bodyStrong" style={{ color: c.text.primary, flexShrink: 1 }}>
              {t('con.detail.differentTitle')}
            </Text>
          </View>
          {d.differentRecords.flatMap((g) => g.wordingIds).map((id) => {
            const w = d.wordings.find((x) => x.id === id);
            return w ? (
              <Text key={id} variant="body" style={{ color: c.text.primary }}>
                {t('con.detail.differentList', { wording: w.wording, source: [w.recordTitle?.trim() || null, formatYmd(w.documentDate)].filter(Boolean).join(' · ') })}
              </Text>
            ) : null;
          })}
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('con.detail.differentBody')}
          </Text>
        </GlassCard>
      ) : null}

      <View style={styles.stack} testID="con-detail-records">
        <SectionLabel>{t('con.detail.recordsMention')}</SectionLabel>
        {d.records.length > 0 ? (
          <>
            <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
              {t('con.detail.recordsMentionHelp')}
            </Text>
            <RowGroup>
              {d.records.map((r) => (
                <View key={r.id} style={styles.recordRow}>
                  <Pressable testID={`con-record-${r.id}`} accessibilityRole="button" accessibilityLabel={t('con.detail.openRecord', { title: recordTitle(r) })} onPress={() => p.onOpenRecord(r.id)} style={[styles.line, styles.flex]}>
                    <View style={styles.flex}>
                      <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                        {recordTitle(r)}
                      </Text>
                      {!r.isRestricted && formatYmd(r.documentDate) ? (
                        <Text variant="caption" style={{ color: c.text.secondary }}>
                          {formatYmd(r.documentDate)}
                        </Text>
                      ) : null}
                    </View>
                    <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
                  </Pressable>
                  {canWrite ? <LinkButton testID={`con-unlink-${r.id}`} label={t('con.detail.unlink')} tone="secondary" onPress={() => p.onUnlink(r.id)} /> : null}
                </View>
              ))}
            </RowGroup>
            {p.unlinkFailed ? <ErrorNote testID="con-unlink-failed" body={saveErrorText('con.unlinkFailed')} /> : null}
          </>
        ) : (
          <Text variant="body" style={{ color: c.text.secondary }} testID="con-detail-norecords">
            {t('con.detail.noRecords')}
          </Text>
        )}
        {canWrite && !d.removed ? <LinkButton testID="con-link-record-open" label={`+ ${t('con.detail.linkRecord')}`} onPress={l.onOpenRecords} /> : null}
      </View>

      {d.courses.length > 0 ? (
        <View style={styles.stack} testID="con-detail-medicines">
          <SectionLabel>{t('con.detail.medicines')}</SectionLabel>
          <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
            {t('con.detail.medicinesHelp')}
          </Text>
          <RowGroup>
            {d.courses.map((m) => (
              <View key={m.id} style={styles.recordRow}>
                <Pressable testID={`con-medicine-${m.id}`} accessibilityRole="button" accessibilityLabel={t('con.detail.openMedicine', { title: m.nameAsWritten })} onPress={() => p.onOpenMedicine(m.id)} style={[styles.line, styles.flex]}>
                  <Text variant="bodyStrong" style={[{ color: c.text.primary }, styles.flex]}>
                    {m.nameAsWritten}
                  </Text>
                  <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
                </Pressable>
                {canWrite && !d.removed ? <LinkButton testID={`con-unlink-course-${m.id}`} label={l.unlinkingCourseId === m.id ? t('con.link.working') : t('con.detail.unlink')} tone="secondary" onPress={() => l.onUnlinkCourse(m.id)} /> : null}
              </View>
            ))}
          </RowGroup>
          {l.unlinkCourseFailed ? <ErrorNote testID="con-unlink-course-failed" body={saveErrorText('con.unlinkMedicineFailed')} /> : null}
          {canWrite && !d.removed ? <LinkButton testID="con-link-medicine-open" label={`+ ${t('con.detail.linkMedicine')}`} onPress={l.onOpenCourses} /> : null}
        </View>
      ) : canWrite && !d.removed ? (
        // No medicine linked yet: just the button (the "little data" board draws no empty section).
        <LinkButton testID="con-link-medicine-open" label={`+ ${t('con.detail.linkMedicine')}`} onPress={l.onOpenCourses} />
      ) : null}

      {history.length > 0 ? (
        <View style={styles.stack} testID="con-detail-history">
          <SectionLabel>{t('con.detail.changes')}</SectionLabel>
          <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
            {t('con.detail.changesHelp')}
          </Text>
          {history.map((h) => {
            // "Merged with ‘Hypertension’ 5 Jan · Undo": only while the server says this merge can still be undone.
            const canUndo = h.code === 'MERGED' && h.mergeId !== null && d.merges.some((m) => m.id === h.mergeId);
            return (
              <View key={h.id} style={styles.historyLine}>
                <Text variant="body" style={[{ color: c.text.primary }, styles.flex]} testID={`con-history-${h.id}`}>
                  {h.text}
                </Text>
                {canWrite && canUndo ? (
                  <LinkButton
                    testID={`con-history-undo-${h.mergeId}`}
                    label={l.undoingId === h.mergeId ? t('con.merge.merging') : t('con.history.undo')}
                    onPress={() => l.onUndoHistory(h.mergeId!)}
                  />
                ) : null}
              </View>
            );
          })}
          {l.undoProblem ? (
            <ErrorNote testID="con-undo-failed" body={t(l.undoProblem === 'cannot' ? 'con.merge.cannotUndo' : l.undoProblem === 'already' ? 'con.merge.alreadyUndone' : 'con.merge.undoFailed')} />
          ) : null}
        </View>
      ) : null}

      {!d.removed ? (
        <View style={styles.stack}>
          {p.onSeeTimeline ? <Button testID="con-detail-timeline" label={t('con.detail.medicalTimeline')} variant="secondary" fullWidth onPress={p.onSeeTimeline} /> : null}
          {canWrite ? (
            <>
          <Button testID="con-detail-edit" label={t('con.detail.edit')} variant="secondary" fullWidth onPress={p.onEdit} />
          <LinkButton testID="con-detail-merge" label={t('con.merge.start')} onPress={l.onOpenMerge} />
          {d.status === 'PAST' ? (
            <LinkButton testID="con-detail-markcurrent" label={t('con.detail.markCurrent')} onPress={p.onMarkCurrent} />
          ) : (
            <LinkButton testID="con-detail-itsover" label={t('con.detail.itsOver')} onPress={p.onItsOver} />
          )}
          <LinkButton testID="con-detail-remove" label={t('con.detail.remove')} tone="danger" onPress={p.onRemove} />
            </>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function DetailLine({ label, value, testID, quiet = false }: { label: string; value: string; testID: string; quiet?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.detailLine} testID={testID}>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {label}
      </Text>
      <Text variant="body" style={{ color: quiet ? c.text.tertiary : c.text.primary }} testID={`${testID}-value`}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  details: { gap: space.md },
  detailLine: { gap: space.xxs },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingVertical: space.sm },
  recordRow: { flexDirection: 'row', alignItems: 'center', paddingRight: space.sm },
  differentHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  historyLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
});
