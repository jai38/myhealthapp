// PR-03 Sheets B and C: Height and Blood group. Each is a bottom sheet with Cancel and Save in its
// header, and "Remove …" in red text only when a value is set. Each shows the one history line when the
// value has changed before: "Last changed 3 Dec · was 167 cm" (D13).
//
// Weight is not edited here: it is a dated reading in Health Measurements (HM-01 §11.2, Phase 9 D12).
//
// A value is checked against its limits before it is sent. Out of range is refused, never
// rounded or guessed (rule 13). A failed save keeps what was typed (PR-03 §5).
import { saveErrorText } from '../../services/api/save-error';
import { maxFontScaleFor } from '../../design/typography';
import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { PrimaryButton } from '../../design/components/Glass';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { BloodGroup, HealthProfile, HealthProfilePatch } from '../../services/profile/health-profile-types';
import {
  BLOOD_GROUPS,
  BLOOD_GROUP_LABELS,
  BLOOD_GROUP_SPOKEN,
} from '../healthProfile/healthProfileModel';
import { ErrorNote, LinkButton } from '../signin/SigninParts';
import { ChangedElsewhereBanner } from '../system/ChangedElsewhere';
import { heightFormFrom, heightFromForm, lastChangedLine, switchHeightForm, type HeightForm } from './profileModel';

export type SaveStatus = 'idle' | 'saving' | 'failed';

interface SheetProps {
  visible: boolean;
  profile: HealthProfile | null;
  /** For the history line's date. */
  now?: Date;
  status: SaveStatus;
  /** D15: the save was refused because the details changed on another device: the banner shows inside the sheet. */
  changedElsewhere?: { changed: boolean; onRefresh: () => void };
  onSave: (patch: HealthProfilePatch) => void;
  onClose: () => void;
}

function SaveFailed({ onRetry, testID }: { onRetry: () => void; testID: string }) {
  return (
    <View style={styles.stack}>
      <ErrorNote testID={testID} body={saveErrorText('pr3.saveFailed')} />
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

/** The board's order: Save (the main button), then Cancel as a quiet link, then the red Remove under them. */
function SaveActions({ testID, saving, disabled, onSave, onCancel }: { testID: string; saving: boolean; disabled: boolean; onSave: () => void; onCancel: () => void }) {
  return (
    <View style={styles.stack}>
      <PrimaryButton testID={`${testID}-confirm`} label={saving ? t('s04.saving') : t('pr3.save')} onPress={onSave} disabled={saving || disabled} />
      <LinkButton testID={`${testID}-cancel`} label={t('common.cancel')} onPress={onCancel} />
    </View>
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
        maxFontSizeMultiplier={maxFontScaleFor('body')}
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

export function HeightSheet({ visible, profile, now = new Date(), status, onSave, onClose, initialForm, changedElsewhere }: SheetProps & { initialForm?: HeightForm }) {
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
    >
      <View style={styles.body}>
        {changedElsewhere?.changed ? <ChangedElsewhereBanner prefix="health" onRefresh={changedElsewhere.onRefresh} /> : null}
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
        <HistoryLine line={lastChangedLine(profile?.changes?.height, 'height', now)} testID="height-history" />
        {error ? <ValueError message={error} testID="height-error" /> : null}
        {status === 'failed' ? <SaveFailed testID="height-save-failed" onRetry={save} /> : null}
        <SaveActions testID="height-sheet" saving={status === 'saving'} disabled={false} onSave={save} onCancel={onClose} />
        {hasValue ? <RemoveLink testID="height-remove" label={t('pr3.removeHeight')} onPress={() => onSave({ height: null })} /> : null}
      </View>
    </BottomSheet>
  );
}

/** "Last changed 3 Dec · was 167 cm": shown only when the value has changed before. */
function HistoryLine({ line, testID }: { line: string | null; testID: string }) {
  const { color: c } = useTheme();
  if (line === null) return null;
  return (
    <Text variant="caption" style={{ color: c.text.secondary }} testID={testID}>
      {line}
    </Text>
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

// ---- Blood group ----------------------------------------------------------------------------------------

export function BloodGroupSheet({ visible, profile, now = new Date(), status, onSave, onClose, initial, changedElsewhere }: SheetProps & { initial?: BloodGroup | null }) {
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
    >
      <View style={styles.body}>
        {changedElsewhere?.changed ? <ChangedElsewhereBanner prefix="health" onRefresh={changedElsewhere.onRefresh} /> : null}
        <View accessibilityRole="radiogroup" accessibilityLabel={t('s04.bloodGroup')} style={styles.chips}>
          {BLOOD_GROUPS.map((g) => chip(g, BLOOD_GROUP_LABELS[g], t(BLOOD_GROUP_SPOKEN[g])))}
          {chip('UNKNOWN', t('s04.bloodUnknown'), t('s04.bloodUnknown'), true)}
        </View>
        <HistoryLine line={lastChangedLine(profile?.changes?.bloodGroup, 'bloodGroup', now)} testID="blood-history" />
        {status === 'failed' ? <SaveFailed testID="blood-save-failed" onRetry={save} /> : null}
        <SaveActions testID="blood-sheet" saving={status === 'saving'} disabled={value === null} onSave={save} onCancel={onClose} />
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
