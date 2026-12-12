// R-DOC-02 Record detail (Plan v2 Phase 4): the original's page strip, the status card ("Not read
// yet", no action), About this record, and the ⋯ menu with Rename and Delete. A view: the
// container owns the data. Waits for reading (Phase 5): verification, what you checked,
// medicines from this record, linked records, Change Type, the reminder, history, restricted records.
import { RECONCILE_TYPES } from '../reconcile/entryModel';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { Button } from '../../design/components/Actions/Button';
import { TextField } from '../../design/components/Inputs/TextField';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { HealthRecordDetail, RecordPage } from '../../services/records/health-records-service';
import { MAX_TITLE_LENGTH, aboutText } from './recordsModel';
import { HeaderIcon, NoteCard, RecordStatusChip, ScreenHeader, TypeTile, recordsStyles } from './RecordsParts';
import { recordStatus, rowAction, typeName, verifyActionLabel, type RecordStatusView } from '../reading/readingModel';

export type DetailLoad = 'loading' | 'ready' | 'failed' | 'notFound';
export type ThumbState = { state: 'loading' } | { state: 'ready'; uri: string } | { state: 'failed' };

export interface RecordDetailProps {
  load: DetailLoad;
  record: HealthRecordDetail | null;
  onBack: () => void;
  onRetry: () => void;
  /** Link for each page's thumbnail, by page id. */
  thumbs: Record<string, ThumbState>;
  onOpenPage: (index: number) => void;
  onRetryThumb: (pageId: string) => void;
  /** A page's picture failed to load (its link may have run out). */
  onThumbError: (pageId: string) => void;
  onOpenPdf: () => void;
  pdfFailed: boolean;
  menuOpen: boolean;
  onOpenMenu: () => void;
  onCloseMenu: () => void;
  onAskRename: () => void;
  onAskDelete: () => void;
  renameOpen: boolean;
  renameValue: string;
  renameError: string | null;
  renaming: boolean;
  onRenameChange: (value: string) => void;
  onSaveRename: () => void;
  onCancelRename: () => void;
  deleteOpen: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  /** Continue Verification / Verify Record / Continue: opens the reading flow on this record. */
  onContinue?: () => void;
  /** S-RX-04 Review Medicines, for a saved prescription, consultation or hospital record. */
  onReviewMedicines?: () => void;
  /** R-DOC-02 "Add to Health Measurements": the checked vitals of a consultation (T10). */
  vitalsSlot?: React.ReactNode;
  /** D13: the optional "finish checking" reminder line, for a saved record that is not fully checked. */
  reminderSlot?: React.ReactNode;
  /** A restricted record stays locked until the device confirms it is the person (Phase 5). */
  locked?: boolean;
  unlockFailed?: boolean;
  onUnlock?: () => void;
}

function statusBody(view: RecordStatusView, saved: boolean): string {
  if (!saved && view.kind !== 'reading' && view.kind !== 'notRead') return t('record.status.notSavedBody');
  switch (view.kind) {
    case 'reading':
      return t('record.status.readingBody');
    case 'notRead':
      return t('record.notReadBody');
    case 'verified':
      return t('record.status.verifiedBody');
    case 'partial':
      return view.checked ? t('record.status.partialBody', { done: view.checked.done, total: view.checked.total }) : t('record.status.partialBodyNoCount');
    default:
      return t('record.status.unverifiedBody');
  }
}

