// R-CON-01 Screen A, the list (Plan v2 Phase 9 T7). A view: the container in Conditions.tsx owns the
// data. "Check what your doctors wrote" is a card with a count and Review, shown only when something
// waits; it opens Screen C. Current rows sort by name, Not sure rows sit with Current, Past collapses
// over 3, Removed is collapsed at the bottom with Restore. Nothing here diagnoses, explains or ranks.
import { saveErrorText } from '../../services/api/save-error';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ViewOnlyNote } from '../family/ViewOnlyGate';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ConditionList, ConditionRow, RemovedRow } from '../../services/conditions/conditions-types';
import { InfoNote } from '../signin/SigninParts';
import { AddBar, DetailLayout, LoadFailed, LoadingBlock, RowGroup, SectionLabel, StaleNote } from '../profile/ProfileParts';
import { Pill, PrivateMark } from './ConditionParts';
import { PAST_COLLAPSE_AFTER, certaintyWord, removedLine, rowLine, spokenRow } from './conditionsModel';

export interface ConditionsListViewProps {
  /** null until the first load finishes. */
  list: ConditionList | null;
  failed: boolean;
  offline: boolean;
  onRetry: () => void;
  onBack: () => void;
  onAdd: () => void;
  onAddRecord: () => void;
  onOpen: (row: ConditionRow) => void;
  /** The "N to review" card opens Screen C (T8). */
  onReview: () => void;
  pastOpen: boolean;
  onTogglePast: () => void;
  removedOpen: boolean;
  onToggleRemoved: () => void;
  onRestore: (id: string) => void;
  restoringId: string | null;
  restoreFailedId: string | null;
}

export function ConditionsListView(p: ConditionsListViewProps) {
  const { color: c } = useTheme();
  const list = p.list;
  const canWrite = useCanWrite();
  const stale = p.failed && list !== null;
  const empty = list !== null && list.current.length === 0 && list.past.length === 0;
  const pastCollapsed = list !== null && list.past.length > PAST_COLLAPSE_AFTER;
  return (
    <DetailLayout
      testID="con-list"
      title={t('con.title')}
      lead={t('con.subtitle')}
      onBack={p.onBack}
      action={
        !canWrite ? undefined : <Pressable testID="con-add" accessibilityRole="button" accessibilityLabel={t('con.form.addTitle')} onPress={p.onAdd} style={styles.addTop} hitSlop={8}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('con.add')}
          </Text>
        </Pressable>
      }
    >
      {p.offline && list ? <InfoNote testID="con-offline" body={t('con.offline')} /> : null}
      {stale && !p.offline ? <StaleNote onRetry={p.onRetry} /> : null}
      {!canWrite ? <ViewOnlyNote /> : null}

      {list === null ? (
        p.failed ? (
          <LoadFailed onRetry={p.onRetry} />
        ) : (
          <LoadingBlock testID="con-loading" />
        )
      ) : (
        <>
          {canWrite && list.toReview > 0 ? <FoundCard count={list.toReview} onReview={p.onReview} /> : null}

          {empty ? (
            <GlassCard testID="con-empty" style={styles.stack}>
              <Text variant="title3" style={{ color: c.text.primary }}>
                {t('con.empty.title')}
              </Text>
              <Text variant="body" style={{ color: c.text.secondary }}>
                {t('con.empty.body')}
              </Text>
              {canWrite ? <Button testID="con-empty-add" label={t('con.empty.addCondition')} variant="primary" fullWidth onPress={p.onAdd} /> : null}
              {canWrite ? <Button testID="con-empty-add-record" label={t('con.empty.addRecord')} variant="secondary" fullWidth onPress={p.onAddRecord} /> : null}
            </GlassCard>
          ) : null}

          {list.current.length > 0 ? (
            <View style={styles.stack} testID="con-current">
              <SectionLabel>{t('con.section.current')}</SectionLabel>
              <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
                {t('con.section.currentHelp')}
              </Text>
              <RowGroup>
                {list.current.map((row) => (
                  <ConditionRowView key={row.id} row={row} onPress={() => p.onOpen(row)} />
                ))}
              </RowGroup>
            </View>
          ) : null}

          {list.past.length > 0 ? (
            <View style={styles.stack} testID="con-past">
              {pastCollapsed ? (
                <ToggleHead testID="con-past-toggle" title={t('con.section.past', { count: list.past.length })} open={p.pastOpen} onPress={p.onTogglePast} />
              ) : (
                <SectionLabel>{t('con.section.past', { count: list.past.length })}</SectionLabel>
              )}
              <Text variant="caption" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
                {t('con.section.pastHelp')}
              </Text>
              {!pastCollapsed || p.pastOpen ? (
                <RowGroup testID="con-past-list">
                  {list.past.map((row) => (
                    <ConditionRowView key={row.id} row={row} onPress={() => p.onOpen(row)} />
                  ))}
                </RowGroup>
              ) : null}
            </View>
          ) : null}

          {canWrite && !empty ? <AddBar testID="con-add-bar" label={t('con.form.addTitle')} onPress={p.onAdd} /> : null}

          {list.removed.length > 0 ? (
            <View style={styles.stack} testID="con-removed">
              <ToggleHead testID="con-removed-toggle" title={t('con.section.removed', { count: list.removed.length })} open={p.removedOpen} onPress={p.onToggleRemoved} />
              {p.removedOpen ? (
                <RowGroup testID="con-removed-list">
                  {list.removed.map((r) => (
                    <RemovedRowView key={r.id} row={r} busy={p.restoringId === r.id} disabled={p.restoringId !== null} failed={p.restoreFailedId === r.id} onRestore={() => p.onRestore(r.id)} />
                  ))}
                </RowGroup>
              ) : null}
            </View>
          ) : null}

          <Text variant="caption" style={{ color: c.text.tertiary }} testID="con-footnote">
            {t('con.footnote')}
          </Text>
        </>
      )}
    </DetailLayout>
  );
}

