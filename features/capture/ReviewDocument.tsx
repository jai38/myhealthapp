// S-RX-02 Review Your Document (LOCKED 2026-11-22, spec S-RX-02, boards R02): between Add Health Record and the
// upload. The current page large, a "may be hard to read" note when a page is flagged (never a block), the page
// tools (Rotate, Crop, Retake, Remove), the numbered page strip with Add Page, and Continue pinned at the bottom,
// which shows the upload's progress with Stop under it. A view: CaptureFlow owns the pages and the upload.
// Nothing is classified or read here (S-RX-02 §3 "Not on this screen"). No page, name or size is logged (rule 8).
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import React, { useRef, useState } from 'react';
import { Image, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { Button } from '../../design/components/Actions/Button';
import { GlassCard } from '../../design/components/Glass';
import { ProgressBar } from '../../design/components/Feedback/ProgressBar';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { HeaderIcon } from '../recordsLibrary/RecordsParts';
import type { UploadView } from './AddHealthRecord';
import { canRemovePage, countsText, isPdf, pageMayBeHardToRead, pageTotal, positionText, type CaptureCounts, type CapturedPage, type Selection } from './captureModel';
import type { CropBox } from './pageEdit';

/** An exact copy of a record the person already saved (S-RX-02 §7). Only this person's own record is ever named. */
export interface ExactCopy {
  recordId: string;
  /** "Prescription" or the person's own title. */
  title: string;
  /** "12 Oct 2026", or null (shown as "No date"). */
  dated: string | null;
  pages: string;
  saved: string;
  thumbUri?: string;
}

export interface ReviewDocumentProps {
  name: string | null;
  selection: Selection;
  index: number;
  onIndex: (index: number) => void;
  upload: UploadView;
  offline: boolean;
  /** V02: saved on this phone, waiting, uploaded. */
  counts?: CaptureCounts;
  /** An edit is being made; the tools wait. */
  editing: boolean;
  onRotate: () => void;
  onCrop: () => void;
  onRetake: () => void;
  onAskRemove: () => void;
  onAddPage: () => void;
  removeAsk: boolean;
  onConfirmRemove: () => void;
  onCancelRemove: () => void;
  /** The page being cropped, or null. */
  cropOpen: boolean;
  onCropDone: (box: CropBox) => void;
  onCropReset: () => void;
  onCropCancel: () => void;
  canResetCrop: boolean;
  stopAsk: boolean;
  onAskStop: () => void;
  onConfirmStop: () => void;
  onKeepUploading: () => void;
  duplicate: ExactCopy | null;
  onViewSaved: () => void;
  onSaveSeparate: () => void;
  onCancelDuplicate: () => void;
  undo?: { message: string; onUndo: () => void; onDismiss: () => void };
  notice?: string | null;
  addSheetOpen: boolean;
  onCloseAddSheet: () => void;
  onTakePhoto: () => void;
  onChoosePhotos: () => void;
  onContinue: () => void;
  /** "Save without AI reading": absent when AI reading is off. */
  onSaveWithoutReading?: () => void;
  onTryAgain: () => void;
  onCancelWaiting: () => void;
  onBack: () => void;
}

export function ReviewDocument(p: ReviewDocumentProps) {
  const { isManaged } = useCurrentProfile();
  const { color: c } = useTheme();
  const pdf = isPdf(p.selection);
  const pages = p.selection.pages;
  const page = pages[Math.min(p.index, pages.length - 1)];
  const total = pageTotal(p.selection);
  const busy = p.upload.kind === 'uploading' || p.upload.kind === 'waiting';
  const flagged = !!page && pageMayBeHardToRead(page);
  const toolsOff = busy || p.editing;

  return (
    <View style={styles.fill} testID="srx02">
      <View style={styles.header}>
        <HeaderIcon testID="srx02-back" icon="chevron-back" label={t('common.back')} onPress={p.onBack} />
        <Text variant="title3" accessibilityRole="header" style={[styles.title, { color: c.text.primary }]}>
          {t('srx02.title')}
        </Text>
        <View style={[styles.position, { backgroundColor: c.dose.upcoming.bg }]} testID="srx02-position">
          <Text variant="chip" tabular style={{ color: c.text.secondary }}>
            {positionText(Math.min(p.index, Math.max(total, 1) - 1), total)}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        <View style={[styles.forPill, { backgroundColor: c.bg.glass, borderColor: c.bg.glassEdge }]} testID="srx02-for">
          <View style={[styles.forIcon, { backgroundColor: c.bg.tintBlue }]}>
            <Icon name="person-outline" size="sm" color={c.action.blue} />
          </View>
          <Text variant="callout" style={{ color: c.text.primary }}>
            {isManaged && p.name ? t('fam.forName', { name: p.name }) : p.name ? t('srx01.for', { name: p.name }) : t('srx01.forNoName')}
          </Text>
        </View>

        {p.offline ? (
          <View style={[styles.offline, { backgroundColor: c.bg.tintBlue }]} testID="srx02-offline">
            <Icon name="cloud-offline-outline" size="sm" color={c.text.link} />
            <View style={styles.flex}>
              <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                {t('srx02.offline')}
              </Text>
              <Text variant="caption" style={{ color: c.text.secondary }}>
                {t('srx02.offlineBody')}
              </Text>
            </View>
          </View>
        ) : null}

        {p.counts ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="srx02-counts">
            {countsText(p.counts)}
          </Text>
        ) : null}

        <GlassCard padding={space.sm} testID="srx02-preview">
          {page ? <PagePreview page={page} pdf={pdf} pages={total} number={p.index + 1} /> : null}
          {flagged ? (
            <View style={[styles.flag, { backgroundColor: c.dose.notConfirmed.bg }]} testID="srx02-flag" accessibilityRole="alert">
              <View style={styles.flex}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {t('srx02.blurTitle')}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('srx02.blurBody')}
                </Text>
              </View>
              {!toolsOff ? (
                <Pressable testID="srx02-flag-retake" accessibilityRole="button" accessibilityLabel={t('srx02.retake')} onPress={p.onRetake} style={[styles.flagButton, { backgroundColor: c.dose.notConfirmed.fg }]}>
                  <Text variant="chip" style={{ color: c.text.inverse }}>
                    {t('srx02.retake')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </GlassCard>

        {p.notice ? (
          <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="srx02-notice">
            {p.notice}
          </Text>
        ) : null}

        <GlassCard padding={space.xs} testID="srx02-tools">
          <View style={styles.tools}>
            {/* A PDF is added as it is: Rotate is the only page tool (S-RX-02 §3) and needs a PDF editor, which the app doesn't have yet, so a PDF shows none. */}
            {!pdf ? (
              <>
                <Tool testID="srx02-rotate" icon="refresh-outline" label={t('srx02.rotate')} disabled={toolsOff} onPress={p.onRotate} />
                <Tool testID="srx02-crop" icon="crop-outline" label={t('srx02.crop')} disabled={toolsOff} onPress={p.onCrop} />
                <Tool testID="srx02-retake" icon="camera-outline" label={t('srx02.retake')} disabled={toolsOff} onPress={p.onRetake} />
                <Tool testID="srx02-remove" icon="trash-outline" label={t('srx02.remove')} disabled={toolsOff || !canRemovePage(p.selection)} onPress={p.onAskRemove} />
              </>
            ) : null}
          </View>
        </GlassCard>

        {!pdf ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} testID="srx02-strip">
            {pages.map((pg, i) => {
              const selected = i === p.index;
              const dot = pageMayBeHardToRead(pg);
              return (
                <Pressable
                  key={pg.key}
                  testID={`srx02-thumb-${i + 1}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t(dot ? 'srx02.pageFlagged' : 'srx02.pageA11y', { n: i + 1, total })}
                  onPress={() => !busy && p.onIndex(i)}
                  style={[styles.thumb, { backgroundColor: c.bg.surface, borderColor: selected ? c.action.blue : c.bg.divider, borderWidth: selected ? 2 : 1 }]}
                >
                  <Thumb page={pg} />
                  <View style={[styles.thumbNumber, { backgroundColor: c.action.blueFill }]}>
                    <Text variant="chip" tabular style={{ color: c.text.inverse }}>
                      {i + 1}
                    </Text>
                  </View>
                  {dot ? <View style={[styles.dot, { backgroundColor: c.dose.notConfirmed.fg }]} testID={`srx02-thumb-${i + 1}-dot`} /> : null}
                </Pressable>
              );
            })}
            {pages.length < 10 ? (
              <Pressable testID="srx02-add-page" accessibilityRole="button" accessibilityLabel={t('srx02.addPage')} disabled={busy} onPress={p.onAddPage} style={[styles.thumb, styles.addTile, { borderColor: c.bg.divider }]}>
                <Icon name="add" size="md" color={c.action.blue} />
              </Pressable>
            ) : null}
          </ScrollView>
        ) : null}

        <Text variant="caption" style={{ color: c.text.secondary }} testID="srx02-hint">
          {t(pdf ? 'srx02.hintPdf' : 'srx02.hint')}
        </Text>

        {p.upload.kind === 'failed' ? (
          <View style={[styles.failed, { backgroundColor: c.dose.missed.bg }]} testID="srx02-failed" accessibilityRole="alert">
            <Text variant="bodyStrong" style={{ color: c.text.error }}>
              {t(p.upload.rejected ? 'srx01.rejectedTitle' : p.upload.alreadyUploaded ? 'srx01.alreadyTitle' : 'srx01.failedTitle')}
            </Text>
            <Text variant="caption" style={{ color: c.text.primary }}>
              {t(p.upload.rejected ? 'srx01.rejectedBody' : p.upload.alreadyUploaded ? 'srx01.alreadyBody' : 'srx01.failedBody')}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.footer}>
        {p.upload.kind === 'uploading' ? (
          <>
            <View style={styles.progress} testID="srx02-uploading" accessibilityLiveRegion="polite">
              <ProgressBar progress={p.upload.total > 0 ? p.upload.done / p.upload.total : 0} label={p.upload.done >= p.upload.total ? t('srx02.saving') : t('srx02.uploading', { n: p.upload.done + 1, total: p.upload.total })} />
            </View>
            <Button testID="srx02-stop" label={t('srx02.stop')} variant="text" fullWidth onPress={p.onAskStop} />
          </>
        ) : p.upload.kind === 'waiting' ? (
          <>
            <Button testID="srx02-continue" label={t('srx02.continueOnline')} fullWidth disabled onPress={p.onContinue} />
            <Button testID="srx02-cancel-waiting" label={t('srx01.cancelWaiting')} variant="text" fullWidth onPress={p.onCancelWaiting} />
          </>
        ) : p.upload.kind === 'failed' && !p.upload.rejected ? (
          <Button testID="srx02-try-again" label={t('srx01.tryAgain')} fullWidth onPress={p.onTryAgain} />
        ) : (
          <>
            <Button testID="srx02-continue" label={p.offline ? t('srx02.continueOnline') : t('srx02.continue')} fullWidth disabled={pages.length === 0} onPress={p.onContinue} />
            {p.onSaveWithoutReading ? (
              <Button testID="srx02-save-no-ai" label={t('srx01.saveNoAi')} variant="secondary" fullWidth disabled={pages.length === 0} onPress={p.onSaveWithoutReading} />
            ) : null}
          </>
        )}
      </View>

      <BottomSheet visible={p.removeAsk} onClose={p.onCancelRemove} title={t('srx02.removeTitle', { n: Math.min(p.index, pages.length - 1) + 1 })} testID="srx02-remove-sheet">
        <View style={styles.sheet}>
          <Text variant="body" style={{ color: c.text.secondary }}>
            {t('srx02.removeBody')}
          </Text>
          <Button testID="srx02-remove-go" label={t('srx02.removeGo')} variant="danger" fullWidth onPress={p.onConfirmRemove} />
          <Button testID="srx02-remove-cancel" label={t('common.cancel')} variant="text" fullWidth onPress={p.onCancelRemove} />
        </View>
      </BottomSheet>

      <BottomSheet visible={p.addSheetOpen} onClose={p.onCloseAddSheet} title={t('srx02.addPage')} testID="srx02-add-sheet">
        <View style={styles.sheet}>
          <Button testID="srx02-add-camera" label={t('srx01.takePhoto')} variant="secondary" fullWidth onPress={p.onTakePhoto} />
          <Button testID="srx02-add-photos" label={t('srx01.choosePhotos')} variant="secondary" fullWidth onPress={p.onChoosePhotos} />
        </View>
      </BottomSheet>

      <Dialog
        visible={p.stopAsk}
        title={t('srx02.stopTitle')}
        body={t('srx02.stopBody')}
        primaryLabel={t('srx02.keepUploading')}
        onPrimary={p.onKeepUploading}
        secondaryLabel={t('srx02.stopGo')}
        onSecondary={p.onConfirmStop}
        onClose={p.onKeepUploading}
        testID="srx02-stop-dialog"
      />

      <BottomSheet visible={p.duplicate !== null} onClose={p.onCancelDuplicate} title={t('srx02.dupTitle')} testID="srx02-dup-sheet">
        {p.duplicate ? (
          <View style={styles.sheet}>
            <Text variant="body" style={{ color: c.text.secondary }}>
              {t('srx02.dupBody')}
            </Text>
            <View style={[styles.dupCard, { backgroundColor: c.bg.tintBlue }]} testID="srx02-dup-card">
              <View style={[styles.dupThumb, { backgroundColor: c.bg.surface }]}>
                {p.duplicate.thumbUri ? <Image source={{ uri: p.duplicate.thumbUri }} style={styles.dupThumb} resizeMode="cover" accessibilityLabel={t('reading.thumbA11y')} /> : <Icon name="document-text-outline" size="md" color={c.text.tertiary} />}
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong" style={{ color: c.text.primary }}>
                  {p.duplicate.title}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {p.duplicate.dated ? t('srx02.dupDated', { date: p.duplicate.dated, pages: p.duplicate.pages }) : t('srx02.dupNoDate', { pages: p.duplicate.pages })}
                </Text>
                <Text variant="caption" style={{ color: c.text.secondary }}>
                  {t('srx02.dupSaved', { date: p.duplicate.saved })}
                </Text>
              </View>
            </View>
            <Button testID="srx02-dup-view" label={t('srx02.dupView')} fullWidth onPress={p.onViewSaved} />
            <Button testID="srx02-dup-separate" label={t('srx02.dupSeparate')} variant="secondary" fullWidth onPress={p.onSaveSeparate} />
            <Text variant="caption" align="center" style={{ color: c.text.secondary }}>
              {t('srx02.dupSeparateNote')}
            </Text>
            <Button testID="srx02-dup-cancel" label={t('srx02.dupCancel')} variant="text" fullWidth onPress={p.onCancelDuplicate} />
          </View>
        ) : null}
      </BottomSheet>

      {p.cropOpen && page ? <CropView page={page} canReset={p.canResetCrop} onDone={p.onCropDone} onReset={p.onCropReset} onCancel={p.onCropCancel} /> : null}

      <UndoToast testID="srx02-undo" visible={!!p.undo} message={p.undo?.message ?? ''} onUndo={p.undo?.onUndo ?? (() => undefined)} onDismiss={p.undo?.onDismiss ?? (() => undefined)} />
    </View>
  );
}

function Tool({ icon, label, onPress, disabled, testID }: { icon: IconName; label: string; onPress: () => void; disabled: boolean; testID: string }) {
  const { color: c } = useTheme();
  const tone = disabled ? c.text.disabled : c.action.blue;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.tool}>
      <Icon name={icon} size="md" color={tone} />
      <Text variant="caption2" numberOfLines={1} style={{ color: disabled ? c.text.disabled : c.text.primary }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A drawn page, for a PDF and for a photo with no picture to show. */
function Sheet({ compact = false }: { compact?: boolean }) {
  const { color: c } = useTheme();
  const lines = compact ? [0.7, 0.9, 0.55] : [0.4, 0.8, 0.9, 0.9, 0.7, 0.85, 0.5];
  return (
    <View style={[styles.sheetPaper, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }, compact && styles.sheetCompact]}>
      {lines.map((w, i) => (
        <View key={i} style={[styles.sheetLine, { width: `${w * 100}%`, backgroundColor: c.bg.divider }]} />
      ))}
    </View>
  );
}

function PagePreview({ page, pdf, pages, number }: { page: CapturedPage; pdf: boolean; pages: number; number: number }) {
  const { color: c } = useTheme();
  if (pdf || !page.uri) {
    return (
      <View style={styles.previewBox} testID="srx02-page" accessible accessibilityLabel={pdf ? t('srx02.pdfTile', { pages: pages === 1 ? t('srx01.pageOne') : t('srx01.pages', { count: pages }) }) : undefined}>
        <Sheet />
        {pdf ? (
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('srx02.pdfTile', { pages: pages === 1 ? t('srx01.pageOne') : t('srx01.pages', { count: pages }) })}
          </Text>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.previewBox} testID="srx02-page">
      <Image source={{ uri: page.uri }} resizeMode="contain" style={styles.previewImage} testID="srx02-page-image" accessible accessibilityLabel={t('srx02.pageA11y', { n: number, total: pages })} accessibilityIgnoresInvertColors />
    </View>
  );
}

function Thumb({ page }: { page: CapturedPage }) {
  if (!page.uri) return <Sheet compact />;
  // The button around it names the page.
  return <Image source={{ uri: page.uri }} resizeMode="cover" style={styles.thumbImage} accessibilityIgnoresInvertColors accessible={false} alt="" />;
}

// ---- Crop: four corner handles over the page (S-RX-02 §4) ---------------------------------------------------

const HANDLE = 28;
const MIN_BOX = 80;

function CropView({ page, canReset, onDone, onReset, onCancel }: { page: CapturedPage; canReset: boolean; onDone: (box: CropBox) => void; onReset: () => void; onCancel: () => void }) {
  const { color: c } = useTheme();
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  const aspect = page.width && page.height ? page.width / page.height : 0.75;
  // The picture drawn as large as fits, centred.
  const fit = area ? (area.w / area.h > aspect ? { w: area.h * aspect, h: area.h } : { w: area.w, h: area.w / aspect }) : null;
  const [box, setBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const start = useRef(box);
  start.current = box;
  const fitRef = useRef(fit);
  fitRef.current = fit;
  const current = box ?? (fit ? { x0: 0, y0: 0, x1: fit.w, y1: fit.h } : null);

  const handle = (corner: 'tl' | 'tr' | 'bl' | 'br') => {
    let origin: { x0: number; y0: number; x1: number; y1: number } | null = null;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const f = fitRef.current;
        origin = start.current ?? (f ? { x0: 0, y0: 0, x1: f.w, y1: f.h } : null);
      },
      onPanResponderMove: (_e, g) => {
        const f = fitRef.current;
        if (!origin || !f) return;
        let { x0, y0, x1, y1 } = origin;
        if (corner === 'tl' || corner === 'bl') x0 = Math.min(Math.max(0, origin.x0 + g.dx), x1 - MIN_BOX);
        else x1 = Math.max(Math.min(f.w, origin.x1 + g.dx), x0 + MIN_BOX);
        if (corner === 'tl' || corner === 'tr') y0 = Math.min(Math.max(0, origin.y0 + g.dy), y1 - MIN_BOX);
        else y1 = Math.max(Math.min(f.h, origin.y1 + g.dy), y0 + MIN_BOX);
        setBox({ x0, y0, x1, y1 });
      },
    });
  };
  const responders = useRef({ tl: handle('tl'), tr: handle('tr'), bl: handle('bl'), br: handle('br') }).current;

  const done = () => {
    if (!fit || !current || !page.width || !page.height) return onCancel();
    const sx = page.width / fit.w;
    const sy = page.height / fit.h;
    onDone({ originX: Math.round(current.x0 * sx), originY: Math.round(current.y0 * sy), width: Math.max(1, Math.round((current.x1 - current.x0) * sx)), height: Math.max(1, Math.round((current.y1 - current.y0) * sy)) });
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.cropRoot, { backgroundColor: c.bg.viewer }]} testID="srx02-crop-view">
      <View style={styles.cropBar}>
        <Pressable testID="srx02-crop-cancel" accessibilityRole="button" accessibilityLabel={t('srx02.cropCancel')} onPress={onCancel} hitSlop={8}>
          <Text variant="bodyStrong" style={{ color: c.text.onViewer }}>
            {t('srx02.cropCancel')}
          </Text>
        </Pressable>
        <Text variant="bodyStrong" style={{ color: c.text.onViewer }}>
          {t('srx02.cropTitle')}
        </Text>
        <Pressable testID="srx02-crop-done" accessibilityRole="button" accessibilityLabel={t('srx02.cropDone')} onPress={done} hitSlop={8}>
          <Text variant="bodyStrong" style={{ color: c.text.onViewer }}>
            {t('srx02.cropDone')}
          </Text>
        </Pressable>
      </View>
      <View style={styles.cropArea} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {fit && current ? (
          <View style={{ width: fit.w, height: fit.h }}>
            {page.uri ? <Image source={{ uri: page.uri }} resizeMode="contain" style={{ width: fit.w, height: fit.h }} accessible accessibilityLabel={t('reading.thumbA11y')} accessibilityIgnoresInvertColors /> : <View style={{ width: fit.w, height: fit.h, backgroundColor: c.bg.surface }} />}
            <View pointerEvents="none" style={[styles.cropBox, { left: current.x0, top: current.y0, width: current.x1 - current.x0, height: current.y1 - current.y0, borderColor: c.action.blue }]} />
            {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
              <View
                key={corner}
                testID={`srx02-crop-handle-${corner}`}
                accessibilityLabel={t('srx02.cropHint')}
                {...responders[corner].panHandlers}
                style={[styles.cropHandle, { backgroundColor: c.action.blue, left: (corner.endsWith('l') ? current.x0 : current.x1) - HANDLE / 2, top: (corner.startsWith('t') ? current.y0 : current.y1) - HANDLE / 2 }]}
              />
            ))}
          </View>
        ) : null}
      </View>
      <Text variant="caption" align="center" style={{ color: c.text.onViewer }}>
        {t('srx02.cropHint')}
      </Text>
      {canReset ? (
        <Pressable testID="srx02-crop-reset" accessibilityRole="button" accessibilityLabel={t('srx02.cropReset')} onPress={onReset} style={styles.cropReset}>
          <Text variant="bodyStrong" style={{ color: c.text.onViewer }}>
            {t('srx02.cropReset')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingTop: space.sm },
  title: { flex: 1, textAlign: 'center' },
  position: { paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.full, minWidth: 44, alignItems: 'center' },
  page: { padding: space.lg, gap: space.md, paddingBottom: space.xl },
  forPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs, paddingLeft: space.xs, paddingRight: space.md, borderRadius: radius.full, borderWidth: 1 },
  forIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  offline: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, padding: space.md, borderRadius: radius.input },
  previewBox: { height: 320, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  previewImage: { width: '100%', height: '100%' },
  sheetPaper: { width: 200, height: 260, borderRadius: 8, borderWidth: 1, padding: space.md, gap: 12, justifyContent: 'flex-start' },
  sheetCompact: { width: '100%', height: '100%', borderRadius: 4, padding: 6, gap: 4, borderWidth: 0 },
  sheetLine: { height: 6, borderRadius: 3 },
  flag: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.input, marginTop: space.sm },
  flagButton: { minHeight: 32, paddingHorizontal: space.md, borderRadius: radius.full, justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around' },
  tool: { minWidth: 64, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: space.xs },
  strip: { gap: space.sm, paddingVertical: space.xs },
  thumb: { width: 56, height: 72, borderRadius: radius.iconChip, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbImage: { width: '100%', height: '100%' },
  thumbNumber: { position: 'absolute', left: 4, bottom: 4, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  dot: { position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4 },
  addTile: { borderWidth: 1, borderStyle: 'dashed' },
  failed: { gap: 2, padding: space.md, borderRadius: radius.input },
  footer: { paddingHorizontal: space.lg, paddingBottom: space.lg, paddingTop: space.sm, gap: space.xs },
  progress: { minHeight: size.touchMin, justifyContent: 'center' },
  sheet: { gap: space.md, paddingBottom: space.lg },
  dupCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.input },
  dupThumb: { width: 44, height: 56, borderRadius: 6, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cropRoot: { padding: space.lg, gap: space.md, zIndex: 10 },
  cropBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: size.touchMin },
  cropArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cropBox: { position: 'absolute', borderWidth: 2 },
  cropHandle: { position: 'absolute', width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, opacity: 0.9 },
  cropReset: { alignSelf: 'center', minHeight: size.touchMin, justifyContent: 'center' },
});
