// S-RX-01 Add Health Record (LOCKED 2026-11-22, designes/design/specs/S-RX-01-add-health-record.md).
// A view. Nothing is classified, read or saved here; Continue hands the pages to S-RX-02.
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import { HeaderIcon } from '../recordsLibrary/RecordsParts';
import { canAddPhotos, canContinue, isPdf, pageTotal, type CapturedPage, type Selection } from './captureModel';

export type AccessNote = 'camera' | 'photos' | null;

export interface AddHealthRecordProps {
  name: string | null;
  selection: Selection;
  preparing: boolean;
  offline: boolean;
  /** A file problem, limit or "Already added" message. */
  message: string | null;
  accessOff: AccessNote;
  onOpenSettings: () => void;
  onTakePhoto: () => void;
  onChoosePhotos: () => void;
  onUploadFile: () => void;
  onRemove: (index: number) => void;
  addSheetOpen: boolean;
  onOpenAddSheet: () => void;
  onCloseAddSheet: () => void;
  tipsOpen: boolean;
  onToggleTips: () => void;
  onContinue: () => void;
  onBack: () => void;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  /** "Page removed · Undo" after a remove, until dismissed. */
  undoRemoved?: () => void;
  onDismissRemoved?: () => void;
}

export function AddHealthRecord(p: AddHealthRecordProps) {
  const { color: c } = useTheme();
  const pdf = isPdf(p.selection);
  const has = p.selection.pages.length > 0;
  const total = pageTotal(p.selection);
  return (
    <View style={styles.fill} testID="srx01">
      <View style={styles.header}>
        <HeaderIcon testID="srx01-back" icon="chevron-back" label={t('common.back')} onPress={p.onBack} />
        <Text variant="title3" accessibilityRole="header" style={[styles.flex, { color: c.text.primary }]}>
          {t('srx01.title')}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text variant="callout" style={{ color: c.text.secondary }} testID="srx01-for">
          {p.name ? t('srx01.for', { name: p.name }) : t('srx01.forNoName')}
        </Text>
        <View style={styles.gapSm}>
          <Text variant="title2" style={{ color: c.text.primary }}>
            {t('srx01.introTitle')}
          </Text>
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {t('srx01.introBody')}
          </Text>
        </View>

        {p.offline ? <Note testID="srx01-offline" icon="cloud-offline-outline" text={t('srx01.offline')} /> : null}

        {!pdf ? (
          <>
            <Option testID="srx01-camera" icon="camera-outline" title={t('srx01.takePhoto')} hint={t('srx01.takePhotoHint')} onPress={p.onTakePhoto} disabled={!canAddPhotos(p.selection)} />
            {p.accessOff === 'camera' ? <AccessNoteView text={t('srx01.cameraOff')} onOpenSettings={p.onOpenSettings} testID="srx01-camera-off" /> : null}
            <Option testID="srx01-photos" icon="images-outline" title={t('srx01.choosePhotos')} hint={t('srx01.choosePhotosHint')} onPress={p.onChoosePhotos} disabled={!canAddPhotos(p.selection)} />
            {p.accessOff === 'photos' ? <AccessNoteView text={t('srx01.photosOff')} onOpenSettings={p.onOpenSettings} testID="srx01-photos-off" /> : null}
          </>
        ) : null}
        {!has ? <Option testID="srx01-file" icon="document-attach-outline" title={t('srx01.uploadFile')} hint={t('srx01.uploadFileHint')} onPress={p.onUploadFile} /> : null}

        {p.message ? (
          <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="srx01-message">
            {p.message}
          </Text>
        ) : null}

        {has ? (
          <View style={styles.gapSm} testID="srx01-selected">
            <Text variant="bodyStrong" tabular style={{ color: c.text.primary }} testID="srx01-count">
              {pdf ? (total === 1 ? t('srx01.pdfPageOne') : t('srx01.pdfPages', { count: total })) : total === 1 ? t('srx01.pageOne') : t('srx01.pages', { count: total })}
            </Text>
            {pdf ? (
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('srx01.pdfAsIs')}
              </Text>
            ) : null}
            <ScrollView horizontal contentContainerStyle={styles.strip} showsHorizontalScrollIndicator={false}>
              {p.selection.pages.map((page, i) => (
                <Thumb key={page.key} page={page} index={i} total={p.selection.pages.length} onRemove={() => p.onRemove(i)} />
              ))}
              {!pdf ? (
                <Pressable
                  testID="srx01-add-page"
                  accessibilityRole="button"
                  accessibilityLabel={t('srx01.addPage')}
                  accessibilityState={{ disabled: !canAddPhotos(p.selection) }}
                  disabled={!canAddPhotos(p.selection)}
                  onPress={p.onOpenAddSheet}
                  style={({ pressed }) => [styles.addTile, { borderColor: c.bg.divider }, (pressed || !canAddPhotos(p.selection)) && styles.dim]}
                >
                  <Icon name="add" size="md" color={c.text.link} />
                  <Text variant="caption" style={{ color: c.text.link }}>
                    {t('srx01.addPage')}
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
            {!pdf && !canAddPhotos(p.selection) ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="srx01-limit">
                {t('srx01.pageLimit')}
              </Text>
            ) : null}
          </View>
        ) : null}

        <Pressable testID="srx01-tips" accessibilityRole="button" onPress={p.onToggleTips} style={({ pressed }) => [styles.link, pressed && styles.dim]}>
          <Icon name="information-circle-outline" size="sm" color={c.text.link} />
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('srx01.tips')}
          </Text>
        </Pressable>
        {p.tipsOpen ? (
          <Text variant="callout" style={{ color: c.text.secondary }} testID="srx01-tips-body">
            {t('srx01.tipsBody')}
          </Text>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: c.bg.divider }]}>
        {p.preparing ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="srx01-preparing">
            {t('srx01.preparing')}
          </Text>
        ) : null}
        <PrimaryButton testID="srx01-continue" label={t('srx01.continue')} onPress={p.onContinue} disabled={!canContinue(p.selection) || p.preparing} />
      </View>

      <UndoToast
        testID="srx01-undo"
        visible={Boolean(p.undoRemoved)}
        message={t('srx01.pageRemoved')}
        onUndo={() => p.undoRemoved?.()}
        onDismiss={() => p.onDismissRemoved?.()}
      />

      <BottomSheet visible={p.addSheetOpen} onClose={p.onCloseAddSheet} title={t('srx01.addPage')} testID="srx01-add-sheet">
        <View style={styles.gapSm}>
          <Option testID="srx01-sheet-camera" icon="camera-outline" title={t('srx01.takePhoto')} hint={t('srx01.takePhotoHint')} onPress={p.onTakePhoto} />
          <Option testID="srx01-sheet-photos" icon="images-outline" title={t('srx01.choosePhotos')} hint={t('srx01.choosePhotosHint')} onPress={p.onChoosePhotos} />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={p.discardOpen}
        onClose={p.onKeepEditing}
        title={p.selection.pages.length === 1 ? t('srx01.discardTitleOne') : t('srx01.discardTitle', { count: p.selection.pages.length })}
        testID="srx01-discard"
      >
        <View style={styles.gapSm}>
          <Pressable testID="srx01-discard-confirm" accessibilityRole="button" onPress={p.onDiscard} style={({ pressed }) => [styles.danger, { backgroundColor: c.text.error }, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.inverse }}>
              {t('srx01.discard')}
            </Text>
          </Pressable>
          <Pressable testID="srx01-keep" accessibilityRole="button" onPress={p.onKeepEditing} style={({ pressed }) => [styles.plain, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('srx01.keepEditing')}
            </Text>
          </Pressable>
        </View>
      </BottomSheet>
    </View>
  );
}

