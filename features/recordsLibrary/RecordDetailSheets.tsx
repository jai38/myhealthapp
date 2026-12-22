// The sheets of R-DOC-02 (D5): the ⋯ menu (§7), Change Type's confirmation (§5), Share Original and Save to Files
// confirmations (§7), and Delete with its consequences (§8). Views only.
import { LockAware } from '../../design/components/Containers/LockAware';
import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { DocumentType } from '../../services/records/reading-types';
import { typeName } from '../reading/readingModel';
import { typeShortName } from './recordsModel';
import type { ShareScope } from './recordDetailModel';

export function MenuRow({ icon, label, danger = false, onPress, testID }: { icon: IconName; label: string; danger?: boolean; onPress: () => void; testID: string }) {
  const { color: c } = useTheme();
  const tone = danger ? c.text.error : c.text.primary;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && styles.dim]}>
      <Icon name={icon} size="md" color={tone} />
      <Text variant="body" style={{ color: tone }}>
        {label}
      </Text>
    </Pressable>
  );
}

export interface DetailMenuProps {
  visible: boolean;
  onClose: () => void;
  /** Not offered for a restricted record (§7: Save to Files). */
  canSave: boolean;
  /** PR-06: a View-only manager can open a document but not Share Original or Save to Files (the server refuses both too). */
  viewOnly?: boolean;
  onChangeType: () => void;
  onShare: () => void;
  onSave: () => void;
  onRename: () => void;
  onDelete: () => void;
}

/** R-DOC-02 v1.1: a small popover anchored under the ⋯ button, not a bottom sheet (B-RDOC02-12). */
export function DetailMenuSheet(p: DetailMenuProps) {
  const { color: c, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={p.visible} transparent animationType="fade" onRequestClose={p.onClose}>
<LockAware>
      <Pressable accessible={false} importantForAccessibility="no" style={styles.popBackdrop} onPress={p.onClose} testID="rec02-menu-sheet-backdrop" />
      <View
        accessibilityViewIsModal
        testID="rec02-menu-sheet"
        style={[styles.popover, { top: insets.top + 56, backgroundColor: c.bg.surface, borderColor: c.bg.divider }, shadow.card]}
      >
        <MenuRow testID="rec02-change-type" icon="swap-horizontal-outline" label={t('rec02.menu.changeType')} onPress={p.onChangeType} />
        {p.viewOnly ? null : <MenuRow testID="rec02-share" icon="share-outline" label={t('rec02.menu.share')} onPress={p.onShare} />}
        {p.canSave && !p.viewOnly ? <MenuRow testID="rec02-save" icon="download-outline" label={t('rec02.menu.save')} onPress={p.onSave} /> : null}
        {/* R-DOC-02 v1.1: Change Type, Share Original, Save to Files, Rename, Delete Record (red). */}
        <MenuRow testID="rec02-rename" icon="create-outline" label={t('record.rename')} onPress={p.onRename} />
        <MenuRow testID="rec02-delete" icon="trash-outline" label={t('rec02.menu.delete')} danger onPress={p.onDelete} />
      </View>
    </LockAware>
</Modal>
  );
}

/** §5: "Check it as a Laboratory Report?" with Change Type and Cancel. */
export function TypeConfirmSheet({ type, toGenetic, busy, error, onConfirm, onCancel }: { type: DocumentType | null; toGenetic: boolean; busy: boolean; error: boolean; onConfirm: () => void; onCancel: () => void }) {
  const { color: c } = useTheme();
  const name = type ? typeName(type) : '';
  return (
    <BottomSheet visible={type !== null} onClose={onCancel} title={t('rec02.type.confirmTitle', { type: name })} testID="rec02-type-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('rec02.type.confirmBody', { type: name })}
        </Text>
        {toGenetic ? (
          <Text variant="callout" style={{ color: c.text.primary }} testID="rec02-type-genetic">
            {t('rec02.type.toGenetic')}
          </Text>
        ) : null}
        {error ? (
          <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-type-failed">
            {t('rec02.type.failed')}
          </Text>
        ) : null}
        <Button testID="rec02-type-confirm" label={t('rec02.type.confirmGo')} fullWidth disabled={busy} onPress={onConfirm} />
        <Button testID="rec02-type-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={onCancel} />
      </View>
    </BottomSheet>
  );
}

/** §5 "Change Type": the nine types, the current one ticked. */
export function TypePickSheet({ visible, current, onPick, onClose }: { visible: boolean; current: DocumentType | null; onPick: (type: DocumentType) => void; onClose: () => void }) {
  const { color: c } = useTheme();
  const types: DocumentType[] = ['prescription', 'laboratory_report', 'imaging_report', 'consultation', 'hospitalization', 'vaccination', 'medical_bill', 'genetic_report', 'other_document'];
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('rec02.type.title')} testID="rec02-type-pick">
      <View style={styles.body}>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {t('rec02.type.sub')}
        </Text>
        {types.map((type) => (
          <Pressable key={type} testID={`rec02-pick-${type}`} accessibilityRole="radio" accessibilityState={{ selected: type === current }} accessibilityLabel={typeName(type)} onPress={() => onPick(type)} style={styles.menuRow}>
            <Text variant={type === current ? 'bodyStrong' : 'body'} style={[styles.flex, { color: type === current ? c.text.link : c.text.primary }]}>
              {typeName(type)}
            </Text>
            {type === current ? <Icon name="checkmark" size="md" color={c.text.link} /> : null}
          </Pressable>
        ))}
        <Button testID="rec02-pick-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

