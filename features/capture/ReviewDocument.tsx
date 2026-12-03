// S-RX-02 Review Your Document (LOCKED 2026-11-22, designes/design/specs/S-RX-02-review-your-document.md).
// A view. Pages are checked, turned, reordered or removed (each with Undo), then Continue
// uploads the private staged upload and runs the exact-copy check. Nothing is classified, read
// or saved here.
//
// Not built yet: Crop (needs an image editor package and its own canvas design), the blur/dark
// quality hint (S-RX-02 OPEN-4, thresholds to tune), drag to reorder (Move earlier / later
// buttons do the same job and work with a screen reader).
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
import { useFontScale, STACK_AT_FONT_SCALE } from '../../design/useFontScale';
import type { StagedUpload } from '../../services/records/records-types';
import { HeaderIcon } from '../recordsLibrary/RecordsParts';
import { categoryShortName, formatAddedAt, formatDay } from '../recordsLibrary/recordsModel';
import { captureStyles } from './AddHealthRecord';
import { isPdf, pageTotal, type EditState } from './captureModel';

/** uploaded: the staged upload is on the server; S-RX-03 (reading and saving) arrives in Phase 9. */
export type UploadStatus = 'ready' | 'uploading' | 'checking' | 'failed' | 'rejected' | 'offline' | 'uploaded';

export interface ReviewDocumentProps {
  name: string | null;
  edit: EditState;
  onSelect: (index: number) => void;
  onRotate: () => void;
  onRetake: () => void;
  onMove: (by: -1 | 1) => void;
  onAskRemove: () => void;
  removeOpen: boolean;
  onConfirmRemove: () => void;
  onCancelRemove: () => void;
  /** The Undo toast's message after an edit, or null. */
  undoMessage: string | null;
  onUndo: () => void;
  onDismissUndo: () => void;
  status: UploadStatus;
  progress: { sent: number; total: number } | null;
  onContinue: () => void;
  stopOpen: boolean;
  onAskStop: () => void;
  onConfirmStop: () => void;
  onKeepUploading: () => void;
  duplicate: NonNullable<StagedUpload['exactCopyOf']> | null;
  onViewSaved: () => void;
  onSaveSeparate: () => void;
  onCancelDuplicate: () => void;
  onBack: () => void;
}