function Option({ icon, title, hint, onPress, disabled = false, testID }: { icon: IconName; title: string; hint: string; onPress: () => void; disabled?: boolean; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => (pressed || disabled) && styles.dim}
    >
      <GlassCard style={styles.option}>
        <View style={[styles.optionIcon, { backgroundColor: c.bg.tintBlue }]}>
          <Icon name={icon} size="md" color={c.action.blue} />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {title}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {hint}
          </Text>
        </View>
        <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
      </GlassCard>
    </Pressable>
  );
}

function Thumb({ page, index, total, onRemove }: { page: CapturedPage; index: number; total: number; onRemove: () => void }) {
  const { color: c } = useTheme();
  const pdf = page.mimeType === 'application/pdf';
  const sourceIcon: IconName = page.source === 'camera' ? 'camera-outline' : page.source === 'photos' ? 'images-outline' : 'document-attach-outline';
  return (
    <View
      style={[styles.thumb, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}
      testID={`srx01-page-${index + 1}`}
      accessible
      accessibilityLabel={t('srx01.pageA11y', { page: index + 1, total, source: t(`srx01.source.${page.source}` as StringKey) })}
    >
      {pdf ? <Icon name="document-text-outline" size="lg" color={c.text.tertiary} /> : <Image source={{ uri: page.uri }} style={styles.image} resizeMode="cover" />}
      <View style={[styles.number, { backgroundColor: c.bg.surface }]}>
        <Icon name={sourceIcon} size="sm" color={c.text.secondary} />
        <Text variant="chip" tabular style={{ color: c.text.primary }}>
          {index + 1}
        </Text>
      </View>
      <Pressable
        testID={`srx01-remove-${index + 1}`}
        accessibilityRole="button"
        accessibilityLabel={t('srx01.removePage', { page: index + 1 })}
        onPress={onRemove}
        hitSlop={8}
        style={[styles.remove, { backgroundColor: c.text.primary }]}
      >
        <Icon name="close" size="sm" color={c.bg.surface} />
      </Pressable>
    </View>
  );
}

function Note({ icon, text, testID }: { icon: IconName; text: string; testID: string }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: c.bg.tintBlue }]} testID={testID}>
      <Icon name={icon} size="sm" color={c.text.link} />
      <Text variant="caption" style={[styles.flex, { color: c.text.primary }]}>
        {text}
      </Text>
    </View>
  );
}

