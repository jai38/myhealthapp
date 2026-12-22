// Shared parts of the medicine screens (M01 to M04), on the v4 theme. Views only: no data, no clock.
import { useKeyboardOpen } from '../signin/S01Illustration';
import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { NARROW_ROW_WIDTH } from '../../design/components/Glass/MedicineRow';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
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
import { STACK_AT_FONT_SCALE, useFontScale } from '../../design/useFontScale';
import { useBottomInset } from '../../design/useBottomInset';

export const partStyles = StyleSheet.create({
  page: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xxxl, gap: space.lg },
  fill: { flex: 1 },
  dim: { opacity: 0.7 },
});

/** The nav bar of M03 and M04: a glass circle (‹ back, or × on the modal M04) and the title centred (boards M03, M04). */
export function PageHeader({
  title,
  onBack,
  leading = 'back',
  testID,
}: {
  title: string;
  onBack: () => void;
  leading?: 'back' | 'close';
  testID?: string;
}) {
  const { color: c } = useTheme();
  const top = useHeaderTopInset();
  return (
    <View style={[styles.header, { paddingTop: top + space.sm }]} testID={testID}>
      <RoundButton testID="med-back" icon={leading === 'close' ? 'close' : 'chevron-back'} label={t(leading === 'close' ? 'med.m04.close' : 'med.detail.back')} onPress={onBack} />
      <Text variant="title3" accessibilityRole="header" align="center" style={[styles.headerTitle, { color: c.text.primary }]} numberOfLines={2}>
        {title}
      </Text>
      <View style={styles.headerSpacer} />
    </View>
  );
}