export function ReviewDocument(p: ReviewDocumentProps) {
  const { color: c } = useTheme();
  const stacked = useFontScale() > STACK_AT_FONT_SCALE;
  const { selection, current } = p.edit;
  const pdf = isPdf(selection);
  const page = selection.pages[current];
  const busy = p.status === 'uploading' || p.status === 'checking';
  const locked = busy || p.status === 'uploaded';
  const count = selection.pages.length;
  const position = pdf ? null : t('srx02.position', { page: current + 1, total: count });

  const continueLabel =
    p.status === 'offline'
      ? t('srx02.continueOnline')
      : p.status === 'checking'
        ? t('srx02.checking')
        : p.status === 'uploading' && p.progress
          ? t('srx02.uploading', { page: Math.min(p.progress.sent + 1, p.progress.total), total: p.progress.total })
          : t('srx02.continue');

  return (
    <View style={styles.fill} testID="srx02">
      <View style={styles.header}>
        <HeaderIcon testID="srx02-back" icon="chevron-back" label={t('common.back')} onPress={busy ? p.onAskStop : p.onBack} />
        <Text variant="title3" accessibilityRole="header" style={[styles.flex, { color: c.text.primary }]}>
          {t('srx02.title')}
        </Text>
        {position ? (
          <Text variant="callout" tabular style={{ color: c.text.secondary }} testID="srx02-position">
            {position}
          </Text>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.page}>
        <Text variant="callout" style={{ color: c.text.secondary }}>
          {p.name ? t('srx01.for', { name: p.name }) : t('srx01.forNoName')}
        </Text>

        <GlassCard padding={space.sm} style={styles.preview} testID="srx02-preview">
          {page && !pdf ? (
            <Image source={{ uri: page.uri }} style={[styles.image, { transform: [{ rotate: `${page.rotation}deg` }] }]} resizeMode="contain" />
          ) : (
            <View style={styles.pdf}>
              <Icon name="document-text-outline" size="lg" color={c.text.tertiary} />
              <Text variant="callout" tabular style={{ color: c.text.secondary }}>
                {t('srx01.pdfPages', { count: pageTotal(selection) })}
              </Text>
            </View>
          )}
        </GlassCard>

        <View style={[styles.tools, stacked && styles.toolsStacked]} testID="srx02-tools">
          <Tool testID="srx02-rotate" icon="refresh-outline" label={t('srx02.rotate')} onPress={p.onRotate} disabled={locked} />
          {!pdf ? (
            <>
              {page?.source !== 'file' ? <Tool testID="srx02-retake" icon="camera-outline" label={t('srx02.retake')} onPress={p.onRetake} disabled={locked} /> : null}
              <Tool testID="srx02-earlier" icon="chevron-back" label={t('srx02.moveEarlier')} onPress={() => p.onMove(-1)} disabled={locked || current === 0} />
              <Tool testID="srx02-later" icon="chevron-forward" label={t('srx02.moveLater')} onPress={() => p.onMove(1)} disabled={locked || current >= count - 1} />
              <Tool testID="srx02-remove" icon="trash-outline" label={t('srx02.remove')} onPress={p.onAskRemove} disabled={locked || count <= 1} />
            </>
          ) : null}
        </View>

        {!pdf ? (
          <ScrollView horizontal contentContainerStyle={styles.strip} showsHorizontalScrollIndicator={false} testID="srx02-strip">
            {selection.pages.map((pg, i) => (
              <Pressable
                key={pg.key}
                testID={`srx02-thumb-${i + 1}`}
                accessibilityRole="button"
                accessibilityState={{ selected: i === current, disabled: locked }}
                accessibilityLabel={t('srx01.pageA11y', { page: i + 1, total: count, source: t(`srx01.source.${pg.source}`) })}
                disabled={locked}
                onPress={() => p.onSelect(i)}
                style={[styles.thumb, { borderColor: i === current ? c.action.blue : c.bg.divider, backgroundColor: c.bg.surface }]}
              >
                <Image source={{ uri: pg.uri }} style={[styles.image, { transform: [{ rotate: `${pg.rotation}deg` }] }]} resizeMode="cover" />
                <View style={[styles.number, { backgroundColor: c.bg.surface }]}>
                  <Text variant="chip" tabular style={{ color: c.text.primary }}>
                    {i + 1}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <Text variant="caption" style={{ color: c.text.secondary }}>
          {t('srx02.hint')}
        </Text>

        {p.status === 'failed' ? <Notice testID="srx02-failed" tone="error" title={t('srx02.failedTitle')} body={t('srx02.failedBody')} /> : null}
        {p.status === 'rejected' ? <Notice testID="srx02-rejected" tone="error" body={t('srx02.rejected')} /> : null}
        {p.status === 'uploaded' ? <Notice testID="srx02-uploaded" tone="info" body={t('srx02.uploaded')} /> : null}
        {p.status === 'offline' ? <Notice testID="srx02-offline" tone="info" title={t('srx02.offlineTitle')} body={t('srx02.offlineBody')} /> : null}
      </ScrollView>

      <View style={[captureStyles.footer, { borderTopColor: c.bg.divider }]}>
        <PrimaryButton
          testID="srx02-continue"
          label={p.status === 'failed' ? t('srx02.tryAgain') : p.status === 'uploaded' ? t('srx02.done') : continueLabel}
          onPress={p.status === 'uploaded' ? p.onBack : p.onContinue}
          disabled={busy || p.status === 'offline' || p.status === 'rejected'}
        />
        {busy ? (
          <Pressable testID="srx02-stop" accessibilityRole="button" onPress={p.onAskStop} style={({ pressed }) => [styles.plain, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('srx02.stop')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <UndoToast testID="srx02-undo" visible={Boolean(p.undoMessage) && !busy} message={p.undoMessage ?? ''} onUndo={p.onUndo} onDismiss={p.onDismissUndo} />

      <Confirm
        testID="srx02-remove-sheet"
        visible={p.removeOpen}
        title={t('srx02.removeTitle', { page: current + 1 })}
        body={t('srx02.removeBody')}
        confirm={t('srx02.remove')}
        cancel={t('srx02.cancel')}
        danger
        onConfirm={p.onConfirmRemove}
        onCancel={p.onCancelRemove}
      />
      <Confirm
        testID="srx02-stop-sheet"
        visible={p.stopOpen}
        title={t('srx02.stopTitle')}
        body={t('srx02.stopBody')}
        confirm={t('srx02.stop')}
        cancel={t('srx02.keepUploading')}
        onConfirm={p.onConfirmStop}
        onCancel={p.onKeepUploading}
      />
      <DuplicateSheet {...p} />
    </View>
  );
}

function DuplicateSheet(p: ReviewDocumentProps) {
  const { color: c } = useTheme();
  const d = p.duplicate;
  return (
    <BottomSheet visible={Boolean(d)} onClose={p.onCancelDuplicate} title={t('srx02.dupTitle')} testID="srx02-duplicate">
      {d ? (
        <View style={styles.sheet}>
          <GlassCard style={styles.gapXs} testID="srx02-dup-card">
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {d.restricted || !d.category ? t('records.restricted') : categoryShortName(d.category)}
            </Text>
            <Text variant="caption" tabular style={{ color: c.text.secondary }}>
              {[formatDay(d.documentDate) ?? t('srx02.dupNoDate'), t('srx02.dupSaved', { date: formatAddedAt(d.addedAt) ?? '' }), d.pageCount === 1 ? t('srx01.pageOne') : t('srx01.pages', { count: d.pageCount })].join(' · ')}
            </Text>
          </GlassCard>
          <PrimaryButton testID="srx02-dup-view" label={t('srx02.dupView')} onPress={p.onViewSaved} />
          <Pressable testID="srx02-dup-separate" accessibilityRole="button" onPress={p.onSaveSeparate} style={({ pressed }) => [styles.secondary, { borderColor: c.bg.divider }, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('srx02.dupSeparate')}
            </Text>
          </Pressable>
          <Text variant="caption" style={{ color: c.text.secondary }}>
            {t('srx02.dupSeparateBody')}
          </Text>
          <Pressable testID="srx02-dup-cancel" accessibilityRole="button" onPress={p.onCancelDuplicate} style={({ pressed }) => [styles.plain, pressed && styles.dim]}>
            <Text variant="bodyStrong" style={{ color: c.text.link }}>
              {t('srx02.cancel')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </BottomSheet>
  );
}

function Confirm(p: { visible: boolean; title: string; body: string; confirm: string; cancel: string; danger?: boolean; onConfirm: () => void; onCancel: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <BottomSheet visible={p.visible} onClose={p.onCancel} title={p.title} testID={p.testID}>
      <View style={styles.sheet}>
        <Text variant="body" style={{ color: c.text.primary }}>
          {p.body}
        </Text>
        <Pressable
          testID={`${p.testID}-confirm`}
          accessibilityRole="button"
          onPress={p.onConfirm}
          style={({ pressed }) => [styles.danger, { backgroundColor: p.danger ? c.text.error : c.action.blue }, pressed && styles.dim]}
        >
          <Text variant="bodyStrong" style={{ color: c.text.inverse }}>
            {p.confirm}
          </Text>
        </Pressable>
        <Pressable testID={`${p.testID}-cancel`} accessibilityRole="button" onPress={p.onCancel} style={({ pressed }) => [styles.plain, pressed && styles.dim]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {p.cancel}
          </Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

function Tool({ icon, label, onPress, disabled = false, testID }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; testID: string }) {
  const { color: c } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tool, (pressed || disabled) && styles.dim]}
    >
      <Icon name={icon} size="md" color={c.action.blue} />
      <Text variant="caption" style={[styles.toolLabel, { color: c.text.primary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function Notice({ tone, title, body, testID }: { tone: 'error' | 'info'; title?: string; body: string; testID: string }) {
  const { color: c } = useTheme();
  const fg = tone === 'error' ? c.text.error : c.text.link;
  return (
    <View testID={testID} accessibilityRole="alert" style={[styles.notice, { backgroundColor: tone === 'error' ? c.dose.missed.bg : c.bg.tintBlue }]}>
      <Icon name={tone === 'error' ? 'warning-outline' : 'cloud-offline-outline'} size="sm" color={fg} />
      <View style={styles.flex}>
        {title ? (
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {title}
          </Text>
        ) : null}
        <Text variant="caption" style={{ color: c.text.primary }}>
          {body}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingTop: space.sm },
  page: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xl, gap: space.md },
  preview: { height: 320, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  pdf: { alignItems: 'center', gap: space.sm },
  tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.sm },
  toolsStacked: { justifyContent: 'flex-start' },
  tool: { minWidth: 64, minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: space.xs },
  toolLabel: { textAlign: 'center' },
  strip: { gap: space.sm, paddingVertical: space.xs },
  thumb: { width: 64, height: 84, borderRadius: radius.input, borderWidth: 2, overflow: 'hidden' },
  number: { position: 'absolute', left: 4, bottom: 4, paddingHorizontal: 4, borderRadius: radius.sm },
  notice: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.input, alignItems: 'flex-start' },
  sheet: { gap: space.md, paddingVertical: space.sm },
  gapXs: { gap: space.xs },
  secondary: { minHeight: size.touchMin + 8, borderRadius: radius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  danger: { minHeight: size.touchMin + 8, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  plain: { minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
});
