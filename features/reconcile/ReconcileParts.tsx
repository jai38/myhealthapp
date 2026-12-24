// Shared parts of S-RX-04 on the v4 theme: the frame (header with the "saved" pill, body, pinned
// footer), a status label (icon and word, never colour alone), a decision chip, a field row and a
// row of action buttons. Views only: no data, no clock.
import { useCrampedRow } from '../../design/useFontScale';
import { KeyboardAvoider } from '../../design/components/Containers/KeyboardAvoider';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { RoundButton, partStyles } from '../medicines/MedicineParts';
import type { LabelView } from './reconcileModel';

/** Tone colours for a label or chip, from the theme's dose tones (ST-01). */
export function useTone(tone: LabelView['tone']): { fg: string; bg: string } {
  const { color: c } = useTheme();
  switch (tone) {
    case 'caution':
      return c.dose.notConfirmed;
    case 'good':
      return c.dose.taken;
    case 'info':
      return { fg: c.text.link, bg: c.bg.tintBlue };
    default:
      return c.dose.upcoming;
  }
}

export function LabelChip({ label, testID }: { label: LabelView; testID?: string }) {
  const tone = useTone(label.tone);
  return (
    <View style={[styles.chip, { backgroundColor: tone.bg }]} testID={testID} accessible accessibilityLabel={label.text}>
      <Icon name={label.icon} size="sm" color={tone.fg} />
      <Text variant="chip" style={[styles.chipText, { color: tone.fg }]}>
        {label.text}
      </Text>
    </View>
  );
}

/** What was chosen, with Change. Nothing is saved until Confirm. */
export function DecisionChip({ text, onChange, testID, settled = false }: { text: string; onChange?: () => void; testID?: string; settled?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.decision} testID={testID}>
      <View style={[styles.chip, { backgroundColor: c.bg.tintBlue }]} accessible accessibilityLabel={text}>
        <Icon name={settled ? 'checkmark-circle' : 'checkmark'} size="sm" color={c.text.link} />
        <Text variant="chip" style={[styles.chipText, { color: c.text.link }]}>
          {text}
        </Text>
      </View>
      {onChange ? (
        <Pressable testID={testID && `${testID}-change`} accessibilityRole="button" accessibilityLabel={t('rx4.change')} onPress={onChange} style={({ pressed }) => [styles.changeLink, pressed && partStyles.dim]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('rx4.change')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A small "Prescription saved" pill: the saved record is never at risk here (S-RX-04 §2). */
export function SavedPill({ text, short = false, testID }: { text: string; /** The board's "✓ Saved" at the right of the header. */ short?: boolean; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.chip, short && styles.chipCentered, { backgroundColor: c.dose.taken.bg }]} testID={testID} accessible accessibilityLabel={text}>
      <Icon name="checkmark" size="sm" color={c.dose.taken.fg} />
      <Text variant="chip" style={{ color: c.dose.taken.fg }}>
        {short ? t('rx4.saved.short') : text}
      </Text>
    </View>
  );
}

export function Frame({
  title,
  onBack,
  saved,
  right,
  sub,
  children,
  footer,
  testID,
}: {
  title: string;
  onBack?: () => void;
  /** Kept for callers: Back is the one way out of the header (the board has no ✕). */
  onClose?: () => void;
  saved?: string;
  /** Replaces the Saved pill at the right of the header (the summary's Done). */
  right?: React.ReactNode;
  sub?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  testID?: string;
}) {
  const { color: c } = useTheme();
  const cramped = useCrampedRow();
  return (
    <KeyboardAvoider style={partStyles.fill} testID={testID}>
      {/* Large or narrow: the title keeps the row and the Saved pill goes under it (T10-06). */}
      <View style={[styles.header, cramped && styles.headerWraps]}>
        {onBack ? <RoundButton testID="rx4-back" icon="chevron-back" label={t('common.back')} onPress={onBack} /> : <View style={styles.headerSpacer} />}
        <Text variant="title3" numberOfLines={3} accessibilityRole="header" style={[styles.headerTitle, { color: c.text.primary }]}>
          {title}
        </Text>
        {right ?? (saved ? <View style={cramped ? styles.headerBelow : undefined}><SavedPill text={saved} short testID="rx4-saved" /></View> : <View style={styles.headerSpacer} />)}
      </View>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {sub ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="rx4-for">
            {sub}
          </Text>
        ) : null}
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { backgroundColor: c.bg.screen, borderTopColor: c.bg.divider }]} testID="rx4-footer">
          {footer}
        </View>
      ) : null}
    </KeyboardAvoider>
  );
}

