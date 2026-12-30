// Pure route map for the four-tab shell. No React, so it is unit-tested directly.
import { tabs } from '../../design/components/Navigation/navStyle';
import type { TabKey } from '../../design/components/Navigation/navStyle';
import type { IconName } from '../../design/components/Foundations/iconNames';
import type { StringKey } from '../../design/strings';

export interface ShellTab {
  key: TabKey;
  // The file name under app/(tabs)/ (Expo Router route name).
  routeName: string;
  // The path that opens the tab.
  href: string;
  titleKey: StringKey;
  icon: IconName;
  activeIcon: IconName;
}

const ROUTE_NAMES: Record<TabKey, { routeName: string; href: string }> = {
  // Every tab is a group with its own stack, so the screens pushed inside it keep the tab bar under them, and tapping
  // the tab you are on returns to its first screen (owner's phone feedback, 30 Dec 2026).
  today: { routeName: '(today)', href: '/' },
  // The Records tab is a group with its own stack (app/(tabs)/(records)), so Documents, Record detail, Conditions,
  // Timeline and Measurements keep the tab bar under them.
  records: { routeName: '(records)', href: '/records' },
  medicines: { routeName: '(medications)', href: '/medications' },
  profile: { routeName: '(profile)', href: '/profile' },
};

// Order and icons come from the design-system tab list, so the two cannot drift.
export const shellTabs: ShellTab[] = tabs.map((tab) => ({
  key: tab.key,
  ...ROUTE_NAMES[tab.key],
  titleKey: tab.labelKey,
  icon: tab.icon,
  activeIcon: tab.activeIcon,
}));

/** Maps an Expo Router route name to the tab it highlights. */
export function tabKeyForRoute(routeName: string): TabKey | null {
  const direct = shellTabs.find((tab) => tab.routeName === routeName);
  if (direct) return direct.key;
  return null;
}

/** Route name for a tab key. */
export function routeNameForTab(key: TabKey): string {
  return ROUTE_NAMES[key].routeName;
}

/** "Open medicine" goes to that medicine's own screen (T03-08), not to the list. */
export function medicineOpenTarget(medicationId: string) {
  return { pathname: '/medicine/[id]' as const, params: { id: medicationId } };
}
