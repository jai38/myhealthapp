// HM-01 H4 · Units (Profile → Settings → Units): weight kg or lb, blood sugar mg/dL or mmol/L, temperature
// °C or °F. The only place a unit changes. It applies to new readings only; past readings stay as the
// person entered them and are never converted (§12.1, D21). A unit is saved the moment it is picked.
import { saveErrorText } from '../../services/api/save-error';
import { useCanWrite } from '../family/CurrentProfileProvider';
import { ViewOnlyNote } from '../family/ViewOnlyGate';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { updatePreferences, usePreferences, type Preferences } from '../../services/settings/preferences';
import { measurementsApi, type MeasurementsApi } from '../../services/measurements/measurements-service';
import type { Units, UnitsPatch } from '../../services/measurements/measurements-types';
import { DetailLayout, LoadFailed, LoadingBlock, RowGroup, SectionLabel } from '../profile/ProfileParts';
import { ErrorNote } from '../signin/SigninParts';
import { unitLabel } from './measurementsModel';

const ROWS = [
  { key: 'bloodSugar', title: 'hm.units.bloodSugar', options: ['mg/dL', 'mmol/L'] },
  { key: 'temperature', title: 'hm.units.temperature', options: ['°C', '°F'] },
] as const;

/** Where height and weight start on Health Details and the profile form: kept on this phone, never sent. Never converted. */
const DEFAULTS = [
  { key: 'heightUnit', title: 'hm.units.height', options: [{ value: 'cm', label: 'hm.units.cm' }, { value: 'in', label: 'hm.units.ftin' }] },
  { key: 'weightUnit', title: 'hm.units.weight', options: [{ value: 'kg', label: 'hm.units.kg' }, { value: 'lb', label: 'hm.units.lb' }] },
] as const;

export interface UnitsViewProps {
  /** The phone's default height and weight units (Settings → Units, HM-01). */
  preferences?: Pick<Preferences, 'heightUnit' | 'weightUnit'>;
  onPreference?: (patch: Partial<Pick<Preferences, 'heightUnit' | 'weightUnit'>>) => void;
  units: Units | null;
  failed: boolean;
  saveFailed: boolean;
  onPick: (key: keyof Units, unit: string) => void;
  onRetry: () => void;
  onBack: () => void;
}

export function UnitsView(p: UnitsViewProps) {
  const { color: c } = useTheme();
  const canWrite = useCanWrite();
  if (!canWrite) {
    // The units belong to the profile being viewed: shown, never offered for change. Height stays on this phone.
    return (
      <DetailLayout testID="hm-units" title={t('hm.units.title')} onBack={p.onBack}>
        <ViewOnlyNote />
        {p.units === null ? (
          p.failed ? (
            <LoadFailed onRetry={p.onRetry} testID="hm-units-failed" />
          ) : (
            <LoadingBlock testID="hm-units-loading" />
          )
        ) : (
          <RowGroup testID="hm-units-readonly">
            {(['weight', 'bloodSugar', 'temperature'] as const).map((key) => (
              <View key={key} style={styles.row} testID={`hm-units-${key}`}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t(key === 'weight' ? 'hm.units.weight' : key === 'bloodSugar' ? 'hm.units.bloodSugar' : 'hm.units.temperature')}
                </Text>
                <Text variant="body" style={{ color: c.text.secondary }}>
                  {p.units![key] ? unitLabel(p.units![key]!) : t('hm.units.notSet')}
                </Text>
              </View>
            ))}
          </RowGroup>
        )}
      </DetailLayout>
    );
  }
  return (
    <DetailLayout testID="hm-units" title={t('hm.units.title')} lead={t('hm.units.subtitle')} onBack={p.onBack}>
      {p.preferences && p.onPreference ? (
        <>
          <SectionLabel>{t('hm.units.groupProfile')}</SectionLabel>
          <RowGroup testID="hm-units-defaults">
            {DEFAULTS.map((row) => (
              <View key={row.key} style={styles.row} testID={`hm-units-${row.key}`}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t(row.title)}
                </Text>
                <ChipGroup
                  testID={`hm-units-${row.key}-choice`}
                  options={row.options.map((o) => ({ value: o.value, label: t(o.label) }))}
                  // Weight is the server's unit (the one Health Measurements uses); height stays on this phone.
                  selected={row.key === 'weightUnit' ? (p.units?.weight ? [p.units.weight] : []) : [p.preferences![row.key]]}
                  onChange={(next) => {
                    if (!next[0]) return;
                    if (row.key === 'weightUnit') p.onPick('weight', next[0]);
                    else p.onPreference!({ [row.key]: next[0] } as Partial<Pick<Preferences, 'heightUnit' | 'weightUnit'>>);
                  }}
                />
              </View>
            ))}
          </RowGroup>
        </>
      ) : null}
      {p.units === null ? (
        p.failed ? (
          <LoadFailed onRetry={p.onRetry} testID="hm-units-failed" />
        ) : (
          <LoadingBlock testID="hm-units-loading" />
        )
      ) : (
        <>
          <SectionLabel>{t('hm.units.groupReadings')}</SectionLabel>
          <RowGroup testID="hm-units-rows">
            {ROWS.map((row) => (
              <View key={row.key} style={styles.row} testID={`hm-units-${row.key}`}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t(row.title)}
                </Text>
                <ChipGroup
                  testID={`hm-units-${row.key}-choice`}
                  options={row.options.map((u) => ({ value: u, label: unitLabel(u) }))}
                  selected={p.units![row.key] ? [p.units![row.key]!] : []}
                  onChange={(next) => next[0] && p.onPick(row.key, next[0])}
                />
                {p.units![row.key] === null ? (
                  <Text variant="caption" style={{ color: c.text.secondary }} testID={`hm-units-${row.key}-notset`}>
                    {`${t('hm.units.notSet')}. ${t('hm.units.setByFirst')}`}
                  </Text>
                ) : null}
              </View>
            ))}
          </RowGroup>
          {p.saveFailed ? <ErrorNote testID="hm-units-save-failed" body={saveErrorText('hm.units.saveFailed')} /> : null}
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('hm.units.bpFixed')}
          </Text>
        </>
      )}
    </DetailLayout>
  );
}

export function UnitsScreen({ onBack, api = measurementsApi }: { onBack: () => void; api?: MeasurementsApi }) {
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const [units, setUnits] = useState<Units | null>(null);
  const [failed, setFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const preferences = usePreferences();
  const load = useCallback(async () => {
    setFailed(false);
    try {
      const u = await api.units();
      if (live.current) setUnits(u);
    } catch {
      if (live.current) setFailed(true);
    }
  }, [api]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <UnitsView
      preferences={preferences}
      onPreference={(patch) => void updatePreferences(patch)}
      units={units}
      failed={failed}
      saveFailed={saveFailed}
      onRetry={() => void load()}
      onBack={onBack}
      onPick={async (key, unit) => {
        setSaveFailed(false);
        try {
          const next = await api.setUnits({ [key]: unit } as UnitsPatch);
          if (live.current) setUnits(next);
          // Profile and S04 weight entry use the same unit as the readings. Nothing already saved is converted.
          if (key === 'weight' && (next.weight === 'kg' || next.weight === 'lb')) void updatePreferences({ weightUnit: next.weight });
        } catch {
          if (live.current) setSaveFailed(true);
        }
      }}
    />
  );
}

export default function UnitsRouteScreen() {
  const router = useRouter();
  return <UnitsScreen onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />;
}

const styles = StyleSheet.create({ row: { gap: space.xs, paddingHorizontal: space.lg, paddingVertical: space.md } });
