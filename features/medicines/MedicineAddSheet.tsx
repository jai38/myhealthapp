// The "Add" choice sheet (M01 v1.1): Scan a Prescription, Schedule a Medicine or Supplement, Record a Medicine Taken.
// One component, so the Medications tab's Add button and Today's "Add Medication" Quick Action (owner's phone
// feedback, 30 Dec 2026) offer the same three choices, in the same words, to the same places.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../../design/components/Actions/Button';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';

export type AddChoice = 'scan' | 'schedule' | 'record';

/** Where each choice goes. The Medications tab and Today both use these. */
export const addChoiceHref: Record<AddChoice, '/add-record' | '/medicine/schedule' | '/medicine/record'> = {
  scan: '/add-record',
  schedule: '/medicine/schedule',
  record: '/medicine/record',
};

/** Pushes the screen for a choice. */
export function useAddChoiceNav(): (choice: AddChoice) => void {
  const router = useRouter();
  return (choice) => router.push(addChoiceHref[choice]);
}

export function MedicineAddSheet({
  visible,
  onClose,
  onChoose,
  testID = 'med-add-sheet',
  idPrefix = 'med-add',
}: {
  visible: boolean;
  onClose: () => void;
  onChoose: (choice: AddChoice) => void;
  testID?: string;
  /** Test ids of the rows: `${idPrefix}-scan`, `-schedule`, `-record`, `-cancel`. */
  idPrefix?: string;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('med.add.title')} testID={testID}>
      <View style={styles.choices}>
        <Choice testID={`${idPrefix}-scan`} icon="scan-outline" title={t('med.add.scan')} help={t('med.add.scanHelp')} onPress={() => onChoose('scan')} />
        <Choice testID={`${idPrefix}-schedule`} icon="calendar-outline" title={t('med.add.schedule')} help={t('med.add.scheduleHelp')} onPress={() => onChoose('schedule')} />
        <Choice testID={`${idPrefix}-record`} icon="checkmark-circle-outline" title={t('med.add.record')} help={t('med.add.recordHelp')} onPress={() => onChoose('record')} />
        <Button testID={`${idPrefix}-cancel`} label={t('common.cancel')} variant="text" fullWidth onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

function Choice({ icon, title, help, onPress, testID }: { icon: IconName; title: string; help: string; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={help} onPress={onPress} style={({ pressed }) => [styles.choice, pressed && styles.dim]}>
      <View style={[styles.choiceIcon, { backgroundColor: c.bg.tintBlue }]}>
        <Icon name={icon} size="md" color={c.action.blue} />
      </View>
      <View style={styles.fill}>
        <Text variant="bodyStrong" style={{ color: c.text.primary }}>
          {title}
        </Text>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {help}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choices: { gap: space.md, paddingBottom: space.lg },
  choice: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68 },
  choiceIcon: { width: 44, height: 44, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  dim: { opacity: 0.7 },
});
