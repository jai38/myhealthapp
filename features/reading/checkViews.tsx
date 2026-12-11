// 3C Check what we read: the body of the screen for one document type, picked from a registry
// keyed by DocumentType. T2 gives Prescription its full review (groups, item cards, no-medicines
// states) and every other type the basic details (S-RX-03 §7). Phase 5 T3 replaces one entry per
// type; the shell around it (CheckScreen) does not change.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { HealthRecordDetail } from '../../services/records/health-records-service';
import type { DocumentType, Reading, ReadingItem } from '../../services/records/reading-types';
import { InlineNote, ItemChip } from './ReadingParts';
import {
  activeItems,
  formatDocumentDate,
  isUnresolved,
  itemChip,
  itemSubtitle,
  itemTitle,
  sectionView,
  valueOf,
  fieldOf,
} from './readingModel';
import { DETAILS_FIELDS, groupsFor, type FieldDef, type GroupDef } from './typeRegistry';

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
  onAdd: (group: GroupDef) => void;
  onDecide: (group: string, decision: 'none' | 'unable') => void;
  onEditTitle: () => void;
}

export type CheckView = React.ComponentType<CheckViewProps>;

/** The per-type reviews. A type with no entry gets the basic details. */
export const CHECK_VIEWS: Partial<Record<DocumentType, CheckView>> = {
  prescription: PrescriptionCheck,
};

export function checkViewFor(type: DocumentType): CheckView {
  return CHECK_VIEWS[type] ?? BasicDetailsCheck;
}

// ---- Document details: one card, one Confirm Details ---------------------------------------------------

