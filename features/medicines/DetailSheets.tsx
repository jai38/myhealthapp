// M02 sheets: Pause, Stop (with the "what will happen" review), Extend, Mark as Completed, Edit
// Details (D7), Log a Dose (when needed) and Delete. Each commits only on its own button, and a
// dose is logged only by the explicit "Log Dose" tap (rules 10 and 14). Local field state lives here.
import React, { useEffect, useState } from 'react';
import { ChangedElsewhereBanner, RefreshLoseSheet, type ChangedElsewhereState } from '../system/ChangedElsewhere';
import { StyleSheet, View } from 'react-native';
import { Dialog } from '../../design/components/Containers/Dialog';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Text } from '../../design/components/Foundations/Text';
import { Button } from '../../design/components/Actions/Button';
import { PrimaryButton } from '../../design/components/Glass';
import { ChipGroup } from '../../design/components/Inputs/ChipGroup';
import { DateField } from '../../design/components/Inputs/DateField';
import { SelectSheet } from '../../design/components/Inputs/SelectSheet';
import { TextField } from '../../design/components/Inputs/TextField';
import { MultilineField } from '../../design/components/Inputs/MultilineField';
import { TimeWheel } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { PartialDate } from '../../design/components/Inputs/partialDate';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t, type StringKey } from '../../design/strings';
import type { CourseDetail, EditDetailsBody, Kind } from '../../services/medicines/medicine-types';
import { isoToPartial, isRealDate, partialToIso } from './medicineFormat';
import { FORMS } from './scheduleModel';

export type DetailSheet = 'startQuestion' | 'pause' | 'stop' | 'extend' | 'complete' | 'edit' | 'log' | 'delete';

export interface DetailSheetsProps {
  sheet: DetailSheet | null;
  course: CourseDetail;
  today: string;
  nowMs: number;
  working: boolean;
  failed: boolean;
  /** Plain words for a refusal the person can act on; else the general line. */
  failedText?: string | null;
  onClose: () => void;
  onPause: (reason: string) => void;
  onStop: (input: { stoppedOn: string; reason: string }) => void;
  onExtend: (endDate: string) => void;
  onComplete: () => void;
  onEdit: (body: EditDetailsBody) => void;
  /** `actualAt` undefined means "Just now": the server stamps the time. */
  onLog: (actualAt?: string) => void;
  onDelete: () => void;
  /** Sheet U, "Yes, I’m Taking It": on to Set up tracking. Nothing is sent from here. */
  onStartYes: () => void;
  /** D15: Edit Details was refused because the medicine changed on another device. */
  changedElsewhere?: ChangedElsewhereState;
  /** Tells the screen whether Edit Details holds unsaved changes (the refresh sheet asks first). */
  onEditDirty?: (dirty: boolean) => void;
}

const hour12 = (h: number) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;

function Failed({ show, text }: { show: boolean; text?: string | null }) {
  const { color: c } = useTheme();
  return show ? (
    <Text variant="callout" style={{ color: c.text.error }} testID="med-sheet-failed" accessibilityRole="alert">
      {text ?? t('med.detail.workFailed')}
    </Text>
  ) : null;
}

