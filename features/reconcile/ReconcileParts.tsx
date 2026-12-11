// Shared parts of S-RX-04 on the v4 theme: the frame (header with the "saved" pill, body, pinned
// footer), a status label (icon and word, never colour alone), a decision chip, a field row and a
// row of action buttons. Views only: no data, no clock.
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
export function SavedPill({ text, testID }: { text: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: c.dose.taken.bg }]} testID={testID} accessible accessibilityLabel={text}>
      <Icon name="checkmark-circle" size="sm" color={c.dose.taken.fg} />
      <Text variant="chip" style={{ color: c.dose.taken.fg }}>
        {text}
      </Text>
    </View>
  );
}

export function Frame({
  title,
  onBack,
  onClose,
  saved,
  sub,
  children,
  footer,
  testID,
}: {
  title: string;
  onBack?: () => void;
  onClose?: () => void;
  saved?: string;
  sub?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  testID?: string;
}) {
  const { color: c } = useTheme();
  return (
    <View style={partStyles.fill} testID={testID}>
      <View style={styles.header}>
        {onBack ? <RoundButton testID="rx4-back" icon="chevron-back" label={t('common.back')} onPress={onBack} /> : null}
        <View style={styles.headerWords}>
          <Text variant="title2" accessibilityRole="header" style={{ color: c.text.primary }}>
            {title}
          </Text>
          {sub ? (
            <Text variant="callout" style={{ color: c.text.secondary }} testID="rx4-for">
              {sub}
            </Text>
          ) : null}
        </View>
        {onClose ? <RoundButton testID="rx4-close" icon="close" label={t('rx4.close')} onPress={onClose} /> : null}
      </View>
      {saved ? (
        <View style={styles.pillRow}>
          <SavedPill text={saved} testID="rx4-saved" />
        </View>
      ) : null}
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { backgroundColor: c.bg.screen, borderTopColor: c.bg.divider }]} testID="rx4-footer">
          {footer}
        </View>
      ) : null}
    </View>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingTop: space.sm },
  headerWords: { flex: 1 },
  pillRow: { paddingHorizontal: space.lg, paddingTop: space.xs, flexDirection: 'row' },
  page: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xl, gap: space.lg },
  footer: { gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg, borderTopWidth: StyleSheet.hairlineWidth },
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.xxs, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.full, maxWidth: '100%' },
  chipText: { flexShrink: 1 },
  decision: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  changeLink: { minHeight: size.touchMin, justifyContent: 'center', paddingHorizontal: space.sm },
  groupTitle: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  fieldRow: { flexDirection: 'row', gap: space.md },
  fieldLabel: { width: 120 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  buttons: { gap: space.sm, alignItems: 'stretch' },
});
