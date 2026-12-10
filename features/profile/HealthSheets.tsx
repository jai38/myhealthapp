// PR-03 Sheets B, C and the weight sheet: Height, Blood group and Weight. Each is a bottom sheet
// with Cancel and Save in its header, and "Remove …" in red text only when a value is set.
//
// Weight: PR-03 §5 says weight is read from Health Measurements (HM-01), which is not built yet.
// Until it is, the health profile's own weight (S04) is edited here, in the unit the person used.
//
// A value is checked against its limits before it is sent. Out of range is refused, never
// rounded or guessed (rule 13). A failed save keeps what was typed (PR-03 §5).
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { BloodGroup, HealthProfile, HealthProfilePatch, WeightUnit } from '../../services/profile/health-profile-types';
import {
  BLOOD_GROUPS,
  BLOOD_GROUP_LABELS,
  BLOOD_GROUP_SPOKEN,
  formFromProfile,
  setWeightText,
  switchWeightUnit,
  weightEntry,
  type S04Form,
} from '../healthProfile/healthProfileModel';
import { ErrorNote, LinkButton } from '../signin/SigninParts';
import { heightFormFrom, heightFromForm, switchHeightForm, type HeightForm } from './profileModel';

export type SaveStatus = 'idle' | 'saving' | 'failed';

interface SheetProps {
  visible: boolean;
  profile: HealthProfile | null;
  status: SaveStatus;
  onSave: (patch: HealthProfilePatch) => void;
  onClose: () => void;
}

function SaveFailed({ onRetry, testID }: { onRetry: () => void; testID: string }) {
  return (
    <View style={styles.stack}>
      <ErrorNote testID={testID} body={t('pr3.saveFailed')} />
      <LinkButton testID={`${testID}-retry`} label={t('pr3.tryAgain')} onPress={onRetry} />
    </View>
  );
}

function ValueError({ message, testID }: { message: string; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="caption" accessibilityRole="alert" style={{ color: c.text.error }} testID={testID}>
      {message}
    </Text>
  );
}

function RemoveLink({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return <LinkButton testID={testID} label={label} tone="danger" onPress={onPress} />;
}

/** A number box with its unit on the right. */
function NumberBox({
  testID,
  label,
  value,
  unit,
  onChangeText,
  hasError,
  maxLength = 5,
}: {
  testID: string;
  label: string;
  value: string;
  unit: string;
  onChangeText: (text: string) => void;
  hasError: boolean;
  maxLength?: number;
}) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.box, { backgroundColor: c.bg.surface, borderColor: hasError ? c.text.error : c.bg.divider }]}>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        inputMode="decimal"
        maxLength={maxLength}
        placeholderTextColor={c.text.tertiary}
        style={[styles.input, { color: c.text.primary }]}
      />
      <Text variant="body" style={{ color: c.text.tertiary }}>
        {unit}
      </Text>
    </View>
  );
}

// ---- Height ------------------------------------------------------------------------------------------

export function HeightSheet({ visible, profile, status, onSave, onClose, initialForm }: SheetProps & { initialForm?: HeightForm }) {
  const [form, setForm] = useState<HeightForm>(() => initialForm ?? heightFormFrom(profile));
  const [tried, setTried] = useState(initialForm !== undefined);
  const result = heightFromForm(form);
  const error = tried && !result.ok ? t(result.error) : null;
  const hasValue = profile?.heightCm != null;

  const save = () => {
    setTried(true);
    if (result.ok) onSave({ height: result.value });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('s04.height')}
      testID="height-sheet"
      confirm={{ label: status === 'saving' ? t('s04.saving') : t('pr3.save'), onPress: save, disabled: status === 'saving' }}
    >
      <View style={styles.body}>
        <SegmentedControl
          testID="height-unit"
          options={[
            { value: 'cm', label: t('s04.unit.cm') },
            { value: 'ftin', label: t('pr3.unitFtIn') },
          ]}
          value={form.unit}
          onChange={(unit) => setForm(switchHeightForm(form, unit))}
        />
        {form.unit === 'cm' ? (
          <NumberBox testID="height-cm" label={`${t('s04.height')}, ${t('s04.unit.cm')}`} value={form.cm} unit={t('s04.unit.cm')} hasError={error !== null} onChangeText={(cm) => setForm({ ...form, cm })} />
        ) : (
          <View style={styles.pair}>
            <View style={styles.pairCell}>
              <NumberBox testID="height-ft" label={t('pr3.feet')} value={form.ft} unit={t('pr3.unitFt')} hasError={error !== null} maxLength={2} onChangeText={(ft) => setForm({ ...form, ft })} />
            </View>
            <View style={styles.pairCell}>
              <NumberBox testID="height-in" label={t('pr3.inches')} value={form.inches} unit={t('s04.unit.in')} hasError={error !== null} onChangeText={(inches) => setForm({ ...form, inches })} />
            </View>
          </View>
        )}
        <HintText>{t('pr3.heightHint')}</HintText>
        {error ? <ValueError message={error} testID="height-error" /> : null}
        {status === 'failed' ? <SaveFailed testID="height-save-failed" onRetry={save} /> : null}
        {hasValue ? <RemoveLink testID="height-remove" label={t('pr3.removeHeight')} onPress={() => onSave({ height: null })} /> : null}
      </View>
    </BottomSheet>
  );
}

