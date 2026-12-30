// NB-01 Screen A, Notifications (Phase 8 T4). A view only: the container owns the reads, the writes and the
// navigation. Two groups: NEEDS YOUR ATTENTION (newest first, the phone-side item on top) and UPDATES (Today, This
// week, Earlier). Item text is shown as the server sent it. Nothing on this screen marks a dose (rules 14 and 15).
import { useTabBarClearance } from '../../design/components/Navigation/TabBarClearance';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../design/components/Actions/Button';
import { GlassCircleButton } from '../../design/components/Actions/GlassCircleButton';
import { UndoToast } from '../../design/components/Actions/UndoToast';
import { BottomSheet } from '../../design/components/Containers/BottomSheet';
import { Dialog } from '../../design/components/Containers/Dialog';
import { EmptyState } from '../../design/components/Feedback/EmptyState';
import { ErrorState } from '../../design/components/Feedback/ErrorState';
import { Toast } from '../../design/components/Feedback/Toast';
import { RefreshScroll } from '../../design/components/Foundations/RefreshScroll';
import { GlassCard } from '../../design/components/Glass';
import { Icon } from '../../design/components/Foundations/Icon';
import { Text } from '../../design/components/Foundations/Text';
import { radius, space } from '../../design/tokens';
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

/** One glass card for a run of rows, with a hairline between them (NB board: Attention shares one card). */
function RowsCard({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <GlassCard padding={0} style={styles.rowsCard} testID={testID}>
      {children}
    </GlassCard>
  );
}

/** Several Done items in a week, folded into one row: a check tile, the count, what was done, and a chevron. It opens to show them, and Hide folds it again. */
function DoneGroup({ entry, rowProps, startOpen }: { entry: Extract<UpdateEntry, { kind: 'doneGroup' }>; rowProps: Omit<React.ComponentProps<typeof NotificationRow>, 'row' | 'first'>; startOpen: boolean }) {
  const { color: c } = useTheme();
  const [open, setOpen] = useState(startOpen);
  return (
    <GlassCard padding={0} style={styles.rowsCard} testID="nb-done-group">
      <Pressable
        testID="nb-done-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${t('nb.done.collapsed', { n: entry.rows.length })}. ${open ? t('nb.done.hide') : t('nb.done.show')}`}
        onPress={() => setOpen((v) => !v)}
        style={styles.doneHead}
      >
        <View style={[styles.doneTile, { backgroundColor: c.dose.taken.bg }]}>
          <Icon name="checkmark" size="md" color={c.dose.taken.fg} />
        </View>
        <View style={styles.groupText}>
          <Text variant="bodyStrong" style={{ color: c.text.primary }}>
            {t('nb.done.collapsed', { n: entry.rows.length })}
          </Text>
          {open ? null : (
            <Text variant="caption" style={{ color: c.text.secondary }} testID="nb-done-summary">
              {entry.summary}
            </Text>
          )}
        </View>
        {open ? (
          <Text variant="bodyStrong" style={{ color: c.text.link }}>
            {t('nb.done.hide')}
          </Text>
        ) : (
          <Icon name="chevron-forward" size="md" color={c.text.tertiary} />
        )}
      </Pressable>
      {open ? (
        <View testID="nb-done-rows">
          {entry.rows.map((row) => (
            <NotificationRow key={row.key} row={row} {...rowProps} />
          ))}
        </View>
      ) : null}
    </GlassCard>
  );
}

/** A run of update entries: the plain rows share one card, a folded Done group has its own. */
function Entries({ entries, rowProps, startOpen }: { entries: UpdateEntry[]; rowProps: Omit<React.ComponentProps<typeof NotificationRow>, 'row' | 'first'>; startOpen: boolean }) {
  const out: React.ReactNode[] = [];
  let run: RowModel[] = [];
  const flush = () => {
    if (run.length === 0) return;
    const rows = run;
    run = [];
    out.push(
      <RowsCard key={`rows-${rows[0]!.key}`}>
        {rows.map((row, i) => (
          <NotificationRow key={row.key} row={row} first={i === 0} {...rowProps} />
        ))}
      </RowsCard>,
    );
  };
  entries.forEach((e, i) => {
    if (e.kind === 'row') {
      run.push(e.row);
    } else {
      flush();
      out.push(<DoneGroup key={`done-${i}`} entry={e} rowProps={rowProps} startOpen={startOpen} />);
    }
  });
  flush();
  return <>{out}</>;
}

export function CentreView(p: CentreViewProps) {
  const { color: c } = useTheme();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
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
    <View testID="nb-screen" style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <GlassCircleButton icon="chevron-back" accessibilityLabel={t('common.back')} onPress={p.onBack} testID="nb-back" />
        <Text variant="title1" accessibilityRole="header" style={[styles.barTitle, { color: c.text.primary }]} testID="nb-title">
          {t('nb.title')}
        </Text>
        <GlassCircleButton icon="settings-outline" accessibilityLabel={t('nb.settings')} onPress={p.onSettings} testID="nb-settings" />
      </View>

      <RefreshScroll testID="nb-scroll" onRefresh={p.onRefresh} contentContainerStyle={[styles.content, { paddingBottom: Math.max(space.xxxl, clearance) }]}>
        <Text variant="callout" style={{ color: c.text.secondary }} testID="nb-subtitle">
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
            <RowsCard testID="nb-attention-card">
              {p.phoneRow ? <NotificationRow row={p.phoneRow} first {...rowProps} /> : null}
              {p.attention.map((row, i) => (
                <NotificationRow key={row.key} row={row} first={!p.phoneRow && i === 0} {...rowProps} busy={p.busyId === row.key} />
              ))}
            </RowsCard>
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
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 56 },
  barTitle: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xxxl, gap: space.lg },
  group: { gap: space.sm },
  groupHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md },
  groupText: { flexGrow: 1, flexShrink: 1, flexBasis: 180, gap: 2 },
  markAll: { minHeight: 32, justifyContent: 'center' },
  subHead: { marginTop: space.sm },
  center: { paddingVertical: space.xxl, alignItems: 'center' },
  rowsCard: { overflow: 'hidden' },
  doneHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, padding: space.md },
  doneTile: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  menu: { gap: space.md, paddingVertical: space.md },
});
