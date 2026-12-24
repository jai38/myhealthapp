// R-DOC-02 Record detail (D5): the header with the type's icon and "Prescription · Dr. Rao", the original strip,
// the status card (Continue Verification and Remind Me), What you checked (the type's own groups, read-only),
// Medicines from this record, Linked records, Copies and history, About this record, the designed ⋯ menu
// (Change Type, Share Original, Save to Files, Delete Record) and the restricted record's minimal view. A view:
// the container owns the data, the links and the files. Page links are asked for each time and never kept (rule 6).
import { RECONCILE_TYPES } from '../reconcile/entryModel';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Button } from '../../design/components/Actions/Button';
import { TextField } from '../../design/components/Inputs/TextField';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { radius, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { useCanWrite } from '../family/CurrentProfileProvider';
import type { HealthRecordDetail, RecordPage } from '../../services/records/health-records-service';
import type { DocumentType, Reading } from '../../services/records/reading-types';
import type { FinishReminderApi } from '../notifications/FinishReminder';
import { MAX_TITLE_LENGTH, aboutText, recordTitle, recordTypeIcon, typeShortName } from './recordsModel';
import { NoteCard, OfflineLine, RecordStatusChip, ScreenHeader, TypeTile, recordsStyles } from './RecordsParts';
import { HeaderIcon } from './RecordsParts';
import { DeleteSheet, DetailMenuSheet, OriginalSheet, TypeConfirmSheet, TypePickSheet } from './RecordDetailSheets';
import { CopiesAndHistory, Collapsible, LinkedSection, MedicinesSection, RestrictedView, StatusCard, WhatYouChecked, type LinkedRecordRow } from './RecordSections';
import {
  affectedMedicine,
  checkedGroups,
  checkedSubtitle,
  disclaimerFor,
  historyEvents,
  medicineLines,
  needsSetUp,
  restrictedRows,
  shareScope,
  type Tracking,
  type TrackingNote,
} from './recordDetailModel';
import { isNotRead, recordStatus, rowAction, rowActionLabel, verifyActionLabel, type RecordStatusView } from '../reading/readingModel';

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
  /** ⋯ → Change Type (R-DOC-02 §5): the picker, then the confirmation, then the type's 3C on the same original. */
  typePickOpen?: boolean;
  onAskChangeType?: () => void;
  onCloseTypePick?: () => void;
  onPickType?: (type: DocumentType) => void;
  /** The type being confirmed ("Check it as a Laboratory Report?"), or null. */
  typeConfirm?: DocumentType | null;
  typeBusy?: boolean;
  typeError?: boolean;
  onConfirmType?: () => void;
  onCancelType?: () => void;
  /** ⋯ → Share Original / Save to Files: a confirmation first, naming what leaves the app. */
  originalMode?: 'share' | 'save' | null;
  onAskShare?: () => void;
  onAskSave?: () => void;
  originalBusy?: boolean;
  originalError?: string | null;
  onConfirmOriginal?: () => void;
  onCancelOriginal?: () => void;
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
  /** Never read: "Read this document" and "Add details yourself" take the place of the status button. */
  onRead?: () => void;
  onAddDetails?: () => void;
  readBusy?: boolean;
  readError?: string | null;
  /** S-RX-04 Review Medicines, for a saved prescription, consultation or hospital record. */
  onReviewMedicines?: () => void;
  /** R-DOC-02 "Add to Health Measurements": the checked vitals of a consultation (T10). */
  vitalsSlot?: React.ReactNode;
  /** D13 / RX-VER-14: the optional one-time "finish checking" reminder, for a saved record not yet fully checked. */
  reminder?: FinishReminderApi;
  /** The saved reading: What you checked, Medicines from this record and History are told from it. null/undefined: not loaded. */
  reading?: Reading | null;
  /** The tracking word of each medicine line (from S-RX-04's answer), by item id. null: not known, so none is shown. */
  tracking?: Record<string, Tracking> | null;
  /** "Tracking · reminders on/off" or the course's status word, by item id (from the same answer). */
  trackingNotes?: Record<string, TrackingNote> | null;
  /** Records linked to this one (visit, stay, bills). The list needs a server answer; absent means none shown. */
  linked?: LinkedRecordRow[];
  onOpenLinked?: (id: string) => void;
  /** The earlier copy of an updated record, opened read-only. */
  onOpenEarlierCopy?: () => void;
  /** R-DOC-02 §9: View Original on a restricted record (the strip stays hidden until then). */
  onViewOriginal?: () => void;
  offline?: boolean;
  /** A restricted record stays locked until the device confirms it is the person (Phase 5). */
  locked?: boolean;
  unlockFailed?: boolean;
  onUnlock?: () => void;
}

