// Shared parts for the HM-01 screens: a reading row, the type icon, the reading's details sheet, the
// delete confirm and the Fix a wrong unit sheet. Plain words only: no colour, icon or wording is ever
// chosen from a value (D3, AT-HM-08).
import { saveErrorText } from '../../services/api/save-error';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { Reading, ReadingType } from '../../services/measurements/measurements-types';
import { ErrorNote, LinkButton } from '../signin/SigninParts';
import {
  OFFERED_UNITS,
  contextLabel,
  hasFixedUnit,
  readingSpoken,
  sourceLine,
  typeTitle,
  unitLabel,
  valueText,
  whenText,
} from './measurementsModel';

export const TYPE_ICONS: Record<ReadingType, IconName> = {
  BLOOD_PRESSURE: 'heart',
  BLOOD_SUGAR: 'water',
  WEIGHT: 'body-outline',
  TEMPERATURE: 'flask-outline',
  PULSE: 'pulse-outline',
  SPO2: 'fitness',
  OTHER: 'clipboard-outline',
};

export function TypeIcon({ type }: { type: ReadingType }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.iconTile, { backgroundColor: c.bg.tintBlue }]}>
      <Icon name={TYPE_ICONS[type]} size="md" color={c.action.blue} />
    </View>
  );
}

/** One history row: value with its unit, date and time, timing, source, and a note mark. */
export function ReadingRow({ reading, now, onPress }: { reading: Reading; now: Date; onPress: () => void }) {
  const { color: c } = useTheme();
  const timing = contextLabel(reading.context);
  const meta = [whenText(reading, now), timing, reading.fromBloodPressure ? t('hm.pulseFromBp') : sourceLine(reading, now)].filter(Boolean).join(' · ');
  return (
    <Pressable testID={`hm-row-${reading.id}`} accessibilityRole="button" accessibilityLabel={readingSpoken(reading, now)} onPress={onPress} style={styles.row}>
      <View style={styles.rowText}>
        <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID={`hm-row-${reading.id}-value`}>
          {reading.type === 'OTHER' && reading.otherName ? `${reading.otherName} · ${valueText(reading)}` : valueText(reading)}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`hm-row-${reading.id}-meta`}>
          {meta}
        </Text>
      </View>
      {reading.notes ? <Icon name="document-text-outline" size="sm" color={c.text.tertiary} /> : null}
      <Icon name="chevron-forward" size="sm" color={c.text.tertiary} />
    </Pressable>
  );
}

// ---- The reading's details (§4) -------------------------------------------------------------------------

export interface DetailsSheetProps {
  reading: Reading | null;
  now: Date;
  onClose: () => void;
  onEdit: (r: Reading) => void;
  onDelete: (r: Reading) => void;
  onFixUnit: (r: Reading) => void;
  onOpenSource: (r: Reading) => void;
}

export function DetailsSheet({ reading: r, now, onClose, onEdit, onDelete, onFixUnit, onOpenSource }: DetailsSheetProps) {
  const { color: c } = useTheme();
  const line = (label: string, value: string, id: string) => (
    <View style={styles.detailLine} key={id}>
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {label}
      </Text>
      <Text variant="body" tabular style={{ color: c.text.primary }} testID={`hm-sheet-${id}`}>
        {value}
      </Text>
    </View>
  );
  return (
    <BottomSheet visible={r !== null} onClose={onClose} title={r ? typeTitle(r) : t('hm.sheet.title')} testID="hm-sheet">
      {r ? (
        <View style={styles.sheetBody}>
          <Text variant="title2" tabular style={{ color: c.text.primary }} testID="hm-sheet-value" accessibilityLabel={readingSpoken(r, now)}>
            {valueText(r)}
          </Text>
          {line(r.timeKnown ? t('hm.sheet.when') : t('hm.sheet.dateOnly'), r.timeKnown ? `${whenText(r, now)}` : whenText(r, now), 'when')}
          {contextLabel(r.context) ? line(t('hm.sheet.timing'), contextLabel(r.context)!, 'timing') : null}
          {r.type === 'BLOOD_PRESSURE' && r.pulse ? line(t('hm.type.pulse'), `${r.pulse} ${unitLabel('beats/min')}`, 'pulse') : null}
          {line(t('hm.sheet.source'), r.fromBloodPressure ? t('hm.pulseFromBp') : sourceLine(r, now), 'source')}
          {r.notes ? line(t('hm.sheet.notes'), r.notes, 'notes') : null}
          {r.canEdit ? (
            <View style={styles.actions}>
              <LinkButton testID="hm-sheet-edit" label={t('hm.detail.edit')} onPress={() => onEdit(r)} />
              {hasFixedUnit(r.type) ? <LinkButton testID="hm-sheet-fix-unit" label={t('hm.detail.fixUnit')} onPress={() => onFixUnit(r)} /> : null}
              <LinkButton testID="hm-sheet-delete" label={t('hm.detail.delete')} tone="danger" onPress={() => onDelete(r)} />
            </View>
          ) : r.sourceRecordId ? (
            <View style={styles.actions}>
              <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-sheet-doctor-note">
                {t('hm.sheet.doctorNote')}
              </Text>
              <LinkButton testID="hm-sheet-open-source" label={t('hm.detail.open')} onPress={() => onOpenSource(r)} />
            </View>
          ) : r.fromBloodPressure ? (
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('hm.pulseFromBp')}
            </Text>
          ) : null}
        </View>
      ) : null}
    </BottomSheet>
  );
}