export interface OriginalPreviewPage {
  id: string;
  /** The page's picture link once loaded; null while loading or when it failed. */
  uri: string | null;
}

/**
 * Share Original and Save to Files, after a confirmation (§7). The whole original file leaves the app, so the
 * sheet says so, previews every page, and for one part of a split file says the other parts go too (V04).
 */
export function OriginalSheet({
  mode,
  busy,
  error,
  scope,
  previewPages,
  onPreviewPdf,
  onConfirm,
  onCancel,
}: {
  mode: 'share' | 'save' | null;
  busy: boolean;
  error: string | null;
  scope?: ShareScope | null;
  previewPages?: OriginalPreviewPage[];
  onPreviewPdf?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { color: c } = useTheme();
  const split = !!scope?.splitPart;
  const goKey = mode === 'save' ? (split ? 'rec02.save.goWhole' : 'rec02.save.go') : split ? 'rec02.share.goWhole' : 'rec02.share.go';
  return (
    <BottomSheet visible={mode !== null} onClose={onCancel} title={t(mode === 'save' ? 'rec02.save.title' : 'rec02.share.title')} testID="rec02-original-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t(mode === 'save' ? 'rec02.save.body' : 'rec02.share.body')}
        </Text>
        {scope ? (
          <View testID="rec02-original-preview" style={styles.body}>
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('rec02.share.previewTitle')}
            </Text>
            {scope.isPdf ? (
              <View style={styles.body}>
                <Text variant="callout" style={{ color: c.text.primary }} testID="rec02-original-pdf">
                  {scope.pageCount === 1 ? t('rec02.share.previewPdfOne') : t('rec02.share.previewPdf', { count: scope.pageCount })}
                </Text>
                {onPreviewPdf ? <Button testID="rec02-original-preview-pdf" label={t('rec02.share.previewPdfOpen')} variant="secondary" onPress={onPreviewPdf} /> : null}
              </View>
            ) : (
              <View style={styles.thumbs}>
                {(previewPages ?? []).map((page, i) => (
                  <View key={page.id} testID={`rec02-original-page-${i + 1}`} accessible accessibilityLabel={t('rec02.share.previewPageLabel', { page: i + 1 })} style={[styles.thumb, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
                    {page.uri ? <Image source={{ uri: page.uri }} cachePolicy="none" contentFit="cover" style={styles.thumbImage} /> : null}
                    <Text variant="chip" tabular style={{ color: c.text.primary }}>
                      {i + 1}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            {split && scope.range ? (
              <View testID="rec02-original-split" style={[styles.consequences, { backgroundColor: c.bg.tintBlue }]}>
                <Text variant="callout" style={{ color: c.text.primary }}>
                  {scope.range.total !== null
                    ? t('rec02.share.splitNoteTotal', { from: scope.range.from, to: scope.range.to, total: scope.range.total })
                    : t('rec02.share.splitNote', { from: scope.range.from, to: scope.range.to })}
                </Text>
                <Text variant="callout" style={{ color: c.text.primary }}>
                  {t('rec02.share.splitNoPick')}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {error ? (
          <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-original-error">
            {error}
          </Text>
        ) : null}
        <Button testID="rec02-original-go" label={t(goKey)} fullWidth disabled={busy} onPress={onConfirm} />
        <Button testID="rec02-original-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={onCancel} />
      </View>
    </BottomSheet>
  );
}

/** §8: "Delete this prescription?" and what stays, only where it is true. */
export function DeleteSheet({ visible, type, trackedKept, trackedNames = [], linkedCount, onConfirm, onCancel }: { visible: boolean; type: DocumentType | null; trackedKept: boolean; /** The medicines that keep running, by name (V04). */ trackedNames?: string[]; linkedCount: number; onConfirm: () => void; onCancel: () => void }) {
  const { color: c } = useTheme();
  const title = type ? t('rec02.delete.title', { type: typeShortName(type).toLowerCase() }) : t('rec02.delete.titleGeneric');
  const consequences: { icon: IconName; text: string }[] = [];
  if (trackedKept) consequences.push({ icon: 'medkit-outline', text: trackedNames.length > 0 ? t('rec02.delete.trackedNames', { names: trackedNames.join(', ') }) : t('rec02.delete.tracked') });
  if (linkedCount > 0) consequences.push({ icon: 'link-outline', text: linkedCount === 1 ? t('rec02.delete.linkedOne') : t('rec02.delete.linked', { count: linkedCount }) });
  return (
    <BottomSheet visible={visible} onClose={onCancel} title={title} testID="rec02-delete-dialog">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t('rec02.delete.body')}
        </Text>
        {consequences.length > 0 ? (
          <View style={[styles.consequences, { backgroundColor: c.bg.tintBlue }]}>
            {consequences.map((row) => (
              <View key={row.text} style={styles.line}>
                <Icon name={row.icon} size="sm" color={c.text.secondary} />
                <Text variant="callout" style={[styles.flex, { color: c.text.primary }]}>
                  {row.text}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <Button testID="rec02-delete-confirm" label={t('record.delete')} variant="danger" fullWidth onPress={onConfirm} />
        <Button testID="rec02-delete-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={onCancel} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { gap: space.md, paddingBottom: space.lg },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingVertical: space.sm },
  consequences: { gap: space.sm, padding: space.md, borderRadius: radius.input },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  thumb: { width: 64, height: 84, borderRadius: radius.input, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  thumbImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  dim: { opacity: 0.7 },
  popBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  popover: { position: 'absolute', right: space.lg, minWidth: 220, paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth },
});
