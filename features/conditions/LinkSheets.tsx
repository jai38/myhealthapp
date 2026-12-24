// The sheets on a condition's detail (Plan v2 Phase 9 T8): Link a Record, Link a Medicine, and Merge
// with another condition. Views only: useDetailLinking runs them. Plain words; a link is information
// only and Ayoreni never suggests which medicine treats what (CON-OD-4).
import { saveErrorText } from '../../services/api/save-error';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ErrorNote } from '../signin/SigninParts';
import { LoadingBlock, RowGroup } from '../profile/ProfileParts';
import { CERTAINTIES, certaintyWord, rowLine } from './conditionsModel';
import type { DetailLinking, PickerView } from './useDetailLinking';
import { keepLabel, pickRecordLine, type PickCourse, type PickRecord } from './suggestionsModel';

function Picker<T extends { id: string }>({
  testID,
  title,
  help,
  emptyBody,
  loadFailedBody,
  view,
  onClose,
  onRetry,
  onPick,
  row,
}: {
  testID: string;
  title: string;
  help: string;
  emptyBody: string;
  loadFailedBody: string;
  view: PickerView<T>;
  onClose: () => void;
  onRetry: () => void;
  onPick: (id: string) => void;
  row: (item: T) => { title: string; line: string | null };
}) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={view.open} onClose={onClose} title={title} testID={testID}>
      <View style={styles.stack}>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {help}
        </Text>
        {view.load === 'loading' ? (
          <LoadingBlock testID={`${testID}-loading`} />
        ) : view.load === 'failed' ? (
          <View style={styles.stack}>
            <ErrorNote testID={`${testID}-loadfailed`} body={loadFailedBody} />
            <Button testID={`${testID}-retry`} label={t('common.retry')} variant="secondary" fullWidth onPress={onRetry} />
          </View>
        ) : view.items.length === 0 ? (
          <Text variant="body" style={{ color: c.text.secondary }} testID={`${testID}-empty`}>
            {emptyBody}
          </Text>
        ) : (
          <RowGroup testID={`${testID}-list`}>
            {view.items.map((item) => {
              const r = row(item);
              return (
                <Pressable
                  key={item.id}
                  testID={`${testID}-${item.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={t('con.link.openRow', { title: r.title })}
                  accessibilityState={{ disabled: view.workingId !== null }}
                  disabled={view.workingId !== null}
                  onPress={() => onPick(item.id)}
                  style={styles.row}
                >
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                      {view.workingId === item.id ? t('con.link.working') : r.title}
                    </Text>
                    {r.line ? (
                      <Text variant="caption" style={{ color: c.text.secondary }}>
                        {r.line}
                      </Text>
                    ) : null}
                  </View>
                  <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
                </Pressable>
              );
            })}
          </RowGroup>
        )}
        {view.failed ? <ErrorNote testID={`${testID}-failed`} body={saveErrorText('con.link.failed')} /> : null}
        <Button testID={`${testID}-cancel`} label={t('common.cancel')} variant="secondary" fullWidth onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

export function LinkSheets({ l }: { l: DetailLinking }) {
  const { color: c } = useTheme();
  const m = l.merge;
  return (
    <>
      <Picker<PickRecord>
        testID="con-link-record"
        title={t('con.link.recordTitle')}
        help={t('con.link.recordHelp')}
        emptyBody={t('con.link.recordEmpty')}
        loadFailedBody={t('con.link.recordFailed')}
        view={l.records}
        onClose={l.onCloseRecords}
        onRetry={l.onRetryRecords}
        onPick={l.onPickRecord}
        row={(r) => ({ title: r.title.trim() || t('con.restrictedRecord'), line: pickRecordLine(r) || null })}
      />
      <Picker<PickCourse>
        testID="con-link-medicine"
        title={t('con.link.medicineTitle')}
        help={t('con.link.medicineHelp')}
        emptyBody={t('con.link.medicineEmpty')}
        loadFailedBody={t('con.link.medicineFailed')}
        view={l.courses}
        onClose={l.onCloseCourses}
        onRetry={l.onRetryCourses}
        onPick={l.onPickCourse}
        row={(m2) => ({ title: m2.nameAsWritten, line: null })}
      />

      <BottomSheet visible={m.step === 'pick'} onClose={l.onCloseMerge} title={t('con.merge.pickTitle', { from: m.fromName })} testID="con-merge-pick">
        <View style={styles.stack}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('con.merge.pickHelp')}
          </Text>
          {m.candidates.length === 0 ? (
            <Text variant="body" style={{ color: c.text.secondary }} testID="con-merge-pick-empty">
              {t('con.merge.pickEmpty')}
            </Text>
          ) : (
            <RowGroup testID="con-merge-pick-list">
              {m.candidates.map((cand) => (
                <Pressable key={cand.id} testID={`con-merge-pick-${cand.id}`} accessibilityRole="button" accessibilityLabel={cand.nameAsTyped} onPress={() => l.onChooseInto(cand)} style={styles.row}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                      {cand.nameAsTyped}
                    </Text>
                    <Text variant="caption" style={{ color: c.text.secondary }}>
                      {[certaintyWord(cand.certainty), rowLine(cand)].join(' · ')}
                    </Text>
                  </View>
                  <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
                </Pressable>
              ))}
            </RowGroup>
          )}
          <Button testID="con-merge-pick-cancel" label={t('common.cancel')} variant="secondary" fullWidth onPress={l.onCloseMerge} />
        </View>
      </BottomSheet>

      <BottomSheet visible={m.step === 'confirm'} onClose={l.onCloseMerge} title={t('con.merge.title', { from: m.fromName, into: m.into?.nameAsTyped ?? '' })} testID="con-merge-confirm">
        <View style={styles.stack}>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('con.merge.body')}
          </Text>
          {m.needChoice ? (
            <View style={styles.stack} testID="con-merge-choice">
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {t('con.merge.certaintyQuestion')}
              </Text>
              <ChipGroup
                testID="con-merge-choice-chips"
                options={CERTAINTIES.map((x) => ({ value: x, label: certaintyWord(x) }))}
                selected={m.choice ? [m.choice] : []}
                onChange={(next) => {
                  const picked = CERTAINTIES.find((x) => x === next[0]);
                  if (picked) l.onChoice(picked);
                }}
              />
              {m.choice ? (
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {keepLabel(m.choice)}
                </Text>
              ) : null}
            </View>
          ) : null}
          {m.failed ? <ErrorNote testID="con-merge-failed" body={saveErrorText('con.merge.failed')} /> : null}
          <Button
            testID="con-merge-confirm-button"
            label={m.working ? t('con.merge.merging') : t('con.merge.confirm')}
            variant="primary"
            fullWidth
            onPress={l.onConfirmMerge}
            disabled={m.working || (m.needChoice && m.choice === null)}
          />
          <Button testID="con-merge-back" label={t('common.back')} variant="secondary" fullWidth onPress={l.onBackToPick} disabled={m.working} />
          <Button testID="con-merge-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={l.onCloseMerge} disabled={m.working} />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingVertical: space.sm },
});