export function RecordDetail(p: RecordDetailProps) {
  const { color: c } = useTheme();
  const r = p.record;
  const status = r ? recordStatus(r) : { kind: 'notRead' as const };
  const action = r ? rowAction(r) : null;

  if (p.load === 'notFound') {
    return (
      <View style={styles.fill} testID="rec02-not-found">
        <ScreenHeader title={t('documents.title')} onBack={p.onBack} />
        <View style={recordsStyles.page}>
          <NoteCard icon="document-text-outline" title={t('record.notFound')} action={{ label: t('record.backToDocuments'), onPress: p.onBack, testID: 'rec02-back-to-docs' }} />
        </View>
      </View>
    );
  }

  if (p.load === 'failed' || p.load === 'loading' || !r) {
    return (
      <View style={styles.fill} testID={p.load === 'failed' ? 'rec02-failed' : 'rec02-loading'}>
        <ScreenHeader title={t('documents.title')} onBack={p.onBack} />
        <View style={recordsStyles.page}>
          {p.load === 'failed' ? (
            <NoteCard icon="warning-outline" title={t('record.loadFailed')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'rec02-retry' }} />
          ) : (
            <View style={styles.skeletons}>
              <Skeleton shape="block" height={96} />
              <Skeleton shape="block" height={96} />
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.fill} testID="rec02">
      <ScreenHeader
        title={r.title}
        onBack={p.onBack}
        actions={<HeaderIcon testID="rec02-more" icon="ellipsis-horizontal" label={t('record.menu')} onPress={p.onOpenMenu} />}
      />
      <ScrollView contentContainerStyle={recordsStyles.page}>
        {p.locked ? (
          <GlassCard testID="rec02-locked" style={styles.status}>
            <Icon name="lock-closed-outline" size="lg" color={c.text.secondary} />
            <Text variant="bodyStrong" style={{ color: c.text.primary }}>
              {t('record.lockedTitle')}
            </Text>
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('record.lockedBody')}
            </Text>
            {p.unlockFailed ? (
              <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-unlock-failed">
                {t('record.unlockFailed')}
              </Text>
            ) : null}
            <Button testID="rec02-unlock" label={t('record.unlock')} onPress={p.onUnlock ?? (() => undefined)} />
          </GlassCard>
        ) : (
          <>
            <View style={recordsStyles.section} testID="rec02-original">
              <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
                {t('record.original')}
              </Text>
              {r.fileType === 'PDF' ? <PdfTile record={r} onOpen={p.onOpenPdf} failed={p.pdfFailed} /> : <Strip {...p} pages={r.pages} />}
            </View>

            <GlassCard testID="rec02-status" style={styles.status}>
              <RecordStatusChip testID="rec02-status-chip" view={status} />
              <Text variant="callout" style={{ color: c.text.secondary }}>
                {statusBody(status, r.saved)}
              </Text>
              {action && p.onContinue ? (
                <Button
                  testID="rec02-continue"
                  label={r.saved ? verifyActionLabel(r.verificationStatus) : t('rstatus.continue')}
                  variant="secondary"
                  onPress={p.onContinue}
                />
              ) : null}
              {r.saved && p.onReviewMedicines && r.documentType && RECONCILE_TYPES.includes(r.documentType) ? (
                <Button testID="rec02-review-medicines" label={t('rx4.record.review')} variant="secondary" onPress={p.onReviewMedicines} />
              ) : null}
            </GlassCard>
            {r.saved && r.verificationStatus !== 'verified' && p.reminderSlot ? p.reminderSlot : null}
            {p.vitalsSlot ?? null}

            <View style={recordsStyles.section} testID="rec02-about">
              <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
                {t('record.about')}
              </Text>
              <GlassCard>
                {r.typeConfirmed && r.documentType ? (
                  <Text variant="callout" style={{ color: c.text.secondary }} testID="rec02-type">
                    {t('record.type')}: {typeName(r.documentType)}
                  </Text>
                ) : null}
                <Text variant="body" style={{ color: c.text.primary }} testID="rec02-added">
                  {aboutText(r)}
                </Text>
              </GlassCard>
            </View>
          </>
        )}
      </ScrollView>

      <BottomSheet visible={p.menuOpen} onClose={p.onCloseMenu} title={t('record.menu')} testID="rec02-menu-sheet">
        <MenuRow testID="rec02-rename" icon="create-outline" label={t('record.rename')} onPress={p.onAskRename} />
        <MenuRow testID="rec02-delete" icon="trash-outline" label={t('record.delete')} danger onPress={p.onAskDelete} />
      </BottomSheet>

      <BottomSheet
        visible={p.renameOpen}
        onClose={p.onCancelRename}
        title={t('record.renameTitle')}
        confirm={{ label: t('record.renameSave'), onPress: p.onSaveRename, disabled: p.renaming }}
        testID="rec02-rename-sheet"
      >
        <View style={styles.sheet}>
          <TextField
            testID="rec02-rename-input"
            label={t('record.renameLabel')}
            value={p.renameValue}
            onChangeText={p.onRenameChange}
            maxLength={MAX_TITLE_LENGTH + 20}
            error={p.renameError ?? undefined}
            autoFocus
          />
        </View>
      </BottomSheet>

      <Dialog
        visible={p.deleteOpen}
        title={t('record.deleteTitle')}
        body={t('record.deleteBody')}
        primaryLabel={t('record.delete')}
        onPrimary={p.onConfirmDelete}
        secondaryLabel={t('common.cancel')}
        onSecondary={p.onCancelDelete}
        destructive
        onClose={p.onCancelDelete}
        testID="rec02-delete-dialog"
      />
    </View>
  );
}