/** "3 of 4 checked", "All details checked", "Not checked yet": the line under the status chip (§3.3). */
function statusDetail(view: RecordStatusView, saved: boolean, needAttention: number): string {
  if (!saved && view.kind !== 'reading' && view.kind !== 'notRead') return t('record.status.notSavedBody');
  switch (view.kind) {
    case 'reading':
      return t('record.status.readingBody');
    case 'notRead':
      return t('rec02.status.unverifiedDetail');
    case 'verified':
      return t('rec02.status.verifiedNoDate');
    case 'partial': {
      if (!view.checked) return t('record.status.partialBodyNoCount');
      const base = t('rec02.status.partialDetail', { done: view.checked.done, total: view.checked.total });
      return needAttention > 0 ? `${base} · ${t(needAttention === 1 ? 'rec02.status.needsOne' : 'rec02.status.needsMany', { count: needAttention })}` : base;
    }
    default:
      return t('rec02.status.unverifiedDetail');
  }
}

export function RecordDetail(p: RecordDetailProps) {
  const canWrite = useCanWrite();
  const { color: c } = useTheme();
  const r = p.record;
  const status = r ? recordStatus(r) : { kind: 'notRead' as const };
  const action = r ? rowAction(r) : null;
  const notRead = r ? isNotRead(r, p.reading) : false;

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

  const type = r.typeConfirmed ? r.documentType : null;
  const title = recordTitle({ ...r, provider: r.provider ?? null });
  const pending = r.saved && r.verificationStatus !== 'verified';
  const groups = p.reading && type && !r.isRestricted ? checkedGroups(p.reading, type) : [];
  const meds = p.reading && type && !r.isRestricted ? medicineLines(p.reading, p.tracking ?? null, p.trackingNotes ?? null) : [];
  const affected = p.reading ? affectedMedicine(p.reading, meds) : null;
  const setUp = !notRead && p.reading && p.onReviewMedicines && r.saved && r.documentType && RECONCILE_TYPES.includes(r.documentType) && (needsSetUp(meds, p.reading) || (p.tracking == null && meds.length > 0));
  const events = historyEvents(r, p.reading ?? null, type);
  const unresolved = pending && p.onContinue ? p.onContinue : undefined;
  const checkedSub = checkedSubtitle(title, r.documentDate);

  return (
    <View style={styles.fill} testID="rec02">
      <ScreenHeader
        title={p.locked ? t('rstatus.restricted') : title}
        center
        titleIcon={r.isRestricted ? 'lock-closed-outline' : recordTypeIcon(r)}
        onBack={p.onBack}
        // T04-38: a locked restricted record offers nothing (share, rename, change type, delete) until the device check.
        actions={p.locked ? undefined : <HeaderIcon testID="rec02-more" icon="ellipsis-horizontal" label={t('record.menu')} onPress={p.onOpenMenu} />}
      />
      <ScrollView contentContainerStyle={recordsStyles.page}>
        {p.offline ? <OfflineLine testID="rec02-offline" text={t('rec02.offline')} /> : null}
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
        ) : r.isRestricted ? (
          <RestrictedView rows={restrictedRows(p.reading ?? null)} events={events} onViewOriginal={p.onViewOriginal ?? (() => undefined)} />
        ) : (
          <>
            <View testID="rec02-original" accessibilityLabel={t('record.original')}>
              {r.fileType === 'PDF' ? <PdfTile record={r} onOpen={p.onOpenPdf} failed={p.pdfFailed} /> : <Strip {...p} pages={r.pages} />}
            </View>

            <StatusCard
              view={status}
              detail={notRead ? `${t('notread.title')}. ${t('notread.body')}` : statusDetail(status, r.saved, r.progress?.needAttention ?? 0)}
              actionLabel={notRead ? (p.onRead ? t('notread.read') : null) : action && p.onContinue ? (r.saved ? verifyActionLabel(r.verificationStatus) : rowActionLabel(action)) : null}
              onAction={notRead ? p.onRead : p.onContinue}
              actionBusy={notRead && p.readBusy}
              secondary={notRead && p.onAddDetails ? { label: t('notread.add'), onPress: p.onAddDetails } : undefined}
              error={notRead ? p.readError : null}
              reminder={p.reminder}
              showRemind={pending && !!p.reminder}
            />
            {/* No medicine lines to set up from yet (reading not loaded): the way to S-RX-04 stays. */}
            {meds.length === 0 && !notRead && r.saved && p.onReviewMedicines && r.documentType && RECONCILE_TYPES.includes(r.documentType) ? (
              <Button testID="rec02-review-medicines" label={t('rx4.record.review')} variant="secondary" onPress={p.onReviewMedicines} />
            ) : null}
            {p.vitalsSlot ?? null}

            {groups.length > 0 ? <WhatYouChecked groups={groups} subtitle={checkedSub} disclaimer={type ? disclaimerFor(type) : null} onOpenUnresolved={unresolved} /> : null}
            <MedicinesSection
              lines={meds}
              affected={affected}
              onReviewAffected={p.onReviewMedicines}
              onSetUp={setUp ? p.onReviewMedicines : undefined}
            />
            <LinkedSection rows={p.linked ?? []} onOpen={p.onOpenLinked ?? (() => undefined)} />
            <CopiesAndHistory events={events} earlierCopy={!!r.previousVersionId && !!p.onOpenEarlierCopy} onOpenEarlier={p.onOpenEarlierCopy} />

            <Collapsible title={t('record.about')} testID="rec02-about">
              <GlassCard>
                {r.typeConfirmed && r.documentType ? (
                  <Text variant="callout" style={{ color: c.text.secondary }} testID="rec02-type">
                    {t('record.type')}: {typeShortName(r.documentType)}
                  </Text>
                ) : null}
                <Text variant="body" style={{ color: c.text.primary }} testID="rec02-added">
                  {aboutText(r)}
                </Text>
              </GlassCard>
            </Collapsible>
          </>
        )}
      </ScrollView>

      <DetailMenuSheet
        visible={p.menuOpen && !p.locked}
        onClose={p.onCloseMenu}
        canSave={!r.isRestricted}
        viewOnly={!canWrite}
        onChangeType={p.onAskChangeType ?? (() => undefined)}
        onShare={p.onAskShare ?? (() => undefined)}
        onSave={p.onAskSave ?? (() => undefined)}
        onRename={p.onAskRename}
        onDelete={p.onAskDelete}
      />
      <TypePickSheet visible={!!p.typePickOpen} current={r.documentType} onPick={p.onPickType ?? (() => undefined)} onClose={p.onCloseTypePick ?? (() => undefined)} />
      <TypeConfirmSheet
        type={p.typeConfirm ?? null}
        toGenetic={p.typeConfirm === 'genetic_report'}
        busy={!!p.typeBusy}
        error={!!p.typeError}
        onConfirm={p.onConfirmType ?? (() => undefined)}
        onCancel={p.onCancelType ?? (() => undefined)}
      />
      <OriginalSheet
        mode={p.locked ? null : (p.originalMode ?? null)}
        restricted={r.isRestricted}
        scope={p.originalMode ? shareScope(r) : null}
        previewPages={r.pages.map((page) => {
          const thumb = p.thumbs[page.id];
          return { id: page.id, uri: thumb?.state === 'ready' ? thumb.uri : null };
        })}
        onPreviewPdf={r.fileType === 'PDF' ? p.onOpenPdf : undefined}
        busy={!!p.originalBusy} error={p.originalError ?? null} onConfirm={p.onConfirmOriginal ?? (() => undefined)} onCancel={p.onCancelOriginal ?? (() => undefined)} />
      {p.reminder ? p.reminder.sheet : null}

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

      <DeleteSheet
        visible={p.deleteOpen}
        type={r.typeConfirmed ? r.documentType : null}
        trackedKept={meds.some((m) => m.tracking === 'tracking')}
        trackedNames={meds.filter((m) => m.tracking === 'tracking').map((m) => m.name)}
        linkedCount={p.linked?.length ?? 0}
        onConfirm={p.onConfirmDelete}
        onCancel={p.onCancelDelete}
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
  dim: { opacity: 0.7 },
});
