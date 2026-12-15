// DEV ONLY. Every NB-01 state (Phase 8 T4) from the real view and the real model, over fixed synthetic items
// (Testmed A, Asha Test) and a frozen clock. No backend, no session. /dev/preview/notification-centre?state=…&theme=dark
import React from 'react';
import { View } from 'react-native';
import { AppHeader } from '../../design/components/Glass/AppHeader';
import { NotificationBell } from '../../design/components/Navigation/NotificationBell';
import { Text } from '../../design/components/Foundations/Text';
import { ThemeProvider, useTheme } from '../../design/theme';
import type { ThemeName } from '../../design/tokens';
import type { Feed, NotificationItem } from '../../services/notifications/notifications-types';
import { anyUnread, groupUpdates, phoneRow, rowOf, type RowContext } from '../notificationCentre/centreModel';
import { CentreView, type CentreViewProps } from '../notificationCentre/CentreView';
import {
  NB_NOW,
  NB_ZONE,
  accountItem,
  courseItem,
  doneItem,
  downloadItem,
  failedItem,
  feedOf,
  nbItem,
  phoneItem,
  readyItem,
  recoveryItem,
  scanItem,
  scheduleItem,
} from './notificationCentreFake';

const noop = () => {};
const CTX: RowContext = { nowMs: NB_NOW, zone: NB_ZONE, courseNames: new Map([['course-a', 'Testmed A']]) };

const MAIN: NotificationItem[] = [
  readyItem(),
  courseItem(),
  phoneItem(),
  scanItem(),
  doneItem('d1', 'Record checked', 3),
  doneItem('d2', 'Course extended', 2),
  doneItem('d3', 'Phones reviewed', 1),
  accountItem({ id: 'phone-changed', type: 'phone_changed', title: 'Phone number changed', createdAt: new Date(NB_NOW - 8 * 24 * 3_600_000).toISOString() }),
];

function viewProps(items: readonly NotificationItem[], over: Partial<CentreViewProps> = {}, phone: 'notifications_off' | 'phone_off' | null = null): CentreViewProps {
  const feed: Feed = feedOf(items);
  return {
    load: 'ready',
    phoneRow: phone ? phoneRow(phone) : null,
    attention: feed.attention.map((i) => rowOf(i, CTX)),
    updates: groupUpdates(feed.updates, CTX),
    anyUnread: anyUnread(feed),
    staleTime: null,
    busyId: null,
    menuFor: null,
    confirmPlace: null,
    undoVisible: false,
    toast: null,
    onBack: noop,
    onSettings: noop,
    onRefresh: async () => {},
    onRetry: noop,
    onMarkAll: noop,
    onOpen: noop,
    onAction: noop,
    onOpenMenu: noop,
    onCloseMenu: noop,
    onMenuMarkRead: noop,
    onDismiss: noop,
    onConfirmDismiss: noop,
    onKeep: noop,
    onUndo: noop,
    onHideUndo: noop,
    onHideToast: noop,
    ...over,
  };
}

function TodayBellPreview({ count, dot = false }: { count: number; dot?: boolean }) {
  const { color: c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg.screen, paddingTop: 48 }} testID="nb-today-preview">
      <AppHeader right={<NotificationBell testID="today-bell" count={count} updatesDot={dot} onPress={noop} />} />
      <View style={{ padding: 16 }}>
        <Text variant="title2">Good morning, Asha</Text>
      </View>
    </View>
  );
}

const TWELVE: NotificationItem[] = Array.from({ length: 12 }, (_, i) =>
  nbItem({ id: `many-${i}`, type: 'record_ready', title: 'Your prescription is ready to check', detail: `Dr. Rao · ${i + 1} Dec · 3 items to check`, createdAt: new Date(NB_NOW - (i + 1) * 3_600_000).toISOString(), opens: 'record_review', recordId: `rec-m${i}` }),
);

export const NB_PREVIEW_STATES: Record<string, () => React.ReactElement> = {
  today: () => <TodayBellPreview count={3} />,
  'today-nine-plus': () => <TodayBellPreview count={12} />,
  'today-dot': () => <TodayBellPreview count={0} dot />,
  'today-none': () => <TodayBellPreview count={0} />,
  main: () => <CentreView {...viewProps(MAIN)} />,
  'download-ready': () => <CentreView {...viewProps([downloadItem(), ...MAIN])} />,
  more: () => <CentreView {...viewProps([failedItem(), recoveryItem(), scheduleItem(), nbItem({ id: 'ready-2', type: 'record_ready', title: 'Your lab report is ready to check', detail: 'City Lab · 9 Jan · 4 items to check', opens: 'record_review', recordId: 'rec-9' })])} />,
  phone: () => <CentreView {...viewProps(MAIN, {}, 'notifications_off')} />,
  menu: () => <CentreView {...viewProps(MAIN, { menuFor: rowOf(readyItem(), CTX) })} />,
  dismiss: () => <CentreView {...viewProps(MAIN, { confirmPlace: 'Records' })} />,
  undo: () => <CentreView {...viewProps(MAIN.filter((i) => i.id !== 'ready'), { undoVisible: true })} />,
  done: () => <CentreView {...viewProps(MAIN.filter((i) => i.done), { doneOpen: true })} />,
  updatesOnly: () => <CentreView {...viewProps(MAIN.filter((i) => i.group === 'updates' || i.done))} />,
  empty: () => <CentreView {...viewProps([])} />,
  offline: () => <CentreView {...viewProps(MAIN, { staleTime: '11:20' })} />,
  nine: () => <CentreView {...viewProps(TWELVE)} />,
  loading: () => <CentreView {...viewProps([], { load: 'loading' })} />,
  failed: () => <CentreView {...viewProps([], { load: 'failed' })} />,
};

export const NB_STATE_NAMES = Object.keys(NB_PREVIEW_STATES);

export function NotificationCentrePreview({ state, theme = 'light' }: { state: string; theme?: ThemeName }) {
  const make = NB_PREVIEW_STATES[state] ?? NB_PREVIEW_STATES.main!;
  return (
    <ThemeProvider scheme={theme}>
      <View style={{ flex: 1 }} testID={`nb-preview-${state}`}>
        {make()}
      </View>
    </ThemeProvider>
  );
}