export function DetailsCard({ item, defs, busy, onOpen, onConfirm, testID = 'check-details' }: { item: ReadingItem; defs: FieldDef[]; busy: boolean; onOpen: () => void; onConfirm: () => void; testID?: string }) {
  const { color: c } = useTheme();
  const chip = itemChip(item);
  const open = isUnresolved(item.state);
  return (
    <GlassCard testID={testID} style={styles.card}>
      <View style={styles.cardHead}>
        <Text variant="title3" accessibilityRole="header" style={[styles.flex, { color: c.text.primary }]}>
          {t('reading.group.details')}
        </Text>
        <ItemChip kind={chip} testID={`${testID}-chip`} />
      </View>
      {defs.map((d) => {
        const field = fieldOf(item, d.key);
        const raw = valueOf(item, d.key);
        const shown = d.date ? formatDocumentDate(raw) ?? raw : raw;
        const unclear = !!field?.unclear;
        const empty = shown === null;
        return (
          <Pressable
            key={d.key}
            testID={`${testID}-${d.key}`}
            accessibilityRole="button"
            accessibilityLabel={`${t(d.labelKey)}. ${shown ?? (d.date ? t('reading.details.noDate') : t('reading.details.notFound'))}${unclear ? `. ${t('reading.details.unclear')}` : ''}`}
            onPress={onOpen}
            style={({ pressed }) => [styles.detailRow, pressed && styles.dim]}
          >
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t(d.labelKey)}
            </Text>
            <Text variant="body" style={{ color: empty ? c.text.tertiary : c.text.primary }} testID={`${testID}-${d.key}-value`}>
              {shown ?? (unclear ? '—' : d.date ? t('reading.details.noDate') : t('reading.details.notFound'))}
            </Text>
            {unclear ? (
              <View style={styles.unclearLine}>
                <Icon name="alert-circle-outline" size="sm" color={c.dose.notConfirmed.fg} />
                <Text variant="caption" style={{ color: c.dose.notConfirmed.fg }} testID={`${testID}-${d.key}-unclear`}>
                  {t('reading.details.unclear')}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
      {open ? <Button testID={`${testID}-confirm`} label={t('reading.confirmDetails')} loading={busy} fullWidth onPress={onConfirm} /> : null}
    </GlassCard>
  );
}

// ---- Prescription ----------------------------------------------------------------------------------------

function ItemCard({ item, onOpen }: { item: ReadingItem; onOpen: () => void }) {
  const { color: c } = useTheme();
  const chip = itemChip(item);
  const title = itemTitle(item);
  const subtitle = itemSubtitle(item);
  return (
    <Pressable
      testID={`item-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={t('reading.item.a11y', { title, status: t(`reading.chip.${chip}` as StringKey) })}
      onPress={onOpen}
      style={({ pressed }) => pressed && styles.dim}
    >
      <GlassCard style={styles.itemCard}>
        <View style={styles.cardHead}>
          <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]} testID={`item-${item.id}-title`}>
            {title}
          </Text>
          <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
        </View>
        {subtitle ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID={`item-${item.id}-subtitle`}>
            {subtitle}
          </Text>
        ) : null}
        <View style={styles.cardFoot}>
          <ItemChip kind={chip} testID={`item-${item.id}-chip`} />
          {item.sourcePage ? (
            <Text variant="caption" tabular style={{ color: c.text.secondary }}>
              {t('reading.item.page', { page: item.sourcePage })}
            </Text>
          ) : null}
        </View>
      </GlassCard>
    </Pressable>
  );
}

function SectionNote({ group, required, p }: { group: GroupDef; required: boolean; p: CheckViewProps }) {
  const { color: c } = useTheme();
  const view = sectionView(p.reading, group.group);
  if (view.kind === 'items') return null;
  const addLabel = required ? t('reading.meds.addByHand') : t('reading.add');

  if (!required) {
    if (view.kind === 'none') return <InlineNote testID={`group-${group.group}-none`} text={t('reading.section.none')} />;
    if (view.kind === 'unreadable') return <InlineNote testID={`group-${group.group}-unreadable`} text={t('reading.section.unreadable')} />;
    return null;
  }

  // The medicines section (RX-MAT-17): "No medicines" only when the document clearly has none.
  if (view.kind === 'none' || view.kind === 'noneConfirmed') {
    return (
      <GlassCard testID="meds-none" style={styles.card}>
        <View style={styles.cardHead}>
          <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
            {t('reading.meds.none')}
          </Text>
          {view.kind === 'noneConfirmed' ? <ItemChip kind="confirmed" testID="meds-none-chip" /> : null}
        </View>
        {view.kind === 'none' ? <Button testID="meds-none-right" label={t('reading.meds.thatsRight')} loading={p.busy} fullWidth onPress={() => p.onDecide(group.group, 'none')} /> : null}
        <Button testID="meds-none-add" label={t('reading.meds.thereAre')} variant="secondary" disabled={p.busy} fullWidth onPress={() => p.onAdd(group)} />
      </GlassCard>
    );
  }
  const unable = view.kind === 'unable';
  return (
    <GlassCard testID={unable ? 'meds-unable' : 'meds-unreadable'} style={styles.card}>
      <View style={styles.cardHead}>
        <Icon name="alert-circle-outline" size="md" color={c.dose.notConfirmed.fg} />
        <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
          {unable ? t('reading.meds.unable') : view.kind === 'removedAll' ? t('reading.meds.removedAll') : t('reading.meds.unreadable')}
        </Text>
      </View>
      {!unable && view.kind !== 'removedAll' ? (
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('reading.meds.unreadableBody')}
        </Text>
      ) : null}
      {!unable ? <Button testID="meds-unable-btn" label={t('reading.meds.unableBtn')} variant="secondary" loading={p.busy} fullWidth onPress={() => p.onDecide(group.group, 'unable')} /> : null}
      <Button testID="meds-add-by-hand" label={addLabel} variant={unable ? 'secondary' : 'text'} disabled={p.busy} fullWidth onPress={() => p.onAdd(group)} />
    </GlassCard>
  );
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
            {everything || sectionOpen ? <SectionNote group={g} required={!!g.required} p={p} /> : null}
            {everything && !(g.required && view.kind !== 'items' && view.kind !== 'noneConfirmed') ? (
              <Pressable testID={`group-${g.group}-add`} accessibilityRole="button" accessibilityLabel={t('reading.add')} onPress={() => p.onAdd(g)} style={({ pressed }) => [styles.addRow, pressed && styles.dim]}>
                <Icon name="add-circle-outline" size="md" color={c.text.link} />
                <Text variant="bodyStrong" style={{ color: c.text.link }}>
                  {t('reading.add')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
      {!everything && !outstandingAnywhere ? <InlineNote testID="check-all-done" icon="checkmark-circle-outline" text={t('reading.check.allDone')} /> : null}
    </View>
  );
}

// ---- Every other type: the basic details (S-RX-03 §7) -------------------------------------------------

export function BasicDetailsCheck(p: CheckViewProps) {
  const { color: c } = useTheme();
  const details = activeItems(p.reading).find((i) => i.group === 'details');
  const everything = !p.verify || p.showAll;
  const showDetails = details && (everything || isUnresolved(details.state));
  return (
    <View style={styles.stack} testID="check-basic">
      {p.type === 'genetic_report' ? (
        <GlassCard testID="check-genetic-note" style={styles.noteCard}>
          <Icon name="lock-closed-outline" size="md" color={c.text.secondary} />
          <Text variant="callout" style={[styles.flex, { color: c.text.primary }]}>
            {t('reading.genetic.note')}
          </Text>
        </GlassCard>
      ) : null}
      {p.type === 'medical_bill' ? <InlineNote testID="check-bill-note" text={t('reading.check.billNote')} /> : null}
      {everything ? (
        <Pressable
          testID="check-title"
          accessibilityRole="button"
          accessibilityLabel={`${t('reading.check.title.label')}. ${p.record.title}. ${t('reading.check.titleEdit')}`}
          onPress={p.onEditTitle}
          style={({ pressed }) => pressed && styles.dim}
        >
          <GlassCard style={styles.cardHead}>
            <View style={styles.flex}>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('reading.check.title.label')}
              </Text>
              <Text variant="body" style={{ color: c.text.primary }} testID="check-title-value">
                {p.record.title}
              </Text>
            </View>
            <Icon name="create-outline" size="md" color={c.text.secondary} />
          </GlassCard>
        </Pressable>
      ) : null}
      {showDetails ? (
        <DetailsCard item={details} defs={DETAILS_FIELDS[p.type]} busy={p.busy} onOpen={() => p.onOpenItem(details.id)} onConfirm={() => p.onConfirmGroup('details')} />
      ) : null}
      {!everything && !showDetails ? <InlineNote testID="check-all-done" icon="checkmark-circle-outline" text={t('reading.check.allDone')} /> : null}
      <InlineNote testID="check-basic-note" text={t('reading.check.basicNote')} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: space.lg },
  group: { gap: space.sm },
  groupHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  card: { gap: space.md },
  noteCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  itemCard: { gap: space.xs },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, marginTop: space.xs },
  detailRow: { gap: 2, minHeight: 44, justifyContent: 'center' },
  unclearLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, paddingHorizontal: space.xs, borderRadius: radius.input },
  dim: { opacity: 0.7 },
});
