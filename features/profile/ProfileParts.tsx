// Shared parts for the Profile tab and its detail screens (PR-01 to PR-03). Each reads
// useTheme(), so every screen draws light or dark. Plain words only: no colour or icon is ever
// chosen from a health value (D3, rule 13).
import { STACK_AT_FONT_SCALE, useCrampedRow, useFontScale } from '../../design/useFontScale';
import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GlassCard } from '../../design/components/Glass';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { NARROW_ROW_WIDTH } from '../../design/components/Glass/MedicineRow';
import { ErrorNote, InfoNote, LinkButton, SigninLayout } from '../signin/SigninParts';

/** A detail screen: a round back button, the title, scrolling content and an optional pinned footer. */
export function DetailLayout({
  title,
  lead,
  onBack,
  children,
  footer,
  testID,
  action,
  scrollTo,
  hero,
}: {
  title: string;
  lead?: string;
  onBack?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  testID: string;
  /** Top right, level with the back button (R-CON-01 "+ Add"). */
  action?: React.ReactNode;
  /** Scrolls to this offset (Settings opened at Your data). */
  scrollTo?: number | null;
  /** A hero tile above the title (Download my data). */
  hero?: React.ReactNode;
}) {
  // T4-08: beside the title the action runs off the screen at large text or on a narrow phone.
  const { width } = useWindowDimensions();
  const actionBelow = useFontScale() >= STACK_AT_FONT_SCALE || width < 360;
  const { color: c } = useTheme();
  return (
    <SigninLayout testID={testID} footer={footer} scrollTo={scrollTo}>
      {/* One row, as the boards and Documents have it: the glass back circle, the title, then the action (NEW-03). */}
      <View style={styles.topBar}>
        {onBack ? (
          <GlassCircleButton testID={`${testID}-back`} icon="chevron-back" accessibilityLabel={t('common.back')} onPress={onBack} />
        ) : null}
        <Text variant="title1" accessibilityRole="header" style={[styles.titleFlex, { color: c.text.primary }]}>
          {title}
        </Text>
        {action && !actionBelow ? <View style={styles.topAction}>{action}</View> : null}
      </View>
      {action && actionBelow ? <View style={styles.actionBelow}>{action}</View> : null}
      {hero}
      {lead ? (
        <Text variant="body" style={{ color: c.text.secondary }}>
          {lead}
        </Text>
      ) : null}
      {children}
    </SigninLayout>
  );
}

export function SectionLabel({ children }: { children: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="overline" accessibilityRole="header" style={{ color: c.text.secondary, paddingHorizontal: space.xs }}>
      {children}
    </Text>
  );
}

/** A card of rows with a hairline between them. */
export function RowGroup({ children, testID }: { children: React.ReactNode; testID?: string }) {
  const { color: c } = useTheme();
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <GlassCard padding={0} testID={testID} style={styles.group}>
      {rows.map((row, i) => (
        <View key={i} style={i > 0 ? [styles.divided, { borderTopColor: c.bg.divider }] : undefined}>
          {row}
        </View>
      ))}
    </GlassCard>
  );
}

/** The tinted square behind a row's icon (the board tints by kind). */
export function IconChip({ icon, tone = 'blue' }: { icon: IconName; tone?: 'blue' | 'teal' | 'amber' | 'red' }) {
  const { color: c } = useTheme();
  const bg = tone === 'teal' ? c.bg.tintTeal : tone === 'amber' ? c.dose.notConfirmed.bg : tone === 'red' ? c.dose.missed.bg : c.bg.tintBlue;
  const fg = tone === 'teal' ? c.text.teal : tone === 'amber' ? c.dose.notConfirmed.fg : tone === 'red' ? c.dose.missed.fg : c.action.blue;
  return (
    <View style={[styles.rowIcon, { backgroundColor: bg }]}>
      <Icon name={icon} size="md" color={fg} />
    </View>
  );
}

export interface NavRowProps {
  /** The icon chip's tint: the board tints rows by kind (D8). Blue unless said. */
  tone?: 'blue' | 'teal' | 'amber' | 'red';
  title: string;
  subtitle?: string;
  /** A short value on the right, for rows that edit one thing (Height, Weight). */
  value?: string;
  /** The value is missing: drawn in the quiet colour. */
  valueMissing?: boolean;
  icon?: IconName;
  onPress: () => void;
  testID: string;
  /** 'amber' draws the subtitle as a warning (PR-05: notifications off for Ayoreni on this phone). */
  subtitleTone?: 'plain' | 'amber';
  /** Overrides the spoken label (default: title, then subtitle or value). */
  accessibilityLabel?: string;
  /** The value is missing and this row adds it: a quiet "Not added" with this word as a blue pill (PR-03). */
  addPill?: string;
  /** A destructive row (Delete account): red title, and a screen reader says so (PR-01 AT-PR1-11). */
  destructive?: boolean;
}

