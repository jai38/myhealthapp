// R-DOC-02 · "Add to Health Measurements" (Plan v2 Phase 9 T10, D11, AT-HM-06). A saved consultation lists the
// vital signs the person has CHECKED, each with an Add button. Unchecked, unclear or removed vitals are not
// listed and never get the button (D1). Add opens a sheet prefilled with the value as written; the person picks
// the type (a vital's name is never mapped to a type by guess) and confirms. The reading is made by the server
// as "Recorded by Dr …", dated at the checked visit date. Nothing is created without that tap (rule 10), the
// patient id is never sent (rule 3), and no value is logged (rule 8).
import { saveErrorText } from '../../services/api/save-error';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { GlassCard } from '../../design/components/Glass';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { ReadingType } from '../../services/measurements/measurements-types';
import { fromRecordApi, type FromRecordApi, type FromRecordBody } from '../../services/measurements/lab-service';
import { refusalOf } from '../../services/measurements/measurements-service';
import type { Flag } from '../../services/measurements/measurements-types';
import type { Reading as RecordReading, ReadingItem } from '../../services/records/reading-types';
import { isChecked, valueOf } from '../reading/readingModel';
import { Field } from '../signin/SigninParts';
import { TYPE_KEYS, TYPE_ORDER, checkLines, cleanNumber, newDraft } from '../measurements/measurementsModel';
import { recordsStyles } from './RecordsParts';

export interface VitalItem {
  itemId: string;
  name: string | null;
  value: string | null;
  unit: string | null;
  /** The vital as the doctor wrote it: "BP 128/82 mmHg". */
  text: string;
}

/**
 * The checked vitals of a saved consultation, and nothing else (D11): the server refuses any other item with a
 * 404, so the app never offers one. A removed or unchecked item is not here.
 */
export function checkedVitals(reading: Pick<RecordReading, 'items'> | null, doc: { documentType: string | null; saved: boolean; isRestricted: boolean }): VitalItem[] {
  if (!reading || doc.documentType !== 'consultation' || !doc.saved || doc.isRestricted) return [];
  return reading.items
    .filter((i: ReadingItem) => i.kind === 'vital' && i.state !== 'removed' && isChecked(i.state))
    .map((i) => {
      const name = valueOf(i, 'name');
      const value = valueOf(i, 'value');
      const unit = valueOf(i, 'unit');
      return { itemId: i.id, name, value, unit, text: [name, value, unit].filter(Boolean).join(' ') };
    })
    .filter((v) => v.text !== '');
}

const BP = /^\s*(\d{1,3})\s*\/\s*(\d{1,3})\s*$/;

interface Draft {
  type: ReadingType | null;
  value: string;
  systolic: string;
  diastolic: string;
  unit: string;
  otherName: string;
}

const isNumber = (s: string) => /^\d{1,6}(\.\d{1,3})?$/.test(s.trim()) && Number(s) > 0;

export function canAdd(d: Draft): boolean {
  if (d.type === null || d.unit.trim() === '') return false;
  if (d.type === 'BLOOD_PRESSURE') return isNumber(d.systolic) && isNumber(d.diastolic);
  if (d.type === 'OTHER') return d.otherName.trim() !== '' && isNumber(d.value);
  return isNumber(d.value);
}

export function bodyOf(item: VitalItem, d: Draft, extra: { saveAnyway?: boolean } = {}): FromRecordBody {
  const type = d.type!;
  const body: FromRecordBody = { itemId: item.itemId, type, unit: d.unit.trim() };
  if (type === 'BLOOD_PRESSURE') {
    body.systolic = d.systolic.trim();
    body.diastolic = d.diastolic.trim();
  } else {
    body.value = d.value.trim();
    if (type === 'OTHER') body.otherName = d.otherName.trim();
  }
  if (extra.saveAnyway) body.saveAnyway = true;
  return body;
}

const startDraft = (item: VitalItem): Draft => ({ type: null, value: cleanNumber(item.value ?? ''), systolic: '', diastolic: '', unit: item.unit ?? '', otherName: item.name ?? '' });

/** Picking a type keeps what is typed; a blood pressure written as "128/82" fills its two boxes. */
const withType = (d: Draft, item: VitalItem, type: ReadingType): Draft => {
  const m = BP.exec(item.value ?? '');
  return { ...d, type, ...(type === 'BLOOD_PRESSURE' && m && d.systolic === '' && d.diastolic === '' ? { systolic: m[1]!, diastolic: m[2]! } : {}) };
};

type Notice = { kind: 'check'; flags: Flag[] } | { kind: 'noDate' } | { kind: 'failed' } | null;

export interface RecordVitalsProps {
  vitals: readonly VitalItem[];
  api?: FromRecordApi;
  now?: () => Date;
}

