// Shared parts of the Records library screens (R-00, R-DOC-01, R-DOC-02), on the v4 theme.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { DocumentRow } from '../../services/records/records-types';
import { pendingAction, rowA11y, rowDetail, rowIcon, rowTitle, statusView, type StatusTone } from './recordsModel';

function useStatusColors(tone: StatusTone) {
  const { color: c } = useTheme();
  if (tone === 'verified') return c.dose.taken;
  if (tone === 'partial') return c.dose.notConfirmed;
  return c.dose.upcoming;
}

/** Icon and word, never colour alone (RX-VER-08). */
export function StatusChip({ row, testID }: { row: Pick<DocumentRow, 'status' | 'checkedCount' | 'totalCount' | 'restricted'>; testID?: string }) {
  const s = statusView(row);
  const tone = useStatusColors(s.tone);
  return (
    <View style={styles.statusLine} testID={testID}>
      <View style={[styles.chip, { backgroundColor: tone.bg }]}>
        <Icon name={s.icon} size="sm" color={tone.fg} />
        <Text variant="chip" style={{ color: tone.fg }}>
          {s.label}
        </Text>
      </View>
      {s.detail ? <StatusDetail text={s.detail} /> : null}
    </View>
  );
}

function StatusDetail({ text }: { text: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="caption" tabular style={{ color: c.text.secondary }}>
      {text}
    </Text>
  );
}

export function TypeTile({ icon }: { icon: IconName }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.bg.tintBlue }]}>
      <Icon name={icon} size="md" color={c.action.blue} />
    </View>
  );
}