export function NavRow({ tone = 'blue', title, subtitle, value, valueMissing, icon, onPress, testID, accessibilityLabel, subtitleTone = 'plain', destructive = false, addPill }: NavRowProps) {
  // At large text a value beside its label leaves the label one letter wide (T4-02): it goes underneath.
  const { width } = useWindowDimensions();
  const stacked = useCrampedRow();
  // A value beside an "Add" pill leaves the label too little on a phone: the value goes under it.
  const valueBelow = stacked || ((addPill !== undefined || (value?.length ?? 0) > 8) && width < NARROW_ROW_WIDTH);
  const { color: c } = useTheme();
  const spoken = accessibilityLabel ?? [title, subtitle ?? value].filter(Boolean).join(', ');
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken} accessibilityHint={destructive ? t('settings.destructiveHint') : undefined} onPress={onPress} style={styles.row}>
      {icon ? (
        <IconChip icon={icon} tone={tone} />
      ) : null}
      <View style={styles.rowText}>
        <Text variant="bodyStrong" style={{ color: destructive ? c.text.error : c.text.primary }} testID={`${testID}-title`}>
          {title}
        </Text>
        {subtitle !== undefined ? (
          <Text variant="caption" style={{ color: subtitleTone === 'amber' ? c.dose.notConfirmed.fg : c.text.secondary }} testID={`${testID}-subtitle`}>
            {subtitle}
          </Text>
        ) : null}
        {valueBelow && value !== undefined ? (
          <Text variant="bodyStrong" tabular style={{ color: valueMissing ? c.text.tertiary : c.text.primary }} testID={`${testID}-value`}>
            {value}
          </Text>
        ) : null}
      </View>
      {value !== undefined && addPill ? (
        <View style={styles.addWrap}>
          {valueBelow ? null : (
            <Text variant="bodyStrong" style={{ color: c.text.tertiary }} testID={`${testID}-value`}>
              {value}
            </Text>
          )}
          <View testID={`${testID}-add`} style={[styles.addPill, { backgroundColor: c.bg.tintBlue }]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {addPill}
            </Text>
          </View>
        </View>
      ) : value !== undefined && !valueBelow ? (
        <Text
          variant="bodyStrong"
          tabular
          style={{ color: valueMissing ? c.text.tertiary : c.text.primary, flexShrink: 1, textAlign: 'right' }}
          testID={`${testID}-value`}
        >
          {value}
        </Text>
      ) : null}
      <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
    </Pressable>
  );
}

/** "Saved on this phone · updates when online": the data on screen came from an earlier load. */
export function StaleNote({ onRetry, testID = 'stale-note' }: { onRetry: () => void; testID?: string }) {
  return (
    <View style={styles.stack} testID={testID}>
      <InfoNote body={t('pr.savedOnPhone')} />
      <LinkButton label={t('common.retry')} onPress={onRetry} testID={`${testID}-retry`} />
    </View>
  );
}

/** Nothing loaded yet and nothing to show: the error with Retry (never a blank screen). */
export function LoadFailed({ onRetry, testID = 'load-failed' }: { onRetry: () => void; testID?: string }) {
  return (
    <View style={styles.stack} testID={testID}>
      <ErrorNote title={t('pr.loadFailedTitle')} body={t('pr.loadFailedBody')} />
      <LinkButton label={t('common.retry')} onPress={onRetry} testID={`${testID}-retry`} />
    </View>
  );
}

export function LoadingBlock({ testID = 'loading' }: { testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} accessibilityRole="progressbar" accessibilityLabel={t('common.loading')} style={styles.loading}>
      <Text variant="body" style={{ color: c.text.secondary }}>
        {t('common.loading')}
      </Text>
    </View>
  );
}

/** A calm empty block: a sentence and, optionally, the one thing to do. */
export function EmptyBlock({ title, body, testID }: { title: string; body?: string; testID: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={styles.empty}>
      <Text variant="title3" align="center" style={{ color: c.text.primary }}>
        {title}
      </Text>
      {body ? (
        <Text variant="body" align="center" style={{ color: c.text.secondary }}>
          {body}
        </Text>
      ) : null}
    </View>
  );
}

/** A dashed "+ Add" bar, as in S04. */
export function AddBar({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.addBar, { borderColor: c.action.blue }]}
    >
      <Icon name="add" size="md" color={c.action.blue} />
      <Text variant="bodyStrong" style={{ color: c.text.link }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  titleFlex: { flex: 1 },
  topAction: { marginLeft: 'auto' },
  actionBelow: { alignSelf: 'flex-end' },
  backButton: { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  heading: { gap: space.xs },
  group: { overflow: 'hidden' },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin + space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  rowIcon: { width: 40, height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  addWrap: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  addPill: { minHeight: 32, borderRadius: radius.full, paddingHorizontal: space.md, justifyContent: 'center' },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  stack: { gap: space.xs },
  loading: { paddingVertical: space.xl, alignItems: 'center' },
  empty: { gap: space.xs, paddingVertical: space.xl },
  addBar: {
    minHeight: size.touchMin,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
});
