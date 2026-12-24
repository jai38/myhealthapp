// S-RX-01 Add Health Record (LOCKED 2026-11-22, designes/design/specs/S-RX-01-add-health-record.md;
// canvas R01 in docs/phases/v2-04-screens/). A view: CaptureFlow owns the data. Nothing is read
// or classified here; Continue uploads the pages and creates the record (Plan v2 Phase 4).
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { KeyboardAvoider } from '../../design/components/Containers/KeyboardAvoider';
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../design/components/Actions/Button';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { ProgressBar } from '../../design/components/Feedback/ProgressBar';
import { GlassCard, PrimaryButton } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { SHOW_AI_READING_SWITCH } from '../../services/config/features';
import type { StringKey } from '../../design/strings';
import { HeaderIcon } from '../recordsLibrary/RecordsParts';
import { canAddPhotos, canContinue, countsText, formatSize, isPdf, pageTotal, type CaptureCounts, type CapturedPage, type Selection } from './captureModel';

export type AccessNote = 'camera' | 'photos' | null;

/** A problem (red) or a plain note (blue) under the options: a file's problem, a limit, "Already added". */
export interface CaptureNotice {
  tone: 'error' | 'info';
  title: string;
  body?: string;
}

/** What Continue is doing. */
export type UploadView =
  | { kind: 'idle' }
  | { kind: 'uploading'; done: number; total: number }
  | { kind: 'failed'; rejected: boolean; alreadyUploaded?: boolean }
  /** Offline after Continue: pages kept, upload starts when the connection is back. */
  | { kind: 'waiting' };

export interface AddHealthRecordProps {
  name: string | null;
  selection: Selection;
  preparing: boolean;
  offline: boolean;
  notice: CaptureNotice | null;
  accessOff: AccessNote;
  upload: UploadView;
  onOpenSettings: () => void;
  onTakePhoto: () => void;
  onChoosePhotos: () => void;
  onUploadFile: () => void;
  onRemove: (index: number) => void;
  /** "Your phone is full" (ED-01 §5): shown when a photo could not be written. */
  storageFullOpen?: boolean;
  onStorageTryAgain?: () => void;
  onStorageCancel?: () => void;
  addSheetOpen: boolean;
  onOpenAddSheet: () => void;
  onCloseAddSheet: () => void;
  tipsOpen: boolean;
  onOpenTips: () => void;
  onCloseTips: () => void;
  onContinue: () => void;
  /** "Save without AI reading": absent when AI reading is off (Continue already saves without it). */
  onSaveWithoutReading?: () => void;
  onTryAgain: () => void;
  onCancelWaiting: () => void;
  onBack: () => void;
  discardOpen: boolean;
  onDiscard: () => void;
  onKeepEditing: () => void;
  /** "Page removed · Undo" after a remove, until dismissed. */
  undoRemoved?: () => void;
  onDismissRemoved?: () => void;
  /** The AI reading switch: true or null (unknown, the server default) is on. */
  aiReading?: boolean | null;
  /** V02: saved on this phone, waiting, uploaded. */
  counts?: CaptureCounts;
}

