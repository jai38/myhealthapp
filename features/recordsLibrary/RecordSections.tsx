// The sections of R-DOC-02 Record detail (D5): status card, What you checked, Medicines from this record, Linked
// records, Copies and history, About this record, and the restricted record's minimal view. Views only; the
// container owns the data. Nothing here names a record in a log (rule 8).
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { ReminderLine, type FinishReminderApi } from '../notifications/FinishReminder';
import { RecordStatusChip, RowsCard, TypeTile } from './RecordsParts';
import { trackingText, type CheckedGroup, type CheckedRow, type DetailRow, type HistoryEvent, type MedicineLine, type Mark } from './recordDetailModel';
import type { RecordStatusView } from '../reading/readingModel';

// ---- Status card -----------------------------------------------------------------------------------

export function StatusCard({
  view,
  detail,
  actionLabel,
  onAction,
  reminder,
  showRemind,
  actionBusy,
  secondary,
  error,
}: {
  view: RecordStatusView;
  detail: string;
  actionLabel: string | null;
  onAction?: () => void;
  reminder?: FinishReminderApi;
  /** Remind Me appears on a pending record only (§3.3). */
  showRemind: boolean;
  actionBusy?: boolean;
  /** A second way on, under the main button. */
  secondary?: { label: string; onPress: () => void };
  error?: string | null;
}) {
  const { color: c } = useTheme();
  return (
    <GlassCard testID="rec02-status" style={styles.status}>
      {/* The count is in the line under the chip ("3 of 4 checked"), so the chip is the word alone. */}
      <RecordStatusChip testID="rec02-status-chip" view={view.kind === 'partial' ? { kind: 'partial' } : view} />
      <Text variant="callout" style={{ color: c.text.secondary }} testID="rec02-status-detail">
        {detail}
      </Text>
      {actionLabel && onAction ? (
        <View style={styles.actions}>
          <View style={styles.primary}>
            <Button testID="rec02-continue" label={actionLabel} onPress={onAction} disabled={actionBusy} fullWidth />
          </View>
          {showRemind && reminder && !reminder.at ? (
            <Pressable testID="rec02-remind" accessibilityRole="button" accessibilityLabel={t('rec02.remindMe')} onPress={reminder.openSheet} style={[styles.remind, { backgroundColor: c.bg.tintBlue }]}>
              <Text variant="bodyStrong" style={{ color: c.text.link }}>
                {t('rec02.remindMe')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {secondary ? (
        <View style={styles.actions}>
          <View style={styles.primary}>
            <Button testID="rec02-add-details" label={secondary.label} variant="secondary" onPress={secondary.onPress} fullWidth />
          </View>
        </View>
      ) : null}
      {error ? (
        <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-read-error">
          {error}
        </Text>
      ) : null}
      {showRemind && reminder ? <ReminderLine reminder={reminder} testID="rec02-reminder" /> : null}
    </GlassCard>
  );
}

// ---- What you checked ------------------------------------------------------------------------------

export function SectionTitle({ title, sub, testID }: { title: string; sub?: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.sectionTitle}>
      <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }} testID={testID}>
        {title}
      </Text>
      {sub ? (
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export function MarkBadge({ mark }: { mark: Mark }) {
  const { color: c } = useTheme();
  if (mark === 'unable') {
    return (
      <View style={[styles.unable, { backgroundColor: c.dose.upcoming.bg }]} accessible accessibilityLabel={t('rec02.item.unable')}>
        <Text variant="chip" style={{ color: c.dose.upcoming.fg }}>
          {t('rec02.item.unable')}
        </Text>
      </View>
    );
  }
  const done = mark === 'confirmed';
  return (
    <View
      style={[styles.mark, { backgroundColor: done ? c.dose.taken.bg : c.dose.upcoming.bg }]}
      accessible
      accessibilityLabel={done ? t('rec02.item.confirmed') : t('rec02.item.notChecked')}
    >
      <Icon name={done ? 'checkmark' : 'ellipse-outline'} size="sm" color={done ? c.dose.taken.fg : c.dose.upcoming.fg} />
    </View>
  );
}

function CheckedItem({ row, onPress }: { row: CheckedRow; onPress?: () => void }) {
  const { color: c } = useTheme();
  const sub = [row.subtitle, row.changed ? t('rec02.item.changed', { date: row.changed }) : null].filter(Boolean).join(' · ');
  const content = (
    <>
      <TypeTile icon={row.icon} medicine={row.medicine} />
      <View style={styles.words}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {row.title}
        </Text>
        {sub ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {sub}
          </Text>
        ) : null}
      </View>
      <MarkBadge mark={row.mark} />
    </>
  );
  return onPress ? (
    <Pressable testID={`rec02-item-${row.id}`} accessibilityRole="button" accessibilityLabel={`${row.title}. ${sub}`} onPress={onPress} style={styles.item}>
      {content}
    </Pressable>
  ) : (
    <View testID={`rec02-item-${row.id}`} style={styles.item} accessible accessibilityLabel={`${row.title}. ${sub}`}>
      {content}
    </View>
  );
}

export function WhatYouChecked({ groups, subtitle, disclaimer, onOpenUnresolved }: { groups: CheckedGroup[]; subtitle: string; disclaimer: string | null; onOpenUnresolved?: () => void }) {
  const { color: c } = useTheme();
  const part = (keep: (row: CheckedRow) => boolean) => groups.map((g) => ({ ...g, rows: g.rows.filter(keep) })).filter((g) => g.rows.length > 0);
  const checked = part((r) => r.mark === 'confirmed');
  const open = part((r) => r.mark !== 'confirmed');
  const list = (shown: CheckedGroup[], prefix: string) =>
    shown.map((g) => (
      <View key={g.group} style={styles.group} testID={`${prefix}-group-${g.group}`}>
        {groups.length > 1 && g.group !== 'details' ? (
          <Text variant="caption" style={{ color: c.text.secondary }} accessibilityRole="header">
            {g.title}
          </Text>
        ) : null}
        <RowsCard>
          {g.rows.map((row) => (
            <CheckedItem key={row.id} row={row} onPress={row.mark !== 'confirmed' ? onOpenUnresolved : undefined} />
          ))}
        </RowsCard>
      </View>
    ));
  return (
    <View style={styles.section} testID="rec02-checked">
      {checked.length > 0 ? <SectionTitle title={t('rec02.checked.title')} sub={subtitle} /> : null}
      {disclaimer ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="rec02-disclaimer">
          {disclaimer}
        </Text>
      ) : null}
      {list(checked, 'rec02')}
      {open.length > 0 ? (
        <View style={styles.section} testID="rec02-to-check">
          <SectionTitle title={t('rec02.toCheck.title')} sub={t('rec02.toCheck.sub')} />
          {list(open, 'rec02-open')}
        </View>
      ) : null}
    </View>
  );
}

// ---- Medicines from this record --------------------------------------------------------------------

export function MedicinesSection({
  lines,
  affected,
  onReviewAffected,
  onOpenMedicine,
  onSetUp,
}: {
  lines: MedicineLine[];
  affected: MedicineLine | null;
  onReviewAffected?: () => void;
  onOpenMedicine?: (line: MedicineLine) => void;
  onSetUp?: () => void;
}) {
  const { color: c } = useTheme();
  if (lines.length === 0) return null;
  return (
    <View style={styles.section} testID="rec02-medicines">
      <SectionTitle title={t('rec02.meds.title')} />
      {affected ? (
        <View style={[styles.banner, { backgroundColor: c.dose.notConfirmed.bg }]} testID="rec02-affected">
          <View style={styles.bannerHead}>
            <Icon name="warning-outline" size="sm" color={c.dose.notConfirmed.fg} />
            <Text variant="bodyStrong" style={[styles.flex, { color: c.dose.notConfirmed.fg }]}>
              {t('rec02.meds.affected', { name: affected.name })}
            </Text>
          </View>
          <Text variant="caption" style={{ color: c.text.primary }}>
            {t('rec02.meds.affectedBody')}
          </Text>
          {onReviewAffected ? (
            <Pressable testID="rec02-review-medicine" accessibilityRole="button" accessibilityLabel={t('rec02.meds.review')} onPress={onReviewAffected} style={[styles.bannerButton, { backgroundColor: c.bg.surface }]}>
              <Text variant="chip" style={{ color: c.text.link }}>
                {t('rec02.meds.review')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <RowsCard>
        {lines.map((line) => (
          <Pressable
            key={line.id}
            testID={`rec02-med-${line.id}`}
            accessibilityRole="button"
            accessibilityLabel={line.tracking ? `${line.name}. ${trackingText(line)}` : line.name}
            onPress={onOpenMedicine ? () => onOpenMedicine(line) : undefined}
            style={styles.medRow}
          >
            <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
              {line.name}
            </Text>
            {line.tracking ? (
              <Text variant="chip" testID={`rec02-med-${line.id}-word`} style={{ color: line.tracking === 'tracking' && line.note?.tone !== 'status' ? c.dose.taken.fg : c.text.secondary }}>
                {trackingText(line)}
              </Text>
            ) : null}
            {onOpenMedicine ? <Icon name="chevron-forward" size="sm" color={c.text.tertiary} /> : null}
          </Pressable>
        ))}
      </RowsCard>
      {onSetUp ? <Button testID="rec02-review-medicines" label={t('rec02.meds.setUp')} variant="secondary" onPress={onSetUp} /> : null}
    </View>
  );
}

// ---- Linked records --------------------------------------------------------------------------------

export interface LinkedRecordRow {
  id: string;
  title: string;
  meta: string;
}

export function LinkedSection({ rows, onOpen }: { rows: LinkedRecordRow[]; onOpen: (id: string) => void }) {
  const { color: c } = useTheme();
  if (rows.length === 0) return null;
  return (
    <View style={styles.section} testID="rec02-linked">
      <SectionTitle title={t('rec02.linked.title')} />
      <RowsCard>
        {rows.map((row) => (
          <Pressable key={row.id} testID={`rec02-linked-${row.id}`} accessibilityRole="button" accessibilityLabel={`${row.title}. ${row.meta}`} onPress={() => onOpen(row.id)} style={styles.medRow}>
            <View style={styles.flex}>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {row.title}
              </Text>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {row.meta}
              </Text>
            </View>
            <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
          </Pressable>
        ))}
      </RowsCard>
    </View>
  );
}

// ---- Copies and history ----------------------------------------------------------------------------

export function Collapsible({ title, children, testID, initiallyOpen = false, openLabel, closeLabel }: { title: string; children: React.ReactNode; testID: string; initiallyOpen?: boolean; openLabel?: string; closeLabel?: string }) {
  const { color: c } = useTheme();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.section} testID={testID}>
      <Pressable
        testID={`${testID}-toggle`}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? (closeLabel ?? title) : (openLabel ?? title)}
        onPress={() => setOpen((o) => !o)}
        style={styles.toggle}
      >
        <Text variant="title3" accessibilityRole="header" style={[styles.flex, { color: c.text.primary }]}>
          {title}
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="md" color={c.text.tertiary} />
      </Pressable>
      {open ? children : null}
    </View>
  );
}

export function CopiesAndHistory({ events, earlierCopy, onOpenEarlier }: { events: HistoryEvent[]; earlierCopy: boolean; onOpenEarlier?: () => void }) {
  const { color: c } = useTheme();
  if (events.length === 0 && !earlierCopy) return null;
  return (
    <View style={styles.section}>
      {earlierCopy && onOpenEarlier ? (
        <Pressable testID="rec02-earlier-copy" accessibilityRole="button" accessibilityLabel={t('rec02.history.earlier', { count: 1 })} onPress={onOpenEarlier} style={[styles.earlier, { backgroundColor: c.bg.glass, borderColor: c.bg.glassEdge }]}>
          <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
            {t('rec02.history.earlier', { count: 1 })}
          </Text>
          <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
        </Pressable>
      ) : null}
      {events.length > 0 ? (
        <Collapsible title={t('rec02.history.title')} testID="rec02-history" openLabel={t('rec02.history.show')} closeLabel={t('rec02.history.hide')}>
          <RowsCard>
            {events.map((e) => (
              <View key={e.id} style={styles.event} testID={`rec02-event-${e.id}`}>
                <Text variant="body" style={{ color: c.text.primary }}>
                  {e.text}
                </Text>
              </View>
            ))}
          </RowsCard>
        </Collapsible>
      ) : null}
    </View>
  );
}

// ---- Restricted record, after authentication (§9) --------------------------------------------------

export function RestrictedView({ rows, onViewOriginal, events }: { rows: DetailRow[]; onViewOriginal: () => void; events: HistoryEvent[] }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.sectionLoose} testID="rec02-restricted">
      <View style={[styles.note, { backgroundColor: c.bg.tintBlue }]}>
        <Icon name="lock-closed-outline" size="md" color={c.action.blue} />
        <Text variant="callout" style={[styles.flex, { color: c.text.primary }]}>
          {t('rec02.restricted.note')}
        </Text>
      </View>
      <GlassCard style={styles.status} testID="rec02-restricted-status">
        <RecordStatusChip view={{ kind: 'verified' }} />
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('rec02.status.verifiedNoDate')}
        </Text>
      </GlassCard>
      {rows.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle title={t('rec02.restricted.details')} />
          <RowsCard testID="rec02-restricted-rows">
            {rows.map((r) => (
              <View key={r.label} style={styles.kv}>
                <Text variant="callout" style={{ color: c.text.secondary }}>
                  {r.label}
                </Text>
                <Text variant="bodyStrong" align="right" style={[styles.flex, { color: c.text.primary }]}>
                  {r.value}
                </Text>
              </View>
            ))}
          </RowsCard>
        </View>
      ) : null}
      <Button testID="rec02-view-original" label={t('rec02.restricted.viewOriginal')} variant="secondary" fullWidth onPress={onViewOriginal} />
      <CopiesAndHistory events={events} earlierCopy={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  status: { gap: space.sm, alignItems: 'flex-start' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'stretch' },
  primary: { flex: 1 },
  remind: { minHeight: size.touchMin, paddingHorizontal: space.sm, flexShrink: 0, justifyContent: 'center', borderRadius: radius.full },
  section: { gap: space.sm },
  sectionLoose: { gap: space.lg },
  sectionTitle: { gap: 2 },
  group: { gap: space.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.md, paddingVertical: space.sm },
  words: { flex: 1, minWidth: 0, gap: 2 },
  mark: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  unable: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.full },
  medRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingHorizontal: space.md, paddingVertical: space.sm },
  banner: { gap: space.xs, padding: space.md, borderRadius: radius.input },
  bannerHead: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  bannerButton: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.full, marginTop: space.xs },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin },
  earlier: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.md, borderRadius: radius.input, borderWidth: 1 },
  event: { paddingHorizontal: space.md, paddingVertical: space.md },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, padding: space.md, borderRadius: radius.input },
  kv: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: 44, paddingHorizontal: space.md, paddingVertical: space.sm },
});
