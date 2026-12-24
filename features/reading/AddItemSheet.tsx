// "Add an item we missed" (S-RX-03 §6): the person types a line from the original. The line is
// marked as added by the person, and the main field can't be empty, so no placeholder row is ever
// sent (D5, B4).
import { Dialog } from '../../design/components/Containers/Dialog';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet, SheetActions } from '../../design/components/Containers/BottomSheet';
import { SegmentedControl } from '../../design/components/Containers/SegmentedControl';
import { Button } from '../../design/components/Actions/Button';
import { TextField } from '../../design/components/Inputs/TextField';
import { MultilineField } from '../../design/components/Inputs/MultilineField';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { InlineNote } from './ReadingParts';
import type { GroupDef } from './typeRegistry';

export interface AddItemSheetProps {
  group: GroupDef | null;
  /** A lab result is added under its own heading. */
  section?: string;
  /** "Add as Separate Result": the form opens with these values and this kind. Its own date is then required. */
  initial?: { kind: string; values: Record<string, string>; requireDate?: string };
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onAdd: (kind: string, fields: Record<string, string>, section?: string) => void;
}

export function AddItemSheet(p: AddItemSheetProps) {
  // Typed words are never dropped without asking: Back, the ✕ and the backdrop all come here (T10-02).
  const [typed, setTyped] = useState(false);
  const [asking, setAsking] = useState(false);
  const close = () => (typed ? setAsking(true) : p.onClose());
  const discard = () => {
    setAsking(false);
    setTyped(false);
    p.onClose();
  };
  return (
    <BottomSheet visible={p.group !== null} onClose={close} title={t('reading.addsheet.title')} testID="add-sheet">
      {p.group ? <AddBody key={`${p.group.group}:${p.section ?? ''}:${p.initial ? 'p' : ''}`} {...p} group={p.group} onTyped={setTyped} /> : null}
      <Dialog
        visible={asking && p.group !== null}
        testID="discard-changes"
        title={t('form.discard.title')}
        body={t('form.discard.body')}
        primaryLabel={t('form.discard.keep')}
        onPrimary={() => setAsking(false)}
        secondaryLabel={t('form.discard.confirm')}
        onSecondary={discard}
        onClose={() => setAsking(false)}
      />
    </BottomSheet>
  );
}

function AddBody({ group, section, initial, busy, error, onAdd, onTyped }: AddItemSheetProps & { group: GroupDef; onTyped: (typed: boolean) => void }) {
  const { color: c } = useTheme();
  const [kind, setKind] = useState(initial?.kind ?? group.kinds[0]!.kind);
  const [values, setValues] = useState<Record<string, string>>(initial?.values ?? {});
  const def = group.kinds.find((k) => k.kind === kind) ?? group.kinds[0]!;
  const main = (values[def.mainField] ?? '').trim();
  const mainDef = def.fields.find((f) => f.key === def.mainField);
  // Every field the kind needs, and a date the person types for a separate result (never copied).
  const missing = [def.mainField, ...(def.alsoRequired ?? []), ...(initial?.requireDate ? [initial.requireDate] : [])].filter((key) => (values[key] ?? '').trim() === '');
  const missingDef = def.fields.find((f) => f.key === missing[0]);

  const dirty = Object.entries(values).some(([key, v]) => v.trim() !== (initial?.values[key] ?? '').trim());
  useEffect(() => {
    onTyped(dirty);
  }, [dirty, onTyped]);
  // Added (or closed by the screen): the next sheet starts clean.
  useEffect(() => () => onTyped(false), [onTyped]);

  const submit = () => {
    const fields: Record<string, string> = {};
    for (const f of def.fields) {
      const v = (values[f.key] ?? '').trim();
      if (v) fields[f.key] = v;
    }
    onAdd(kind, fields, section);
  };

  return (
    <View style={styles.body} testID="add-sheet-body">
      <Text variant="callout" style={{ color: c.text.secondary }}>
        {t('reading.addsheet.body')}
      </Text>
      {group.kinds.length > 1 && !initial ? (
        <SegmentedControl testID="add-sheet-kind" options={group.kinds.map((k) => ({ value: k.kind, label: t(k.labelKey) }))} value={kind} onChange={(v) => setKind(v)} />
      ) : null}
      {def.fields.map((f) => {
        const Field = f.multiline ? MultilineField : TextField;
        return (
          <Field
            key={`${kind}-${f.key}`}
            testID={`add-field-${f.key}`}
            label={t(f.labelKey)}
            value={values[f.key] ?? ''}
            onChangeText={(v) => setValues((m) => ({ ...m, [f.key]: v }))}
            maxLength={2000}
          />
        );
      })}
      {missing.length > 0 && (missingDef ?? mainDef) ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="add-sheet-need">
          {t('reading.addsheet.needMain', { field: t((missingDef ?? mainDef)!.labelKey).toLowerCase() })}
        </Text>
      ) : null}
      {error ? <InlineNote testID="add-sheet-error" tone="error" icon="warning-outline" text={error} /> : null}
      {/* Pinned under the fields, so the keyboard never hides it (T10-05). */}
      <SheetActions>
        <Button testID="add-sheet-save" label={t('reading.addsheet.save')} loading={busy} disabled={main === '' || missing.length > 0} fullWidth onPress={submit} />
      </SheetActions>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.md, paddingBottom: space.lg },
});
