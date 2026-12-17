// Shared parts of the medicine screens (M01 to M04), on the v4 theme. Views only: no data, no clock.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { MedicineIcon } from '../../design/components/Foundations/MedicineIcon';
import { Text } from '../../design/components/Foundations/Text';
import { StatusPill } from '../../design/components/Trust/StatusPill';
import { courseStatusDisplay, whenNeededDisplay } from '../../design/status';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Course } from '../../services/medicines/medicine-types';
import { useHeaderTopInset } from '../shell/ScreenHeader';

export const partStyles = StyleSheet.create({
  page: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxxl, gap: space.lg },
  fill: { flex: 1 },
  dim: { opacity: 0.7 },
});

/** Back button and a title: the header of M02, M03 and M04. */
export function PageHeader({
  title,
  onBack,
  actions,
  testID,
}: {
  title: string;
  onBack: () => void;
  actions?: React.ReactNode;
  testID?: string;
}) {
  const { color: c } = useTheme();
  const top = useHeaderTopInset();
  return (
    <View style={[styles.header, { paddingTop: top + space.sm }]} testID={testID}>
      <RoundButton testID="med-back" icon="chevron-back" label={t('med.detail.back')} onPress={onBack} />
      <Text variant="title2" accessibilityRole="header" style={[styles.headerTitle, { color: c.text.primary }]} numberOfLines={2}>
        {title}
      </Text>
      {actions}
    </View>
  );
}

export function RoundButton({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.round, { backgroundColor: c.bg.glass, borderColor: c.bg.glassEdge }, pressed && partStyles.dim]}
    >
      <Icon name={icon} size="md" color={c.text.primary} />
    </Pressable>
  );
}

/** A line of caption text with an icon: a label or flag under a name. */
export function IconTag({ icon, label, fg, bg, testID }: { icon: IconName; label: string; fg: string; bg: string; testID?: string }) {
  return (
    <View style={[styles.tag, { backgroundColor: bg }]} testID={testID} accessible accessibilityLabel={label}>
      <Icon name={icon} size="sm" color={fg} />
      <Text variant="chip" style={{ color: fg, flexShrink: 1 }}>
        {label}
      </Text>
    </View>
  );
}

/** Labels and flags under a name (ST-01 §2): When needed, Supplement, Added by you, Reaction on record. */
export function CourseTags({ course, testID }: { course: Pick<Course, 'whenNeeded' | 'kind' | 'source' | 'reactionOnRecord'>; testID?: string }) {
  const { color: c } = useTheme();
  const neutral = c.dose.upcoming;
  return (
    <View style={styles.tags} testID={testID}>
      {course.reactionOnRecord ? (
        <IconTag testID={testID && `${testID}-reaction`} icon="warning-outline" label={t("med.flag.reaction")} fg={c.dose.notConfirmed.fg} bg={c.dose.notConfirmed.bg} />
      ) : null}
      {course.whenNeeded ? <StatusPill testID={testID && `${testID}-whenNeeded`} display={whenNeededDisplay()} /> : null}
      {course.kind === 'supplement' ? (
        <IconTag testID={testID && `${testID}-supplement`} icon="medkit-outline" label={t('dose.supplement')} fg={c.supplement.fg} bg={c.supplement.bg} />
      ) : null}
      {course.source === 'ADDED_BY_YOU' || course.source === 'RECORDED' ? (
        <IconTag testID={testID && `${testID}-added`} icon="person-outline" label={t('med.addedByYou')} fg={neutral.fg} bg={neutral.bg} />
      ) : null}
    </View>
  );
}

