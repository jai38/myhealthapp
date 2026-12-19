// Small parts of the Medical Conditions screens (Plan v2 Phase 9 T7). Plain words in a calm pill: no
// colour or icon is chosen from what a condition says, so "Doctor confirmed" and "Not confirmed" look
// alike and are told apart by their words (never merged). A lock marks a private condition.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import { MONTH_KEYS } from '../profile/profileModel';
import { Field } from '../signin/SigninParts';

export function Pill({ label, testID, quiet = false, amber = false }: { label: string; testID?: string; quiet?: boolean; /** "Not confirmed": the amber chip of the board (D8). */ amber?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={[styles.pill, { backgroundColor: amber ? c.dose.notConfirmed.bg : quiet ? c.bg.glass : c.bg.tintBlue }]}>
      <Text variant="chip" style={{ color: amber ? c.dose.notConfirmed.fg : quiet ? c.text.secondary : c.text.link }}>
        {label}
      </Text>
    </View>
  );
}

/** The lock and "Private": on a row and in the detail heading. */
export function PrivateMark({ testID }: { testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View testID={testID} style={styles.private} accessible accessibilityLabel={t('con.private')}>
      <Icon name="lock-closed-outline" size="sm" color={c.text.secondary} />
      <Text variant="chip" style={{ color: c.text.secondary }}>
        {t('con.private')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: space.sm, paddingVertical: space.xxs, borderRadius: radius.full },
  private: { flexDirection: 'row', alignItems: 'center', gap: space.xxs },
  dateGroup: { gap: space.xs },
});

/** A date the person may leave empty ("Not sure"): a four-digit year, then an optional month. Never prefilled. */
export function YearMonthFields({
  prefix,
  year,
  month,
  onYear,
  onMonth,
  yearError,
  monthError,
  extraError,
}: {
  prefix: string;
  year: string;
  month: number | null;
  onYear: (year: string) => void;
  onMonth: (month: number | null) => void;
  yearError?: StringKey;
  monthError?: StringKey;
  extraError?: StringKey;
}) {
  const { color: c } = useTheme();
  const error = monthError ?? extraError;
  return (
    <View style={styles.dateGroup}>
      <Field
        testID={`${prefix}-year`}
        label={t('con.form.yearLabel')}
        value={year}
        onChangeText={(text) => onYear(text.replace(/\D/g, '').slice(0, 4))}
        keyboardType="number-pad"
        maxLength={4}
        placeholder={t('con.form.yearPlaceholder')}
        error={yearError ? t(yearError) : null}
      />
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {t('con.form.monthLabel')}
      </Text>
      <ChipGroup
        testID={`${prefix}-month`}
        allowNone
        options={MONTH_KEYS.map((key, i) => ({ value: String(i + 1), label: t(key) }))}
        selected={month === null ? [] : [String(month)]}
        onChange={(next) => onMonth(next[0] === undefined ? null : Number(next[0]))}
      />
      {error ? (
        <Text variant="caption" accessibilityRole="alert" style={{ color: c.text.error }} testID={`${prefix}-error`}>
          {t(error)}
        </Text>
      ) : (
        <Text variant="caption" style={{ color: c.text.tertiary }}>
          {t('con.form.dateHelp')}
        </Text>
      )}
    </View>
  );
}