function HintText({ children }: { children: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="caption" style={{ color: c.text.secondary }}>
      {children}
    </Text>
  );
}

// ---- Weight ------------------------------------------------------------------------------------------

export function WeightSheet({ visible, profile, status, onSave, onClose, initialForm }: SheetProps & { initialForm?: S04Form }) {
  const [form, setForm] = useState<S04Form>(() => initialForm ?? formFromProfile(profile));
  const [tried, setTried] = useState(initialForm !== undefined);
  const entry = weightEntry(form);
  const error = tried && entry === 'invalid' ? t(form.weightUnit === 'lb' ? 's04.errorWeightLb' : 's04.errorWeightKg') : null;
  const hasValue = profile?.weightKg != null;

  const save = () => {
    setTried(true);
    if (entry !== 'invalid') onSave({ weight: entry });
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('s04.weight')}
      testID="weight-sheet"
      confirm={{ label: status === 'saving' ? t('s04.saving') : t('pr3.save'), onPress: save, disabled: status === 'saving' }}
    >
      <View style={styles.body}>
        <SegmentedControl
          testID="weight-unit"
          options={(['kg', 'lb'] as WeightUnit[]).map((u) => ({ value: u, label: t(`s04.unit.${u}` as 's04.unit.kg') }))}
          value={form.weightUnit}
          onChange={(unit) => setForm(switchWeightUnit(form, unit))}
        />
        <NumberBox
          testID="weight-value"
          label={`${t('s04.weight')}, ${t(`s04.unit.${form.weightUnit}` as 's04.unit.kg')}`}
          value={form.weightText}
          unit={t(`s04.unit.${form.weightUnit}` as 's04.unit.kg')}
          hasError={error !== null}
          onChangeText={(text) => setForm(setWeightText(form, text))}
        />
        {error ? <ValueError message={error} testID="weight-error" /> : null}
        {status === 'failed' ? <SaveFailed testID="weight-save-failed" onRetry={save} /> : null}
        {hasValue ? <RemoveLink testID="weight-remove" label={t('pr3.removeWeight')} onPress={() => onSave({ weight: null })} /> : null}
      </View>
    </BottomSheet>
  );
}

// ---- Blood group ----------------------------------------------------------------------------------------

export function BloodGroupSheet({ visible, profile, status, onSave, onClose, initial }: SheetProps & { initial?: BloodGroup | null }) {
  const { color: c } = useTheme();
  const saved = profile?.bloodGroup ?? null;
  const [value, setValue] = useState<BloodGroup | null>(initial === undefined ? saved : initial);
  const save = () => {
    if (value !== null) onSave({ bloodGroup: value });
  };

  const chip = (group: BloodGroup, label: string, spoken: string, wide = false) => {
    const selected = value === group;
    return (
      <Pressable
        key={group}
        testID={`blood-${group}`}
        accessibilityRole="radio"
        accessibilityLabel={spoken}
        accessibilityState={{ checked: selected }}
        onPress={() => setValue(group)}
        style={[
          styles.chip,
          wide && styles.chipWide,
          { backgroundColor: selected ? c.bg.tintBlue : c.bg.surface, borderColor: selected ? c.action.blue : c.bg.divider },
        ]}
      >
        <Text variant="bodyStrong" numberOfLines={1} style={{ color: selected ? c.action.blue : c.text.primary }}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('s04.bloodGroup')}
      testID="blood-sheet"
      confirm={{ label: status === 'saving' ? t('s04.saving') : t('pr3.save'), onPress: save, disabled: status === 'saving' || value === null }}
    >
      <View style={styles.body}>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('s04.bloodGroup')} style={styles.chips}>
          {BLOOD_GROUPS.map((g) => chip(g, BLOOD_GROUP_LABELS[g], t(BLOOD_GROUP_SPOKEN[g])))}
          {chip('UNKNOWN', t('s04.bloodUnknown'), t('s04.bloodUnknown'), true)}
        </View>
        {status === 'failed' ? <SaveFailed testID="blood-save-failed" onRetry={save} /> : null}
        {saved !== null ? <RemoveLink testID="blood-remove" label={t('pr3.removeBlood')} onPress={() => onSave({ bloodGroup: null })} /> : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingTop: space.sm, paddingBottom: space.lg },
  stack: { gap: space.xs },
  box: {
    flex: 1,
    minWidth: 0,
    height: 52,
    borderRadius: radius.input,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    gap: space.sm,
  },
  input: { flex: 1, minWidth: 0, fontSize: 17, height: '100%' },
  pair: { flexDirection: 'row', gap: space.sm },
  pairCell: { flex: 1, minWidth: 0, flexDirection: 'row' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexBasis: '22%',
    flexGrow: 1,
    minHeight: size.touchMin,
    borderRadius: radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
  },
  chipWide: { flexBasis: '100%' },
});
