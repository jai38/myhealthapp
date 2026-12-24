// PR-02 Screen B (one entry) and its Remove sheet (Plan v2 Phase 7 T3). A view: the container in
// Allergies.tsx loads the entry and runs the changes. Medicines listed here were matched by the server
// on the name; the app adds none. Nothing here says a medicine is safe.
import { useHardwareBack } from '../shell/useHardwareBack';
import { saveErrorText } from '../../services/api/save-error';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ViewOnlyNote } from '../family/ViewOnlyGate';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { AllergyDetail, Reaction, RemovalReason } from '../../services/profile/health-profile-types';
import { ErrorNote, LinkButton } from '../signin/SigninParts';
import { DetailLayout, LoadFailed, LoadingBlock, RowGroup, SectionLabel } from './ProfileParts';
import {
  chipWords,
  entryName,
  historyLines,
  howSureAnswered,
  medicineStatusWord,
  newestFirst,
  reactionHead,
  reactionWhenDone,
  reactionsOf,
} from './allergyModel';
import { Pill } from './AllergyParts';

export type DetailLoad = 'loading' | 'failed' | 'notFound' | 'ready';

export interface AllergyDetailViewProps {
  load: DetailLoad;
  detail: AllergyDetail | null;
  onRetry: () => void;
  onBack: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onAddReaction: () => void;
  onEditReaction: (reaction: Reaction) => void;
  onOpenMedicine: (courseId: string) => void;
  onOpenSource: (recordId: string) => void;
  /** After saving a new entry whose name is on a running schedule (the server matched it). */
  scheduledNotice: { name: string; courseId: string } | null;
  onViewScheduled: () => void;
  onCloseNotice: () => void;
  removeOpen: boolean;
  removeReason: RemovalReason | null;
  onReasonChange: (reason: RemovalReason | null) => void;
  removing: boolean;
  removeFailed: boolean;
  onConfirmRemove: () => void;
  onCancelRemove: () => void;
}

export function AllergyDetailView(p: AllergyDetailViewProps) {
  useHardwareBack(p.onBack);
  const { color: c } = useTheme();
  const d = p.detail;
  const title = d ? entryName(d) : t('pr2.title');
  return (
    <>
      <DetailLayout testID="allergy-detail" title={title} onBack={p.onBack}>
        {p.load === 'loading' && !d ? (
          <LoadingBlock testID="allergy-detail-loading" />
        ) : p.load === 'notFound' ? (
          <View style={styles.stack} testID="allergy-detail-notfound">
            <Text variant="body" style={{ color: c.text.secondary }}>
              {t('pr2.detail.notFound')}
            </Text>
            <Button testID="allergy-detail-toList" label={t('pr2.detail.back')} variant="secondary" fullWidth onPress={p.onBack} />
          </View>
        ) : !d ? (
          <LoadFailed testID="allergy-detail-failed" onRetry={p.onRetry} />
        ) : (
          <Body {...p} detail={d} />
        )}
      </DetailLayout>

      <BottomSheet visible={p.removeOpen} onClose={p.onCancelRemove} title={t('pr2.removeTitle', { name: d ? entryName(d) : t('pr2.thisAllergy') })} testID="allergy-remove-sheet">
        <View style={styles.stack}>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('pr2.removeBody')}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('pr2.removeReason')}
          </Text>
          <ChipGroup
            testID="allergy-remove-reason"
            allowNone
            options={(['ADDED_BY_MISTAKE', 'RULED_OUT', 'OTHER'] as const).map((r) => ({ value: r, label: t(`pr2.reason.${r}` as StringKey) }))}
            selected={p.removeReason ? [p.removeReason] : []}
            onChange={(next) => p.onReasonChange((next[0] as RemovalReason | undefined) ?? null)}
          />
          {p.removeFailed ? <ErrorNote testID="allergy-remove-failed" body={saveErrorText('s04.allergyRemoveFailed')} /> : null}
          <Button testID="allergy-remove-confirm" label={p.removing ? t('pr2.removing') : t('pr2.removeConfirm')} variant="danger" fullWidth onPress={p.onConfirmRemove} disabled={p.removing} />
          <Button testID="allergy-remove-cancel" label={t('common.cancel')} variant="secondary" fullWidth onPress={p.onCancelRemove} />
        </View>
      </BottomSheet>

      <BottomSheet visible={p.scheduledNotice !== null} onClose={p.onCloseNotice} title={t('pr2.scheduled.title', { name: p.scheduledNotice?.name ?? '' })} testID="allergy-scheduled-notice">
        <View style={styles.stack}>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('pr2.scheduled.body')}
          </Text>
          <Button testID="allergy-scheduled-view" label={t('pr2.scheduled.view')} variant="primary" fullWidth onPress={p.onViewScheduled} />
          <Button testID="allergy-scheduled-ok" label={t('pr2.scheduled.ok')} variant="secondary" fullWidth onPress={p.onCloseNotice} />
        </View>
      </BottomSheet>
    </>
  );
}

