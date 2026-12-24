// Sheet I: Check one item (S-RX-03 §6). The source crop on top, the line as written, then the
// fields with where each value came from. Confirm takes what is shown; Unable to Verify keeps the
// item unresolved for later; Remove drops a line that was read by mistake (the original is
// untouched). Never: guess a missing value, expand "1-0-1", convert a unit or treat strength as
// the amount taken (MF-D07, RX-MAT-12).
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { BottomSheet, SheetActions } from '../../design/components/Containers/BottomSheet';
import { Accordion } from '../../design/components/Containers/Accordion';
import { Button } from '../../design/components/Actions/Button';
import { TextField } from '../../design/components/Inputs/TextField';
import { MultilineField } from '../../design/components/Inputs/MultilineField';
import { Icon } from '../../design/components/Foundations/Icon';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { CropBox, DocumentType, FieldEdits, ReadingField, ReadingItem } from '../../services/records/reading-types';
import type { ThumbState } from '../recordsLibrary/RecordDetail';
import { InlineNote, ItemChip } from './ReadingParts';
import {
  cleanDrafts,
  cropLayout,
  fieldLabel,
  fieldOf,
  fieldSourceView,
  isNotOnDocumentDraft,
  isUnsure,
  isSettled,
  isValidDateInput,
  itemChip,
  itemTitle,
  unresolvedFields,
  valueOf,
  type Drafts,
  type FieldSourceView,
} from './readingModel';
import { itemFieldDefs, type FieldDef } from './typeRegistry';

/** Where the person looks to check the line against the page. */
export type CropSource =
  | { kind: 'image'; thumb: ThumbState | undefined; pageWidth: number; pageHeight: number; page: number }
  /** A PDF page can't be cropped on the phone (no page image): the page number and the original. */
  | { kind: 'pdf'; page: number }
  | { kind: 'none' };

export interface ItemSheetProps {
  item: ReadingItem | null;
  type: DocumentType;
  source: CropSource;
  busy: boolean;
  error: string | null;
  /** What the person has typed so far for this item. Kept by the screen, so it survives the viewer. */
  drafts: Drafts;
  onDrafts: (next: Drafts) => void;
  onClose: () => void;
  onConfirm: (edits: FieldEdits) => void;
  onUnable: (edits: FieldEdits, unresolved: string[]) => void;
  onRemove: () => void;
  onViewPage: (page: number) => void;
  /** "Add as Separate Result": a lab line printed with a previous value. */
  onAddPrevious?: (item: ReadingItem) => void;
}

export function ItemSheet(p: ItemSheetProps) {
  const { item } = p;
  return (
    <BottomSheet visible={item !== null} onClose={p.onClose} title={item ? sheetTitle(item) : undefined} testID="item-sheet">
      {item ? <SheetBody key={item.id} {...p} item={item} /> : null}
    </BottomSheet>
  );
}

function sheetTitle(item: ReadingItem) {
  return item.group === 'details' ? t('reading.group.details') : itemTitle(item);
}

