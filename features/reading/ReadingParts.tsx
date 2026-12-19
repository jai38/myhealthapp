// Shared parts of the reading flow screens (Plan v2 Phase 5 T2), on the v4 theme: status chips,
// the page thumbnail, the document-type row and the pinned footer.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Button } from '../../design/components/Actions/Button';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { DocumentType } from '../../services/records/reading-types';
import { TypeTile } from '../recordsLibrary/RecordsParts';
import type { ThumbState } from '../recordsLibrary/RecordDetail';
import type { ItemChipKind } from './readingModel';
import { TYPE_META } from './typeRegistry';

const CHIP_ICON: Record<ItemChipKind, IconName> = {
  needsCheck: 'ellipse-outline',
  needsAttention: 'alert-circle-outline',
  confirmed: 'checkmark-circle',
  edited: 'create-outline',
  unable: 'help-circle-outline',
  notOnDocument: 'remove-circle-outline',
  addedByYou: 'person-outline',
};

/** The card's state: an icon and a word, never colour alone (ST-01). */
export function ItemChip({ kind, testID }: { kind: ItemChipKind; testID?: string }) {
  const { color: c } = useTheme();
  const tone = kind === 'confirmed' || kind === 'edited' ? c.dose.taken : kind === 'needsAttention' || kind === 'unable' ? c.dose.notConfirmed : c.dose.upcoming;
  return <Chip testID={testID} icon={CHIP_ICON[kind]} label={t(`reading.chip.${kind}` as StringKey)} fg={tone.fg} bg={tone.bg} />;
}

export function Chip({ icon, label, fg, bg, testID }: { icon: IconName; label: string; fg: string; bg: string; testID?: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]} testID={testID} accessible accessibilityLabel={label}>
      <Icon name={icon} size="sm" color={fg} />
      <Text variant="chip" style={{ color: fg, flexShrink: 1 }}>
        {label}
      </Text>
    </View>
  );
}

/** The first page, small: while reading, on the type step, on the duplicate sheet. */
export function PageThumb({ thumb, width = 96, height = 128, label, isPdf = false, testID }: { thumb: ThumbState | undefined; width?: number; height?: number; label: string; isPdf?: boolean; testID?: string }) {
  const { color: c } = useTheme();
  const state = thumb ?? { state: 'loading' as const };
  return (
    <View testID={testID} accessible accessibilityLabel={label} style={[styles.thumb, { width, height, backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
      {state.state === 'ready' && !isPdf ? (
        <Image source={{ uri: state.uri }} cachePolicy="none" contentFit="cover" style={{ width, height }} testID={testID && `${testID}-image`} />
      ) : isPdf || state.state === 'failed' ? (
        <Icon name={isPdf ? 'document-text-outline' : 'images-outline'} size="lg" color={c.text.secondary} />
      ) : (
        <Skeleton shape="block" height={height} />
      )}
    </View>
  );
}

/** One of the nine document types (Sheet T, and 3B when Ayoreni can't tell). */
export function TypeRow({ type, suggested = false, onPress, testID }: { type: DocumentType; suggested?: boolean; onPress: () => void; testID?: string }) {
  const { color: c } = useTheme();
  const meta = TYPE_META[type];
  const name = t(meta.titleKey);
  const example = t(meta.exampleKey);
  return (
    <Pressable
      testID={testID ?? `type-${type}`}
      accessibilityRole="button"
      accessibilityLabel={t(suggested ? 'reading.type.rowA11ySuggested' : 'reading.type.rowA11y', { name, example })}
      onPress={onPress}
      style={({ pressed }) => [styles.typeRow, { borderColor: c.bg.divider }, pressed && styles.dim]}
    >
      <TypeTile icon={meta.icon} />
      <View style={styles.flex}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {name}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {example}
        </Text>
      </View>
      {suggested ? (
        <View style={[styles.tag, { backgroundColor: c.bg.tintBlue }]} testID={`type-${type}-suggested`}>
          <Text variant="chip" style={{ color: c.text.link }}>
            {t('reading.type.suggestedTag')}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Buttons pinned under the content (S-RX-03 §10). */
export function Footer({ children, testID }: { children: React.ReactNode; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={[styles.footer, { backgroundColor: c.bg.screen, borderTopColor: c.bg.divider }]}>
      {children}
    </View>
  );
}

/**
 * A quiet confirm: a tinted pill with link-blue words, at the right of its card (board R03 check, R03B). The screen's one
 * primary button is the pinned Save at the bottom, so a card's Confirm never competes with it (NEW-04).
 */
export function QuietConfirm({ label, onPress, loading = false, disabled = false, testID }: { label: string; onPress: () => void; loading?: boolean; disabled?: boolean; testID?: string }) {
  const { color: c } = useTheme();
  const off = disabled || loading;
  return (
    <View style={styles.quietRow}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: off, busy: loading }}
        disabled={off}
        onPress={onPress}
        style={({ pressed }) => [styles.quiet, { backgroundColor: c.bg.tintBlue }, off && styles.quietOff, pressed && styles.quietPressed]}
      >
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

export function FooterButton(p: React.ComponentProps<typeof Button>) {
  return <Button fullWidth {...p} />;
}

/** A calm line with an icon: offline and save notes. */
export function InlineNote({ icon = 'information-circle-outline', text, tone = 'secondary', testID }: { icon?: IconName; text: string; tone?: 'secondary' | 'error'; testID?: string }) {
  const { color: c } = useTheme();
  const fg = tone === 'error' ? c.text.error : c.text.secondary;
  return (
    <View testID={testID} style={styles.note} accessibilityRole={tone === 'error' ? 'alert' : undefined}>
      <Icon name={icon} size="sm" color={fg} />
      <Text variant="callout" style={[styles.flex, { color: fg }]}>
        {text}
      </Text>
    </View>
  );
}

/** Three dots that wait with the person: no percentage, no fake precision (S-RX-03 §4). */
export function ProgressDots({ testID }: { testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} accessible accessibilityLabel={t('reading.readingA11y')} style={styles.dots}>
      {[1, 0.6, 0.3].map((o) => (
        <View key={o} style={[styles.dot, { backgroundColor: c.action.blue, opacity: o }]} />
      ))}
    </View>
  );
}

export const readingStyles = StyleSheet.create({
  page: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  center: { alignItems: 'center', gap: space.md },
  section: { gap: space.sm },
});

const styles = StyleSheet.create({
  quietRow: { alignItems: 'flex-end' },
  quiet: { minHeight: 44, minWidth: 44, paddingHorizontal: space.lg, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
  quietOff: { opacity: 0.5 },
  quietPressed: { opacity: 0.7 },
  flex: { flex: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: space.xxs, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.full },
  thumb: { borderRadius: radius.iconChip, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  tag: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.full },
  footer: { gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg, borderTopWidth: StyleSheet.hairlineWidth },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  dots: { flexDirection: 'row', gap: space.sm, minHeight: size.touchMin / 2, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dim: { opacity: 0.7 },
});
