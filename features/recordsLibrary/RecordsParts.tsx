// Shared parts of the Records library screens (R-DOC-01, R-DOC-02), on the v4 theme.
import { useCrampedRow } from '../../design/useFontScale';
import { STACK_AT_FONT_SCALE, useFontScale } from '../../design/useFontScale';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { glassFill } from '../../design/components/Glass/GlassCard';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space, darkCardHighlight } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { HealthRecord } from '../../services/records/health-records-service';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
import { recordTitle, recordTypeIcon, rowA11y, rowLine2 } from './recordsModel';
import { recordStatus, recordStatusWords, rowAction, rowActionLabel, showsReadingMarker, type RecordStatusView } from '../reading/readingModel';

const STATUS_ICON: Record<RecordStatusView['kind'], IconName> = {
  reading: 'time-outline',
  notRead: 'time-outline',
  unverified: 'ellipse-outline',
  partial: 'contrast-outline',
  verified: 'checkmark-circle',
};

/**
 * A document's status (ST-01 §3): an icon and the words, never colour alone. Verified is green,
 * Partially Verified amber, everything else grey-blue. The server's status is shown as it is.
 */
export function RecordStatusChip({ view, testID, suffix, words: shown }: { view: RecordStatusView; testID?: string; /** Said instead of the status word. */ words?: string; /** "Not checked yet", after an Unverified word (R-DOC-01 §4). */ suffix?: string }) {
  const { color: c } = useTheme();
  const tone = view.kind === 'verified' ? c.dose.taken : view.kind === 'partial' ? c.dose.notConfirmed : c.dose.upcoming;
  const words = shown ?? recordStatusWords(view);
  const label = suffix ? `${words} · ${suffix}` : words;
  return (
    <View style={[styles.chip, { backgroundColor: tone.bg }]} testID={testID} accessible accessibilityLabel={label}>
      <Icon name={STATUS_ICON[view.kind]} size="sm" color={tone.fg} />
      <Text variant="chip" style={[styles.chipText, { color: tone.fg }]}>
        {label}
      </Text>
    </View>
  );
}

/** A row marker beside the status (ST-01 §3): Reading…, Restricted record, Not saved yet. */
export function MarkerChip({ icon, label, testID }: { icon: IconName; label: string; testID?: string }) {
  const { color: c } = useTheme();
  const tone = c.dose.upcoming;
  return (
    <View style={[styles.chip, { backgroundColor: tone.bg }]} testID={testID} accessible accessibilityLabel={label}>
      <Icon name={icon} size="sm" color={tone.fg} />
      <Text variant="chip" style={[styles.chipText, { color: tone.fg }]}>
        {label}
      </Text>
    </View>
  );
}

export function TypeTile({ icon, medicine = false }: { icon: IconName; medicine?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.bg.tintBlue }]}>
      {medicine ? <MedicineIcon form="tablet" size="md" color={c.action.blue} /> : <Icon name={icon} size="md" color={c.action.blue} />}
    </View>
  );
}

/**
 * R-DOC-01 row (§4): the type's icon, the title ("Prescription · Dr. Rao"), the document's own date and
 * pages, the status chip, and a small Verify Record / Continue Verification pill at the right on a pending
 * row. The whole row opens the record. No chevron, as on the board.
 */