/** 1 · 2 · 3 with the words under them: done steps show a tick, the current one is solid blue (board M03). */
export function LabelledSteps({ steps, current, testID }: { steps: string[]; current: number; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.steps} testID={testID} accessibilityRole="progressbar" accessibilityLabel={t('container.stepOf', { n: current + 1, total: steps.length })} accessibilityValue={{ min: 1, max: steps.length, now: current + 1 }}>
      {steps.map((name, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <React.Fragment key={name}>
            {i > 0 ? <View style={[styles.stepLine, { backgroundColor: c.bg.divider }]} /> : null}
            <View style={styles.step} testID={testID && `${testID}-step-${i}`} accessible accessibilityLabel={`${name}, ${t(done ? 'container.stepDone' : on ? 'container.stepCurrent' : 'container.stepUpcoming')}`}>
              <View style={[styles.stepDot, { backgroundColor: on ? c.action.blueFill : c.bg.tintBlue }]}>
                {done ? (
                  <Icon name="checkmark" size="sm" color={c.action.blue} />
                ) : (
                  <Text variant="chip" style={{ color: on ? c.text.inverse : c.text.secondary }}>
                    {String(i + 1)}
                  </Text>
                )}
              </View>
              <Text variant="chip" numberOfLines={1} style={{ color: on || done ? c.text.link : c.text.secondary, fontWeight: on ? '700' : '500' }}>
                {name}
              </Text>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

/** The pinned bottom of a form: an optional text link, the line that names what is missing, then the full-width button. */
export function PinnedFooter({ children, hint, hintTestID = 'med-footer-hint', back, testID }: { children: React.ReactNode; hint?: string | null; hintTestID?: string; back?: { label: string; onPress: () => void; testID?: string }; testID?: string }) {
  const { color: c } = useTheme();
  const keyboardOpen = useKeyboardOpen();
  const bottom = useBottomInset(space.md);
  return (
    <View style={[styles.footer, { borderTopColor: c.bg.divider, paddingBottom: bottom }]} testID={testID ?? 'pinned-footer'}>
      {back ? (
        <Pressable testID={back.testID} accessibilityRole="button" accessibilityLabel={back.label} onPress={back.onPress} hitSlop={8} style={styles.footerBack}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {back.label}
          </Text>
        </Pressable>
      ) : null}
      {hint && !keyboardOpen ? (
        <Text variant="caption" align="center" style={{ color: c.text.secondary }} testID={hintTestID} accessibilityLiveRegion="polite">
          {hint}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function RoundButton({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  return <GlassCircleButton testID={testID} icon={icon} accessibilityLabel={label} onPress={onPress} />;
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

/** One medicine row on the list (M01 v1.1): icon tile, name, "5 mg · Tablet · Next: 1:00 PM" on one line, the small grey "Supplement · Added by you" tag at the right, no chevron. The whole row opens M02. No Taken, Skip or Stop here (M01 §9). */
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
  const { width } = useWindowDimensions();
  const stacked = useFontScale() >= STACK_AT_FONT_SCALE || width < NARROW_ROW_WIDTH;
  const id = testID ?? `med-row-${course.id}`;
  const supplement = course.kind === 'supplement';
  const meta = [course.strength, course.form].filter((x): x is string => !!x).join(' · ');
  const line = [meta, detailLine].filter(Boolean).join(' · ');
  const flags = [supplement ? t('dose.supplement') : null, course.reactionOnRecord ? t('med.flag.reaction') : null];
  const a11y = t('med.row.open', { name: course.nameAsWritten, detail: [line, extra, ...flags].filter(Boolean).join(', ') });
  const tagText = [supplement ? t('dose.supplement') : null, course.source === 'ADDED_BY_YOU' || course.source === 'RECORDED' ? t('med.addedByYou') : null].filter(Boolean).join(' · ');
  const tag = tagText ? (
    <View style={[styles.rowTag, stacked && styles.rowTagStacked, { backgroundColor: c.dose.upcoming.bg }]} testID={`${id}-tag`}>
      <Text variant="chip" style={{ color: c.dose.upcoming.fg }}>
        {tagText}
      </Text>
    </View>
  ) : null;
  return (
    <Pressable testID={id} accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={({ pressed }) => [styles.row, pressed && partStyles.dim]}>
      <View style={[styles.iconChip, { backgroundColor: supplement ? c.bg.tintTeal : c.bg.tintBlue }]}>
        <MedicineIcon form="tablet" supplement={supplement} size="md" color={supplement ? c.text.teal : c.action.blue} />
      </View>
      <View style={styles.words}>
        <Text variant="title3" style={{ color: c.text.primary }} testID={`${id}-name`}>
          {course.nameAsWritten}
        </Text>
        {line ? (
          <Text variant="callout" tabular style={{ color: c.text.secondary }} testID={`${id}-line`}>
            {line}
          </Text>
        ) : null}
        {extra ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {extra}
          </Text>
        ) : null}
        {course.reactionOnRecord ? (
          <IconTag testID={`${id}-reaction`} icon="warning-outline" label={t('med.flag.reaction')} fg={c.dose.notConfirmed.fg} bg={c.dose.notConfirmed.bg} />
        ) : null}
        {stacked ? tag : null}
      </View>
      {stacked ? null : tag}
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
  tone?: 'plain' | 'caution' | 'danger' | 'info' | 'success';
  testID?: string;
}) {
  const { color: c } = useTheme();
  const palette = tone === 'caution' ? c.dose.notConfirmed : tone === 'danger' ? c.dose.missed : tone === 'info' ? { fg: c.text.link, bg: c.bg.tintBlue } : tone === 'success' ? c.dose.taken : null;
  const fg = palette ? palette.fg : c.text.primary;
  return (
    <GlassCard testID={testID} style={[styles.note, palette ? { backgroundColor: palette.bg } : null]}>
      {icon ? <Icon name={icon} size="md" color={palette ? palette.fg : c.text.secondary} /> : null}
      <View style={styles.noteWords}>
        <Text variant="bodyStrong" style={{ color: fg }}>
          {title}
        </Text>
        {body ? (
          <Text variant="callout" style={{ color: palette ? palette.fg : c.text.secondary }}>
            {body}
          </Text>
        ) : null}
        {action ? (
          <Pressable
            testID={action.testID}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={action.onPress}
            style={({ pressed }) => [styles.noteAction, pressed && partStyles.dim]}
          >
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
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
  headerSpacer: { width: size.touchMin },
  steps: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: space.sm },
  step: { alignItems: 'center', gap: 2, minWidth: 64 },
  stepDot: { width: 24, height: 24, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  stepLine: { flex: 1, height: 2, marginTop: 11 },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.xs, borderTopWidth: StyleSheet.hairlineWidth },
  footerBack: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  round: { width: size.touchMin, height: size.touchMin, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.xs, paddingHorizontal: space.sm + space.xxs, paddingVertical: space.xs, borderRadius: radius.full, maxWidth: '100%' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md - 2, minHeight: 68 },
  rowTag: { alignSelf: 'center', flexShrink: 1, maxWidth: '42%', borderRadius: radius.full, paddingHorizontal: space.sm, paddingVertical: 2 },
  rowTagStacked: { alignSelf: 'flex-start', maxWidth: '100%' },
  iconChip: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0, gap: 2 },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  noteWords: { flex: 1, minWidth: 0, gap: space.xs },
  noteAction: { alignSelf: 'flex-start', minHeight: size.touchMin, justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingVertical: space.sm },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
