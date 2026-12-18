// The sheets of R-DOC-02 (D5): the ⋯ menu (§7), Change Type's confirmation (§5), Share Original and Save to Files
// confirmations (§7), and Delete with its consequences (§8). Views only.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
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
  onChangeType: () => void;
  onShare: () => void;
  onSave: () => void;
  onRename: () => void;
  onDelete: () => void;
}

export function DetailMenuSheet(p: DetailMenuProps) {
  return (
    <BottomSheet visible={p.visible} onClose={p.onClose} title={t('record.menu')} testID="rec02-menu-sheet">
      <MenuRow testID="rec02-change-type" icon="swap-horizontal-outline" label={t('rec02.menu.changeType')} onPress={p.onChangeType} />
      <MenuRow testID="rec02-share" icon="share-outline" label={t('rec02.menu.share')} onPress={p.onShare} />
      {p.canSave ? <MenuRow testID="rec02-save" icon="download-outline" label={t('rec02.menu.save')} onPress={p.onSave} /> : null}
      {/* Rename is not on the locked R-DOC-02 menu; it stays until the owner decides (see the PR). */}
      <MenuRow testID="rec02-rename" icon="create-outline" label={t('record.rename')} onPress={p.onRename} />
      <MenuRow testID="rec02-delete" icon="trash-outline" label={t('rec02.menu.delete')} danger onPress={p.onDelete} />
    </BottomSheet>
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

/** Share Original and Save to Files, after a confirmation (§7). Only the original file leaves the app. */
export function OriginalSheet({ mode, busy, error, onConfirm, onCancel }: { mode: 'share' | 'save' | null; busy: boolean; error: string | null; onConfirm: () => void; onCancel: () => void }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={mode !== null} onClose={onCancel} title={t(mode === 'save' ? 'rec02.save.title' : 'rec02.share.title')} testID="rec02-original-sheet">
      <View style={styles.body}>
        <Text variant="body" style={{ color: c.text.secondary }}>
          {t(mode === 'save' ? 'rec02.save.body' : 'rec02.share.body')}
        </Text>
        {error ? (
          <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-original-error">
            {error}
          </Text>
        ) : null}
        <Button testID="rec02-original-go" label={t(mode === 'save' ? 'rec02.save.go' : 'rec02.share.go')} fullWidth disabled={busy} onPress={onConfirm} />
        <Button testID="rec02-original-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={onCancel} />
      </View>
    </BottomSheet>
  );
}

/** §8: "Delete this prescription?" and what stays, only where it is true. */
export function DeleteSheet({ visible, type, trackedKept, linkedCount, onConfirm, onCancel }: { visible: boolean; type: DocumentType | null; trackedKept: boolean; linkedCount: number; onConfirm: () => void; onCancel: () => void }) {
  const { color: c } = useTheme();
  const title = type ? t('rec02.delete.title', { type: typeShortName(type).toLowerCase() }) : t('rec02.delete.titleGeneric');
  const consequences: { icon: IconName; text: string }[] = [];
  if (trackedKept) consequences.push({ icon: 'medkit-outline', text: t('rec02.delete.tracked') });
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
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  dim: { opacity: 0.7 },
});