export function RecordRow({
  record,
  onOpen,
  onContinue,
  shortStatus = false,
  testID,
}: {
  /** Records home (T4-28): an unverified record says only "Not checked yet", so the chip stays on one line. */
  shortStatus?: boolean;
  record: HealthRecord;
  onOpen: (record: HealthRecord) => void;
  /** Continue Verification / Verify Record: opens the reading flow on this record. */
  onContinue?: (record: HealthRecord) => void;
  testID?: string;
}) {
  const { color: c } = useTheme();
  const id = testID ?? `doc-row-${record.id}`;
  const status = recordStatus(record);
  // A restricted row has date and status word only (R-DOC-01 §5): no action on it.
  const action = record.isRestricted ? null : rowAction(record);
  const chipView = status;
  const unchecked = status.kind === 'unverified' && record.saved;
  // T4-23: at large text the action goes under the words instead of squeezing them.
  const stacked = useFontScale() >= STACK_AT_FONT_SCALE;
  return (
    <View style={[styles.rowWrap, stacked && styles.rowWrapStacked]}>
      <Pressable
        testID={id}
        accessibilityRole="button"
        accessibilityLabel={rowA11y(record)}
        onPress={() => onOpen(record)}
        style={({ pressed }) => [styles.row, stacked && styles.rowStacked, pressed && styles.dim]}
      >
        <TypeTile icon={recordTypeIcon(record)} />
        <View style={styles.words}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID={`${id}-title`}>
            {recordTitle(record)}
          </Text>
          <Text variant="caption" tabular style={{ color: c.text.secondary }} testID={`${id}-detail`}>
            {rowLine2(record)}
            {record.checkedBy && !record.checkedBy.isYou ? ` · ${t('fam.checkedBy', { name: record.checkedBy.name })}` : record.addedBy && !record.addedBy.isYou ? ` · ${t('fam.addedBy', { name: record.addedBy.name })}` : ''}
          </Text>
          <View style={styles.statusLine}>
            <RecordStatusChip view={chipView} testID={`${id}-status`} suffix={unchecked && !shortStatus ? t('rstatus.unverifiedNote') : undefined} words={unchecked && shortStatus ? t('rstatus.unverifiedNote') : undefined} />
            {showsReadingMarker(record) ? <MarkerChip testID={`${id}-reading`} icon="time-outline" label={t('rstatus.reading')} /> : null}
            {!record.saved && record.typeConfirmed ? <MarkerChip testID={`${id}-unsaved`} icon="document-attach-outline" label={t('rstatus.notSaved')} /> : null}
          </View>
        </View>
      </Pressable>
      {action && onContinue ? (
        <Pressable
          testID={`${id}-continue`}
          accessibilityRole="button"
          accessibilityLabel={rowActionLabel(action)}
          onPress={() => onContinue(record)}
          hitSlop={8}
          style={({ pressed }) => [styles.pill, stacked && styles.pillStacked, { backgroundColor: c.bg.tintBlue }, pressed && styles.dim]}
        >
          <Text variant="chip" align="center" style={{ color: c.text.link }}>
            {rowActionLabel(action)}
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

/** One row of a RowsCard drawn on its own, for a virtualised list: the card's fill and edges, rounded at its two ends. */
export function RowSegment({ children, first, last }: { children: React.ReactNode; first: boolean; last: boolean }) {
  const { name, color: c } = useTheme();
  const edge = name === 'light' ? c.bg.glassHairline : c.bg.glassEdge;
  return (
    <View
      style={[
        styles.segment,
        { backgroundColor: glassFill(Platform.OS, c), borderColor: edge },
        first && [styles.segmentFirst, name === 'dark' ? { borderTopColor: darkCardHighlight } : null],
        last && styles.segmentLast,
        !first && [styles.divided, { borderTopColor: c.bg.divider }],
        Platform.OS === 'web' ? ({ backdropFilter: 'blur(22px)' } as object) : null,
      ]}
    >
      {children}
    </View>
  );
}

export function ScreenHeader({
  title,
  onBack,
  actions,
  large = false,
  center = false,
  titleIcon,
}: {
  title: string;
  onBack?: () => void;
  actions?: React.ReactNode;
  large?: boolean;
  /** R-DOC-02 §3.1: the title sits in the middle, after a small type icon. */
  center?: boolean;
  titleIcon?: IconName;
}) {
  const { color: c } = useTheme();
  // Large or narrow: the title wraps in full and the actions go under it, so nothing is cut (T10-06).
  const cramped = useCrampedRow();
  return (
    <View style={[styles.header, cramped && styles.headerWraps]}>
      {onBack ? <HeaderIcon testID="records-back" icon="chevron-back" label={t('common.back')} onPress={onBack} /> : null}
      <View style={[styles.titleWrap, center && styles.titleCenter]}>
        {titleIcon ? (
          <View style={[styles.titleIcon, { backgroundColor: c.bg.tintBlue }]}>
            <Icon name={titleIcon} size="sm" color={c.action.blue} />
          </View>
        ) : null}
        <Text variant={large ? 'display' : center ? 'title3' : 'title2'} numberOfLines={cramped ? undefined : center ? 1 : 2} accessibilityRole="header" style={[styles.headerTitle, { color: c.text.primary }]}>
          {title}
        </Text>
      </View>
      {center && !actions ? <View style={styles.circleSpacer} /> : cramped && actions ? <View style={styles.headerActionsBelow}>{actions}</View> : actions}
    </View>
  );
}

export function HeaderIcon({ icon, label, onPress, testID, badge, onViewer = false }: { icon: IconName; label: string; onPress: () => void; testID?: string; badge?: number; /** Drawn on the viewer's dark backdrop (bg.viewer). */ onViewer?: boolean }) {
  const { color: c } = useTheme();
  if (!onViewer) {
    return (
      <GlassCircleButton testID={testID} icon={icon} accessibilityLabel={label} onPress={onPress}>
        {badge ? (
          <View style={[styles.badge, { backgroundColor: c.action.blueFill }]}>
            <Text variant="chip" tabular style={{ color: c.text.inverse }}>
              {badge}
            </Text>
          </View>
        ) : null}
      </GlassCircleButton>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.2)' }, pressed && styles.dim]}
    >
      <Icon name={icon} size="md" color={c.text.onViewer} />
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
      style={({ pressed }) => [styles.addPill, shadow.button ?? null, { backgroundColor: c.action.blueFill }, pressed && styles.dim]}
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
  segment: { borderLeftWidth: StyleSheet.hairlineWidth * 2, borderRightWidth: StyleSheet.hairlineWidth * 2 },
  segmentFirst: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
  segmentLast: { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card },
  flex: { flex: 1 },
  statusLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, marginTop: space.xxs },
  // Large text: the words wrap inside the chip, so it keeps a soft corner rather than a full pill.
  chip: { flexDirection: 'row', alignItems: 'center', gap: space.xxs, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: 14, maxWidth: '100%' },
  chipText: { flexShrink: 1 },
  tile: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  rowWrap: { flexDirection: 'row', alignItems: 'center', paddingRight: space.md },
  row: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingLeft: space.md, paddingRight: space.sm, paddingVertical: space.md },
  pill: { maxWidth: 112, minHeight: 32, justifyContent: 'center', paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.full },
  rowWrapStacked: { flexDirection: 'column', alignItems: 'stretch' },
  // Not `flex: 0`: on web that is a zero-height row and the rows drew over each other.
  rowStacked: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  pillStacked: { alignSelf: 'flex-start', marginLeft: space.md, marginBottom: space.md, maxWidth: '100%' },
  titleWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  titleCenter: { justifyContent: 'center' },
  titleIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  circleSpacer: { width: 44 },
  words: { flex: 1, gap: 2 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth * 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingTop: space.sm },
  headerTitle: { flexShrink: 1 },
  headerWraps: { flexWrap: 'wrap' },
  headerActionsBelow: { width: '100%', flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: space.sm },
  iconButton: { width: size.touchMin, height: size.touchMin, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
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