function Bullets({ lines }: { lines: string[] }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.bullets}>
      {lines.map((l) => (
        <View key={l} style={styles.bullet}>
          <Icon name="checkmark-circle-outline" size="sm" color={c.text.secondary} />
          <Text variant="body" style={{ color: c.text.primary, flex: 1 }}>
            {l}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function DetailSheets(p: DetailSheetsProps) {
  const name = p.course.nameAsWritten;
  return (
    <>
      {p.sheet === 'startQuestion' ? <StartQuestionSheet {...p} name={name} /> : null}
      {p.sheet === 'pause' ? <PauseSheet {...p} name={name} /> : null}
      {p.sheet === 'stop' ? <StopSheet {...p} name={name} /> : null}
      {p.sheet === 'extend' ? <ExtendSheet {...p} name={name} /> : null}
      {p.sheet === 'edit' ? <EditSheet key={p.course.updatedAt} {...p} /> : null}
      {p.sheet === 'edit' && p.changedElsewhere ? <RefreshLoseSheet prefix="med-edit" state={p.changedElsewhere} /> : null}
      {p.sheet === 'log' ? <LogSheet {...p} name={name} /> : null}
      <Dialog
        visible={p.sheet === 'complete'}
        title={t('med.complete.title', { name })}
        body={t('med.complete.body')}
        primaryLabel={t('med.complete.confirm')}
        onPrimary={p.onComplete}
        secondaryLabel={t('med.cancel')}
        onClose={p.onClose}
        testID="med-complete-dialog"
      />
      <Dialog
        visible={p.sheet === 'delete'}
        title={t('med.delete.title', { name })}
        body={t('med.delete.body')}
        primaryLabel={t('med.delete.confirm')}
        onPrimary={p.onDelete}
        secondaryLabel={t('med.cancel')}
        destructive
        onClose={p.onClose}
        testID="med-delete-dialog"
      />
    </>
  );
}

/** Sheet U (M02 §3): "Are you taking X now?" Yes goes on to set up tracking. No and Not Sure change nothing. */
function StartQuestionSheet(p: DetailSheetsProps & { name: string }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible onClose={p.onClose} title={t('med.startQ.title', { name: p.name })} testID="med-start-question">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('med.startQ.body')}
        </Text>
        <PrimaryButton testID="med-start-yes" label={t('med.startQ.yes')} onPress={p.onStartYes} />
        <Button testID="med-start-no" label={t('med.startQ.no')} variant="secondary" fullWidth onPress={p.onClose} />
        <Button testID="med-start-notsure" label={t('med.startQ.notSure')} variant="text" fullWidth onPress={p.onClose} />
      </View>
    </BottomSheet>
  );
}

function PauseSheet(p: DetailSheetsProps & { name: string }) {
  const [reason, setReason] = useState('');
  return (
    <BottomSheet
      visible
      onClose={p.onClose}
      title={t('med.pause.title', { name: p.name })}
      confirm={{ label: t('med.pause.confirm'), onPress: () => p.onPause(reason.trim()), disabled: p.working }}
      testID="med-pause-sheet"
    >
      <View style={styles.body}>
        <Bullets lines={[t('med.pause.a'), t('med.pause.b'), t('med.pause.c')]} />
        <TextField testID="med-pause-reason" label={t('med.pause.reason')} value={reason} onChangeText={setReason} maxLength={500} />
        <Failed show={p.failed} text={p.failedText} />
      </View>
    </BottomSheet>
  );
}

function StopSheet(p: DetailSheetsProps & { name: string }) {
  const [date, setDate] = useState<PartialDate | null>(isoToPartial(p.today));
  const [reason, setReason] = useState('');
  const iso = partialToIso(date);
  const future = iso !== null && iso > p.today;
  const valid = iso !== null && isRealDate(iso) && !future;
  return (
    <BottomSheet
      visible
      onClose={p.onClose}
      title={t('med.stop.title', { name: p.name })}
      confirm={{ label: t('med.stop.confirm'), onPress: () => valid && p.onStop({ stoppedOn: iso as string, reason: reason.trim() }), disabled: !valid || p.working }}
      testID="med-stop-sheet"
    >
      <View style={styles.body}>
        <Bullets lines={[t('med.stop.a', { name: p.name }), t('med.stop.b'), t('med.stop.c'), t('med.stop.d')]} />
        <DateField testID="med-stop-date" label={t('med.stop.from')} value={date} onChange={setDate} helper={future ? t('med.stop.dateFuture') : undefined} />
        <TextField testID="med-stop-reason" label={t('med.stop.reason')} value={reason} onChangeText={setReason} maxLength={500} />
        <Failed show={p.failed} text={p.failedText} />
      </View>
    </BottomSheet>
  );
}

function ExtendSheet(p: DetailSheetsProps & { name: string }) {
  const [date, setDate] = useState<PartialDate | null>(null);
  const iso = partialToIso(date);
  const valid = iso !== null && isRealDate(iso) && iso >= p.today;
  return (
    <BottomSheet
      visible
      onClose={p.onClose}
      title={t('med.extend.title', { name: p.name })}
      confirm={{ label: t('med.extend.confirm'), onPress: () => valid && p.onExtend(iso as string), disabled: !valid || p.working }}
      testID="med-extend-sheet"
    >
      <View style={styles.body}>
        <Text variant="body">{t('med.extend.body')}</Text>
        <DateField testID="med-extend-date" label={t('med.extend.endDate')} value={date} onChange={setDate} helper={iso && iso < p.today ? t('med.extend.pastDate') : undefined} />
        <Failed show={p.failed} text={p.failedText} />
      </View>
    </BottomSheet>
  );
}

function EditSheet(p: DetailSheetsProps) {
  const c0 = p.course;
  const formLabel = (k: (typeof FORMS)[number]) => t(`med.form.${k}` as StringKey);
  const initialForm = FORMS.find((f) => formLabel(f) === c0.form) ?? null;
  const [kind, setKind] = useState<Kind>(c0.kind);
  const [name, setName] = useState(c0.nameAsWritten);
  const [strength, setStrength] = useState(c0.strength ?? '');
  const [form, setForm] = useState<string | null>(initialForm);
  const [notes, setNotes] = useState(c0.notes ?? '');

  const body: EditDetailsBody = {};
  if (kind !== c0.kind) body.kind = kind;
  if (name.trim() !== c0.nameAsWritten) body.nameAsWritten = name.trim();
  if (strength.trim() !== (c0.strength ?? '')) body.strength = strength.trim() === '' ? null : strength.trim();
  if (form !== initialForm) body.form = form ? formLabel(form as (typeof FORMS)[number]) : null;
  if (notes.trim() !== (c0.notes ?? '')) body.notes = notes.trim() === '' ? null : notes.trim();
  const changed = Object.keys(body).length > 0;
  const valid = name.trim() !== '';
  const { onEditDirty } = p;
  useEffect(() => onEditDirty?.(changed), [changed, onEditDirty]);
  return (
    <BottomSheet
      visible
      onClose={p.onClose}
      title={t('med.edit.title')}
      confirm={{ label: t('med.edit.save'), onPress: () => changed && valid && p.onEdit(body), disabled: !changed || !valid || p.working }}
      testID="med-edit-sheet"
    >
      <View style={styles.body}>
        {p.changedElsewhere?.changed ? <ChangedElsewhereBanner prefix="med-edit" onRefresh={p.changedElsewhere.onRefresh} /> : null}
        <Text variant="callout" tone="secondary">
          {t('med.edit.body')}
        </Text>
        <ChipGroup
          testID="med-edit-kind"
          label={t('med.f.kind')}
          options={[
            { value: 'medicine', label: t('med.f.medicine') },
            { value: 'supplement', label: t('med.f.supplement') },
          ]}
          selected={[kind]}
          onChange={(next) => next[0] && setKind(next[0] as Kind)}
        />
        <TextField testID="med-edit-name" label={t('med.f.name')} value={name} onChangeText={setName} maxLength={200} autoCapitalize="none" autoCorrect={false} />
        <TextField testID="med-edit-strength" label={t('med.f.strength')} value={strength} onChangeText={setStrength} maxLength={100} helper={t('med.f.strengthHelper')} />
        <SelectSheet
          testID="med-edit-form"
          label={t('med.f.form')}
          title={t('med.f.formTitle')}
          placeholder={c0.form && !initialForm ? c0.form : t('med.f.formPlaceholder')}
          options={FORMS.map((f) => ({ value: f, label: formLabel(f) }))}
          value={form}
          onChange={setForm}
        />
        <MultilineField testID="med-edit-notes" label={t('med.f.notes')} value={notes} onChangeText={setNotes} maxLength={1000} helper={t('med.f.notesHelper')} />
        <Failed show={p.failed} text={p.failedText} />
      </View>
    </BottomSheet>
  );
}

function LogSheet(p: DetailSheetsProps & { name: string }) {
  const [when, setWhen] = useState<'now' | 'other'>('now');
  const max = new Date(p.nowMs);
  const [other, setOther] = useState<Date>(new Date(p.nowMs));
  useEffect(() => {
    if (other.getTime() > p.nowMs) setOther(new Date(p.nowMs));
  }, [other, p.nowMs]);
  const future = when === 'other' && other.getTime() > p.nowMs + 2 * 60_000;
  return (
    <BottomSheet
      visible
      onClose={p.onClose}
      title={t('med.logDose.title')}
      confirm={{
        label: t('med.logDose.save'),
        onPress: () => !future && p.onLog(when === 'other' ? other.toISOString() : undefined),
        disabled: future || p.working,
      }}
      testID="med-log-sheet"
    >
      <View style={styles.body}>
        <Text variant="body">{t('med.logDose.body', { name: p.name })}</Text>
        <ChipGroup
          testID="med-log-when"
          options={[
            { value: 'now', label: t('med.logDose.now') },
            { value: 'other', label: t('med.logDose.other') },
          ]}
          selected={[when]}
          onChange={(next) => next[0] && setWhen(next[0] as 'now' | 'other')}
        />
        {when === 'other' ? <TimeWheel testID="med-log-wheel" value={other} max={max} formatHour={hour12} onChange={setOther} /> : null}
        {future ? (
          <Text variant="callout" tone="danger">
            {t('med.logDose.future')}
          </Text>
        ) : null}
        <Failed show={p.failed} text={p.failedText} />
        <Text variant="caption" tone="tertiary" testID="med-log-footnote">
          {t('med.logDose.footnote')}
        </Text>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.lg, paddingVertical: space.md },
  bullets: { gap: space.sm },
  bullet: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
});
