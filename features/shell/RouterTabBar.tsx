import React, { useState } from 'react';
import { Dialog } from '../../design/components/Containers/Dialog';
import { TabBar } from '../../design/components/Navigation/TabBar';
import type { TabKey } from '../../design/components/Navigation/navStyle';
import { t } from '../../design/strings';
import { anyUnsaved } from '../../services/profile/unsaved-changes';
import { routeNameForTab, tabKeyForRoute } from './tabs';
import { emitTabReselect } from './tabReselect';

// The parts of the router's tab bar props this adapter uses.
export interface RouterTabBarProps {
  state: { index: number; routes: { key: string; name: string; params?: object }[] };
  navigation: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => {
      defaultPrevented?: boolean;
    };
    navigate: (name: string, params?: object) => void;
  };
}

/**
 * What a tap on a tab does (NAV-03, NAV-09, NAV-10; owner's phone feedback, 30 Dec 2026). Pure, so it is unit-tested.
 * - Another tab: go to it, by name only. Its stack was closed when it was left (popToTopOnBlur), so it opens at its
 *   first screen. The tab's old params are never passed: after a link into the tab they held that screen, which opened
 *   it again.
 * - The tab you are on: no navigation at all. The tabPress event makes the tab's stack go back to its first screen, and
 *   the reselect event lets that first screen return to its top (or first view).
 * Either way, a form with typed words asks first, because leaving the tab's screens closes the form.
 */
export type TabTap = { kind: 'reselect' } | { kind: 'switch'; routeName: string };
export function tabTap(key: TabKey, active: TabKey): TabTap {
  return key === active ? { kind: 'reselect' } : { kind: 'switch', routeName: routeNameForTab(key) };
}

// Connects the design-system TabBar to Expo Router.
export function RouterTabBar({ state, navigation }: RouterTabBarProps) {
  const current = state.routes[state.index];
  const active: TabKey = (current && tabKeyForRoute(current.name)) ?? 'today';
  const [pending, setPending] = useState<TabKey | null>(null);

  const go = (key: TabKey) => {
    const route = state.routes.find((r) => r.name === routeNameForTab(key));
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    const tap = tabTap(key, active);
    if (tap.kind === 'switch') {
      if (!event.defaultPrevented) navigation.navigate(tap.routeName);
      return;
    }
    emitTabReselect(key);
  };

  const onSelect = (key: TabKey) => {
    if (anyUnsaved()) setPending(key);
    else go(key);
  };

  return (
    <>
      <TabBar active={active} onSelect={onSelect} testID="tab-bar" />
      <Dialog
        visible={pending !== null}
        testID="tab-discard"
        title={t('form.discard.title')}
        body={t('form.discard.body')}
        primaryLabel={t('form.discard.keep')}
        onPrimary={() => setPending(null)}
        secondaryLabel={t('form.discard.confirm')}
        onSecondary={() => {
          const key = pending;
          setPending(null);
          if (key) go(key);
        }}
        onClose={() => setPending(null)}
      />
    </>
  );
}