/** A group title with a count, as in "Not ready to track · 1". */
export function GroupTitle({ title, count, testID }: { title: string; count?: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.groupTitle} testID={testID}>
      <Text variant="title3" accessibilityRole="header" style={[styles.flex, { color: c.text.primary }]}>
        {title}
      </Text>
      {count ? (
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {count}
        </Text>
      ) : null}
    </View>
  );
}

/** A label and its value, as written. */
export function FieldRow({ label, value, testID }: { label: string; value: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.fieldRow} testID={testID}>
      <Text variant="callout" style={[styles.fieldLabel, { color: c.text.secondary }]}>
        {label}
      </Text>
      <Text variant="callout" style={[styles.flex, { color: c.text.primary }]}>
        {value}
      </Text>
    </View>
  );
}

/** A line with an icon, in a quiet tone: a note under a card. */
export function Note({ icon = 'information-circle-outline', text, tone = 'secondary', testID }: { icon?: IconName; text: string; tone?: 'secondary' | 'caution' | 'error'; testID?: string }) {
  const { color: c } = useTheme();
  const fg = tone === 'caution' ? c.dose.notConfirmed.fg : tone === 'error' ? c.text.error : c.text.secondary;
  return (
    <View style={styles.note} testID={testID} accessibilityRole={tone === 'error' ? 'alert' : undefined}>
      <Icon name={icon} size="sm" color={fg} />
      <Text variant="callout" style={[styles.flex, { color: fg }]}>
        {text}
      </Text>
    </View>
  );
}

/** Buttons for one card: wrap under the text at the largest text size. */
export function ButtonStack({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <View style={styles.buttons} testID={testID}>
      {children}
    </View>
  );
}

/**
 * A compact action on a medicine card (S-RX-04 board R04): an outlined pill, 36 high, 48 to tap, in a wrapping row,
 * where the app had stacked full-width buttons. `emphasis` is the one the card leads with (blue outline).
 */
export function ActionChip({ label, onPress, disabled, emphasis, testID }: { label: string; onPress: () => void; disabled?: boolean; emphasis?: boolean; testID: string }) {
  const { color: c } = useTheme();
  const tone = disabled ? c.text.disabled : emphasis ? c.action.blue : c.text.primary;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.actionChip, { borderColor: disabled ? c.bg.divider : emphasis ? c.action.blue : c.bg.divider, backgroundColor: c.bg.glass }, pressed && partStyles.dim]}
    >
      <Text variant={emphasis ? 'bodyStrong' : 'callout'} numberOfLines={1} style={{ color: tone }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A wrapping row of ActionChips. */
export function ChipRow({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <View style={styles.chipRow} testID={testID}>
      {children}
    </View>
  );
}

/** "Now: 500 mg, 1 once a day at 8:00 AM · active since 12 Aug": the tracked medicine, in a tinted box under the card's words. */
export function NowBox({ lead, line, tail, testID }: { lead: string; line: string; tail?: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.nowBox, { backgroundColor: c.bg.tintBlue }]} testID={testID}>
      <Text variant="callout" style={{ color: c.text.secondary }}>
        {lead} <Text variant="bodyStrong" style={{ color: c.text.primary, fontSize: 14, lineHeight: 20 }}>{line}</Text>
        {tail ? ` · ${tail}` : ''}
      </Text>
    </View>
  );
}

export function ActionButton({ label, onPress, variant = 'secondary', disabled, loading, testID }: { label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'text'; disabled?: boolean; loading?: boolean; testID: string }) {
  return <Button testID={testID} label={label} variant={variant} disabled={disabled} loading={loading} onPress={onPress} />;
}

export const rxStyles = StyleSheet.create({
  card: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  flex: { flex: 1 },
  gap: { gap: space.md },
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm, minHeight: 56 },
  headerTitle: { flex: 1, textAlign: 'center' },
  headerSpacer: { width: 44 },
  headerWraps: { flexWrap: 'wrap' },
  headerBelow: { width: '100%', alignItems: 'flex-end' },
  page: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xl, gap: space.lg },
  footer: { gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg, borderTopWidth: StyleSheet.hairlineWidth },
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.xxs, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.full, maxWidth: '100%' },
  chipText: { flexShrink: 1 },
  chipCentered: { alignSelf: 'center' },
  decision: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  changeLink: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.sm },
  groupTitle: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  fieldRow: { flexDirection: 'row', gap: space.md },
  fieldLabel: { width: 120 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  buttons: { gap: space.sm, alignItems: 'stretch' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  actionChip: { minHeight: 36, paddingHorizontal: space.md, justifyContent: 'center', borderRadius: radius.full, borderWidth: 1, maxWidth: '100%' },
  nowBox: { padding: space.sm, borderRadius: radius.input },
});
