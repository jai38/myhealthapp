// 3C Check what we read: the body of the screen for one document type, picked from a registry
// keyed by DocumentType. Prescription keeps its review from T2; every other type has its own
// (typeViews.tsx), driven by the per-type table in typeRegistry.ts (S-RX-03 v1.1 to v1.8).
// The shell around it (CheckScreen) does not change.
import React from 'react';
import { View } from 'react-native';
import { Text } from '../../design/components/Foundations/Text';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import type { DocumentType, Reading } from '../../services/records/reading-types';
import { InlineNote } from './ReadingParts';
import { AddRow, DetailsCard, ItemCard, SectionNote, parts as styles } from './checkParts';
import { TypedCheck } from './typeViews';
import { activeItems, isUnresolved, sectionView } from './readingModel';
import { DETAILS_FIELDS, groupsFor, type GroupDef } from './typeRegistry';

export interface CheckViewProps {
  type: DocumentType;
  reading: Reading;
  record: HealthRecordDetail;
  /** Continue Verification: only what is outstanding, unless showAll (RX-VER-05, RX-VER-13). */
  verify: boolean;
  showAll: boolean;
  /** A group action (Confirm Details, a section decision) is running. */
  busy: boolean;
  onOpenItem: (id: string) => void;
  onConfirmGroup: (group: string) => void;
  /** Add an item we missed. A lab result is added under its own heading (`section`). */
  onAdd: (group: GroupDef, opts?: { section?: string }) => void;
  onDecide: (group: string, decision: 'none' | 'unable', kind?: string) => void;
  /** Confirm Text, Confirm Total: one clear item without opening its sheet. */
  onQuickConfirm: (id: string) => void;
  onQuickUnable: (id: string) => void;
  /** The item a quick action is running on. */
  itemBusy: string | null;
}

export type CheckView = React.ComponentType<CheckViewProps>;

/** The per-type reviews: Prescription's own, and one table-driven review for each other type. */
export const CHECK_VIEWS: Record<DocumentType, CheckView> = {
  prescription: PrescriptionCheck,
  laboratory_report: TypedCheck,
  imaging_report: TypedCheck,
  consultation: TypedCheck,
  hospitalization: TypedCheck,
  vaccination: TypedCheck,
  medical_bill: TypedCheck,
  genetic_report: TypedCheck,
  other_document: TypedCheck,
};

export function checkViewFor(type: DocumentType): CheckView {
  return CHECK_VIEWS[type];
}

export function PrescriptionCheck(p: CheckViewProps) {
  const { color: c } = useTheme();
  const everything = !p.verify || p.showAll;
  const details = activeItems(p.reading).find((i) => i.group === 'details');
  const showDetails = details && (everything || isUnresolved(details.state));
  const groups = groupsFor(p.type);
  const outstandingAnywhere = activeItems(p.reading).some((i) => isUnresolved(i.state)) || groups.some((g) => g.required && ['unreadable', 'unable', 'removedAll', 'empty', 'none'].includes(sectionView(p.reading, g.group).kind));

  return (
    <View style={styles.stack} testID="check-prescription">
      {showDetails ? (
        <DetailsCard item={details} defs={DETAILS_FIELDS.prescription} busy={p.busy} onOpen={() => p.onOpenItem(details.id)} onConfirm={() => p.onConfirmGroup('details')} />
      ) : null}
      {groups.map((g) => {
        const all = activeItems(p.reading).filter((i) => i.group === g.group);
        const items = everything ? all : all.filter((i) => isUnresolved(i.state));
        const view = sectionView(p.reading, g.group);
        // In Continue Verification a settled group stays out of the way.
        const sectionOpen = g.required && view.kind !== 'items' && view.kind !== 'noneConfirmed';
        if (!everything && items.length === 0 && !sectionOpen) return null;
        return (
          <View key={g.group} style={styles.group} testID={`group-${g.group}`}>
            <View style={styles.groupHead}>
              <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
                {t(g.titleKey)}
              </Text>
              {all.length > 0 ? (
                <Text variant="caption" style={{ color: c.text.secondary }} testID={`group-${g.group}-count`}>
                  {t('reading.group.found', { count: all.length })}
                </Text>
              ) : null}
            </View>
            {items.map((i) => (
              <ItemCard key={i.id} item={i} onOpen={() => p.onOpenItem(i.id)} />
            ))}
            {everything || sectionOpen ? <SectionNote group={g} required={!!g.required} view={view} busy={p.busy} onDecide={p.onDecide} onAdd={() => p.onAdd(g)} /> : null}
            {everything && view.kind !== 'unreadable' && view.kind !== 'unable' && !(g.required && view.kind !== 'items' && view.kind !== 'noneConfirmed') ? <AddRow testID={`group-${g.group}-add`} onPress={() => p.onAdd(g)} /> : null}
          </View>
        );
      })}
      {!everything && !outstandingAnywhere ? <InlineNote testID="check-all-done" icon="checkmark-circle-outline" text={t('reading.check.allDone')} /> : null}
    </View>
  );
}