function SheetBody(p: ItemSheetProps & { item: ReadingItem }) {
  const { color: c } = useTheme();
  const { item } = p;
  const { drafts } = p;
  const setDrafts = (fn: (m: Drafts) => Drafts) => p.onDrafts(fn(drafts));
  const [editing, setEditing] = useState<string | null>(null);

  const defs = useMemo(() => {
    const known = itemFieldDefs(p.type, item);
    const extra: FieldDef[] = item.fields.filter((x) => !known.some((d) => d.key === x.key)).map((x) => ({ key: x.key, labelKey: 'reading.item.textUnclear' as StringKey, essential: true }));
    return { known, extra };
  }, [p.type, item]);
  const essentials = [...defs.known.filter((d) => d.essential), ...defs.extra];
  const more = defs.known.filter((d) => !d.essential);
  const moreUnclear = more.some((d) => fieldOf(item, d.key)?.unclear);

  const unresolved = unresolvedFields(item, drafts);
  const dateProblem = [...essentials, ...more].some((d) => d.date && typeof drafts[d.key] === 'string' && drafts[d.key] !== '' && !isValidDateInput(drafts[d.key] as string));
  const blocked = unresolved.length > 0 || dateProblem;
  const firstOpen = unresolved[0];
  const removable = item.group !== 'details';

  const row = (d: FieldDef) => (
    <FieldRow
      key={d.key}
      def={d}
      label={d.labelKey === 'reading.item.textUnclear' ? d.key : t(d.labelKey)}
      item={item}
      field={fieldOf(item, d.key)}
      draft={drafts[d.key]}
      editing={editing === d.key}
      onToggle={() => setEditing(editing === d.key ? null : d.key)}
      onChange={(v) => setDrafts((m) => ({ ...m, [d.key]: v }))}
      onNotOnDocument={() => {
        setDrafts((m) => ({ ...m, [d.key]: { notOnDocument: true } }));
        setEditing(null);
      }}
      onUndo={() => {
        setDrafts((m) => {
          const { [d.key]: _gone, ...rest } = m;
          return rest;
        });
        setEditing(null);
      }}
    />
  );

  return (
    <View style={styles.body} testID="item-sheet-body">
      <View style={styles.titleLine}>
        <ItemChip kind={itemChip(item)} testID="item-sheet-chip" />
        {item.sourcePage ? (
          <Text variant="caption" tabular style={{ color: c.text.secondary }} testID="item-sheet-page">
            {t('reading.sheet.page', { page: item.sourcePage })}
          </Text>
        ) : null}
      </View>

      <SourceCrop source={p.source} box={item.crop} onViewPage={p.onViewPage} />

      {item.asWritten ? (
        <View style={styles.asWritten} testID="item-sheet-as-written">
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('reading.sheet.asWritten')}
          </Text>
          <Text variant="body" style={{ color: c.text.primary }}>
            {`“${item.asWritten}”`}
          </Text>
        </View>
      ) : null}

      {item.kind === 'result' && valueOf(item, 'criticalNote') ? (
        <InlineNote testID="item-sheet-critical" icon="alert-circle-outline" text={t('reading.lab.criticalSheet')} />
      ) : null}

      <View style={styles.fields}>{essentials.map(row)}</View>
      {item.kind === 'result' && valueOf(item, 'previousValue') && p.onAddPrevious ? (
        <Button testID="item-sheet-add-previous" label={t('reading.lab.addPrevious')} variant="secondary" disabled={p.busy} fullWidth onPress={() => p.onAddPrevious?.(item)} />
      ) : null}
      {more.length > 0 ? (
        <Accordion title={t('reading.sheet.moreDetails')} initiallyOpen={moreUnclear || !!valueOf(item, 'criticalNote')} testID="item-sheet-more">
          <View style={styles.fields}>{more.map(row)}</View>
        </Accordion>
      ) : null}

      {p.error ? <InlineNote testID="item-sheet-error" tone="error" icon="warning-outline" text={p.error} /> : null}
      {blocked && firstOpen ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID="item-sheet-resolve">
          {t('reading.sheet.resolveFirst', { field: fieldLabel(p.type, item, firstOpen).toLowerCase() })}
        </Text>
      ) : null}

      {/* Pinned under the fields, so the keyboard never hides it (T10-05). */}
      <SheetActions>
        <Button testID="item-sheet-confirm" label={t('reading.sheet.confirm')} loading={p.busy} disabled={blocked} fullWidth onPress={() => p.onConfirm(cleanDrafts(drafts))} />
      </SheetActions>
      <Button testID="item-sheet-unable" label={t('reading.sheet.unable')} variant="secondary" disabled={p.busy} fullWidth onPress={() => p.onUnable(cleanDrafts(drafts), unresolved)} />
      {removable ? <Button testID="item-sheet-remove" label={t('reading.sheet.remove')} variant="text" disabled={p.busy} fullWidth onPress={p.onRemove} /> : null}
    </View>
  );
}

// ---- One field ------------------------------------------------------------------------------------------

