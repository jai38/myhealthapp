// NB-01 Screen A, Notifications (Phase 8 T4). A view only: the container owns the reads, the writes and the
// navigation. Two groups: NEEDS YOUR ATTENTION (newest first, the phone-side item on top) and UPDATES (Today, This
// week, Earlier). Item text is shown as the server sent it. Nothing on this screen marks a dose (rules 14 and 15).
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../design/components/Actions/Button';
import { IconButton } from '../../design/components/Actions/IconButton';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { EmptyState } from '../../design/components/Feedback/EmptyState';
import { ErrorState } from '../../design/components/Feedback/ErrorState';
import { Toast } from '../../design/components/Feedback/Toast';
import { RefreshScroll } from '../../design/components/Foundations/RefreshScroll';
import { Text } from '../../design/components/Foundations/Text';
import { space } from '../../design/tokens';
import { useTheme } from '../../design/theme';
import { t } from '../../design/strings';
import { updatesIsEmpty, type QuickAction, type RowModel, type UpdateEntry, type UpdatesModel } from './centreModel';
import { NotificationRow } from './NotificationRow';

export interface CentreViewProps {
  load: 'loading' | 'ready' | 'failed';
  /** The phone-side item (D12), already built, shown first in Attention. */
  phoneRow: RowModel | null;
  attention: RowModel[];
  updates: UpdatesModel;
  /** Mark All as Read shows only when something is unread. */
  anyUnread: boolean;
  /** "11:20" when the list on screen is older than the last refresh and could not be refreshed. */
  staleTime: string | null;
  busyId: string | null;
  /** The folded Done row starts open (the dev preview and tests only). */
  doneOpen?: boolean;
  /** The ⋯ menu is open for this row. */
  menuFor: RowModel | null;
  /** Dismiss? asks first: the place to name. */
  confirmPlace: string | null;
  undoVisible: boolean;
  toast: string | null;
  onBack: () => void;
  onSettings: () => void;
  onRefresh: () => Promise<void>;
  onRetry: () => void;
  onMarkAll: () => void;
  onOpen: (row: RowModel) => void;
  onAction: (row: RowModel, action: QuickAction) => void;
  onOpenMenu: (row: RowModel) => void;
  onCloseMenu: () => void;
  onMenuMarkRead: (row: RowModel) => void;
  /** Swipe, long press and the menu's Dismiss all land here. */
  onDismiss: (row: RowModel) => void;
  onConfirmDismiss: () => void;
  onKeep: () => void;
  onUndo: () => void;
  onHideUndo: () => void;
  onHideToast: () => void;
}