function Strip(p: RecordDetailProps & { pages: RecordPage[] }) {
  const { color: c } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} testID="rec02-strip">
      {p.pages.map((page, i) => {
        const thumb = p.thumbs[page.id] ?? { state: 'loading' as const };
        const label =
          thumb.state === 'failed'
            ? t('record.pageFailed', { page: i + 1 })
            : thumb.state === 'loading'
              ? t('record.pageLoading', { page: i + 1 })
              : t('record.pageA11y', { page: i + 1, total: p.pages.length });
        return (
          <Pressable
            key={page.id}
            testID={`rec02-page-${i + 1}`}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => (thumb.state === 'failed' ? p.onRetryThumb(page.id) : p.onOpenPage(i))}
            style={({ pressed }) => [styles.thumb, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }, pressed && styles.dim]}
          >
            {thumb.state === 'ready' ? (
              <Image source={{ uri: thumb.uri }} cachePolicy="none" contentFit="cover" style={styles.thumbImage} testID={`rec02-page-${i + 1}-image`} onError={() => p.onThumbError(page.id)} />
            ) : thumb.state === 'failed' ? (
              <Icon name="refresh-outline" size="md" color={c.text.secondary} />
            ) : (
              <Skeleton shape="block" height={84} />
            )}
            <View style={[styles.thumbNumber, { backgroundColor: c.bg.screen }]}>
              <Text variant="chip" tabular style={{ color: c.text.primary }}>
                {i + 1}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function PdfTile({ record, onOpen, failed }: { record: HealthRecordDetail; onOpen: () => void; failed: boolean }) {
  const { color: c } = useTheme();
  const pages = record.pageCount;
  return (
    <GlassCard testID="rec02-pdf" style={styles.pdf}>
      <View style={styles.pdfRow}>
        <TypeTile icon="document-text-outline" />
        <Text variant="bodyStrong" style={[styles.flex, { color: c.text.primary }]}>
          {pages === 1 ? t('record.pdfTileOne') : t('record.pdfTile', { count: pages })}
        </Text>
      </View>
      {failed ? (
        <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-pdf-failed">
          {t('record.pdfOpenFailed')}
        </Text>
      ) : null}
      <Button testID="rec02-pdf-open" label={t('record.openPdf')} variant="secondary" onPress={onOpen} />
    </GlassCard>
  );
}

function MenuRow({ icon, label, danger = false, onPress, testID }: { icon: React.ComponentProps<typeof Icon>['name']; label: string; danger?: boolean; onPress: () => void; testID: string }) {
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

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  skeletons: { gap: space.sm },
  status: { gap: space.sm, alignItems: 'flex-start' },
  strip: { gap: space.sm, paddingVertical: space.xs },
  thumb: { width: 64, height: 84, borderRadius: radius.iconChip, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbImage: { width: 64, height: 84 },
  thumbNumber: { position: 'absolute', left: 4, bottom: 4, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  pdf: { gap: space.md },
  pdfRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sheet: { paddingVertical: space.sm, gap: space.md },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin, paddingVertical: space.sm },
  dim: { opacity: 0.7 },
});
