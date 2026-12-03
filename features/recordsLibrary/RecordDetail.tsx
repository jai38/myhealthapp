// R-DOC-02 Record detail (LOCKED 2026-11-24, designes/design/specs/R-DOC-02-record-detail.md). A view.
//
// Built: header with type and title, the original's pages (opened through a 5-minute link),
// the status card, "What you checked" read-only in the record's own groups with a mark per item,
// linked records, copies, History, About this record (the only place the added date appears,
// labelled "Added to Ayoreni"), the ⋯ menu with Delete, and the delete sheet naming only true
// consequences (tracked medicines keep running; links removed, linked records stay).
// A restricted record shows only its minimal view (DOC-08 §4).
// Waiting on S-RX-03 (Phase 9): Verify / Continue, editing an item, Change Type, Remind Me.
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import type { IconName } from '../../design/components/Foundations/iconNames';
import { Text } from '../../design/components/Foundations/Text';
import { Skeleton } from '../../design/components/Feedback/Skeleton';
import { radius, size, space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import type { StringKey } from '../../design/strings';
import type { DocumentRow, HistoryEvent, ItemMark, RecordDetail as Detail } from '../../services/records/records-types';
import { categoryShortName, formatAddedAt, rowDateText, rowIcon, rowTitle } from './recordsModel';
import { DocumentRowView, HeaderIcon, NoteCard, RowsCard, ScreenHeader, StatusChip, TypeTile, recordsStyles } from './RecordsParts';

export type DetailLoad = 'loading' | 'ready' | 'failed' | 'notFound';

export interface RecordDetailProps {
  load: DetailLoad;
  record: Detail | null;
  onBack: () => void;
  onRetry: () => void;
  onViewOriginal: (page: number) => void;
  originalFailed: boolean;
  onOpenLinked: (row: DocumentRow) => void;
  menuOpen: boolean;
  onOpenMenu: () => void;
  onCloseMenu: () => void;
  deleteOpen: boolean;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  deleting: boolean;
  deleteFailed: boolean;
}

export function RecordDetail(p: RecordDetailProps) {
  const { color: c } = useTheme();
  const r = p.record;

  if (p.load === 'notFound') {
    return (
      <View style={styles.fill} testID="rec02-not-found">
        <ScreenHeader title={t('rdoc.title')} onBack={p.onBack} />
        <View style={recordsStyles.page}>
          <NoteCard icon="document-text-outline" title={t('rec02.notFound')} action={{ label: t('rec02.backToDocuments'), onPress: p.onBack, testID: 'rec02-back-to-docs' }} />
        </View>
      </View>
    );
  }
  if (p.load === 'failed' || !r) {
    return (
      <View style={styles.fill} testID={p.load === 'failed' ? 'rec02-failed' : 'rec02-loading'}>
        <ScreenHeader title={t('rdoc.title')} onBack={p.onBack} />
        <View style={recordsStyles.page}>
          {p.load === 'failed' ? (
            <NoteCard icon="warning-outline" title={t('rec02.loadFailed')} action={{ label: t('common.retry'), onPress: p.onRetry, testID: 'rec02-retry' }} />
          ) : (
            <>
              <Skeleton shape="block" height={96} />
              <Skeleton shape="block" height={120} />
              <Skeleton shape="block" height={160} />
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.fill} testID="rec02">
      <View style={styles.header}>
        <HeaderIcon testID="records-back" icon="chevron-back" label={t('common.back')} onPress={p.onBack} />
        <TypeTile icon={rowIcon(r)} />
        <Text variant="title3" accessibilityRole="header" style={[styles.flex, { color: c.text.primary }]} testID="rec02-title">
          {rowTitle(r)}
        </Text>
        <HeaderIcon testID="rec02-menu" icon="ellipsis-horizontal" label={t('rec02.menu')} onPress={p.onOpenMenu} />
      </View>

      <ScrollView contentContainerStyle={recordsStyles.page}>
        <Pages record={r} onView={p.onViewOriginal} failed={p.originalFailed} />

        <GlassCard style={styles.gap} testID="rec02-status">
          <StatusChip row={r} />
          {r.status === 'VERIFIED' && r.verifiedAt ? (
            <Text variant="callout" style={{ color: c.text.secondary }}>
              {t('rec02.allChecked', { date: formatAddedAt(r.verifiedAt) ?? '' })}
            </Text>
          ) : null}
          {r.status !== 'VERIFIED' ? (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="rec02-verify-later">
              {t('records.verifyLater')}
            </Text>
          ) : null}
        </GlassCard>

        {r.restricted ? (
          <NoteCard testID="rec02-restricted" icon="lock-closed-outline" title={t('rec02.restricted')} />
        ) : (
          <>
            {r.groups.length > 0 ? (
              <View style={recordsStyles.section} testID="rec02-checked">
                <SectionTitle text={t('rec02.whatYouChecked')} />
                {r.groups.map((g) => (
                  <GlassCard key={g.key} style={styles.gap} testID={`rec02-group-${g.key}`}>
                    <Text variant="overline" style={{ color: c.text.secondary }}>
                      {g.title}
                    </Text>
                    {g.items.map((item) => (
                      <View key={item.id} style={styles.item} testID={`rec02-item-${item.id}`}>
                        <View style={styles.flex}>
                          <Text variant="caption" style={{ color: c.text.secondary }}>
                            {item.label}
                          </Text>
                          <Text variant="body" style={{ color: item.valueAsWritten ? c.text.primary : c.text.tertiary }}>
                            {item.valueAsWritten ?? t('rec02.notWritten')}
                          </Text>
                        </View>
                        <Mark mark={item.mark} />
                      </View>
                    ))}
                  </GlassCard>
                ))}
              </View>
            ) : null}

            {r.linked.length > 0 ? (
              <View style={recordsStyles.section} testID="rec02-linked">
                <SectionTitle text={t('rec02.linked')} />
                <RowsCard>
                  {r.linked.map((row) => (
                    <DocumentRowView key={row.id} row={row} onOpen={p.onOpenLinked} testID={`rec02-linked-${row.id}`} />
                  ))}
                </RowsCard>
              </View>
            ) : null}

            {r.earlierCopies > 0 ? (
              <Text variant="callout" style={{ color: c.text.secondary }} testID="rec02-copies">
                {r.earlierCopies === 1 ? t('rec02.copiesOne') : t('rec02.copies', { count: r.earlierCopies })}
              </Text>
            ) : null}
          </>
        )}

        {r.history.length > 0 ? (
          <View style={recordsStyles.section} testID="rec02-history">
            <SectionTitle text={t('rec02.history')} />
            <GlassCard style={styles.gap}>
              {r.history.map((h, i) => (
                <Text key={`${h.at}-${i}`} variant="callout" style={{ color: c.text.primary }}>
                  {historyText(h)}
                </Text>
              ))}
            </GlassCard>
          </View>
        ) : null}

        <View style={recordsStyles.section} testID="rec02-about">
          <SectionTitle text={t('rec02.about')} />
          <GlassCard style={styles.gap}>
            <AboutRow label={t('rec02.documentDate')} value={rowDateText(r)} />
            <AboutRow label={t('rec02.addedOn')} value={formatAddedAt(r.addedAt) ?? '—'} testID="rec02-added" />
            <AboutRow label={t('rec02.pages')} value={String(r.pageCount)} />
            <AboutRow label={t('rec02.fileType')} value={r.fileType === 'PDF' ? t('rec02.filePdf') : t('rec02.fileImage')} />
          </GlassCard>
        </View>
      </ScrollView>

      <BottomSheet visible={p.menuOpen} onClose={p.onCloseMenu} title={t('rec02.menu')} testID="rec02-menu-sheet">
        <MenuRow testID="rec02-delete" icon="trash-outline" label={t('rec02.delete')} danger onPress={p.onAskDelete} />
      </BottomSheet>

      <DeleteSheet {...p} record={r} />
    </View>
  );
}

function DeleteSheet(p: RecordDetailProps & { record: Detail }) {
  const { color: c } = useTheme();
  const r = p.record;
  const title = r.restricted || !r.category ? t('rec02.deleteTitleRestricted') : t('rec02.deleteTitle', { type: categoryShortName(r.category).toLowerCase() });
  const links = r.linked.length;
  return (
    <BottomSheet visible={p.deleteOpen} onClose={p.onCancelDelete} title={title} testID="rec02-delete-sheet">
      <View style={styles.sheet}>
        <Text variant="body" style={{ color: c.text.primary }}>
          {t('rec02.deleteBody')}
        </Text>
        {r.trackedMedicines > 0 ? (
          <Text variant="body" style={{ color: c.text.primary }} testID="rec02-delete-meds">
            {t('rec02.deleteMeds')}
          </Text>
        ) : null}
        {links > 0 ? (
          <Text variant="body" style={{ color: c.text.primary }} testID="rec02-delete-links">
            {links === 1 ? t('rec02.deleteLinksOne') : t('rec02.deleteLinks', { count: links })}
          </Text>
        ) : null}
        {p.deleteFailed ? (
          <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-delete-failed">
            {t('rec02.deleteFailed')}
          </Text>
        ) : null}
        <Pressable
          testID="rec02-delete-confirm"
          accessibilityRole="button"
          accessibilityState={{ disabled: p.deleting, busy: p.deleting }}
          disabled={p.deleting}
          onPress={p.onConfirmDelete}
          style={({ pressed }) => [styles.danger, { backgroundColor: c.text.error }, (pressed || p.deleting) && styles.dim]}
        >
          <Text variant="bodyStrong" style={{ color: c.text.inverse }}>
            {t('rec02.deleteConfirm')}
          </Text>
        </Pressable>
        <Pressable testID="rec02-delete-cancel" accessibilityRole="button" onPress={p.onCancelDelete} style={({ pressed }) => [styles.cancel, pressed && styles.dim]}>
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('common.cancel')}
          </Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

function Pages({ record, onView, failed }: { record: Detail; onView: (page: number) => void; failed: boolean }) {
  const { color: c } = useTheme();
  // Restricted: no page strip until View Original (DOC-08 §4).
  const shown = record.restricted ? 0 : Math.min(record.pageCount, 4);
  const more = record.pageCount - shown;
  return (
    <View style={recordsStyles.section} testID="rec02-pages">
      <View style={styles.pages}>
        {Array.from({ length: shown }, (_, i) => (
          <Pressable
            key={i}
            testID={`rec02-page-${i + 1}`}
            accessibilityRole="button"
            accessibilityLabel={t('rec02.pageOf', { page: i + 1, total: record.pageCount })}
            onPress={() => onView(i + 1)}
            style={({ pressed }) => [styles.page, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }, pressed && styles.dim]}
          >
            <Icon name={record.fileType === 'PDF' ? 'document-text-outline' : 'images-outline'} size="md" color={c.text.tertiary} />
            <Text variant="caption" tabular style={{ color: c.text.secondary }}>
              {i + 1}
            </Text>
          </Pressable>
        ))}
        {more > 0 && shown > 0 ? (
          <View style={[styles.page, { backgroundColor: c.bg.tintBlue, borderColor: c.bg.divider }]} testID="rec02-more-pages">
            <Text variant="bodyStrong" tabular style={{ color: c.text.link }}>
              {t('rec02.morePages', { count: more })}
            </Text>
          </View>
        ) : null}
      </View>
      <Pressable testID="rec02-view-original" accessibilityRole="button" onPress={() => onView(1)} style={({ pressed }) => [styles.link, pressed && styles.dim]}>
        <Icon name="eye-outline" size="sm" color={c.text.link} />
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {t('rec02.viewOriginal')}
        </Text>
      </Pressable>
      {failed ? (
        <Text variant="callout" style={{ color: c.text.error }} accessibilityRole="alert" testID="rec02-original-failed">
          {t('rec02.originalFailed')}
        </Text>
      ) : null}
    </View>
  );
}

const MARK_ICON: Record<ItemMark, IconName> = { CONFIRMED: 'checkmark-circle', NOT_CHECKED: 'ellipse-outline', UNABLE_TO_VERIFY: 'information-circle-outline' };

function Mark({ mark }: { mark: ItemMark }) {
  const { color: c } = useTheme();
  const tone = mark === 'CONFIRMED' ? c.dose.taken.fg : c.text.secondary;
  return (
    <View style={styles.mark}>
      <Icon name={MARK_ICON[mark]} size="sm" color={tone} />
      <Text variant="caption" style={{ color: tone }}>
        {t(`rec02.mark.${mark}` as StringKey)}
      </Text>
    </View>
  );
}

export function historyText(h: HistoryEvent): string {
  const date = formatAddedAt(h.at) ?? '';
  if (h.code === 'ITEMS_CHECKED') {
    return h.count === 1 ? t('rec02.history.ITEMS_CHECKED_ONE', { date }) : t('rec02.history.ITEMS_CHECKED', { count: h.count ?? 0, date });
  }
  return t(`rec02.history.${h.code}` as StringKey, { date });
}

function SectionTitle({ text }: { text: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="title3" accessibilityRole="header" style={{ color: c.text.primary }}>
      {text}
    </Text>
  );
}

function AboutRow({ label, value, testID }: { label: string; value: string; testID?: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.about} testID={testID}>
      <Text variant="callout" style={[styles.flex, { color: c.text.secondary }]}>
        {label}
      </Text>
      <Text variant="callout" tabular style={[styles.aboutValue, { color: c.text.primary }]}>
        {value}
      </Text>
    </View>
  );
}

function MenuRow({ icon, label, onPress, danger = false, testID }: { icon: IconName; label: string; onPress: () => void; danger?: boolean; testID: string }) {
  const { color: c } = useTheme();
  const tone = danger ? c.text.error : c.text.primary;
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.menuRow, pressed && styles.dim]}>
      <Icon name={icon} size="md" color={tone} />
      <Text variant="bodyStrong" style={{ color: tone }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.touchMin, paddingHorizontal: space.lg, paddingTop: space.sm },
  gap: { gap: space.sm },
  pages: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  page: { width: 64, height: 84, borderRadius: radius.input, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxs },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.touchMin, alignSelf: 'flex-start' },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.xs },
  mark: { flexDirection: 'row', alignItems: 'center', gap: space.xxs, paddingTop: 2 },
  about: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  aboutValue: { textAlign: 'right' },
  sheet: { gap: space.md, paddingVertical: space.sm },
  danger: { minHeight: size.touchMin + 8, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: size.touchMin, alignItems: 'center', justifyContent: 'center' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.touchMin + 8 },
  dim: { opacity: 0.7 },
});