/** R-DOC-01 §4 row: one canonical document; the whole row opens R-DOC-02. */
export function DocumentRowView({
  row,
  onOpen,
  onAction,
  testID,
}: {
  row: DocumentRow;
  onOpen: (row: DocumentRow) => void;
  /** Verify / Continue pill; absent until S-RX-03 exists (Phase 9). */
  onAction?: (row: DocumentRow) => void;
  testID?: string;
}) {
  const { color: c } = useTheme();
  const action = onAction ? pendingAction(row.status) : null;
  const id = testID ?? `doc-row-${row.id}`;
  return (
    <View style={styles.rowWrap}>
      <Pressable
        testID={id}
        accessibilityRole="button"
        accessibilityLabel={rowA11y(row)}
        onPress={() => onOpen(row)}
        style={({ pressed }) => [styles.row, pressed && styles.dim]}
      >
        <TypeTile icon={rowIcon(row)} />
        <View style={styles.words}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {rowTitle(row)}
          </Text>
          <Text variant="caption" tabular style={{ color: c.text.secondary }}>
            {rowDetail(row)}
          </Text>
          <StatusChip row={row} testID={`${id}-status`} />
          {row.marker && !row.restricted ? (
            <Text variant="caption" style={{ color: c.text.tertiary }} testID={`${id}-marker`}>
              {t(`records.marker.${row.marker}`)}
            </Text>
          ) : null}
        </View>
        <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
      </Pressable>
      {action ? (
        <Pressable
          testID={`${id}-action`}
          accessibilityRole="button"
          accessibilityLabel={action === 'verify' ? t('records.verify') : t('records.continue')}
          onPress={() => onAction?.(row)}
          style={({ pressed }) => [styles.pill, { backgroundColor: c.bg.tintBlue }, pressed && styles.dim]}
        >
          <Text variant="chip" style={{ color: c.text.link }}>
            {action === 'verify' ? t('records.verify') : t('records.continue')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Rows in one glass card, with hairlines between them. */
export function RowsCard({ children, testID }: { children: React.ReactNode; testID?: string }) {
  const { color: c } = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <GlassCard padding={0} testID={testID}>
      {items.map((child, i) => (
        <View key={i} style={i > 0 ? [styles.divided, { borderTopColor: c.bg.divider }] : undefined}>
          {child}
        </View>
      ))}
    </GlassCard>
  );
}

export function ScreenHeader({
  title,
  onBack,
  actions,
  large = false,
}: {
  title: string;
  onBack?: () => void;
  actions?: React.ReactNode;
  large?: boolean;
}) {
  const { color: c } = useTheme();
  return (
    <View style={styles.header}>
      {onBack ? <HeaderIcon testID="records-back" icon="chevron-back" label={t('common.back')} onPress={onBack} /> : null}
      <Text variant={large ? 'display' : 'title2'} accessibilityRole="header" style={[styles.headerTitle, { color: c.text.primary }]}>
        {title}
      </Text>
      {actions}
    </View>
  );
}

export function HeaderIcon({ icon, label, onPress, testID, badge }: { icon: IconName; label: string; onPress: () => void; testID?: string; badge?: number }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: c.bg.glass, borderColor: c.bg.glassEdge }, pressed && styles.dim]}
    >
      <Icon name={icon} size="md" color={c.text.primary} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: c.action.blue }]}>
          <Text variant="chip" tabular style={{ color: c.text.inverse }}>
            {badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** "+ Add Record", floating above the tab bar (R-00 §3.4, R-DOC-01 §3.6). */
export function AddRecordPill({ onPress }: { onPress: () => void }) {
  const { color: c, shadow } = useTheme();
  return (
    <Pressable
      testID="records-add"
      accessibilityRole="button"
      accessibilityLabel={t('records.addRecord')}
      onPress={onPress}
      style={({ pressed }) => [styles.addPill, shadow.button ?? null, { backgroundColor: c.action.blue }, pressed && styles.dim]}
    >
      <Icon name="add" size="md" color={c.text.inverse} />
      <Text variant="bodyStrong" style={{ color: c.text.inverse }}>
        {t('records.addRecord')}
      </Text>
    </Pressable>
  );
}

/** A plain note line in a glass card: empty states, offline and sync notes. */
export function NoteCard({
  icon,
  title,
  body,
  action,
  testID,
}: {
  icon?: IconName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void; testID?: string };
  testID?: string;
}) {
  const { color: c } = useTheme();
  return (
    <GlassCard testID={testID} style={styles.note}>
      {icon ? <Icon name={icon} size="md" color={c.text.secondary} /> : null}
      <Text variant="body" style={{ color: c.text.primary }}>
        {title}
      </Text>
      {body ? (
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {body}
        </Text>
      ) : null}
      {action ? (
        <Pressable
          testID={action.testID}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          style={({ pressed }) => [styles.noteAction, { backgroundColor: c.bg.tintBlue }, pressed && styles.dim]}
        >
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </GlassCard>
  );
}

export function OfflineLine({ text, testID }: { text: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={[styles.offline, { backgroundColor: c.bg.tintBlue }]}>
      <Icon name="cloud-offline-outline" size="sm" color={c.text.link} />
      <Text variant="caption" style={[styles.flex, { color: c.text.primary }]}>
        {text}
      </Text>
    </View>
  );
}

export const recordsStyles = StyleSheet.create({
  page: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: 180, gap: space.lg },
  section: { gap: space.sm },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  statusLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.xxs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xxs, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.full },
  tile: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  rowWrap: { paddingBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.xs },
  words: { flex: 1, gap: 2 },
  pill: {
    alignSelf: 'flex-start',
    marginLeft: space.md + 40 + space.md,
    marginBottom: space.sm,
    minHeight: size.touchMin,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.full,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth * 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingTop: space.sm },
  headerTitle: { flex: 1 },
  iconButton: { width: size.touchMin, height: size.touchMin, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  addPill: {
    position: 'absolute',
    right: space.lg,
    bottom: 112,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: size.touchMin,
    paddingHorizontal: space.xl,
    borderRadius: radius.full,
  },
  note: { gap: space.sm, alignItems: 'flex-start' },
  noteAction: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.lg, borderRadius: radius.full, marginTop: space.xs },
  offline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.input },
  dim: { opacity: 0.7 },
});