function AccessNoteView({ text, onOpenSettings, testID }: { text: string; onOpenSettings: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <View style={[styles.note, styles.column, { backgroundColor: c.bg.tintBlue }]} testID={testID}>
      <Text variant="caption" style={{ color: c.text.primary }}>
        {text}
      </Text>
      <Pressable testID={`${testID}-settings`} accessibilityRole="button" onPress={onOpenSettings} style={({ pressed }) => [styles.link, pressed && styles.dim]}>
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('srx01.openSettings')}
        </Text>
      </Pressable>
    </View>
  );
}

export const captureStyles = StyleSheet.create({
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth * 2 },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingTop: space.sm },
  page: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xl, gap: space.md },
  gapSm: { gap: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60 },
  optionIcon: { width: 44, height: 44, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  strip: { gap: space.sm, paddingVertical: space.xs },
  thumb: { width: 88, height: 116, borderRadius: radius.input, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  addTile: { height: 116, minWidth: 88, borderRadius: radius.input, borderWidth: 1, borderStyle: 'dashed', gap: space.xxs, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md },
  number: { position: 'absolute', left: 4, bottom: 4, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4, borderRadius: radius.sm },
  remove: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.touchMin, alignSelf: 'flex-start' },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.input },
  column: { flexDirection: 'column', alignItems: 'flex-start' },
  footer: captureStyles.footer,
  danger: { minHeight: size.touchMin + 8, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  plain: { minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.6 },
});