/** "Check what your doctors wrote", "Your records mention 3 things. Choose what to keep." and Review. The whole card opens the suggestions. */
export function FoundCard({ count, onReview }: { count: number; onReview: () => void }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID="con-found" accessibilityRole="button" accessibilityLabel={t('con.foundA11y', { count })} onPress={onReview}>
      <GlassCard style={styles.found}>
        <View style={styles.foundText}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="con-found-title">
            {t('con.found.title')}
          </Text>
          <Text variant="callout" style={{ color: c.text.secondary }} testID="con-found-count">
            {t('con.found.count', { count })}
          </Text>
        </View>
        <View testID="con-found-review" style={[styles.reviewPill, { backgroundColor: c.bg.tintBlue }]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('con.found.review')}
          </Text>
        </View>
      </GlassCard>
    </Pressable>
  );
}

function ToggleHead({ title, open, onPress, testID }: { title: string; open: boolean; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${title}, ${t(open ? 'con.hide' : 'con.show')}`}
      onPress={onPress}
      style={styles.toggleHead}
    >
      <Text variant="overline" accessibilityRole="header" style={{ color: c.text.secondary }}>
        {title}
      </Text>
      <Text variant="bodyStrong" style={{ color: c.text.link }}>
        {t(open ? 'con.hide' : 'con.show')}
      </Text>
    </Pressable>
  );
}

export function ConditionRowView({ row, onPress }: { row: ConditionRow; onPress: () => void }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={`con-row-${row.id}`} accessibilityRole="button" accessibilityLabel={spokenRow(row)} onPress={onPress} style={styles.row}>
      <View style={styles.rowText}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`con-row-${row.id}-title`}>
          {row.nameAsTyped}
        </Text>
        <View style={styles.chips}>
          <Pill testID={`con-row-${row.id}-certainty`} label={certaintyWord(row.certainty)} amber={row.certainty === 'SUSPECTED'} />
          {row.isPrivate ? <PrivateMark testID={`con-row-${row.id}-private`} /> : null}
        </View>
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`con-row-${row.id}-line`}>
          {rowLine(row)}
        </Text>
      </View>
      <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
    </Pressable>
  );
}

function RemovedRowView({ row, onRestore, busy, disabled, failed }: { row: RemovedRow; onRestore: () => void; busy: boolean; disabled: boolean; failed: boolean }) {
  const { color: c } = useTheme();
  const canWrite = useCanWrite();
  return (
    <View style={styles.removedRow} testID={`con-removed-${row.id}`}>
      <View style={styles.rowText}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {row.nameAsTyped}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {removedLine(row)}
        </Text>
        {failed ? (
          <Text variant="caption" accessibilityRole="alert" style={{ color: c.text.error }} testID={`con-restore-failed-${row.id}`}>
            {saveErrorText('con.restoreFailed')}
          </Text>
        ) : null}
      </View>
      {canWrite ? <Button testID={`con-restore-${row.id}`} label={busy ? t('con.restoring') : t('con.restore')} variant="secondary" onPress={onRestore} disabled={disabled} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  addTop: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: space.xs },
  found: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  foundText: { flex: 1 },
  reviewPill: { paddingHorizontal: space.md, minHeight: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  toggleHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44, paddingHorizontal: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
  rowText: { flex: 1, gap: space.xxs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs },
  removedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg },
});
