// PR-03 Screen A, the Weight row (v1.2, Phase 9 D12). Weight is a dated reading in Health Measurements, so
// this row only reads the latest one: the value as typed with its unit, a small "Latest reading · 3 Dec",
// and one Update button. The row opens the weight history; Update (or Add, with no reading) opens Add Reading.
// Two targets, nothing else. No second weight field anywhere (HM-01 §11.2).
import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { NARROW_ROW_WIDTH } from '../../design/components/Glass/MedicineRow';
import { STACK_AT_FONT_SCALE, useFontScale } from '../../design/useFontScale';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';

export interface WeightRowProps {
  /** "72.4 kg", as typed; null when there is no weight reading. */
  value: string | null;
  /** "Latest reading · 3 Dec". */
  sourceLine: string | null;
  onOpen: () => void;
  onUpdate: () => void;
  /** False on a profile open with View only: nothing to add or update. */
  canUpdate?: boolean;
}

export function WeightRow({ value, sourceLine, onOpen, onUpdate, canUpdate = true }: WeightRowProps) {
  const { color: c } = useTheme();
  const { width } = useWindowDimensions();
  // On a narrow phone or at Large text the value goes under the label, so neither breaks letter by letter (T4-02).
  const valueBelow = useFontScale() >= STACK_AT_FONT_SCALE || width < NARROW_ROW_WIDTH;
  const label = t('s04.weight');
  if (value === null && canUpdate) {
    // Not added · Add: the whole row opens Add Reading for weight.
    return (
      <Pressable testID="health-weight" accessibilityRole="button" accessibilityLabel={t('pr3.rowNotAdded', { label })} onPress={onUpdate} style={styles.row}>
        <View style={[styles.chip, { backgroundColor: c.bg.tintTeal }]}>
          <Icon name="fitness" size="md" color={c.text.teal} />
        </View>
        <View style={styles.text}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="health-weight-title">
            {label}
          </Text>
          {valueBelow ? (
            <Text variant="bodyStrong" style={{ color: c.text.tertiary }} testID="health-weight-value">
              {t('pr3.notAdded')}
            </Text>
          ) : null}
        </View>
        {valueBelow ? null : (
          <Text variant="bodyStrong" style={{ color: c.text.tertiary, flexShrink: 1, textAlign: 'right' }} testID="health-weight-value">
            {t('pr3.notAdded')}
          </Text>
        )}
        <View testID="health-weight-add" style={[styles.addPill, { backgroundColor: c.bg.tintBlue }]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('pr3.addPill')}
          </Text>
        </View>
        <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
      </Pressable>
    );
  }
  return (
    <View style={styles.row} testID="health-weight-row">
      <Pressable
        testID="health-weight"
        accessibilityRole="button"
        accessibilityLabel={value === null ? t('pr3.rowNotAdded', { label }) : t('hm.profile.weightSpoken', { value, source: sourceLine ?? '' })}
        onPress={onOpen}
        style={styles.main}
      >
        <View style={[styles.chip, { backgroundColor: c.bg.tintTeal }]}>
          <Icon name="fitness" size="md" color={c.text.teal} />
        </View>
        <View style={styles.text}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="health-weight-title">
            {label}
          </Text>
          {valueBelow ? (
            <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID="health-weight-value">
              {value ?? t('pr3.notAdded')}
            </Text>
          ) : null}
          {sourceLine ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="health-weight-source">
              {sourceLine}
            </Text>
          ) : null}
        </View>
        {valueBelow ? null : (
          <Text variant="bodyStrong" tabular style={{ color: c.text.primary, flexShrink: 1, textAlign: 'right' }} testID="health-weight-value">
            {value ?? t('pr3.notAdded')}
          </Text>
        )}
      </Pressable>
      {canUpdate ? <Pressable
        testID="health-weight-update"
        accessibilityRole="button"
        accessibilityLabel={t('hm.profile.updateA11y')}
        onPress={onUpdate}
        style={[styles.update, { backgroundColor: c.bg.tintBlue }]}
      >
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('hm.profile.update')}
        </Text>
      </Pressable> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { width: 40, height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  addPill: { minHeight: 32, borderRadius: radius.full, paddingHorizontal: space.md, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin + 8, paddingHorizontal: space.lg, paddingVertical: space.sm },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin },
  text: { flex: 1, minWidth: 0, gap: 2 },
  update: { minHeight: size.touchMin, minWidth: size.touchMin, paddingHorizontal: space.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
