// NB-01 Screen A container (Phase 8 T4): reads the feed, works out the rows and runs the answers. Opening an item
// marks it read and goes to its place by `opens`. Extend opens M02's Extend; Not Me opens that phone's sign-out
// sheet. Nothing here writes an intake or marks a dose (rules 14 and 15).
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { hhmmInZone } from '../medicines/medicineFormat';
import { anyUnread, groupUpdates, openTarget, phoneRow, rowOf, type OpenTarget, type QuickAction, type RowModel } from './centreModel';
import { CentreView } from './CentreView';
import { useNotificationFeed, type FeedDeps } from './useNotificationFeed';
import { useCurrentProfile } from '../family/CurrentProfileProvider';
import { familyTarget, param, visibleOnProfile } from '../family/familyModel';

export interface CentreNav {
  back: () => void;
  /** The settings icon: PR-05 Screen A. */
  openSettings: () => void;
  open: (target: OpenTarget) => void;
  /** Extend: M02 with its Extend sheet open. */
  extendCourse: (courseId: string) => void;
  /** Not Me: Signed-in phones with that phone's sign-out sheet open. */
  notMe: (deviceId: string | null) => void;
}

export function useCentreNav(): CentreNav {
  const router = useRouter();
  const { managed, switchTo, isManaged, current } = useCurrentProfile();
  const open = (target: OpenTarget): void => {
    switch (target.kind) {
      case 'review':
        return router.push({ pathname: '/review/[id]', params: { id: target.recordId } });
      case 'record':
        return router.push({ pathname: '/records/[id]', params: { id: target.recordId } });
      case 'documents':
        return router.push('/documents');
      case 'course':
        return router.push({ pathname: '/medicine/[id]', params: { id: target.courseId } });
      case 'phones':
        return router.push({ pathname: '/privacy-security', params: target.deviceId ? { view: 'phones', device: target.deviceId } : { view: 'phones' } });
      case 'recovery':
        return router.push({ pathname: '/privacy-security', params: { view: 'recovery' } });
      case 'medications':
        return router.push('/medications');
      case 'profile':
        return router.push('/profile');
      case 'download':
        return router.push('/download-data');
      case 'emergencyCard':
        return router.push('/emergency-card');
      case 'remindersHelp':
        return router.push('/reminders-help');
      case 'family': {
        // Phase 12: each family item opens its own place; one that names a profile you manage switches to it first.
        const place = familyTarget(target.item, managed.map((m) => m.profileId), {
          current: isManaged ? (current?.profileId ?? null) : null,
          birthdays: managed.flatMap((m) => (m.dependent ? [{ profileId: m.profileId, on: m.dependent.turnsEighteenOn }] : [])),
        });
        if (!place) return;
        if (place.kind === 'request') {
          const grantId = param(target.item, 'grantId');
          return router.push(grantId ? { pathname: '/family-request', params: { grantId } } : '/family-request');
        }
        if (place.kind === 'manage') return router.push('/manage-profiles');
        if (place.kind === 'who') return router.push('/family-who');
        if (place.kind === 'handover') return place.profileId ? router.push({ pathname: '/family-handover', params: { profileId: place.profileId } }) : router.push('/manage-profiles');
        if (place.switchTo) return void switchTo(place.switchTo).then(() => router.navigate('/'));
        return router.navigate('/');
      }
    }
  };
  return {
    back: () => (router.canGoBack() ? router.back() : router.replace('/')),
    openSettings: () => router.push('/notifications'),
    open,
    extendCourse: (id) => router.push({ pathname: '/medicine/[id]', params: { id, sheet: 'extend' } }),
    notMe: (deviceId) => open({ kind: 'phones', ...(deviceId ? { deviceId } : {}) }),
  };
}

export function CentreContainer({ nav, deps }: { nav: CentreNav; deps?: FeedDeps }) {
  const feed = useNotificationFeed(deps);
  const [menuFor, setMenuFor] = useState<RowModel | null>(null);

  // Refresh when the screen comes back into focus (after M02, Records or Signed-in phones), not on the first focus:
  // the hook already read on mount.
  const first = useRef(true);
  const { refresh } = feed;
  useFocusEffect(
    useCallback(() => {
      if (!first.current) void refresh();
      first.current = false;
    }, [refresh]),
  );

  // Owner-only items (new phone, recovery code, family requests) never show on someone else's profile.
  const { isManaged, managed } = useCurrentProfile();
  const labels = useMemo(() => new Map<string, string>(managed.flatMap((m) => (m.displayName ? [[m.profileId, m.displayName] as [string, string]] : []))), [managed]);
  const ctx = useMemo(() => ({ ...feed.ctx, profileLabels: labels }), [feed.ctx, labels]);
  const attention = useMemo(() => visibleOnProfile(feed.feed?.attention ?? [], isManaged).map((i) => rowOf(i, ctx)), [feed.feed, ctx, isManaged]);
  const updates = useMemo(() => groupUpdates(visibleOnProfile(feed.feed?.updates ?? [], isManaged), ctx), [feed.feed, ctx, isManaged]);
  const phone = feed.phoneProblem ? phoneRow(feed.phoneProblem) : null;

  const onOpen = (row: RowModel) => {
    if (!row.item) return nav.open({ kind: 'remindersHelp' });
    feed.markRead(row.item);
    const target = openTarget(row.item);
    if (target) nav.open(target);
  };

  const onAction = (row: RowModel, action: QuickAction) => {
    const item = row.item;
    if (!item) return;
    switch (action) {
      case 'extend':
        feed.markRead(item);
        return item.courseId ? nav.extendCourse(item.courseId) : nav.open({ kind: 'medications' });
      case 'finished':
        return void feed.finishCourse(item);
      case 'this_was_me':
        return void feed.thisWasMe(item);
      case 'not_me':
        feed.markRead(item);
        return nav.notMe(item.deviceId);
      case 'allow':
      case 'decline':
        // Answered on the request screen, which asks for the code (Allow) or confirms (Decline).
        feed.markRead(item);
        {
          const target = openTarget(item);
          if (target) nav.open(target);
        }
        return;
    }
  };

  const onDismiss = (row: RowModel) => {
    setMenuFor(null);
    if (row.item) feed.askDismiss(row.item);
  };

  return (
    <CentreView
      load={feed.load}
      phoneRow={phone}
      attention={attention}
      updates={updates}
      anyUnread={anyUnread(feed.feed)}
      staleTime={feed.staleAt !== null ? hhmmInZone(feed.staleAt, ctx.zone) : null}
      busyId={feed.busyId}
      menuFor={menuFor}
      confirmPlace={feed.confirm?.place ?? null}
      undoVisible={feed.undo !== null}
      toast={feed.toast}
      onBack={nav.back}
      onSettings={nav.openSettings}
      onRefresh={feed.refresh}
      onRetry={() => void feed.refresh()}
      onMarkAll={() => void feed.markAll()}
      onOpen={onOpen}
      onAction={onAction}
      onOpenMenu={setMenuFor}
      onCloseMenu={() => setMenuFor(null)}
      onMenuMarkRead={(row) => {
        if (row.item) feed.markRead(row.item);
        setMenuFor(null);
      }}
      onDismiss={onDismiss}
      onConfirmDismiss={feed.confirmDismiss}
      onKeep={feed.cancelConfirm}
      onHideUndo={feed.clearUndo}
      onUndo={() => void feed.undoDismiss()}
      onHideToast={feed.clearToast}
    />
  );
}

export default function CentreScreen() {
  return <CentreContainer nav={useCentreNav()} />;
}