function FieldRow(p: {
  def: FieldDef;
  label: string;
  item: ReadingItem;
  field: ReadingField | undefined;
  draft: Drafts[string] | undefined;
  editing: boolean;
  onToggle: () => void;
  onChange: (v: string) => void;
  onNotOnDocument: () => void;
  onUndo: () => void;
}) {
  const { color: c } = useTheme();
  const { def, field, draft } = p;
  const source = fieldSourceView(p.item, field, draft);
  // DA-17: the same per-field doubt the card shows (isUnsure), not only the server's unclear mark.
  const unclear = isUnsure(field) && field?.source !== 'unable' && !isSettled(draft);
  const typed = typeof draft === 'string' ? draft : null;
  const shown = isNotOnDocumentDraft(draft) ? t('reading.sheet.notOnDoc') : typed !== null && typed.trim() !== '' ? typed : unclear ? (field?.asWritten ? `“${field.asWritten}”` : null) : (field?.value ?? null);
  const dateBad = !!def.date && typed !== null && typed !== '' && !isValidDateInput(typed);
  const tone = unclear || source === 'unable' ? c.dose.notConfirmed : null;
  const sourceText = t(`reading.source.${source}` as StringKey);
  const prompt = unclear ? t('reading.sheet.enter') : source === 'nothingRead' && typed === null ? t('reading.sheet.nothingRead') : null;
  const Field = def.multiline ? MultilineField : TextField;

  return (
    <View style={[styles.field, { borderColor: tone ? tone.fg : c.bg.divider, backgroundColor: tone ? tone.bg : 'transparent' }]} testID={`field-${def.key}`}>
      <Pressable
        testID={`field-${def.key}-open`}
        accessibilityRole="button"
        accessibilityLabel={t('reading.sheet.fieldA11y', { label: p.label, value: shown ?? t('reading.source.nothingRead'), source: unclear ? t('reading.sheet.unclear') : sourceText })}
        onPress={p.onToggle}
        style={({ pressed }) => [styles.fieldHead, pressed && styles.dim]}
      >
        <View style={styles.flex}>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {p.label}
          </Text>
          <Text variant="body" style={{ color: shown ? c.text.primary : c.text.tertiary }} testID={`field-${def.key}-value`}>
            {shown ?? '—'}
          </Text>
        </View>
        <Icon name={p.editing ? 'chevron-up' : 'create-outline'} size="sm" color={c.text.secondary} />
      </Pressable>
      <View style={styles.sourceLine}>
        {unclear ? <Icon name="alert-circle-outline" size="sm" color={tone!.fg} /> : null}
        <Text variant="caption" style={{ color: tone ? tone.fg : c.text.secondary }} testID={`field-${def.key}-source`}>
          {unclear ? t('reading.sheet.unclear') : sourceText}
        </Text>
      </View>
      {prompt && !p.editing ? (
        <Text variant="caption" style={{ color: c.text.secondary }} testID={`field-${def.key}-prompt`}>
          {prompt}
        </Text>
      ) : null}
      {p.editing ? (
        <View style={styles.editor}>
          <Field
            testID={`field-${def.key}-edit`}
            label={p.label}
            value={typed ?? (isNotOnDocumentDraft(draft) ? '' : (field?.userValue ?? field?.readValue ?? ''))}
            onChangeText={p.onChange}
            error={dateBad ? t('reading.sheet.dateInvalid') : undefined}
            helper={def.date ? t('reading.sheet.dateHelp') : undefined}
            autoFocus
            maxLength={2000}
          />
          <View style={styles.editorActions}>
            <Button testID={`field-${def.key}-absent`} label={t('reading.sheet.notOnDoc')} variant="secondary" onPress={p.onNotOnDocument} />
            {draft !== undefined ? <Button testID={`field-${def.key}-undo`} label={t('reading.sheet.clearDraft')} variant="text" onPress={p.onUndo} /> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

// ---- The source crop -------------------------------------------------------------------------------------

export function SourceCrop({ source, box, onViewPage }: { source: CropSource; box: CropBox | null; onViewPage: (page: number) => void }) {
  const { color: c } = useTheme();
  const win = useWindowDimensions();
  const boxWidth = Math.max(160, Math.min(win.width - space.lg * 2, 560));

  if (source.kind === 'none') {
    return <InlineNote testID="item-sheet-crop-none" text={t('reading.sheet.cropNone')} />;
  }
  if (source.kind === 'pdf') {
    return (
      <View style={styles.cropNote} testID="item-sheet-crop-pdf">
        <InlineNote text={t('reading.sheet.cropPdf', { page: source.page })} />
        <Button label={t('reading.viewOriginal')} variant="secondary" onPress={() => onViewPage(source.page)} />
      </View>
    );
  }
  const thumb = source.thumb ?? { state: 'loading' as const };
  const layout = cropLayout({ box, pageWidth: source.pageWidth, pageHeight: source.pageHeight, boxWidth, maxHeight: 240 });
  return (
    <View style={styles.cropWrap} testID="item-sheet-crop">
      <Text variant="caption" style={{ color: c.text.secondary }}>
        {t('reading.sheet.crop')}
      </Text>
      {thumb.state === 'ready' ? (
        <View style={[styles.crop, { width: layout.container.width, height: layout.container.height, borderColor: c.bg.divider, backgroundColor: c.bg.surface }]}>
          <Image
            source={{ uri: thumb.uri }}
            cachePolicy="none"
            contentFit="fill"
            style={{ position: 'absolute', left: layout.image.left, top: layout.image.top, width: layout.image.width, height: layout.image.height }}
            testID="item-sheet-crop-image"
          />
          {layout.mark ? <View testID="item-sheet-crop-box" pointerEvents="none" style={[styles.mark, { borderColor: c.action.blue, ...layout.mark }]} /> : null}
        </View>
      ) : thumb.state === 'failed' ? (
        <InlineNote testID="item-sheet-crop-failed" tone="error" icon="warning-outline" text={t('reading.sheet.cropFailed')} />
      ) : (
        <View testID="item-sheet-crop-loading" accessible accessibilityLabel={t('reading.sheet.cropLoading')}>
          <Skeleton shape="block" height={Math.min(160, layout.container.height || 160)} />
        </View>
      )}
      <Button label={t('reading.sheet.viewPage')} variant="text" onPress={() => onViewPage(source.page)} testID="item-sheet-view-page" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: space.md, paddingBottom: space.lg },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  asWritten: { gap: 2 },
  fields: { gap: space.sm },
  field: { borderWidth: 1, borderRadius: radius.input, padding: space.md, gap: space.xs },
  fieldHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  sourceLine: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  editor: { gap: space.sm, marginTop: space.xs },
  editorActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm },
  cropWrap: { gap: space.xs, alignItems: 'center' },
  cropNote: { gap: space.sm, alignItems: 'flex-start' },
  crop: { overflow: 'hidden', borderWidth: 1, borderRadius: radius.input },
  mark: { position: 'absolute', borderWidth: 2, borderRadius: 4 },
  dim: { opacity: 0.7 },
});