export function RecordVitals({ vitals, api = fromRecordApi, now = () => new Date() }: RecordVitalsProps) {
  const { color: c } = useTheme();
  const [adding, setAdding] = useState<VitalItem | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [work, setWork] = useState<'idle' | 'saving'>('idle');
  const [done, setDone] = useState<Record<string, 'added' | 'already'>>({});

  if (vitals.length === 0) return null;

  const close = () => {
    setAdding(null);
    setDraft(null);
    setNotice(null);
    setWork('idle');
  };
  const open = (item: VitalItem) => {
    setAdding(item);
    setDraft(startDraft(item));
    setNotice(null);
  };
  const submit = async (saveAnyway = false) => {
    if (!adding || !draft || !canAdd(draft) || work === 'saving') return;
    setWork('saving');
    setNotice(null);
    try {
      await api.add(bodyOf(adding, draft, { saveAnyway }));
      setDone((m) => ({ ...m, [adding.itemId]: 'added' }));
      close();
    } catch (e) {
      const refusal = refusalOf(e);
      setWork('idle');
      if (refusal.kind === 'duplicate') {
        // Adding the same item again is refused: it is already in Health Measurements.
        setDone((m) => ({ ...m, [adding.itemId]: 'already' }));
        close();
      } else if (refusal.kind === 'check') setNotice({ kind: 'check', flags: refusal.flags });
      else if (refusal.kind === 'time') setNotice({ kind: 'noDate' });
      else setNotice({ kind: 'failed' });
    }
  };

  const lines =
    notice?.kind === 'check' && draft?.type
      ? checkLines(notice.flags, { ...newDraft(now(), draft.type), value: draft.value, systolic: draft.systolic, diastolic: draft.diastolic }, draft.unit.trim())
      : [];

  return (
    <View style={recordsStyles.section} testID="rec02-vitals">
      <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
        {t('rec.vitals.title')}
      </Text>
      <Text variant="callout" style={{ color: c.text.secondary }}>
        {t('rec.vitals.lead')}
      </Text>
      <GlassCard>
        <View style={styles.list}>
          {vitals.map((v) => {
            const state = done[v.itemId];
            return (
              <View key={v.itemId} style={styles.item} testID={`rec02-vital-${v.itemId}`}>
                <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID={`rec02-vital-${v.itemId}-text`}>
                  {v.text}
                </Text>
                {state ? (
                  <Text variant="callout" style={{ color: c.text.secondary }} testID={`rec02-vital-${v.itemId}-done`}>
                    {t(state === 'added' ? 'rec.vitals.added' : 'rec.vitals.alreadyAdded')}
                  </Text>
                ) : (
                  <Button testID={`rec02-vital-add-${v.itemId}`} label={t('rec.vitals.add')} variant="secondary" onPress={() => open(v)} />
                )}
              </View>
            );
          })}
        </View>
      </GlassCard>

      <BottomSheet
        visible={adding !== null && draft !== null}
        onClose={close}
        title={t('rec.vitals.addTitle')}
        confirm={{ label: t('rec.vitals.confirm'), onPress: () => void submit(), disabled: !draft || !canAdd(draft) || work === 'saving' || notice?.kind === 'check' }}
        testID="rec02-vital-sheet"
      >
        {adding && draft ? (
          <View style={styles.sheet}>
            <Text variant="callout" style={{ color: c.text.secondary }} testID="rec02-vital-as-written">
              {t('rec.vitals.asWritten', { text: adding.text })}
            </Text>
            <ChipGroup
              testID="rec02-vital-type"
              label={t('rec.vitals.pickType')}
              options={TYPE_ORDER.map((type) => ({ value: type, label: t(TYPE_KEYS[type]) }))}
              selected={draft.type ? [draft.type] : []}
              onChange={(next) => next[0] && setDraft(withType(draft, adding, next[0] as ReadingType))}
            />
            {draft.type === 'BLOOD_PRESSURE' ? (
              <>
                <Field testID="rec02-vital-systolic" label={t('rec.vitals.systolic')} value={draft.systolic} keyboardType="decimal-pad" onChangeText={(v) => setDraft({ ...draft, systolic: cleanNumber(v) })} />
                <Field testID="rec02-vital-diastolic" label={t('rec.vitals.diastolic')} value={draft.diastolic} keyboardType="decimal-pad" onChangeText={(v) => setDraft({ ...draft, diastolic: cleanNumber(v) })} />
              </>
            ) : draft.type !== null ? (
              <>
                {draft.type === 'OTHER' ? <Field testID="rec02-vital-name" label={t('hm.add.otherNamePlaceholder')} value={draft.otherName} onChangeText={(v) => setDraft({ ...draft, otherName: v })} /> : null}
                <Field testID="rec02-vital-value" label={t('rec.vitals.valueLabel')} value={draft.value} keyboardType="decimal-pad" onChangeText={(v) => setDraft({ ...draft, value: cleanNumber(v) })} />
              </>
            ) : null}
            {draft.type !== null ? <Field testID="rec02-vital-unit" label={t('rec.vitals.unitLabel')} value={draft.unit} onChangeText={(v) => setDraft({ ...draft, unit: v })} /> : null}
            <Text variant="caption" style={{ color: c.text.secondary }}>
              {t('rec.vitals.source')}
            </Text>

            {notice?.kind === 'check' ? (
              <View style={styles.check} testID="rec02-vital-check" accessibilityRole="alert">
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t('hm.check.title')}
                </Text>
                {lines.map((line) => (
                  <Text key={line} variant="callout" style={{ color: c.text.secondary }}>
                    {line}
                  </Text>
                ))}
                <Button testID="rec02-vital-edit" label={t('hm.check.edit')} variant="secondary" onPress={() => setNotice(null)} />
                <Button testID="rec02-vital-save-anyway" label={t('hm.check.saveAnyway')} variant="secondary" onPress={() => void submit(true)} />
              </View>
            ) : null}
            {notice?.kind === 'noDate' ? (
              <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-vital-no-date">
                {t('rec.vitals.noVisitDate')}
              </Text>
            ) : null}
            {notice?.kind === 'failed' ? (
              <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-vital-failed">
                {saveErrorText('rec.vitals.failed')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  item: { gap: space.sm },
  sheet: { gap: space.md, paddingVertical: space.sm },
  check: { gap: space.sm },
});