function Body(p: AllergyDetailViewProps & { detail: AllergyDetail }) {
  const { color: c } = useTheme();
  const canWrite = useCanWrite();
  const d = p.detail;
  const chips = chipWords(d);
  const reactions = newestFirst(reactionsOf(d));
  const legacy = reactions.length === 0 ? [d.reaction?.trim(), d.severity ? t(`s04.severity.${d.severity === 'NOT_SURE' ? 'notSure' : d.severity.toLowerCase()}` as StringKey) : null].filter(Boolean).join(' · ') : '';
  const history = historyLines(d.history ?? []);
  const medicines = d.medicines ?? [];
  return (
    <>
      <View style={styles.chips} testID="allergy-detail-chips" accessible accessibilityLabel={t('pr2.spokenChips', { certainty: chips.certainty, kind: chips.kind })}>
        <Pill testID="allergy-detail-certainty" label={chips.certainty} />
        <Pill testID="allergy-detail-kind" label={chips.kind} />
        {d.category ? <Pill testID="allergy-detail-type" label={t(`pr2.type.${d.category}` as StringKey)} quiet /> : null}
      </View>

      {!canWrite ? <ViewOnlyNote /> : null}
      {canWrite && !howSureAnswered(d) ? (
        <GlassCard testID="allergy-detail-howsure" style={styles.stack}>
          <Text variant="body" style={{ color: c.text.primary }}>
            {t('pr2.detail.howSurePrompt')}
          </Text>
          <Button testID="allergy-detail-howsure-add" label={t('pr2.detail.howSureAction')} variant="secondary" fullWidth onPress={p.onEdit} />
        </GlassCard>
      ) : null}

      <View style={styles.stack}>
        <SectionLabel>{t('pr2.detail.reactions')}</SectionLabel>
        {reactions.length > 0 ? (
          <RowGroup testID="allergy-detail-reactions">
            {reactions.map((r) => (
              <Pressable
                key={r.id}
                testID={`allergy-reaction-${r.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${reactionHead(r)}, ${reactionWhenDone(r)}`}
                disabled={!canWrite}
                onPress={() => p.onEditReaction(r)}
                style={styles.reactionRow}
              >
                <View style={styles.flex}>
                  <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                    {reactionHead(r)}
                  </Text>
                  <Text variant="caption" style={{ color: c.text.secondary }}>
                    {reactionWhenDone(r)}
                  </Text>
                </View>
                <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
              </Pressable>
            ))}
          </RowGroup>
        ) : (
          <Text variant="body" style={{ color: c.text.secondary }} testID="allergy-detail-noreactions">
            {legacy ? t('pr2.detail.legacyReaction', { text: legacy }) : t('pr2.detail.noReactions')}
          </Text>
        )}
        {canWrite ? <Button testID="allergy-detail-addreaction" label={t('pr2.detail.addReaction')} variant="secondary" fullWidth onPress={p.onAddReaction} /> : null}
      </View>

      {d.notes?.trim() ? (
        <View style={styles.stack}>
          <SectionLabel>{t('pr2.detail.notes')}</SectionLabel>
          <Text variant="body" style={{ color: c.text.primary }} testID="allergy-detail-notes">
            {d.notes.trim()}
          </Text>
        </View>
      ) : null}

      <View style={styles.stack}>
        <SectionLabel>{t('pr2.detail.medicines')}</SectionLabel>
        {medicines.length > 0 ? (
          <RowGroup testID="allergy-detail-medicines">
            {medicines.map((m) => {
              const status = medicineStatusWord(m.status);
              const line = status ? t('pr2.detail.medicineRow', { status }) : t('med.flag.reaction');
              return (
                <Pressable key={m.courseId} testID={`allergy-medicine-${m.courseId}`} accessibilityRole="button" accessibilityLabel={`${m.nameAsWritten}, ${line}`} onPress={() => p.onOpenMedicine(m.courseId)} style={styles.reactionRow}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                      {m.nameAsWritten}
                    </Text>
                    <View style={styles.flagRow}>
                      <Icon name="warning-outline" size="sm" color={c.dose.notConfirmed.fg} />
                      <Text variant="caption" style={{ color: c.text.secondary }}>
                        {line}
                      </Text>
                    </View>
                  </View>
                  <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
                </Pressable>
              );
            })}
          </RowGroup>
        ) : (
          <Text variant="body" style={{ color: c.text.secondary }} testID="allergy-detail-nomedicines">
            {t('pr2.detail.noMedicines')}
          </Text>
        )}
      </View>

      <View style={styles.stack} testID="allergy-detail-history">
        <SectionLabel>{t('pr2.detail.source')}</SectionLabel>
        <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="allergy-detail-source">
          {d.source === 'DOCUMENT' ? (d.editedFromDocument ? t('pr2.fromDocumentEdited') : t('pr2.fromDocument')) : t('pr2.detail.sourceYou')}
        </Text>
        {d.source === 'DOCUMENT' && d.sourceRecordId ? (
          <LinkButton testID="allergy-detail-source-open" label={t('pr2.detail.sourceOpen')} onPress={() => p.onOpenSource(d.sourceRecordId as string)} />
        ) : null}
        {history.map((line, i) => (
          <Text key={i} variant="caption" style={{ color: c.text.secondary }}>
            {line}
          </Text>
        ))}
      </View>

      {canWrite ? <View style={styles.stack}>
        <Button testID="allergy-detail-edit" label={t('pr2.detail.edit')} variant="secondary" fullWidth onPress={p.onEdit} />
        <LinkButton testID="allergy-detail-remove" label={t('pr2.remove')} tone="danger" onPress={p.onRemove} />
      </View> : null}
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  flagRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  reactionRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingVertical: space.sm },
});
