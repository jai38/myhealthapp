// S01 v1.2 country code picker: a sheet titled "Country code" with a search field and the list
// (COMMON, then ALL COUNTRIES A–Z). The current choice has a tick. No flag emoji (S12-OD-2).
// A view: the S01 container owns the choice and the open state.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { SearchField } from '../../design/components/Inputs/SearchField';
import { size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { allCountriesAtoZ, commonCountries, countryName, dialCode, searchCountries } from './countries';
import type { Country, Region } from './countries';

export interface CountryPickerProps {
  visible: boolean;
  selected: Region;
  onSelect: (region: Region) => void;
  onClose: () => void;
  /** Start with this search text (the preview shows a search result). */
  initialQuery?: string;
}

function Row({ country, selected, onSelect, idPrefix = 'country' }: { country: Country; selected: boolean; onSelect: (r: Region) => void; idPrefix?: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={`${idPrefix}-${country.region}`}
      accessibilityRole="button"
      accessibilityLabel={`${countryName(country.region)}, ${dialCode(country.region)}`}
      accessibilityState={{ selected }}
      onPress={() => onSelect(country.region)}
      style={[styles.row, { borderBottomColor: c.bg.divider }]}
    >
      <Text variant="body" style={[styles.name, { color: c.text.primary }]}>
        {countryName(country.region)}
      </Text>
      <Text variant="body" tabular style={{ color: c.text.secondary }}>
        {dialCode(country.region)}
      </Text>
      <View style={styles.tick} accessibilityLabel={selected ? t('s01.pickerSelected') : undefined}>
        {selected ? <Icon name="checkmark" size="md" color={c.action.blue} /> : null}
      </View>
    </Pressable>
  );
}

export function CountryPicker({ visible, selected, onSelect, onClose, initialQuery = '' }: CountryPickerProps) {
  const { color: c } = useTheme();
  const [query, setQuery] = useState(initialQuery);
  const searching = query.trim() !== '';
  const found = searching ? searchCountries(query) : [];
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('s01.pickerTitle')} testID="country-picker">
      <View style={styles.body}>
        <SearchField
          testID="country-search"
          quiet
          value={query}
          onChangeText={setQuery}
          placeholder={t('s01.pickerSearchHint')}
          label={t('s01.pickerSearch')}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searching ? (
          found.length === 0 ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="country-none">
              {t('s01.pickerNone')}
            </Text>
          ) : (
            found.map((country) => <Row key={country.region} country={country} selected={country.region === selected} onSelect={onSelect} />)
          )
        ) : (
          <>
            <Text variant="overline" style={{ color: c.text.secondary }} accessibilityRole="header">
              {t('s01.pickerCommon')}
            </Text>
            {commonCountries().map((country) => (
              <Row key={country.region} country={country} selected={country.region === selected} onSelect={onSelect} />
            ))}
            <Text variant="overline" style={{ color: c.text.secondary, marginTop: space.md }} accessibilityRole="header">
              {t('s01.pickerAll')}
            </Text>
            {allCountriesAtoZ().map((country) => (
              <Row key={`all-${country.region}`} idPrefix="country-all" country={country} selected={country.region === selected} onSelect={onSelect} />
            ))}
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingBottom: space.xl, gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { flex: 1 },
  tick: { width: 24, alignItems: 'center' },
});