/** One medicine row on the list: icon chip, name, strength · form, a detail line, tags. The whole row opens M02. No Taken, Skip or Stop here (M01 §9). */
export function CourseRow({
  course,
  detailLine,
  extra,
  onPress,
  testID,
}: {
  course: Course;
  /** "Next: 8:00 PM", "Paused since 23 Nov", "Stopped 23 Nov" ... */
  detailLine?: string | null;
  extra?: string | null;
  onPress: () => void;
  testID?: string;
}) {
  const { color: c } = useTheme();
  const supplement = course.kind === 'supplement';
  const meta = [course.strength, course.form].filter((x): x is string => !!x).join(' · ');
  const a11y = t('med.row.open', { name: course.nameAsWritten, detail: [meta, detailLine, extra].filter(Boolean).join(', ') });
  return (
    <Pressable
      testID={testID ?? `med-row-${course.id}`}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && partStyles.dim]}
    >
      <View style={[styles.iconChip, { backgroundColor: supplement ? c.bg.tintTeal : c.bg.tintBlue }]}>
        <MedicineIcon form={supplement ? 'liquid' : 'tablet'} size="md" color={supplement ? c.text.teal : c.action.blue} />
      </View>
      <View style={styles.words}>
        <Text variant="title3" style={{ color: c.text.primary }} testID={`${testID ?? `med-row-${course.id}`}-name`}>
          {course.nameAsWritten}
        </Text>
        {meta ? (
          <Text variant="callout" tabular style={{ color: c.text.secondary }}>
            {meta}
          </Text>
        ) : null}
        {detailLine ? (
          <Text variant="callout" tabular style={{ color: c.text.secondary }} testID={`${testID ?? `med-row-${course.id}`}-line`}>
            {detailLine}
          </Text>
        ) : null}
        {extra ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {extra}
          </Text>
        ) : null}
        <CourseTags course={course} />
      </View>
      <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
    </Pressable>
  );
}

/** Rows in one glass card with hairlines between them. */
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

/** A plain note in a glass card: empty, offline and error lines. */
export function NoteCard({
  icon,
  title,
  body,
  action,
  tone = 'plain',
  testID,
}: {
  icon?: IconName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void; testID?: string };
  tone?: 'plain' | 'caution';
  testID?: string;
}) {
  const { color: c } = useTheme();
  const fg = tone === 'caution' ? c.dose.notConfirmed.fg : c.text.primary;
  return (
    <GlassCard testID={testID} style={[styles.note, tone === 'caution' ? { backgroundColor: c.dose.notConfirmed.bg } : null]}>
      {icon ? <Icon name={icon} size="md" color={tone === 'caution' ? c.dose.notConfirmed.fg : c.text.secondary} /> : null}
      <Text variant="bodyStrong" style={{ color: fg }}>
        {title}
      </Text>
      {body ? (
        <Text variant="callout" style={{ color: tone === 'caution' ? c.dose.notConfirmed.fg : c.text.secondary }}>
          {body}
        </Text>
      ) : null}
      {action ? (
        <Pressable
          testID={action.testID}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          style={({ pressed }) => [styles.noteAction, { backgroundColor: c.bg.tintBlue }, pressed && partStyles.dim]}
        >
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </GlassCard>
  );
}

/** A tappable text row: Manage actions, sheet rows. */
export function ActionRow({
  label,
  onPress,
  destructive = false,
  icon,
  disabled = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  icon?: IconName;
  disabled?: boolean;
  testID?: string;
}) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && partStyles.dim]}
    >
      {icon ? <Icon name={icon} size="md" color={destructive ? c.text.error : c.text.link} /> : null}
      <Text variant="bodyStrong" style={{ color: destructive ? c.text.error : c.text.link, flex: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SectionTitle({ children, testID }: { children: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }} testID={testID}>
      {children}
    </Text>
  );
}

export function StatusChip({ status, testID }: { status: Course['status']; testID?: string }) {
  return <StatusPill display={courseStatusDisplay(status)} testID={testID} />;
}

export function LabelRow({ label, value, testID }: { label: string; value: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.labelRow} testID={testID}>
      <Text variant="callout" style={{ color: c.text.secondary, flexShrink: 0 }}>
        {label}
      </Text>
      <Text variant="callout" tabular style={{ color: c.text.primary, flex: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  headerTitle: { flex: 1 },
  round: { width: size.touchMin, height: size.touchMin, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.xs, paddingHorizontal: space.sm + space.xxs, paddingVertical: space.xs, borderRadius: radius.full, maxWidth: '100%' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.lg, minHeight: 68 },
  iconChip: { width: 44, height: 44, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: space.xs },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  note: { gap: space.sm },
  noteAction: { alignSelf: 'flex-start', minHeight: size.touchMin, paddingHorizontal: space.lg, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingVertical: space.sm },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