export function DeleteDialog({ visible, onConfirm, onCancel }: { visible: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Dialog
      visible={visible}
      testID="hm-delete"
      title={t('hm.delete.title')}
      primaryLabel={t('hm.delete.confirm')}
      onPrimary={onConfirm}
      destructive
      secondaryLabel={t('hm.delete.cancel')}
      onSecondary={onCancel}
      onClose={onCancel}
    />
  );
}

// ---- Fix a wrong unit (§12.2, §14.3): a relabel, never a conversion ------------------------------------------

export interface FixUnitSheetProps {
  reading: Reading | null;
  /** The person's first reading of this type: ask "Use kg from now on?". */
  isFirstOfType: boolean;
  work: 'idle' | 'saving' | 'failed';
  onSave: (unit: string, useFromNowOn: boolean) => void;
  onClose: () => void;
  /** The server asked for a second look at the number after the relabel: "Check this number." */
  check?: { unit: string; lines: string[]; useFromNowOn: boolean } | null;
  onSaveAnyway?: () => void;
}

export function FixUnitSheet({ reading: r, isFirstOfType, work, onSave, onClose, check, onSaveAnyway }: FixUnitSheetProps) {
  const { color: c } = useTheme();
  const [unit, setUnit] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const chosen = unit ?? r?.unit ?? null;
  const changed = r !== null && chosen !== null && chosen !== r.unit;
  const reset = () => {
    setUnit(null);
    setAsking(false);
    onClose();
  };
  return (
    <>
      <BottomSheet
        visible={r !== null && !asking}
        onClose={reset}
        title={t('hm.unitFix.title')}
        testID="hm-fix-unit"
        confirm={{
          label: work === 'saving' ? t('hm.add.saving') : t('hm.unitFix.save'),
          onPress: () => (isFirstOfType ? setAsking(true) : onSave(chosen!, false)),
          disabled: !changed || work === 'saving',
        }}
      >
        {r ? (
          <View style={styles.sheetBody}>
            <Text variant="body" style={{ color: c.text.secondary }}>
              {t('hm.unitFix.body', { value: r.value })}
            </Text>
            <Text variant="caption" style={{ color: c.text.secondary }} testID="hm-fix-unit-current">
              {t('hm.unitFix.currentIs', { unit: unitLabel(r.unit) })}
            </Text>
            {changed && chosen ? (
              <Text variant="bodyStrong" style={{ color: c.text.primary }} testID="hm-fix-unit-preview">
                {t('hm.unitFix.preview', { value: r.value, from: unitLabel(r.unit), to: unitLabel(chosen) })}
              </Text>
            ) : null}
            <ChipGroup
              testID="hm-fix-unit-choice"
              options={OFFERED_UNITS[r.type].map((u) => ({ value: u, label: unitLabel(u) }))}
              selected={chosen ? [chosen] : []}
              onChange={(next) => setUnit(next[0] ?? null)}
            />
            {check ? (
              <View style={styles.sheetBody} testID="hm-fix-unit-check">
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t('hm.check.title')}
                </Text>
                {check.lines.map((line) => (
                  <Text key={line} variant="body" style={{ color: c.text.secondary }}>
                    {line}
                  </Text>
                ))}
                <LinkButton testID="hm-fix-unit-save-anyway" label={t('hm.check.saveAnyway')} onPress={() => onSaveAnyway?.()} />
              </View>
            ) : null}
            {work === 'failed' ? <ErrorNote testID="hm-fix-unit-failed" body={saveErrorText('hm.unitFix.failed')} /> : null}
          </View>
        ) : null}
      </BottomSheet>
      <Dialog
        visible={r !== null && asking}
        testID="hm-use-unit"
        title={t('hm.unitFix.useFromNow', { unit: chosen ? unitLabel(chosen) : '' })}
        primaryLabel={t('hm.unitFix.yes')}
        onPrimary={() => {
          setAsking(false);
          onSave(chosen!, true);
        }}
        secondaryLabel={t('hm.unitFix.no')}
        onSecondary={() => {
          setAsking(false);
          onSave(chosen!, false);
        }}
        onClose={() => setAsking(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  iconTile: { width: 40, height: 40, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin + 8, paddingHorizontal: space.lg, paddingVertical: space.sm },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  sheetBody: { gap: space.md, paddingTop: space.sm, paddingBottom: space.lg },
  detailLine: { gap: 2 },
  actions: { gap: space.xs },
});