export function AddHealthRecord(p: AddHealthRecordProps) {
  const { isManaged } = useCurrentProfile();
  const { color: c } = useTheme();
  const pdf = isPdf(p.selection);
  const has = p.selection.pages.length > 0;
  const total = pageTotal(p.selection);
  const busy = p.upload.kind === 'uploading' || p.upload.kind === 'waiting';
  const canAdd = canAddPhotos(p.selection) && !p.preparing && !busy;
  const showSelected = has || p.preparing;
  return (
    <KeyboardAvoider style={styles.fill} testID="srx01">
      <View style={styles.header}>
        <HeaderIcon testID="srx01-back" icon="chevron-back" label={t('common.back')} onPress={p.onBack} />
        <Text variant="title3" accessibilityRole="header" style={[styles.flex, { color: c.text.primary }]}>
          {t('srx01.title')}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={[styles.forPill, { backgroundColor: c.bg.glass, borderColor: c.bg.glassEdge }]} testID="srx01-for">
          <View style={[styles.forIcon, { backgroundColor: c.bg.tintBlue }]}>
            <Icon name="person-outline" size="sm" color={c.action.blue} />
          </View>
          <Text variant="callout" style={{ color: c.text.primary }}>
            {isManaged && p.name ? t('fam.forName', { name: p.name }) : p.name ? t('srx01.for', { name: p.name }) : t('srx01.forNoName')}
          </Text>
        </View>

        {p.offline ? <Note testID="srx01-offline" icon="cloud-offline-outline" text={t('srx01.offline')} /> : null}
        {!p.offline ? <Note testID="srx01-keep-note" icon="information-circle-outline" text={t('srx01.keepNote')} /> : null}
        {has && p.counts ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="srx01-counts">
            {countsText(p.counts)}
          </Text>
        ) : null}

        <View style={styles.gapSm}>
          <Text variant="title1" style={{ color: c.text.primary }}>
            {t('srx01.introTitle')}
          </Text>
          {!showSelected ? (
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('srx01.introBody')}
            </Text>
          ) : null}
        </View>

        {!pdf ? (
          <GlassCard padding={space.sm} testID="srx01-options">
            <Option
              testID="srx01-camera"
              icon="camera-outline"
              title={t('srx01.takePhoto')}
              hint={p.accessOff === 'camera' ? t('srx01.cameraOffHint') : t('srx01.takePhotoHint')}
              warn={p.accessOff === 'camera'}
              onPress={p.onTakePhoto}
              disabled={!canAdd}
              settings={p.accessOff === 'camera' ? p.onOpenSettings : undefined}
            />
            <Divider />
            <Option
              testID="srx01-photos"
              icon="images-outline"
              title={t('srx01.choosePhotos')}
              hint={p.accessOff === 'photos' ? t('srx01.photosOff') : t('srx01.choosePhotosHint')}
              warn={p.accessOff === 'photos'}
              onPress={p.onChoosePhotos}
              disabled={!canAdd}
              settings={p.accessOff === 'photos' ? p.onOpenSettings : undefined}
            />
            <Divider />
            <Option testID="srx01-file" icon="document-attach-outline" title={t('srx01.uploadFile')} hint={t('srx01.uploadFileHint')} onPress={p.onUploadFile} disabled={p.preparing || busy} teal />
          </GlassCard>
        ) : null}

        {p.notice ? (
          <View style={[styles.note, { backgroundColor: p.notice.tone === 'error' ? c.dose.missed.bg : c.bg.tintBlue }]} accessibilityRole="alert" testID="srx01-message">
            <Icon name={p.notice.tone === 'error' ? 'warning-outline' : 'information-circle-outline'} size="sm" color={p.notice.tone === 'error' ? c.text.error : c.text.link} />
            <View style={styles.flex}>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {p.notice.title}
              </Text>
              {p.notice.body ? (
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {p.notice.body}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        <Pressable testID="srx01-tips" accessibilityRole="button" onPress={p.onOpenTips} style={({ pressed }) => [styles.link, pressed && styles.dim]}>
          <Icon name="information-circle-outline" size="sm" color={c.text.link} />
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('srx01.tips')}
          </Text>
        </Pressable>

        {showSelected ? (
          <View style={styles.gapSm} testID="srx01-selected">
            <View style={styles.selectedHeader}>
              <Text variant="title3" style={{ color: c.text.primary }}>
                {t('srx01.selected')}
              </Text>
              <Text variant="caption" tabular style={{ color: c.text.secondary }} testID="srx01-count">
                {p.preparing ? t('srx01.preparing') : pdf ? (total === 1 ? t('srx01.fileCountOne') : t('srx01.fileCount', { count: total })) : total === 1 ? t('srx01.pageOne') : t('srx01.pages', { count: total })}
              </Text>
            </View>
            {pdf ? (
              <PdfCard page={p.selection.pages[0]!} disabled={busy} onRemove={() => p.onRemove(0)} />
            ) : (
              <ScrollView horizontal contentContainerStyle={styles.strip} showsHorizontalScrollIndicator={false}>
                {p.selection.pages.map((page, i) => (
                  <Thumb key={page.key} page={page} index={i} total={p.selection.pages.length} disabled={busy} onRemove={() => p.onRemove(i)} />
                ))}
                {p.preparing ? (
                  <View testID="srx01-skeleton">
                    <Skeleton shape="block" width={88} height={116} />
                  </View>
                ) : null}
                {has && !p.preparing ? (
                  <Pressable
                    testID="srx01-add-page"
                    accessibilityRole="button"
                    accessibilityLabel={t('srx01.addPage')}
                    accessibilityState={{ disabled: !canAdd }}
                    disabled={!canAdd}
                    onPress={p.onOpenAddSheet}
                    style={({ pressed }) => [styles.addTile, { borderColor: c.bg.divider, backgroundColor: c.bg.glass }, (pressed || !canAdd) && styles.dim]}
                  >
                    <Icon name="add" size="md" color={c.text.link} />
                    <Text variant="caption" style={{ color: c.text.link }}>
                      {t('srx01.addPage')}
                    </Text>
                  </Pressable>
                ) : null}
              </ScrollView>
            )}
            {pdf ? (
              <View style={styles.gapXs}>
                <Text variant="caption" style={{ color: c.text.secondary }} testID="srx01-pdf-note">
                  {t('srx01.pdfAsIsFull')}
                </Text>
                <Pressable testID="srx01-choose-different" accessibilityRole="button" disabled={busy} onPress={p.onUploadFile} style={({ pressed }) => [styles.link, pressed && styles.dim]}>
                  <Text variant="bodyStrong" style={{ color: c.text.link }}>
                    {t('srx01.chooseDifferent')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            {!pdf && has && !canAddPhotos(p.selection) ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="srx01-limit">
                {t('srx01.pageLimit')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: c.bg.divider }]}>
        {p.upload.kind === 'uploading' ? (
          <ProgressBar
            testID="srx01-progress"
            progress={p.upload.total > 0 ? p.upload.done / p.upload.total : 0}
            label={p.upload.done >= p.upload.total ? t('srx01.saving') : t('srx01.uploading', { page: p.upload.done + 1, total: p.upload.total })}
          />
        ) : null}
        {has && p.upload.kind !== 'uploading' ? (
          <View style={styles.aiNote} testID="srx01-ai-note">
            <Text variant="caption" style={{ color: c.text.secondary }} testID="srx01-ai-line">
              {p.aiReading === false ? t('srx01.aiOffLine') : t('srx01.aiOnLine')}
            </Text>
            {p.aiReading !== false || SHOW_AI_READING_SWITCH ? (
              <Text variant="caption" style={{ color: c.text.secondary }} testID="srx01-noai-line">
                {t('srx01.noAiLine')}
              </Text>
            ) : null}
          </View>
        ) : null}
        {p.upload.kind === 'failed' ? (
          <View style={[styles.note, { backgroundColor: c.dose.missed.bg }]} accessibilityRole="alert" testID="srx01-failed">
            <Icon name="warning-outline" size="sm" color={c.text.error} />
            <View style={styles.flex}>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {p.upload.rejected ? t('srx01.rejectedTitle') : p.upload.alreadyUploaded ? t('srx01.alreadyTitle') : t('srx01.failedTitle')}
              </Text>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {p.upload.rejected ? t('srx01.rejectedBody') : p.upload.alreadyUploaded ? t('srx01.alreadyBody') : t('srx01.failedBody')}
              </Text>
            </View>
          </View>
        ) : null}
        {p.upload.kind === 'waiting' ? (
          <View style={[styles.note, { backgroundColor: c.bg.tintBlue }]} accessibilityRole="alert" testID="srx01-waiting">
            <Icon name="cloud-offline-outline" size="sm" color={c.text.link} />
            <View style={styles.flex}>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {t('srx01.waitingTitle')}
              </Text>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('srx01.waitingBody')}
              </Text>
            </View>
          </View>
        ) : null}
        {p.upload.kind === 'failed' ? (
          <PrimaryButton testID="srx01-try-again" label={t('srx01.tryAgain')} onPress={p.onTryAgain} />
        ) : p.upload.kind === 'waiting' ? (
          <Pressable testID="srx01-cancel-waiting" accessibilityRole="button" onPress={p.onCancelWaiting} style={({ pressed }) => [styles.plain, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('srx01.cancelWaiting')}
            </Text>
          </Pressable>
        ) : p.upload.kind === 'uploading' ? null : (
          <>
            <PrimaryButton testID="srx01-continue" label={t('srx01.continue')} onPress={p.onContinue} disabled={!canContinue(p.selection) || p.preparing} />
            {p.onSaveWithoutReading && canContinue(p.selection) ? (
              <Button testID="srx01-save-no-ai" label={t('srx01.saveNoAi')} variant="secondary" fullWidth disabled={p.preparing} onPress={p.onSaveWithoutReading} />
            ) : null}
          </>
        )}
      </View>

      <UndoToast
        testID="srx01-undo"
        visible={Boolean(p.undoRemoved)}
        message={t('srx01.pageRemoved')}
        onUndo={() => p.undoRemoved?.()}
        onDismiss={() => p.onDismissRemoved?.()}
      />

      <BottomSheet visible={p.addSheetOpen} onClose={p.onCloseAddSheet} title={t('srx01.addPage')} testID="srx01-add-sheet">
        <GlassCard padding={space.sm}>
          <Option testID="srx01-sheet-camera" icon="camera-outline" title={t('srx01.takePhoto')} hint={t('srx01.takePhotoHint')} onPress={p.onTakePhoto} />
          <Divider />
          <Option testID="srx01-sheet-photos" icon="images-outline" title={t('srx01.choosePhotos')} hint={t('srx01.choosePhotosHint')} onPress={p.onChoosePhotos} />
        </GlassCard>
      </BottomSheet>

      <BottomSheet visible={p.storageFullOpen === true} onClose={() => p.onStorageCancel?.()} title={t('storage.fullTitle')} testID="srx01-storage-full">
        <View style={styles.gapSm}>
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {t('storage.fullBody')}
          </Text>
          <PrimaryButton testID="srx01-storage-retry" label={t('storage.tryAgain')} onPress={() => p.onStorageTryAgain?.()} />
          <Pressable testID="srx01-storage-cancel" accessibilityRole="button" onPress={() => p.onStorageCancel?.()} style={({ pressed }) => [styles.plain, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('storage.cancel')}
            </Text>
          </Pressable>
        </View>
      </BottomSheet>

      <BottomSheet visible={p.tipsOpen} onClose={p.onCloseTips} title={t('srx01.tipsTitle')} testID="srx01-tips-sheet">
        <View style={styles.gapSm}>
          {(['srx01.tip1', 'srx01.tip2', 'srx01.tip3', 'srx01.tip4'] as const).map((key) => (
            <View key={key} style={styles.tip}>
              <Icon name="checkmark-circle" size="sm" color={c.text.teal} />
              <Text variant="body" style={[styles.flex, { color: c.text.primary }]}>
                {t(key)}
              </Text>
            </View>
          ))}
        </View>
      </BottomSheet>

      <BottomSheet
        visible={p.discardOpen}
        onClose={p.onKeepEditing}
        title={p.selection.pages.length === 1 ? t('srx01.discardTitleOne') : t('srx01.discardTitle', { count: p.selection.pages.length })}
        testID="srx01-discard"
      >
        <View style={styles.gapSm}>
          <Text variant="callout" style={{ color: c.text.secondary }}>
            {t('srx01.discardBody')}
          </Text>
          <Pressable testID="srx01-discard-confirm" accessibilityRole="button" onPress={p.onDiscard} style={({ pressed }) => [styles.danger, { backgroundColor: c.action.dangerFill }, pressed && styles.dim]}>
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
    </KeyboardAvoider>
  );
}

function Divider() {
  const { color: c } = useTheme();
  return <View style={[styles.divider, { backgroundColor: c.bg.divider }]} />;
}

interface OptionProps {
  icon: IconName;
  title: string;
  hint: string;
  onPress: () => void;
  disabled?: boolean;
  warn?: boolean;
  teal?: boolean;
  /** Shows the small Settings pill (access is off). */
  settings?: () => void;
  testID: string;
}

function Option({ icon, title, hint, onPress, disabled = false, warn = false, teal = false, settings, testID }: OptionProps) {
  const { color: c } = useTheme();
  const off = warn;
  return (
    <View style={styles.optionRow}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${hint}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.option, (pressed || disabled) && styles.dim]}
      >
        <View style={[styles.optionIcon, { backgroundColor: off ? c.bg.divider : teal ? c.bg.tintTeal : c.bg.tintBlue }]}>
          <Icon name={icon} size="md" color={off ? c.text.tertiary : teal ? c.text.teal : c.action.blue} />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" style={{ color: off ? c.text.secondary : c.text.primary }}>
            {title}
          </Text>
          <Text variant="caption" style={{ color: warn ? c.dose.notConfirmed.fg : c.text.secondary }}>
            {hint}
          </Text>
        </View>
        {!settings ? <Icon name="chevron-forward" size="md" color={c.text.tertiary} /> : null}
      </Pressable>
      {settings ? (
        <Pressable testID={`${testID}-settings`} accessibilityRole="button" accessibilityLabel={t('srx01.openSettings')} onPress={settings} style={({ pressed }) => [styles.settingsPill, { backgroundColor: c.bg.tintBlue }, pressed && styles.dim]}>
          <Text variant="chip" style={{ color: c.text.link }}>
            {t('srx01.openSettings')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function PdfCard({ page, onRemove, disabled }: { page: CapturedPage; onRemove: () => void; disabled: boolean }) {
  const { color: c } = useTheme();
  const pages = page.pdfPages ?? 1;
  return (
    <GlassCard testID="srx01-pdf">
      <View style={styles.pdfRow}>
        <View style={[styles.pdfBadge, { backgroundColor: c.dose.missed.bg }]}>
          <Text variant="chip" style={{ color: c.text.error }}>
            PDF
          </Text>
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ color: c.text.primary }}>
            {page.name || t('srx01.uploadFile')}
          </Text>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('srx01.pdfMeta', { pages: pages === 1 ? t('srx01.pageOne') : t('srx01.pages', { count: pages }), size: formatSize(page.sizeBytes) })}
          </Text>
        </View>
        <Pressable
          testID="srx01-remove-file"
          accessibilityRole="button"
          accessibilityLabel={t('srx01.removeFile')}
          disabled={disabled}
          onPress={onRemove}
          style={[styles.removeFile, { backgroundColor: c.bg.divider }]}
        >
          <Icon name="close" size="sm" color={c.text.secondary} />
        </Pressable>
      </View>
    </GlassCard>
  );
}

function Thumb({ page, index, total, onRemove, disabled }: { page: CapturedPage; index: number; total: number; onRemove: () => void; disabled: boolean }) {
  const { color: c } = useTheme();
  const sourceIcon: IconName = page.source === 'camera' ? 'camera-outline' : page.source === 'photos' ? 'images-outline' : 'document-attach-outline';
  return (
    <View
      style={[styles.thumb, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}
      testID={`srx01-page-${index + 1}`}
      accessible
      accessibilityLabel={t('srx01.pageA11y', { page: index + 1, total, source: t(`srx01.source.${page.source}` as StringKey) })}
    >
      <Image source={{ uri: page.uri }} style={styles.image} resizeMode="cover" />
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
        disabled={disabled}
        onPress={onRemove}
        hitSlop={12}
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
    <View style={[styles.note, styles.noteRow, { backgroundColor: c.bg.tintBlue }]} testID={testID} accessibilityRole="alert">
      <Icon name={icon} size="sm" color={c.text.link} />
      <Text variant="caption" style={[styles.flex, { color: c.text.primary }]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingTop: space.sm },
  page: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xl, gap: space.md },
  gapSm: { gap: space.sm },
  gapXs: { gap: space.xxs },
  forPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs, paddingLeft: space.xs, paddingRight: space.md, borderRadius: radius.full, borderWidth: 1 },
  forIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  option: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingVertical: space.xs },
  optionIcon: { width: 44, height: 44, borderRadius: radius.iconChip, alignItems: 'center', justifyContent: 'center' },
  settingsPill: { minHeight: 34, paddingHorizontal: space.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  divider: { height: StyleSheet.hairlineWidth * 2 },
  selectedHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  strip: { gap: space.sm, paddingVertical: space.xs },
  thumb: { width: 88, height: 116, borderRadius: radius.input, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  addTile: { height: 116, minWidth: 88, borderRadius: radius.input, borderWidth: 1.5, borderStyle: 'dashed', gap: space.xxs, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md },
  number: { position: 'absolute', left: 4, bottom: 4, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4, borderRadius: radius.sm },
  remove: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pdfRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pdfBadge: { width: 48, height: 58, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  removeFile: { width: size.touchMin, height: size.touchMin, borderRadius: size.touchMin / 2, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.touchMin, alignSelf: 'flex-start' },
  aiNote: { gap: space.xs },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, padding: space.md, borderRadius: radius.input },
  noteRow: { alignItems: 'center' },
  tip: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth * 2 },
  danger: { minHeight: size.touchMin + 8, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  plain: { minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.6 },
});