function GroupHead({ title, sub, markAll, onMarkAll, testID }: { title: string; sub: string; markAll: boolean; onMarkAll: () => void; testID: string }) {
  const { color: c } = useTheme();
  return (
    <View style={styles.groupHead} testID={testID}>
      <View style={styles.groupText}>
        <Text variant="overline" accessibilityRole="header" style={{ color: c.text.secondary }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: c.text.secondary }}>
          {sub}
        </Text>
      </View>
      {markAll ? (
        <Pressable
          testID="nb-mark-all"
          accessibilityRole="button"
          accessibilityLabel={t('nb.markAll')}
          onPress={onMarkAll}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.markAll}
        >
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('nb.markAll')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function SubHead({ title }: { title: string }) {
  const { color: c } = useTheme();
  return (
    <Text variant="overline" accessibilityRole="header" style={[styles.subHead, { color: c.text.secondary }]}>
      {title}
    </Text>
  );
}

/** Several Done items in a week, folded into one row. It opens to show them, and Hide folds it again. */
function DoneGroup({ entry, rowProps, startOpen }: { entry: Extract<UpdateEntry, { kind: 'doneGroup' }>; rowProps: Omit<React.ComponentProps<typeof NotificationRow>, 'row'>; startOpen: boolean }) {
  const { color: c } = useTheme();
  const [open, setOpen] = useState(startOpen);
  return (
    <View testID="nb-done-group" style={[styles.doneGroup, { backgroundColor: c.bg.surface, borderColor: c.bg.divider }]}>
      <Pressable
        testID="nb-done-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${t('nb.done.collapsed', { n: entry.rows.length })}. ${open ? t('nb.done.hide') : t('nb.done.show')}`}
        onPress={() => setOpen((v) => !v)}
        style={styles.doneHead}
      >
        <View style={styles.groupText}>
          <Text variant="bodyStrong" style={{ color: c.text.secondary }}>
            {t('nb.done.collapsed', { n: entry.rows.length })}
          </Text>
          {open ? null : (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="nb-done-summary">
              {entry.summary}
            </Text>
          )}
        </View>
        <Text variant="bodyStrong" style={{ color: c.text.link }}>
          {open ? t('nb.done.hide') : t('nb.done.show')}
        </Text>
      </Pressable>
      {open ? (
        <View style={styles.doneRows} testID="nb-done-rows">
          {entry.rows.map((row) => (
            <NotificationRow key={row.key} row={row} {...rowProps} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Entries({ entries, rowProps, startOpen }: { entries: UpdateEntry[]; rowProps: Omit<React.ComponentProps<typeof NotificationRow>, 'row'>; startOpen: boolean }) {
  return (
    <>
      {entries.map((e, i) => (e.kind === 'row' ? <NotificationRow key={e.row.key} row={e.row} {...rowProps} /> : <DoneGroup key={`done-${i}`} entry={e} rowProps={rowProps} startOpen={startOpen} />))}
    </>
  );
}

export function CentreView(p: CentreViewProps) {
  const { color: c } = useTheme();
  const insets = useSafeAreaInsets();
  const hasAttention = p.phoneRow !== null || p.attention.length > 0;
  const hasUpdates = !updatesIsEmpty(p.updates);
  const caughtUp = !hasAttention && !hasUpdates;
  // Mark All as Read sits on the first group line, whichever group is first (AT-NB-18).
  const markOn = p.anyUnread;
  const rowProps = {
    busy: false,
    onOpen: p.onOpen,
    onMenu: p.onOpenMenu,
    onAction: p.onAction,
    onDismiss: p.onDismiss,
  };

  return (
    <View testID="nb-screen" style={[styles.root, { backgroundColor: c.bg.screen, paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <IconButton icon="chevron-back" accessibilityLabel={t('common.back')} onPress={p.onBack} testID="nb-back" />
        <Text variant="title3" accessibilityRole="header" style={[styles.barTitle, { color: c.text.primary }]} testID="nb-title">
          {t('nb.title')}
        </Text>
        <IconButton icon="settings-outline" accessibilityLabel={t('nb.settings')} onPress={p.onSettings} testID="nb-settings" />
      </View>

      <RefreshScroll testID="nb-scroll" onRefresh={p.onRefresh} contentContainerStyle={styles.content}>
        <Text variant="body" style={{ color: c.text.secondary }} testID="nb-subtitle">
          {t('nb.subtitle')}
        </Text>
        {p.staleTime ? (
          <Text variant="caption" style={{ color: c.text.secondary }} testID="nb-updated">
            {t('nb.updatedAt', { time: p.staleTime })}
          </Text>
        ) : null}

        {p.load === 'loading' ? (
          <View style={styles.center} testID="nb-loading" accessibilityLabel={t('nb.loading')}>
            <ActivityIndicator color={c.action.blue} />
          </View>
        ) : null}

        {p.load === 'failed' ? <ErrorState testID="nb-failed" title={t('nb.failedTitle')} body={t('nb.failedBody')} onRetry={p.onRetry} /> : null}

        {p.load === 'ready' && caughtUp ? (
          <EmptyState testID="nb-empty" icon="checkmark-circle-outline" title={t('nb.empty.title')} body={t('nb.empty.body')} />
        ) : null}

        {p.load === 'ready' && hasAttention ? (
          <View style={styles.group} testID="nb-attention">
            <GroupHead title={t('nb.attention.title')} sub={t('nb.attention.sub')} markAll={markOn} onMarkAll={p.onMarkAll} testID="nb-attention-head" />
            {p.phoneRow ? <NotificationRow row={p.phoneRow} {...rowProps} /> : null}
            {p.attention.map((row) => (
              <NotificationRow key={row.key} row={row} {...rowProps} busy={p.busyId === row.key} />
            ))}
          </View>
        ) : null}

        {p.load === 'ready' && hasUpdates ? (
          <View style={styles.group} testID="nb-updates">
            <GroupHead title={t('nb.updates.title')} sub={t('nb.updates.sub')} markAll={markOn && !hasAttention} onMarkAll={p.onMarkAll} testID="nb-updates-head" />
            {p.updates.today.length > 0 ? (
              <>
                <SubHead title={t('nb.group.today')} />
                <Entries entries={p.updates.today} rowProps={rowProps} startOpen={p.doneOpen === true} />
              </>
            ) : null}
            {p.updates.week.length > 0 ? (
              <>
                <SubHead title={t('nb.group.week')} />
                <Entries entries={p.updates.week} rowProps={rowProps} startOpen={p.doneOpen === true} />
              </>
            ) : null}
            {p.updates.earlier.length > 0 ? (
              <>
                <SubHead title={t('nb.group.earlier')} />
                <Entries entries={p.updates.earlier} rowProps={rowProps} startOpen={p.doneOpen === true} />
              </>
            ) : null}
          </View>
        ) : null}
      </RefreshScroll>

      {/* The ⋯ menu: Mark as Read (only when unread) and Dismiss. */}
      <BottomSheet visible={p.menuFor !== null} onClose={p.onCloseMenu} title={p.menuFor?.title} testID="nb-menu">
        <View style={styles.menu}>
          {p.menuFor?.unread ? <Button label={t('nb.menu.markRead')} variant="secondary" onPress={() => p.onMenuMarkRead(p.menuFor!)} testID="nb-menu-read" /> : null}
          <Button label={t('nb.menu.dismiss')} variant="secondary" onPress={() => p.onDismiss(p.menuFor!)} testID="nb-menu-dismiss" />
          <Button label={t('nb.menu.cancel')} variant="text" onPress={p.onCloseMenu} testID="nb-menu-cancel" />
        </View>
      </BottomSheet>

      <Dialog
        visible={p.confirmPlace !== null}
        title={t('nb.dismiss.title')}
        body={p.confirmPlace ? t('nb.dismiss.body', { place: p.confirmPlace }) : undefined}
        primaryLabel={t('nb.dismiss.confirm')}
        onPrimary={p.onConfirmDismiss}
        secondaryLabel={t('nb.dismiss.keep')}
        onSecondary={p.onKeep}
        onClose={p.onKeep}
        testID="nb-confirm"
      />

      <UndoToast visible={p.undoVisible} message={t('nb.dismissed')} onUndo={p.onUndo} onDismiss={p.onHideUndo} testID="nb-undo" />
      {p.toast && !p.undoVisible ? <Toast visible message={p.toast} onHide={p.onHideToast} testID="nb-toast" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.sm, minHeight: 56 },
  barTitle: { flex: 1, textAlign: 'center' },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxxl, gap: space.lg },
  group: { gap: space.sm },
  groupHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md },
  groupText: { flex: 1, gap: 2 },
  markAll: { minHeight: 32, justifyContent: 'center' },
  subHead: { marginTop: space.sm },
  center: { paddingVertical: space.xxl, alignItems: 'center' },
  doneGroup: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md, paddingVertical: space.xs },
  doneHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  doneRows: { gap: space.sm, paddingBottom: space.sm },
  menu: { gap: space.md, paddingVertical: space.md },
});
